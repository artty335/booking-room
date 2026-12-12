// Dev tool: JS weight per page and Wrapped frame rate in real Chrome.
//   BASE_URL=http://localhost:3102 SECRET_FILE=… node scripts/perf.mts
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { sessionCookie } from "../e2e/support/session.ts";

const base = process.env.BASE_URL ?? "http://localhost:3102";
const secret = readFileSync(process.env.SECRET_FILE!, "utf8").trim();
// UNCAPPED=1 lifts Chrome's vsync/frame-rate cap, so the numbers show how
// many frames per second the page *can* produce (headroom above 60).
const uncapped = process.env.UNCAPPED === "1";
const browser = await chromium.launch({
  channel: "chrome",
  args: uncapped ? ["--disable-frame-rate-limit", "--disable-gpu-vsync"] : [],
});

async function jsWeight(path: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addCookies([await sessionCookie({ secret, basePath: "/booking", baseURL: base, userId: "synthetic-user-1", role: "ADMIN" })]);
  const page = await ctx.newPage();
  await page.goto(`${base}/booking${path}`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const js = res.filter((e) => e.initiatorType === "script" || e.name.endsWith(".js"));
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    return {
      jsFiles: js.length,
      jsKB: Math.round(js.reduce((a, e) => a + (e.decodedBodySize || 0), 0) / 1024),
      jsTransferKB: Math.round(js.reduce((a, e) => a + (e.encodedBodySize || 0), 0) / 1024),
      domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
    };
  });
  await ctx.close();
  return r;
}

async function fps(label: string, throttle: number, viewport: { width: number; height: number }) {
  const ctx = await browser.newContext({ viewport });
  await ctx.addCookies([await sessionCookie({ secret, basePath: "/booking", baseURL: base, userId: "synthetic-user-1", role: "ADMIN" })]);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  await page.goto(`${base}/booking/recap/2026`);
  await page.waitForSelector('[data-testid="wrapped-player"]');
  await page.waitForTimeout(1500);
  const r = await page.evaluate(
    () =>
      new Promise<{ fps: number; p95FrameMs: number; longFrames: number }>((resolve) => {
        const times: number[] = [];
        let last = performance.now();
        const start = last;
        const step = (t: number) => {
          times.push(t - last);
          last = t;
          if (t - start < 12000) requestAnimationFrame(step);
          else {
            const sorted = [...times].sort((a, b) => a - b);
            resolve({
              fps: Math.round((times.length / ((t - start) / 1000)) * 10) / 10,
              p95FrameMs: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10,
              longFrames: times.filter((x) => x > 50).length,
            });
          }
        };
        requestAnimationFrame(step);
      }),
  );
  await ctx.close();
  return { label, throttle, ...r };
}

async function blank() {
  const page = await browser.newPage();
  await page.setContent("<p>baseline</p>");
  const fps = await page.evaluate(() => new Promise<number>((r) => { let n = 0; const s = performance.now(); const f = (t: number) => { n++; if (t - s < 3000) requestAnimationFrame(f); else r(Math.round(n / ((t - s) / 1000))); }; requestAnimationFrame(f); }));
  await page.close();
  return fps;
}
console.log(JSON.stringify({ uncapped, blankPageFps: await blank() }));
console.log(JSON.stringify({
  landing: await jsWeight("/"),
  calendar: await jsWeight("/calendar"),
  wrappedOrg: await jsWeight("/recap/2026"),
}, null, 1));
console.log(JSON.stringify(await fps("desktop 1440×900", 1, { width: 1440, height: 900 })));
console.log(JSON.stringify(await fps("mobile 390×844, CPU 4× slower", 4, { width: 390, height: 844 })));
await browser.close();
