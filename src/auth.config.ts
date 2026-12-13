import type { NextAuthConfig } from "next-auth";
import LINE from "next-auth/providers/line";
import { BASE_PATH, IS_LEGACY_DEPLOYMENT } from "@/lib/base-path";

// On ritthiart.com the app shares an origin with the main website, which runs
// its own next-auth with the default cookie names on path "/". The booking
// build therefore uses its own cookie names, scoped to the base path, so the
// two sessions can never overwrite or read each other.
// The legacy build keeps Auth.js' default names, so people who are already
// signed in on the old domain stay signed in after this deploy.
const authUrl = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? "";
const secureCookies = authUrl.startsWith("https://") || process.env.VERCEL === "1";

function scopedCookies() {
  const prefix = secureCookies ? "__Secure-" : "";
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: BASE_PATH,
    secure: secureCookies,
  };
  const short = { ...options, maxAge: 60 * 15 };
  return {
    sessionToken: { name: `${prefix}rbk.session-token`, options },
    callbackUrl: { name: `${prefix}rbk.callback-url`, options },
    csrfToken: { name: `${prefix}rbk.csrf-token`, options },
    pkceCodeVerifier: { name: `${prefix}rbk.pkce.code_verifier`, options: short },
    state: { name: `${prefix}rbk.state`, options: short },
    nonce: { name: `${prefix}rbk.nonce`, options },
  };
}

export const SESSION_COOKIE_NAME = IS_LEGACY_DEPLOYMENT
  ? `${secureCookies ? "__Secure-" : ""}authjs.session-token`
  : `${secureCookies ? "__Secure-" : ""}rbk.session-token`;

// Lean subset of the auth config — no Prisma import here, since this is
// what src/proxy.ts uses just to check whether a session exists. DB-backed
// callbacks (signIn, jwt) live in src/auth.ts instead, which only runs in
// route handlers and server components.
export const authConfig = {
  basePath: `${BASE_PATH}/api/auth`,
  trustHost: true,
  ...(IS_LEGACY_DEPLOYMENT ? {} : { cookies: scopedCookies() }),
  providers: [
    LINE({
      clientId: process.env.LINE_LOGIN_CLIENT_ID,
      clientSecret: process.env.LINE_LOGIN_CLIENT_SECRET,
      // LINE's `email` scope requires separate approval in the console
      // (LINE Login tab -> OpenID Connect -> Email address permission).
      // We don't store email anywhere, so just drop it instead of waiting
      // on that approval — requesting it while unapproved makes LINE's
      // authorize endpoint hard-reject with a Bad Request page.
      authorization: { params: { scope: "openid profile" } },
    }),
  ],
  session: { strategy: "jwt" },
  pages: {
    signIn: `${BASE_PATH}/login`,
    // OAuth/callback errors land on our login page (it shows a friendly
    // "try again" message) instead of Auth.js' default error page.
    error: `${BASE_PATH}/login`,
  },
  callbacks: {
    session({ session, token }) {
      if (session.user && token.userId) {
        session.user.id = token.userId as string;
        session.user.role = token.role as "USER" | "ADMIN";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
