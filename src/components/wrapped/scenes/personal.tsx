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
import { $, C, countUp, fmt, gsap, hourLabel, joinTies, kineticWords, leadWords, MONTHS_LONG, popIn, thaiDate, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "./common";
import type { SceneCtx, SceneDef } from "./types";
import { DIAL, DialOverlay, dialAngle, dialGeometry } from "./dial";
import { EMBLEMS, TILE } from "./emblems";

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
    why: (e) => `การจองของคุณยาวเฉลี่ย ${fmt(e.value)} นาที เผื่อเวลาไว้คิดเรื่องใหญ่`,
  },
  timekeeper: {
    en: "The Timekeeper",
    th: "ผู้รักษาเวลา",
    why: (e) => `${fmt(e.value)} จาก ${fmt(e.of ?? 0)} ครั้งของคุณจองไว้ไม่เกินหนึ่งชั่วโมง`,
  },
  collaborator: {
    en: "The Collaborator",
    th: "นักประสานงาน",
    why: (e) => `คุณจองห้องประชุมไป ${fmt(e.value)} ครั้งในปีนี้`,
  },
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
          <p className={s.lead} data-a="p">มาดูการจองห้องประชุมของคุณในปีนี้</p>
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
      kineticWords(ctx, `.${s.big}`, 0.3);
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
      kineticWords(ctx, `.${s.big}`, 0.2);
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
          kineticWords(ctx, `.${s.big}`, 0.2);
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
            <p className={s.note} data-a="row">และมีอีก {fmt(stats.upcomingConfirmed)} การจองที่ยังไม่ถึงวันนัด</p>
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
      leadWords(ctx, `.${s.lead}`, 0.1);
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
      leadWords(ctx, `.${s.lead}`, 0.2);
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
        kineticWords(ctx, `.${s.big}`, 0.2);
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
      ctx.field.morphTo(withAmbient(ctx.stage, targets, C.green, 0.12), { duration: 1.3, spread: 0.9, from: "random"});
    },
    animate: (ctx) => {
      leadWords(ctx, `.${s.lead}`, 0.2);
      const axis = Array.from($(ctx.root, "axis"));
      ctx.tl.fromTo(axis, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, stagger: 0.04 }, 0.5);
      ctx.tl.to(axis, { keyframes: [{ y: -8, duration: 0.14 }, { y: 0, duration: 0.2 }], stagger: 0.1 }, 0.9);
      kineticWords(ctx, `.${s.big}`, 1.4);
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
    announce: peak ? `เวลาเริ่มที่คุณจองบ่อยที่สุดคือ ${joinTies(peak.keys.map(hourLabel))} น.` : "",
    render: (stage) => {
      return (
        <div className={`${s.scene} ${s.split}`}>
          <DialOverlay stage={stage} />
          <div className={s.textBlock}>
            <MotionText as="p" text="เวลาเริ่มที่คุณจองบ่อยที่สุด" className={s.lead} />
            <p className={s.mega} style={{ color: C.sun }} data-a="peak">
              {peak ? joinTies(peak.keys.map(hourLabel)) : "—"}
            </p>
            {peak && (
              <p className={s.statRow} data-a="row">
                <span>
                  <b>{fmt(peak.value)}</b> การจองที่เริ่มในชั่วโมงนี้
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
      leadWords(ctx, `.${s.lead}`, 0.2);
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
    announce: `คุณจองล่วงหน้าโดยทั่วไป ${leadLabel(stats.medianLeadHours)} จองไว้ยาวเฉลี่ย ${fmt(stats.averageDurationMinutes ?? 0)} นาที`,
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
                <dt>จองไว้ยาวเฉลี่ยครั้งละ</dt>
                <dd>{fmt(stats.averageDurationMinutes ?? 0)} นาที</dd>
              </div>
              {busiest && (
                <div data-a="row">
                  <dt>เดือนที่คุณจองมากที่สุด</dt>
                  <dd>{joinTies(busiest.keys.map((m) => MONTHS_LONG[m]))}</dd>
                </div>
              )}
            </dl>
            <p className={s.note} data-a="row">ค่ากลางของเวลาตั้งแต่กดจองจนถึงเวลาเริ่มที่จองไว้ · นับจากการจอง ไม่ใช่การเข้าประชุมจริง</p>
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const { targets } = barsFormation(ctx.stage.art, [dp.morning, dp.afternoon, dp.evening], [], new Set(), mine, { base: C.leaf, hi: C.sun });
      ctx.field.morphTo(withAmbient(ctx.stage, targets, C.leaf, 0.1), { duration: 1.3, spread: 0.8, from: "center" });
    },
    animate: (ctx) => {
      leadWords(ctx, `.${s.lead}`, 0.2);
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
    duration: 8,
    wipe: "iris",
    announce: `ฉายาของคุณคือ ${copy.en} ${copy.th} เพราะ${copy.why(persona.evidence)}`,
    render: (stage) => {
      const size = Math.min(stage.art.w, stage.art.h) * 0.66;
      return (
        <div className={`${s.scene} ${s.split}`}>
          <div className={s.flash} data-a="flash" aria-hidden />
          <svg
            className={s.emblem}
            viewBox="-30 -30 160 160"
            width={size * 1.6}
            height={size * 1.6}
            style={{ left: stage.art.x + (stage.art.w - size * 1.6) / 2, top: stage.art.y + (stage.art.h - size * 1.6) / 2 }}
            aria-hidden
          >
            <circle data-a="shock" cx="50" cy="50" r="40" fill="none" stroke={C.cream} strokeWidth="1.5" />
            <g data-a="rays" stroke={C.sun} strokeWidth="3.2" strokeLinecap="round">
              {Array.from({ length: 12 }, (_, i) => {
                const a = (i / 12) * Math.PI * 2;
                return (
                  <line key={i} x1={50 + Math.cos(a) * 56} y1={50 + Math.sin(a) * 56} x2={50 + Math.cos(a) * 70} y2={50 + Math.sin(a) * 70} />
                );
              })}
            </g>
            <path data-a="emblem" d={TILE} fill={C.sun} />
          </svg>
          <div className={s.textBlock}>
            <MotionText as="p" text="ฉายาของคุณในปีนี้" className={s.lead} />
            <MotionText as="p" mode="chars" text={copy.en} className={s.big} itemClass="mt-item mt-title" style={{ color: C.sun }} />
            <MotionText as="p" text={copy.th} className={s.wordmark} />
            <p className={s.statRow} data-a="why">
              <span>เพราะ{copy.why(persona.evidence)}</span>
            </p>
          </div>
        </div>
      );
    },
    particles: (ctx) => {
      const cx = ctx.stage.art.x + ctx.stage.art.w / 2;
      const cy = ctx.stage.art.y + ctx.stage.art.h / 2;
      const r = Math.min(ctx.stage.art.w, ctx.stage.art.h) * 0.46;
      // Anticipation: everything is pulled into a tight knot…
      ctx.field.morphTo(ringFormation(cx, cy, r * 0.12, PERSONAL_PARTICLES, C.cream, C.sun, ctx.stage.unit * 0.5), {
        duration: 0.75,
        spread: 0.25,
        ease: "power3.in",
      });
      // …then released as a ring around the reveal.
      ctx.tl.call(
        () => {
          const ring = ringFormation(cx, cy, r, PERSONAL_PARTICLES, C.cream, C.leaf, ctx.stage.unit * 0.62);
          if (ctx.reduced) {
            ctx.field.setTo(ring);
            return;
          }
          ctx.field.morphTo(ring, { duration: 1.1, spread: 0.2, ease: "back.out(2.4)", from: { x: cx, y: cy } });
        },
        [],
        0.8,
      );
    },
    animate: (ctx: SceneCtx) => {
      const emblem = $(ctx.root, "emblem")[0];
      const rays = $(ctx.root, "rays")[0];
      const shock = $(ctx.root, "shock")[0];
      const flash = $(ctx.root, "flash")[0];
      // Build-up
      if (emblem) {
        ctx.tl.fromTo(emblem, { scale: 0, rotate: -120, transformOrigin: "50% 50%" }, { scale: 0.42, rotate: -20, duration: 0.7, ease: "power3.in" }, 0.05);
        ctx.tl.to(emblem, { scale: 0.36, duration: 0.12, ease: "power2.in" }, 0.75);
      }
      // Release: flash + shockwave + the tile becomes the emblem
      if (flash) ctx.tl.fromTo(flash, { autoAlpha: 0.55 }, { autoAlpha: 0, duration: 0.6, ease: "power2.out" }, 0.85);
      if (shock) ctx.tl.fromTo(shock, { attr: { r: 20 }, autoAlpha: 0.9, strokeWidth: 6 }, { attr: { r: 78 }, autoAlpha: 0, strokeWidth: 0.5, duration: 0.9, ease: "expo.out" }, 0.85);
      if (emblem) {
        ctx.tl.to(emblem, { morphSVG: EMBLEMS[persona.id], scale: 1, rotate: 0, duration: 1.0, ease: "elastic.out(1, 0.55)" }, 0.87);
      }
      if (rays) {
        ctx.tl.fromTo(rays.querySelectorAll("line"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.5, ease: "power3.out", stagger: 0.03 }, 1.05);
        ctx.tl.fromTo(rays, { rotate: -30, transformOrigin: "50px 50px" }, { rotate: 0, duration: 1.2, ease: "expo.out" }, 1.05);
      }
      // Name
      leadWords(ctx, `.${s.lead}`, 0.2);
      ctx.tl.fromTo(
        ctx.root.querySelectorAll(".mt-title"),
        { yPercent: -160, rotate: (i: number) => (i % 2 ? 14 : -14), autoAlpha: 0 },
        { yPercent: 0, rotate: 0, autoAlpha: 1, duration: 0.85, ease: "bounce.out", stagger: 0.035 },
        1.35,
      );
      kineticWords(ctx, `.${s.wordmark}`, 2.0, { strength: 0.6 });
      popIn(ctx, "why", 2.5);
      // Signature move per personality, after the reveal
      if (emblem) {
        const at = 2.6;
        switch (persona.id) {
          case "early-bird":
            if (rays) ctx.tl.to(rays, { rotate: 60, duration: 5, ease: "none" }, at);
            ctx.tl.to(emblem, { y: -6, duration: 1.2, ease: "sine.inOut", yoyo: true, repeat: 3 }, at);
            break;
          case "afternoon-legend":
            ctx.tl.to(emblem, { y: 10, duration: 2.4, ease: "sine.inOut", yoyo: true, repeat: 1 }, at);
            if (rays) ctx.tl.to(rays, { autoAlpha: 0.35, duration: 1.2, yoyo: true, repeat: 1 }, at);
            break;
          case "meeting-master":
            ctx.tl.to(emblem, { rotate: 72, duration: 0.7, ease: "back.inOut(2)", repeat: 2, repeatDelay: 0.6 }, at);
            break;
          case "organized-planner":
            ctx.tl.to(emblem, { scaleY: -1, duration: 0.6, ease: "power2.inOut", yoyo: true, repeat: 3, repeatDelay: 0.5 }, at);
            break;
          case "strategist":
            ctx.tl.to(emblem, { scale: 1.1, duration: 0.45, ease: "power2.out", yoyo: true, repeat: 5 }, at);
            break;
          case "timekeeper":
            ctx.tl.to(emblem, { rotate: 180, duration: 0.8, ease: "back.inOut(1.8)", repeat: 2, repeatDelay: 0.7 }, at);
            break;
          default:
            ctx.tl.to(emblem, { rotate: 6, duration: 0.35, ease: "sine.inOut", yoyo: true, repeat: 7 }, at);
        }
      }
    },
  });

  scenes.push(closing("summary"));
  return scenes;
}

export { gsap };
