import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Box from "@mui/material/Box";
import Avatar from "@mui/material/Avatar";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Link from "@mui/material/Link";
import { auth } from "@/auth";
import { BookingCalendar } from "@/components/booking-calendar";
import { SignOutButton } from "@/components/sign-out-button";
import { MigrationBanner } from "@/components/migration/migration-banner";
import { WrappedPromo } from "@/components/wrapped/wrapped-promo";
import { ROOM_NAME } from "@/lib/booking-rules";
import { withBase } from "@/lib/base-path";
import { RITTHIART_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: `ปฏิทินการจอง · ${ROOM_NAME}`,
  robots: { index: false, follow: false },
};

export default async function CalendarPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <MigrationBanner />
      <AppBar
        position="static"
        color="inherit"
        elevation={0}
        sx={{ borderBottom: "1px solid", borderColor: "divider", bgcolor: "background.paper" }}
      >
        <Container maxWidth="md" disableGutters>
          <Toolbar sx={{ gap: 1.5 }}>
            <Avatar alt="205" src={withBase("/205.png")} />
            <Box sx={{ flexGrow: 1, lineHeight: 1.1 }}>
              <Typography sx={{ fontWeight: 600, fontSize: 15, lineHeight: 1.2 }}>
                {ROOM_NAME}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                ระบบจองห้องประชุม
              </Typography>
            </Box>
            {session.user.image && (
              <Avatar src={session.user.image} alt="" sx={{ width: 32, height: 32 }} />
            )}
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ display: { xs: "none", sm: "block" } }}
            >
              {session.user.name}
            </Typography>
            <SignOutButton />
          </Toolbar>
        </Container>
      </AppBar>
      <Container maxWidth="md" disableGutters sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <WrappedPromo />
        <BookingCalendar
          currentUserId={session.user.id}
          isAdmin={session.user.role === "ADMIN"}
        />
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ textAlign: "center", pb: 2, px: 2 }}
        >
          Powered by{" "}
          <Link href={RITTHIART_URL} color="inherit" underline="hover" sx={{ fontWeight: 600 }}>
            Ritthiart
          </Link>
        </Typography>
      </Container>
    </Box>
  );
}
