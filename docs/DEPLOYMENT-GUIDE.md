# Deployment Guide

> ทุกขั้นตอนในหน้านี้กระทบระบบจริง ต้องให้เจ้าของระบบอนุมัติและเป็นผู้ลงมือหรือสั่งให้ลงมือ
> branch `feat/ritthiart-migration` ยังไม่ถูก push หรือ merge

## สิ่งที่ต้องรู้ก่อน

- push หรือ merge เข้า `main` = Vercel deploy production ทันทีให้ **ทั้ง** `booking-room` และ `booking-room-e6e9`
- release นี้ **ไม่มี database migration** เพราะ schema ไม่เปลี่ยน
- ถ้าไม่ตั้ง env อะไรเพิ่มเลย ผลของการ merge มีแค่นี้ ระบบเดิมใช้งานได้เหมือนเดิมทุกอย่าง
  - **โดเมนเดิม:** Banner ขึ้นเองตอน 13 ธ.ค. 00:00 และ**จะไม่ย้ายระบบเอง** เพราะ `MIGRATION_READY` เป็น false
  - **หน้าตาระบบเดิม:** ธีมเปลี่ยนเป็นโทน Ritthiart และหน้าปฏิทินย้ายไปอยู่ที่ `/calendar` แต่ `/` ยังแสดงปฏิทินเหมือนเดิม

## A. ก่อน 13 ธ.ค. 2569 — Phase 1 (Banner)

1. [x] merge เข้า `main` และ deploy แล้ว 13 ธ.ค. (Banner ขึ้นทันทีตามตารางใหม่)
2. [ ] หลัง deploy ให้เปิด `https://booking.kyuli.com/` แล้วลอง login, จอง และยกเลิกด้วยบัญชีจริงหนึ่งรอบ
3. [ ] login ด้วยบัญชี ADMIN แล้วเปิด `https://booking.kyuli.com/migration-status`
   - [ ] โหมดต้องเป็น `NORMAL`
   - [ ] กด preview `ANNOUNCEMENT` แล้วดู Banner
   - [ ] กด “ล้าง preview”
4. [ ] ตรวจว่า project ไหนถือโดเมน `booking.kyuli.com` แล้วตัดสินใจว่าอีก project หนึ่งจะใช้เป็น project B หรือจะลบทิ้ง

## B. ก่อน 17 ธ.ค. 2569 — เตรียมเว็บใหม่

1. [ ] **สำรองฐานข้อมูล:** สร้าง Neon branch หรือ snapshot ชื่อ `pre-ritthiart-2026-12-16` และจดเวลาไว้
2. [ ] **ตรวจ timezone ของ DB แบบอ่านอย่างเดียว:** รัน `SHOW timezone;` ค่าที่ได้ควรเป็น `GMT` หรือ `UTC`
3. [ ] **Vercel project B:** ใช้ `booking-room-e6e9` ถ้าว่าง หรือ import repo เดิมเป็น project ใหม่ แล้วตั้ง env (Production) ดังนี้
   - คัดลอกจาก project A: `DATABASE_URL`, `DIRECT_URL`, `LINE_LOGIN_CLIENT_ID`, `LINE_LOGIN_CLIENT_SECRET`, `LINE_MESSAGING_CHANNEL_ACCESS_TOKEN`, `CRON_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`, `STAFF_EMAILS`
   - `AUTH_SECRET`: ค่าสุ่มใหม่ (`openssl rand -base64 32`)
   - `BOOKING_BASE_PATH=/booking`
   - `AUTH_URL=https://ritthiart.com/booking/api/auth` และ**ลบ `NEXTAUTH_URL` ที่ชี้ booking.kyuli.com ออก ถ้าคัดลอกติดมา**
   - `PROXY_SHARED_SECRET`: ค่าสุ่มยาว
   - ยังไม่ต้องตั้ง `MIGRATION_READY`
   - ตั้ง `REMINDERS_CRON_ENABLED=false` ใน project ที่จะไม่ใช้ส่งแจ้งเตือน (แนะนำให้ project A ส่งต่อไปจนวันที่ปลดโดเมนเดิม แล้วสลับมาที่ B)
   - `UPSTREAM_ORIGIN` ของ Worker ให้ใช้ **production domain ของ project** (`<project>.vercel.app`) ห้ามใช้ URL ของ deployment รายตัว เพราะจะถูก Deployment Protection บล็อก
   - deploy แล้วจด URL production ของ project นี้ เช่น `https://booking-room-xxxx.vercel.app`
4. [ ] **LINE Developers Console:** ที่ LINE Login channel เดิม หัวข้อ Callback URL ให้**เพิ่ม** `https://ritthiart.com/booking/api/auth/callback/line` และเก็บของเดิมไว้
5. [ ] **Cloudflare Worker:**
   - แก้ `deploy/cloudflare-booking-proxy/wrangler.toml` ให้ `UPSTREAM_ORIGIN` เป็น URL ของ project B
   - รันคำสั่ง
     ```bash
     cd deploy/cloudflare-booking-proxy
     npx wrangler@4 login            # ถ้า token หมดอายุ
     npx wrangler@4 secret put PROXY_SHARED_SECRET   # ค่าเดียวกับบน Vercel B
     npx wrangler@4 deploy
     ```
6. [ ] **ตรวจเว็บใหม่ด้วยบัญชีจริง** (ดู `VERIFICATION-CHECKLISTS.md` B ด้วย):
   - [ ] `https://ritthiart.com/booking` ขึ้นหน้า landing
   - [ ] กด login ด้วย LINE ได้ แล้วไปที่ `/booking/calendar` เห็นการจองเดิมครบ
   - [ ] ลองจองแล้วยกเลิก 1 รายการ และได้ข้อความ LINE
   - [ ] หน้า ritthiart.com อื่น ๆ ยังปกติ และ login ของ whoami ไม่หลุด
   - [ ] `https://<project-B>.vercel.app/booking` ถูกส่งไปที่ ritthiart.com
7. [ ] **ตรวจ Wrapped บนข้อมูลจริงในฐานะ ADMIN:** ทำตาม `VERIFICATION-CHECKLISTS.md` A (มี SQL อ่านอย่างเดียวให้แล้ว) และต้อง**ไม่มี**ป้าย "ข้อมูลทดสอบ" หรือ "เวลาจำลอง" บนหน้าจอ
8. [ ] **(ไม่บังคับ) ทดสอบ staging:** สร้าง Preview deployment ที่ตั้ง `MIGRATION_PREVIEW_ENABLED=true` และ `MIGRATION_PREVIEW_NOW=2026-12-17T00:00` เพื่อดูทุกโหมดโดยไม่ต้องรอเวลาจริง
9. [ ] **อนุมัติย้าย:** ตั้ง `MIGRATION_READY=true` ใน**ทั้ง project A และ B** แล้ว Redeploy ทั้งคู่ ทำก่อนเที่ยงคืนวันที่ 20 ได้เลย เพราะระบบจะสลับเองตรงเวลา
10. [ ] เปิด `/migration-status` บนทั้งสองที่ ต้องเห็น `MIGRATION_READY: true` และเวลา cutover ถูกต้อง

## C. วันที่ 17 ธ.ค. หลังเที่ยงคืน

- [ ] เปิด `https://booking.kyuli.com/` ต้องเห็นหน้า “เราย้ายบ้านใหม่แล้ว!” และปุ่มต้องพาไป ritthiart.com/booking
- [ ] เปิด `https://booking.kyuli.com/login` ต้องได้ 307 ไป `https://ritthiart.com/booking/login`
- [ ] หน้าปฏิทินบน ritthiart.com ต้องมีการ์ด “2026 Wrapped is here!”
- [ ] เช้าวันถัดไปตรวจว่าแจ้งเตือน LINE 07:00 ส่งมาครั้งเดียว (ดู log ของ cron ใน Vercel)

## D. ritthiart.com (repo whoami) — ทำเมื่อสะดวก

ดูรายละเอียดใน `SEO-STRATEGY.md` หัวข้อ “งานฝั่ง ritthiart.com” ได้แก่ sitemap/robots, ลิงก์ภายใน และส่ง URL ให้ Search Console

## E. 3 ม.ค. 2570

ระบบเปลี่ยนเป็น 301 เอง ให้ตรวจว่า `curl -I https://booking.kyuli.com/calendar` ได้ `301` และ `location: https://ritthiart.com/booking/calendar`

## การเฝ้าดู

- Vercel → project B → Logs (ดูเฉพาะ 5xx) และ Cron
- Cloudflare → Workers → `ritthiart-booking-proxy` → Metrics และ errors
- ถ้าต้องการ แนะนำเปิด Cloudflare WAF rate-limit บน `ritthiart.com/booking/api/*`
