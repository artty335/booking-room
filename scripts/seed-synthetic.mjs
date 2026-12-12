// SYNTHETIC data for local development and screenshots only.
//
// Fills a LOCAL database with made-up users and bookings so Wrapped can be
// built and reviewed without production data. It refuses to touch anything
// that isn't on localhost, and every row it writes is tagged so it can never
// be mistaken for real usage (titles start with "[ทดสอบ]", LINE ids with
// "synthetic-").
//
//   DATABASE_URL=postgresql://localhost:5432/booking_room_wrapped_dev \
//     node scripts/seed-synthetic.mjs [--reset]

// Timestamps are sent as UTC like the app does (and like Neon, whose
// session timezone is GMT); the database must use timezone UTC too, see
// TEST-REPORT.md (Prisma 7 + adapter-pg shift TIMESTAMPTZ otherwise).
process.env.TZ = "UTC";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const host = new URL(url).hostname;
if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
  throw new Error(`Refusing to seed non-local database host "${host}"`);
}

// Small deterministic PRNG so screenshots are reproducible.
let state = 20261220;
const rand = () => {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const NAMES = [
  "ทดสอบ อรุณ", "ทดสอบ บุษบา", "ทดสอบ ชนินทร์", "ทดสอบ ดารุณี", "ทดสอบ เอกชัย",
  "ทดสอบ ฟ้าใส", "ทดสอบ กมล", "ทดสอบ หทัย", "ทดสอบ อิงอร", "ทดสอบ จิรายุ",
  "ทดสอบ ขวัญ", "ทดสอบ ลลิตา", "ทดสอบ มานพ", "ทดสอบ นภา", "ทดสอบ โอภาส",
  "ทดสอบ ปวีณา", "ทดสอบ รัฐ", "ทดสอบ สุดา", "ทดสอบ ธนา", "ทดสอบ อุษา",
];
const TOPICS = ["ประชุมทีม", "วางแผนงาน", "สัมภาษณ์", "อบรม", "ประชุมโครงการ", "ติดตามงาน"];

const BKK = 7 * 3600 * 1000;
const bkk = (y, m, d, h, min = 0) => new Date(Date.UTC(y, m - 1, d, h, min) - BKK);

const client = new pg.Client({ connectionString: url });
await client.connect();

if (process.argv.includes("--reset")) {
  await client.query(`DELETE FROM "Booking" WHERE title LIKE '[ทดสอบ]%'`);
  await client.query(`DELETE FROM "User" WHERE "lineUserId" LIKE 'synthetic-%'`);
}

const users = [];
for (let i = 0; i < NAMES.length; i++) {
  const id = `synthetic-user-${i + 1}`;
  await client.query(
    `INSERT INTO "User"(id, "lineUserId", "displayName", role) VALUES ($1,$2,$3,$4)
     ON CONFLICT (id) DO NOTHING`,
    [id, `synthetic-${i + 1}`, NAMES[i], i === 0 ? "ADMIN" : "USER"],
  );
  // A few heavy users, a long tail of occasional ones.
  users.push({ id, weight: i < 4 ? 6 : i < 10 ? 2 : 1, early: i % 3 === 0 });
}
const weighted = users.flatMap((u) => Array(u.weight).fill(u));

// The real system went live in July 2026, so the synthetic year does too.
const busy = new Map(); // day key -> [startMin, endMin][]
let made = 0;
const start = bkk(2026, 7, 7, 0);
const end = bkk(2027, 1, 10, 0);
for (let t = start.getTime(); t < end.getTime(); t += 24 * 3600 * 1000) {
  const day = new Date(t + BKK);
  const dow = day.getUTCDay();
  const month = day.getUTCMonth() + 1;
  let perDay = dow === 0 || dow === 6 ? (rand() < 0.3 ? 1 : 0) : 1 + Math.floor(rand() * 4);
  if (month === 11) perDay += 1; // a busier November
  for (let k = 0; k < perDay; k++) {
    const user = pick(weighted);
    const hour = user.early && rand() < 0.7 ? 8 + Math.floor(rand() * 2) : 9 + Math.floor(rand() * 8);
    const startMin = hour * 60 + (rand() < 0.5 ? 0 : 30);
    const dur = pick([30, 60, 60, 60, 90, 120, 120, 180, 240]);
    const endMin = Math.min(startMin + dur, 23 * 60);
    const key = day.toISOString().slice(0, 10);
    const taken = busy.get(key) ?? [];
    if (taken.some(([a, b]) => startMin < b && endMin > a)) continue;
    taken.push([startMin, endMin]);
    busy.set(key, taken);
    const y = day.getUTCFullYear();
    const m = day.getUTCMonth() + 1;
    const d = day.getUTCDate();
    const s = bkk(y, m, d, 0, startMin);
    const e = bkk(y, m, d, 0, endMin);
    const lead = (1 + Math.floor(rand() * 10)) * 24 * 3600 * 1000 * (rand() < 0.3 ? 0.1 : 1);
    const created = new Date(Math.min(s.getTime() - Math.max(lead, 20 * 60 * 1000), Date.now()));
    const cancelled = rand() < 0.12;
    await client.query(
      `INSERT INTO "Booking"(id, title, "startTime", "endTime", status, "userId", "createdAt", "updatedAt", "cancelledAt", "cancelledBy")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9)`,
      [
        `synthetic-booking-${made + 1}`,
        `[ทดสอบ] ${pick(TOPICS)} #${made + 1}`,
        s,
        e,
        cancelled ? "CANCELLED" : "CONFIRMED",
        user.id,
        created,
        cancelled ? created : null,
        cancelled ? user.id : null,
      ],
    );
    made++;
  }
}
await client.end();
console.log(`synthetic users: ${users.length}, synthetic bookings: ${made}`);
