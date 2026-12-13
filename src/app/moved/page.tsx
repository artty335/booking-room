import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IS_LEGACY_DEPLOYMENT, withBase } from "@/lib/base-path";
import { getMigrationView } from "@/lib/migration/server";
import { RITTHIART_URL } from "@/lib/site";
import { chakra } from "../fonts";
import styles from "./moved.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const view = await getMigrationView();
  return {
    title: "เราย้ายบ้านใหม่แล้ว! · ระบบจองห้องประชุม",
    description:
      "ระบบจองห้องประชุมย้ายมาอยู่บน Ritthiart แล้ว ใช้งานด้วยบัญชีเดิมได้ตามปกติ ข้อมูลและประวัติการจองเดิมยังคงอยู่",
    // The old domain should not compete with the new address in search.
    robots: { index: false, follow: true },
    alternates: { canonical: view.config.targetUrl },
  };
}

// Calendar cells of the travelling card, popped in one after another.
const CELLS = Array.from({ length: 9 }, (_, i) => ({
  x: -22 + (i % 3) * 16,
  y: -6 + Math.floor(i / 3) * 12,
  on: i === 4 || i === 6,
  delay: 0.05 * i,
}));

export default async function MovedPage() {
  // This page exists only on the old domain, and only once the cutover is
  // approved and due (or previewed). Anything else is a 404 so a "we have
  // moved" message can never appear while the new home isn't ready.
  if (!IS_LEGACY_DEPLOYMENT) notFound();
  const view = await getMigrationView();
  if (view.mode !== "MIGRATED") notFound();

  const target = view.config.targetUrl;
  const targetLabel = target.replace(/^https?:\/\//, "");

  return (
    <div className={`${styles.page} ${chakra.variable}`}>
      <header className={styles.top}>
        <a href={RITTHIART_URL} aria-label="Ritthiart">
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny SVG wordmark */}
          <img
            className={styles.wordmark}
            src={withBase("/brand/ritthiart-wordmark.svg")}
            alt="Ritthiart"
            width={121}
            height={26}
          />
        </a>
      </header>

      <main className={styles.main}>
        <section>
          <p className={styles.kicker}>ระบบจองห้องประชุม</p>
          <h1 className={styles.title}>เราย้ายบ้านใหม่แล้ว!</h1>
          <p className={styles.lead}>
            เนื่องจากโดเมนเดิมจะสิ้นสุดระยะเวลาการใช้งาน ระบบจองห้องประชุมจึงย้ายมาอยู่บน Ritthiart
          </p>
          <ul className={styles.points}>
            <li>ใช้งานด้วยบัญชีเดิมได้ตามปกติ</li>
            <li>ข้อมูลและประวัติการจองเดิมยังคงอยู่</li>
            <li>ไม่จำเป็นต้องสมัครสมาชิกใหม่</li>
          </ul>
          <div className={styles.cta}>
            <a className={styles.button} href={target} data-testid="moved-cta">
              ไปยังเว็บไซต์ Ritthiart
              <span className={styles.arrow} aria-hidden>
                →
              </span>
            </a>
            <a className={styles.buttonGhost} href={`${target}/recap/2026/me`} data-testid="moved-wrapped-cta">
              ดู 2026 Wrapped ของคุณ
            </a>
          </div>
          <div className={styles.cta} style={{ marginTop: 12 }}>
            <span className={styles.url}>{targetLabel}</span>
          </div>
          <p className={styles.thanks}>ขอบคุณที่ไว้วางใจและใช้งานระบบของเรามาโดยตลอด</p>
        </section>

        <div className={styles.stage} aria-hidden>
          <svg viewBox="0 0 420 300" role="presentation">
            <g className={styles.float}>
              <line x1="20" y1="252" x2="400" y2="252" stroke="#E9E5D5" strokeWidth="2" />
              {/* old home */}
              <g className={styles.oldHome}>
                <path d="M54 252 V178 L96 146 L138 178 V252 Z" fill="#F1EEE2" stroke="#C3CDB6" strokeWidth="2" />
                <rect x="84" y="212" width="24" height="40" rx="3" fill="#DFDAC6" />
                <text x="96" y="276" textAnchor="middle" fontSize="11" fill="#9BAE8C">
                  โดเมนเดิม
                </text>
              </g>
              {/* the road, and the trail drawn along it */}
              <path className={styles.road} d="M96 228 C 150 120, 250 96, 330 172" />
              <path className={styles.trail} pathLength={1} d="M96 228 C 150 120, 250 96, 330 172" />
              {/* new home */}
              <g className={styles.newHome}>
                <path d="M276 252 V166 L330 124 L384 166 V252 Z" fill="#4A842F" />
                <path d="M266 170 L330 120 L394 170" fill="none" stroke="#3B7025" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                <rect className={styles.door} x="314" y="204" width="32" height="48" rx="4" fill="#F3B93C" />
                <circle cx="352" cy="150" r="5" fill="#8CC63F" />
                <text x="330" y="276" textAnchor="middle" fontSize="11" fontWeight="600" fill="#3B7025">
                  ritthiart.com/booking
                </text>
              </g>
              {/* the calendar that moves house */}
              <g className={styles.traveller}>
                <rect x="-32" y="-28" width="64" height="56" rx="8" fill="#fff" stroke="#2C3A2A" strokeWidth="2.5" />
                <rect x="-32" y="-28" width="64" height="14" rx="7" fill="#2C3A2A" />
                <rect x="-32" y="-21" width="64" height="7" fill="#2C3A2A" />
                <rect x="-20" y="-35" width="5" height="12" rx="2.5" fill="#2C3A2A" />
                <rect x="15" y="-35" width="5" height="12" rx="2.5" fill="#2C3A2A" />
                {CELLS.map((c, i) => (
                  <rect
                    key={i}
                    className={styles.cell}
                    style={{ animationDelay: `${c.delay}s` }}
                    x={c.x}
                    y={c.y}
                    width="12"
                    height="8"
                    rx="2"
                    fill={c.on ? "#8CC63F" : "#E9E5D5"}
                  />
                ))}
              </g>
            </g>
          </svg>
        </div>
      </main>

      <aside className={styles.wrapped} aria-label="2026 Meeting Wrapped">
        <strong>2026 Meeting Wrapped</strong>
        <span>หนึ่งปีแห่งการทำงานร่วมกัน ย้อนดูสถิติการจองห้องประชุมของคุณตลอดปีนี้ (เข้าสู่ระบบด้วย LINE บัญชีเดิม)</span>
        <a href={`${target}/recap/2026/me`}>ดู Wrapped ของคุณ</a>
      </aside>

      <footer className={styles.footer}>
        Powered by <a href={RITTHIART_URL}>Ritthiart</a>
      </footer>
    </div>
  );
}
