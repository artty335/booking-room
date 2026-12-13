// Dev tool: capture frames across a scene change to review motion.
//   node scripts/wrapped-frames.mts <route> <fromSceneId> <frames> <intervalMs> [WxH]
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { sessionCookie } from "../e2e/support/session.ts";

const SP = process.env.SHOTS_DIR ?? "/tmp";
const secret = readFileSync(process.env.SECRET_FILE ?? `${SP}/secret.txt`, "utf8").trim();
const base = process.env.BASE_URL ?? "http://localhost:3102";
const [, , route, from, framesArg, intervalArg, viewport] = process.argv;
const [w, h] = (viewport ?? "390x844").split("x").map(Number);
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
await ctx.addCookies([await sessionCookie({ secret, basePath: "/booking", baseURL: base, userId: "synthetic-user-1", role: "ADMIN" })]);
const page = await ctx.newPage();
await page.goto(`${base}${route}#${from}`);
await page.waitForTimeout(5000);
await page.click('[data-testid="wrapped-next"]');
const frames = Number(framesArg ?? 12);
for (let i = 0; i < frames; i++) {
  await page.screenshot({ path: `${SP}/frame-${String(i).padStart(2, "0")}.png` });
  await page.waitForTimeout(Number(intervalArg ?? 120));
}
await browser.close();
