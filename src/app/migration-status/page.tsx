import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import { auth } from "@/auth";
import { BASE_PATH, IS_LEGACY_DEPLOYMENT } from "@/lib/base-path";
import {
  MIGRATION_MODES,
  isPreviewEnvironment,
  parseMode,
  readMigrationConfig,
  serverNow,
} from "@/lib/migration/config";
import { PREVIEW_COOKIE } from "@/lib/migration/constants";
import { resolveMigrationMode } from "@/lib/migration/mode";
import { thaiDateTime } from "@/lib/thai-date";

export const metadata: Metadata = {
  title: "สถานะการย้ายระบบ",
  robots: { index: false, follow: false },
};

async function canUse(): Promise<boolean> {
  if (isPreviewEnvironment()) return true;
  const session = await auth();
  return session?.user?.role === "ADMIN";
}

async function setPreview(formData: FormData) {
  "use server";
  if (!(await canUse())) notFound();
  const jar = await cookies();
  const mode = parseMode(String(formData.get("mode") ?? ""));
  if (mode) {
    jar.set(PREVIEW_COOKIE, mode, {
      path: BASE_PATH || "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.VERCEL === "1",
      maxAge: 60 * 60,
    });
  } else {
    jar.delete({ name: PREVIEW_COOKIE, path: BASE_PATH || "/" });
  }
  redirect("/migration-status");
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: "flex", gap: 2, py: 0.75, borderBottom: "1px solid", borderColor: "divider" }}>
      <Typography sx={{ width: 200, flex: "none", color: "text.secondary", fontSize: 14 }}>{label}</Typography>
      <Typography sx={{ fontSize: 14, fontWeight: 500, wordBreak: "break-all" }}>{value}</Typography>
    </Box>
  );
}

/**
 * Owner-only status page: what the server clock says, which mode each rule
 * picks, and buttons to preview a mode for this browser only. Hidden (404)
 * from everyone else on production.
 */
export default async function MigrationStatusPage() {
  if (!(await canUse())) notFound();

  const config = readMigrationConfig();
  const now = serverNow();
  const jar = await cookies();
  const preview = parseMode(jar.get(PREVIEW_COOKIE)?.value);
  const scheduled = resolveMigrationMode(config, now);
  const effective = resolveMigrationMode(config, now, preview);

  return (
    <Box sx={{ maxWidth: 760, mx: "auto", p: { xs: 2, sm: 4 } }}>
      <Typography component="h1" sx={{ fontWeight: 700, fontSize: 22, mb: 2 }}>
        สถานะการย้ายระบบ
      </Typography>
      {config.errors.map((e) => (
        <Alert key={e} severity="warning" sx={{ mb: 1 }}>
          {e}
        </Alert>
      ))}
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
        <Row label="Deployment" value={IS_LEGACY_DEPLOYMENT ? "โดเมนเดิม (base path ว่าง)" : `เว็บใหม่ (base path ${BASE_PATH})`} />
        <Row label="เวลา server (Asia/Bangkok)" value={thaiDateTime(now)} />
        <Row label="โหมดตามตารางเวลา" value={`${scheduled.mode} (${scheduled.reason})`} />
        <Row label="โหมดที่เบราว์เซอร์นี้เห็น" value={`${effective.mode}${preview ? ` — กำลัง preview ${preview}` : ""}`} />
        <Row label="MIGRATION_READY" value={config.ready ? "true (อนุมัติแล้ว)" : "false (ยังไม่เปิดย้ายระบบ)"} />
        <Row label="MIGRATION_MODE_OVERRIDE" value={config.override ?? "—"} />
        <Row label="เริ่มแสดง Banner" value={thaiDateTime(config.announcementAt)} />
        <Row label="ย้ายระบบ (cutover)" value={thaiDateTime(config.cutoverAt)} />
        <Row label="Redirect ถาวร (301)" value={thaiDateTime(config.redirectAt)} />
        <Row label="ปลายทาง" value={config.targetUrl} />
      </Paper>

      <Typography sx={{ fontWeight: 600, mt: 3, mb: 1 }}>Preview เฉพาะเบราว์เซอร์นี้ (1 ชั่วโมง)</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        โหมด MIGRATED และ PERMANENT_REDIRECT ยังต้องมี MIGRATION_READY=true ถึงจะ preview ได้
        เหมือนกับระบบจริง
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        {MIGRATION_MODES.map((mode) => (
          <form key={mode} action={setPreview}>
            <input type="hidden" name="mode" value={mode} />
            <Button type="submit" variant={preview === mode ? "contained" : "outlined"} size="small">
              {mode}
            </Button>
          </form>
        ))}
        <form action={setPreview}>
          <input type="hidden" name="mode" value="" />
          <Button type="submit" color="inherit" size="small">
            ล้าง preview
          </Button>
        </form>
      </Stack>
    </Box>
  );
}
