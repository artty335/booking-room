import type { Stage } from "../engine/formations";
import s from "../wrapped.module.css";
import { C } from "./common";

export const DIAL = { from: 6, to: 23 };
const START = Math.PI * 0.75;
const SWEEP = Math.PI * 1.5;

export const dialAngle = (hour: number) => START + ((hour - DIAL.from) / (DIAL.to - DIAL.from)) * SWEEP;

export function dialGeometry(stage: Stage) {
  const r = Math.min(stage.art.w, stage.art.h) * 0.26;
  return {
    r,
    cx: stage.art.x + stage.art.w / 2,
    cy: stage.art.y + stage.art.h / 2 + r * 0.15,
    outer: Math.min(stage.art.w, stage.art.h) * 0.5,
  };
}

/** Track, hour labels and needle of the 06:00–23:00 start-time dial. */
export function DialOverlay({ stage, color = C.cream }: { stage: Stage; color?: string }) {
  const { r, cx, cy } = dialGeometry(stage);
  const tr = r * 0.9;
  const a0 = dialAngle(DIAL.from);
  const a1 = dialAngle(DIAL.to);
  const arc = `M${Math.cos(a0) * tr} ${Math.sin(a0) * tr} A${tr} ${tr} 0 1 1 ${Math.cos(a1) * tr} ${Math.sin(a1) * tr}`;
  return (
    <>
      <svg className={s.overlay} width={stage.w} height={stage.h} aria-hidden>
        <g transform={`translate(${cx} ${cy})`}>
          <path d={arc} fill="none" stroke={color} strokeOpacity={0.28} strokeWidth={Math.max(2, r * 0.025)} strokeDasharray="2 6" strokeLinecap="round" data-a="track" />
          <line data-a="needle" x1="0" y1="0" x2={r * 0.82} y2="0" stroke={C.sun} strokeWidth={Math.max(3, r * 0.05)} strokeLinecap="round" />
          <circle r={Math.max(5, r * 0.08)} fill={C.sun} />
        </g>
      </svg>
      {[6, 9, 12, 15, 18, 21].map((h) => {
        const a = dialAngle(h);
        const rr = r * 0.66;
        return (
          <span key={h} className={s.dialLabel} data-a="dial" style={{ left: cx + Math.cos(a) * rr, top: cy + Math.sin(a) * rr, color }}>
            {String(h).padStart(2, "0")}
          </span>
        );
      })}
    </>
  );
}
