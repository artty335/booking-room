"use client";

import { useMemo } from "react";
import { gsap } from "gsap";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import type { OrgStats, PersonalStats } from "@/lib/wrapped/analytics";
import { orgShareData, personalShareData } from "@/lib/wrapped/share-data";
import { StoryPlayer } from "./story-player";
import { buildOrgScenes, orgParticleCount } from "./scenes/org";
import { buildPersonalScenes, PERSONAL_PARTICLES, PERSONALITY_COPY } from "./scenes/personal";
import { SharePanel } from "./share/share-panel";

gsap.registerPlugin(MorphSVGPlugin, DrawSVGPlugin);

export type WrappedLinks = {
  org: string;
  personal: string;
  booking: string;
  exit: string;
  orgShareUrl: string;
  /** WRAPPED_ORG_PUBLIC — organisation numbers may leave the app. */
  orgPublic: boolean;
};

type Props<T> = { stats: T; links: WrappedLinks; notice: string | null };

export function OrgWrappedExperience({ stats, links, notice }: Props<OrgStats>) {
  const scenes = useMemo(
    () =>
      buildOrgScenes({
        stats,
        links: { personal: links.personal, booking: links.booking },
        // Organisation statistics stay inside the app until publishing is
        // approved: no downloadable card, no share sheet.
        shareSlot: links.orgPublic ? (
          <SharePanel data={orgShareData(stats)} shareUrl={links.orgShareUrl} fileStem="meeting-wrapped-2026" />
        ) : null,
      }),
    [stats, links],
  );
  return (
    <StoryPlayer
      scenes={scenes}
      particleCount={Math.max(1, orgParticleCount(stats))}
      exitHref={links.exit}
      title="2026 Meeting Wrapped ภาพรวมองค์กร"
      notice={notice}
    />
  );
}

export function PersonalWrappedExperience({ stats, links, notice }: Props<PersonalStats>) {
  const scenes = useMemo(() => {
    const persona = stats.personality ? PERSONALITY_COPY[stats.personality.id] : null;
    return buildPersonalScenes({
      stats,
      links: { org: links.org, booking: links.booking },
      // Sharing a personal recap never shares a link that identifies the
      // person; it points at the org recap (if public) or the product page.
      shareSlot: stats.totalReservations ? (
        <SharePanel data={personalShareData(stats, persona)} shareUrl={links.orgShareUrl} fileStem="my-meeting-wrapped-2026" />
      ) : null,
    });
  }, [stats, links]);
  return (
    <StoryPlayer
      scenes={scenes}
      particleCount={PERSONAL_PARTICLES}
      exitHref={links.exit}
      title="2026 Meeting Wrapped ของคุณ"
      notice={notice}
    />
  );
}
