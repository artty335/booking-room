// The app is built twice from the same source:
//   - BOOKING_BASE_PATH=""         → the legacy domain (booking.kyuli.com), URLs at "/"
//   - BOOKING_BASE_PATH="/booking" → the new home behind ritthiart.com/booking
// next.config.ts inlines the value as NEXT_PUBLIC_BASE_PATH so client and
// server code agree on it. next/link and redirect() add it automatically;
// plain fetch(), <img src>, Auth.js paths and absolute URLs need withBase().
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// A build without a base path is the legacy deployment: it serves the old
// URLs and is the one that shows the banner / landing page / redirects.
export const IS_LEGACY_DEPLOYMENT = BASE_PATH === "";

export function withBase(path: string): string {
  if (!path.startsWith("/")) return path;
  if (!BASE_PATH) return path;
  return path === "/" ? BASE_PATH : `${BASE_PATH}${path}`;
}

/**
 * App path without the base path. Used by src/proxy.ts on the raw URL:
 * next-auth's auth() wrapper rebuilds the request when AUTH_URL is set, and
 * the rebuilt nextUrl no longer knows the base path.
 */
export function appPath(rawPathname: string, basePath = BASE_PATH): string {
  if (basePath && (rawPathname === basePath || rawPathname.startsWith(`${basePath}/`))) {
    return rawPathname.slice(basePath.length) || "/";
  }
  return rawPathname;
}

// Only same-app relative paths are accepted as post-login destinations, so a
// crafted ?next=//evil.example or ?next=https://… can't turn login into an
// open redirect. Returns a path *without* the base path.
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return null;
  }
  if (/[\u0000-\u001f]/.test(raw)) return null;
  let path = raw;
  if (BASE_PATH && (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`))) {
    path = path.slice(BASE_PATH.length) || "/";
  }
  if (path.startsWith("/api/") || path.startsWith("/login")) return null;
  return path;
}
