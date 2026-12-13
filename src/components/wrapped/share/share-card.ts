// Share cards drawn on a canvas in the browser. Only the numbers passed in
// are drawn — no names, LINE ids, meeting titles, booking ids or anything
// about other people. Nothing is uploaded; the PNG is created locally and
// only leaves the device if the person chooses to share it.
//
// Same visual language as the film: "2026" set in booking-tile dots, the
// personality emblem, bars made of tiles.

import type { ShareData } from "@/lib/wrapped/share-data";
import { EMBLEMS } from "../scenes/emblems";
import type { PersonalityId } from "@/lib/wrapped/analytics";

export type { ShareData };
export type ShareFormat = "story" | "square" | "summary";

export const SHARE_SIZES: Record<ShareFormat, { w: number; h: number; label: string }> = {
  story: { w: 1080, h: 1920, label: "สตอรี่ 9:16" },
  square: { w: 1080, h: 1080, label: "โพสต์ 1:1" },
  summary: { w: 1200, h: 630, label: "การ์ดสรุป" },
};

const COL = {
  forest: "#16260F",
  deep: "#0F1C0A",
  leaf: "#8CC63F",
  sun: "#F3B93C",
  cream: "#FBF8EE",
  green: "#4A842F",
  violet: "#4A3AA7",
};

type Fonts = { display: string; body: string };

function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number, font: (px: number) => string, px: number) {
  let size = px;
  ctx.font = font(size);
  while (ctx.measureText(text).width > maxW && size > 12) {
    size -= 2;
    ctx.font = font(size);
  }
  return size;
}

/** "2026" (or any text) drawn as a grid of rounded tiles, like the film. */
function dotText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, h: number, fonts: Fonts, color: string) {
  const off = document.createElement("canvas");
  const scale = 0.25;
  off.width = Math.ceil(h * 3.2 * scale);
  off.height = Math.ceil(h * scale);
  const o = off.getContext("2d", { willReadFrequently: true })!;
  o.font = `700 ${off.height * 1.12}px ${fonts.display}`;
  o.textBaseline = "alphabetic";
  o.fillText(text, 0, off.height * 0.93);
  const width = Math.ceil(o.measureText(text).width);
  const data = o.getImageData(0, 0, off.width, off.height).data;
  const step = Math.max(2, Math.round(off.height / 15));
  const tile = (step / scale) * 0.78;
  ctx.fillStyle = color;
  for (let py = 0; py < off.height; py += step) {
    for (let px = 0; px < width; px += step) {
      if (data[(py * off.width + px) * 4 + 3] > 120) {
        ctx.beginPath();
        ctx.roundRect(x + px / scale, y + py / scale, tile, tile, tile * 0.28);
        ctx.fill();
      }
    }
  }
  return width / scale;
}

function emblem(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, color: string) {
  const d = EMBLEMS[id as PersonalityId];
  if (!d) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
  ctx.restore();
}

function tileBars(ctx: CanvasRenderingContext2D, bars: number[], x: number, y: number, w: number, h: number) {
  const max = Math.max(1, ...bars);
  const colW = w / bars.length;
  const tile = Math.min(colW * 0.5, 22);
  const rows = Math.floor(h / (tile * 1.25));
  bars.forEach((v, i) => {
    const n = Math.max(v > 0 ? 1 : 0, Math.round((v / max) * rows));
    for (let r = 0; r < n; r++) {
      ctx.fillStyle = v === max ? COL.sun : r % 2 ? COL.green : COL.leaf;
      ctx.beginPath();
      ctx.roundRect(x + i * colW + (colW - tile) / 2, y + h - (r + 1) * tile * 1.25, tile, tile, tile * 0.25);
      ctx.fill();
    }
  });
}

function stat(ctx: CanvasRenderingContext2D, s: { value: string; label: string }, x: number, y: number, maxW: number, valuePx: number, labelPx: number, fonts: Fonts, color: string) {
  const vPx = fit(ctx, s.value, maxW, (px) => `700 ${px}px ${fonts.display}`, valuePx);
  ctx.fillStyle = color;
  ctx.font = `700 ${vPx}px ${fonts.display}`;
  ctx.fillText(s.value, x, y + vPx * 0.82);
  const lPx = fit(ctx, s.label, maxW, (px) => `500 ${px}px ${fonts.body}`, labelPx);
  ctx.fillStyle = "rgba(251,248,238,.78)";
  ctx.font = `500 ${lPx}px ${fonts.body}`;
  ctx.fillText(s.label, x, y + vPx * 0.82 + lPx * 1.5);
  return vPx * 0.82 + lPx * 1.5;
}

function footer(ctx: CanvasRenderingContext2D, w: number, h: number, pad: number, data: ShareData, fonts: Fonts, small: boolean) {
  ctx.fillStyle = "rgba(251,248,238,.16)";
  ctx.fillRect(pad, h - pad - (small ? 64 : 96), w - pad * 2, 2);
  ctx.fillStyle = COL.cream;
  ctx.font = `600 ${small ? 22 : 32}px ${fonts.body}`;
  ctx.fillText("Powered by Ritthiart", pad, h - pad - (small ? 26 : 40));
  ctx.fillStyle = COL.leaf;
  ctx.font = `700 ${small ? 24 : 34}px ${fonts.display}`;
  ctx.fillText("ritthiart.com/booking", pad, h - pad + (small ? 2 : 4));
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(251,248,238,.6)";
  ctx.font = `500 ${small ? 18 : 26}px ${fonts.body}`;
  ctx.fillText(data.footnote, w - pad, h - pad + (small ? 2 : 4));
  ctx.textAlign = "left";
}

export function drawShareCard(canvas: HTMLCanvasElement, format: ShareFormat, data: ShareData, fonts: Fonts) {
  const { w, h } = SHARE_SIZES[format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COL.forest);
  g.addColorStop(1, COL.deep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const label = (x: number, y: number, px: number) => {
    ctx.fillStyle = COL.leaf;
    ctx.font = `600 ${px}px ${fonts.display}`;
    ctx.fillText("2026 MEETING WRAPPED", x, y);
  };

  if (format === "summary") {
    const pad = 56;
    label(pad, pad + 20, 22);
    dotText(ctx, "2026", pad, pad + 48, 170, fonts, COL.leaf);
    ctx.fillStyle = COL.cream;
    ctx.font = `600 30px ${fonts.body}`;
    ctx.fillText(data.subtitle, pad, pad + 270);
    if (data.badge) {
      emblem(ctx, data.badge.id, pad, pad + 300, 64, COL.sun);
      ctx.fillStyle = COL.sun;
      const t = fit(ctx, data.badge.title, 420, (px) => `700 ${px}px ${fonts.display}`, 40);
      ctx.font = `700 ${t}px ${fonts.display}`;
      ctx.fillText(data.badge.title, pad + 84, pad + 346);
    }
    let y = pad + 6;
    for (const st of data.stats.slice(0, 3)) {
      y += stat(ctx, st, w * 0.55, y, w * 0.45 - pad, 64, 22, fonts, st === data.stats[0] ? COL.sun : COL.cream) + 34;
    }
    footer(ctx, w, h, pad, data, fonts, true);
    return;
  }

  const story = format === "story";
  const pad = story ? 84 : 72;
  label(pad, pad + 24, story ? 30 : 26);
  const dotH = story ? 300 : 210;
  dotText(ctx, "2026", pad, pad + 56, dotH, fonts, COL.leaf);
  let y = pad + 56 + dotH + (story ? 40 : 26);
  ctx.fillStyle = COL.cream;
  ctx.font = `600 ${story ? 44 : 34}px ${fonts.body}`;
  ctx.fillText(data.subtitle, pad, y);
  y += story ? 70 : 44;

  // Stats: 2 × 2 grid
  const stats = data.stats.slice(0, 4);
  const colW = (w - pad * 2) / 2;
  const rowH = story ? 230 : 160;
  stats.forEach((st, i) => {
    const x = pad + (i % 2) * colW;
    const sy = y + Math.floor(i / 2) * rowH;
    stat(ctx, st, x, sy, colW - 28, story ? 104 : 74, story ? 30 : 24, fonts, i === 0 ? COL.sun : COL.cream);
  });
  y += Math.ceil(stats.length / 2) * rowH;

  if (data.badge) {
    const bh = story ? 230 : 150;
    ctx.fillStyle = COL.violet;
    ctx.beginPath();
    ctx.roundRect(pad, y, w - pad * 2, bh, 30);
    ctx.fill();
    const es = bh * 0.68;
    emblem(ctx, data.badge.id, pad + 32, y + (bh - es) / 2, es, COL.sun);
    const tx = pad + 32 + es + 34;
    const t = fit(ctx, data.badge.title, w - pad - tx - 30, (px) => `700 ${px}px ${fonts.display}`, story ? 74 : 54);
    ctx.fillStyle = COL.sun;
    ctx.font = `700 ${t}px ${fonts.display}`;
    ctx.fillText(data.badge.title, tx, y + bh * 0.48);
    ctx.fillStyle = COL.cream;
    ctx.font = `600 ${story ? 38 : 30}px ${fonts.body}`;
    ctx.fillText(data.badge.caption, tx, y + bh * 0.48 + (story ? 60 : 44));
    y += bh + 40;
  }

  if (story && data.bars?.length) {
    tileBars(ctx, data.bars, pad, y + 10, w - pad * 2, Math.max(120, h - y - 240));
  }

  footer(ctx, w, h, pad, data, fonts, !story);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"),
  );
}
