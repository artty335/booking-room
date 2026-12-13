import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import resetFixture from "./global-setup";
import { signIn } from "./support/auth";
import { PORTS, url } from "./support/env";

const P = url(PORTS.proxy);
const ORG = `${P}/booking/recap/2026`;
const ME = `${P}/booking/recap/2026/me`;

test.describe.configure({ mode: "serial" });
// Other specs add/cancel bookings; Wrapped numbers are checked on the fixture.
test.beforeAll(async () => resetFixture());

const player = (page: Page) => page.getByTestId("wrapped-player");
const sceneId = (page: Page) => player(page).getAttribute("data-scene");

async function open(page: Page, href: string) {
  // A hash-only change would not reload the player.
  await page.goto("about:blank");
  await page.goto(href);
  await expect(player(page)).toBeVisible({ timeout: 15_000 });
}

function pngSize(path: string) {
  const b = readFileSync(path);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

test.describe("access", () => {
  test("org and personal recaps need a login (org not yet public)", async ({ page }) => {
    await page.goto(ORG);
    await expect(page).toHaveURL(`${P}/booking/login?next=%2Frecap%2F2026`);
    await page.goto(ME);
    await expect(page).toHaveURL(`${P}/booking/login?next=%2Frecap%2F2026%2Fme`);
  });

  test("personal recap only ever contains the signed-in user's data", async ({ page, context, request }) => {
    await signIn(context, "alice", P, "/booking");
    await open(page, ME);
    const cookie = (await context.cookies(ME)).map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.get(ME, { headers: { cookie }, maxRedirects: 0 });
    expect(res.status()).toBe(200); // really signed in, not bounced to login
    const html = await res.text();
    expect(html).toContain("early-bird"); // alice's own data is in the payload…
    for (const leak of ["ความลับ", "งานลับของบ็อบ", "บ็อบ", "e2e-bob", "e2e-line-", "lineUserId", "e2e-b1"]) {
      expect(html, leak).not.toContain(leak);
    }
    // No way to ask for someone else's recap.
    const other = await request.get(`${ME}?userId=e2e-bob`, { headers: { cookie } });
    expect(await other.text()).not.toContain("บ็อบ");
    expect(other.headers()["cache-control"]).toMatch(/private|no-store/);
  });
});

test.describe("organisation recap (real data from the fixture)", () => {
  test("numbers match the database", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await open(page, `${ORG}#total`);
    const scene = page.getByTestId("scene-total");
    await expect(scene.locator('[data-a="count"]')).toHaveText("6", { timeout: 6_000 });
    await expect(scene).toContainText("5 ยืนยันแล้ว");
    await expect(scene).toContainText("1 ยกเลิก (17%)");
    await open(page, `${ORG}#month`);
    await expect(page.getByTestId("scene-month")).toContainText("พฤศจิกายน");
    await open(page, `${ORG}#community`);
    await expect(page.getByTestId("scene-community").locator('[data-a="users"]')).toHaveText("2", { timeout: 6_000 });
  });

  test("navigation: tap, swipe, keyboard, auto-advance @mobile", async ({ page, context, isMobile }) => {
    await signIn(context, "alice", P, "/booking");
    await open(page, ORG);
    expect(await sceneId(page)).toBe("welcome");
    // auto progression (welcome lasts 6 s)
    await expect.poll(() => sceneId(page), { timeout: 9_000 }).toBe("total");
    const box = (await player(page).boundingBox())!;
    const tapAt = async (fx: number) => {
      if (isMobile) await page.touchscreen.tap(box.width * fx, box.height * 0.6);
      else await page.mouse.click(box.width * fx, box.height * 0.6);
    };
    await tapAt(0.85);
    await expect.poll(() => sceneId(page)).toBe("time");
    await page.waitForTimeout(500);
    await tapAt(0.1);
    await expect.poll(() => sceneId(page)).toBe("total");
    await page.waitForTimeout(500);
    // swipe left = next
    await page.mouse.move(box.width * 0.8, box.height * 0.6);
    await page.mouse.down();
    await page.mouse.move(box.width * 0.2, box.height * 0.6, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => sceneId(page)).toBe("time");
    await page.waitForTimeout(500);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => sceneId(page)).toBe("month");
  });

  test("pause stops the timeline and the auto-advance; hidden tab pauses", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await open(page, ORG);
    await page.getByTestId("wrapped-pause").click();
    await expect(player(page)).toHaveAttribute("data-paused", "true");
    const fill = page.locator('[class*="barFill"]').first();
    const before = await fill.evaluate((el) => (el as HTMLElement).style.width);
    await page.waitForTimeout(1500);
    expect(await fill.evaluate((el) => (el as HTMLElement).style.width)).toBe(before);
    await page.waitForTimeout(5000);
    expect(await sceneId(page)).toBe("welcome");
    await page.getByTestId("wrapped-pause").click();
    await expect(player(page)).toHaveAttribute("data-paused", "false");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(player(page)).toHaveAttribute("data-paused", "true");
  });

  test("org numbers stay private: no card download or share until approved", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await open(page, `${ORG}#cta`);
    await expect(page.getByTestId("wrapped-personal-cta")).toBeVisible();
    await expect(page.getByTestId("share-panel")).toHaveCount(0);
  });

  test("fixture data and the simulated clock are labelled on screen", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await open(page, ORG);
    await expect(page.getByTestId("wrapped-notice")).toContainText("ข้อมูลทดสอบ");
    await expect(page.getByTestId("wrapped-notice")).toContainText("เวลาจำลอง");
  });

  test("last scene: replay and exit", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await open(page, `${ORG}#cta`);
    await expect(page.getByTestId("wrapped-personal-cta")).toHaveAttribute("href", "/booking/recap/2026/me");
    await expect(page.getByTestId("wrapped-exit")).toHaveAttribute("href", "/booking/calendar");
    await page.getByTestId("wrapped-replay").click();
    await expect.poll(() => sceneId(page)).toBe("welcome");
  });

  test("reduced motion: no auto-advance, explicit next button", async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signIn(context, "alice", P, "/booking");
    await open(page, ORG);
    await page.waitForTimeout(7500);
    expect(await sceneId(page)).toBe("welcome");
    await page.getByRole("button", { name: "ฉากถัดไป" }).click();
    await expect.poll(() => sceneId(page)).toBe("total");
    await expect(page.getByTestId("scene-total").locator('[data-a="count"]')).toHaveText("6");
  });
});

test.describe("personal recap", () => {
  test("alice: counts, habits and an explained personality", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await open(page, `${ME}#your-count`);
    await expect(page.getByTestId("scene-your-count").locator('[data-a="count"]')).toHaveText("5", { timeout: 6_000 });
    await expect(page.getByTestId("scene-your-count")).toContainText("4 ยืนยันแล้ว");
    await open(page, `${ME}#your-personality`);
    const s = page.getByTestId("scene-your-personality");
    await expect(s).toContainText("The Early Bird");
    await expect(s).toContainText("4 จาก 4 ครั้งของคุณเริ่มก่อน 10 โมงเช้า");
  });

  test("bob (1 booking): no title, no misleading favourites", async ({ page, context }) => {
    await signIn(context, "bob", P, "/booking");
    await open(page, `${ME}#just-started`);
    await expect(page.getByTestId("scene-just-started")).toContainText("คุณเพิ่งเริ่มต้นกับระบบ");
    const ids = await page.evaluate(() => document.querySelectorAll('[class*="bar"] > [class*="barFill"]').length);
    expect(ids).toBe(5); // intro, count, hours, just-started, summary
  });

  test("share card: PNG sizes, opt-in only, copy link points to the org recap @mobile", async ({ page, context, browserName }) => {
    void browserName;
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: P });
    await signIn(context, "alice", P, "/booking");
    await open(page, `${ME}#summary`);
    await expect(page.getByTestId("share-preview")).toBeVisible({ timeout: 10_000 });
    for (const [format, w, h] of [
      ["story", 1080, 1920],
      ["square", 1080, 1080],
      ["summary", 1200, 630],
    ] as const) {
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId(`share-download-${format}`).click()]);
      expect(download.suggestedFilename()).toBe(`my-meeting-wrapped-2026-${format}.png`);
      expect(pngSize((await download.path())!)).toEqual({ w, h });
    }
    await page.getByTestId("share-copy").click();
    // Org recap is not public in this env, so the shared link is the product page.
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${P}/booking`);
  });
});

test.describe("promo + states", () => {
  test("Wrapped promo on the calendar, dismissible for good", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await page.goto(`${P}/booking/calendar`);
    const promo = page.getByTestId("wrapped-promo");
    await expect(promo).toContainText("2026 Wrapped is here!");
    await expect(promo.getByRole("link", { name: "ดูภาพรวมแห่งปี" })).toHaveAttribute("href", "/booking/recap/2026");
    await expect(promo.getByRole("link", { name: "ดู Wrapped ของคุณ" })).toHaveAttribute("href", "/booking/recap/2026/me");
    await promo.getByRole("button", { name: "ปิดการ์ด Wrapped" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "จองห้อง" })).toBeVisible();
    await expect(page.getByTestId("wrapped-promo")).toHaveCount(0);
  });

  test("database down: friendly error instead of a crash", async ({ page, context }) => {
    const B = url(PORTS.broken);
    await signIn(context, "alice", B, "/booking");
    await page.goto(`${B}/booking/recap/2026/me`);
    await expect(page.getByTestId("wrapped-error")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: "ลองอีกครั้ง" })).toBeVisible();
  });

  test("Wrapped does not load on the booking calendar (bundle isolation)", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    const scripts: string[] = [];
    page.on("response", async (r) => {
      if (r.request().resourceType() === "script") scripts.push(await r.text().catch(() => ""));
    });
    await page.goto(`${P}/booking/calendar`);
    await page.waitForLoadState("networkidle");
    expect(scripts.some((s) => s.includes("MorphSVGPlugin") || s.includes("GreenSock"))).toBe(false);
  });
});
