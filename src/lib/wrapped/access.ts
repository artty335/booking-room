import { notFound } from "next/navigation";
import type { Session } from "next-auth";
import { isPreviewEnvironment } from "@/lib/migration/config";
import { getMigrationView } from "@/lib/migration/server";
import { withBase } from "@/lib/base-path";
import { canonicalUrl } from "@/lib/site";
import type { WrappedLinks } from "@/components/wrapped/wrapped-experience";

/**
 * Wrapped opens with the new home (approved cutover). Before that only an
 * ADMIN, or a dev/staging preview, can see it — so nothing leaks early.
 */
export async function assertWrappedOpen(session: Session | null) {
  const view = await getMigrationView();
  if (view.newHomeLive) return;
  if (isPreviewEnvironment()) return;
  if (session?.user?.role === "ADMIN") return;
  notFound();
}

export const isOrgWrappedPublic = () => process.env.WRAPPED_ORG_PUBLIC === "true";

export function wrappedLinks(signedIn: boolean): WrappedLinks {
  const orgPublic = isOrgWrappedPublic();
  return {
    org: withBase("/recap/2026"),
    personal: withBase("/recap/2026/me"),
    booking: withBase("/calendar"),
    exit: withBase(signedIn ? "/calendar" : "/"),
    // Until the owner approves publishing the organisation recap, shared
    // links point at the public product page instead.
    orgShareUrl: canonicalUrl(orgPublic ? "/recap/2026" : "/"),
    orgPublic,
  };
}
