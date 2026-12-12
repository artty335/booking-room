# SEO Strategy — ritthiart.com/booking

## หน้า public `/booking`

หน้าแยกจากปฏิทิน (ปฏิทินย้ายไป `/booking/calendar` ซึ่งต้อง login) มีส่วนต่าง ๆ ดังนี้

- **Hero:** H1 “ระบบจองห้องประชุมออนไลน์” และปุ่ม “เข้าสู่ระบบด้วย LINE” (ถ้า login แล้วเปลี่ยนเป็น “ไปที่ปฏิทินการจอง”)
- **ตัวอย่างหน้าจอ:** ทำเป็น HTML พร้อมป้าย “ข้อมูลสมมติ” ไม่ได้ใช้ screenshot ที่มีข้อมูลจริง
- **ความสามารถ 6 ข้อ:** เขียนจากฟีเจอร์ที่ระบบมีจริงทั้งหมด ไม่อ้างฟีเจอร์ที่ไม่มี และบอกตรง ๆ ว่ารองรับห้องเดียว
- **เนื้อหาอื่น:** เหมาะกับใคร, สิ่งที่เปลี่ยนไปเมื่อใช้ระบบ และ FAQ 6 ข้อ
- **2026 Wrapped:** แสดงหลัง cutover
- **ติดต่อ Ritthiart:** ลิงก์ mailto ไป art@ritthiart.com
- **Footer:** “Product by Ritthiart”

## Keywords (ใช้แบบธรรมชาติ ไม่ยัด)

| keyword | ตำแหน่ง |
|---|---|
| ระบบจองห้องประชุมออนไลน์ | title, H1, OG |
| โปรแกรมจองห้องประชุม | H2 ความสามารถ |
| ระบบจัดการห้องประชุม (สำหรับองค์กร) | H2 use cases, contact |
| Meeting Room Booking System | eyebrow, title, JSON-LD `alternateName` |
| Meeting Room Reservation / Online Meeting Booking | ไม่ได้ใส่เพิ่ม เพื่อไม่ให้ข้อความแข็ง ถ้าต้องการใส่ ควรใส่ในบทความบล็อกของ ritthiart.com |

## Technical SEO ที่ทำแล้ว

- `<title>` และ meta description ภาษาไทย
- canonical ไปที่ `MIGRATION_TARGET_URL`
- Open Graph และ Twitter card พร้อมรูป `public/og/booking.png` ขนาด 1200×630 (render จาก `design/og-booking.html` ด้วย `npm run og:render`)
- JSON-LD 3 ชุด: `WebApplication` (publisher เป็น Ritthiart ไม่มีราคาหรือคะแนนรีวิวปลอม), `BreadcrumbList` และ `FAQPage` · escape `<` กัน XSS
- sitemap ที่ `/booking/sitemap.xml` · มีเฉพาะหน้า public และใส่ `/recap/2026` เฉพาะเมื่อ `WRAPPED_ORG_PUBLIC=true`
- semantic HTML: `header`/`nav`/`main`/`section`/`footer`, H1 เดียว, `lang="th"`, ทุกรูปมี alt, มี focus ring
- ใช้ฟอนต์ผ่าน `next/font` (self-host + `display: swap`) และ preload ฟอนต์ display เฉพาะหน้าที่ใช้
- รองรับมือถือ (ทดสอบที่ 390×844)

## การ index

| หน้า | robots | ป้องกันด้วย |
|---|---|---|
| `/booking` | index, follow | — (public) |
| `/booking/recap/2026` | index เฉพาะเมื่อ `WRAPPED_ORG_PUBLIC=true` ไม่งั้น noindex | login (จนกว่าจะได้รับอนุญาต) |
| `/booking/calendar`, `/booking/recap/2026/me`, `/booking/login` | noindex | **login (proxy + ตรวจซ้ำในหน้า)** |
| `/booking/api/*` | `X-Robots-Tag: noindex` | session ทุก request |
| โดเมนเดิมทั้งหมด | noindex (หน้าย้ายบ้านมี canonical ไปหน้าใหม่) แล้วค่อย 301 | — |

noindex ไม่ได้ถูกใช้แทนการป้องกันข้อมูล หน้า private ทุกหน้าต้องมี session (E2E ยืนยันแล้ว)

## งานฝั่ง ritthiart.com (repo whoami) ที่ยังไม่ได้ทำ

ไม่ได้แก้ repo whoami เพราะอยู่นอกขอบเขตนี้และ deploy ต้องได้รับอนุญาต

1. `robots.txt` ของ ritthiart.com เพิ่ม `Sitemap: https://ritthiart.com/booking/sitemap.xml` หรือเพิ่ม URL ของ `/booking` ลงใน sitemap หลักของ whoami
2. เพิ่มลิงก์ “ระบบจองห้องประชุม” จากหน้าผลงานหรือ footer ของ ritthiart.com ไปที่ `/booking` เพื่อ internal linking
3. หลังเปิดจริง ส่ง URL เข้า Google Search Console และสั่ง `npm run indexnow` ใน whoami (มีสคริปต์อยู่แล้ว)
4. ช่วง 301 ให้คง kyuli.com ไว้ให้นานที่สุดเท่าที่คุ้ม (หมดอายุ 2027-03-23) เพื่อส่งต่อสัญญาณ backlink
