"use client";

import { useMemo } from "react";
import { gsap } from "gsap";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import type { OrgStats, PersonalStats } from "@/lib/wrapped/analytics";
import { StoryPlayer } from "./story-player";
import { buildOrgScenes, orgParticleCount } from "./scenes/org";
import { buildPersonalScenes, PERSONAL_PARTICLES, PERSONALITY_COPY } from "./scenes/personal";
import { fmt, MONTHS_LONG, thaiDate, WEEKDAYS_LONG, hourLabel, joinTies } from "./scenes/common";
import { SharePanel } from "./share/share-panel";
import type { ShareData } from "./share/share-card";

gsap.registerPlugin(MorphSVGPlugin, DrawSVGPlugin);

export type WrappedLinks = { org: string; personal: string; booking: string; exit: string; orgShareUrl: string };

export function OrgWrappedExperience({ stats, links }: { stats: OrgStats; links: WrappedLinks }) {
  const scenes = useMemo(() => {
    const share: ShareData = {
      subtitle: "หนึ่งปีแห่งการทำงานร่วมกัน",
      stats: [
        { value: fmt(stats.totalReservations), label: "การจองผ่านระบบ" },
        { value: fmt(Math.round(stats.reservedMinutes / 60)), label: "ชั่วโมงที่จองไว้" },
        { value: fmt(stats.uniqueUsers), label: "คนที่ร่วมจอง" },
        ...(stats.busiestMonth ? [{ value: joinTies(stats.busiestMonth.keys.map((m) => MONTHS_LONG[m])), label: "เดือนที่คึกคักที่สุด" }] : []),
      ],
      bars: stats.monthly.slice(Math.max(0, stats.monthly.findIndex((v) => v > 0))),
      footnote: `ข้อมูล ณ ${thaiDate(stats.coverage.cutoff)}`,
    };
    return buildOrgScenes({
      stats,
      links: { personal: links.personal, booking: links.booking },
      shareSlot: <SharePanel data={share} shareUrl={links.orgShareUrl} fileStem="meeting-wrapped-2026" />,
    });
  }, [stats, links]);
  return <StoryPlayer scenes={scenes} particleCount={Math.max(1, orgParticleCount(stats))} exitHref={links.exit} title="2026 Meeting Wrapped ภาพรวมองค์กร" />;
}

export function PersonalWrappedExperience({ stats, links }: { stats: PersonalStats; links: WrappedLinks }) {
  const scenes = useMemo(() => {
    const persona = stats.personality ? PERSONALITY_COPY[stats.personality.id] : null;
    const share: ShareData = {
      subtitle: "ปีของฉันกับห้องประชุม",
      stats: [
        { value: fmt(stats.confirmed), label: "การจองที่ยืนยันแล้ว" },
        { value: fmt(Math.round(stats.reservedMinutes / 60)), label: "ชั่วโมงที่จองไว้" },
        ...(!stats.insufficientData && stats.favoriteWeekday
          ? [{ value: joinTies(stats.favoriteWeekday.keys.map((d) => WEEKDAYS_LONG[d])), label: "วันที่จองบ่อยที่สุด" }]
          : []),
        ...(!stats.insufficientData && stats.popularStartHour
          ? [{ value: joinTies(stats.popularStartHour.keys.map(hourLabel)), label: "เวลาเริ่มประชุมที่ชอบ" }]
          : []),
      ],
      badge: persona ? { title: persona.en, caption: persona.th } : undefined,
      footnote: `ข้อมูล ณ ${thaiDate(stats.coverage.cutoff)}`,
    };
    return buildPersonalScenes({
      stats,
      links: { org: links.org, booking: links.booking },
      // Sharing a personal recap shares the public org link, never a link
      // that identifies the person.
      shareSlot: stats.totalReservations ? <SharePanel data={share} shareUrl={links.orgShareUrl} fileStem="my-meeting-wrapped-2026" /> : null,
    });
  }, [stats, links]);
  return <StoryPlayer scenes={scenes} particleCount={PERSONAL_PARTICLES} exitHref={links.exit} title="2026 Meeting Wrapped ของคุณ" />;
}
