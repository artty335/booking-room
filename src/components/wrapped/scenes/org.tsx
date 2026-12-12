import type { OrgStats } from "@/lib/wrapped/analytics";
import {
  barsFormation,
  calendarFormation,
  clusterFormation,
  dialFormation,
  pathFormation,
  ringFormation,
  scatterFormation,
  textFormation,
  type Stage,
} from "../engine/formations";
import { MotionText } from "../motion-text";
import s from "../wrapped.module.css";
import {
  $,
  C,
  countUp,
  fmt,
  gsap,
  hourLabel,
  joinTies,
  MONTHS_LONG,
  MONTHS_SHORT,
  pct,
  popIn,
  thaiDate,
  WEEKDAYS_LONG,
  WEEKDAYS_SHORT,
} from "./common";
import type { SceneDef } from "./types";
import { DIAL, DialOverlay, dialAngle, dialGeometry } from "./dial";

export const MAX_PARTICLES = 360;
const JAN1_WEEKDAY_2026 = new Date(Date.UTC(2026, 0, 1)).getUTCDay();
const USER_BUCKET_WEIGHTS = [1, 3.5, 8, 15, 26];

export type OrgSceneInput = {
  stats: OrgStats;
  /** Links shown on the last scene. */
  links: { personal: string; booking: string };
  shareSlot: React.ReactNode;
};

function dayIndex(key: string) {
  const d = new Date(`${key}T00:00:00Z`);
  return Math.round((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86_400_000);
}

export function orgParticleCount(stats: OrgStats) {
  return Math.min(stats.confirmed, MAX_PARTICLES);
}

/** Months from the first booking to the cutoff (at least 3). */
function monthRange(stats: OrgStats) {
  const first = stats.firstBookingDate ? Number(stats.firstBookingDate.slice(5, 7)) - 1 : 0;
  const cutoff = new Date(new Date(stats.coverage.cutoff).getTime() + 7 * 3600_000);
  const last = stats.coverage.yearComplete ? 11 : cutoff.getUTCMonth();
  const from = Math.max(0, Math.min(first, last - 2));
  return { from, to: last };
}

export function buildOrgScenes(input: OrgSceneInput): SceneDef[] {
  const { stats } = input;
  const n = orgParticleCount(stats);
  const perParticle = stats.confirmed > MAX_PARTICLES ? Math.ceil(stats.confirmed / MAX_PARTICLES) : 1;
  const months = monthRange(stats);
  const monthIdx = Array.from({ length: months.to - months.from + 1 }, (_, i) => months.from + i);
  const cutoffLabel = thaiDate(stats.coverage.cutoff);
  const firstLabel = stats.firstBookingDate ? thaiDate(stats.firstBookingDate) : null;
  const dayRange = {
    from: stats.firstBookingDate ? dayIndex(stats.firstBookingDate) : 0,
    to: dayIndex(new Date(new Date(stats.coverage.cutoff).getTime() + 7 * 3600_000).toISOString().slice(0, 10)),
  };
  const hours = Math.floor(stats.reservedMinutes / 60);
  const minutesRest = stats.reservedMinutes % 60;
  const busiest = stats.busiestMonth;
  const favDay = stats.favoriteWeekday;
  const peak = stats.popularStartHour;
  const dp = stats.dayparts;
  const dpTotal = dp.morning + dp.afternoon + dp.evening || 1;

  const welcome: SceneDef = {
    id: "welcome",
    label: "เปิดเรื่อง",
    bg: C.forest,
    fg: C.cream,
    duration: 6,
    wipe: "iris",
    announce: `2026 Meeting Wrapped หนึ่งปีแห่งการทำงานร่วมกัน ข้อมูลถึงวันที่ ${cutoffLabel}`,
    render: () => (
      <div className={`${s.scene} ${s.split}`}>
        <div className={s.textBlock}>
          <p className={s.kicker} data-a="kicker">Ritthiart · ระบบจองห้องประชุม</p>
          <MotionText as="h1" mode="chars" text="2026" className={s.mega} itemClass="mt-item" style={{ color: C.leaf }} />
          <MotionText as="p" mode="chars" text="MEETING WRAPPED" className={s.wordmark} />
          <MotionText as="p" text="หนึ่งปีแห่งการทำงานร่วมกัน" className={s.lead} style={{ marginTop: "2vmin" }} />
          <p className={s.note} data-a="note">
            {firstLabel && stats.coverage.partialYear
              ? `ข้อมูลตั้งแต่การจองแรก ${firstLabel} ถึง ${cutoffLabel}`
              : stats.coverage.yearComplete
                ? "สรุปทั้งปี 2569"
                : `ข้อมูลถึง ${cutoffLabel}`}
          </p>
        </div>
      </div>
    ),
    particles: (ctx) => {
      const { targets, ghosts } = calendarFormation(ctx.stage, stats.daily, dayRange, JAN1_WEEKDAY_2026, n, C.leaf);
      ctx.field.setGhosts(ghosts, C.cream, 0.09);
      ctx.field.morphTo(targets, { duration: 1.6, spread: 1.4, from: "random", ease: "back.out(1.6)" });
    },
    animate: (ctx) => {
      popIn(ctx, "kicker", 0.1);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.mega} .mt-item`), { yPercent: 120, rotate: -12, scale: 0.6 }, { yPercent: 0, rotate: 0, scale: 1, duration: 1, ease: "back.out(1.4)", stagger: 0.08 }, 0.2);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.wordmark} .mt-item`), { yPercent: 110 }, { yPercent: 0, duration: 0.6, ease: "expo.out", stagger: 0.025 }, 0.6);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: 0.07 }, 1.0);
      popIn(ctx, "note", 1.5);
    },
  };

  if (stats.confirmed === 0) {
    return [
      welcome,
      {
        id: "empty",
        label: "ยังไม่มีข้อมูล",
        bg: C.cream,
        fg: C.ink,
        duration: Infinity,
        wipe: "rise",
        announce: "ยังไม่มีการจองที่นับได้ในปี 2026",
        render: () => (
          <div className={`${s.scene} ${s.center}`}>
            <MotionText as="h2" text="ยังไม่มีการจองที่นับได้ในปี 2026" className={s.big} />
            <p className={s.lead} data-a="p">เมื่อมีการจองห้องผ่านระบบ สถิติจะปรากฏที่นี่โดยอัตโนมัติ</p>
            <div className={s.ctaRow} data-a="p">
              <a className={s.btnPrimary} href={input.links.booking}>เข้าสู่ระบบจองห้องประชุม</a>
            </div>
          </div>
        ),
        particles: (ctx) => ctx.field.morphTo([], { duration: 0.6 }),
        animate: (ctx) => {
          ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: 0.06 }, 0.1);
          popIn(ctx, "p", 0.5);
        },
      },
    ];
  }

  const scenes: SceneDef[] = [welcome];

  // 02 — total reservations: the calendar cells collapse into the number.
  scenes.push({
    id: "total",
    label: "จำนวนการจอง",
    bg: C.leaf,
    fg: C.forest,
    duration: 6.5,
    wipe: "circle",
    announce: `ปีนี้มีการจองผ่านระบบทั้งหมด ${fmt(stats.totalReservations)} ครั้ง ยืนยัน ${fmt(stats.confirmed)} ครั้ง ยกเลิก ${fmt(stats.cancelled)} ครั้ง`,
    render: () => (
      <div className={`${s.scene} ${s.split}`}>
        <div className={s.textBlock}>
          <MotionText as="p" text="ปีนี้เราจองห้องประชุมผ่านระบบ" className={s.lead} />
          <p className={s.big}>
            <span data-a="count" data-count={stats.totalReservations}>0</span> ครั้ง
          </p>
          <div className={s.statRow} data-a="row">
            <span>
              <b>{fmt(stats.confirmed)}</b> ยืนยันแล้ว
            </span>
            <span>
              <b>{fmt(stats.cancelled)}</b> ยกเลิก{stats.cancellationRate !== null ? ` (${pct(stats.cancellationRate)})` : ""}
            </span>
          </div>
          {perParticle > 1 && <p className={s.note} data-a="row">1 จุด = {fmt(perParticle)} การจอง</p>}
        </div>
      </div>
    ),
    particles: (ctx) => {
      ctx.field.setGhosts([], C.forest, 0, 0.3);
      const targets = textFormation(String(stats.totalReservations), ctx.displayFont, ctx.stage.art, n, C.forest, ctx.stage.unit);
      ctx.field.morphTo(targets, { duration: 1.5, spread: 0.9, from: "random", ease: "expo.inOut" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.1);
      ctx.tl.fromTo($(ctx.root, "count")[0]?.parentElement ?? [], { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "power3.out" }, 0.5);
      countUp(ctx, "count", 0.5, 1.6);
      popIn(ctx, "row", 1.4, 0.12);
    },
  });

  // 03 — time together: the digits fold into a clock face.
  scenes.push({
    id: "time",
    label: "เวลาที่จองไว้",
    bg: C.cream,
    fg: C.forest,
    duration: 7,
    wipe: "blinds",
    announce: `เวลาที่ถูกจองไว้รวม ${fmt(hours)} ชั่วโมง ${minutesRest} นาที`,
    render: (stage) => {
      const r = Math.min(stage.art.w, stage.art.h) * 0.42;
      const cx = stage.art.x + stage.art.w / 2;
      const cy = stage.art.y + stage.art.h / 2;
      return (
        <div className={`${s.scene} ${s.split}`}>
          <svg className={s.overlay} width={stage.w} height={stage.h} aria-hidden>
            <g transform={`translate(${cx} ${cy})`}>
              <line data-a="hand-h" x1="0" y1="0" x2="0" y2={-r * 0.5} stroke={C.forest} strokeWidth={Math.max(4, r * 0.05)} strokeLinecap="round" />
              <line data-a="hand-m" x1="0" y1="0" x2="0" y2={-r * 0.78} stroke={C.green} strokeWidth={Math.max(3, r * 0.03)} strokeLinecap="round" />
              <circle r={Math.max(5, r * 0.05)} fill={C.sun} />
            </g>
          </svg>
          <div className={s.textBlock}>
            <MotionText as="p" text="เวลาที่ถูกจองไว้รวมกัน" className={s.lead} />
            <p className={s.mega} style={{ color: C.green }}>
              <span data-a="hours" data-count={hours}>0</span>
            </p>
            <p className={s.big} data-a="unit">ชั่วโมง {minutesRest ? `${minutesRest} นาที` : ""}</p>
            <p className={s.statRow} data-a="row">
              <span>
                หรือ <b>{fmt(stats.reservedMinutes)}</b> นาที
              </span>
              {stats.averageDurationMinutes !== null && (
                <span>
                  เฉลี่ยครั้งละ <b>{fmt(stats.averageDurationMinutes)}</b> นาที
                </span>
              )}
            </p>
            <p className={s.note} data-a="row">นับจากเวลาที่จองไว้ (ไม่ได้วัดว่าห้องถูกใช้จริงทุกครั้ง)</p>
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const r = Math.min(ctx.stage.art.w, ctx.stage.art.h) * 0.42;
      const targets = ringFormation(ctx.stage.art.x + ctx.stage.art.w / 2, ctx.stage.art.y + ctx.stage.art.h / 2, r, n, C.green, C.forest, ctx.stage.unit * 0.9);
      ctx.field.morphTo(targets, { duration: 1.4, spread: 0.7, from: "start", ease: "expo.inOut" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo($(ctx.root, "hand-m"), { rotate: -360, svgOrigin: "0 0" }, { rotate: 360 * 2, svgOrigin: "0 0", duration: 3.2, ease: "power2.inOut" }, 0.3);
      ctx.tl.fromTo($(ctx.root, "hand-h"), { rotate: -90, svgOrigin: "0 0" }, { rotate: 150, svgOrigin: "0 0", duration: 3.2, ease: "power2.inOut" }, 0.3);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      countUp(ctx, "hours", 0.5, 2.6);
      popIn(ctx, "unit", 0.9);
      popIn(ctx, "row", 1.6, 0.12);
    },
  });

  // 04 — busiest month: the ring unrolls into a bar per month.
  const monthValues = monthIdx.map((m) => stats.monthly[m]);
  const busiestSet = new Set((busiest?.keys ?? []).map((m) => m - months.from));
  scenes.push({
    id: "month",
    label: "เดือนที่คึกคักที่สุด",
    bg: C.forest,
    fg: C.cream,
    duration: 6.5,
    wipe: "diagonal",
    announce: busiest
      ? `เดือนที่มีการจองมากที่สุดคือ ${joinTies(busiest.keys.map((m) => MONTHS_LONG[m]))} ${fmt(busiest.value)} การจอง`
      : "ยังไม่มีเดือนที่มีการจอง",
    render: (stage) => {
      const { columns } = barsFormation(stage.art, monthValues, monthIdx.map((m) => MONTHS_SHORT[m]), busiestSet, n, { base: C.cream, hi: C.sun });
      return (
        <div className={`${s.scene} ${s.split}`}>
          {columns.map((c) => (
            <span key={c.label} className={`${s.axisLabel} ${c.highlight ? s.axisHi : ""}`} data-a="axis" style={{ left: c.x, width: c.w, top: stage.art.y + stage.art.h + 8 }}>
              {c.label}
            </span>
          ))}
          {columns.filter((c) => c.highlight).map((c) => (
            <span key={`v${c.label}`} className={s.barValue} data-a="peak" style={{ left: c.x, width: c.w, top: c.top - 30 }}>
              {fmt(c.count)}
            </span>
          ))}
          <div className={s.textBlock}>
            <MotionText as="p" text="เดือนที่คึกคักที่สุดของเรา" className={s.lead} />
            <MotionText as="h2" text={busiest ? joinTies(busiest.keys.map((m) => MONTHS_LONG[m])) : "—"} className={s.big} itemClass="mt-item" style={{ color: C.sun }} />
            {busiest && (
              <p className={s.statRow} data-a="row">
                <span>
                  <b>{fmt(busiest.value)}</b> การจองใน{busiest.keys.length > 1 ? "แต่ละเดือน" : "เดือนเดียว"}
                </span>
              </p>
            )}
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const { targets } = barsFormation(ctx.stage.art, monthValues, [], busiestSet, n, { base: C.cream, hi: C.sun });
      ctx.field.morphTo(targets, { duration: 1.5, spread: 0.9, from: "center", ease: "expo.inOut" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 120, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 0.9, ease: "expo.out", stagger: 0.08 }, 0.9);
      ctx.tl.fromTo($(ctx.root, "axis"), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.05 }, 0.8);
      ctx.tl.fromTo($(ctx.root, "peak"), { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "back.out(2)" }, 1.7);
      popIn(ctx, "row", 1.6);
    },
  });

  // 05 — favourite weekday: the months regroup into a week.
  const favSet = new Set(favDay?.keys ?? []);
  scenes.push({
    id: "weekday",
    label: "วันยอดนิยม",
    bg: C.sun,
    fg: C.forest,
    duration: 6.5,
    wipe: "rise",
    announce: favDay ? `วันที่มีการจองมากที่สุดคือ ${joinTies(favDay.keys.map((d) => WEEKDAYS_LONG[d]))}` : "",
    render: (stage) => {
      const { columns } = barsFormation(stage.art, stats.weekdays, WEEKDAYS_SHORT, favSet, n, { base: C.forest, hi: C.cream });
      return (
        <div className={`${s.scene} ${s.split}`}>
          {columns.map((c) => (
            <span key={c.label} className={`${s.axisLabel} ${c.highlight ? s.axisHiDark : ""}`} data-a="axis" style={{ left: c.x, width: c.w, top: stage.art.y + stage.art.h + 8 }}>
              {c.label}
            </span>
          ))}
          <div className={s.textBlock}>
            <MotionText as="p" text="วันที่ห้องประชุมถูกจองมากที่สุด" className={s.lead} />
            <MotionText as="h2" text={favDay ? joinTies(favDay.keys.map((d) => WEEKDAYS_LONG[d])) : "—"} className={s.big} />
            {favDay && (
              <p className={s.statRow} data-a="row">
                <span>
                  <b>{fmt(favDay.value)}</b> การจองตลอดช่วงที่นับ
                </span>
              </p>
            )}
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const { targets } = barsFormation(ctx.stage.art, stats.weekdays, [], favSet, n, { base: C.forest, hi: C.cream });
      ctx.field.morphTo(targets, { duration: 1.3, spread: 1, from: "random", ease: "power4.inOut" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      // A beat runs across the days and lands on the favourite.
      const axis = Array.from($(ctx.root, "axis"));
      ctx.tl.fromTo(axis, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, stagger: 0.04 }, 0.6);
      ctx.tl.to(axis, { keyframes: [{ y: -10, duration: 0.14 }, { y: 0, duration: 0.2 }], stagger: 0.12, ease: "power2.out" }, 1.0);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 120, rotate: -6 }, { yPercent: 0, rotate: 0, duration: 0.9, ease: "back.out(1.6)", stagger: 0.08 }, 1.6);
      popIn(ctx, "row", 2.0);
    },
  });

  // 06 — peak start time: a dial from 06:00 to 23:00.
  const peakSet = new Set(peak?.keys ?? []);
  scenes.push({
    id: "peak-time",
    label: "เวลาเริ่มประชุมยอดนิยม",
    bg: C.violet,
    fg: C.cream,
    duration: 7,
    wipe: "circle",
    announce: peak ? `เวลาเริ่มประชุมที่นิยมที่สุดคือ ${joinTies(peak.keys.map(hourLabel))} น.` : "",
    render: (stage) => {
      return (
        <div className={`${s.scene} ${s.split}`}>
          <DialOverlay stage={stage} />
          <div className={s.textBlock}>
            <MotionText as="p" text="ช่วงเวลาที่คนเริ่มประชุมมากที่สุด" className={s.lead} />
            <p className={s.mega} style={{ color: C.sun }} data-a="peak-label">
              {peak ? joinTies(peak.keys.map(hourLabel)) : "—"}
            </p>
            <p className={s.statRow} data-a="row">
              <span>
                เช้า <b>{pct(dp.morning / dpTotal)}</b>
              </span>
              <span>
                บ่าย <b>{pct(dp.afternoon / dpTotal)}</b>
              </span>
              <span>
                เย็น <b>{pct(dp.evening / dpTotal)}</b>
              </span>
            </p>
            <p className={s.note} data-a="row">เช้า = ก่อน 12:00 · บ่าย = 12:00–16:59 · เย็น = 17:00 เป็นต้นไป</p>
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const { r, cx, cy, outer } = dialGeometry(ctx.stage);
      const { targets } = dialFormation(cx, cy, r, stats.startHours, DIAL, peakSet, n, { base: C.cream, hi: C.sun }, ctx.stage.unit, outer);
      ctx.field.morphTo(targets, { duration: 1.4, spread: 0.8, from: { x: cx, y: cy }, ease: "expo.inOut" });
    },
    animate: (ctx) => {
      const needle = $(ctx.root, "needle")[0];
      const angleOf = dialAngle;
      const peakHour = peak?.keys[0] ?? 9;
      const deg = (a: number) => (a * 180) / Math.PI;
      if (needle) {
        ctx.tl.fromTo(needle, { rotate: deg(angleOf(DIAL.from)), svgOrigin: "0 0" }, { rotate: deg(angleOf(DIAL.to)) - 20, svgOrigin: "0 0", duration: 1.4, ease: "power2.inOut" }, 0.4);
        ctx.tl.to(needle, { rotate: deg(angleOf(peakHour + 0.5)), svgOrigin: "0 0", duration: 1.1, ease: "elastic.out(1, 0.5)" }, 1.8);
      }
      ctx.tl.fromTo($(ctx.root, "track"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.2, ease: "power2.inOut" }, 0.2);
      ctx.tl.fromTo($(ctx.root, "dial"), { autoAlpha: 0, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 0.4, stagger: 0.06, ease: "back.out(2)" }, 0.5);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      ctx.tl.fromTo($(ctx.root, "peak-label"), { autoAlpha: 0, scale: 1.4, filter: "blur(8px)" }, { autoAlpha: 1, scale: 1, filter: "blur(0px)", duration: 0.7, ease: "expo.out" }, 2.0);
      popIn(ctx, "row", 2.4, 0.1);
    },
  });

  // 07 — community: one cluster of particles per person.
  scenes.push({
    id: "community",
    label: "ผู้ใช้งาน",
    bg: C.cream,
    fg: C.forest,
    duration: 6.5,
    wipe: "iris",
    announce: `มีผู้ใช้ ${fmt(stats.uniqueUsers)} คนที่จองห้องผ่านระบบ`,
    render: () => (
      <div className={`${s.scene} ${s.split}`}>
        <div className={s.textBlock}>
          <MotionText as="p" text="คนที่ร่วมจองห้องผ่านระบบ" className={s.lead} />
          <p className={s.mega} style={{ color: C.green }}>
            <span data-a="users" data-count={stats.uniqueUsers}>0</span>
          </p>
          <p className={s.big} data-a="unit">คน</p>
          <p className={s.note} data-a="row">แต่ละกลุ่มจุดคือหนึ่งคน ขนาดตามจำนวนครั้งที่จอง · ไม่ระบุตัวตน</p>
        </div>
      </div>
    ),
    particles: (ctx) => {
      const targets = clusterFormation(ctx.stage.art, stats.usersByBookings, USER_BUCKET_WEIGHTS, n, [C.green, C.violet, C.sun, C.leaf, C.forest], ctx.stage.unit * 1.25);
      ctx.field.morphTo(targets, { duration: 1.5, spread: 1.1, from: "random", ease: "back.inOut(1.2)" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      countUp(ctx, "users", 0.6, 1.8);
      popIn(ctx, "unit", 0.9);
      popIn(ctx, "row", 1.6);
    },
  });

  // 08 — journey: cumulative bookings drawn as a growing line.
  scenes.push({
    id: "journey",
    label: "เส้นทางของเรา",
    bg: C.forest,
    fg: C.cream,
    duration: 7,
    wipe: "blinds",
    announce: `การจองสะสม ${fmt(stats.confirmed)} ครั้ง ใน ${fmt(stats.activeDays)} วันที่มีการประชุม`,
    render: (stage) => {
      const pts = journeyPoints(stage, stats, monthIdx);
      const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
      return (
        <div className={`${s.scene} ${s.split}`}>
          <svg className={s.overlay} width={stage.w} height={stage.h} aria-hidden>
            <path data-a="line" d={d} fill="none" stroke={C.leaf} strokeWidth={Math.max(3, stage.unit * 0.45)} strokeLinecap="round" strokeLinejoin="round" />
            <circle data-a="head" r={Math.max(6, stage.unit * 0.8)} cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} fill={C.sun} />
          </svg>
          {monthIdx.map((m, i) => (
            <span key={m} className={s.axisLabel} data-a="axis" style={{ left: pts[i + 1].x - 30, width: 60, top: stage.art.y + stage.art.h + 8 }}>
              {MONTHS_SHORT[m]}
            </span>
          ))}
          <div className={s.textBlock}>
            <MotionText as="p" text="เส้นทางของเราตลอดปี" className={s.lead} />
            <p className={s.big} data-a="row">
              {fmt(stats.activeDays)} วันที่มีการประชุม
            </p>
            <p className={s.statRow} data-a="row">
              {firstLabel && (
                <span>
                  เริ่ม <b>{firstLabel}</b>
                </span>
              )}
              {stats.peakWeek && (
                <span>
                  สัปดาห์ที่คึกคักที่สุด <b>{thaiDate(stats.peakWeek.weekStart, false)}</b> ({fmt(stats.peakWeek.count)} การจอง)
                </span>
              )}
            </p>
            {stats.upcomingConfirmed > 0 && (
              <p className={s.note} data-a="row">และยังมีอีก {fmt(stats.upcomingConfirmed)} การจองที่รอถึงวันประชุม</p>
            )}
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const pts = journeyPoints(ctx.stage, stats, monthIdx);
      ctx.field.morphTo(pathFormation(pts, n, C.leaf, ctx.stage.unit * 0.9), { duration: 1.6, spread: 1.4, from: "start", ease: "expo.inOut" });
    },
    animate: (ctx) => {
      const line = $(ctx.root, "line")[0] as unknown as SVGPathElement | undefined;
      const head = $(ctx.root, "head")[0];
      if (line) {
        const len = line.getTotalLength();
        ctx.tl.fromTo(line, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 2.2, ease: "power2.inOut" }, 0.5);
        if (head) {
          const proxy = { t: 0 };
          ctx.tl.to(
            proxy,
            {
              t: 1,
              duration: 2.2,
              ease: "power2.inOut",
              onUpdate: () => {
                const p = line.getPointAtLength(proxy.t * len);
                head.setAttribute("cx", String(p.x));
                head.setAttribute("cy", String(p.y));
              },
            },
            0.5,
          );
          ctx.tl.fromTo(head, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.4, ease: "back.out(3)" }, 0.5);
        }
      }
      ctx.tl.fromTo($(ctx.root, "axis"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, stagger: 0.2 }, 0.6);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      popIn(ctx, "row", 1.2, 0.15);
    },
  });

  // 09 — thank you: the particles lift off like confetti.
  scenes.push({
    id: "thanks",
    label: "ขอบคุณ",
    bg: C.green,
    fg: C.cream,
    duration: 5.5,
    wipe: "iris",
    announce: "ขอบคุณที่เป็นส่วนหนึ่งของปี 2026",
    render: () => (
      <div className={`${s.scene} ${s.center}`}>
        <MotionText as="h2" text="ขอบคุณ" className={s.mega} />
        <MotionText as="p" text="ที่เป็นส่วนหนึ่งของปี 2026" className={s.big} />
      </div>
    ),
    particles: (ctx) => {
      ctx.field.morphTo(scatterFormation(ctx.stage, n, [C.leaf, C.sun, C.cream, C.mist], ctx.stage.unit * 0.9, 11, 0.85), {
        duration: 1.2,
        spread: 0.6,
        from: "center",
        ease: "expo.out",
      }).eventCallback("onComplete", () => {
        if (!ctx.reduced) ctx.field.startRise(40);
      });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.mega} .mt-item`), { yPercent: 120, scale: 0.7 }, { yPercent: 0, scale: 1, duration: 1, ease: "back.out(1.5)" }, 0.3);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: 0.07 }, 0.8);
    },
  });

  // 10 — discover your wrapped.
  scenes.push({
    id: "cta",
    label: "ดู Wrapped ของคุณ",
    bg: C.cream,
    fg: C.forest,
    duration: Infinity,
    wipe: "rise",
    announce: "ดูสถิติการจองของคุณ หรือเข้าสู่ระบบจองห้องประชุม",
    render: () => (
      <div className={`${s.scene} ${s.center}`}>
        <p className={s.kicker} data-a="p">2026 Meeting Wrapped</p>
        <MotionText as="h2" text="ปีนี้ของคุณเป็นอย่างไร?" className={s.big} />
        <div className={s.ctaRow} data-a="p">
          <a className={s.btnPrimary} href={input.links.personal} data-testid="wrapped-personal-cta">
            ดูสถิติการจองของคุณ
          </a>
          <a className={s.btnGhost} href={input.links.booking}>
            เข้าสู่ระบบจองห้องประชุม
          </a>
        </div>
        <div data-a="p">{input.shareSlot}</div>
        <p className={s.note} data-a="p">
          ข้อมูล ณ {cutoffLabel} · Powered by Ritthiart · ritthiart.com/booking
        </p>
      </div>
    ),
    particles: (ctx) => {
      ctx.field.stopDrift();
      ctx.field.morphTo(scatterFormation(ctx.stage, n, [C.mist, C.leaf], ctx.stage.unit * 0.7, 5, 0.35), { duration: 1.2, spread: 0.5, from: "random" });
      ctx.field.startDrift(6);
    },
    animate: (ctx) => {
      popIn(ctx, "p", 0.6, 0.12);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: 0.07 }, 0.2);
    },
  });

  return scenes;
}

function journeyPoints(stage: Stage, stats: OrgStats, monthIdx: number[]) {
  const box = stage.art;
  const values = monthIdx.map((m) => stats.cumulative[m] - (monthIdx[0] > 0 ? stats.cumulative[monthIdx[0] - 1] : 0));
  const max = Math.max(1, ...values);
  const step = box.w / Math.max(1, monthIdx.length);
  const pts = [{ x: box.x, y: box.y + box.h }];
  values.forEach((v, i) => pts.push({ x: box.x + step * (i + 1), y: box.y + box.h - (v / max) * box.h }));
  return pts;
}

export { gsap };
