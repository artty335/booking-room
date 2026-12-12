import { describe, expect, it } from "vitest";
import { computeOrgStats, computePersonalStats, type BookingRow } from "./analytics";
import { hoursMinutes, orgShareData, personalShareData } from "./share-data";

const bkk = (m: number, d: number, h: number, min = 0) => new Date(Date.UTC(2026, m - 1, d, h - 7, min));
let n = 0;
const row = (start: Date, minutes: number, userId = "u1", status: BookingRow["status"] = "CONFIRMED"): BookingRow => ({
  id: `r${++n}`,
  userId,
  status,
  startTime: start,
  endTime: new Date(start.getTime() + minutes * 60000),
  createdAt: new Date(start.getTime() - 86400000),
});
const NOW = bkk(12, 21, 9);
const rows = [
  row(bkk(11, 2, 9), 90, "a"),
  row(bkk(11, 3, 9), 60, "a"),
  row(bkk(11, 4, 9), 45, "a"),
  row(bkk(11, 5, 14), 60, "b", "CANCELLED"),
  row(bkk(10, 1, 13), 120, "b"),
];

describe("share cards agree with the scenes", () => {
  it("hoursMinutes uses the same whole-hours + rest split as the film", () => {
    expect(hoursMinutes(20790)).toBe("346 ชม. 30 นาที");
    expect(hoursMinutes(180)).toBe("3 ชม.");
    expect(hoursMinutes(59)).toBe("0 ชม. 59 นาที");
  });

  it("org card: total = confirmed + cancelled, same hours, same month", () => {
    const s = computeOrgStats(rows, { year: 2026, now: NOW });
    const d = orgShareData(s);
    expect(d.stats[0]).toEqual({ value: "5", label: "การจองผ่านระบบ (ยืนยัน 4 · ยกเลิก 1)" });
    expect(s.totalReservations).toBe(s.confirmed + s.cancelled);
    expect(d.stats[1].value).toBe(hoursMinutes(s.reservedMinutes));
    expect(d.stats[1].value).toBe("5 ชม. 15 นาที");
    expect(d.stats[2].value).toBe(String(s.uniqueUsers));
    expect(d.stats[3].value).toBe("พฤศจิกายน");
    expect(d.footnote).toBe("ข้อมูล ณ 21 ธ.ค. 2569");
  });

  it("personal card: only the person's own numbers, title only with enough data", () => {
    const a = computePersonalStats(rows, "a", { year: 2026, now: NOW });
    const d = personalShareData(a, { en: "The Early Bird", th: "คนตื่นเช้า" });
    expect(d.stats[0]).toEqual({ value: "3", label: "การจองของฉัน (ยืนยันแล้วทั้งหมด)" });
    expect(d.stats[1].value).toBe("3 ชม. 15 นาที");
    expect(d.badge).toEqual({ id: "early-bird", title: "The Early Bird", caption: "คนตื่นเช้า" });
    const b = computePersonalStats(rows, "b", { year: 2026, now: NOW });
    const db = personalShareData(b, null);
    expect(db.badge).toBeUndefined();
    expect(db.stats).toHaveLength(2); // no favourite day/time from 1 booking
    expect(JSON.stringify(db)).not.toMatch(/"a"|u1|r\\d/);
  });
});
