import { prisma } from "@/lib/prisma";
import { serverNow } from "@/lib/migration/config";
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

export async function loadOrgStats() {
  const rows = await loadYearRows(WRAPPED_YEAR);
  return computeOrgStats(rows, { year: WRAPPED_YEAR, now: serverNow() });
}

/** userId must come from the server-side session, never from the request. */
export async function loadPersonalStats(sessionUserId: string) {
  const rows = await loadYearRows(WRAPPED_YEAR);
  return computePersonalStats(rows, sessionUserId, { year: WRAPPED_YEAR, now: serverNow() });
}
