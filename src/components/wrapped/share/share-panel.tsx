"use client";

import { useEffect, useRef, useState } from "react";
import s from "../wrapped.module.css";
import { canvasToBlob, drawShareCard, SHARE_SIZES, type ShareData, type ShareFormat } from "./share-card";

const SHORT: Record<ShareFormat, string> = { story: "สตอรี่ 9:16", square: "โพสต์ 1:1", summary: "การ์ดสรุป" };

function readFonts(el: HTMLElement) {
  const cs = getComputedStyle(el);
  return {
    display: cs.getPropertyValue("--font-chakra").trim() || "sans-serif",
    body: cs.getPropertyValue("--font-plex-thai").trim() || "sans-serif",
  };
}

/**
 * Download / copy-link / Web Share for the summary. Everything happens on
 * the device; sharing is always an explicit tap.
 */
export function SharePanel({ data, shareUrl, fileStem }: { data: ShareData; shareUrl: string; fileStem: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection after mount
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    const c = document.createElement("canvas");
    document.fonts.ready.then(() => {
      if (!rootRef.current) return;
      drawShareCard(c, "story", data, readFonts(rootRef.current));
      setPreview(c.toDataURL("image/png"));
    });
  }, [data]);

  const render = async (format: ShareFormat) => {
    const c = document.createElement("canvas");
    drawShareCard(c, format, data, readFonts(rootRef.current!));
    return canvasToBlob(c);
  };

  const download = async (format: ShareFormat) => {
    const blob = await render(format);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileStem}-${format}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setStatus(`บันทึก${SHARE_SIZES[format].label}แล้ว`);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setStatus("คัดลอกลิงก์แล้ว");
    } catch {
      setStatus(shareUrl);
    }
  };

  const share = async () => {
    try {
      const blob = await render("story");
      const file = new File([blob], `${fileStem}-story.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "2026 Meeting Wrapped", text: "2026 Meeting Wrapped · ritthiart.com/booking" });
      } else {
        await navigator.share({ title: "2026 Meeting Wrapped", url: shareUrl });
      }
      setStatus("");
    } catch (err) {
      if ((err as Error).name !== "AbortError") setStatus("แชร์ไม่สำเร็จ ลองดาวน์โหลดรูปแทนได้");
    }
  };

  return (
    <div ref={rootRef} className={s.share} data-testid="share-panel">
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
        <img className={s.preview} src={preview} alt="ตัวอย่างการ์ดสรุปแบบสตอรี่" data-testid="share-preview" />
      )}
      <div className={s.shareActions}>
        <p className={s.shareHead}>บันทึกรูปไว้แชร์ (ไม่มีชื่อหรือหัวข้อประชุม)</p>
        <div className={s.shareRow}>
          {(Object.keys(SHARE_SIZES) as ShareFormat[]).map((f) => (
            <button key={f} type="button" className={s.shareBtn} onClick={() => download(f)} data-testid={`share-download-${f}`} aria-label={`ดาวน์โหลด${SHARE_SIZES[f].label}`}>
              {SHORT[f]}
            </button>
          ))}
        </div>
        <div className={s.shareRow}>
          <button type="button" className={s.shareBtn} onClick={copy} data-testid="share-copy">
            คัดลอกลิงก์
          </button>
          {canShare && (
            <button type="button" className={s.shareBtn} onClick={share}>
              แชร์…
            </button>
          )}
        </div>
        <p className={s.status} aria-live="polite">
          {status}
        </p>
      </div>
    </div>
  );
}
