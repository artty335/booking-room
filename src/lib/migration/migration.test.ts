import { describe, expect, it } from "vitest";
import { isPreviewEnvironment, parseBangkokInstant, readMigrationConfig, serverNow } from "./config";
import { mapLegacyUrl } from "./legacy-map";
import { isNewHomeLive, resolveMigrationMode } from "./mode";

const at = (s: string) => parseBangkokInstant(s)!;
const cfg = (env: Record<string, string> = {}) => readMigrationConfig(env);

describe("migration config", () => {
  it("defaults: schedule from the brief, READY false, no override", () => {
    const c = cfg();
    expect(c.announcementAt.toISOString()).toBe("2026-12-12T17:00:00.000Z");
    expect(c.cutoverAt.toISOString()).toBe("2026-12-16T17:00:00.000Z");
    expect(c.redirectAt.toISOString()).toBe("2027-01-02T17:00:00.000Z");
    expect(c.targetUrl).toBe("https://ritthiart.com/booking");
    expect(c.ready).toBe(false);
    expect(c.override).toBeNull();
    expect(c.errors).toEqual([]);
  });

  it("reads times without an offset as Asia/Bangkok", () => {
    expect(at("2026-12-20T00:00").toISOString()).toBe("2026-12-19T17:00:00.000Z");
    expect(at("2026-12-20T00:00:00Z").toISOString()).toBe("2026-12-20T00:00:00.000Z");
  });

  it("only the exact string 'true' opens the cutover", () => {
    for (const v of ["1", "yes", "TRUE ", "True", "false", ""]) {
      expect(cfg({ MIGRATION_READY: v }).ready, v).toBe(v.trim() === "true");
    }
    expect(cfg({ MIGRATION_READY: " true " }).ready).toBe(true);
  });

  it("falls back to the default schedule when the order is wrong", () => {
    const c = cfg({ MIGRATION_CUTOVER_AT: "2026-12-10T00:00" });
    expect(c.errors.length).toBe(1);
    expect(c.cutoverAt.toISOString()).toBe("2026-12-16T17:00:00.000Z");
  });

  it("rejects bad dates, non-https targets and unknown overrides", () => {
    const c = cfg({
      MIGRATION_ANNOUNCEMENT_AT: "next tuesday",
      MIGRATION_TARGET_URL: "http://evil.example/booking",
      MIGRATION_MODE_OVERRIDE: "BOGUS",
    });
    expect(c.errors.length).toBe(3);
    expect(c.targetUrl).toBe("https://ritthiart.com/booking");
    expect(c.override).toBeNull();
  });

  it("strips query, hash and trailing slash from the target", () => {
    expect(cfg({ MIGRATION_TARGET_URL: "https://ritthiart.com/booking/?a=1#x" }).targetUrl).toBe(
      "https://ritthiart.com/booking",
    );
  });

  it("never fakes the clock on production", () => {
    const prod = { VERCEL_ENV: "production", MIGRATION_PREVIEW_ENABLED: "true", MIGRATION_PREVIEW_NOW: "2030-01-01" };
    expect(isPreviewEnvironment(prod)).toBe(false);
    expect(serverNow(prod).getFullYear()).toBeLessThan(2030);
    const staging = { VERCEL_ENV: "preview", MIGRATION_PREVIEW_ENABLED: "true", MIGRATION_PREVIEW_NOW: "2030-01-01" };
    expect(serverNow(staging).toISOString()).toBe("2029-12-31T17:00:00.000Z");
  });
});

describe("resolveMigrationMode (server time is the source of truth)", () => {
  const ready = cfg({ MIGRATION_READY: "true" });
  const notReady = cfg();

  it.each([
    ["before 13 Dec", "2026-12-12T23:59:59", "NORMAL"],
    ["exactly when the banner starts", "2026-12-13T00:00:00", "ANNOUNCEMENT"],
    ["during the announcement", "2026-12-15T12:00:00", "ANNOUNCEMENT"],
    ["one second before cutover", "2026-12-16T23:59:59", "ANNOUNCEMENT"],
    ["exactly at cutover", "2026-12-17T00:00:00", "MIGRATED"],
    ["one second before the permanent redirect", "2027-01-02T23:59:59", "MIGRATED"],
    ["exactly at the permanent redirect", "2027-01-03T00:00:00", "PERMANENT_REDIRECT"],
  ])("%s → %s", (_label, when, expected) => {
    expect(resolveMigrationMode(ready, at(when)).mode).toBe(expected);
  });

  it("does not cut over while MIGRATION_READY is false", () => {
    const s = resolveMigrationMode(notReady, at("2026-12-17T00:00:00"));
    expect(s).toEqual({ mode: "ANNOUNCEMENT", reason: "cutover-waiting-for-ready", cutoverPending: true });
    expect(resolveMigrationMode(notReady, at("2027-02-01T00:00")).mode).toBe("ANNOUNCEMENT");
  });

  it("override wins over the schedule, but still needs READY for cutover modes", () => {
    const overrideNormal = cfg({ MIGRATION_READY: "true", MIGRATION_MODE_OVERRIDE: "NORMAL" });
    expect(resolveMigrationMode(overrideNormal, at("2027-01-10T00:00")).mode).toBe("NORMAL");
    const blocked = cfg({ MIGRATION_MODE_OVERRIDE: "PERMANENT_REDIRECT" });
    expect(resolveMigrationMode(blocked, at("2026-12-01T00:00"))).toMatchObject({
      mode: "ANNOUNCEMENT",
      reason: "override-blocked-not-ready",
    });
  });

  it("rollback: override MIGRATED during the redirect phase stops the 301s", () => {
    const c = cfg({ MIGRATION_READY: "true", MIGRATION_MODE_OVERRIDE: "MIGRATED" });
    expect(resolveMigrationMode(c, at("2027-01-05T00:00")).mode).toBe("MIGRATED");
  });

  it("preview behaves like an override", () => {
    expect(resolveMigrationMode(ready, at("2026-12-01T00:00"), "MIGRATED").reason).toBe("preview");
    expect(resolveMigrationMode(notReady, at("2026-12-01T00:00"), "MIGRATED").mode).toBe("ANNOUNCEMENT");
  });

  it("isNewHomeLive needs both READY and the cutover time", () => {
    expect(isNewHomeLive(ready, at("2026-12-16T23:59:59"))).toBe(false);
    expect(isNewHomeLive(ready, at("2026-12-17T00:00:00"))).toBe(true);
    expect(isNewHomeLive(notReady, at("2026-12-25T00:00:00"))).toBe(false);
  });
});

describe("mapLegacyUrl (deep links)", () => {
  const T = "https://ritthiart.com/booking";
  it.each([
    ["/", "", `${T}`],
    ["/login", "", `${T}/login`],
    ["/calendar", "", `${T}/calendar`],
    ["/calendar/", "", `${T}/calendar`],
    ["/recap/2026/me", "", `${T}/recap/2026/me`],
    ["/205.png", "", `${T}/205.png`],
    ["/no-such-page", "", `${T}`],
  ])("%s → %s", (path, search, expected) => {
    expect(mapLegacyUrl(path, search, T)).toEqual({ kind: "redirect", url: expected });
  });

  it("keeps only utm_* parameters and drops tokens / callback URLs", () => {
    const r = mapLegacyUrl(
      "/login",
      "?callbackUrl=https://evil.example&code=abc&state=xyz&utm_source=line&utm_campaign=move&token=t",
      T,
    );
    expect(r).toEqual({ kind: "redirect", url: `${T}/login?utm_source=line&utm_campaign=move` });
  });

  it("never redirects API calls (no auth codes cross domains)", () => {
    expect(mapLegacyUrl("/api/auth/callback/line", "?code=secret", T)).toEqual({ kind: "api-gone" });
    expect(mapLegacyUrl("/api/bookings", "", T)).toEqual({ kind: "api-gone" });
  });

  it("produces a single hop (target is the final URL, not another legacy URL)", () => {
    const r = mapLegacyUrl("/login", "", T);
    expect(r.kind === "redirect" && r.url.startsWith(T)).toBe(true);
  });
});

import { appPath, safeNextPath } from "@/lib/base-path";

describe("base path helpers", () => {
  it("appPath strips only a real base-path prefix", () => {
    expect(appPath("/booking", "/booking")).toBe("/");
    expect(appPath("/booking/calendar", "/booking")).toBe("/calendar");
    expect(appPath("/bookings", "/booking")).toBe("/bookings");
    expect(appPath("/calendar", "")).toBe("/calendar");
  });
  it("safeNextPath refuses open redirects", () => {
    expect(safeNextPath("/recap/2026/me")).toBe("/recap/2026/me");
    for (const bad of ["//evil.example", "https://evil.example", "/\\evil", "javascript:alert(1)", "/api/bookings", "/login?x"]) {
      expect(safeNextPath(bad), bad).toBeNull();
    }
  });
});
