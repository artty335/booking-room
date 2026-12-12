// Test-only: mint an Auth.js session cookie for a user that exists in the
// LOCAL test database, so E2E tests can act as a signed-in LINE user without
// talking to LINE. Uses the same secret and cookie name as the app; nothing
// here is imported by application code.
import { encode } from "@auth/core/jwt";

export async function sessionCookie(opts: {
  secret: string;
  basePath: string;
  baseURL: string;
  userId: string;
  role?: "USER" | "ADMIN";
  name?: string;
}) {
  const name = opts.basePath ? "rbk.session-token" : "authjs.session-token";
  const value = await encode({
    secret: opts.secret,
    salt: name,
    token: { name: opts.name ?? "ผู้ใช้ทดสอบ", sub: `line-${opts.userId}`, userId: opts.userId, role: opts.role ?? "USER" },
  });
  const url = new URL(opts.baseURL);
  return {
    name,
    value,
    domain: url.hostname,
    path: opts.basePath || "/",
    httpOnly: true,
    secure: false,
    sameSite: "Lax" as const,
  };
}
