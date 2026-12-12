# Security Review — หลังเปลี่ยนโดเมนและ base path

ตรวจจากโค้ดจริงและทดสอบใน E2E (ระบุไว้ท้ายแต่ละข้อ)

## ทำไปแล้วในรอบนี้

| หัวข้อ | สิ่งที่ทำ | หลักฐาน |
|---|---|---|
| Cookie ชนกับเว็บหลัก | build `/booking` ใช้ cookie `rbk.*` (มี `__Secure-` บน https), `Path=/booking`, httpOnly, SameSite=Lax · ส่วนโดเมนเดิมใช้ชื่อเดิมเพื่อไม่ให้คนหลุด login | E2E “cookie isolation”, “cookies scoped to /booking” |
| Session ข้ามโดเมน | ไม่ย้าย session · ผู้ใช้ login ใหม่หนึ่งครั้งที่ ritthiart.com · ไม่ส่ง token ใน URL | `legacy-map.ts` ตัด query ที่ไม่ใช่ `utm_*` ทิ้ง |
| Open redirect | `?next=` รับเฉพาะ path ภายใน (ห้าม `//`, `\`, URL เต็ม, `/api`, `/login`) | unit `safeNextPath` |
| Redirect ข้ามโดเมน | `/api/*` บนโดเมนเดิมไม่ redirect (ไม่พา `code`/`state` ไป) ตอบ 410 แทน | E2E “auth callbacks are never forwarded” |
| ข้อมูลรั่วใน API | `POST`/`PATCH`/`DELETE` เคยส่ง `lineUserId` ของเจ้าของการจองกลับไปที่ browser → ตัดออกแล้ว | E2E ตรวจว่า response ไม่มี `lineUserId` |
| Cron | ถ้าไม่ได้ตั้ง `CRON_SECRET` เดิมจะยอมรับ `Bearer undefined` → ตอนนี้ปฏิเสธ · ส่งแจ้งเตือนแบบจองสิทธิ์ก่อน กันส่งซ้ำจาก 2 deployment | E2E cron |
| Input | JSON ผิดรูปแบบได้ 400 (เดิมได้ 500) · `from`/`to` ที่ไม่ใช่วันที่ได้ 400 | E2E API guards |
| IDOR Wrapped | หน้า personal ใช้ `session.user.id` จาก server เท่านั้น ไม่มี userId ใน URL หรือ body · ใส่ `?userId=` ก็ไม่มีผล | E2E privacy |
| ข้อมูลส่วนตัวใน Wrapped | loader ดึงแค่ id/เวลา/สถานะ ไม่ดึงหัวข้อ ชื่อ หรือ LINE id · payload ฝั่ง org เป็นค่ารวม และผู้ใช้ถูกนับเป็นช่วงแบบไม่ระบุตัวตน | E2E ตรวจ HTML ว่าไม่มีชื่อ/หัวข้อของคนอื่น |
| Public Wrapped | org recap ต้อง login จนกว่าเจ้าของจะตั้ง `WRAPPED_ORG_PUBLIC=true` · ก่อน cutover เปิดได้เฉพาะ ADMIN/staging | E2E access |
| Debug/preview | `/migration-status` และ preview cookie ใช้ได้เฉพาะ ADMIN บน production · `MIGRATION_PREVIEW_NOW` ไม่มีผลบน production | unit + E2E (404 สำหรับคนทั่วไป) |
| Direct hit | ถ้าตั้ง `PROXY_SHARED_SECRET` แล้ว คนที่เปิด `*.vercel.app` ตรง ๆ จะถูก 308 ไป ritthiart.com · Worker ลบ secret ที่ client ปลอมส่งมาเสมอ | unit worker + E2E |
| Headers | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, CSP (`frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://access.line.me`), ปิด `X-Powered-By` | ตรวจ header |
| Cache | API/redirect ใส่ `private, no-store` · หน้าที่ต้อง login เป็น dynamic (`private, no-cache`) | E2E deep links |
| XSS | ไม่มี `dangerouslySetInnerHTML` ยกเว้น JSON-LD ที่ escape `<` · อีเมลยัง escape HTML เหมือนเดิม | review |
| Secrets ใน client bundle | ตัวแปร public มีแค่ `NEXT_PUBLIC_BASE_PATH` | review |
| SQL injection | ใช้ Prisma query builder ทั้งหมด ไม่มี raw SQL | review |
| CSRF | Auth.js มี CSRF token · server action ตรวจ Origin · API ใช้ cookie SameSite=Lax (request แบบ cross-site POST จะไม่แนบ cookie) | review |

## ยังเหลือ (ไม่ได้ทำ ตั้งใจ)

| หัวข้อ | เหตุผล / ข้อเสนอ |
|---|---|
| Rate limiting | บน serverless การจำกัดใน memory ไม่ได้ผลจริง แนะนำตั้ง Cloudflare WAF rate-limit rule บน `ritthiart.com/booking/api/*` (เช่น 60 ครั้งต่อนาทีต่อ IP) หลัง Worker ขึ้น |
| CSP เต็มรูปแบบ (script-src แบบ nonce) | จะทำให้ทุกหน้าต้อง render แบบ dynamic และกระทบ MUI ที่ inject style จึงทำแค่ชุดที่ไม่มีผลข้างเคียง |
| `GET /api/bookings` ส่งชื่อผู้จองและหัวข้อของทุกคน | เป็นพฤติกรรมเดิมโดยตั้งใจ (ปฏิทินที่ทุกคนเห็นร่วมกัน) ไม่ได้เปลี่ยน |
| Role ใน JWT รีเฟรชเฉพาะตอน login | พฤติกรรมเดิม ถ้าถอนสิทธิ์ ADMIN ผู้ใช้คนนั้นต้อง logout/login ใหม่ก่อนจึงจะมีผล |
| Multi-tenant | ระบบมีองค์กรเดียว ไม่มีข้อมูลของหลายองค์กรให้แยก |
| Repo เป็น public | ไม่มีความลับใน repo · `.env*` อยู่ใน .gitignore · เอกสารไม่มีค่าลับ |
