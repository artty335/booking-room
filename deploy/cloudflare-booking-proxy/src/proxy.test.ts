import { describe, expect, it } from "vitest";
import { isBookingPath, proxyRequest } from "./proxy";

const ENV = { UPSTREAM_ORIGIN: "https://booking-x.vercel.app", PROXY_SHARED_SECRET: "s3cret" };

function recorder(response: Response) {
  const seen: Request[] = [];
  return {
    seen,
    fetch: async (req: Request) => {
      seen.push(req);
      return response;
    },
  };
}

describe("booking proxy worker", () => {
  it("only handles /booking and /booking/*", () => {
    expect(isBookingPath("/booking")).toBe(true);
    expect(isBookingPath("/booking/calendar")).toBe(true);
    expect(isBookingPath("/bookings")).toBe(false);
    expect(isBookingPath("/blog/booking")).toBe(false);
  });

  it("passes other paths through untouched", async () => {
    const r = recorder(new Response("main site"));
    const res = await proxyRequest(new Request("https://ritthiart.com/bookings-guide"), ENV, r.fetch);
    expect(await res.text()).toBe("main site");
    expect(r.seen[0].url).toBe("https://ritthiart.com/bookings-guide");
  });

  it("forwards path + query to the upstream and adds the shared secret", async () => {
    const r = recorder(new Response("ok"));
    await proxyRequest(
      new Request("https://ritthiart.com/booking/recap/2026?utm_source=line", {
        headers: { "x-booking-proxy-secret": "forged", cookie: "rbk.session-token=abc" },
      }),
      ENV,
      r.fetch,
    );
    const sent = r.seen[0];
    expect(sent.url).toBe("https://booking-x.vercel.app/booking/recap/2026?utm_source=line");
    expect(sent.headers.get("x-booking-proxy-secret")).toBe("s3cret");
    expect(sent.headers.get("x-forwarded-host")).toBe("ritthiart.com");
    expect(sent.headers.get("cookie")).toBe("rbk.session-token=abc");
    expect(sent.redirect).toBe("manual");
  });

  it("forwards POST bodies (server actions, booking API)", async () => {
    const r = recorder(new Response("{}", { status: 201 }));
    const res = await proxyRequest(
      new Request("https://ritthiart.com/booking/api/bookings", { method: "POST", body: '{"title":"x"}', headers: { "content-type": "application/json" } }),
      ENV,
      r.fetch,
    );
    expect(res.status).toBe(201);
    expect(await r.seen[0].text()).toBe('{"title":"x"}');
  });

  it("rewrites upstream-host redirects back to ritthiart.com, leaves others", async () => {
    const own = await proxyRequest(
      new Request("https://ritthiart.com/booking/calendar"),
      ENV,
      async () => new Response(null, { status: 307, headers: { location: "https://booking-x.vercel.app/booking/login?next=%2Fcalendar" } }),
    );
    expect(own.headers.get("location")).toBe("https://ritthiart.com/booking/login?next=%2Fcalendar");
    const relative = await proxyRequest(
      new Request("https://ritthiart.com/booking/"),
      ENV,
      async () => new Response(null, { status: 308, headers: { location: "/booking" } }),
    );
    expect(relative.headers.get("location")).toBe("https://ritthiart.com/booking");
    const line = await proxyRequest(
      new Request("https://ritthiart.com/booking/api/auth/signin/line"),
      ENV,
      async () => new Response(null, { status: 302, headers: { location: "https://access.line.me/oauth2/v2.1/authorize?x=1" } }),
    );
    expect(line.headers.get("location")).toBe("https://access.line.me/oauth2/v2.1/authorize?x=1");
  });

  it("strips Domain= from cookies so they stay host-only", async () => {
    const h = new Headers();
    h.append("set-cookie", "rbk.session-token=v; Path=/booking; Domain=booking-x.vercel.app; HttpOnly; SameSite=Lax");
    h.append("set-cookie", "rbk.csrf-token=c; Path=/booking; HttpOnly");
    const res = await proxyRequest(new Request("https://ritthiart.com/booking/api/auth/callback/line"), ENV, async () => new Response(null, { status: 302, headers: h }));
    const cookies = res.headers.getSetCookie();
    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toBe("rbk.session-token=v; Path=/booking; HttpOnly; SameSite=Lax");
    expect(cookies.join("\n")).not.toMatch(/domain=/i);
  });

  it("marks dynamic answers private, leaves hashed static assets cacheable", async () => {
    const page = await proxyRequest(new Request("https://ritthiart.com/booking/calendar"), ENV, async () => new Response("<html>", { headers: { "cache-control": "public, max-age=60" } }));
    expect(page.headers.get("cache-control")).toBe("private, no-store");
    const own = await proxyRequest(new Request("https://ritthiart.com/booking/api/bookings"), ENV, async () => new Response("[]", { headers: { "cache-control": "private, no-store" } }));
    expect(own.headers.get("cache-control")).toBe("private, no-store");
    const asset = await proxyRequest(new Request("https://ritthiart.com/booking/_next/static/chunks/a.js"), ENV, async () => new Response("x", { headers: { "cache-control": "public, max-age=31536000, immutable" } }));
    expect(asset.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  });
});
