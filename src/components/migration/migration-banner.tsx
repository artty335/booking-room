import { IS_LEGACY_DEPLOYMENT } from "@/lib/base-path";
import { getMigrationView } from "@/lib/migration/server";
import { thaiLongDate } from "@/lib/thai-date";
import { MigrationBannerView } from "./migration-banner-view";

/**
 * Phase 1 notice on the old domain. Rendered on the server from the server
 * clock; shows only on the legacy deployment while the mode is ANNOUNCEMENT.
 */
export async function MigrationBanner() {
  if (!IS_LEGACY_DEPLOYMENT) return null;
  const view = await getMigrationView();
  if (view.mode !== "ANNOUNCEMENT") return null;

  const date = thaiLongDate(view.config.cutoverAt);
  const message = view.cutoverPending
    ? "ระบบจองห้องประชุมกำลังจะย้ายไปยัง Ritthiart เร็ว ๆ นี้ เนื่องจากโดเมนเดิมจะสิ้นสุดระยะเวลาการใช้งาน โดยบัญชีและข้อมูลการจองเดิมจะยังคงอยู่"
    : `ระบบจองห้องประชุมจะย้ายไปยัง Ritthiart ตั้งแต่วันที่ ${date} เป็นต้นไป เนื่องจากโดเมนเดิมจะสิ้นสุดระยะเวลาการใช้งาน โดยบัญชีและข้อมูลการจองเดิมจะยังคงอยู่`;

  // The recap is the reason to make the move: it lives on the new home only.
  const teaser = view.cutoverPending
    ? "สรุปการจองห้องประชุมทั้งปีของคุณ รอดูได้ที่เว็บไซต์ใหม่"
    : `สรุปการจองห้องประชุมทั้งปีของคุณ ดูได้ที่เว็บไซต์ใหม่ตั้งแต่วันที่ ${date}`;

  return (
    <MigrationBannerView
      title="แจ้งเปลี่ยนแปลงเว็บไซต์"
      message={message}
      teaser={teaser}
      // The link appears only once the owner has approved the new home.
      linkHref={view.config.ready ? view.config.targetUrl : null}
      dismissKey={`rbk:migration-banner:${view.config.cutoverAt.toISOString()}`}
    />
  );
}
