import { BASE_PATH, IS_LEGACY_DEPLOYMENT } from "@/lib/base-path";
import { DEFAULT_SCHEDULE } from "@/lib/migration/config";

// Canonical public URL of the booking product (no trailing slash), e.g.
// https://ritthiart.com/booking. Used for canonical tags, sitemap, Open Graph
// and absolute links in notifications.
export function canonicalBase(): string {
  const raw = process.env.MIGRATION_TARGET_URL?.trim() || DEFAULT_SCHEDULE.targetUrl;
  return raw.replace(/\/$/, "");
}

export function canonicalUrl(path = "/"): string {
  return path === "/" ? canonicalBase() : `${canonicalBase()}${path}`;
}

// Origin used for Next's metadataBase on this deployment.
export function siteOrigin(): string {
  if (!IS_LEGACY_DEPLOYMENT) return new URL(canonicalBase()).origin;
  const legacy = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  try {
    if (legacy) return new URL(legacy).origin;
  } catch {
    // fall through
  }
  return "http://localhost:3000";
}

// Absolute base URL of *this* deployment as people reach it (legacy domain or
// ritthiart.com/booking). Used for absolute links such as the email logo.
export function deploymentBase(): string {
  return IS_LEGACY_DEPLOYMENT ? siteOrigin() : canonicalBase();
}

export const RITTHIART_URL = "https://ritthiart.com";
export const RITTHIART_CONTACT_EMAIL = "art@ritthiart.com";
export const PRODUCT_PATH = BASE_PATH;
