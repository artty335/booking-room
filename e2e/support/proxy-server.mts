// Local stand-in for the Cloudflare Worker: serves http://localhost:PORT/booking/*
// through the very same proxyRequest() the Worker uses, so E2E tests cover the
// real proxy behaviour (redirect rewriting, cookies, secret header).
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { proxyRequest } from "../../deploy/cloudflare-booking-proxy/src/proxy.ts";

const port = Number(process.env.PORT ?? 3104);
const env = {
  UPSTREAM_ORIGIN: process.env.UPSTREAM_ORIGIN ?? "http://localhost:3102",
  PROXY_SHARED_SECRET: process.env.PROXY_SHARED_SECRET,
};

createServer(async (req, res) => {
  try {
    const url = `http://${req.headers.host}${req.url}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
      else if (v !== undefined) headers.set(k, v);
    }
    const hasBody = !["GET", "HEAD"].includes(req.method ?? "GET");
    const request = new Request(url, {
      method: req.method,
      headers,
      body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
      ...(hasBody ? { duplex: "half" } : {}),
    } as RequestInit);
    const out = await proxyRequest(request, env, (r) => fetch(r));
    const raw: Record<string, string | string[]> = {};
    out.headers.forEach((v, k) => {
      if (k !== "set-cookie" && k !== "content-encoding" && k !== "content-length") raw[k] = v;
    });
    const cookies = out.headers.getSetCookie();
    if (cookies.length) raw["set-cookie"] = cookies;
    res.writeHead(out.status, raw);
    if (out.body) {
      const buf = Buffer.from(await out.arrayBuffer());
      res.end(buf);
    } else res.end();
  } catch (err) {
    res.writeHead(502, { "content-type": "text/plain" });
    res.end(String(err));
  }
}).listen(port, () => console.log(`booking proxy on :${port} → ${env.UPSTREAM_ORIGIN}`));
