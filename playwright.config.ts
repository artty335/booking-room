import { defineConfig } from "@playwright/test";
import { E2E_DB, E2E_SECRET, PORTS, PROXY_SECRET, url } from "./e2e/support/env";

// Build both flavours first:  npm run e2e:build
// Then:                       npm run e2e
//
// Servers (all production builds, local Postgres `booking_room_e2e`):
//   :3101 legacy build, MIGRATION_READY=false      (old domain)
//   :3105 legacy build, MIGRATION_READY=true       (old domain after approval)
//   :3102 /booking build, behind the proxy         (new home)
//   :3104 proxy = the Cloudflare Worker code        (stands in for ritthiart.com)
//   :3106 /booking build with a dead database      (error states)

const common = {
  ...process.env,
  NODE_ENV: "production",
  DATABASE_URL: E2E_DB,
  AUTH_SECRET: E2E_SECRET,
  LINE_LOGIN_CLIENT_ID: "1234567890",
  LINE_LOGIN_CLIENT_SECRET: "e2e-line-secret",
  CRON_SECRET: "e2e-cron-secret",
  LINE_MESSAGING_CHANNEL_ACCESS_TOKEN: "",
  RESEND_API_KEY: "",
  MIGRATION_PREVIEW_NOW: "",
  MIGRATION_MODE_OVERRIDE: "",
  WRAPPED_ORG_PUBLIC: "",
  PROXY_SHARED_SECRET: "",
};

const legacy = (port: number, ready: boolean) => ({
  command: `npx next start -p ${port}`,
  url: `${url(port)}/login`,
  reuseExistingServer: false,
  timeout: 60_000,
  env: {
    ...common,
    NEXT_DIST_DIR: ".next-legacy",
    BOOKING_BASE_PATH: "",
    AUTH_URL: url(port),
    MIGRATION_READY: ready ? "true" : "false",
    MIGRATION_PREVIEW_ENABLED: "true",
  },
});

const booking = (port: number, extra: Record<string, string>) => ({
  command: `npx next start -p ${port}`,
  // The cron route answers 401 without redirecting (the proxy-secret check
  // would otherwise bounce readiness probes to the not-yet-started proxy).
  url: `${url(port)}/booking/api/cron/reminders`,
  reuseExistingServer: false,
  timeout: 60_000,
  env: {
    ...common,
    NEXT_DIST_DIR: ".next-booking",
    // next start re-reads next.config: the base path must be set at runtime too.
    BOOKING_BASE_PATH: "/booking",
    AUTH_URL: `${url(PORTS.proxy)}/booking/api/auth`,
    MIGRATION_TARGET_URL: `${url(PORTS.proxy)}/booking`,
    MIGRATION_READY: "true",
    // Launch day: Wrapped and the promo are open.
    MIGRATION_PREVIEW_NOW: "2026-12-21T09:00:00+07:00",
    MIGRATION_PREVIEW_ENABLED: "true",
    ...extra,
  },
});

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "test-results/e2e-results.json" }]],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" } },
  use: {
    channel: "chrome",
    locale: "th-TH",
    timezoneId: "Asia/Bangkok",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "mobile",
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
      grep: /@mobile/,
    },
  ],
  webServer: [
    legacy(PORTS.legacy, false),
    legacy(PORTS.legacyReady, true),
    booking(PORTS.booking, { PROXY_SHARED_SECRET: PROXY_SECRET }),
    {
      command: "node e2e/support/proxy-server.mts",
      url: `${url(PORTS.proxy)}/booking/login`,
      reuseExistingServer: false,
      env: { ...process.env, PORT: String(PORTS.proxy), UPSTREAM_ORIGIN: url(PORTS.booking), PROXY_SHARED_SECRET: PROXY_SECRET },
    },
    // Not a preview environment (status page must be hidden); the schedule is
    // moved into the past so Wrapped is open by the real clock.
    booking(PORTS.broken, {
      DATABASE_URL: "postgresql://nobody@localhost:5999/nothing",
      MIGRATION_PREVIEW_ENABLED: "false",
      MIGRATION_PREVIEW_NOW: "",
      MIGRATION_ANNOUNCEMENT_AT: "2026-11-01T00:00:00+07:00",
      MIGRATION_CUTOVER_AT: "2026-12-01T00:00:00+07:00",
      MIGRATION_REDIRECT_AT: "2027-06-01T00:00:00+07:00",
    }),
  ],
});
