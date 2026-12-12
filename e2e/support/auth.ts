import type { BrowserContext } from "@playwright/test";
import { sessionCookie } from "./session";
import { E2E_SECRET, USERS } from "./env";

export async function signIn(context: BrowserContext, who: keyof typeof USERS, baseURL: string, basePath: string) {
  const u = USERS[who];
  await context.addCookies([
    await sessionCookie({ secret: E2E_SECRET, basePath, baseURL, userId: u.id, role: u.role, name: u.name }),
  ]);
}
