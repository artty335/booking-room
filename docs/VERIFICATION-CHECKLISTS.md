# Verification Checklists — ทำบนของจริงก่อนตั้ง MIGRATION_READY

ทั้งสองชุดนี้ทำในเครื่องของผมไม่ได้: ไม่มีสิทธิ์เข้าฐานข้อมูล production และไม่มีมือถือจริงต่ออยู่

## A. ฐานข้อมูล production (อ่านอย่างเดียว)

ใช้ role/connection ที่อ่านได้อย่างเดียว (Neon: สร้าง read-only role หรือใช้ branch ที่ snapshot ไว้) **ห้าม UPDATE/DELETE**

```sql
-- 1) timezone ของ session ต้องเป็น GMT/UTC (Prisma 7 + adapter-pg เลื่อนเวลาเมื่อไม่ใช่)
SHOW timezone;

-- 2) ตัวเลขฉาก "จำนวนการจอง" (เทียบกับ Wrapped ภาพรวม ฉาก 02)
SELECT status, count(*)
FROM "Booking"
WHERE "startTime" >= '2026-01-01 00:00+07' AND "startTime" < '2027-01-01 00:00+07'
  AND "startTime" <= now()
  AND "endTime" > "startTime" AND "endTime" - "startTime" <= interval '24 hours'
GROUP BY status;

-- 3) เวลาที่จองไว้รวม (นาที) — ฉาก 03
SELECT round(sum(extract(epoch FROM ("endTime" - "startTime")) / 60)) AS minutes
FROM "Booking"
WHERE status = 'CONFIRMED'
  AND "startTime" >= '2026-01-01 00:00+07' AND "startTime" <= now()
  AND "endTime" > "startTime" AND "endTime" - "startTime" <= interval '24 hours';

-- 4) คนที่ร่วมจอง — ฉาก 07
SELECT count(DISTINCT "userId") FROM "Booking"
WHERE status = 'CONFIRMED' AND "startTime" >= '2026-01-01 00:00+07' AND "startTime" <= now();

-- 5) เดือน / วัน / ชั่วโมงเริ่ม ที่ถูกจองมากที่สุด — ฉาก 04, 05, 06
SELECT to_char("startTime" AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM') AS month, count(*)
FROM "Booking" WHERE status = 'CONFIRMED' AND "startTime" >= '2026-01-01 00:00+07' AND "startTime" <= now()
GROUP BY 1 ORDER BY 2 DESC LIMIT 3;

SELECT extract(dow FROM "startTime" AT TIME ZONE 'Asia/Bangkok') AS dow, count(*)   -- 0 = อาทิตย์
FROM "Booking" WHERE status = 'CONFIRMED' AND "startTime" >= '2026-01-01 00:00+07' AND "startTime" <= now()
GROUP BY 1 ORDER BY 2 DESC LIMIT 3;

SELECT extract(hour FROM "startTime" AT TIME ZONE 'Asia/Bangkok') AS hour, count(*)
FROM "Booking" WHERE status = 'CONFIRMED' AND "startTime" >= '2026-01-01 00:00+07' AND "startTime" <= now()
GROUP BY 1 ORDER BY 2 DESC LIMIT 3;

-- 6) คุณภาพข้อมูล (ควรเป็น 0 ทั้งหมด ถ้าไม่ใช่ ให้แจ้งก่อนเปิด Wrapped)
SELECT
  count(*) FILTER (WHERE "endTime" <= "startTime")                       AS invalid_times,
  count(*) FILTER (WHERE "endTime" - "startTime" > interval '24 hours')    AS abnormal,
  count(*) FILTER (WHERE "createdAt" > "startTime")                      AS negative_lead
FROM "Booking";

-- 7) จำนวนผู้ใช้ทั้งหมด (ยืนยันว่าทุกคนยังอยู่ ไม่ต้องสมัครใหม่)
SELECT count(*) FROM "User";
```

- [ ] ค่า 2–5 ตรงกับหน้า Wrapped บน project B (เปิดด้วยบัญชี ADMIN ก่อน cutover) ถ้าต่างกัน **อย่าตั้ง READY** ส่งตัวเลขทั้งสองฝั่งมาให้ตรวจ
- [ ] ข้อ 1 ได้ `GMT` หรือ `UTC`
- [ ] ข้อ 6 เป็น 0 (หรือรับทราบว่าจะถูกตัดออกจาก Wrapped)
- [ ] Wrapped ส่วนตัวของ ADMIN 1 คน ตรงกับการนับด้วยมือของบัญชีนั้น (เพิ่ม `AND "userId" = '<id>'` ใน query ข้างบน)
- [ ] **ไม่มีป้าย** “ข้อมูลทดสอบ” หรือ “เวลาจำลอง” บนหน้า Wrapped ของ production (ถ้ามี แปลว่า env ผิดหรือมีข้อมูล seed หลุดเข้าไป)

## B. มือถือจริง

ทำอย่างน้อย 2 เครื่อง: iPhone (Safari) และ Android ระดับกลาง (Chrome) + **เปิดจากในแอป LINE** เพราะผู้ใช้ส่วนใหญ่จะกดลิงก์จากแชต LINE

| # | ตรวจ | iPhone Safari | Android Chrome | LINE in-app browser |
|---|---|---|---|---|
| 1 | login ด้วย LINE ที่ ritthiart.com/booking แล้วกลับมาที่ปฏิทิน | ☐ | ☐ | ☐ |
| 2 | จอง → ได้ข้อความ LINE → ยกเลิก → ได้ข้อความ LINE | ☐ | ☐ | ☐ |
| 3 | Banner บนโดเมนเดิม: อ่านง่าย, ปิดได้, ไม่บังปุ่มจอง (ใช้ `/migration-status` preview) | ☐ | ☐ | ☐ |
| 4 | หน้า “เราย้ายบ้านใหม่แล้ว!”: ปุ่มกดได้ทันที, animation ไม่กระตุก | ☐ | ☐ | ☐ |
| 5 | Wrapped: เล่นเองครบ 10 ฉาก, ไม่มีฉากไหนกระตุกจนสังเกตได้ | ☐ | ☐ | ☐ |
| 6 | แตะซ้าย/ขวา, ปัด, กดค้างหยุด, ปุ่มหยุด, ปุ่มเล่นใหม่, ปุ่มปิด | ☐ | ☐ | ☐ |
| 7 | สลับแอป/ล็อกจอ แล้วกลับมา: หยุดรออยู่ ไม่ข้ามฉาก | ☐ | ☐ | ☐ |
| 8 | หมุนจอแนวนอน: layout จัดใหม่ถูกต้อง | ☐ | ☐ | ☐ |
| 9 | เปิด “ลดการเคลื่อนไหว” ในเครื่อง: ไม่มี animation และมีปุ่ม “ถัดไป →” | ☐ | ☐ | ☐ |
| 10 | ภาษาไทย: สระ/วรรณยุกต์ไม่ขาดหรือลอยระหว่าง animation | ☐ | ☐ | ☐ |
| 11 | การ์ดแชร์: ดาวน์โหลด 3 ขนาดได้ / ปุ่ม “แชร์…” เปิด share sheet / รูปไม่มีชื่อหรือหัวข้อประชุม | ☐ | ☐ | ☐ (LINE browser อาจโหลดไฟล์ไม่ได้ — จดผลไว้) |
| 12 | ความลื่น: Chrome Android → `chrome://inspect` → Performance บันทึก 10 วินาทีระหว่างเปลี่ยนฉาก, frame ส่วนใหญ่ ≤ 16.7 ms | — | ☐ | — |
| 13 | iPhone โหมดประหยัดพลังงาน (iOS จำกัด 30 fps): ยังดูต่อเนื่อง | ☐ | — | — |

S23 ของทีม (เข้าผ่าน android-station) ใช้ทำข้อ 12 ได้ หลัง deploy preview/production แล้ว
