import { gsap } from "gsap";

// One particle = one booking (or a fixed number of bookings when the year is
// busy). The same particles travel through every scene, so the story has one
// continuous cast: calendar cells → digits → clock ring → bar chart → …

export type Target = {
  x: number;
  y: number;
  size: number;
  color: string;
  alpha?: number;
  /** Corner radius as a share of size (0 = square, 0.5 = dot). */
  round?: number;
  rot?: number;
};

export type Ghost = { x: number; y: number; w: number; h: number };

type Particle = {
  x: number;
  y: number;
  size: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
  round: number;
  rot: number;
  /** Idle drift offset, animated separately so it never fights a morph. */
  dx: number;
  dy: number;
};

const hexToRgb = (hex: string): [number, number, number] => {
  const v = hex.replace("#", "");
  const n = parseInt(v.length === 3 ? v.split("").map((c) => c + c).join("") : v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export type MorphOptions = {
  duration?: number;
  /** Total spread of start times across all particles, in seconds. */
  spread?: number;
  ease?: string;
  /** Order particles start in: by index, from a point, or random. */
  from?: "start" | "center" | "random" | { x: number; y: number };
  delay?: number;
};

export class ParticleField {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private ghosts: Ghost[] = [];
  private ghostColor = "#ffffff";
  private ghostAlpha = 0;
  private dpr = 1;
  width = 0;
  height = 0;
  private dirty = true;
  private morph: gsap.core.Timeline | null = null;
  private drift: gsap.core.Tween[] = [];
  private riseSpeed = 0;
  private riseFactors: number[] = [];
  private tick = () => {
    // The rise is driven by the ticker, so it obeys the global pause too.
    if (this.riseSpeed > 0 && !gsap.globalTimeline.paused()) {
      const step = (this.riseSpeed / 60) * gsap.ticker.deltaRatio(60);
      const h = this.height;
      this.particles.forEach((p, i) => {
        p.dy -= step * (this.riseFactors[i] ?? 1);
        if (p.y + p.dy < -30) p.dy += h + 60;
      });
      this.dirty = true;
    }
    this.draw();
  };

  constructor(canvas: HTMLCanvasElement, count: number) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    for (let i = 0; i < count; i++) {
      this.particles.push({ x: 0, y: 0, size: 0, r: 255, g: 255, b: 255, alpha: 0, round: 0.2, rot: 0, dx: 0, dy: 0 });
    }
    gsap.ticker.add(this.tick);
  }

  get count() {
    return this.particles.length;
  }

  resize(width: number, height: number) {
    // Cap the backing store at 2× so big retina screens don't burn fill-rate.
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.dirty = true;
  }

  setGhosts(ghosts: Ghost[], color: string, alpha: number, duration = 0.6) {
    this.ghosts = ghosts;
    this.ghostColor = color;
    gsap.to(this, { ghostAlpha: alpha, duration, ease: "power2.out", onUpdate: () => (this.dirty = true) });
  }

  /** Move every particle to its target. Missing targets fade out in place. */
  morphTo(targets: Target[], opts: MorphOptions = {}): gsap.core.Timeline {
    this.morph?.kill();
    const duration = opts.duration ?? 1.1;
    const spread = opts.spread ?? 0.5;
    // Default: a small pull-back before leaving and a small overshoot on
    // arrival — anticipation and follow-through on every formation change.
    const ease = opts.ease ?? "back.inOut(1.35)";
    const n = this.particles.length;
    const order = this.orderFor(targets, opts.from ?? "start");
    const tl = gsap.timeline({ delay: opts.delay ?? 0, onUpdate: () => (this.dirty = true) });

    this.particles.forEach((p, i) => {
      const t = targets[i];
      const at = n > 1 ? (order[i] / (n - 1)) * spread : 0;
      if (!t) {
        tl.to(p, { alpha: 0, size: p.size * 0.4, duration: duration * 0.6, ease: "power2.in" }, at);
        return;
      }
      const [r, g, b] = hexToRgb(t.color);
      if (p.alpha === 0 && p.size === 0) {
        // First appearance: grow in place instead of flying from (0,0).
        p.x = t.x;
        p.y = t.y;
        p.rot = t.rot ?? 0;
        p.r = r;
        p.g = g;
        p.b = b;
      }
      tl.to(
        p,
        {
          x: t.x,
          y: t.y,
          size: t.size,
          r,
          g,
          b,
          alpha: t.alpha ?? 1,
          round: t.round ?? 0.22,
          rot: t.rot ?? 0,
          duration,
          ease,
        },
        at,
      );
    });
    this.morph = tl;
    return tl;
  }

  /** Jump straight to the targets (reduced motion, resize). */
  setTo(targets: Target[]) {
    this.morph?.kill();
    this.particles.forEach((p, i) => {
      const t = targets[i];
      if (!t) {
        p.alpha = 0;
        return;
      }
      const [r, g, b] = hexToRgb(t.color);
      Object.assign(p, { x: t.x, y: t.y, size: t.size, r, g, b, alpha: t.alpha ?? 1, round: t.round ?? 0.22, rot: t.rot ?? 0 });
    });
    this.dirty = true;
  }

  /** Gentle idle motion: each particle wanders a few pixels. */
  startDrift(amount: number) {
    this.stopDrift();
    if (amount <= 0) return;
    this.drift = this.particles.map((p) =>
      gsap.to(p, {
        dx: gsap.utils.random(-amount, amount),
        dy: gsap.utils.random(-amount, amount),
        duration: gsap.utils.random(1.8, 3.2),
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        onUpdate: () => (this.dirty = true),
      }),
    );
  }

  /** Continuous rise (the closing scene); particles wrap from top to bottom. */
  startRise(speed: number) {
    this.stopDrift();
    this.riseSpeed = speed;
    this.riseFactors = this.particles.map(() => gsap.utils.random(0.55, 1.45));
  }

  stopDrift() {
    this.drift.forEach((t) => t.kill());
    this.drift = [];
    this.riseSpeed = 0;
    this.particles.forEach((p) => {
      p.dx = 0;
      p.dy = 0;
    });
    this.dirty = true;
  }

  destroy() {
    gsap.ticker.remove(this.tick);
    this.morph?.kill();
    this.stopDrift();
  }

  private orderFor(targets: Target[], from: MorphOptions["from"]): number[] {
    const n = this.particles.length;
    const idx = Array.from({ length: n }, (_, i) => i);
    if (from === "start") return idx;
    if (from === "random") {
      const shuffled = gsap.utils.shuffle([...idx]);
      const rank: number[] = [];
      shuffled.forEach((p, r) => (rank[p] = r));
      return rank;
    }
    const origin = from === "center" ? { x: this.width / 2, y: this.height / 2 } : from!;
    const dist = idx.map((i) => {
      const t = targets[i] ?? this.particles[i];
      return Math.hypot(t.x - origin.x, t.y - origin.y);
    });
    const sorted = [...idx].sort((a, b) => dist[a] - dist[b]);
    const rank: number[] = [];
    sorted.forEach((p, r) => (rank[p] = r));
    return rank;
  }

  private draw() {
    if (!this.dirty) return;
    this.dirty = false;
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    if (this.ghostAlpha > 0.001 && this.ghosts.length) {
      ctx.globalAlpha = this.ghostAlpha;
      ctx.fillStyle = this.ghostColor;
      for (const g of this.ghosts) ctx.fillRect(g.x, g.y, g.w, g.h);
    }

    for (const p of this.particles) {
      if (p.alpha <= 0.002 || p.size <= 0.2) continue;
      const s = p.size;
      ctx.globalAlpha = Math.min(1, p.alpha);
      ctx.fillStyle = `rgb(${p.r | 0},${p.g | 0},${p.b | 0})`;
      const x = p.x + p.dx;
      const y = p.y + p.dy;
      if (p.rot) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.rot);
        roundRect(ctx, -s / 2, -s / 2, s, s, s * p.round);
        ctx.restore();
      } else {
        roundRect(ctx, x - s / 2, y - s / 2, s, s, s * p.round);
      }
    }
    ctx.globalAlpha = 1;
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (r < 0.6) {
    ctx.fillRect(x, y, w, h);
    return;
  }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2));
  ctx.fill();
}
