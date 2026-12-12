# STATUS — Meeting Booking Migration & 2026 Wrapped

อัปเดต 13 ธ.ค. 2569 · branch `feat/ritthiart-migration` (commit ในเครื่อง ยังไม่ push)

## สถานะรวม: **GO WITH LIMITATIONS**

| ส่วน | สถานะ | เหตุผล |
|---|---|---|
| Phase 1 Banner (16 ธ.ค.) | **GO** เมื่อได้รับอนุมัติให้ merge | ทำงานเองตามเวลา server · E2E ครอบคลุม · ไม่ต้องตั้ง env เพิ่ม · ระบบเดิมไม่เปลี่ยน URL, LINE callback หรือ cookie |
| Phase 2 Cutover (20 ธ.ค.) | **รอเจ้าของ** | โค้ดพร้อมและทดสอบแล้ว แต่ยังขาดงานโครงสร้างที่ต้องได้รับอนุญาต: Vercel project B, LINE callback, Cloudflare Worker และตรวจตัวเลขจริง · ระบบมีตัวกันไว้แล้ว ถ้าไม่ตั้ง `MIGRATION_READY=true` จะไม่ย้าย |
| Phase 3 301 (3 ม.ค.) | **GO** หลัง Phase 2 | อัตโนมัติ hop เดียว · โดเมนหมดอายุ 2027-03-23 จึงไม่ชนกับกำหนดการ |
| SEO landing | **GO** | — |
| 2026 Wrapped | **GO WITH LIMITATIONS** | ยังไม่เห็นข้อมูลจริง, 60 FPS ยังไม่ยืนยัน (เครื่องทดสอบจำกัดไว้ 30 FPS), ยังไม่ได้ลองบนมือถือจริง |

หลักฐาน:
- unit 60/60, E2E 55/55 บน production build (`TEST-REPORT.md`)
- ภาพรีวิวใน `docs/screenshots/`
- ไม่มีการ deploy, push, เปลี่ยน DNS หรือแตะฐานข้อมูลจริง

## รอเจ้าของระบบอนุมัติ / ตัดสินใจ

1. merge `feat/ritthiart-migration` เข้า `main` (= deploy production ทั้ง 2 Vercel project)
2. จะใช้ `booking-room-e6e9` เป็น project B หรือสร้างใหม่
3. เพิ่ม LINE callback `https://ritthiart.com/booking/api/auth/callback/line`
4. deploy Cloudflare Worker บน route `ritthiart.com/booking*`
5. ตั้ง `MIGRATION_READY=true` (A และ B) หลังตรวจตัวเลข Wrapped กับข้อมูลจริง
6. เปิด Wrapped ภาพรวมเป็น public หรือไม่ (`WRAPPED_ORG_PUBLIC`) — ตอนนี้ต้อง login
7. ต่ออายุ kyuli.com หลัง 2027-03-23 หรือไม่ (เพื่อคง 301 และ backlink)
8. แก้ robots/sitemap/ลิงก์ใน repo whoami

## Checklist ก่อน 20 ธ.ค. 2569 (ฉบับย่อ — รายละเอียดใน DEPLOYMENT-GUIDE.md)

- [ ] merge + ตรวจระบบเดิมบน booking.kyuli.com (ภายใน 15 ธ.ค.)
- [ ] Neon snapshot `pre-ritthiart-2026-12-19`
- [ ] `SHOW timezone;` = GMT/UTC
- [ ] Vercel project B + env (`BOOKING_BASE_PATH=/booking`, `AUTH_URL`, `PROXY_SHARED_SECRET`, ค่าเดิมทั้งหมด)
- [ ] LINE callback ใหม่
- [ ] deploy Worker + ตั้ง secret
- [ ] login, จอง, ยกเลิก บน ritthiart.com/booking ด้วยบัญชีจริง และได้รับ LINE
- [ ] ADMIN ตรวจตัวเลข Wrapped เทียบกับ DB
- [ ] `MIGRATION_READY=true` ทั้ง A และ B แล้ว redeploy
- [ ] `/migration-status` ทั้งสองที่ ต้องได้ READY true และเวลาถูก

## ปัญหาที่ยังค้าง

| # | เรื่อง | ระดับ |
|---|---|---|
| 1 | ตัวเลข Wrapped บนข้อมูลจริงยังไม่ได้ตรวจ (ไม่มีสิทธิ์เข้า DB production) | กลาง |
| 2 | ยังไม่ได้ยืนยัน 60 FPS และยังไม่ได้ทดสอบบนมือถือจริง | กลาง |
| 3 | Vercel 2 project รัน cron ทั้งคู่ (มีตัวกันส่งซ้ำแล้ว แต่ควรเก็บ project ที่ไม่ใช้) | ต่ำ |
| 4 | ไม่มี rate limit ในแอป (แนะนำตั้ง Cloudflare WAF) | ต่ำ |
| 5 | CSP ยังไม่มี script-src | ต่ำ |
| 6 | ไม่มีหน้า history, dashboard, register เพราะระบบเดิมไม่มี | ตั้งใจ |
| 7 | ฉากปฏิทินแนวตั้งบนมือถือค่อนข้างผอม และฉากสุดท้ายบนจอเล็กแน่น | ต่ำ |

## เอกสาร

`MIGRATION-PLAN.md` · `MIGRATION-CONFIG.md` · `WRAPPED-ANALYTICS.md` · `WRAPPED-DESIGN.md` · `SEO-STRATEGY.md` · `SECURITY-REVIEW.md` · `TEST-REPORT.md` · `DEPLOYMENT-GUIDE.md` · `ROLLBACK-PLAN.md`
