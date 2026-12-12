// Share cards drawn on a canvas in the browser. Only the numbers passed in
// are drawn — no names, LINE ids, meeting titles, booking ids or anything
// about other people. Nothing is uploaded; the PNG is created locally and
// only leaves the device if the person chooses to share it.

export type ShareFormat = "story" | "square" | "summary";

export const SHARE_SIZES: Record<ShareFormat, { w: number; h: number; label: string }> = {
  story: { w: 1080, h: 1920, label: "สตอรี่ 9:16" },
  square: { w: 1080, h: 1080, label: "โพสต์ 1:1" },
  summary: { w: 1200, h: 630, label: "การ์ดสรุป" },
};

export type ShareData = {
  subtitle: string;
  stats: { value: string; label: string }[];
  badge?: { title: string; caption: string };
  /** Bars for the little chart (e.g. bookings per month); any scale. */
  bars?: number[];
  footnote: string;
};

const COL = {
  forest: "#16260F",
  leaf: "#8CC63F",
  sun: "#F3B93C",
  cream: "#FBF8EE",
  green: "#4A842F",
};

function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number, font: (px: number) => string, px: number) {
  let size = px;
  ctx.font = font(size);
  while (ctx.measureText(text).width > maxW && size > 12) {
    size -= 2;
    ctx.font = font(size);
  }
  return size;
}

export function drawShareCard(
  canvas: HTMLCanvasElement,
  format: ShareFormat,
  data: ShareData,
  fonts: { display: string; body: string },
) {
  const { w, h } = SHARE_SIZES[format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const display = (px: number) => `700 ${px}px ${fonts.display}`;
  const body = (px: number, weight = 500) => `${weight} ${px}px ${fonts.body}`;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = COL.forest;
  ctx.fillRect(0, 0, w, h);

  // Booking-tile texture in one corner: the same particles as the film.
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = COL.leaf;
  const tile = format === "summary" ? 14 : 18;
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 12; x++) {
      if ((x * 7 + y * 3) % 5 === 0) continue;
      ctx.fillRect(w - (x + 1) * tile * 1.5 - 40, 40 + y * tile * 1.5, tile, tile);
    }
  }
  ctx.globalAlpha = 1;

  const pad = format === "summary" ? 56 : 84;
  const contentW = format === "summary" ? w * 0.46 : w - pad * 2;

  // Title block
  let y = pad;
  const yearPx = format === "story" ? 300 : format === "square" ? 200 : 150;
  ctx.fillStyle = COL.leaf;
  ctx.font = display(yearPx);
  y += yearPx * 0.82;
  ctx.fillText("2026", pad - yearPx * 0.03, y);
  ctx.fillStyle = COL.cream;
  const wmPx = fit(ctx, "MEETING WRAPPED", contentW, display, format === "summary" ? 44 : 64);
  y += wmPx * 1.25;
  ctx.font = display(wmPx);
  ctx.fillText("MEETING WRAPPED", pad, y);
  ctx.fillStyle = "rgba(251,248,238,.78)";
  ctx.font = body(format === "summary" ? 26 : 38);
  y += format === "summary" ? 44 : 64;
  ctx.fillText(data.subtitle, pad, y);

  // Stats
  const statArea =
    format === "summary"
      ? { x: w * 0.52, y: pad + 10, w: w * 0.48 - pad, cols: 1 }
      : { x: pad, y: y + (format === "story" ? 110 : 70), w: w - pad * 2, cols: format === "square" ? 2 : 1 };
  const stats = data.stats.slice(0, format === "summary" ? 3 : 4);
  const rowH = format === "story" ? 210 : format === "square" ? 170 : 150;
  stats.forEach((st, i) => {
    const col = i % statArea.cols;
    const row = Math.floor(i / statArea.cols);
    const sx = statArea.x + (statArea.w / statArea.cols) * col;
    const sy = statArea.y + row * rowH;
    const maxW = statArea.w / statArea.cols - 20;
    ctx.fillStyle = i === 0 ? COL.sun : COL.leaf;
    const vPx = fit(ctx, st.value, maxW, display, format === "story" ? 132 : format === "square" ? 96 : 84);
    ctx.font = display(vPx);
    ctx.fillText(st.value, sx, sy + vPx * 0.85);
    ctx.fillStyle = "rgba(251,248,238,.82)";
    const lPx = fit(ctx, st.label, maxW, (px) => body(px), format === "summary" ? 24 : 34);
    ctx.font = body(lPx);
    ctx.fillText(st.label, sx, sy + vPx * 0.85 + lPx * 1.45);
  });

  // Personality badge
  let after = statArea.y + Math.ceil(stats.length / statArea.cols) * rowH;
  if (data.badge && format !== "summary") {
    const bh = format === "story" ? 190 : 150;
    const by = after + 10;
    ctx.fillStyle = COL.sun;
    ctx.beginPath();
    ctx.roundRect(pad, by, w - pad * 2, bh, 28);
    ctx.fill();
    ctx.fillStyle = COL.forest;
    const tPx = fit(ctx, data.badge.title, w - pad * 2 - 80, display, format === "story" ? 76 : 60);
    ctx.font = display(tPx);
    ctx.fillText(data.badge.title, pad + 40, by + bh * 0.5);
    ctx.font = body(format === "story" ? 36 : 30, 600);
    ctx.fillText(data.badge.caption, pad + 40, by + bh * 0.5 + (format === "story" ? 56 : 46));
    after = by + bh + 30;
  } else if (data.badge && format === "summary") {
    ctx.fillStyle = COL.sun;
    ctx.font = display(40);
    ctx.fillText(data.badge.title, pad, h - pad - 70);
  }

  // Mini bars
  if (data.bars?.length && format === "story") {
    const max = Math.max(1, ...data.bars);
    const bw = (w - pad * 2) / data.bars.length;
    const base = h - 300;
    const bhMax = Math.max(80, base - after - 40);
    data.bars.forEach((v, i) => {
      const bh = (v / max) * Math.min(260, bhMax);
      ctx.fillStyle = v === max ? COL.sun : COL.green;
      ctx.beginPath();
      ctx.roundRect(pad + i * bw + bw * 0.18, base - bh, bw * 0.64, Math.max(4, bh), 8);
      ctx.fill();
    });
  }

  // Footer
  ctx.fillStyle = "rgba(251,248,238,.9)";
  ctx.font = body(format === "summary" ? 24 : 34, 600);
  ctx.fillText("Powered by Ritthiart", pad, h - pad - (format === "summary" ? 34 : 52));
  ctx.fillStyle = COL.leaf;
  ctx.font = display(format === "summary" ? 26 : 36);
  ctx.fillText("ritthiart.com/booking", pad, h - pad);
  ctx.fillStyle = "rgba(251,248,238,.6)";
  ctx.font = body(format === "summary" ? 18 : 26);
  ctx.textAlign = "right";
  ctx.fillText(data.footnote, w - pad, h - pad);
  ctx.textAlign = "left";
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"),
  );
}
