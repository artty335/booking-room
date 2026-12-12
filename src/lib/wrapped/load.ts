import { prisma } from "@/lib/prisma";
import { isPreviewEnvironment, parseBangkokInstant, serverNow } from "@/lib/migration/config";
import { thaiShortDate } from "./share-data";
import { bangkokYearRange, computeOrgStats, computePersonalStats, type BookingRow } from "./analytics";

export const WRAPPED_YEAR = 2026;

// Only the columns the formulas need: no titles, no names, no LINE ids ever
// leave the database for Wrapped.
async function loadYearRows(year: number): Promise<BookingRow[]> {
  const { start, end } = bangkokYearRange(year);
  return prisma.booking.findMany({
    where: { startTime: { gte: start, lt: end } },
    select: { id: true, userId: true, startTime: true, endTime: true, createdAt: true, status: true },
  });
}

/**
 * Labels that must be visible whenever the numbers are not "real data as of
 * now": a simulated clock (staging/dev) or rows created by the synthetic
 * seed / E2E fixture (their ids are prefixed; production ids are cuids).
 */
function noticeFor(rows: BookingRow[]): string | null {
  const parts: string[] = [];
  if (rows.some((r) => r.id.startsWith("synthetic-") || r.id.startsWith("e2e-"))) parts.push("ข้อมูลทดสอบ");
  const fake = isPreviewEnvironment() && process.env.MIGRATION_PREVIEW_NOW ? parseBangkokInstant(process.env.MIGRATION_PREVIEW_NOW) : null;
  if (fake) parts.push(`เวลาจำลอง ${thaiShortDate(fake.toISOString())}`);
  return parts.length ? parts.join(" · ") : null;
}

export async function loadOrgStats() {
  const rows = await loadYearRows(WRAPPED_YEAR);
  return { stats: computeOrgStats(rows, { year: WRAPPED_YEAR, now: serverNow() }), notice: noticeFor(rows) };
}

/** userId must come from the server-side session, never from the request. */
export async function loadPersonalStats(sessionUserId: string) {
  const rows = await loadYearRows(WRAPPED_YEAR);
  return {
    stats: computePersonalStats(rows, sessionUserId, { year: WRAPPED_YEAR, now: serverNow() }),
    notice: noticeFor(rows),
  };
}
