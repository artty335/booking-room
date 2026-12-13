import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loadPersonalStats } from "@/lib/wrapped/load";
import { assertWrappedOpen, wrappedLinks } from "@/lib/wrapped/access";
import { PersonalWrapped } from "@/components/wrapped/wrapped-loader";

export const metadata: Metadata = {
  title: "2026 Meeting Wrapped ของคุณ",
  robots: { index: false, follow: false },
};

export default async function PersonalRecapPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?next=/recap/2026/me");
  await assertWrappedOpen(session);
  // The user is whoever the session says — there is no user id parameter
  // anywhere in this route, so nobody can ask for someone else's recap.
  const { stats, notice } = await loadPersonalStats(session.user.id);
  return <PersonalWrapped stats={stats} notice={notice} links={wrappedLinks(true)} />;
}
