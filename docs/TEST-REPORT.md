# Test Report

รันล่าสุด 13 ธ.ค. 2569 (รอบเกลา) บน MacBook (Chrome ระบบ ผ่าน Playwright) · ทุกตัวเลขในหน้านี้มาจากการรันจริง

## สรุป

| ชุด | Passed | Failed | Skipped | คำสั่ง |
|---|---|---|---|---|
| Unit (Vitest) | **64** | 0 | 0 | `npm test` |
| E2E (Playwright, production build 2 แบบ) | **69** | 0 | 0 | `npm run e2e:build && npm run e2e` |
| Type check (`tsc --noEmit`) | ผ่าน | — | — | |
| ESLint (`src`) | 0 error, 0 warning | — | — | |

E2E แยกตามไฟล์: migration 19 · booking 13 · security 12 · wrapped 17 · seo 8 (desktop 1440×900 จำนวน 63 · mobile 390×844 จำนวน 6)

## สภาพแวดล้อม E2E

ใช้ production build ทั้งหมด ไม่ได้รันกับ dev server

| พอร์ต | บทบาท |
|---|---|
| :3101 | build โดเมนเดิม, `MIGRATION_READY=false` |
| :3105 | build โดเมนเดิม, `MIGRATION_READY=true` |
| :3102 | build `/booking` ตั้ง `PROXY_SHARED_SECRET` ไว้ |
| :3104 | proxy ที่ใช้โค้ดชุดเดียวกับ Cloudflare Worker (`deploy/cloudflare-booking-proxy/src/proxy.ts`) ทำหน้าที่แทน ritthiart.com |
| :3106 | build `/booking` ที่ฐานข้อมูลเข้าไม่ได้ ใช้ทดสอบ error state และหน้าที่ต้องซ่อนบน production |

- **ฐานข้อมูล:** Postgres ในเครื่อง `booking_room_e2e` ถูกล้างและ seed ใหม่ทุกรอบด้วย fixture ตายตัว (`e2e/global-setup.ts`): alice มี 4 ยืนยัน + 1 ยกเลิก, bob มี 1, admin มี 0
- **การ login:** ไม่ได้เรียก LINE จริง เทสต์สร้าง session cookie ด้วย secret ของ E2E (`e2e/support/session.ts` ซึ่งโค้ดแอปไม่ import) ส่วนการกดปุ่ม LINE เทสต์จะดักคำขอที่ไปยัง `access.line.me` แล้วตรวจ `redirect_uri`

## ครอบคลุมอะไร

**Unit — ตารางเวลาการย้าย:** ก่อน 16 ธ.ค., ตรงเวลาเริ่ม Banner, ระหว่างช่วงประกาศ, 1 วินาทีก่อน cutover, ตรงเวลา cutover, cutover ทั้งที่ยังไม่ READY, override, rollback ด้วย override, 1 วินาทีก่อน/ตรงเวลา 301, วันที่ที่ไม่มี offset อ่านเป็นเวลาไทย, ค่าที่ผิดรูปแบบ, การปิด preview บน production, การแมป deep link + query, hop เดียว, `appPath`, `safeNextPath`

**Unit — analytics:** ดู `WRAPPED-ANALYTICS.md` (23 ข้อ)

**Unit — Worker:** เลือกเฉพาะ path `/booking*`, ส่งต่อ path + query + body, ลบ secret ที่ client ปลอมส่งมา, เขียน `Location` ใหม่ให้ชี้กลับ ritthiart.com, ตัด `Domain=` ออกจาก cookie

**E2E — การย้าย:**
- NORMAL: เว็บเดิมเหมือนเดิม, `/moved` ได้ 404
- ANNOUNCEMENT:
  - ข้อความครบ, ไม่ใช่สีแดง
  - ปิดได้และหลัง reload ยังปิดอยู่
  - ลิงก์ขึ้นเฉพาะเมื่อ READY
  - มี Banner บนปฏิทินและยังจองได้
- MIGRATED ทั้งที่ยังไม่ READY: ไม่ย้าย
- MIGRATED: หน้าย้ายบ้าน, 307 พร้อม no-store, API ได้ 410
- PERMANENT: 301 hop เดียว, เก็บ `utm_*`, ตัดค่าลับทิ้ง, auth callback ได้ 410
- rollback
- หน้าสถานะ: ซ่อน/แสดงตามสิทธิ์
- visual regression ของ Banner และหน้าย้ายบ้าน

**E2E — ระบบจอง (regression):**
- ปุ่ม LINE ส่ง `redirect_uri` ที่ถูกต้อง: เว็บใหม่ใช้ `/booking/api/auth/callback/line`, **โดเมนเดิมใช้ค่าเดิมไม่เปลี่ยน**
- cookie ถูก scope ไว้ที่ `/booking`
- หน้าส่วนตัวพาไป login พร้อม `next`
- เข้า upstream ตรงได้ 308
- cookie isolation
- จองผ่าน dialog, กันจองซ้อนได้ 409
- สิทธิ์ยกเลิก: bob ได้ 403, admin ได้ 200
- ยกเลิกจากหน้าจอได้
- 401/400, logout
- ปฏิทินบนโดเมนเดิม
- cron ทั้ง 2 path

**E2E — Wrapped:**
- ต้อง login
- ความเป็นส่วนตัว: HTML ไม่มีชื่อ, หัวข้อ หรือ id ของคนอื่น
- ตัวเลของค์กรตรงกับ fixture: 6 / 5 ยืนยัน / 1 ยกเลิก (17%) / พฤศจิกายน / 2 คน
- การควบคุม:
  - เล่นอัตโนมัติ
  - แตะขวา/ซ้าย, ปัด, คีย์บอร์ด
  - หยุดแล้ว progress หยุดจริงและไม่ข้ามฉาก, สลับแท็บแล้วหยุด
  - เล่นใหม่, ออก
  - reduced motion
- Wrapped ส่วนตัว:
  - alice ได้ฉายา Early Bird พร้อมเหตุผล “4 จาก 4”
  - bob ไม่มีฉายาและมีแค่ 5 ฉาก
- การ์ดแชร์: PNG 1080×1920 / 1080×1080 / 1200×630, คัดลอกลิงก์ได้ลิงก์ภาพรวมองค์กร
- การ์ด Promo ปิดได้ถาวร
- ฐานข้อมูลล่มแล้วขึ้นหน้า error ที่อ่านเข้าใจได้
- หน้าปฏิทินไม่โหลด GSAP

**E2E — SEO:** title/description/canonical/robots/OG/JSON-LD, H1 เดียว, `lang="th"`, alt ครบ, CTA, sitemap มีเฉพาะหน้า public, หน้า private ตั้ง noindex, visual ของ landing ทั้ง desktop และ mobile

**E2E — security (เพิ่มในรอบเกลา):**
- CSP: 4 หน้า ไม่มี `securitypolicyviolation` และทุก `<script>` ใน HTML มี nonce ตรงกับ header
- nonce เปลี่ยนทุก request, โดเมนเดิมก็ใช้ policy เดียวกัน
- cache isolation: alice กับ bob เห็นเฉพาะของตัวเอง, header เป็น `private`/`no-store`
- เส้นทาง callback ของ LINE ทั้งบน build ใหม่และโดเมนเดิม, หน้า error แสดงข้อความที่อ่านเข้าใจได้
- cron: 4 ครั้งพร้อมกันจาก 3 build ส่งการจองละครั้งเดียว

**Unit — share card (เพิ่ม):** ตัวเลขบนการ์ด = ตัวเลขในฉาก (รวม = ยืนยัน + ยกเลิก, ชั่วโมงกับนาทีแยกแบบเดียวกัน, เดือนเดียวกัน), การ์ดส่วนตัวไม่มีข้อมูลคนอื่นและไม่มีฉายาเมื่อข้อมูลน้อย

## บั๊กที่เทสต์เจอและแก้แล้ว

0. **(รอบเกลา) LINE callback บน build `/booking` ได้ 400 `UnknownAction`:** ถ้าขึ้น production ไปแบบนั้น login ผ่าน ritthiart.com จะไม่สำเร็จเลย แก้แล้วโดยใส่ basePath กลับก่อนส่งให้ Auth.js

1. **wrapper ของ next-auth ทำ basePath หาย:** เมื่อตั้ง `AUTH_URL` ไว้ wrapper จะสร้าง request ใหม่ที่ `pathname` ยังมี `/booking` ติดอยู่ proxy จึงมองไม่เห็นว่าเป็นหน้าส่วนตัว (หน้าเองยังมีตัวกันชั้นที่สอง) แก้แล้วด้วย `appPath()`
2. **`next start` อ่าน `next.config` ใหม่ตอนรัน:** ต้องมี `BOOKING_BASE_PATH` ตอนรันด้วย ไม่งั้นทุกหน้าได้ 404 บน Vercel ตั้งเป็น env ของ project ก็ครอบทั้งตอน build และตอนรัน
3. **Wrapped ค้างในโหมด reduced motion:** tween ความยาว 0 วินาทีจบก่อน callback จะถูกผูก
4. **Prisma 7 + `@prisma/adapter-pg` เลื่อนค่า `TIMESTAMPTZ` 7 ชั่วโมง ถ้า session timezone ของ DB ไม่ใช่ UTC:** ฐานข้อมูลทดสอบจึงตั้งเป็น UTC ให้เหมือน Neon ส่วน production ต้องตรวจ `SHOW timezone;`

## Performance (วัดจริง)

| หน้า | JS ที่โหลด (หลัง gzip) | JS (ก่อน gzip) | DOMContentLoaded |
|---|---|---|---|
| `/booking` (landing) | 178 KB | 605 KB | 128 ms |
| `/booking/calendar` | 237 KB | 798 KB | 51 ms |
| `/booking/recap/2026` (รวม GSAP + engine ที่โหลดแบบ lazy) | 233 KB | 768 KB | 34 ms |

- **GSAP กับ engine** ถูก code-split ไปไว้เฉพาะหน้า Wrapped หน้าปฏิทินไม่ได้โหลด (มี E2E ยืนยัน)
- **ขนาดส่วนใหญ่มาจาก MUI ของระบบเดิม**
- **ภาระของ canvas:** ใช้ particle ไม่เกิน 360 จุด, จำกัด DPR ไว้ที่ 2 และวาดเฉพาะเมื่อมีการเปลี่ยนแปลง (dirty flag)

**Frame rate (Wrapped ภาพรวม เล่น 12 วินาที) — รอบเกลา ปลดเพดาน vsync ของ Chrome (`--disable-frame-rate-limit --disable-gpu-vsync`):**

| สภาพ | FPS เฉลี่ย | p95 เวลาต่อเฟรม | เฟรมที่นานกว่า 50 ms |
|---|---|---|---|
| desktop 1440×900 | 143.7 | 17.7 ms | 0 |
| mobile 390×844 + CPU ช้าลง 4 เท่า | 152.1 | 17.7 ms | 0 |

แปลว่าเครื่องนี้ render ได้เกิน 60 fps เหลือเฟือ แต่ต้องยืนยันบนมือถือจริง เพราะการจำลอง CPU ไม่ได้จำลอง GPU ของมือถือ

**Frame rate แบบมีเพดาน (รอบแรก):**

| สภาพ | FPS | p95 เวลาต่อเฟรม | เฟรมที่นานกว่า 50 ms |
|---|---|---|---|
| desktop 1440×900 | 30.0 | 33.4 ms | 0 |
| mobile 390×844 + CPU ช้าลง 4 เท่า | 30.1 | 33.4 ms | 0 |

> เครื่องที่ใช้ทดสอบจำกัด `requestAnimationFrame` ไว้ที่ 30 FPS เอง หน้าเปล่าก็วัดได้ 30–31 FPS ผลจึงบอกได้แค่ว่า Wrapped วิ่งเต็มเพดานและไม่มีเฟรมสะดุด แม้ CPU ช้าลง 4 เท่า **ยังไม่ได้ยืนยันเป้า 60 FPS** และยังไม่ได้ลองบนมือถือจริง

## ทดสอบไม่ได้ในเครื่อง

- การ login LINE จริงจนครบวง (ต้องใช้ channel จริงและ callback ที่ลงทะเบียนไว้)
- การส่ง LINE push และอีเมล Resend จริง เพราะ E2E ไม่ได้ตั้ง token ไว้ โค้ดจะข้ามการส่งไปเงียบ ๆ ตามพฤติกรรมเดิม ส่วนโค้ดแจ้งเตือนไม่ได้ถูกแก้ ยกเว้นตรรกะจองสิทธิ์ก่อนส่งของ cron
- Cloudflare Worker บน edge จริง (ทดสอบด้วยโค้ดชุดเดียวกันผ่าน Node proxy)
- ตัวเลข Wrapped จากข้อมูลจริง เพราะไม่มีสิทธิ์เข้าฐานข้อมูล production
- Loading poster ของ Wrapped ขึ้นสั้นเกินกว่าจะทดสอบได้เสถียร จึงตรวจด้วยตาเท่านั้น

## ภาพและวิดีโอ (ข้อมูลจำลองในเครื่อง ไม่ใช่ข้อมูลจริง)

**รอบเกลา:**
- `before-after.jpg`, `refined-org-mobile.jpg`, `refined-personal-mobile.jpg`, `refined-desktop.jpg`
- `personality-reveal-frames.jpg`: 16 เฟรมจากวิดีโอ ห่างกันเฟรมละ 0.4 วินาที
- วิดีโอ `docs/media/*.webm`: org มือถือ 70 วินาที, personal มือถือ 62 วินาที, org desktop 70 วินาที ไม่ได้ commit เพราะขนาดรวม 29 MB อัดใหม่ได้ด้วย `scripts/wrapped-record.mts`
- ข้อมูลในภาพ "ก่อน" กับ "หลัง" ต่างกันเล็กน้อย (เช่น 346 กับ 347 ชม.) เพราะ seed ใหม่หลังแก้ timezone ของฐานข้อมูลทดสอบ

**รอบแรก:**

`docs/screenshots/`

- `transition-total-to-time.jpg`: 12 เฟรมของการเปลี่ยนฉาก ตัวเลขคลายเป็นนาฬิกา
- `org-landscape.jpg`, `personal-scenes.jpg`, `dials.jpg`
- `landing.jpg`, `calendar-promo-login.jpg`, `moved-and-banner.jpg`

สคริปต์ถ่ายใหม่: `scripts/wrapped-shots.mts`, `scripts/wrapped-frames.mts`, `scripts/page-shots.mts`, `scripts/perf.mts` (ใช้กับข้อมูลจาก `npm run seed:synthetic` บนฐานข้อมูลในเครื่องเท่านั้น)
