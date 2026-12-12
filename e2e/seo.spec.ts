import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { PORTS, url } from "./support/env";

const P = url(PORTS.proxy);
const CANONICAL = `${P}/booking`; // MIGRATION_TARGET_URL in the E2E env

test.describe("public landing page", () => {
  test("technical SEO basics @mobile", async ({ page }) => {
    await page.goto(`${P}/booking`);
    await expect(page).toHaveTitle(/ระบบจองห้องประชุมออนไลน์/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /LINE/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", CANONICAL);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index, follow/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${CANONICAL}/og/booking.png`);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    const types = (JSON.parse(ld!) as { "@type": string }[]).map((x) => x["@type"]);
    expect(types).toEqual(["WebApplication", "BreadcrumbList", "FAQPage"]);
    expect(await page.locator("img:not([alt])").count()).toBe(0);
    const og = await page.request.get(`${P}/booking/og/booking.png`);
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toBe("image/png");
  });

  test("content: login CTA, contact CTA, Wrapped link, no invented features", async ({ page }) => {
    await page.goto(`${P}/booking`);
    await expect(page.getByTestId("landing-primary-cta")).toHaveAttribute("href", "/booking/login");
    await expect(page.getByRole("link", { name: "ติดต่อ Ritthiart" })).toHaveAttribute("href", /^mailto:art@ritthiart\.com/);
    await expect(page.getByRole("link", { name: "ดูภาพรวมแห่งปี" })).toHaveAttribute("href", "/booking/recap/2026");
    await expect(page.getByText("ข้อมูลสมมติ")).toBeVisible();
    await expect(page.getByText("ตอนนี้ระบบดูแลห้องประชุม 205เพียงห้องเดียว")).toBeAttached();
  });

  test("signed-in visitors get 'go to calendar' instead of login", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    await page.goto(`${P}/booking`);
    await expect(page.getByTestId("landing-primary-cta")).toHaveAttribute("href", "/booking/calendar");
  });

  test("visual: landing desktop + mobile @mobile", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${P}/booking`);
    await expect(page).toHaveScreenshot("landing.png", { fullPage: true });
  });
});

test.describe("indexing rules", () => {
  test("sitemap lists only public pages", async ({ request }) => {
    const xml = await (await request.get(`${P}/booking/sitemap.xml`)).text();
    expect(xml).toContain(`<loc>${CANONICAL}</loc>`);
    expect(xml).not.toContain("/calendar");
    expect(xml).not.toContain("/recap/2026/me");
    expect(xml).not.toContain("/recap/2026<"); // org recap is not public in this env
  });

  test("private pages are noindex (and still require auth)", async ({ page, context }) => {
    await signIn(context, "alice", P, "/booking");
    for (const path of ["/calendar", "/recap/2026", "/recap/2026/me"]) {
      await page.goto(`${P}/booking${path}`);
      await expect(page.locator('meta[name="robots"]'), path).toHaveAttribute("content", /noindex/);
    }
  });
});
