// Renders design/og-booking.html to public/og/booking.png (1200×630).
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";
const html = fileURLToPath(new URL("../design/og-booking.html", import.meta.url));
const out = fileURLToPath(new URL("../public/og/booking.png", import.meta.url));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`file://${html}`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
await page.screenshot({ path: out });
await browser.close();
console.log(out);
