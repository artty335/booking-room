// Dev tool: record the Wrapped film as a video (Playwright recordVideo).
//   OUT_DIR=… SECRET_FILE=… node scripts/wrapped-record.mts <route> <seconds> <WxH> <name>
import { chromium } from "@playwright/test";
import { readFileSync, renameSync } from "node:fs";
import { sessionCookie } from "../e2e/support/session.ts";

const base = process.env.BASE_URL ?? "http://localhost:3102";
const out = process.env.OUT_DIR!;
const [, , route, seconds, viewport, name] = process.argv;
const [w, h] = viewport.split("x").map(Number);
const secret = readFileSync(process.env.SECRET_FILE!, "utf8").trim();
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, recordVideo: { dir: out, size: { width: w, height: h } } });
await ctx.addCookies([await sessionCookie({ secret, basePath: "/booking", baseURL: base, userId: "synthetic-user-1", role: "ADMIN" })]);
const page = await ctx.newPage();
await page.goto(`${base}${route}`);
await page.waitForTimeout(Number(seconds) * 1000);
const video = page.video();
await ctx.close();
await browser.close();
const path = await video!.path();
renameSync(path, `${out}/${name}.webm`);
console.log(`${out}/${name}.webm`);
