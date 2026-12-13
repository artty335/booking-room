import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { sessionCookie } from "../e2e/support/session.ts";

const SP = "/private/tmp/claude-501/-Users-artty335/b86cae5b-708a-481e-bdf2-2a4923c3e8a2/scratchpad";
const secret = readFileSync(`${SP}/secret.txt`, "utf8").trim();
const base = "http://localhost:3102";
const [, , route, scenesArg, viewport, wait] = process.argv;
const [w, h] = (viewport ?? "390x844").split("x").map(Number);
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
await ctx.addCookies([await sessionCookie({ secret, basePath: "/booking", baseURL: base, userId: "synthetic-user-1", role: "ADMIN" })]);
const page = await ctx.newPage();
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
for (const sc of (scenesArg ?? "").split(",")) {
  await page.goto("about:blank");
  await page.goto(`${base}${route}${sc ? `#${sc}` : ""}`);
  await page.waitForSelector('[data-testid="wrapped-player"], main, h1', { state: 'attached', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(Number(wait ?? 3500));
  // freeze so the screenshot is stable
  await page.evaluate(() => (window as any).gsap?.globalTimeline?.pause?.());
  const file = `${process.env.OUT_DIR ?? `${SP}/shots`}/${route.replace(/\W+/g, "_")}-${sc || "root"}-${w}x${h}.png`;
  await page.screenshot({ path: file });
  console.log(file);
}
console.log("errors:", errors.slice(0, 5));
await browser.close();
