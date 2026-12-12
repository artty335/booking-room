// Per-request Content-Security-Policy with a script nonce (Next.js applies
// the nonce to its own scripts when it finds it in the request's CSP header;
// every page in this app is dynamically rendered, so all of them get one).
//
// - script-src: nonce + 'strict-dynamic' — no inline/eval script runs unless
//   Next.js emitted it for this request. Dev adds 'unsafe-eval' (React dev).
// - style-src keeps 'unsafe-inline': MUI/Emotion inject <style> tags and the
//   app uses style attributes; styles can't execute code.
// - img-src allows https: for LINE profile pictures.
// - form-action allows LINE's authorize endpoint (login form → redirect).
export function buildCsp(nonce: string, opts: { dev: boolean; https: boolean }): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://access.line.me",
    "frame-ancestors 'none'",
    ...(opts.https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export function makeNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}
