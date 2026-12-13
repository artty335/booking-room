# Rollback Plan

หลักการ: **ไม่มีการย้อนฐานข้อมูลอัตโนมัติ** ทั้งสองที่ใช้ฐานข้อมูลเดียวกัน การถอยกลับจึงเป็นแค่การเปลี่ยนว่าผู้ใช้ “เข้าทางไหน” การจองที่เกิดขึ้นหลัง cutover ไม่หาย และ release นี้ไม่มี migration ของ schema

| ปัญหา | ทำอะไร | ผลต่อข้อมูล |
|---|---|---|
| Banner มีปัญหาหรือมีคนร้องเรียน | project A ตั้ง `MIGRATION_MODE_OVERRIDE=NORMAL` แล้ว Redeploy | ไม่มี |
| โค้ด release นี้ทำให้ระบบเดิมเสีย | Vercel → project A → Deployments → **Instant Rollback** ไป deployment ก่อน merge (`d82d527`) | ไม่มี (schema ไม่เปลี่ยน) |
| เว็บใหม่มีปัญหาหลัง 17 ธ.ค. | project A ตั้ง `MIGRATION_MODE_OVERRIDE=ANNOUNCEMENT` (หรือ `MIGRATION_READY=false`) แล้ว Redeploy โดเมนเดิมจะกลับมาจองได้เต็มที่ทันที | ไม่มี ทุกการจองบน ritthiart.com อยู่ในฐานเดียวกันและเห็นจากโดเมนเดิม |
| อยากปิดเว็บใหม่ชั่วคราว | Cloudflare → ลบ route หรือ Worker `ritthiart-booking-proxy` (`npx wrangler@4 delete`) แล้ว `/booking` จะกลับไปเป็น 404 ของ whoami | ไม่มี |
| login บนเว็บใหม่ล้ม | ตรวจ callback URL ใน LINE console และ `AUTH_URL` ของ project B · ระหว่างแก้ให้ทำข้อ “เว็บใหม่มีปัญหา” | ไม่มี |
| แจ้งเตือนซ้ำ | cron มีกลไกจองสิทธิ์ก่อนส่งแล้ว ถ้ายังซ้ำให้ลบ cron ใน project ใดก็ได้ (Vercel → Settings → Cron Jobs → Disable) | ไม่มี |
| เข้าสู่ช่วง 301 แล้วต้องถอย | override เป็น `MIGRATED` หรือ `NORMAL` ได้ แต่ **browser ที่เคยเจอ 301 แล้วจะจำไว้** ผู้ใช้กลุ่มนั้นต้องล้าง cache หรือเข้า URL ใหม่ตรง ๆ จึงใช้ 307 ไปจนถึง 3 ม.ค. | ไม่มี |

## ถ้าข้อมูลเสียจริง (กรณีที่ไม่ควรเกิด)

1. หยุดการเขียนก่อน โดยตั้ง override `NORMAL` บน A และลบ Worker
2. ใช้ Neon branch `pre-ritthiart-2026-12-16` **เปรียบเทียบ** ไม่ใช่เขียนทับ แล้วกู้เฉพาะแถวที่เสียด้วย SQL ที่ตรวจแล้ว
3. ห้าม restore ทั้งฐาน เพราะการจองที่เกิดหลัง snapshot จะหาย
