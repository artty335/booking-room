"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ParticleField } from "./engine/particles";
import { makeStage, type Stage } from "./engine/formations";
import { readFontFamily } from "./scenes/common";
import type { SceneCtx, SceneDef, Wipe } from "./scenes/types";
import s from "./wrapped.module.css";

type Props = {
  scenes: SceneDef[];
  particleCount: number;
  exitHref: string;
  title: string;
  /** Shown as a pill in the header, e.g. simulated clock / test data. */
  notice?: string | null;
};

const HOLD_MS = 240;
const SWIPE_PX = 48;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with the media query
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/**
 * Full-screen story player shared by the organisation and personal Wrapped.
 * All motion (scene timelines, particle morphs, the auto-advance timer) runs
 * on GSAP's global timeline, so pausing it pauses everything at once.
 */
export function StoryPlayer({ scenes, particleCount, exitHref, title, notice }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const blindsRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const fillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const fieldRef = useRef<ParticleField | null>(null);
  const progressRef = useRef<gsap.core.Tween | null>(null);
  const busyRef = useRef(false);
  // Latest navigation function, read by the auto-advance timer.
  const goRef = useRef<(next: number) => void>(() => undefined);
  const wasPlayingRef = useRef(true);

  const reduced = useReducedMotion();
  const [index, setIndex] = useState(() => {
    if (typeof window === "undefined") return 0;
    const i = scenes.findIndex((sc) => `#${sc.id}` === window.location.hash);
    return i > 0 ? i : 0;
  });
  const [stage, setStage] = useState<Stage | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [displayFont, setDisplayFont] = useState("sans-serif");

  const scene = scenes[index];
  const last = scenes.length - 1;
  // The base layer only ever changes through a wipe; it starts on the
  // colour of whichever scene the story opens on (deep links included).
  const [initialBg] = useState(() => scenes[index].bg);

  // ---- setup: canvas, fonts, resize ----
  useEffect(() => {
    const root = rootRef.current!;
    const field = new ParticleField(canvasRef.current!, particleCount);
    fieldRef.current = field;
    const family = readFontFamily(root);
    setDisplayFont(family);
    Promise.all([document.fonts.load(`700 64px ${family}`), document.fonts.ready])
      .catch(() => undefined)
      .then(() => setFontsReady(true));

    let lastW = 0;
    let lastH = 0;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      // Mobile URL bars nudge the height while scrolling; only re-layout on a
      // real change so the current scene doesn't restart.
      if (Math.abs(width - lastW) < 2 && Math.abs(height - lastH) < lastH * 0.15) return;
      lastW = width;
      lastH = height;
      field.resize(width, height);
      setStage(makeStage(width, height));
    });
    ro.observe(root);
    root.focus({ preventScroll: true });
    return () => {
      ro.disconnect();
      field.destroy();
      progressRef.current?.kill();
      gsap.globalTimeline.paused(false);
    };
  }, [particleCount]);

  // ---- per-scene choreography ----
  useLayoutEffect(() => {
    const field = fieldRef.current;
    const root = sceneRef.current;
    if (!field || !root || !stage || !fontsReady) return;
    const tl = gsap.timeline();
    const ctx: SceneCtx = { stage, field, root, tl, reduced, displayFont };
    rootRef.current!.style.setProperty("--fg", scene.fg);

    field.stopDrift();
    if (reduced) {
      // Same end state, no movement: particles jump, text appears.
      const original = field.morphTo.bind(field);
      field.morphTo = (targets) => {
        field.setTo(targets);
        return gsap.timeline();
      };
      scene.particles(ctx);
      field.morphTo = original;
      scene.animate?.(ctx);
      tl.progress(1);
    } else {
      scene.particles(ctx);
      scene.animate?.(ctx);
      if (index !== last) field.startDrift(1.2);
      // Slow camera move across the whole scene: alternately pushing in and
      // easing out, always from wherever the previous scene left it, so the
      // world keeps moving without a jump between scenes.
      const cam = cameraRef.current;
      if (cam) {
        const dur = Number.isFinite(scene.duration) ? scene.duration : 5;
        tl.to(cam, { scale: index % 2 ? 1 : 1.045, y: index % 2 ? 0 : -6, duration: dur, ease: "sine.inOut" }, 0);
      }
      const ghost = root.querySelector('[data-a="ghost"]');
      if (ghost) {
        tl.fromTo(ghost, { yPercent: 35, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.4, ease: "expo.out" }, 0.05);
      }
    }

    fillRefs.current.forEach((el, i) => {
      if (el) el.style.width = i < index ? "100%" : "0%";
    });
    progressRef.current?.kill();
    progressRef.current = null;
    const fill = fillRefs.current[index];
    if (Number.isFinite(scene.duration) && !reduced) {
      const p = { v: 0 };
      progressRef.current = gsap.to(p, {
        v: 1,
        duration: scene.duration,
        ease: "none",
        onUpdate: () => {
          if (fill) fill.style.width = `${p.v * 100}%`;
        },
        onComplete: () => goRef.current(index + 1),
      });
    } else if (fill && index === last) {
      fill.style.width = "100%";
    }
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${scene.id}`);
    }
    return () => {
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scene is derived from index
  }, [index, stage, fontsReady, reduced, displayFont]);

  // ---- navigation ----
  const runWipe = useCallback(
    (kind: Wipe, color: string, origin: { x: number; y: number }, done: () => void) => {
      const reveal = revealRef.current!;
      const base = baseRef.current!;
      const settle = () => {
        base.style.background = color;
        gsap.set(reveal, { clipPath: "circle(0% at 50% 50%)" });
        blindsRef.current?.querySelectorAll("span").forEach((el) => gsap.set(el, { scaleY: 0 }));
      };
      if (reduced) {
        settle();
        done();
        return;
      }
      reveal.style.background = color;
      const ox = `${origin.x}px`;
      const oy = `${origin.y}px`;
      const tween = (() => {
        switch (kind) {
          case "blinds": {
            const strips = blindsRef.current!.querySelectorAll("span");
            strips.forEach((el) => ((el as HTMLElement).style.background = color));
            return gsap.to(strips, { scaleY: 1, duration: 0.55, ease: "power3.inOut", stagger: 0.045 });
          }
          case "diagonal":
            return gsap.fromTo(
              reveal,
              { clipPath: "polygon(0% 100%, 0% 100%, 0% 100%)" },
              { clipPath: "polygon(0% 100%, 0% -110%, 210% 100%)", duration: 0.8, ease: "expo.inOut" },
            );
          case "rise":
            return gsap.fromTo(reveal, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.75, ease: "expo.inOut" });
          case "iris":
            return gsap.fromTo(
              reveal,
              { clipPath: "circle(0% at 50% 50%)" },
              { clipPath: "circle(75% at 50% 50%)", duration: 0.85, ease: "power4.inOut" },
            );
          default:
            return gsap.fromTo(
              reveal,
              { clipPath: `circle(0% at ${ox} ${oy})` },
              { clipPath: `circle(150% at ${ox} ${oy})`, duration: 0.85, ease: "expo.inOut" },
            );
        }
      })();
      tween.eventCallback("onComplete", settle);
      // The new scene's text starts while the wipe is still travelling.
      gsap.delayedCall(0.3, done);
    },
    [reduced],
  );

  const go = useCallback(
    (next: number, origin?: { x: number; y: number }) => {
      if (busyRef.current || next < 0 || next > last || next === index) return;
      busyRef.current = true;
      if (gsap.globalTimeline.paused()) {
        gsap.globalTimeline.paused(false);
        setPaused(false);
      }
      progressRef.current?.kill();
      const target = scenes[next];
      const stageEl = sceneRef.current;
      const o = origin ?? { x: (rootRef.current?.clientWidth ?? 0) / 2, y: (rootRef.current?.clientHeight ?? 0) / 2 };
      const swap = () => {
        rootRef.current?.style.setProperty("--fg", target.fg);
        setIndex(next);
        busyRef.current = false;
      };
      const wipe = () => runWipe(target.wipe, target.bg, o, swap);
      if (!stageEl || reduced) {
        // No exit motion. (A zero-length tween would complete before a
        // callback attached afterwards could run, and the player would hang.)
        wipe();
        return;
      }
      // Kinetic exit: words lift off in a quick cascade (anticipation for the
      // wipe), anything else fades with them.
      const words = stageEl.querySelectorAll(".mt-item");
      const exitTl = gsap.timeline({ onComplete: wipe });
      if (words.length) {
        exitTl.to(words, { yPercent: -115, rotate: -4, duration: 0.28, ease: "power3.in", stagger: 0.012 }, 0);
      }
      exitTl.to(stageEl.children, { autoAlpha: 0, y: -18, duration: 0.24, ease: "power2.in" }, 0.06);
    },
    [index, last, reduced, runWipe, scenes],
  );
  useEffect(() => {
    goRef.current = go;
  }, [go]);

  const togglePause = useCallback(() => {
    const p = !gsap.globalTimeline.paused();
    gsap.globalTimeline.paused(p);
    setPaused(p);
  }, []);

  const replay = useCallback(() => {
    if (index === 0) {
      setStage((st) => (st ? { ...st } : st));
      return;
    }
    go(0);
  }, [go, index]);

  // Pause when the tab is hidden; resume only if it was playing before.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        wasPlayingRef.current = !gsap.globalTimeline.paused();
        gsap.globalTimeline.paused(true);
        setPaused(true);
      } else if (wasPlayingRef.current) {
        gsap.globalTimeline.paused(false);
        setPaused(false);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        go(index + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(index - 1);
      } else if (e.key === " " || e.key === "k") {
        if (e.target instanceof HTMLElement && e.target.closest("a, button")) return;
        e.preventDefault();
        togglePause();
      } else if (e.key === "Home") {
        replay();
      } else if (e.key === "Escape") {
        window.location.href = exitHref;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, togglePause, replay, exitHref]);

  // Tap / hold / swipe on the stage.
  const press = useRef<{ x: number; y: number; t: number; timer: number; held: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    const timer = window.setTimeout(() => {
      if (!press.current) return;
      press.current.held = true;
      if (!gsap.globalTimeline.paused()) {
        gsap.globalTimeline.paused(true);
        setPaused(true);
      }
    }, HOLD_MS);
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), timer, held: false };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    window.clearTimeout(p.timer);
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (p.held) {
      gsap.globalTimeline.paused(false);
      setPaused(false);
      return;
    }
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      go(dx < 0 ? index + 1 : index - 1);
      return;
    }
    const w = rootRef.current?.clientWidth ?? 1;
    if (e.clientX < w * 0.3) go(index - 1, { x: e.clientX, y: e.clientY });
    else go(index + 1, { x: e.clientX, y: e.clientY });
  };

  return (
    <div
      ref={rootRef}
      className={s.player}
      tabIndex={-1}
      role="region"
      aria-roledescription="เรื่องราว"
      aria-label={title}
      data-testid="wrapped-player"
      data-scene={scene.id}
      data-paused={paused ? "true" : "false"}
      style={{ ["--fg" as string]: scene.fg }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        if (press.current) window.clearTimeout(press.current.timer);
        press.current = null;
      }}
    >
      <div ref={baseRef} className={s.bgBase} style={{ background: initialBg }} />
      <div ref={revealRef} className={s.bgReveal} style={{ clipPath: "circle(0% at 50% 50%)" }} />
      <div ref={blindsRef} className={s.blinds} aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <div ref={cameraRef} className={s.camera}>
      <canvas ref={canvasRef} className={s.canvas} aria-hidden />

      <div
        ref={sceneRef}
        key={scene.id}
        className={s.sceneLayer}
        role="group"
        aria-roledescription="ฉาก"
        aria-label={`${index + 1} จาก ${scenes.length}: ${scene.label}`}
        data-testid={`scene-${scene.id}`}
      >
        <span className={s.ghostNum} data-a="ghost" aria-hidden>
          {String(index + 1).padStart(2, "0")}
        </span>
        {stage && fontsReady && scene.render(stage)}
      </div>
      </div>
      <div className={s.srOnly} aria-live="polite">
        {scene.announce}
      </div>

      <div className={s.chrome}>
        <div className={s.bars} aria-hidden>
          {scenes.map((sc, i) => (
            <span key={sc.id} className={s.bar}>
              <span
                className={s.barFill}
                ref={(el) => {
                  fillRefs.current[i] = el;
                }}
              />
            </span>
          ))}
        </div>
        <div className={s.chromeRow}>
          <span className={s.brandTag}>2026 Meeting Wrapped</span>
          <div className={s.iconBtns}>
            {index === last ? (
              <button type="button" className={s.iconBtn} onClick={replay} aria-label="เล่นอีกครั้ง" data-testid="wrapped-replay">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                  <path d="M4 12a8 8 0 1 0 2.3-5.7" />
                  <path d="M4 4v4h4" />
                </svg>
              </button>
            ) : (
              <button
                type="button"
                className={s.iconBtn}
                onClick={togglePause}
                aria-label={paused ? "เล่นต่อ" : "หยุดชั่วคราว"}
                aria-pressed={paused}
                data-testid="wrapped-pause"
              >
                {paused ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M8 5v14l11-7z" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                )}
              </button>
            )}
            <a className={s.iconBtn} href={exitHref} aria-label="ออกจาก Wrapped" data-testid="wrapped-exit">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </a>
          </div>
        </div>
        {notice && (
          <span className={s.pill} data-testid="wrapped-notice">
            {notice}
          </span>
        )}
      </div>

      {index > 0 && (
        <button type="button" className={s.navBtn} style={{ left: 14 }} onClick={() => go(index - 1)} aria-label="ฉากก่อนหน้า" data-testid="wrapped-prev">
          ←
        </button>
      )}
      {index < last && (
        <button type="button" className={s.navBtn} style={{ right: 14 }} onClick={() => go(index + 1)} aria-label="ฉากถัดไป" data-testid="wrapped-next">
          {reduced ? "ถัดไป →" : "→"}
        </button>
      )}
      {index === 0 && !paused && <p className={s.hint}>แตะเพื่อไปต่อ · กดค้างเพื่อหยุด</p>}
    </div>
  );
}
