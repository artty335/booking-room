import type { ReactNode } from "react";
import type { gsap } from "gsap";
import type { ParticleField } from "../engine/particles";
import type { Stage } from "../engine/formations";

export type Wipe = "circle" | "blinds" | "diagonal" | "rise" | "iris";

export type SceneCtx = {
  stage: Stage;
  field: ParticleField;
  /** The scene's DOM root; query `[data-a="…"]` hooks inside it. */
  root: HTMLElement;
  /** Enter timeline. Scenes add tweens to it; the player owns play/pause. */
  tl: gsap.core.Timeline;
  reduced: boolean;
  /** CSS font-family string of the display face (for canvas text). */
  displayFont: string;
};

export type SceneDef = {
  id: string;
  /** Short name for the progress bar / screen readers. */
  label: string;
  bg: string;
  fg: string;
  /** Seconds before auto-advancing. */
  duration: number;
  wipe: Wipe;
  /** Text read out by screen readers when the scene opens. */
  announce: string;
  render: (stage: Stage) => ReactNode;
  /** Move the particles (and any canvas extras) for this scene. */
  particles: (ctx: SceneCtx) => void;
  /** Choreograph the DOM for this scene onto ctx.tl. */
  animate?: (ctx: SceneCtx) => void;
};
