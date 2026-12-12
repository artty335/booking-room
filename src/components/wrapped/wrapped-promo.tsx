import { cookies } from "next/headers";
import { IS_LEGACY_DEPLOYMENT } from "@/lib/base-path";
import { parseBangkokInstant } from "@/lib/migration/config";
import { getMigrationView } from "@/lib/migration/server";
import { WrappedPromoView } from "./wrapped-promo-view";
import { WRAPPED_PROMO_COOKIE } from "./promo-cookie";

const DEFAULT_PROMO_UNTIL = "2027-01-31T23:59:59+07:00";

/**
 * "2026 Wrapped is here!" card above the calendar on the new home. Shown from
 * the approved cutover until WRAPPED_PROMO_UNTIL, never on the old domain,
 * and never again once dismissed (cookie, so there is no flash on reload).
 */
export async function WrappedPromo() {
  if (IS_LEGACY_DEPLOYMENT) return null;
  const view = await getMigrationView();
  if (!view.newHomeLive) return null;
  const until =
    parseBangkokInstant(process.env.WRAPPED_PROMO_UNTIL ?? DEFAULT_PROMO_UNTIL) ??
    parseBangkokInstant(DEFAULT_PROMO_UNTIL)!;
  if (view.now > until) return null;
  const jar = await cookies();
  if (jar.get(WRAPPED_PROMO_COOKIE)?.value === "dismissed") return null;
  return <WrappedPromoView />;
}
