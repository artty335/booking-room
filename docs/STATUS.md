# STATUS — Meeting Booking Migration & 2026 Wrapped

อัปเดต 13 ธ.ค. 2569 · **deploy production แล้ว** (booking.kyuli.com) ตามคำสั่งเจ้าของ · ยังไม่มีการแก้ข้อมูล production หรือเปิด `MIGRATION_READY`
**ตารางใหม่ (เจ้าของสั่ง 13 ธ.ค.): Banner เริ่ม 13 ธ.ค. · ย้ายระบบ 17 ธ.ค. 00:00 · 301 วันที่ 3 ม.ค. 2570**

## สถานะรวม: **GO WITH LIMITATIONS**

| ส่วน | สถานะ | เหตุผล |
|---|---|---|
| Phase 1 Banner (13 ธ.ค.) | **GO** เมื่อได้รับอนุมัติให้ merge | ทำงานเองตามเวลา server · ไม่ต้องตั้ง env เพิ่ม · URL, LINE callback และ cookie บนโดเมนเดิมไม่เปลี่ยน (มี E2E ยืนยัน) |
| Phase 2 Cutover (17 ธ.ค.) | **รอเจ้าของ** | โค้ดพร้อม · ต้องสร้าง Vercel project B, เพิ่ม LINE callback, deploy Worker และ**ตรวจตัวเลขกับฐานข้อมูลจริง** (`VERIFICATION-CHECKLISTS.md` A) |
| Phase 3 301 (3 ม.ค.) | **GO** หลัง Phase 2 | อัตโนมัติ, hop เดียว |
| SEO landing | **GO** | — |
| 2026 Wrapped | **GO WITH LIMITATIONS** | เหลือ 2 อย่าง: ตรวจกับข้อมูลจริง และตรวจบนมือถือจริง (`VERIFICATION-CHECKLISTS.md` B) |

## หลักฐานรอบนี้

| เรื่อง | ผล |
|---|---|
| Unit (Vitest) | **64 passed / 0 failed / 0 skipped** |
| E2E (Playwright, production build 2 แบบ + proxy เดียวกับ Worker) | **69 passed / 0 failed / 0 skipped** — migration 19 · booking 13 · security 12 · wrapped 17 · seo 8 (มือถือ 6) |
| tsc / ESLint | ผ่าน / 0 ปัญหา |
| Frame rate (Chrome ปลดเพดาน vsync) | Wrapped ภาพรวม 12 วินาที: **144 fps** (desktop), **152 fps** (390×844, CPU ช้าลง 4 เท่า), p95 17.7 ms, เฟรม >50 ms = 0 · แบบมีเพดานของเครื่องนี้ = 30 fps ตลอด |
| JS ที่โหลด (gzip) | landing 178 KB · ปฏิทิน 238 KB (ไม่มี GSAP) · Wrapped 235 KB |
| ภาพก่อน/หลัง | `docs/screenshots/before-after.jpg` |
| ภาพรอบนี้ | `refined-org-mobile.jpg`, `refined-personal-mobile.jpg`, `refined-desktop.jpg`, `personality-reveal-frames.jpg` |
| วิดีโอ (ไม่ commit, 29 MB) | `docs/media/org-mobile.webm`, `personal-mobile.webm`, `org-desktop.webm` — อัดจาก production build กับ**ข้อมูลจำลอง** |

## บั๊กสำคัญที่รอบนี้เจอและแก้

**LINE login บน ritthiart.com/booking จะพังทุกครั้ง:** route handler ของ Auth.js ได้ URL ที่ไม่มี `/booking` อยู่ข้างหน้า และตอบ callback ของ LINE ทุกครั้งด้วย `400 UnknownAction` E2E รอบก่อนตรวจแค่ขาไปถึง LINE จึงไม่เจอ ตอนนี้แก้แล้วใน `src/app/api/auth/[...nextauth]/route.ts` และมี E2E ใหม่ที่ยิงเส้นทาง callback ทั้งบน build ใหม่และโดเมนเดิม

## สิ่งที่เปลี่ยนในรอบเกลานี้ (สรุป)

- **ภาพและ motion:**
  - มือถือ: ข้อความยึดไว้ด้านล่าง กราฟใหญ่ขึ้น ตัวเลข 24vmin
  - camera push-in ต่อเนื่องข้ามฉาก, ตัวเลขฉากขนาดใหญ่เป็นพื้นผิว, การเปลี่ยนรูปของจุดมีจังหวะง้างก่อนพุ่งและเลยแล้วเด้งกลับ (`back.inOut`)
  - หัวข้อแบบ kinetic (ภาษาไทยตัดเป็นคำ), ตัวเลขเด้งรับตอนนับเสร็จ (ค่าตัวเลขไม่เคยเกินจริง), คำต่าง ๆ บินออกตอนจบฉาก
  - เปิดเผยฉายา: จุดรวมตัว → แสงวาบ → คลื่นกระแทก → MorphSVG → รังสี → ชื่อหล่นแบบเด้ง → ท่าประจำของแต่ละฉายา
  - ฉากสรุปใหม่และการ์ดแชร์ใหม่ (ใช้ "2026" แบบจุด, สัญลักษณ์ฉายา, กราฟจากบล็อก)
  - ปิดตัวบ่งชี้ dev
- **ข้อมูล:**
  - ถ้อยคำทั้งหมดอิง "การจอง" ไม่ใช่ "การประชุมที่เกิดขึ้น" เช่น "วันที่มีการจองห้องประชุม" และหมายเหตุว่าไม่มีเช็กอิน
  - ป้าย "ข้อมูลทดสอบ / เวลาจำลอง" ขึ้นบนจอเองเมื่อเป็นข้อมูล seed/fixture หรือเวลาจำลอง
  - การ์ดแชร์สร้างจากฟังก์ชันเดียวกับฉาก (มีเทสต์ยืนยันว่าตัวเลขตรงกัน)
  - สถิติองค์กรไม่มีปุ่มดาวน์โหลดหรือแชร์จนกว่าจะตั้ง `WRAPPED_ORG_PUBLIC=true`
- **Hardening:**
  - CSP ใช้ nonce ต่อ request + `strict-dynamic` (ไม่มี `unsafe-inline` หรือ `unsafe-eval` ใน script-src)
  - Worker ไม่ cache คำตอบที่เป็น dynamic และบังคับ `private, no-store`
  - `REMINDERS_CRON_ENABLED=false` ปิด cron ใน project ที่ไม่ใช้ได้ และมี E2E ยิง cron พร้อมกัน 4 ครั้งจาก 3 build แล้วส่งแค่ครั้งเดียวต่อการจอง
  - error จาก LINE กลับมาที่หน้า login ของระบบเอง
  - E2E ยืนยันว่า cache ของผู้ใช้สองคนไม่ปนกัน

## รอเจ้าของระบบอนุมัติหรือตัดสินใจ

1. merge `feat/ritthiart-migration` → `main` (= deploy production ทั้ง 2 Vercel project) ภายใน 15 ธ.ค. เพื่อให้ Banner ขึ้นวันที่ 16
2. project B: ใช้ `booking-room-e6e9` หรือสร้างใหม่ · ตั้ง `REMINDERS_CRON_ENABLED=false` ใน project ที่ไม่ใช่ตัวหลัก
3. เพิ่ม LINE callback `https://ritthiart.com/booking/api/auth/callback/line`
4. deploy Cloudflare Worker (`deploy/cloudflare-booking-proxy`)
5. ทำ `VERIFICATION-CHECKLISTS.md` A (DB) และ B (มือถือจริง) แล้วตั้ง `MIGRATION_READY=true` ทั้ง A และ B
6. เปิด Wrapped ภาพรวมให้คนทั่วไปดูได้ไหม (`WRAPPED_ORG_PUBLIC`)
7. ต่ออายุ kyuli.com หลัง 2027-03-23 ไหม
8. แก้ robots/sitemap/ลิงก์ใน repo whoami

## Checklist ก่อน 17 ธ.ค. 2569

- [x] merge + deploy (13 ธ.ค.) — [ ] ลองระบบเดิมบน booking.kyuli.com ด้วยบัญชีจริง (login / จอง / ยกเลิก)
- [ ] Neon snapshot `pre-ritthiart-2026-12-16` · `SHOW timezone;` = GMT/UTC
- [ ] Vercel project B + env (`BOOKING_BASE_PATH=/booking`, `AUTH_URL`, `PROXY_SHARED_SECRET`, ค่าเดิม) · `REMINDERS_CRON_ENABLED=false` ใน project ที่ไม่ใช้
- [ ] LINE callback ใหม่ · deploy Worker + secret
- [ ] **login ด้วย LINE จนครบวงบน ritthiart.com/booking** แล้วจอง/ยกเลิก ได้ข้อความ LINE
- [ ] `VERIFICATION-CHECKLISTS.md` A: ตัวเลข Wrapped = SQL
- [ ] `VERIFICATION-CHECKLISTS.md` B: มือถือจริง 2 เครื่อง + LINE in-app browser
- [ ] `MIGRATION_READY=true` (A และ B) → redeploy → `/migration-status` ทั้งสองที่

## ปัญหาที่ยังค้าง

| # | เรื่อง | ระดับ |
|---|---|---|
| 1 | ตัวเลข Wrapped กับข้อมูลจริงยังไม่ได้ตรวจ (ไม่มีสิทธิ์เข้า DB) | กลาง — เป็นตัวกันก่อนตั้ง READY |
| 2 | มือถือจริงยังไม่ได้ทดสอบ (ตัวเลข fps มาจาก Chrome บน Mac แม้จะจำลอง CPU ช้าลงแล้ว แต่ GPU ของมือถือต่างกัน) | กลาง |
| 3 | LINE login ครบวงยังไม่ได้ลองกับ channel จริง (ทดสอบได้แค่เส้นทางของ redirect/callback) | กลาง — อยู่ใน checklist ข้อแรก |
| 4 | ดาวน์โหลดรูปใน LINE in-app browser อาจถูกจำกัด | ต่ำ — ยังใช้ปุ่มแชร์หรือคัดลอกลิงก์แทนได้ |
| 5 | ไม่มี rate limit ในแอป (แนะนำ Cloudflare WAF) | ต่ำ |
| 6 | style-src ยังต้องใช้ `'unsafe-inline'` (MUI) | ต่ำ |
| 7 | ไม่มีหน้า history, dashboard, register (ระบบเดิมไม่มี) | ตั้งใจ |

## เอกสาร

`MIGRATION-PLAN.md` · `MIGRATION-CONFIG.md` · `WRAPPED-ANALYTICS.md` · `WRAPPED-DESIGN.md` · `SEO-STRATEGY.md` · `SECURITY-REVIEW.md` · `TEST-REPORT.md` · `DEPLOYMENT-GUIDE.md` · `ROLLBACK-PLAN.md` · `VERIFICATION-CHECKLISTS.md`
