import type { NextConfig } from "next";

// "" (default) builds the legacy app served at the root of booking.kyuli.com.
// "/booking" builds the app that lives behind https://ritthiart.com/booking.
// See MIGRATION-CONFIG.md. Normalised to "" or "/segment" (no trailing slash).
function normaliseBasePath(raw: string | undefined): string {
  const value = (raw ?? "").trim().replace(/\/+$/, "");
  if (!value || value === "/") return "";
  if (!/^\/[a-z0-9-]+(\/[a-z0-9-]+)*$/i.test(value)) {
    throw new Error(`BOOKING_BASE_PATH="${raw}" must look like "/booking"`);
  }
  return value;
}

const basePath = normaliseBasePath(process.env.BOOKING_BASE_PATH);

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    // Script/style sources are left open on purpose: MUI injects inline
    // styles and Next.js inline bootstrap scripts, and a nonce-based CSP would
    // force every page to render dynamically. These directives still block
    // framing, <base> hijacking, plugins and form posts to foreign origins
    // (LINE's authorize endpoint is the only off-site form target).
    key: "Content-Security-Policy",
    value:
      "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self' https://access.line.me",
  },
];

const nextConfig: NextConfig = {
  basePath: basePath || undefined,
  // Lets tests build the legacy and the /booking flavour side by side.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
