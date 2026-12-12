import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Avatar from "@mui/material/Avatar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Link from "@mui/material/Link";
import { auth, signIn } from "@/auth";
import { ROOM_NAME } from "@/lib/booking-rules";
import { IS_LEGACY_DEPLOYMENT, safeNextPath, withBase } from "@/lib/base-path";
import { MigrationBanner } from "@/components/migration/migration-banner";
import { RITTHIART_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: `เข้าสู่ระบบ · ระบบจอง${ROOM_NAME}`,
  robots: { index: false, follow: true },
};

// Where people go after signing in when no ?next= was given. The legacy
// domain keeps its old behaviour (calendar at "/").
const DEFAULT_AFTER_LOGIN = IS_LEGACY_DEPLOYMENT ? "/" : "/calendar";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next) ?? DEFAULT_AFTER_LOGIN;

  const session = await auth();
  if (session?.user) {
    redirect(next);
  }

  return (
    <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <MigrationBanner />
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
          p: 3,
        }}
      >
        <Paper
          component="main"
          variant="outlined"
          sx={{ p: 4, maxWidth: 380, width: "100%", textAlign: "center", borderRadius: 4 }}
        >
          <Avatar
            variant="rounded"
            src={withBase("/205.png")}
            alt="ห้องประชุม 205"
            sx={{ width: 56, height: 56, mx: "auto", mb: 2 }}
          />
          <Typography component="h1" sx={{ fontWeight: 600, fontSize: 18 }}>
            ระบบจอง{ROOM_NAME}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            เข้าสู่ระบบด้วยบัญชี LINE เพื่อจองห้องประชุม
          </Typography>
          {params.error && (
            <Alert severity="warning" sx={{ mt: 2, textAlign: "left" }}>
              เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง
            </Alert>
          )}
          <Box
            component="form"
            sx={{ mt: 3 }}
            action={async () => {
              "use server";
              await signIn("line", { redirectTo: withBase(next) });
            }}
          >
            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              sx={{ bgcolor: "#06C755", "&:hover": { bgcolor: "#05B34C" } }}
            >
              เข้าสู่ระบบด้วย LINE
            </Button>
          </Box>
        </Paper>
        <Typography variant="caption" color="text.secondary">
          Powered by{" "}
          <Link href={RITTHIART_URL} color="inherit" underline="hover" sx={{ fontWeight: 600 }}>
            Ritthiart
          </Link>
        </Typography>
      </Box>
    </Box>
  );
}
