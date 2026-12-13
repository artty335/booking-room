import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { appPath, IS_LEGACY_DEPLOYMENT, withBase } from "@/lib/base-path";
import {
  isPreviewEnvironment,
  parseMode,
  readMigrationConfig,
  serverNow,
} from "@/lib/migration/config";
import { mapLegacyUrl } from "@/lib/migration/legacy-map";
import { resolveMigrationMode } from "@/lib/migration/mode";
import { buildCsp, makeNonce } from "@/lib/csp";
import {
  MODE_HEADER,
  PENDING_HEADER,
  PREVIEW_COOKIE,
  PROXY_SECRET_HEADER,
} from "@/lib/migration/constants";

const { auth } = NextAuth(authConfig);

const NO_STORE = "private, no-store";

function isPrivatePage(path: string): boolean {
  if (path === "/calendar" || path.startsWith("/calendar/")) return true;
  if (path === "/recap/2026/me" || path.startsWith("/recap/2026/me/")) return true;
  if (path === "/recap/2026" && process.env.WRAPPED_ORG_PUBLIC !== "true") return true;
  return false;
}

export default auth((req) => {
  const raw = new URL(req.url);
  const pathname = appPath(raw.pathname);
  const search = raw.search;
  const isApi = pathname === "/api" || pathname.startsWith("/api/");
  const isCron = pathname.startsWith("/api/cron/");
  const session = req.auth;
  const isAdmin = session?.user?.role === "ADMIN";

  // Someone opening the *.vercel.app address of the ritthiart.com build
  // directly is sent to the public address, so there is one canonical URL
  // and logins always happen on the origin that holds the cookies.
  // (Vercel Cron calls the deployment directly, so cron is exempt.)
  const proxySecret = process.env.PROXY_SHARED_SECRET;
  if (
    !IS_LEGACY_DEPLOYMENT &&
    proxySecret &&
    !isCron &&
    req.headers.get(PROXY_SECRET_HEADER) !== proxySecret
  ) {
    const config = readMigrationConfig();
    const res = NextResponse.redirect(`${config.targetUrl}${pathname === "/" ? "" : pathname}${search}`, 308);
    res.headers.set("Cache-Control", NO_STORE);
    return res;
  }

  const config = readMigrationConfig();
  const previewAllowed = isPreviewEnvironment() || isAdmin;
  const preview = previewAllowed ? parseMode(req.cookies.get(PREVIEW_COOKIE)?.value) : null;
  const state = resolveMigrationMode(config, serverNow(), preview);

  const nonce = makeNonce();
  const csp = buildCsp(nonce, {
    dev: process.env.NODE_ENV === "development",
    https: raw.protocol === "https:" || process.env.VERCEL === "1",
  });
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  requestHeaders.set(MODE_HEADER, state.mode);
  requestHeaders.set(PENDING_HEADER, state.cutoverPending ? "1" : "0");
  requestHeaders.delete(PROXY_SECRET_HEADER);

  let effectivePath = pathname;
  let rewriteTo: string | null = null;

  if (IS_LEGACY_DEPLOYMENT && !isCron && !pathname.startsWith("/migration-status")) {
    if (state.mode === "MIGRATED" || state.mode === "PERMANENT_REDIRECT") {
      const target = mapLegacyUrl(pathname, search, config.targetUrl);
      if (target.kind === "api-gone") {
        // The old address no longer takes bookings: one database, one place
        // to write to. Open tabs get a clear JSON answer instead of a redirect.
        return NextResponse.json(
          {
            error: `ระบบจองห้องประชุมย้ายไปที่ ${config.targetUrl} แล้ว กรุณาเปิดหน้าใหม่`,
            movedTo: config.targetUrl,
          },
          { status: 410, headers: { "Cache-Control": NO_STORE } },
        );
      }
      if (state.mode === "PERMANENT_REDIRECT") {
        // Browsers cache 301s indefinitely; that's intended from this phase on.
        return NextResponse.redirect(target.url, 301);
      }
      if (pathname === "/") {
        rewriteTo = "/moved";
      } else {
        const res = NextResponse.redirect(target.url, 307);
        res.headers.set("Cache-Control", NO_STORE);
        return res;
      }
    } else if (pathname === "/") {
      // Before the cutover the old front door keeps showing the calendar,
      // exactly like before this release.
      rewriteTo = "/calendar";
      effectivePath = "/calendar";
    }
  }

  if (!isApi && isPrivatePage(effectivePath) && !session) {
    const login = new URL(withBase("/login"), req.url);
    if (effectivePath !== "/calendar" || pathname !== "/") {
      login.searchParams.set("next", effectivePath);
    }
    const res = NextResponse.redirect(login);
    res.headers.set("Cache-Control", NO_STORE);
    return res;
  }

  if (rewriteTo) {
    const res = NextResponse.rewrite(new URL(withBase(rewriteTo), req.url), { request: { headers: requestHeaders } });
    res.headers.set("Cache-Control", NO_STORE);
    res.headers.set("Content-Security-Policy", csp);
    return res;
  }

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
});

export const config = {
  // "/" is listed on its own: with a base path the catch-all below does not
  // match the bare base URL. Excluded: Next internals and static files in
  // public/ (otherwise the auth guard would redirect /205.png to /login).
  matcher: [
    "/",
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|txt|xml)$).*)",
  ],
};
