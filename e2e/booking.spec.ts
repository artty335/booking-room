import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { PORTS, url } from "./support/env";

const P = url(PORTS.proxy); // ritthiart.com stand-in
const L = url(PORTS.legacy);

// Bookings made by these tests live in 2027 so they never touch the 2026
// Wrapped numbers checked elsewhere.
const SLOT = { start: "2027-03-15T03:00:00.000Z", end: "2027-03-15T04:00:00.000Z" }; // 10:00–11:00 Bangkok

test.describe.configure({ mode: "serial" });

test.describe("login", () => {
  async function lineAuthorizeUrl(page: import("@playwright/test").Page, loginUrl: string) {
    let captured = "";
    await page.route("https://access.line.me/**", async (route) => {
      captured = route.request().url();
      await route.fulfill({ status: 200, body: "LINE stub" });
    });
    await page.goto(loginUrl);
    await page.getByRole("button", { name: "เข้าสู่ระบบด้วย LINE" }).click();
    await expect.poll(() => captured).not.toBe("");
    return new URL(captured);
  }

  test("new home sends LINE the ritthiart.com/booking callback, cookies scoped to /booking", async ({ page, context }) => {
    const u = await lineAuthorizeUrl(page, `${P}/booking/login`);
    expect(u.searchParams.get("redirect_uri")).toBe(`${P}/booking/api/auth/callback/line`);
    expect(u.searchParams.get("client_id")).toBe("1234567890");
    expect(u.searchParams.get("scope")).toBe("openid profile");
    const cookies = await context.cookies(`${P}/booking/login`);
    const authCookies = cookies.filter((c) => c.name.includes("rbk."));
    expect(authCookies.length).toBeGreaterThan(0);
    for (const c of authCookies) expect(c.path, c.name).toBe("/booking");
    expect(cookies.some((c) => c.name.startsWith("authjs."))).toBe(false);
  });

  test("old domain keeps its registered callback URL unchanged", async ({ page }) => {
    const u = await lineAuthorizeUrl(page, `${L}/login`);
    expect(u.searchParams.get("redirect_uri")).toBe(`${L}/api/auth/callback/line`);
  });

  test("private pages ask for login and come back afterwards", async ({ page }) => {
    await page.goto(`${P}/booking/calendar`);
    await expect(page).toHaveURL(`${P}/booking/login?next=%2Fcalendar`);
  });

  test("direct hits on the upstream are sent to the public address", async ({ request }) => {
    const res = await request.get(`${url(PORTS.booking)}/booking/calendar`, { maxRedirects: 0 });
    expect(res.status()).toBe(308);
    expect(res.headers()["location"]).toBe(`${P}/booking/calendar`);
  });

  test("a session from another app on the same origin is not accepted (cookie isolation)", async ({ page, context }) => {
    // The old-domain cookie name + path "/" is exactly what another next-auth
    // app on ritthiart.com would set. It must not log anyone into /booking.
    await signIn(context, "alice", P, "");
    await page.goto(`${P}/booking/calendar`);
    await expect(page).toHaveURL(/\/booking\/login/);
  });
});

test.describe("calendar + bookings (through the proxy)", () => {
  test("alice books a slot from the dialog", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await page.goto(`${P}/booking/calendar`);
    await expect(page.getByText("ห้องประชุม 205").first()).toBeVisible();
    await page.getByRole("button", { name: "จองห้อง" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("หัวข้อการประชุม").fill("E2E ทดสอบจอง");
    await dialog.getByLabel("วันที่").fill("2027-03-15");
    await dialog.getByLabel("เวลาเริ่ม").click();
    await page.getByRole("option", { name: "10:00" }).click();
    await dialog.getByLabel("เวลาสิ้นสุด").click();
    await page.getByRole("option", { name: "11:00" }).click();
    await dialog.getByRole("button", { name: "ยืนยันการจอง" }).click();
    await expect(page.getByText("จองห้องสำเร็จ")).toBeVisible();
    const list = await page.evaluate(async () => (await fetch("/booking/api/bookings")).json());
    const mine = list.find((b: { title: string }) => b.title === "E2E ทดสอบจอง");
    expect(mine).toBeTruthy();
    expect(mine.startTime).toBe(SLOT.start);
    expect(JSON.stringify(list)).not.toContain("lineUserId");
  });

  test("double booking is refused with a clear message", async ({ page, context }) => {
    await signIn(context, "bob", P, "/booking");
    await page.goto(`${P}/booking/calendar`);
    const res = await page.evaluate(async (slot) => {
      const r = await fetch("/booking/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "ชน", startTime: slot.start, endTime: slot.end }),
      });
      return { status: r.status, body: await r.json() };
    }, SLOT);
    expect(res.status).toBe(409);
    expect(res.body.error).toContain("ถูกจองแล้ว");
  });

  test("only the owner or an admin can cancel", async ({ page, context }) => {
    await signIn(context, "bob", P, "/booking");
    await page.goto(`${P}/booking/calendar`);
    const id = await page.evaluate(async () => {
      const list = await (await fetch("/booking/api/bookings")).json();
      return list.find((b: { title: string }) => b.title === "E2E ทดสอบจอง").id as string;
    });
    const asBob = await page.evaluate(async (bid) => (await fetch(`/booking/api/bookings/${bid}`, { method: "DELETE" })).status, id);
    expect(asBob).toBe(403);

    await context.clearCookies();
    await signIn(context, "admin", P, "/booking");
    await page.goto(`${P}/booking/calendar`);
    const asAdmin = await page.evaluate(async (bid) => {
      const r = await fetch(`/booking/api/bookings/${bid}`, { method: "DELETE" });
      return { status: r.status, body: await r.json() };
    }, id);
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.status).toBe("CANCELLED");
    expect(JSON.stringify(asAdmin.body)).not.toContain("lineUserId");
  });

  test("owner cancels from the calendar UI", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await page.goto(`${P}/booking/calendar`);
    // Create tomorrow-ish slot through the API, then cancel it in the UI.
    const created = await page.evaluate(async () => {
      const now = new Date();
      const bkk = new Date(now.getTime() + 7 * 3600_000);
      const y = bkk.getUTCFullYear();
      const m = bkk.getUTCMonth();
      const d = bkk.getUTCDate() + 1;
      const start = new Date(Date.UTC(y, m, d, 8, 0)); // 15:00 Bangkok tomorrow
      const end = new Date(start.getTime() + 30 * 60000);
      const r = await fetch("/booking/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "ยกเลิกจากหน้าจอ", startTime: start.toISOString(), endTime: end.toISOString() }),
      });
      return r.status;
    });
    expect(created).toBe(201);
    await page.reload();
    await page.getByRole("button", { name: "วันถัดไป" }).click();
    await page.getByText("ยกเลิกจากหน้าจอ").click();
    await page.getByRole("button", { name: "ยกเลิกการจอง" }).click();
    await expect(page.getByText("ยกเลิกการจองแล้ว")).toBeVisible();
    await expect(page.getByText("ยกเลิกจากหน้าจอ")).toHaveCount(0);
  });

  test("API guards: 401 without session, 400 on bad input", async ({ request, page, context }) => {
    const anon = await request.get(`${P}/booking/api/bookings`);
    expect(anon.status()).toBe(401);
    expect(anon.headers()["x-robots-tag"]).toBe("noindex");
    await signIn(context, "alice", P, "/booking");
    await page.goto(`${P}/booking/calendar`);
    const bad = await page.evaluate(async () => (await fetch("/booking/api/bookings", { method: "POST", body: "{not json" })).status);
    expect(bad).toBe(400);
  });

  test("sign out returns to login and drops the session", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await page.goto(`${P}/booking/calendar`);
    await page.getByRole("button", { name: "ออกจากระบบ" }).click();
    await expect(page).toHaveURL(`${P}/booking/login`);
    const cookies = await context.cookies(`${P}/booking/calendar`);
    expect(cookies.find((c) => c.name === "rbk.session-token")).toBeUndefined();
    await page.goto(`${P}/booking/calendar`);
    await expect(page).toHaveURL(/\/booking\/login/);
  });

  test("old domain calendar still works before the cutover", async ({ page, context }) => {
    await context.addCookies([{ name: "rbk_migration_preview", value: "NORMAL", url: L }]);
    await signIn(context, "alice", L, "");
    await page.goto(`${L}/`);
    const list = await page.evaluate(async () => (await fetch("/api/bookings")).json());
    expect(Array.isArray(list)).toBe(true);
  });

  test("cron: needs the secret, runs on both builds without double-sending", async ({ request }) => {
    expect((await request.get(`${P}/booking/api/cron/reminders`)).status()).toBe(401);
    const a = await request.get(`${P}/booking/api/cron/reminders`, { headers: { authorization: "Bearer e2e-cron-secret" } });
    expect(a.status()).toBe(200);
    const b = await request.get(`${L}/api/cron/reminders`, { headers: { authorization: "Bearer e2e-cron-secret" } });
    expect(b.status()).toBe(200);
    expect((await b.json()).remindersSent).toBe(0);
  });
});
