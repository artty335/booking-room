import pg from "pg";
import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { E2E_DB, PORTS, url, USERS } from "./support/env";

const P = url(PORTS.proxy);
const L = url(PORTS.legacy);
const LR = url(PORTS.legacyReady);

test.describe("CSP with a per-request script nonce", () => {
  for (const path of ["/booking", "/booking/login", "/booking/calendar", "/booking/recap/2026/me"]) {
    test(`no CSP violations; server-rendered scripts carry the nonce: ${path}`, async ({ page, context }) => {
      await signIn(context, "alice", P, "/booking");
      // Record real violations (also those raised before any listener of ours).
      await context.addInitScript(() => {
        (window as unknown as { __csp: string[] }).__csp = [];
        document.addEventListener("securitypolicyviolation", (e) =>
          (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
        );
      });
      const res = await page.goto(`${P}${path}`);
      const csp = res!.headers()["content-security-policy"];
      expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain("unsafe-eval");
      const nonce = csp.match(/'nonce-([^']+)'/)![1];
      // Every script tag in the HTML as sent (parser-inserted) has the nonce.
      // Chunks the runtime adds later are trusted via 'strict-dynamic'.
      const html = await res!.text();
      const tags = html.match(/<script(?![^>]*application\/ld\+json)[^>]*>/g) ?? [];
      expect(tags.length).toBeGreaterThan(0);
      for (const t of tags) expect(t).toContain(`nonce="${nonce}"`);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500); // Wrapped loads its engine lazily
      expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
    });
  }

  test("nonce changes on every request", async ({ request }) => {
    const a = (await request.get(`${P}/booking/login`)).headers()["content-security-policy"];
    const b = (await request.get(`${P}/booking/login`)).headers()["content-security-policy"];
    expect(a).not.toBe(b);
  });

  test("old domain pages run under the same policy", async ({ page, context }) => {
    await context.addCookies([{ name: "rbk_migration_preview", value: "ANNOUNCEMENT", url: L }]);
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(`${L}/login`);
    await page.getByRole("button", { name: "ปิดประกาศชั่วคราว" }).click(); // hydrated = scripts ran
    await expect(page.getByTestId("migration-banner")).toHaveCount(0);
    expect(errors.filter((e) => /Content Security Policy/i.test(e))).toEqual([]);
  });
});

test.describe("cache isolation between signed-in users", () => {
  test("two users never see each other's page or data", async ({ browser }) => {
    const seen: Record<string, { html: string; cc: string; api: string; apiCc: string }> = {};
    for (const who of ["alice", "bob"] as const) {
      const ctx = await browser.newContext();
      await signIn(ctx, who, P, "/booking");
      const page = await ctx.newPage();
      const res = await page.goto(`${P}/booking/calendar`);
      const api = await page.request.get(`${P}/booking/api/bookings`);
      seen[who] = {
        html: await page.content(),
        cc: res!.headers()["cache-control"],
        api: await api.text(),
        apiCc: api.headers()["cache-control"],
      };
      await ctx.close();
    }
    expect(seen.alice.html).toContain(USERS.alice.name);
    expect(seen.alice.html).not.toContain(USERS.bob.name);
    expect(seen.bob.html).toContain(USERS.bob.name);
    expect(seen.bob.html).not.toContain(USERS.alice.name);
    for (const who of ["alice", "bob"]) {
      expect(seen[who].cc, who).toMatch(/private|no-store/);
      expect(seen[who].apiCc, who).toMatch(/private/);
      expect(seen[who].apiCc, who).toMatch(/no-store/);
    }
  });

  test("personal Wrapped responses are private", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    const res = await page.goto(`${P}/booking/recap/2026/me`);
    expect(res!.headers()["cache-control"]).toMatch(/private/);
  });
});

test.describe("LINE callback routes", () => {
  test("new home: callback path is served and errors return to our login page", async ({ request }) => {
    const res = await request.get(`${P}/booking/api/auth/callback/line?code=fake&state=fake`, { maxRedirects: 0 });
    expect([302, 303, 307]).toContain(res.status());
    expect(res.headers()["location"]).toMatch(new RegExp(`^${P}/booking/login\\?error=`));
  });

  test("old domain: the registered callback path still works the same way", async ({ request }) => {
    const res = await request.get(`${L}/api/auth/callback/line?code=fake&state=fake`, {
      headers: { cookie: "rbk_migration_preview=NORMAL" },
      maxRedirects: 0,
    });
    expect([302, 303, 307]).toContain(res.status());
    expect(res.headers()["location"]).toMatch(new RegExp(`^${L}/login\\?error=`));
  });

  test("error page shows a friendly retry message", async ({ page }) => {
    await page.goto(`${P}/booking/login?error=OAuthCallbackError`);
    await expect(page.getByText("เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง")).toBeVisible();
  });
});

test.describe("reminder cron across both deployments", () => {
  test("parallel runs on the old and the new build send each reminder once", async ({ request }) => {
    process.env.TZ = "UTC";
    const db = new pg.Client({ connectionString: E2E_DB });
    await db.connect();
    const now = new Date();
    const bkk = new Date(now.getTime() + 7 * 3600_000);
    const day = (h: number) => new Date(Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate(), h - 7));
    const ids = ["e2e-cron-1", "e2e-cron-2", "e2e-cron-3"];
    await db.query(`DELETE FROM "Booking" WHERE id = ANY($1)`, [ids]);
    for (const [i, id] of ids.entries()) {
      await db.query(
        `INSERT INTO "Booking"(id,title,"startTime","endTime",status,"userId","createdAt","updatedAt") VALUES ($1,'cron',$2,$3,'CONFIRMED',$4,now(),now())`,
        [id, day(20 + i), new Date(day(20 + i).getTime() + 30 * 60000), USERS.bob.id],
      );
    }
    const auth = { authorization: "Bearer e2e-cron-secret" };
    const calls = await Promise.all([
      request.get(`${P}/booking/api/cron/reminders`, { headers: auth }),
      request.get(`${L}/api/cron/reminders`, { headers: auth }),
      request.get(`${LR}/api/cron/reminders`, { headers: auth }),
      request.get(`${P}/booking/api/cron/reminders`, { headers: auth }),
    ]);
    const sent = (await Promise.all(calls.map((r) => r.json()))).reduce((a, b) => a + b.remindersSent, 0);
    expect(sent).toBe(3);
    const { rows } = await db.query(`SELECT count(*)::int AS n FROM "Booking" WHERE id = ANY($1) AND "reminderSentAt" IS NOT NULL`, [ids]);
    expect(rows[0].n).toBe(3);
    await db.query(`DELETE FROM "Booking" WHERE id = ANY($1)`, [ids]);
    await db.end();
  });
});
