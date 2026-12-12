import type { PersonalStats, PersonalityId } from "@/lib/wrapped/analytics";
import {
  barsFormation,
  calendarFormation,
  dialFormation,
  ringFormation,
  scatterFormation,
  textFormation,
  type Stage,
} from "../engine/formations";
import type { Target } from "../engine/particles";
import { MotionText } from "../motion-text";
import s from "../wrapped.module.css";
import { $, C, countUp, fmt, gsap, hourLabel, joinTies, MONTHS_LONG, popIn, thaiDate, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "./common";
import type { SceneCtx, SceneDef } from "./types";
import { DIAL, DialOverlay, dialAngle, dialGeometry } from "./dial";

export const PERSONAL_PARTICLES = 240;
const MAX_MINE = 200;
const JAN1_WEEKDAY_2026 = new Date(Date.UTC(2026, 0, 1)).getUTCDay();

export const PERSONALITY_COPY: Record<PersonalityId, { en: string; th: string; why: (e: { value: number; of?: number }) => string }> = {
  "meeting-master": {
    en: "Meeting Master",
    th: "นักประชุมตัวจริง",
    why: (e) => `คุณจองห้องไป ${fmt(e.value)} ครั้ง ติดกลุ่มผู้ที่จองบ่อยที่สุด 25% แรกของปีนี้`,
  },
  "early-bird": {
    en: "The Early Bird",
    th: "คนตื่นเช้า",
    why: (e) => `${fmt(e.value)} จาก ${fmt(e.of ?? 0)} ครั้งของคุณเริ่มก่อน 10 โมงเช้า`,
  },
  "afternoon-legend": {
    en: "Afternoon Legend",
    th: "ตำนานยามบ่าย",
    why: (e) => `${fmt(e.value)} จาก ${fmt(e.of ?? 0)} ครั้งของคุณเริ่มตั้งแต่บ่ายโมงเป็นต้นไป`,
  },
  "organized-planner": {
    en: "The Organized Planner",
    th: "นักวางแผนล่วงหน้า",
    why: (e) => `โดยทั่วไปคุณจองห้องล่วงหน้าราว ${e.value.toLocaleString("th-TH")} วันก่อนประชุม`,
  },
  strategist: {
    en: "The Strategist",
    th: "นักวางกลยุทธ์",
    why: (e) => `การประชุมของคุณยาวเฉลี่ย ${fmt(e.value)} นาที เวลาพอสำหรับคิดเรื่องใหญ่`,
  },
  timekeeper: {
    en: "The Timekeeper",
    th: "ผู้รักษาเวลา",
    why: (e) => `${fmt(e.value)} จาก ${fmt(e.of ?? 0)} ครั้งของคุณจบภายในหนึ่งชั่วโมง`,
  },
  collaborator: {
    en: "The Collaborator",
    th: "นักประสานงาน",
    why: (e) => `คุณจองห้องเพื่อพบปะทีมไป ${fmt(e.value)} ครั้งในปีนี้`,
  },
};

// Emblems (100×100), single paths so MorphSVG can morph between them.
function starPath(points: number, outer: number, inner: number) {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    pts.push(`${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
}
const TILE = "M18 10 H82 Q90 10 90 18 V82 Q90 90 82 90 H18 Q10 90 10 82 V18 Q10 10 18 10 Z";
export const EMBLEMS: Record<PersonalityId, string> = {
  "meeting-master": starPath(5, 46, 20),
  "early-bird": starPath(12, 46, 34),
  "afternoon-legend": "M6 72 A44 44 0 0 1 94 72 L94 80 L6 80 Z",
  "organized-planner": "M14 18 H30 V8 H40 V18 H60 V8 H70 V18 H86 V90 H14 Z",
  strategist: "M50 4 L94 50 L50 96 L6 50 Z",
  timekeeper: "M18 6 H82 L56 50 L82 94 H18 L44 50 Z",
  collaborator: "M14 14 H86 Q92 14 92 20 V66 Q92 72 86 72 H46 L28 90 V72 H14 Q8 72 8 66 V20 Q8 14 14 14 Z",
};

function leadLabel(hours: number | null): string {
  if (hours === null) return "—";
  if (hours < 1) return "ไม่ถึง 1 ชั่วโมง";
  if (hours < 48) return `${fmt(hours)} ชั่วโมง`;
  return `${(Math.round((hours / 24) * 10) / 10).toLocaleString("th-TH")} วัน`;
}

function dayIndex(key: string) {
  const d = new Date(`${key}T00:00:00Z`);
  return Math.round((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86_400_000);
}

export type PersonalSceneInput = {
  stats: PersonalStats;
  links: { org: string; booking: string };
  shareSlot: React.ReactNode;
};

export function buildPersonalScenes(input: PersonalSceneInput): SceneDef[] {
  const { stats } = input;
  const mine = Math.min(stats.confirmed, MAX_MINE);
  const cutoffLabel = thaiDate(stats.coverage.cutoff);
  const hours = Math.floor(stats.reservedMinutes / 60);
  const minutesRest = stats.reservedMinutes % 60;
  const cutoffDay = dayIndex(new Date(new Date(stats.coverage.cutoff).getTime() + 7 * 3600_000).toISOString().slice(0, 10));
  const fromDay = stats.firstBookingDate ? Math.max(0, Math.min(dayIndex(stats.firstBookingDate), cutoffDay - 56)) : Math.max(0, cutoffDay - 120);

  /** Your particles as `mine`, the rest drift as a dim ambient field. */
  const withAmbient = (stage: Stage, targets: Target[], ambient: string, alpha = 0.18) => {
    const rest = scatterFormation(stage, PERSONAL_PARTICLES - targets.length, [ambient], stage.unit * 0.6, 17, alpha);
    return [...targets, ...rest];
  };

  const intro: SceneDef = {
    id: "your-2026",
    label: "ปี 2026 ของคุณ",
    bg: C.violet,
    fg: C.cream,
    duration: 5.5,
    wipe: "iris",
    announce: "ปี 2026 ของคุณ",
    render: () => (
      <div className={`${s.scene} ${s.split}`}>
        <div className={s.textBlock}>
          <p className={s.kicker} data-a="p">2026 Meeting Wrapped</p>
          <MotionText as="h1" text="ปี 2026 ของคุณ" className={s.big} />
          <p className={s.lead} data-a="p">มาดูกันว่าปีนี้คุณใช้ห้องประชุมไปอย่างไร</p>
          <p className={s.note} data-a="p">
            {stats.coverage.yearComplete ? "สรุปทั้งปี 2569" : `ข้อมูลถึง ${cutoffLabel}`}
          </p>
        </div>
      </div>
    ),
    particles: (ctx) => {
      const { targets, ghosts } = calendarFormation(ctx.stage, stats.daily, { from: fromDay, to: cutoffDay }, JAN1_WEEKDAY_2026, mine, C.sun);
      ctx.field.setGhosts(ghosts, C.cream, 0.1);
      ctx.field.morphTo(withAmbient(ctx.stage, targets, C.cream), { duration: 1.5, spread: 1.2, from: "random", ease: "back.out(1.5)" });
    },
    animate: (ctx) => {
      popIn(ctx, "p", 0.1, 0.25);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 120, rotate: 8 }, { yPercent: 0, rotate: 0, duration: 0.9, ease: "back.out(1.5)", stagger: 0.08 }, 0.3);
    },
  };

  const closing = (id: string): SceneDef => ({
    id,
    label: "สรุปของคุณ",
    bg: C.cream,
    fg: C.forest,
    duration: Infinity,
    wipe: "rise",
    announce: "สรุปปีของคุณ แชร์ได้ถ้าต้องการ",
    render: () => (
      <div className={`${s.scene} ${s.center}`}>
        <p className={s.kicker} data-a="p">2026 Meeting Wrapped</p>
        <MotionText as="h2" text={stats.confirmed ? "สรุปปีของคุณ" : "ขอบคุณที่แวะมา"} className={s.big} />
        <div data-a="p">{input.shareSlot}</div>
        <div className={s.ctaRow} data-a="p">
          <a className={s.btnGhost} href={input.links.org}>
            ดูภาพรวมทั้งองค์กร
          </a>
          <a className={s.btnPrimary} href={input.links.booking}>
            จองห้องประชุม
          </a>
        </div>
        <p className={s.note} data-a="p">ข้อมูล ณ {cutoffLabel} · การแชร์เป็นทางเลือกของคุณ · Powered by Ritthiart</p>
      </div>
    ),
    particles: (ctx) => {
      ctx.field.setGhosts([], C.cream, 0, 0.3);
      ctx.field.morphTo(scatterFormation(ctx.stage, PERSONAL_PARTICLES, [C.mist, C.leaf], ctx.stage.unit * 0.65, 5, 0.35), { duration: 1.1, spread: 0.5, from: "random" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: 0.07 }, 0.2);
      popIn(ctx, "p", 0.5, 0.12);
    },
  });

  if (stats.totalReservations === 0) {
    return [
      intro,
      {
        id: "no-bookings",
        label: "ยังไม่มีการจอง",
        bg: C.sun,
        fg: C.forest,
        duration: 6,
        wipe: "circle",
        announce: "ปีนี้คุณยังไม่ได้จองห้องผ่านระบบ",
        render: () => (
          <div className={`${s.scene} ${s.center}`}>
            <MotionText as="h2" text="ปีนี้คุณยังไม่ได้จองห้องผ่านระบบ" className={s.big} />
            <p className={s.lead} data-a="p">ไม่เป็นไร ปีหน้ายังมีเวลาอีกเยอะ ลองดูภาพรวมของทั้งองค์กรได้นะ</p>
          </div>
        ),
        particles: (ctx) => ctx.field.morphTo(scatterFormation(ctx.stage, PERSONAL_PARTICLES, [C.forest, C.cream], ctx.stage.unit * 0.7, 9, 0.5), { duration: 1.2 }),
        animate: (ctx) => {
          ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: 0.06 }, 0.2);
          popIn(ctx, "p", 0.9);
        },
      },
      closing("summary"),
    ];
  }

  const scenes: SceneDef[] = [intro];

  scenes.push({
    id: "your-count",
    label: "จำนวนการจองของคุณ",
    bg: C.sun,
    fg: C.forest,
    duration: 6,
    wipe: "circle",
    announce: `ปีนี้คุณจองห้องประชุม ${fmt(stats.totalReservations)} ครั้ง`,
    render: () => (
      <div className={`${s.scene} ${s.split}`}>
        <div className={s.textBlock}>
          <MotionText as="p" text="ปีนี้คุณจองห้องประชุม" className={s.lead} />
          <p className={s.big}>
            <span data-a="count" data-count={stats.totalReservations}>0</span> ครั้ง
          </p>
          <p className={s.statRow} data-a="row">
            <span>
              <b>{fmt(stats.confirmed)}</b> ยืนยันแล้ว
            </span>
            {stats.cancelled > 0 && (
              <span>
                <b>{fmt(stats.cancelled)}</b> ยกเลิก
              </span>
            )}
          </p>
          {stats.upcomingConfirmed > 0 && (
            <p className={s.note} data-a="row">และมีอีก {fmt(stats.upcomingConfirmed)} การจองที่รอถึงวันประชุม</p>
          )}
        </div>
      </div>
    ),
    particles: (ctx) => {
      ctx.field.setGhosts([], C.cream, 0, 0.3);
      const targets = textFormation(String(stats.totalReservations), ctx.displayFont, ctx.stage.art, PERSONAL_PARTICLES, C.forest, ctx.stage.unit);
      ctx.field.morphTo(targets, { duration: 1.4, spread: 0.9, from: "random" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.1);
      countUp(ctx, "count", 0.4, 1.4);
      popIn(ctx, "row", 1.2, 0.12);
    },
  });

  scenes.push({
    id: "your-hours",
    label: "เวลาที่คุณจองไว้",
    bg: C.forest,
    fg: C.cream,
    duration: 6,
    wipe: "blinds",
    announce: `เวลาที่คุณจองไว้รวม ${fmt(hours)} ชั่วโมง ${minutesRest} นาที`,
    render: (stage) => {
      const r = Math.min(stage.art.w, stage.art.h) * 0.42;
      const cx = stage.art.x + stage.art.w / 2;
      const cy = stage.art.y + stage.art.h / 2;
      return (
        <div className={`${s.scene} ${s.split}`}>
          <svg className={s.overlay} width={stage.w} height={stage.h} aria-hidden>
            <g transform={`translate(${cx} ${cy})`}>
              <line data-a="hand" x1="0" y1="0" x2="0" y2={-r * 0.75} stroke={C.sun} strokeWidth={Math.max(3, r * 0.035)} strokeLinecap="round" />
              <circle r={Math.max(5, r * 0.05)} fill={C.sun} />
            </g>
          </svg>
          <div className={s.textBlock}>
            <MotionText as="p" text="เวลาที่คุณจองห้องไว้รวม" className={s.lead} />
            <p className={s.mega} style={{ color: C.leaf }}>
              <span data-a="h" data-count={hours}>0</span>
            </p>
            <p className={s.big} data-a="row">ชั่วโมง {minutesRest ? `${minutesRest} นาที` : ""}</p>
            <p className={s.note} data-a="row">นับจากเวลาที่จองไว้ ({fmt(stats.reservedMinutes)} นาที)</p>
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const r = Math.min(ctx.stage.art.w, ctx.stage.art.h) * 0.42;
      ctx.field.morphTo(
        ringFormation(ctx.stage.art.x + ctx.stage.art.w / 2, ctx.stage.art.y + ctx.stage.art.h / 2, r, PERSONAL_PARTICLES, C.leaf, C.cream, ctx.stage.unit * 0.85),
        { duration: 1.3, spread: 0.7 },
      );
    },
    animate: (ctx) => {
      ctx.tl.fromTo($(ctx.root, "hand"), { rotate: 0, svgOrigin: "0 0" }, { rotate: 360 * 3, svgOrigin: "0 0", duration: 2.8, ease: "power3.inOut" }, 0.3);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      countUp(ctx, "h", 0.5, 2.4);
      popIn(ctx, "row", 1.1, 0.15);
    },
  });

  if (stats.insufficientData) {
    scenes.push({
      id: "just-started",
      label: "เพิ่งเริ่มต้น",
      bg: C.leaf,
      fg: C.forest,
      duration: 6,
      wipe: "diagonal",
      announce: "ยังมีการจองไม่ถึง 3 ครั้ง จึงยังไม่ตั้งฉายาให้",
      render: () => (
        <div className={`${s.scene} ${s.center}`}>
          <MotionText as="h2" text="คุณเพิ่งเริ่มต้นกับระบบ" className={s.big} />
          <p className={s.lead} data-a="p">ปีนี้คุณจองที่ยืนยันแล้ว {fmt(stats.confirmed)} ครั้ง ยังน้อยเกินกว่าจะสรุปนิสัยการจองหรือตั้งฉายาให้อย่างยุติธรรม</p>
          <p className={s.note} data-a="p">ต้องมีอย่างน้อย 3 การจองที่ยืนยันแล้ว</p>
        </div>
      ),
      particles: (ctx) => ctx.field.morphTo(scatterFormation(ctx.stage, PERSONAL_PARTICLES, [C.forest, C.cream], ctx.stage.unit * 0.7, 23, 0.55), { duration: 1.2, from: "center" }),
      animate: (ctx) => {
        ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: 0.06 }, 0.2);
        popIn(ctx, "p", 0.8, 0.15);
      },
    });
    scenes.push(closing("summary"));
    return scenes;
  }

  const fav = stats.favoriteWeekday;
  const favSet = new Set(fav?.keys ?? []);
  scenes.push({
    id: "your-day",
    label: "วันโปรดของคุณ",
    bg: C.cream,
    fg: C.forest,
    duration: 6,
    wipe: "rise",
    announce: fav ? `วันที่คุณจองบ่อยที่สุดคือ ${joinTies(fav.keys.map((d) => WEEKDAYS_LONG[d]))}` : "",
    render: (stage) => {
      const { columns } = barsFormation(stage.art, stats.weekdays, WEEKDAYS_SHORT, favSet, mine, { base: C.green, hi: C.sun });
      return (
        <div className={`${s.scene} ${s.split}`}>
          {columns.map((c) => (
            <span key={c.label} className={`${s.axisLabel} ${c.highlight ? s.axisHiDark : ""}`} data-a="axis" style={{ left: c.x, width: c.w, top: stage.art.y + stage.art.h + 8 }}>
              {c.label}
            </span>
          ))}
          <div className={s.textBlock}>
            <MotionText as="p" text="วันที่คุณจองบ่อยที่สุด" className={s.lead} />
            <MotionText as="h2" text={fav ? joinTies(fav.keys.map((d) => WEEKDAYS_LONG[d])) : "—"} className={s.big} />
            {fav && (
              <p className={s.statRow} data-a="row">
                <span>
                  <b>{fmt(fav.value)}</b> จาก {fmt(stats.confirmed)} ครั้ง · 1 ช่อง = 1 การจองของคุณ
                </span>
              </p>
            )}
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const { targets } = barsFormation(ctx.stage.art, stats.weekdays, [], favSet, mine, { base: C.green, hi: C.sun });
      ctx.field.morphTo(withAmbient(ctx.stage, targets, C.green, 0.12), { duration: 1.3, spread: 0.9, from: "random", ease: "power4.inOut" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      const axis = Array.from($(ctx.root, "axis"));
      ctx.tl.fromTo(axis, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, stagger: 0.04 }, 0.5);
      ctx.tl.to(axis, { keyframes: [{ y: -8, duration: 0.14 }, { y: 0, duration: 0.2 }], stagger: 0.1 }, 0.9);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.big} .mt-item`), { yPercent: 120 }, { yPercent: 0, duration: 0.9, ease: "back.out(1.6)", stagger: 0.08 }, 1.4);
      popIn(ctx, "row", 1.8);
    },
  });

  const peak = stats.popularStartHour;
  const peakSet = new Set(peak?.keys ?? []);
  scenes.push({
    id: "your-time",
    label: "เวลาโปรดของคุณ",
    bg: C.green,
    fg: C.cream,
    duration: 6.5,
    wipe: "circle",
    announce: peak ? `คุณมักเริ่มประชุมเวลา ${joinTies(peak.keys.map(hourLabel))} น.` : "",
    render: (stage) => {
      return (
        <div className={`${s.scene} ${s.split}`}>
          <DialOverlay stage={stage} />
          <div className={s.textBlock}>
            <MotionText as="p" text="เวลาที่คุณมักเริ่มประชุม" className={s.lead} />
            <p className={s.mega} style={{ color: C.sun }} data-a="peak">
              {peak ? joinTies(peak.keys.map(hourLabel)) : "—"}
            </p>
            {peak && (
              <p className={s.statRow} data-a="row">
                <span>
                  <b>{fmt(peak.value)}</b> ครั้งที่เริ่มในชั่วโมงนี้
                </span>
              </p>
            )}
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const { r, cx, cy, outer } = dialGeometry(ctx.stage);
      const { targets } = dialFormation(cx, cy, r, stats.startHours, DIAL, peakSet, mine, { base: C.cream, hi: C.sun }, ctx.stage.unit * 1.7, outer);
      ctx.field.morphTo(withAmbient(ctx.stage, targets, C.cream, 0.12), { duration: 1.3, spread: 0.8, from: { x: cx, y: cy } });
    },
    animate: (ctx) => {
      const needle = $(ctx.root, "needle")[0];
      const angleOf = dialAngle;
      ctx.tl.fromTo($(ctx.root, "track"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.2, ease: "power2.inOut" }, 0.2);
      ctx.tl.fromTo($(ctx.root, "dial"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, stagger: 0.05 }, 0.4);
      const deg = (a: number) => (a * 180) / Math.PI;
      if (needle) {
        ctx.tl.fromTo(needle, { rotate: deg(angleOf(DIAL.from)), svgOrigin: "0 0" }, { rotate: deg(angleOf((peak?.keys[0] ?? 9) + 0.5)), svgOrigin: "0 0", duration: 1.8, ease: "elastic.out(1, 0.45)" }, 0.5);
      }
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      ctx.tl.fromTo($(ctx.root, "peak"), { autoAlpha: 0, scale: 1.3, filter: "blur(8px)" }, { autoAlpha: 1, scale: 1, filter: "blur(0px)", duration: 0.7, ease: "expo.out" }, 1.4);
      popIn(ctx, "row", 1.8);
    },
  });

  const dp = stats.dayparts;
  const busiest = stats.busiestMonth;
  scenes.push({
    id: "your-habits",
    label: "นิสัยการจองของคุณ",
    bg: C.forest,
    fg: C.cream,
    duration: 7,
    wipe: "diagonal",
    announce: `คุณจองล่วงหน้าโดยทั่วไป ${leadLabel(stats.medianLeadHours)} การประชุมยาวเฉลี่ย ${fmt(stats.averageDurationMinutes ?? 0)} นาที`,
    render: (stage) => {
      const { columns } = barsFormation(stage.art, [dp.morning, dp.afternoon, dp.evening], ["เช้า", "บ่าย", "เย็น"], new Set(), mine, { base: C.leaf, hi: C.sun });
      return (
        <div className={`${s.scene} ${s.split}`}>
          {columns.map((c) => (
            <span key={c.label} className={s.axisLabel} data-a="axis" style={{ left: c.x, width: c.w, top: stage.art.y + stage.art.h + 8 }}>
              {c.label} · {fmt(c.count)}
            </span>
          ))}
          <div className={s.textBlock}>
            <MotionText as="p" text="นิสัยการจองของคุณ" className={s.lead} />
            <dl className={s.habits}>
              <div data-a="row">
                <dt>จองล่วงหน้าโดยทั่วไป</dt>
                <dd>{leadLabel(stats.medianLeadHours)}</dd>
              </div>
              <div data-a="row">
                <dt>ประชุมยาวเฉลี่ย</dt>
                <dd>{fmt(stats.averageDurationMinutes ?? 0)} นาที</dd>
              </div>
              {busiest && (
                <div data-a="row">
                  <dt>เดือนที่คุณจองมากที่สุด</dt>
                  <dd>{joinTies(busiest.keys.map((m) => MONTHS_LONG[m]))}</dd>
                </div>
              )}
            </dl>
            <p className={s.note} data-a="row">ค่ากลางของเวลาตั้งแต่กดจองจนถึงเวลาเริ่มประชุม</p>
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const { targets } = barsFormation(ctx.stage.art, [dp.morning, dp.afternoon, dp.evening], [], new Set(), mine, { base: C.leaf, hi: C.sun });
      ctx.field.morphTo(withAmbient(ctx.stage, targets, C.leaf, 0.1), { duration: 1.3, spread: 0.8, from: "center" });
    },
    animate: (ctx) => {
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      ctx.tl.fromTo($(ctx.root, "row"), { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 0.6, ease: "power3.out", stagger: 0.3 }, 0.6);
      ctx.tl.fromTo($(ctx.root, "axis"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, stagger: 0.1 }, 0.9);
    },
  });

  const persona = stats.personality!;
  const copy = PERSONALITY_COPY[persona.id];
  scenes.push({
    id: "your-personality",
    label: "ฉายาของคุณ",
    bg: C.violet,
    fg: C.cream,
    duration: 7,
    wipe: "iris",
    announce: `ฉายาของคุณคือ ${copy.en} ${copy.th} เพราะ${copy.why(persona.evidence)}`,
    render: (stage) => {
      const size = Math.min(stage.art.w, stage.art.h) * 0.62;
      return (
        <div className={`${s.scene} ${s.split}`}>
          <svg
            className={s.emblem}
            viewBox="0 0 100 100"
            width={size}
            height={size}
            style={{ left: stage.art.x + (stage.art.w - size) / 2, top: stage.art.y + (stage.art.h - size) / 2 }}
            aria-hidden
          >
            <path data-a="emblem" d={TILE} fill={C.sun} />
          </svg>
          <div className={s.textBlock}>
            <MotionText as="p" text="ฉายาของคุณในปีนี้" className={s.lead} />
            <p className={s.big} data-a="title-en" style={{ color: C.sun }}>
              {copy.en}
            </p>
            <MotionText as="p" text={copy.th} className={s.wordmark} />
            <p className={s.statRow} data-a="why">
              <span>เพราะ{copy.why(persona.evidence)}</span>
            </p>
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const r = Math.min(ctx.stage.art.w, ctx.stage.art.h) * 0.42;
      ctx.field.morphTo(
        ringFormation(ctx.stage.art.x + ctx.stage.art.w / 2, ctx.stage.art.y + ctx.stage.art.h / 2, r, PERSONAL_PARTICLES, C.cream, C.leaf, ctx.stage.unit * 0.6),
        { duration: 1.4, spread: 1, from: "center", ease: "expo.inOut" },
      );
    },
    animate: (ctx: SceneCtx) => {
      const emblem = $(ctx.root, "emblem")[0];
      if (emblem) {
        ctx.tl.fromTo(emblem, { scale: 0.2, rotate: -90, transformOrigin: "50% 50%" }, { scale: 0.5, rotate: 0, duration: 0.6, ease: "back.out(2)" }, 0.2);
        ctx.tl.to(emblem, { morphSVG: EMBLEMS[persona.id], scale: 1, duration: 1.1, ease: "expo.inOut" }, 0.9);
        ctx.tl.to(emblem, { rotate: 8, duration: 1.6, ease: "sine.inOut", yoyo: true, repeat: 1 }, 2.1);
      }
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.lead} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 }, 0.2);
      ctx.tl.fromTo($(ctx.root, "title-en"), { autoAlpha: 0, letterSpacing: "0.3em" }, { autoAlpha: 1, letterSpacing: "0em", duration: 1, ease: "expo.out" }, 1.3);
      ctx.tl.fromTo(ctx.root.querySelectorAll(`.${s.wordmark} .mt-item`), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: "expo.out", stagger: 0.06 }, 1.6);
      popIn(ctx, "why", 2.2);
    },
  });

  scenes.push(closing("summary"));
  return scenes;
}

export { gsap };
