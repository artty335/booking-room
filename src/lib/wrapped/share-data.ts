// What goes on the share cards — built from the same stats objects the
// scenes use, with the same formatting, so the card can never disagree with
// the film. Pure functions (unit-tested).
import type { OrgStats, PersonalStats } from "./analytics";

export type ShareStat = { value: string; label: string };
export type ShareData = {
  subtitle: string;
  stats: ShareStat[];
  badge?: { id: string; title: string; caption: string };
  bars?: number[];
  footnote: string;
};

const MONTHS_LONG = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const WEEKDAYS_LONG = ["วันอาทิตย์", "วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์"];

export const fmtNum = (n: number) => Math.round(n).toLocaleString("th-TH");
const join = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(" ")} และ ${xs[xs.length - 1]}`);
const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** "346 ชม. 30 นาที" — the same split (whole hours + rest) the scenes show. */
export function hoursMinutes(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m ? `${fmtNum(h)} ชม. ${m} นาที` : `${fmtNum(h)} ชม.`;
}

function breakdown(confirmed: number, cancelled: number) {
  return cancelled ? `ยืนยัน ${fmtNum(confirmed)} · ยกเลิก ${fmtNum(cancelled)}` : `ยืนยันแล้วทั้งหมด`;
}

export function thaiShortDate(iso: string) {
  return new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

export function orgShareData(stats: OrgStats): ShareData {
  const first = stats.monthly.findIndex((v) => v > 0);
  return {
    subtitle: "หนึ่งปีแห่งการทำงานร่วมกัน",
    stats: [
      { value: fmtNum(stats.totalReservations), label: `การจองผ่านระบบ (${breakdown(stats.confirmed, stats.cancelled)})` },
      { value: hoursMinutes(stats.reservedMinutes), label: "เวลาที่จองไว้รวม" },
      { value: fmtNum(stats.uniqueUsers), label: "คนที่ร่วมจองห้อง" },
      ...(stats.busiestMonth ? [{ value: join(stats.busiestMonth.keys.map((m) => MONTHS_LONG[m])), label: "เดือนที่ถูกจองมากที่สุด" }] : []),
    ],
    bars: first >= 0 ? stats.monthly.slice(first) : [],
    footnote: `ข้อมูล ณ ${thaiShortDate(stats.coverage.cutoff)}`,
  };
}

export function personalShareData(stats: PersonalStats, persona?: { en: string; th: string } | null): ShareData {
  const rich = !stats.insufficientData;
  return {
    subtitle: "ปีของฉันกับห้องประชุม",
    stats: [
      { value: fmtNum(stats.totalReservations), label: `การจองของฉัน (${breakdown(stats.confirmed, stats.cancelled)})` },
      { value: hoursMinutes(stats.reservedMinutes), label: "เวลาที่จองไว้รวม" },
      ...(rich && stats.favoriteWeekday ? [{ value: join(stats.favoriteWeekday.keys.map((d) => WEEKDAYS_LONG[d])), label: "วันที่จองบ่อยที่สุด" }] : []),
      ...(rich && stats.popularStartHour ? [{ value: join(stats.popularStartHour.keys.map(hour)), label: "เวลาเริ่มที่จองบ่อยที่สุด" }] : []),
    ],
    badge: persona && stats.personality ? { id: stats.personality.id, title: persona.en, caption: persona.th } : undefined,
    footnote: `ข้อมูล ณ ${thaiShortDate(stats.coverage.cutoff)}`,
  };
}
