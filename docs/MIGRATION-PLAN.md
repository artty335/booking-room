# แผนย้ายระบบจองห้องประชุม → ritthiart.com/booking

สถานะ ณ 13 ธ.ค. 2569 · branch `feat/ritthiart-migration` (ยังไม่ push / ไม่ merge / ไม่ deploy)

## 1. สิ่งที่ตรวจพบจากของจริง (audit)

| หัวข้อ | สิ่งที่พบ |
|---|---|
| Repo | `artty335/booking-room` (public) · Next.js 16.2.10 App Router · MUI 9 · Prisma 7 + `@prisma/adapter-pg` · next-auth 5 beta (LINE) |
| Hosting | Vercel · deploy production อัตโนมัติเมื่อ push `main` · **มี Vercel project 2 ตัวผูก repo นี้** (`booking-room`, `booking-room-e6e9`) ทั้งคู่ deploy `main` |
| โดเมนเดิม | `booking.kyuli.com` → CNAME ไป Vercel · kyuli.com จดกับ Cloudflare Registrar **หมดอายุ 2027-03-23** (whois 13 ธ.ค. 2569) |
| ฐานข้อมูล | PostgreSQL (README ระบุ Neon) · ตาราง `User`, `Booking` · กันจองซ้อนด้วย `EXCLUDE USING gist` |
| Auth | LINE Login ผ่าน Auth.js, session แบบ JWT ใน cookie, role `USER`/`ADMIN` |
| สิทธิ์ | เจ้าของการจองหรือ ADMIN เท่านั้นที่แก้/ยกเลิกได้ (ตรวจฝั่ง server) |
| แจ้งเตือน | LINE push (จอง/ยกเลิก/เตือนเช้าวันประชุม) + อีเมลเจ้าหน้าที่ผ่าน Resend (ไม่บังคับ) |
| Cron | `vercel.json` ยิง `/api/cron/reminders` ทุกวัน 07:00 น. |
| หน้าที่มี | `/` (ปฏิทิน ต้อง login), `/login` — **ไม่มี** register, dashboard แยก, history |
| เทสต์เดิม | ไม่มีเลย |
| ritthiart.com | repo `artty335/whoami` (Next.js บน CT100 ผ่าน Cloudflare Tunnel) + Worker สำรองตอนไฟดับบน route `ritthiart.com/*` · **ใช้ next-auth ของตัวเองบนโดเมนเดียวกัน** (เสี่ยง cookie ชน) |

URL/ค่าที่เขียนตายตัวในโค้ดเดิม: `fetch("/api/bookings")`, รูป `/205.png`, `redirect("/")`, `signOut({redirectTo:"/login"})` ฝั่ง client (สมมติว่า Auth.js อยู่ที่ `/api/auth`), โลโก้ในอีเมลจาก `NEXTAUTH_URL + /205.png`, cron path — แก้ทั้งหมดให้รองรับ base path แล้ว

## 2. สถาปัตยกรรม

**ก่อน**

```
ผู้ใช้ ─▶ booking.kyuli.com ─▶ Vercel (booking-room / booking-room-e6e9) ─▶ Postgres
```

**หลัง** — repo เดียว ฐานข้อมูลเดียว build 2 แบบ

```
ผู้ใช้ ─▶ booking.kyuli.com ───────────────▶ Vercel project A (BOOKING_BASE_PATH ว่าง = "legacy")  ─┐
ผู้ใช้ ─▶ ritthiart.com/booking/* ─▶ CF Worker ─▶ Vercel project B (BOOKING_BASE_PATH=/booking)     ─┼─▶ Postgres เดิม (source of truth เดียว)
ผู้ใช้ ─▶ ritthiart.com/* (อื่น ๆ) ─▶ CT100 whoami (ไม่แตะ)                                           ─┘
```

ทำไมแบบนี้
- **ไม่มีการคัดลอกฐานข้อมูล** ทั้งสองที่อ่าน/เขียนฐานเดียวกัน ข้อมูลไม่แยกกันและไม่ต้องทำ sync
- โดเมนเดิมไม่เปลี่ยนอะไรจนถึงวัน cutover: URL เดิม, LINE callback เดิม, cookie เดิม (คนที่ login ค้างไว้ไม่หลุด)
- ทดลองแล้วว่า Next 16 ไม่รัน proxy กับ path นอก basePath และไม่ยอม rewrite ภายในแบบ `basePath:false` — build เดียวจึงทำ redirect ถาวรแบบ hop เดียวบนโดเมนเดิมไม่ได้ build 2 แบบตอบโจทย์ “ไม่มี redirect chain”
- `ritthiart.com/booking` วิ่งผ่าน Cloudflare Worker ตรงไป Vercel จึงไม่ขึ้นกับ CT100 (ไฟดับที่ห้อง server ไม่ทำให้ระบบจองล่ม) และ route ที่เจาะจงกว่าจะชนะ Worker สำรองเดิมบน `ritthiart.com/*`
- cookie ของ build ใหม่ใช้ชื่อ `rbk.*` และ `Path=/booking` จึงไม่ชนกับ next-auth ของ whoami (ทดสอบใน E2E แล้ว)

## 3. ลำดับเวลา (Asia/Bangkok, ตัดสินจากเวลา server)

| ช่วง | โหมดบนโดเมนเดิม | เว็บใหม่ |
|---|---|---|
| ก่อน 13 ธ.ค. 2569 00:00 | `NORMAL` ระบบเดิมทุกอย่าง | ยังไม่เปิด (Worker ยังไม่ deploy) |
| 13 ธ.ค. 00:00 – ก่อน 17 ธ.ค. | `ANNOUNCEMENT` Banner บน layout เดิม ระบบใช้งานปกติ | เปิดทดสอบได้ถ้าเจ้าของพร้อม |
| 17 ธ.ค. 00:00 ถ้า `MIGRATION_READY=true` | `MIGRATED` หน้าแรก = หน้า “เราย้ายบ้านใหม่แล้ว!”, ลิงก์อื่น 307 ไป URL ใหม่ที่ตรงกัน, API เขียนข้อมูลตอบ 410 | ใช้งานจริง + Wrapped + Promo |
| 17 ธ.ค. แต่ `MIGRATION_READY` ยังไม่ true | คงเป็น `ANNOUNCEMENT` (ข้อความเปลี่ยนเป็น “เร็ว ๆ นี้”) ระบบเดิมใช้ต่อได้ | Wrapped/Promo ยังปิด |
| 3 ม.ค. 2570 00:00 | `PERMANENT_REDIRECT` 301 hop เดียว | ใช้งานจริง |

## 4. URL mapping

| เดิม (booking.kyuli.com) | ใหม่ (ritthiart.com/booking) |
|---|---|
| `/` | `/booking` (หน้า public; คนที่ login แล้วเห็นปุ่ม “ไปที่ปฏิทินการจอง”) |
| `/login` | `/booking/login` |
| `/calendar` | `/booking/calendar` (ปฏิทินเดิมทั้งหน้า) |
| `/recap/2026`, `/recap/2026/me` | `/booking/recap/2026`, `/booking/recap/2026/me` |
| `/205.png`, `/favicon.ico` | `/booking/205.png`, `/booking/favicon.ico` |
| path อื่นที่ไม่มีคู่ | `/booking` (ดีกว่า 404) |
| `/api/*` | **ไม่ redirect** — ตอบ 410 พร้อม `movedTo` (ไม่พา `code`/token ข้ามโดเมน) |

query string: เก็บเฉพาะ `utm_*` (ไม่เกิน 5 ตัว) ตัด `code`, `state`, `callbackUrl`, token ฯลฯ ทิ้ง
ไม่สร้าง `/register`, `/dashboard`, `/history` เพราะระบบเดิมไม่มี — ปฏิทินคือหน้าทำงานหลัก

## 5. ความเสี่ยง

| ความเสี่ยง | ระดับ | จัดการ |
|---|---|---|
| kyuli.com หมดอายุ 2027-03-23 | ต่ำ | หลังวันเริ่ม 301 ยังมีเวลา ~11 สัปดาห์ ถ้าอยากรักษา backlink/SEO แนะนำต่ออายุอย่างน้อย 1 ปี (Cloudflare Registrar ต่อได้ใน dashboard) ถ้าไม่ต่อ ระบบใหม่ไม่ได้รับผลกระทบ |
| Vercel project 2 ตัวรัน cron พร้อมกันอยู่แล้ววันนี้ | กลาง | cron ใหม่ “จองสิทธิ์ก่อนส่ง” ด้วย `updateMany … where reminderSentAt IS NULL` ส่งซ้ำไม่ได้แม้รันพร้อมกัน |
| Prisma 7 + adapter-pg เลื่อนเวลา `TIMESTAMPTZ` ถ้า session timezone ของ DB ไม่ใช่ UTC | กลาง | Neon ใช้ GMT เป็นค่าเริ่มต้น ระบบเดิมใช้ค่าเดียวกันอยู่แล้ว ให้ตรวจ `SHOW timezone;` (อ่านอย่างเดียว) ก่อน cutover |
| ยังไม่ได้ดูข้อมูลจริง (ไม่มีสิทธิ์เข้า DB production) | กลาง | Wrapped คำนวณจาก DB ตอนเปิดหน้า ไม่มีตัวเลขฝัง ต้องตรวจด้วยบัญชี ADMIN บน project B ก่อนตั้ง READY |
| 301 ถูก browser cache ถาวร | ต่ำ | ช่วง MIGRATED ใช้ 307 เท่านั้น 301 เริ่ม 3 ม.ค. หลังผ่านช่วงใช้งานจริงแล้ว |

ดูขั้นตอนลงมือที่ `DEPLOYMENT-GUIDE.md`, การตั้งค่าที่ `MIGRATION-CONFIG.md`, การถอยกลับที่ `ROLLBACK-PLAN.md`
