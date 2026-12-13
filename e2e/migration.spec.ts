import { expect, test, type BrowserContext } from "@playwright/test";
import { signIn } from "./support/auth";
import { PORTS, TARGET, url } from "./support/env";

const L = url(PORTS.legacy); // MIGRATION_READY=false
const LR = url(PORTS.legacyReady); // MIGRATION_READY=true

async function preview(context: BrowserContext, base: string, mode: string) {
  await context.addCookies([{ name: "rbk_migration_preview", value: mode, url: base }]);
}

const cookieHeader = (mode: string) => ({ cookie: `rbk_migration_preview=${mode}` });

test.describe("old domain — NORMAL", () => {
  test("front door still goes to login / calendar, no banner", async ({ page, context }) => {
    await preview(context, L, "NORMAL");
    await page.goto(`${L}/`);
    await expect(page).toHaveURL(`${L}/login`);
    await expect(page.getByTestId("migration-banner")).toHaveCount(0);
    await signIn(context, "alice", L, "");
    await page.goto(`${L}/`);
    await expect(page).toHaveURL(`${L}/`);
    await expect(page.getByRole("button", { name: "จองห้อง" })).toBeVisible();
  });

  test("the moving page does not exist before the cutover", async ({ request }) => {
    const res = await request.get(`${L}/moved`, { headers: cookieHeader("NORMAL") });
    expect(res.status()).toBe(404);
  });
});

test.describe("old domain — ANNOUNCEMENT banner", () => {
  test("shows the notice, no red alert, link only when ready @mobile", async ({ page, context }) => {
    await preview(context, L, "ANNOUNCEMENT");
    await page.goto(`${L}/login`);
    const banner = page.getByTestId("migration-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("แจ้งเปลี่ยนแปลงเว็บไซต์");
    await expect(banner).toContainText("ตั้งแต่วันที่ 17 ธันวาคม 2569");
    await expect(page.getByTestId("migration-banner-teaser")).toContainText("2026 Meeting Wrapped");
    await expect(banner).toContainText("บัญชีและข้อมูลการจองเดิมจะยังคงอยู่");
    await expect(banner.getByRole("link", { name: "ไปยังเว็บไซต์ใหม่" })).toHaveCount(0);
    const bg = await banner.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe("rgb(234, 244, 218)");
    // Booking still works: the login button is right there.
    await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย LINE" })).toBeVisible();
  });

  test("can be closed for now and stays closed on reload", async ({ page, context }) => {
    await preview(context, L, "ANNOUNCEMENT");
    await page.goto(`${L}/login`);
    await page.getByRole("button", { name: "ปิดประกาศชั่วคราว" }).click();
    await expect(page.getByTestId("migration-banner")).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย LINE" })).toBeVisible();
    await expect(page.getByTestId("migration-banner")).toHaveCount(0);
  });

  test("links to the new home once MIGRATION_READY is true", async ({ page, context }) => {
    await preview(context, LR, "ANNOUNCEMENT");
    await page.goto(`${LR}/login`);
    await expect(page.getByRole("link", { name: "ไปยังเว็บไซต์ใหม่" })).toHaveAttribute("href", TARGET);
  });

  test("banner is on the calendar too and does not block booking", async ({ page, context }) => {
    await preview(context, L, "ANNOUNCEMENT");
    await signIn(context, "alice", L, "");
    await page.goto(`${L}/`);
    await expect(page.getByTestId("migration-banner")).toBeVisible();
    await page.getByRole("button", { name: "จองห้อง" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("visual: banner on the login page", async ({ page, context }) => {
    await preview(context, L, "ANNOUNCEMENT");
    await page.goto(`${L}/login`);
    await expect(page).toHaveScreenshot("legacy-login-banner.png");
  });
});

test.describe("old domain — cutover gate", () => {
  test("MIGRATED is refused while MIGRATION_READY=false (banner keeps running)", async ({ page, context, request }) => {
    await preview(context, L, "MIGRATED");
    await page.goto(`${L}/login`);
    await expect(page.getByTestId("migration-banner")).toBeVisible();
    const res = await request.post(`${L}/api/bookings`, { headers: cookieHeader("MIGRATED"), data: {} });
    expect(res.status()).toBe(401); // normal API behaviour, not frozen
  });
});

test.describe("old domain — MIGRATED (approved)", () => {
  test("front door shows the moving page with the new address", async ({ page, context }) => {
    await preview(context, LR, "MIGRATED");
    await page.goto(`${LR}/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("เราย้ายบ้านใหม่แล้ว!");
    await expect(page.getByTestId("moved-cta")).toHaveAttribute("href", TARGET);
    await expect(page.getByTestId("moved-wrapped-cta")).toHaveAttribute("href", `${TARGET}/recap/2026/me`);
    await expect(page.getByText("ใช้งานด้วยบัญชีเดิมได้ตามปกติ")).toBeVisible();
    await expect(page.getByText("ข้อมูลและประวัติการจองเดิมยังคงอยู่")).toBeVisible();
    await expect(page.getByText("ไม่จำเป็นต้องสมัครสมาชิกใหม่")).toBeVisible();
    await expect(page.getByText("Powered by")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("visual: moving page @mobile", async ({ page, context }) => {
    await preview(context, LR, "MIGRATED");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${LR}/`);
    await expect(page).toHaveScreenshot("legacy-moved.png", { fullPage: true });
  });

  test("deep links redirect (307, no-store) to the matching new URL", async ({ request }) => {
    for (const [from, to] of [
      ["/login", `${TARGET}/login`],
      ["/calendar", `${TARGET}/calendar`],
      ["/recap/2026/me", `${TARGET}/recap/2026/me`],
      ["/whatever", TARGET],
    ]) {
      const res = await request.get(`${LR}${from}`, { headers: cookieHeader("MIGRATED"), maxRedirects: 0 });
      expect(res.status(), from).toBe(307);
      expect(res.headers()["location"], from).toBe(to);
      expect(res.headers()["cache-control"], from).toContain("no-store");
    }
  });

  test("the old address stops taking bookings (410)", async ({ request }) => {
    const res = await request.post(`${LR}/api/bookings`, { headers: cookieHeader("MIGRATED"), data: { title: "x" } });
    expect(res.status()).toBe(410);
    expect((await res.json()).movedTo).toBe(TARGET);
  });
});

test.describe("old domain — PERMANENT_REDIRECT", () => {
  test("301 in one hop, keeps safe query, drops secrets", async ({ request }) => {
    const res = await request.get(`${LR}/calendar?utm_source=line&code=abc&callbackUrl=https://evil.example`, {
      headers: cookieHeader("PERMANENT_REDIRECT"),
      maxRedirects: 0,
    });
    expect(res.status()).toBe(301);
    expect(res.headers()["location"]).toBe(`${TARGET}/calendar?utm_source=line`);
    const root = await request.get(`${LR}/`, { headers: cookieHeader("PERMANENT_REDIRECT"), maxRedirects: 0 });
    expect(root.headers()["location"]).toBe(TARGET);
  });

  test("auth callbacks are never forwarded with their code", async ({ request }) => {
    const res = await request.get(`${LR}/api/auth/callback/line?code=secret&state=s`, {
      headers: cookieHeader("PERMANENT_REDIRECT"),
      maxRedirects: 0,
    });
    expect(res.status()).toBe(410);
    expect(res.headers()["location"]).toBeUndefined();
  });

  test("rollback: removing the override/preview returns to the normal site", async ({ request }) => {
    const res = await request.get(`${LR}/login`, { headers: cookieHeader("NORMAL"), maxRedirects: 0 });
    expect(res.status()).toBe(200);
  });
});

test.describe("status page", () => {
  test("visible in a preview environment", async ({ page }) => {
    await page.goto(`${L}/migration-status`);
    await expect(page.getByRole("heading", { name: "สถานะการย้ายระบบ" })).toBeVisible();
    await expect(page.getByText("MIGRATION_READY", { exact: true })).toBeVisible();
  });

  test("hidden from the public on a non-preview deployment, visible to ADMIN", async ({ page, context, request }) => {
    const B = url(PORTS.broken);
    const anon = await request.get(`${B}/booking/migration-status`);
    expect(anon.status()).toBe(404);
    await signIn(context, "bob", B, "/booking");
    const res = await page.goto(`${B}/booking/migration-status`);
    expect(res?.status()).toBe(404);
    await context.clearCookies();
    await signIn(context, "admin", B, "/booking");
    await page.goto(`${B}/booking/migration-status`);
    await expect(page.getByRole("heading", { name: "สถานะการย้ายระบบ" })).toBeVisible();
  });
});
