import type { Metadata } from "next";
import NextLink from "next/link";
import { auth } from "@/auth";
import {
  BUSINESS_HOUR_END,
  BUSINESS_HOUR_START,
  MAX_DURATION_HOURS,
  MIN_LEAD_TIME_MINUTES,
  ROOM_NAME,
} from "@/lib/booking-rules";
import { IS_LEGACY_DEPLOYMENT, withBase } from "@/lib/base-path";
import { getMigrationView } from "@/lib/migration/server";
import { canonicalUrl, RITTHIART_CONTACT_EMAIL, RITTHIART_URL } from "@/lib/site";
import { chakra } from "./fonts";
import styles from "./landing.module.css";

const TITLE = "ระบบจองห้องประชุมออนไลน์ | Meeting Room Booking System by Ritthiart";
const DESCRIPTION =
  "ระบบจองห้องประชุมออนไลน์ เข้าสู่ระบบด้วย LINE ดูตารางว่างรายวัน กันการจองซ้อนอัตโนมัติ และแจ้งเตือนผ่าน LINE ทั้งตอนจอง ยกเลิก และเช้าวันประชุม";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: canonicalUrl("/") },
  // Only the ritthiart.com build is indexable; the old domain never serves
  // this page at "/" anyway (it shows the calendar or the moving page).
  robots: IS_LEGACY_DEPLOYMENT
    ? { index: false, follow: true }
    : { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: canonicalUrl("/"),
    siteName: "Ritthiart",
    title: "ระบบจองห้องประชุมออนไลน์ by Ritthiart",
    description: DESCRIPTION,
    images: [{ url: canonicalUrl("/og/booking.png"), width: 1200, height: 630, alt: "ระบบจองห้องประชุมออนไลน์ by Ritthiart" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ระบบจองห้องประชุมออนไลน์ by Ritthiart",
    description: DESCRIPTION,
    images: [canonicalUrl("/og/booking.png")],
  },
};

const FEATURES: { title: string; body: string }[] = [
  {
    title: "เข้าสู่ระบบด้วยบัญชี LINE",
    body: "ไม่ต้องสมัครสมาชิกหรือจำรหัสผ่านใหม่ กดปุ่มเดียวก็เข้าใช้งานได้ทั้งบนมือถือและคอมพิวเตอร์",
  },
  {
    title: "ปฏิทินรายวันที่ทุกคนเห็นตรงกัน",
    body: `เห็นช่วงเวลาที่ถูกจองแล้วตั้งแต่ ${String(BUSINESS_HOUR_START).padStart(2, "0")}:00 ถึง ${BUSINESS_HOUR_END}:00 น. แตะช่องว่างเพื่อจองได้ทันที`,
  },
  {
    title: "กันการจองซ้อนอัตโนมัติ",
    body: "ระบบตรวจช่วงเวลาก่อนบันทึก และฐานข้อมูลมีข้อกำหนดกันเวลาทับซ้อนอีกชั้น แม้มีคนกดจองพร้อมกันก็ไม่ชน",
  },
  {
    title: "แจ้งเตือนผ่าน LINE",
    body: "ได้ข้อความยืนยันเมื่อจองหรือยกเลิก และมีข้อความเตือนในเช้าวันที่มีประชุม",
  },
  {
    title: "อีเมลแจ้งเจ้าหน้าที่",
    body: "เมื่อเปิดใช้งาน เจ้าหน้าที่ผู้ดูแลห้องจะได้รับอีเมลทุกครั้งที่มีการจองหรือยกเลิก",
  },
  {
    title: "กติกาการจองที่ชัดเจน",
    body: `จองได้ครั้งละไม่เกิน ${MAX_DURATION_HOURS} ชั่วโมง ต้องจองล่วงหน้าอย่างน้อย ${MIN_LEAD_TIME_MINUTES} นาที และผู้ดูแลระบบยกเลิกการจองแทนได้เมื่อจำเป็น`,
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "ต้องสมัครสมาชิกก่อนใช้งานไหม",
    a: "ไม่ต้อง ใช้บัญชี LINE ที่มีอยู่แล้วเข้าสู่ระบบได้เลย ระบบจะสร้างบัญชีให้อัตโนมัติในครั้งแรก",
  },
  {
    q: "จองห้องได้นานสูงสุดกี่ชั่วโมง",
    a: `ครั้งละไม่เกิน ${MAX_DURATION_HOURS} ชั่วโมง ภายในเวลาทำการ ${String(BUSINESS_HOUR_START).padStart(2, "0")}:00–${BUSINESS_HOUR_END}:00 น. และต้องเริ่มกับจบภายในวันเดียวกัน`,
  },
  {
    q: "ถ้ามีคนจองเวลาเดียวกันพร้อมกันจะเกิดอะไรขึ้น",
    a: "ระบบรับการจองที่บันทึกได้ก่อนเพียงรายการเดียว อีกคนจะได้ข้อความว่าช่วงเวลานี้ถูกจองแล้วให้เลือกเวลาอื่น",
  },
  {
    q: "ยกเลิกการจองอย่างไร",
    a: "แตะรายการที่จองไว้ในปฏิทินแล้วกด “ยกเลิกการจอง” ระบบจะส่งข้อความยืนยันทาง LINE ให้",
  },
  {
    q: "บัญชีและประวัติการจองจากเว็บไซต์เดิมยังอยู่ไหม",
    a: "ยังอยู่ครบ ระบบที่ ritthiart.com/booking ใช้ฐานข้อมูลเดิม เข้าสู่ระบบด้วยบัญชี LINE เดิมก็เห็นการจองทั้งหมดของคุณ",
  },
  {
    q: "ระบบรองรับหลายห้องไหม",
    a: `ตอนนี้ระบบดูแล${ROOM_NAME}เพียงห้องเดียว หากองค์กรของคุณต้องการระบบสำหรับหลายห้อง ติดต่อ Ritthiart ได้`,
  },
];

// Fictional entries for the screenshot-style demo — never real bookings.
const DEMO = [
  { from: 9, to: 10.5, title: "ประชุมทีมประจำสัปดาห์", mine: true },
  { from: 11, to: 12, title: "สัมภาษณ์งาน", mine: false },
  { from: 13.5, to: 15.5, title: "อบรมการใช้ระบบใหม่", mine: false },
];
const DEMO_START = 8;
const DEMO_HOURS = 9;
const ROW = 300 / DEMO_HOURS;
const hh = (h: number) =>
  `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;

function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped cannot break out of the tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export default async function LandingPage() {
  const [session, view] = await Promise.all([auth(), getMigrationView()]);
  const signedIn = Boolean(session?.user);
  const showWrapped = view.newHomeLive;
  const pageUrl = canonicalUrl("/");

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "ระบบจองห้องประชุมออนไลน์",
      alternateName: "Meeting Room Booking System",
      url: pageUrl,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "th",
      description: DESCRIPTION,
      featureList: FEATURES.map((f) => f.title),
      publisher: { "@type": "Organization", name: "Ritthiart", url: RITTHIART_URL },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Ritthiart", item: RITTHIART_URL },
        { "@type": "ListItem", position: 2, name: "ระบบจองห้องประชุม", item: pageUrl },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  const primaryCta = signedIn
    ? { href: "/calendar", label: "ไปที่ปฏิทินการจอง" }
    : { href: "/login", label: "เข้าสู่ระบบด้วย LINE" };

  return (
    <div className={`${styles.page} ${chakra.variable}`}>
      <JsonLd data={jsonLd} />
      <header className={styles.header}>
        <div className={`${styles.wrap} ${styles.headerInner}`}>
          <a className={styles.brand} href={RITTHIART_URL}>
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny SVG wordmark */}
            <img src={withBase("/brand/ritthiart-wordmark.svg")} alt="Ritthiart" width={93} height={20} />
            <span className={styles.brandProduct}>ระบบจองห้องประชุม</span>
          </a>
          <nav className={styles.nav} aria-label="หัวข้อในหน้านี้">
            <a href="#features">ฟีเจอร์</a>
            <a href="#use-cases">เหมาะกับใคร</a>
            <a href="#faq">คำถามที่พบบ่อย</a>
            {showWrapped && <NextLink href="/recap/2026">2026 Wrapped</NextLink>}
          </nav>
          <NextLink className={styles.headerCta} href={primaryCta.href}>
            {signedIn ? "ปฏิทินการจอง" : "เข้าสู่ระบบ"}
          </NextLink>
        </div>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={`${styles.wrap} ${styles.heroGrid}`}>
            <div>
              <p className={styles.eyebrow}>Meeting Room Booking System</p>
              <h1 id="hero-title" className={styles.h1}>
                ระบบจองห้องประชุม<em>ออนไลน์</em>
              </h1>
              <p className={styles.heroLead}>
                จอง{ROOM_NAME}ได้จากมือถือในไม่กี่วินาที เห็นตารางว่างของทั้งวัน
                ระบบกันการจองซ้อนให้อัตโนมัติ และแจ้งเตือนผ่าน LINE ทุกครั้งที่จองหรือยกเลิก
              </p>
              <div className={styles.ctaRow}>
                <NextLink className={`${styles.btn} ${styles.btnPrimary}`} href={primaryCta.href} data-testid="landing-primary-cta">
                  {primaryCta.label}
                </NextLink>
                <a className={`${styles.btn} ${styles.btnGhost}`} href="#features">
                  ดูความสามารถของระบบ
                </a>
              </div>
              <p className={styles.heroNote}>ใช้บัญชี LINE เดิมได้เลย ไม่ต้องสมัครสมาชิกใหม่</p>
            </div>

            <figure className={styles.demo} aria-label="ตัวอย่างหน้าจอปฏิทินการจอง (ข้อมูลสมมติ)">
              <div className={styles.demoBar}>
                <span className={styles.demoDay}>วันจันทร์ · {ROOM_NAME}</span>
                <span className={styles.demoTag}>ข้อมูลสมมติ</span>
              </div>
              <div className={styles.demoGrid} aria-hidden>
                {Array.from({ length: DEMO_HOURS + 1 }, (_, i) => (
                  <div key={i} className={styles.demoHour} style={{ top: i * ROW }}>
                    <span>{hh(DEMO_START + i)}</span>
                  </div>
                ))}
                {DEMO.map((b, i) => (
                  <div
                    key={b.title}
                    className={`${styles.demoBlock} ${b.mine ? styles.demoMine : styles.demoOther}`}
                    style={{
                      top: (b.from - DEMO_START) * ROW + 2,
                      height: (b.to - b.from) * ROW - 4,
                      animationDelay: `${0.25 + i * 0.18}s`,
                    }}
                  >
                    <strong>
                      {hh(b.from)}–{hh(b.to)}
                    </strong>
                    {b.title}
                  </div>
                ))}
                <div className={styles.demoNow} style={{ top: (10.75 - DEMO_START) * ROW }} />
              </div>
              <figcaption className={styles.demoCaption}>
                ตัวอย่างหน้าจอ · สีเขียวคือการจองของคุณ เส้นสีเหลืองคือเวลาปัจจุบัน
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="features" className={`${styles.section} ${styles.sectionAlt}`} aria-labelledby="features-title">
          <div className={styles.wrap}>
            <h2 id="features-title" className={styles.h2}>
              ความสามารถของโปรแกรมจองห้องประชุม
            </h2>
            <p className={styles.sectionLead}>
              ทำเฉพาะสิ่งที่ห้องประชุมขององค์กรต้องใช้จริง ให้ทุกคนจองได้เองโดยไม่ต้องถามกันในกลุ่มแชตหรือจดลงสมุด
            </p>
            <ul className={styles.features}>
              {FEATURES.map((f) => (
                <li key={f.title}>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="use-cases" className={styles.section} aria-labelledby="use-title">
          <div className={`${styles.wrap} ${styles.twoCol}`}>
            <div>
              <h2 id="use-title" className={styles.h2}>
                ระบบจัดการห้องประชุมที่เหมาะกับองค์กรขนาดเล็กถึงกลาง
              </h2>
              <ul className={styles.plainList}>
                <li>ห้องประชุมของภาควิชา คณะ หรือสำนักงานที่ใช้ร่วมกันหลายทีม</li>
                <li>ห้องที่ใช้สลับกันระหว่างประชุมทีม สัมภาษณ์ และอบรม</li>
                <li>หน่วยงานที่สมาชิกส่วนใหญ่ใช้ LINE ติดต่อกันอยู่แล้ว</li>
              </ul>
            </div>
            <div>
              <h2 className={styles.h2}>สิ่งที่เปลี่ยนไปเมื่อใช้ระบบ</h2>
              <ul className={styles.plainList}>
                <li>ไม่มีการจองชนกัน เพราะระบบไม่รับเวลาที่ทับซ้อน</li>
                <li>ทุกคนเห็นตารางเดียวกัน ไม่ต้องโทรถามว่าห้องว่างไหม</li>
                <li>ผู้จองได้รับการยืนยันและการเตือนทาง LINE โดยอัตโนมัติ</li>
                <li>เจ้าหน้าที่รู้ทันทีเมื่อมีการจองหรือยกเลิก</li>
              </ul>
            </div>
          </div>
        </section>

        {showWrapped && (
          <section className={styles.section} aria-labelledby="wrapped-title">
            <div className={styles.wrap}>
              <div className={styles.wrappedBand}>
                <div>
                  <h2 id="wrapped-title" className={styles.h2}>
                    2026 Meeting Wrapped
                  </h2>
                  <p>หนึ่งปีแห่งการทำงานร่วมกัน ย้อนดูว่าห้องประชุมของเราถูกจองไปมากแค่ไหน ในวันไหน และเวลาไหนของปีนี้</p>
                  <div className={styles.ctaRow}>
                    <NextLink className={`${styles.btn} ${styles.btnLeaf}`} href="/recap/2026">
                      ดูภาพรวมแห่งปี
                    </NextLink>
                  </div>
                </div>
                <div className={styles.wrappedBars} aria-hidden>
                  <span style={{ height: "40%", background: "#4A842F" }} />
                  <span style={{ height: "65%", background: "#8CC63F" }} />
                  <span style={{ height: "100%", background: "#F3B93C" }} />
                  <span style={{ height: "55%", background: "#FBF8EE" }} />
                </div>
              </div>
            </div>
          </section>
        )}

        <section id="faq" className={`${styles.section} ${styles.sectionAlt}`} aria-labelledby="faq-title">
          <div className={styles.wrap}>
            <h2 id="faq-title" className={styles.h2}>
              คำถามที่พบบ่อย
            </h2>
            <div className={styles.faq}>
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={`${styles.section} ${styles.contact}`} aria-labelledby="contact-title">
          <div className={styles.wrap}>
            <h2 id="contact-title" className={styles.h2}>
              อยากได้ระบบจองห้องประชุมสำหรับองค์กรของคุณ?
            </h2>
            <p className={styles.sectionLead}>
              ระบบนี้ออกแบบและพัฒนาโดย Ritthiart พูดคุยเรื่องการปรับให้เข้ากับห้องและขั้นตอนขององค์กรคุณได้ที่{" "}
              <a className={styles.inlineLink} href={`mailto:${RITTHIART_CONTACT_EMAIL}`}>
                {RITTHIART_CONTACT_EMAIL}
              </a>
            </p>
            <div className={styles.ctaRow} style={{ justifyContent: "center" }}>
              <a className={`${styles.btn} ${styles.btnGhost}`} href={`mailto:${RITTHIART_CONTACT_EMAIL}?subject=${encodeURIComponent("สนใจระบบจองห้องประชุม")}`}>
                ติดต่อ Ritthiart
              </a>
              <NextLink className={`${styles.btn} ${styles.btnPrimary}`} href={primaryCta.href}>
                {primaryCta.label}
              </NextLink>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.wrap} ${styles.footerInner}`}>
          <span>
            Product by <a href={RITTHIART_URL}>Ritthiart</a>
          </span>
          <span>
            <a href={RITTHIART_URL}>ritthiart.com</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
