import { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { BASE_PATH } from "@/lib/base-path";

// With a base path, the URL a route handler sees no longer starts with it
// (/api/auth/callback/line instead of /booking/api/auth/callback/line), but
// Auth.js matches actions against its full basePath (/booking/api/auth) and
// would answer every callback with "UnknownAction" (400) — LINE login would
// fail on ritthiart.com. Put the base path back before handing over.
function withBasePath(req: NextRequest): NextRequest {
  if (!BASE_PATH) return req;
  const url = new URL(req.url);
  if (url.pathname === BASE_PATH || url.pathname.startsWith(`${BASE_PATH}/`)) return req;
  url.pathname = `${BASE_PATH}${url.pathname}`;
  return new NextRequest(url, req);
}

export const GET = (req: NextRequest) => handlers.GET(withBasePath(req));
export const POST = (req: NextRequest) => handlers.POST(withBasePath(req));
