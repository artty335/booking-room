// Resets the LOCAL e2e database to a known fixture before every run.
import pg from "pg";
import { E2E_DB, USERS } from "./support/env";

const bkk = (y: number, m: number, d: number, h: number, min = 0) => new Date(Date.UTC(y, m - 1, d, h - 7, min));

export const FIXTURE = [
  // alice: 4 confirmed (all start before 10:00) + 1 cancelled
  { id: "e2e-b1", user: "alice", title: "ความลับของอลิซ 1", start: bkk(2026, 11, 2, 9), mins: 60 },
  { id: "e2e-b2", user: "alice", title: "ความลับของอลิซ 2", start: bkk(2026, 11, 4, 9, 30), mins: 90 },
  { id: "e2e-b3", user: "alice", title: "ความลับของอลิซ 3", start: bkk(2026, 11, 9, 8, 30), mins: 60 },
  { id: "e2e-b4", user: "alice", title: "ความลับของอลิซ 4", start: bkk(2026, 11, 16, 9), mins: 60 },
  { id: "e2e-b5", user: "alice", title: "ความลับของอลิซ 5", start: bkk(2026, 12, 1, 13), mins: 60, cancelled: true },
  // bob: 1 confirmed
  { id: "e2e-b6", user: "bob", title: "งานลับของบ็อบ", start: bkk(2026, 11, 3, 14), mins: 60 },
];

export default async function globalSetup() {
  const host = new URL(E2E_DB).hostname;
  if (host !== "localhost" || !E2E_DB.endsWith("_e2e")) throw new Error("refusing to reset a non-e2e database");
  process.env.TZ = "UTC";
  const c = new pg.Client({ connectionString: E2E_DB });
  await c.connect();
  await c.query(`TRUNCATE "Booking", "User"`);
  for (const [key, u] of Object.entries(USERS)) {
    await c.query(`INSERT INTO "User"(id, "lineUserId", "displayName", role) VALUES ($1,$2,$3,$4)`, [u.id, `e2e-line-${key}`, u.name, u.role]);
  }
  for (const b of FIXTURE) {
    const userId = USERS[b.user as keyof typeof USERS].id;
    const end = new Date(b.start.getTime() + b.mins * 60000);
    const created = new Date(b.start.getTime() - 48 * 3600000);
    await c.query(
      `INSERT INTO "Booking"(id,title,"startTime","endTime",status,"userId","createdAt","updatedAt","cancelledAt","cancelledBy")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9)`,
      [b.id, b.title, b.start, end, b.cancelled ? "CANCELLED" : "CONFIRMED", userId, created, b.cancelled ? created : null, b.cancelled ? userId : null],
    );
  }
  await c.end();
}
