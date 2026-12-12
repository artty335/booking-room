import type { MetadataRoute } from "next";
import { IS_LEGACY_DEPLOYMENT } from "@/lib/base-path";
import { canonicalUrl } from "@/lib/site";

// Served at <base>/sitemap.xml (https://ritthiart.com/booking/sitemap.xml).
// Lists public, indexable pages only — private pages require login and are
// noindex. The org Wrapped is listed only once the owner has made it public.
export default function sitemap(): MetadataRoute.Sitemap {
  if (IS_LEGACY_DEPLOYMENT) return [];
  const pages: MetadataRoute.Sitemap = [
    { url: canonicalUrl("/"), changeFrequency: "monthly", priority: 0.8 },
  ];
  if (process.env.WRAPPED_ORG_PUBLIC === "true") {
    pages.push({ url: canonicalUrl("/recap/2026"), changeFrequency: "weekly", priority: 0.6 });
  }
  return pages;
}

// Read env at request time, not at build time.
export const dynamic = "force-dynamic";
