import { gsap } from "gsap";
import type { SceneCtx } from "./types";

export const C = {
  forest: "#16260F",
  green: "#4A842F",
  green2: "#3B7025",
  leaf: "#8CC63F",
  sun: "#F3B93C",
  cream: "#FBF8EE",
  violet: "#4A3AA7",
  ink: "#2C3A2A",
  mist: "#D8ECC1",
} as const;

export const MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export const MONTHS_LONG = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
export const WEEKDAYS_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
export const WEEKDAYS_LONG = ["วันอาทิตย์", "วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์"];

export const fmt = (n: number) => Math.round(n).toLocaleString("th-TH");
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** "ตุลาคม และ พฤศจิกายน" — every tied value, joined the Thai way. */
export function joinTies(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(" ")} และ ${items[items.length - 1]}`;
}

export function thaiDate(isoOrKey: string, withYear = true): string {
  const d = isoOrKey.length === 10 ? new Date(`${isoOrKey}T12:00:00+07:00`) : new Date(isoOrKey);
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(d);
}

export const $ = (root: HTMLElement, key: string) => root.querySelectorAll<HTMLElement>(`[data-a="${key}"]`);

/** Masked rise of every MotionText item inside the matched elements. */
export function riseText(ctx: SceneCtx, key: string, at: number | string, opts: { stagger?: number; rotate?: number; duration?: number } = {}) {
  const items = ctx.root.querySelectorAll<HTMLElement>(`[data-a="${key}"] .mt-item`);
  if (!items.length) return;
  ctx.tl.fromTo(
    items,
    { yPercent: 115, rotate: opts.rotate ?? 7 },
    { yPercent: 0, rotate: 0, duration: opts.duration ?? 0.8, ease: "expo.out", stagger: opts.stagger ?? 0.06 },
    at,
  );
}

/** Animated counter: tweens the element's text from 0 to data-count. */
export function countUp(ctx: SceneCtx, key: string, at: number | string, duration = 1.6) {
  $(ctx.root, key).forEach((el) => {
    const target = Number(el.dataset.count ?? "0");
    const decimals = Number(el.dataset.decimals ?? "0");
    const obj = { v: 0 };
    const write = () => {
      el.textContent =
        decimals > 0
          ? obj.v.toLocaleString("th-TH", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
          : Math.round(obj.v).toLocaleString("th-TH");
    };
    write();
    ctx.tl.to(obj, { v: target, duration, ease: "power3.out", onUpdate: write }, at);
    if (typeof at === "number") {
      // Anticipation → overshoot → settle on the element, never on the value.
      ctx.tl.to(el, { scale: 0.94, duration: 0.12, ease: "power2.in", transformOrigin: "0% 70%" }, at + duration - 0.12);
      ctx.tl.to(el, { scale: 1, duration: 0.6, ease: "elastic.out(1.1, 0.38)" }, at + duration);
    }
  });
}

/**
 * Headline words drop in with overshoot and an alternating tilt — Thai is
 * split by word (MotionText), so marks never separate from their letters.
 */
export function kineticWords(ctx: SceneCtx, selector: string, at: number, opts: { stagger?: number; strength?: number } = {}) {
  const items = ctx.root.querySelectorAll<HTMLElement>(`${selector} .mt-item`);
  if (!items.length) return;
  const k = opts.strength ?? 1;
  ctx.tl.fromTo(
    items,
    { yPercent: 125, rotate: (i: number) => (i % 2 ? 9 : -9) * k, scale: 0.82 },
    { yPercent: 0, rotate: 0, scale: 1, duration: 0.95, ease: `back.out(${1.6 + k})`, stagger: opts.stagger ?? 0.075 },
    at,
  );
}

/** Supporting line: quick masked cascade, smaller motion than headlines. */
export function leadWords(ctx: SceneCtx, selector: string, at: number) {
  const items = ctx.root.querySelectorAll<HTMLElement>(`${selector} .mt-item`);
  if (!items.length) return;
  ctx.tl.fromTo(items, { yPercent: 115, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 0.7, ease: "expo.out", stagger: 0.045 }, at);
}

export function popIn(ctx: SceneCtx, key: string, at: number | string, stagger = 0.05) {
  const els = $(ctx.root, key);
  if (!els.length) return;
  ctx.tl.fromTo(els, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "power3.out", stagger }, at);
}

export function readFontFamily(el: HTMLElement): string {
  const v = getComputedStyle(el).getPropertyValue("--font-chakra").trim();
  return v || "sans-serif";
}

export { gsap };
