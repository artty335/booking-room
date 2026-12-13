import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { IS_LEGACY_DEPLOYMENT } from "@/lib/base-path";
import { canonicalUrl } from "@/lib/site";
import { loadOrgStats } from "@/lib/wrapped/load";
import { assertWrappedOpen, isOrgWrappedPublic, wrappedLinks } from "@/lib/wrapped/access";
import { OrgWrapped } from "@/components/wrapped/wrapped-loader";

const isPublic = isOrgWrappedPublic;

export async function generateMetadata(): Promise<Metadata> {
  const indexable = isPublic() && !IS_LEGACY_DEPLOYMENT;
  return {
    title: "2026 Meeting Wrapped · หนึ่งปีแห่งการทำงานร่วมกัน",
    description: "ย้อนดูการใช้ห้องประชุมตลอดปี 2026 จากข้อมูลการจองจริงในระบบจองห้องประชุมของ Ritthiart",
    alternates: { canonical: canonicalUrl("/recap/2026") },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: indexable
      ? { title: "2026 Meeting Wrapped", description: "หนึ่งปีแห่งการทำงานร่วมกัน", url: canonicalUrl("/recap/2026"), images: [canonicalUrl("/og/booking.png")] }
      : undefined,
  };
}

export default async function OrgRecapPage() {
  const session = await auth();
  // Aggregate-only, but still internal until the owner approves publishing.
  if (!isPublic() && !session?.user) redirect("/login?next=/recap/2026");
  await assertWrappedOpen(session);
  const { stats, notice } = await loadOrgStats();
  return <OrgWrapped stats={stats} notice={notice} links={wrappedLinks(Boolean(session?.user))} />;
}
