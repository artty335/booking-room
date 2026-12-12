import { describe, expect, it } from "vitest";
import {
  bangkokDateKey,
  computeOrgStats,
  computePersonalStats,
  median,
  rankTop,
  type BookingRow,
} from "./analytics";

// Bangkok wall time → Date.
const bkk = (y: number, m: number, d: number, h: number, min = 0) =>
  new Date(Date.UTC(y, m - 1, d, h - 7, min));

let n = 0;
function row(
  start: Date,
  minutes: number,
  opts: Partial<Omit<BookingRow, "startTime" | "endTime">> & { leadHours?: number } = {},
): BookingRow {
  n++;
  const lead = opts.leadHours ?? 24;
  return {
    id: opts.id ?? `b${n}`,
    userId: opts.userId ?? "u1",
    status: opts.status ?? "CONFIRMED",
    startTime: start,
    endTime: new Date(start.getTime() + minutes * 60000),
    createdAt: opts.createdAt ?? new Date(start.getTime() - lead * 3600000),
  };
}

const NOW = bkk(2026, 12, 20, 9); // launch day, mid-morning
const YEAR = { year: 2026, now: NOW };

describe("helpers", () => {
  it("rankTop returns every tied key and null for all-zero", () => {
    expect(rankTop([0, 3, 1, 3])).toEqual({ keys: [1, 3], value: 3 });
    expect(rankTop([0, 0])).toBeNull();
  });
  it("median handles odd/even/empty", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
  it("Bangkok date keys cross midnight correctly", () => {
    // 17:30 UTC on 31 Dec is already 1 Jan in Bangkok.
    expect(bangkokDateKey(new Date(Date.UTC(2026, 11, 31, 17, 30)))).toBe("2027-01-01");
  });
});

describe("computeOrgStats", () => {
  it("empty data gives zeros and nulls, never NaN", () => {
    const s = computeOrgStats([], YEAR);
    expect(s.totalReservations).toBe(0);
    expect(s.cancellationRate).toBeNull();
    expect(s.busiestMonth).toBeNull();
    expect(s.averageDurationMinutes).toBeNull();
    expect(s.peakWeek).toBeNull();
    expect(s.uniqueUsers).toBe(0);
    expect(JSON.stringify(s)).not.toContain("NaN");
  });

  it("counts reservations, excludes cancelled from time and users", () => {
    const rows = [
      row(bkk(2026, 7, 6, 9), 60, { userId: "a" }),
      row(bkk(2026, 7, 7, 13), 90, { userId: "b" }),
      row(bkk(2026, 7, 8, 10), 120, { userId: "c", status: "CANCELLED" }),
    ];
    const s = computeOrgStats(rows, YEAR);
    expect(s.totalReservations).toBe(3);
    expect(s.confirmed).toBe(2);
    expect(s.cancelled).toBe(1);
    expect(s.cancellationRate).toBeCloseTo(1 / 3);
    expect(s.reservedMinutes).toBe(150);
    expect(s.uniqueUsers).toBe(2);
    expect(s.averageDurationMinutes).toBe(75);
    expect(s.longestDurationMinutes).toBe(90);
  });

  it("uses Asia/Bangkok for month, weekday and hour", () => {
    // 2026-08-31 23:30 UTC = 2026-09-01 06:30 Bangkok (Tuesday).
    const r = row(new Date(Date.UTC(2026, 7, 31, 23, 30)), 60);
    const s = computeOrgStats([r], YEAR);
    expect(s.monthly[8]).toBe(1);
    expect(s.weekdays[2]).toBe(1);
    expect(s.startHours[6]).toBe(1);
    expect(s.dayparts).toEqual({ morning: 1, afternoon: 0, evening: 0 });
  });

  it("year boundary: Bangkok new year, not UTC", () => {
    const lastOf2025 = row(bkk(2025, 12, 31, 23), 30); // 16:00 UTC 31 Dec 2025
    const firstOf2026 = row(bkk(2026, 1, 1, 6), 30); // 23:00 UTC 31 Dec 2025
    const s = computeOrgStats([lastOf2025, firstOf2026], YEAR);
    expect(s.confirmed).toBe(1);
    expect(s.quality.outsideYear).toBe(1);
    expect(s.firstBookingDate).toBe("2026-01-01");
  });

  it("future bookings are 'upcoming', not part of the recap yet", () => {
    const past = row(bkk(2026, 12, 19, 9), 60);
    const later = row(bkk(2026, 12, 24, 9), 60);
    const s = computeOrgStats([past, later], YEAR);
    expect(s.confirmed).toBe(1);
    expect(s.upcomingConfirmed).toBe(1);
    expect(s.coverage.yearComplete).toBe(false);
    expect(s.coverage.cutoff).toBe(NOW.toISOString());
    // After the year ends the cutoff is pinned to the end of 2026.
    const final = computeOrgStats([past, later], { year: 2026, now: bkk(2027, 1, 15, 9) });
    expect(final.confirmed).toBe(2);
    expect(final.coverage.yearComplete).toBe(true);
    expect(final.coverage.cutoff).toBe("2026-12-31T17:00:00.000Z");
  });

  it("drops duplicates, invalid times and absurd durations, and reports them", () => {
    const good = row(bkk(2026, 9, 1, 9), 60, { id: "dup" });
    const rows = [
      good,
      { ...good },
      row(bkk(2026, 9, 2, 9), 0),
      row(bkk(2026, 9, 3, 9), -30),
      row(bkk(2026, 9, 4, 9), 60 * 30),
      { ...row(bkk(2026, 9, 5, 9), 60), startTime: new Date(Number.NaN) },
    ];
    const s = computeOrgStats(rows, YEAR);
    expect(s.confirmed).toBe(1);
    expect(s.quality).toMatchObject({ duplicates: 1, invalidTimes: 3, abnormalDuration: 1 });
  });

  it("monthly aggregation, ties and cumulative trend", () => {
    const rows = [
      row(bkk(2026, 7, 1, 9), 60),
      row(bkk(2026, 7, 2, 9), 60),
      row(bkk(2026, 9, 1, 9), 60),
      row(bkk(2026, 9, 2, 9), 60),
      row(bkk(2026, 10, 1, 9), 60),
    ];
    const s = computeOrgStats(rows, YEAR);
    expect(s.busiestMonth).toEqual({ keys: [6, 8], value: 2 });
    expect(s.cumulative.slice(6, 10)).toEqual([2, 2, 4, 5]);
    expect(s.cumulative[11]).toBe(5);
    expect(s.monthlyMinutes[8]).toBe(120);
  });

  it("weekday, start-time and peak-week rankings keep ties", () => {
    const rows = [
      row(bkk(2026, 11, 2, 9), 60), // Mon
      row(bkk(2026, 11, 4, 14), 60), // Wed
      row(bkk(2026, 11, 9, 9), 60), // Mon, next week
      row(bkk(2026, 11, 11, 14), 60), // Wed
    ];
    const s = computeOrgStats(rows, YEAR);
    expect(s.favoriteWeekday).toEqual({ keys: [1, 3], value: 2 });
    expect(s.popularStartHour).toEqual({ keys: [9, 14], value: 2 });
    expect(s.peakWeek).toEqual({ weekStart: "2026-11-02", count: 2, ties: 2 });
    expect(s.activeDays).toBe(4);
    // 2 Nov 2026 is day-of-year index 305 (0 = 1 Jan).
    expect(s.daily[305]).toBe(1);
    expect(s.daily.reduce((a, b) => a + b, 0)).toBe(4);
  });

  it("lead time: hours from creation to start, ignoring negative values", () => {
    const rows = [
      row(bkk(2026, 10, 1, 9), 60, { leadHours: 2 }),
      row(bkk(2026, 10, 2, 9), 60, { leadHours: 48 }),
      row(bkk(2026, 10, 3, 9), 60, { leadHours: 10 }),
      row(bkk(2026, 10, 4, 9), 60, { leadHours: -5 }),
    ];
    const s = computeOrgStats(rows, YEAR);
    expect(s.averageLeadHours).toBe(20);
    expect(s.medianLeadHours).toBe(10);
    expect(s.quality.negativeLeadTime).toBe(1);
  });

  it("users-by-bookings buckets are anonymous counts", () => {
    const rows = [
      ...Array.from({ length: 12 }, (_, i) => row(bkk(2026, 10, 1 + i, 9), 30, { userId: "heavy" })),
      row(bkk(2026, 10, 20, 9), 30, { userId: "once" }),
      row(bkk(2026, 10, 21, 9), 30, { userId: "twice" }),
      row(bkk(2026, 10, 22, 9), 30, { userId: "twice" }),
    ];
    const s = computeOrgStats(rows, YEAR);
    expect(s.usersByBookings).toEqual([1, 1, 0, 1, 0]);
    expect(JSON.stringify(s)).not.toMatch(/heavy|once|twice/);
  });

  it("flags a partial year when data starts mid-year", () => {
    const s = computeOrgStats([row(bkk(2026, 7, 6, 9), 60)], YEAR);
    expect(s.coverage.partialYear).toBe(true);
    expect(s.coverage.firstDataDate).toBe("2026-07-06");
  });
});

describe("computePersonalStats", () => {
  const others = Array.from({ length: 4 }, (_, i) => row(bkk(2026, 8, 3 + i, 15), 60, { userId: `o${i}` }));

  it("only uses the given user's rows (privacy boundary)", () => {
    const mine = [row(bkk(2026, 8, 10, 8), 60, { userId: "me" })];
    const s = computePersonalStats([...others, ...mine], "me", YEAR);
    expect(s.totalReservations).toBe(1);
    expect(s.reservedMinutes).toBe(60);
  });

  it("fewer than 3 bookings: no personality title", () => {
    const mine = [row(bkk(2026, 8, 10, 8), 60, { userId: "me" }), row(bkk(2026, 8, 11, 8), 60, { userId: "me" })];
    const s = computePersonalStats(mine, "me", YEAR);
    expect(s.insufficientData).toBe(true);
    expect(s.personality).toBeNull();
  });

  it("Early Bird: at least 60% of starts before 10:00", () => {
    const mine = [8, 9, 9, 14].map((h, i) => row(bkk(2026, 9, 1 + i, h), 60, { userId: "me" }));
    const s = computePersonalStats([...others, ...mine], "me", YEAR);
    expect(s.personality).toEqual({ id: "early-bird", evidence: { label: "before-10", value: 3, of: 4 } });
  });

  it("Afternoon Legend: at least 60% of starts at/after 13:00", () => {
    const mine = [13, 15, 16, 9].map((h, i) => row(bkk(2026, 9, 1 + i, h), 60, { userId: "me" }));
    expect(computePersonalStats(mine, "me", YEAR).personality?.id).toBe("afternoon-legend");
  });

  it("Organized Planner: median lead time ≥ 3 days", () => {
    const mine = [11, 11, 12].map((h, i) => row(bkk(2026, 9, 10 + i, h), 60, { userId: "me", leadHours: 24 * 5 }));
    expect(computePersonalStats(mine, "me", YEAR).personality?.id).toBe("organized-planner");
  });

  it("Strategist: average duration ≥ 2 hours", () => {
    const mine = [11, 11, 12].map((h, i) => row(bkk(2026, 9, 10 + i, h), 150, { userId: "me", leadHours: 5 }));
    expect(computePersonalStats(mine, "me", YEAR).personality?.id).toBe("strategist");
  });

  it("Timekeeper: ≥ 70% of meetings are an hour or less", () => {
    const mine = [11, 11, 12].map((h, i) => row(bkk(2026, 9, 10 + i, h), 45, { userId: "me", leadHours: 5 }));
    expect(computePersonalStats(mine, "me", YEAR).personality?.id).toBe("timekeeper");
  });

  it("Meeting Master: ≥ 10 bookings and in the top quarter", () => {
    const mine = Array.from({ length: 10 }, (_, i) => row(bkk(2026, 10, 1 + i, 11), 90, { userId: "me", leadHours: 5 }));
    const s = computePersonalStats([...others, ...mine], "me", YEAR);
    expect(s.personality).toEqual({ id: "meeting-master", evidence: { label: "bookings", value: 10 } });
  });

  it("cancelled bookings don't count toward personal time", () => {
    const mine = [
      row(bkk(2026, 9, 1, 11), 60, { userId: "me" }),
      row(bkk(2026, 9, 2, 11), 120, { userId: "me", status: "CANCELLED" }),
    ];
    const s = computePersonalStats(mine, "me", YEAR);
    expect(s.reservedMinutes).toBe(60);
    expect(s.totalReservations).toBe(2);
    expect(s.cancelled).toBe(1);
  });
});
