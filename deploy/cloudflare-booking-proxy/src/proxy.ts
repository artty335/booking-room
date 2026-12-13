// ritthiart.com/booking/* → the Vercel deployment built with
// BOOKING_BASE_PATH=/booking. Everything else on ritthiart.com is untouched
// (the route only matches /booking*; anything that slips through is passed to
// the normal origin).
//
// Pure function over fetch so it runs the same in Cloudflare Workers, in
// Node (local E2E adapter) and in unit tests.

export type ProxyEnv = {
  /** e.g. https://ritthiart-booking.vercel.app (no trailing slash). */
  UPSTREAM_ORIGIN: string;
  /** Shared with the app (PROXY_SHARED_SECRET) so it can refuse direct hits. */
  PROXY_SHARED_SECRET?: string;
  /** Path prefix served by this proxy. */
  BASE_PATH?: string;
};

type FetchLike = (req: Request) => Promise<Response>;

const HOP_BY_HOP = ["connection", "keep-alive", "proxy-connection", "transfer-encoding", "upgrade", "te", "trailer"];

export function isBookingPath(pathname: string, base = "/booking"): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export async function proxyRequest(request: Request, env: ProxyEnv, fetchImpl: FetchLike): Promise<Response> {
  const base = env.BASE_PATH ?? "/booking";
  const url = new URL(request.url);
  if (!isBookingPath(url.pathname, base)) {
    return fetchImpl(request);
  }

  const upstreamOrigin = new URL(env.UPSTREAM_ORIGIN).origin;
  const target = new URL(url.pathname + url.search, upstreamOrigin);

  const headers = new Headers(request.headers);
  headers.delete("host");
  for (const h of HOP_BY_HOP) headers.delete(h);
  // Never trust a client-supplied copy of the secret header.
  headers.delete("x-booking-proxy-secret");
  if (env.PROXY_SHARED_SECRET) headers.set("x-booking-proxy-secret", env.PROXY_SHARED_SECRET);
  headers.set("x-forwarded-host", url.host);
  headers.set("x-forwarded-proto", url.protocol.replace(":", ""));

  const hasBody = !["GET", "HEAD"].includes(request.method);
  const isStatic = url.pathname.startsWith(`${base}/_next/static/`);
  const upstreamReq = new Request(target.toString(), {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: "manual",
    // Node's fetch needs this for streamed bodies; Workers ignore it.
    ...(hasBody ? { duplex: "half" } : {}),
    // Never let Cloudflare's cache hold a page or API answer — they carry
    // per-user data. Hashed static assets may be cached normally.
    ...(isStatic ? {} : { cf: { cacheTtlByStatus: { "100-599": -1 } } }),
  } as RequestInit);

  const upstream = await fetchImpl(upstreamReq);
  const response = new Response(upstream.body, upstream);

  // Redirects built from the upstream host must point back at ritthiart.com.
  const location = response.headers.get("location");
  if (location) {
    const resolved = new URL(location, target);
    if (resolved.origin === upstreamOrigin) {
      response.headers.set("location", `${url.origin}${resolved.pathname}${resolved.search}${resolved.hash}`);
    }
  }

  // Cookies must stay host-only on ritthiart.com: drop any Domain= the
  // upstream might add, so they can't be scoped to *.vercel.app.
  const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  if (cookies.length) {
    response.headers.delete("set-cookie");
    for (const c of cookies) response.headers.append("set-cookie", c.replace(/;\s*domain=[^;]*/gi, ""));
  }

  // Belt and braces for shared caches: anything that isn't a hashed static
  // asset and didn't say otherwise is private.
  if (!isStatic && !/private|no-store/.test(response.headers.get("cache-control") ?? "")) {
    response.headers.set("cache-control", "private, no-store");
  }

  response.headers.set("x-booking-proxy", "1");
  return response;
}
