// Set by src/proxy.ts on every matched request (any client-sent value is
// overwritten), read by server components so they agree with the routing.
export const MODE_HEADER = "x-rbk-migration-mode";
export const PENDING_HEADER = "x-rbk-cutover-pending";

// Preview cookie written by /migration-status. Honoured only in a preview
// environment or for an ADMIN session (see src/proxy.ts).
export const PREVIEW_COOKIE = "rbk_migration_preview";

// Header the Cloudflare Worker adds so the app can tell proxied traffic from
// people hitting the *.vercel.app address directly.
export const PROXY_SECRET_HEADER = "x-booking-proxy-secret";
