// 2026 Meeting Wrapped — analytics. Pure functions over booking rows, no I/O,
// so every formula is unit-tested (src/lib/wrapped/analytics.test.ts) and
// documented in WRAPPED-ANALYTICS.md.
//
// Vocabulary (important for honest copy):
//   "reserved time" = endTime - startTime of CONFIRMED bookings. The system
//   has no check-in, so this is time that was booked, not time the room was
//   proven to be used.

export type BookingRow = {
  id: string;
  userId: string;
  startTime: Date;
  endTime: Date;
  createdAt: Date;
  status: "CONFIRMED" | "CANCELLED";
};

export type Ranked<T> = { keys: T[]; value: number };

export type DataQuality = {
  duplicates: number;
  invalidTimes: number;
  abnormalDuration: number;
  upcomingExcluded: number;
  outsideYear: number;
  negativeLeadTime: number;
};

export type Coverage = {
  year: number;
  /** ISO instant the numbers are computed up to (min(now, end of year)). */
  cutoff: string;
  /** Bangkok date of the first booking that counts this year, or null. */
  firstDataDate: string | null;
  /** True when the data does not span the whole calendar year yet. */
  partialYear: boolean;
  yearComplete: boolean;
};

export type CoreStats = {
  totalReservations: number;
  confirmed: number;
  cancelled: number;
  /** 0..1, null when there were no reservations. */
  cancellationRate: number | null;
  reservedMinutes: number;
  /** Confirmed bookings per Bangkok month, index 0 = January. */
  monthly: number[];
  monthlyMinutes: number[];
  /** Index 0 = Sunday … 6 = Saturday (Bangkok). */
  weekdays: number[];
  /** Index = Bangkok start hour 0..23. */
  startHours: number[];
  busiestMonth: Ranked<number> | null;
  favoriteWeekday: Ranked<number> | null;
  popularStartHour: Ranked<number> | null;
  averageDurationMinutes: number | null;
  longestDurationMinutes: number | null;
  /** Hours between creating a booking and its start. */
  averageLeadHours: number | null;
  medianLeadHours: number | null;
  dayparts: { morning: number; afternoon: number; evening: number };
  firstBookingDate: string | null;
  latestBookingDate: string | null;
  activeDays: number;
  /** Confirmed bookings per Bangkok day of the year, index 0 = 1 January. */
  daily: number[];
};

export type OrgStats = CoreStats & {
  uniqueUsers: number;
  /** Anonymous buckets of bookings-per-user: 1, 2–5, 6–10, 11–20, 21+. */
  usersByBookings: number[];
  peakWeek: { weekStart: string; count: number; ties: number } | null;
  /** Cumulative confirmed bookings at the end of each Bangkok month. */
  cumulative: number[];
  rooms: number;
  upcomingConfirmed: number;
  coverage: Coverage;
  quality: DataQuality;
};

export type PersonalityId =
  | "meeting-master"
  | "early-bird"
  | "afternoon-legend"
  | "organized-planner"
  | "strategist"
  | "timekeeper"
  | "collaborator";

export type Personality = {
  id: PersonalityId;
  /** The measured value behind the title, for the explanation line. */
  evidence: { label: string; value: number; of?: number };
};

export type PersonalStats = CoreStats & {
  upcomingConfirmed: number;
  personality: Personality | null;
  /** Fewer than MIN_FOR_PERSONALITY confirmed bookings: no title is given. */
  insufficientData: boolean;
  coverage: Coverage;
};

export const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
export const MIN_FOR_PERSONALITY = 3;
/** Bookings longer than this are treated as data errors (rules allow 4 h). */
export const ABNORMAL_DURATION_MINUTES = 24 * 60;
export const USER_BUCKETS = [1, 5, 10, 20, Infinity] as const;

// ---------- Bangkok calendar helpers (fixed UTC+7, no DST) ----------

type BkkParts = { year: number; month: number; day: number; weekday: number; hour: number; minute: number };

export function bangkokParts(date: Date): BkkParts {
  const shifted = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

export function bangkokDateKey(date: Date): string {
  const p = bangkokParts(date);
  return `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function bangkokYearRange(year: number): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(year, 0, 1) - BANGKOK_OFFSET_MS),
    end: new Date(Date.UTC(year + 1, 0, 1) - BANGKOK_OFFSET_MS),
  };
}

/** Monday 00:00 Bangkok of the week containing `date`, as a date key. */
function weekStartKey(date: Date): string {
  const p = bangkokParts(date);
  const sinceMonday = (p.weekday + 6) % 7;
  const monday = new Date(Date.UTC(p.year, p.month, p.day - sinceMonday));
  return monday.toISOString().slice(0, 10);
}

// ---------- small math helpers ----------

/** All keys sharing the maximum (> 0) value, in ascending key order. */
export function rankTop(values: number[]): Ranked<number> | null {
  const max = Math.max(0, ...values);
  if (max === 0) return null;
  const keys: number[] = [];
  values.forEach((v, i) => {
    if (v === max) keys.push(i);
  });
  return { keys, value: max };
}

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const round1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);
const minutesBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60000;

// ---------- cleaning ----------

type Clean = {
  counted: BookingRow[];
  upcoming: BookingRow[];
  quality: DataQuality;
  cutoff: Date;
};

export function cleanRows(rows: BookingRow[], year: number, now: Date): Clean {
  const { start, end } = bangkokYearRange(year);
  const cutoff = new Date(Math.min(now.getTime(), end.getTime()));
  const quality: DataQuality = {
    duplicates: 0,
    invalidTimes: 0,
    abnormalDuration: 0,
    upcomingExcluded: 0,
    outsideYear: 0,
    negativeLeadTime: 0,
  };
  const seen = new Set<string>();
  const counted: BookingRow[] = [];
  const upcoming: BookingRow[] = [];

  for (const row of rows) {
    if (seen.has(row.id)) {
      quality.duplicates++;
      continue;
    }
    seen.add(row.id);
    const s = row.startTime?.getTime?.();
    const e = row.endTime?.getTime?.();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) {
      quality.invalidTimes++;
      continue;
    }
    if (minutesBetween(row.startTime, row.endTime) > ABNORMAL_DURATION_MINUTES) {
      quality.abnormalDuration++;
      continue;
    }
    if (s < start.getTime() || s >= end.getTime()) {
      quality.outsideYear++;
      continue;
    }
    // A meeting that hasn't started by the cutoff is not part of the recap
    // yet; it's reported separately as "upcoming".
    if (s > cutoff.getTime()) {
      quality.upcomingExcluded++;
      upcoming.push(row);
      continue;
    }
    counted.push(row);
  }
  return { counted, upcoming, quality, cutoff };
}

// ---------- core ----------

function dayOfYear(date: Date): number {
  const p = bangkokParts(date);
  return Math.round((Date.UTC(p.year, p.month, p.day) - Date.UTC(p.year, 0, 1)) / 86_400_000);
}

export function computeCore(counted: BookingRow[]): CoreStats & { negativeLead: number } {
  const confirmed = counted.filter((r) => r.status === "CONFIRMED");
  const cancelled = counted.length - confirmed.length;
  const monthly = Array(12).fill(0);
  const monthlyMinutes = Array(12).fill(0);
  const weekdays = Array(7).fill(0);
  const startHours = Array(24).fill(0);
  const durations: number[] = [];
  const leads: number[] = [];
  let negativeLead = 0;
  const dayparts = { morning: 0, afternoon: 0, evening: 0 };
  const days = new Set<string>();
  const daily = Array(366).fill(0);
  let first: Date | null = null;
  let latest: Date | null = null;

  for (const r of confirmed) {
    const p = bangkokParts(r.startTime);
    const minutes = minutesBetween(r.startTime, r.endTime);
    monthly[p.month]++;
    monthlyMinutes[p.month] += minutes;
    weekdays[p.weekday]++;
    startHours[p.hour]++;
    durations.push(minutes);
    if (p.hour < 12) dayparts.morning++;
    else if (p.hour < 17) dayparts.afternoon++;
    else dayparts.evening++;
    days.add(bangkokDateKey(r.startTime));
    daily[dayOfYear(r.startTime)]++;
    if (!first || r.startTime < first) first = r.startTime;
    if (!latest || r.startTime > latest) latest = r.startTime;
    const lead = (r.startTime.getTime() - r.createdAt.getTime()) / 3_600_000;
    if (Number.isFinite(lead) && lead >= 0) leads.push(lead);
    else negativeLead++;
  }

  const reservedMinutes = Math.round(durations.reduce((a, b) => a + b, 0));
  return {
    totalReservations: counted.length,
    confirmed: confirmed.length,
    cancelled,
    cancellationRate: counted.length ? cancelled / counted.length : null,
    reservedMinutes,
    monthly,
    monthlyMinutes: monthlyMinutes.map(Math.round),
    weekdays,
    startHours,
    busiestMonth: rankTop(monthly),
    favoriteWeekday: rankTop(weekdays),
    popularStartHour: rankTop(startHours),
    averageDurationMinutes: round1(mean(durations)),
    longestDurationMinutes: durations.length ? Math.round(Math.max(...durations)) : null,
    averageLeadHours: round1(mean(leads)),
    medianLeadHours: round1(median(leads)),
    dayparts,
    firstBookingDate: first ? bangkokDateKey(first) : null,
    latestBookingDate: latest ? bangkokDateKey(latest) : null,
    activeDays: days.size,
    daily,
    negativeLead,
  };
}

function coverageFor(year: number, cutoff: Date, firstDataDate: string | null): Coverage {
  const { end } = bangkokYearRange(year);
  const yearComplete = cutoff.getTime() >= end.getTime();
  return {
    year,
    cutoff: cutoff.toISOString(),
    firstDataDate,
    partialYear: !yearComplete || (firstDataDate !== null && firstDataDate > `${year}-01-07`),
    yearComplete,
  };
}

// ---------- organisation ----------

export function computeOrgStats(
  rows: BookingRow[],
  options: { year: number; now: Date; rooms?: number },
): OrgStats {
  const { counted, upcoming, quality, cutoff } = cleanRows(rows, options.year, options.now);
  const { negativeLead, ...core } = computeCore(counted);
  quality.negativeLeadTime = negativeLead;
  const confirmed = counted.filter((r) => r.status === "CONFIRMED");

  const perUser = new Map<string, number>();
  for (const r of confirmed) perUser.set(r.userId, (perUser.get(r.userId) ?? 0) + 1);
  const usersByBookings = USER_BUCKETS.map(() => 0);
  for (const count of perUser.values()) {
    const bucket = USER_BUCKETS.findIndex((max) => count <= max);
    usersByBookings[bucket]++;
  }

  const weeks = new Map<string, number>();
  for (const r of confirmed) {
    const key = weekStartKey(r.startTime);
    weeks.set(key, (weeks.get(key) ?? 0) + 1);
  }
  let peakWeek: OrgStats["peakWeek"] = null;
  for (const [weekStart, count] of [...weeks.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (!peakWeek || count > peakWeek.count) peakWeek = { weekStart, count, ties: 1 };
    else if (count === peakWeek.count) peakWeek.ties++;
  }

  let running = 0;
  const cumulative = core.monthly.map((m) => (running += m));

  return {
    ...core,
    uniqueUsers: perUser.size,
    usersByBookings,
    peakWeek,
    cumulative,
    rooms: options.rooms ?? 1,
    upcomingConfirmed: upcoming.filter((r) => r.status === "CONFIRMED").length,
    coverage: coverageFor(options.year, cutoff, core.firstBookingDate),
    quality,
  };
}

// ---------- personal ----------

/** How many confirmed bookings each user has in the counted window. */
export function confirmedCountsByUser(rows: BookingRow[], year: number, now: Date): Map<string, number> {
  const { counted } = cleanRows(rows, year, now);
  const map = new Map<string, number>();
  for (const r of counted) {
    if (r.status === "CONFIRMED") map.set(r.userId, (map.get(r.userId) ?? 0) + 1);
  }
  return map;
}

/**
 * Pick one personality, first rule that matches wins. Every rule is a
 * measured share or average so the scene can say *why* ("7 จาก 10 ครั้ง…").
 */
export function pickPersonality(
  core: CoreStats,
  durations: number[],
  options: { userCount: number; orgCounts: number[] },
): Personality | null {
  const n = core.confirmed;
  if (n < MIN_FOR_PERSONALITY) return null;

  // Meeting Master: at least 10 bookings and in the top quarter of bookers.
  const sorted = [...options.orgCounts].sort((a, b) => b - a);
  const topQuarterCut = sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length * 0.25) - 1)] : Infinity;
  if (n >= 10 && n >= topQuarterCut) {
    return { id: "meeting-master", evidence: { label: "bookings", value: n } };
  }

  const before10 = core.startHours.slice(0, 10).reduce((a, b) => a + b, 0);
  if (before10 / n >= 0.6) {
    return { id: "early-bird", evidence: { label: "before-10", value: before10, of: n } };
  }
  const from13 = core.startHours.slice(13).reduce((a, b) => a + b, 0);
  if (from13 / n >= 0.6) {
    return { id: "afternoon-legend", evidence: { label: "from-13", value: from13, of: n } };
  }
  if (core.medianLeadHours !== null && core.medianLeadHours >= 72) {
    return { id: "organized-planner", evidence: { label: "median-lead-days", value: Math.round((core.medianLeadHours / 24) * 10) / 10 } };
  }
  if (core.averageDurationMinutes !== null && core.averageDurationMinutes >= 120) {
    return { id: "strategist", evidence: { label: "average-minutes", value: Math.round(core.averageDurationMinutes) } };
  }
  const short = durations.filter((d) => d <= 60).length;
  if (short / n >= 0.7) {
    return { id: "timekeeper", evidence: { label: "max-60-min", value: short, of: n } };
  }
  return { id: "collaborator", evidence: { label: "bookings", value: n } };
}

export function computePersonalStats(
  rows: BookingRow[],
  userId: string,
  options: { year: number; now: Date },
): PersonalStats {
  const orgCounts = [...confirmedCountsByUser(rows, options.year, options.now).values()];
  const own = rows.filter((r) => r.userId === userId);
  const { counted, upcoming, cutoff } = cleanRows(own, options.year, options.now);
  const { negativeLead: _ignored, ...core } = computeCore(counted);
  void _ignored;
  const durations = counted
    .filter((r) => r.status === "CONFIRMED")
    .map((r) => minutesBetween(r.startTime, r.endTime));
  const personality = pickPersonality(core, durations, { userCount: orgCounts.length, orgCounts });
  return {
    ...core,
    upcomingConfirmed: upcoming.filter((r) => r.status === "CONFIRMED").length,
    personality,
    insufficientData: core.confirmed < MIN_FOR_PERSONALITY,
    coverage: coverageFor(options.year, cutoff, core.firstBookingDate),
  };
}
