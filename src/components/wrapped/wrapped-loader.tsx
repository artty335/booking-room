"use client";

import dynamic from "next/dynamic";
import type { OrgStats, PersonalStats } from "@/lib/wrapped/analytics";
import type { WrappedLinks } from "./wrapped-experience";
import s from "./wrapped.module.css";

// GSAP, the particle engine and the scenes load only on the Wrapped routes,
// and only in the browser — the booking pages never download them.
function Poster() {
  return (
    <div className={s.poster} role="status" aria-label="กำลังโหลด 2026 Meeting Wrapped">
      2026
    </div>
  );
}

const Org = dynamic(() => import("./wrapped-experience").then((m) => m.OrgWrappedExperience), {
  ssr: false,
  loading: Poster,
});
const Personal = dynamic(() => import("./wrapped-experience").then((m) => m.PersonalWrappedExperience), {
  ssr: false,
  loading: Poster,
});

export function OrgWrapped(props: { stats: OrgStats; links: WrappedLinks; notice: string | null }) {
  return <Org {...props} />;
}

export function PersonalWrapped(props: { stats: PersonalStats; links: WrappedLinks; notice: string | null }) {
  return <Personal {...props} />;
}
