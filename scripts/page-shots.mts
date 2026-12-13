// Dev tool: full-page screenshots of app pages, signed out and signed in.
//   node scripts/page-shots.mts <basePath> <path,path> <WxH> [in|out]
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { sessionCookie } from "../e2e/support/session.ts";

const SP = process.env.SHOTS_DIR ?? "/tmp";
const base = process.env.BASE_URL ?? "http://localhost:3102";
const [, , basePath, paths, viewport, mode] = process.argv;
const [w, h] = (viewport ?? "390x844").split("x").map(Number);
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
if (mode === "in") {
  const secret = readFileSync(process.env.SECRET_FILE ?? `${SP}/secret.txt`, "utf8").trim();
  await ctx.addCookies([await sessionCookie({ secret, basePath, baseURL: base, userId: "synthetic-user-3", role: "USER", name: "ทดสอบ ชนินทร์" })]);
}
const page = await ctx.newPage();
for (const p of paths.split(",")) {
  await page.goto(`${base}${basePath}${p}`);
  await page.waitForTimeout(1800);
  const file = `${SP}/page${p.replace(/\W+/g, "_") || "_root"}-${mode ?? "out"}-${w}.png`;
  await page.screenshot({ path: file, fullPage: true });
  console.log(file);
}
await browser.close();
