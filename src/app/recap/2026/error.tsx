"use client";

import s from "@/components/wrapped/wrapped.module.css";
import { withBase } from "@/lib/base-path";

export default function WrappedError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className={s.poster} role="alert" data-testid="wrapped-error" style={{ fontSize: 18, fontWeight: 500 }}>
      <div style={{ textAlign: "center", padding: 24, maxWidth: 420 }}>
        <p style={{ fontSize: 40, fontWeight: 700, margin: "0 0 12px" }}>2026</p>
        <p style={{ margin: "0 0 20px", lineHeight: 1.6 }}>
          ตอนนี้โหลดข้อมูล Wrapped ไม่สำเร็จ ข้อมูลการจองของคุณไม่ได้รับผลกระทบ ลองใหม่อีกครั้งในอีกสักครู่
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" className={s.btnPrimary} onClick={reset}>
            ลองอีกครั้ง
          </button>
          <a className={s.btnGhost} href={withBase("/calendar")} style={{ ["--fg" as string]: "#FBF8EE" }}>
            ไปที่ปฏิทินการจอง
          </a>
        </div>
      </div>
    </div>
  );
}
