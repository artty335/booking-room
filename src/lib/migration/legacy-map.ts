// Where an old-domain URL lives on the new home. Paths here are the legacy
// app paths (no base path); the result is an absolute URL under targetUrl.

// Old path → new path (relative to the new base). Every page the old system
// had, plus the new pages in case someone shares a link on the old domain.
const KNOWN_PATHS: Record<string, string> = {
  // The front door of the new home is the public page that explains the
  // system and has the login button (it switches to "go to calendar" for
  // people who are already signed in).
  "/": "/",
  "/login": "/login",
  "/calendar": "/calendar",
  "/recap/2026": "/recap/2026",
  "/recap/2026/me": "/recap/2026/me",
  "/205.png": "/205.png",
  "/favicon.ico": "/favicon.ico",
};

// Only harmless campaign parameters survive. Everything else (callbackUrl,
// code, state, error, tokens…) is dropped so nothing sensitive or
// open-redirect-shaped crosses domains.
const SAFE_QUERY = /^utm_(source|medium|campaign|term|content)$/;

export type LegacyTarget =
  | { kind: "redirect"; url: string }
  | { kind: "api-gone" };

export function mapLegacyUrl(
  pathname: string,
  search: string,
  targetUrl: string,
): LegacyTarget {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/api" || path.startsWith("/api/")) {
    return { kind: "api-gone" };
  }

  let mapped = KNOWN_PATHS[path];
  // Unknown paths have no equivalent — send them to the new front door
  // instead of a 404.
  if (!mapped) mapped = "/";

  const params = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const [key, value] of params) {
    if (SAFE_QUERY.test(key) && value.length <= 200 && kept.size < 5) {
      kept.append(key, value);
    }
  }
  const query = kept.size ? `?${kept.toString()}` : "";
  const suffix = mapped === "/" ? "" : mapped;
  return { kind: "redirect", url: `${targetUrl}${suffix}${query}` };
}
