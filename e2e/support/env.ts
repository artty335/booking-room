// Shared settings for the E2E servers (playwright.config.ts) and tests.
export const E2E_DB = "postgresql://artty335@localhost:5432/booking_room_e2e";
export const E2E_SECRET = "e2e-only-secret-not-used-anywhere-else-0123456789";
export const PROXY_SECRET = "e2e-proxy-secret";
export const TARGET = "https://ritthiart.com/booking";

export const PORTS = {
  legacy: 3101, // old domain, MIGRATION_READY=false
  legacyReady: 3105, // old domain, MIGRATION_READY=true
  booking: 3102, // /booking build (behind the proxy)
  proxy: 3104, // stands in for ritthiart.com
  broken: 3106, // /booking build with an unreachable database
} as const;

export const url = (port: number) => `http://localhost:${port}`;

export const USERS = {
  alice: { id: "e2e-alice", name: "อลิซ ทดสอบ", role: "USER" as const },
  bob: { id: "e2e-bob", name: "บ็อบ ทดสอบ", role: "USER" as const },
  admin: { id: "e2e-admin", name: "แอดมิน ทดสอบ", role: "ADMIN" as const },
};
