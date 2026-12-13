# การตั้งค่าการย้ายระบบ

ทุกค่าเป็น Environment Variable บน Vercel · เปลี่ยนค่าแล้วต้องกด **Redeploy** ถึงจะมีผล · เวลาที่ไม่มี offset อ่านเป็น Asia/Bangkok (+07:00)

## ตัวแปร

| ตัวแปร | ค่าเริ่มต้น | ใช้ที่ | ความหมาย |
|---|---|---|---|
| `BOOKING_BASE_PATH` | ว่าง | ทั้งคู่ | ว่าง = build โดเมนเดิม · `/booking` = build ritthiart.com · **ต้องมีทั้งตอน build และตอนรัน** (บน Vercel ตั้งครั้งเดียวก็ครอบทั้งสองช่วง) |
| `MIGRATION_ANNOUNCEMENT_AT` | `2026-12-13T00:00:00+07:00` | ทั้งคู่ | เริ่มแสดง Banner |
| `MIGRATION_CUTOVER_AT` | `2026-12-17T00:00:00+07:00` | ทั้งคู่ | เวลาย้ายระบบ |
| `MIGRATION_REDIRECT_AT` | `2027-01-03T00:00:00+07:00` | ทั้งคู่ | เริ่ม 301 |
| `MIGRATION_TARGET_URL` | `https://ritthiart.com/booking` | ทั้งคู่ | ปลายทาง ต้องเป็น https · ใช้ทำ canonical, sitemap, OG ด้วย |
| `MIGRATION_READY` | `false` | ทั้งคู่ | **เฉพาะคำว่า `true` เท่านั้น** ที่เปิด cutover/Wrapped/Promo · ค่าอื่น (`1`, `yes`, พิมพ์ผิด) = ไม่เปิด |
| `MIGRATION_MODE_OVERRIDE` | ว่าง | ทั้งคู่ | บังคับโหมด `NORMAL` / `ANNOUNCEMENT` / `MIGRATED` / `PERMANENT_REDIRECT` (ฉุกเฉิน) · 2 โหมดหลังยังต้องมี READY |
| `MIGRATION_PREVIEW_ENABLED` | ว่าง | staging | เปิด preview โหมดและหน้า `/migration-status` ให้ทุกคน · **ถูกปิดเสมอเมื่อ `VERCEL_ENV=production`** |
| `MIGRATION_PREVIEW_NOW` | ว่าง | staging | สมมติเวลา server (เช่น `2026-12-20T00:00`) · ไม่มีผลบน production |
| `AUTH_URL` | — | B | `https://ritthiart.com/booking/api/auth` (ใช้แทน `NEXTAUTH_URL`; ห้ามเป็น booking.kyuli.com) |
| `PROXY_SHARED_SECRET` | ว่าง | B | ค่าสุ่มยาว ตรงกับ secret ใน Worker · มีค่าแล้วคนที่เปิด `*.vercel.app` ตรง ๆ จะถูกส่งไป ritthiart.com |
| `WRAPPED_ORG_PUBLIC` | ว่าง | B | `true` = Wrapped ภาพรวมเปิดให้คนทั่วไป + เข้า sitemap + เปิดปุ่มดาวน์โหลดหรือแชร์การ์ดองค์กร · ต้องได้รับอนุญาตก่อน (ถ้ายังไม่ตั้ง ลิงก์ที่แชร์จาก Wrapped ส่วนตัวจะชี้ไปหน้า `/booking`) |
| `REMINDERS_CRON_ENABLED` | ว่าง (= เปิด) | ทั้งคู่ | `false` = cron แจ้งเตือนของ project นี้ไม่ทำอะไร · ตั้งใน project ที่ไม่ใช่ตัวหลัก (ถึงไม่ตั้ง การส่งซ้ำก็เกิดไม่ได้อยู่แล้ว) |
| `WRAPPED_PROMO_UNTIL` | `2027-01-31T23:59:59+07:00` | B | วันสุดท้ายของการ์ด Wrapped บนหน้าปฏิทิน |

ตัวแปรเดิม (`DATABASE_URL`, `DIRECT_URL`, `LINE_*`, `CRON_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`, `STAFF_EMAILS`, `AUTH_SECRET`/`NEXTAUTH_SECRET`) ใช้เหมือนเดิม project B ใช้ **ฐานข้อมูลเดียวกับ A**

## ตรรกะเลือกโหมด (`src/lib/migration/mode.ts`)

1. preview (เฉพาะ staging หรือ ADMIN) หรือ override ชนะตารางเวลา — แต่ `MIGRATED`/`PERMANENT_REDIRECT` ต้องมี READY มิฉะนั้นได้ `ANNOUNCEMENT`
2. ก่อน announcement → `NORMAL`
3. ก่อน cutover → `ANNOUNCEMENT`
4. ถึง cutover แต่ไม่ READY → `ANNOUNCEMENT` (ข้อความ “เร็ว ๆ นี้”)
5. ก่อน redirect → `MIGRATED`
6. หลังจากนั้น → `PERMANENT_REDIRECT`

ถ้าลำดับเวลาผิด (เช่น cutover ก่อน announcement) ระบบใช้ตารางเวลาเริ่มต้นทั้งชุดและแสดงคำเตือนในหน้า `/migration-status`

## ดูสถานะ / preview โดยไม่ต้องเปลี่ยนเวลาจริง

- `/<base>/migration-status` — เวลา server, โหมดตามตาราง, โหมดที่เบราว์เซอร์นี้เห็น, ค่า READY/override และปุ่ม preview (cookie 1 ชั่วโมง เฉพาะเบราว์เซอร์นั้น)
- production: เข้าได้เฉพาะ session ADMIN (คนอื่นได้ 404) · staging/dev: ตั้ง `MIGRATION_PREVIEW_ENABLED=true`
- dev: `MIGRATION_PREVIEW_NOW=2026-12-17T00:00 npm run dev` เพื่อดูวันไหนก็ได้

## Cache

- ทุกหน้าที่ขึ้นกับโหมดเป็น dynamic (อ่าน header จาก proxy) ไม่มีการ prerender ค้างโหมดเก่า
- redirect 307 และ rewrite ใส่ `Cache-Control: private, no-store` · API ใส่ `private, no-store` + `X-Robots-Tag: noindex`
- 301 ไม่ใส่ no-store โดยตั้งใจ (ช่วงถาวร)
