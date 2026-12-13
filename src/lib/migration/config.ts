// Migration schedule + switches. Everything is read from environment
// variables with safe defaults, so merging the code alone shows the banner on
// the default date and never cuts over: MIGRATION_READY defaults to false.
//
// Times are absolute instants. Values without an explicit offset are read as
// Asia/Bangkok (+07:00), which is the timezone the owner works in.

export const MIGRATION_MODES = [
  "NORMAL",
  "ANNOUNCEMENT",
  "MIGRATED",
  "PERMANENT_REDIRECT",
] as const;
export type MigrationMode = (typeof MIGRATION_MODES)[number];

export const DEFAULT_SCHEDULE = {
  // Owner, 13 Dec 2026: banner from today, move on 17 Dec (was 16 / 20 Dec).
  announcementAt: "2026-12-13T00:00:00+07:00",
  cutoverAt: "2026-12-17T00:00:00+07:00",
  redirectAt: "2027-01-03T00:00:00+07:00",
  targetUrl: "https://ritthiart.com/booking",
} as const;

export type MigrationConfig = {
  announcementAt: Date;
  cutoverAt: Date;
  redirectAt: Date;
  /** Absolute URL of the new home, no trailing slash. */
  targetUrl: string;
  ready: boolean;
  override: MigrationMode | null;
  /** Human-readable problems found while parsing; shown on the status page. */
  errors: string[];
};

type Env = Record<string, string | undefined>;

const HAS_OFFSET = /(?:[zZ]|[+-]\d{2}:?\d{2})$/;

export function parseBangkokInstant(raw: string): Date | null {
  let value = raw.trim();
  if (!value) return null;
  // A bare date means midnight Bangkok of that day.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) value = `${value}T00:00:00`;
  const withOffset = HAS_OFFSET.test(value) ? value : `${value}+07:00`;
  const ms = Date.parse(withOffset);
  return Number.isNaN(ms) ? null : new Date(ms);
}

function readInstant(
  env: Env,
  key: string,
  fallback: string,
  errors: string[],
): Date {
  const raw = env[key];
  if (raw === undefined || raw.trim() === "") {
    return parseBangkokInstant(fallback)!;
  }
  const parsed = parseBangkokInstant(raw);
  if (!parsed) {
    errors.push(`${key}="${raw}" อ่านเป็นวันเวลาไม่ได้ ใช้ค่าเริ่มต้น ${fallback}`);
    return parseBangkokInstant(fallback)!;
  }
  return parsed;
}

function readTargetUrl(env: Env, errors: string[]): string {
  const raw = env.MIGRATION_TARGET_URL?.trim();
  if (!raw) return DEFAULT_SCHEDULE.targetUrl;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      errors.push(`MIGRATION_TARGET_URL ต้องเป็น https ใช้ค่าเริ่มต้นแทน`);
      return DEFAULT_SCHEDULE.targetUrl;
    }
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    errors.push(`MIGRATION_TARGET_URL="${raw}" ไม่ใช่ URL ใช้ค่าเริ่มต้นแทน`);
    return DEFAULT_SCHEDULE.targetUrl;
  }
}

export function parseMode(raw: string | undefined | null): MigrationMode | null {
  if (!raw) return null;
  const value = raw.trim().toUpperCase();
  return (MIGRATION_MODES as readonly string[]).includes(value)
    ? (value as MigrationMode)
    : null;
}

export function readMigrationConfig(env: Env = process.env): MigrationConfig {
  const errors: string[] = [];
  let announcementAt = readInstant(env, "MIGRATION_ANNOUNCEMENT_AT", DEFAULT_SCHEDULE.announcementAt, errors);
  let cutoverAt = readInstant(env, "MIGRATION_CUTOVER_AT", DEFAULT_SCHEDULE.cutoverAt, errors);
  let redirectAt = readInstant(env, "MIGRATION_REDIRECT_AT", DEFAULT_SCHEDULE.redirectAt, errors);

  if (!(announcementAt <= cutoverAt && cutoverAt <= redirectAt)) {
    errors.push(
      "ลำดับเวลาไม่ถูกต้อง (ต้องเป็น ประกาศ ≤ ย้ายระบบ ≤ redirect ถาวร) ใช้ตารางเวลาเริ่มต้นทั้งชุดแทน",
    );
    announcementAt = parseBangkokInstant(DEFAULT_SCHEDULE.announcementAt)!;
    cutoverAt = parseBangkokInstant(DEFAULT_SCHEDULE.cutoverAt)!;
    redirectAt = parseBangkokInstant(DEFAULT_SCHEDULE.redirectAt)!;
  }

  const rawOverride = env.MIGRATION_MODE_OVERRIDE?.trim();
  const override = parseMode(rawOverride);
  if (rawOverride && !override) {
    errors.push(`MIGRATION_MODE_OVERRIDE="${rawOverride}" ไม่รู้จัก จึงไม่ใช้`);
  }

  return {
    announcementAt,
    cutoverAt,
    redirectAt,
    targetUrl: readTargetUrl(env, errors),
    // Only the exact string "true" opens the cutover — "1", "yes" or a typo
    // keeps the old system running.
    ready: env.MIGRATION_READY?.trim() === "true",
    override,
    errors,
  };
}

/**
 * Previewing other modes (and faking the clock) is for development and
 * staging. On a production deployment only an ADMIN session may preview, and
 * MIGRATION_PREVIEW_NOW is ignored entirely.
 */
export function isPreviewEnvironment(env: Env = process.env): boolean {
  if (env.VERCEL_ENV === "production") return false;
  return env.MIGRATION_PREVIEW_ENABLED?.trim() === "true";
}

export function serverNow(env: Env = process.env): Date {
  if (isPreviewEnvironment(env) && env.MIGRATION_PREVIEW_NOW) {
    const fake = parseBangkokInstant(env.MIGRATION_PREVIEW_NOW);
    if (fake) return fake;
  }
  return new Date();
}
