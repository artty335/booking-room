import type { Ghost, Target } from "./particles";

// Formation = where every particle should be for a scene. All generators are
// data-driven: they take the real distributions (per day / month / weekday /
// hour / user bucket) and lay particles out in proportion.

export type Box = { x: number; y: number; w: number; h: number };

export type Stage = {
  w: number;
  h: number;
  portrait: boolean;
  /** Where the graphic lives; text gets the rest. */
  art: Box;
  /** Base particle size for this screen. */
  unit: number;
};

export function makeStage(w: number, h: number): Stage {
  const portrait = h > w * 1.05;
  const art: Box = portrait
    ? { x: w * 0.06, y: h * 0.095, w: w * 0.88, h: h * 0.47 }
    : { x: w * 0.5, y: h * 0.16, w: w * 0.44, h: h * 0.68 };
  const unit = Math.max(5.5, Math.min(15, Math.min(w, h) / 60));
  return { w, h, portrait, art, unit };
}

/** Split `total` particles over `weights` with the largest-remainder rule. */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (w / sum) * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    if (weights[i] > 0) {
      out[i]++;
      left--;
    }
  }
  return out;
}

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// ---------------------------------------------------------------------------

/**
 * Year calendar: one column per week, one row per weekday (Sun..Sat). Each
 * booking particle sits in the cell of its day; busy days split the cell.
 * Returns ghost cells for the empty days so the grid reads as a calendar.
 */
export function calendarFormation(
  stage: Stage,
  daily: number[],
  dayRange: { from: number; to: number },
  jan1Weekday: number,
  n: number,
  color: string,
  box: Box = stage.art,
): { targets: Target[]; ghosts: Ghost[] } {
  const firstWeek = Math.floor((dayRange.from + jan1Weekday) / 7);
  const lastWeek = Math.floor((dayRange.to + jan1Weekday) / 7);
  const weeks = Math.max(8, lastWeek - firstWeek + 1);
  // Portrait screens lay weeks out as rows so the grid stays legible.
  const cols = stage.portrait ? 7 : weeks;
  const rows = stage.portrait ? weeks : 7;
  const cell = Math.min(box.w / cols, box.h / rows);
  const ox = box.x + (box.w - cell * cols) / 2;
  const oy = box.y + (box.h - cell * rows) / 2;
  const gap = Math.max(1.5, cell * 0.16);

  const cellPos = (day: number) => {
    const slot = day + jan1Weekday;
    const week = Math.floor(slot / 7) - firstWeek;
    const wd = slot % 7;
    const c = stage.portrait ? wd : week;
    const r = stage.portrait ? week : wd;
    return { x: ox + c * cell, y: oy + r * cell };
  };

  const ghosts: Ghost[] = [];
  for (let d = dayRange.from; d <= dayRange.to; d++) {
    const { x, y } = cellPos(d);
    ghosts.push({ x: x + gap / 2, y: y + gap / 2, w: cell - gap, h: cell - gap });
  }

  // Scale daily counts down to the particle budget.
  const totalBookings = daily.reduce((a, b) => a + b, 0) || 1;
  const perDay = allocate(Math.min(n, totalBookings), daily);
  const targets: Target[] = [];
  perDay.forEach((count, day) => {
    if (!count) return;
    const { x, y } = cellPos(day);
    const k = Math.ceil(Math.sqrt(count));
    const sub = (cell - gap) / k;
    for (let j = 0; j < count; j++) {
      targets.push({
        x: x + gap / 2 + sub * ((j % k) + 0.5),
        y: y + gap / 2 + sub * (Math.floor(j / k) + 0.5),
        size: Math.max(2, sub * 0.86),
        color,
        round: 0.18,
      });
    }
  });
  return { targets, ghosts };
}

/** Sample the filled pixels of `text` and spread n particles across them. */
export function textFormation(
  text: string,
  fontFamily: string,
  box: Box,
  n: number,
  color: string,
  size: number,
): Target[] {
  const scale = Math.min(1, 520 / box.w);
  const w = Math.max(40, Math.round(box.w * scale));
  const h = Math.max(30, Math.round(box.h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  let fontPx = h * 0.95;
  ctx.font = `700 ${fontPx}px ${fontFamily}`;
  const measured = ctx.measureText(text).width;
  if (measured > w * 0.98) fontPx *= (w * 0.98) / measured;
  ctx.font = `700 ${fontPx}px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#000";
  ctx.fillText(text, w / 2, h / 2 + fontPx * 0.04);
  const data = ctx.getImageData(0, 0, w, h).data;

  // Pick a sampling step that yields a bit more candidates than particles.
  let filled = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) filled++;
  const step = Math.max(1, Math.floor(Math.sqrt(filled / Math.max(1, n * 1.15))));
  const pts: { x: number; y: number }[] = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (data[(y * w + x) * 4 + 3] > 128) pts.push({ x, y });
    }
  }
  if (!pts.length) return [];
  const targets: Target[] = [];
  const dot = Math.max(2, Math.min(size, (step / scale) * 0.92));
  for (let i = 0; i < n; i++) {
    const p = pts[Math.floor((i / n) * pts.length)];
    targets.push({ x: box.x + p.x / scale, y: box.y + p.y / scale, size: dot, color, round: 0.25 });
  }
  return targets;
}

/** A clock face: particles on a ring, twelve heavier ticks. */
export function ringFormation(cx: number, cy: number, r: number, n: number, color: string, accent: string, size: number): Target[] {
  const targets: Target[] = [];
  const tickEvery = Math.max(1, Math.round(n / 12));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const isTick = i % tickEvery === 0;
    const rr = r * (isTick ? 0.9 : 1) + (i % 3) * size * 0.5;
    targets.push({
      x: cx + Math.cos(a) * rr,
      y: cy + Math.sin(a) * rr,
      size: isTick ? size * 1.5 : size * 0.8,
      color: isTick ? accent : color,
      round: 0.5,
      rot: a,
    });
  }
  return targets;
}

export type Column = { x: number; w: number; count: number; top: number; label: string; highlight: boolean };

/**
 * Stacked bars: particles stack bottom-up in each column, in proportion to
 * the real values. Also returns column geometry for the DOM labels.
 */
export function barsFormation(
  box: Box,
  values: number[],
  labels: string[],
  highlight: Set<number>,
  n: number,
  colors: { base: string; hi: string },
): { targets: Target[]; columns: Column[] } {
  const k = values.length;
  const per = allocate(n, values);
  const colW = box.w / k;
  const maxCount = Math.max(1, ...per);
  // Square cells, sized so the tallest stack fits the box height.
  const perRow = Math.max(1, Math.floor((colW * 0.72) / Math.max(3, Math.sqrt((colW * 0.72 * box.h) / maxCount))));
  const cell = Math.min((colW * 0.72) / perRow, box.h / Math.ceil(maxCount / perRow));
  const targets: Target[] = [];
  const columns: Column[] = [];
  per.forEach((count, i) => {
    const left = box.x + colW * i + (colW - cell * perRow) / 2;
    const hi = highlight.has(i);
    for (let j = 0; j < count; j++) {
      targets.push({
        x: left + cell * ((j % perRow) + 0.5),
        y: box.y + box.h - cell * (Math.floor(j / perRow) + 0.5),
        size: cell * 0.82,
        color: hi ? colors.hi : colors.base,
        round: 0.2,
      });
    }
    columns.push({
      x: box.x + colW * i,
      w: colW,
      count: values[i],
      top: box.y + box.h - cell * Math.ceil(count / perRow),
      label: labels[i],
      highlight: hi,
    });
  });
  return { targets, columns };
}

/**
 * Start-time dial: a 270° gauge from 06:00 to 23:00; particles stack
 * outward at each hour in proportion to bookings starting then.
 */
export function dialFormation(
  cx: number,
  cy: number,
  r: number,
  hours: number[],
  range: { from: number; to: number },
  peak: Set<number>,
  n: number,
  colors: { base: string; hi: string },
  size: number,
  outer = r * 2,
): { targets: Target[]; angleOf: (hour: number) => number } {
  const span = range.to - range.from;
  const start = Math.PI * 0.75; // 7:30 on a clock face
  const sweep = Math.PI * 1.5;
  const angleOf = (hour: number) => start + ((hour - range.from) / span) * sweep;
  const vals = hours.map((v, h) => (h >= range.from && h <= range.to ? v : 0));
  const per = allocate(n, vals);
  // Each hour is a wedge three particles wide; the step shrinks so the
  // busiest hour still ends inside `outer`.
  const across = 3;
  const rows = Math.max(1, Math.ceil(Math.max(1, ...per) / across));
  const step = Math.min(size * 1.1, (outer - r) / rows);
  const targets: Target[] = [];
  per.forEach((count, hour) => {
    const a = angleOf(hour + 0.5);
    for (let j = 0; j < count; j++) {
      const row = Math.floor(j / across);
      const col = (j % across) - (across - 1) / 2;
      const rr = r + row * step;
      const da = (col * step) / rr;
      targets.push({
        x: cx + Math.cos(a + da) * rr,
        y: cy + Math.sin(a + da) * rr,
        size: step * 0.82,
        color: peak.has(hour) ? colors.hi : colors.base,
        round: 0.3,
        rot: a,
      });
    }
  });
  return { targets, angleOf };
}

/** Golden-angle disc of k points of radius ~r around (cx, cy). */
function phyllotaxis(k: number, cx: number, cy: number, spacing: number) {
  const pts: { x: number; y: number }[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < k; i++) {
    const rr = spacing * Math.sqrt(i + 0.5);
    pts.push({ x: cx + Math.cos(i * golden) * rr, y: cy + Math.sin(i * golden) * rr });
  }
  return pts;
}

/**
 * Community: one cluster per person (anonymous). Cluster size comes from the
 * bookings-per-user bucket, so heavy and occasional users both show up.
 */
export function clusterFormation(
  box: Box,
  buckets: number[],
  bucketWeights: number[],
  n: number,
  palette: string[],
  size: number,
): Target[] {
  const users: number[] = [];
  buckets.forEach((count, b) => {
    for (let i = 0; i < count; i++) users.push(bucketWeights[b]);
  });
  if (!users.length) return [];
  users.sort((a, b) => b - a);
  const per = allocate(Math.max(n, users.length), users).map((c) => Math.max(1, c));
  const radii = per.map((c) => Math.sqrt(c) * size * 0.62 + size);
  // Place cluster centres on a spiral, biggest first, scaled to the box.
  const golden = Math.PI * (3 - Math.sqrt(5));
  const centres = radii.map((_, i) => {
    const rr = Math.sqrt(i + 0.6);
    return { x: Math.cos(i * golden) * rr, y: Math.sin(i * golden) * rr };
  });
  // Spread the spiral so it fills the box (an ellipse in wide boxes).
  const maxR = Math.max(...radii);
  const reach = Math.sqrt(users.length + 0.6);
  const sx = Math.max(4, (box.w / 2 - maxR) / reach);
  const sy = Math.max(4, (box.h / 2 - maxR) / reach);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const targets: Target[] = [];
  per.forEach((count, u) => {
    const c = { x: cx + centres[u].x * sx, y: cy + centres[u].y * sy };
    const color = palette[u % palette.length];
    for (const p of phyllotaxis(count, c.x, c.y, size * 0.62)) {
      if (targets.length >= n) break;
      targets.push({ x: p.x, y: p.y, size: size * 0.78, color, round: 0.5 });
    }
  });
  return targets;
}

/** Particles strung along a polyline (the cumulative journey). */
export function pathFormation(points: { x: number; y: number }[], n: number, color: string, size: number): Target[] {
  if (points.length < 2) return [];
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    seg.push(d);
    total += d;
  }
  const rand = rng(7);
  const targets: Target[] = [];
  for (let i = 0; i < n; i++) {
    let dist = (i / Math.max(1, n - 1)) * total;
    let k = 0;
    while (k < seg.length - 1 && dist > seg[k]) dist -= seg[k++];
    const t = seg[k] ? dist / seg[k] : 0;
    const a = points[k];
    const b = points[k + 1];
    const jitter = (rand() - 0.5) * size * 2.2;
    const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    targets.push({
      x: a.x + (b.x - a.x) * t + Math.cos(ang) * jitter,
      y: a.y + (b.y - a.y) * t + Math.sin(ang) * jitter,
      size: size * (0.55 + rand() * 0.5),
      color,
      round: 0.5,
    });
  }
  return targets;
}

/** Loose field across the whole screen (closing scenes, ambient). */
export function scatterFormation(stage: Stage, n: number, colors: string[], size: number, seed = 3, alpha = 1): Target[] {
  const rand = rng(seed);
  return Array.from({ length: n }, (_, i) => ({
    x: rand() * stage.w,
    y: rand() * stage.h,
    size: size * (0.5 + rand()),
    color: colors[i % colors.length],
    alpha,
    round: rand() < 0.5 ? 0.5 : 0.18,
    rot: rand() * Math.PI,
  }));
}
