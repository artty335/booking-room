import type { PersonalityId } from "@/lib/wrapped/analytics";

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
export const TILE = "M18 10 H82 Q90 10 90 18 V82 Q90 90 82 90 H18 Q10 90 10 82 V18 Q10 10 18 10 Z";
export const EMBLEMS: Record<PersonalityId, string> = {
  "meeting-master": starPath(5, 46, 20),
  "early-bird": starPath(12, 46, 34),
  "afternoon-legend": "M6 72 A44 44 0 0 1 94 72 L94 80 L6 80 Z",
  "organized-planner": "M14 18 H30 V8 H40 V18 H60 V8 H70 V18 H86 V90 H14 Z",
  strategist: "M50 4 L94 50 L50 96 L6 50 Z",
  timekeeper: "M18 6 H82 L56 50 L82 94 H18 L44 50 Z",
  collaborator: "M14 14 H86 Q92 14 92 20 V66 Q92 72 86 72 H46 L28 90 V72 H14 Q8 72 8 66 V20 Q8 14 14 14 Z",
};
