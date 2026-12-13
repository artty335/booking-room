"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";

// "Close for now": the notice comes back after a day, so nobody misses the
// move because they dismissed it once a week earlier.
const HIDE_FOR_MS = 24 * 60 * 60 * 1000;

function readHidden(key: string): boolean {
  try {
    const until = Number(window.localStorage.getItem(key));
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

export function MigrationBannerView({
  title,
  message,
  teaser,
  linkHref,
  dismissKey,
}: {
  title: string;
  message: string;
  teaser?: string;
  linkHref: string | null;
  dismissKey: string;
}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // localStorage only exists in the browser, so the check runs after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once on mount
    if (readHidden(dismissKey)) setHidden(true);
  }, [dismissKey]);

  if (hidden) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(dismissKey, String(Date.now() + HIDE_FOR_MS));
    } catch {
      // Storage blocked (private mode): hide for this page view only.
    }
    setHidden(true);
  };

  return (
    <Box
      component="aside"
      role="region"
      aria-label={title}
      data-testid="migration-banner"
      sx={{
        bgcolor: "#EAF4DA",
        borderBottom: "1px solid #D5E3C2",
        color: "#2C3A2A",
      }}
    >
      <Container maxWidth="md" disableGutters>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, px: 2, py: 1.25 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700, fontSize: 14, lineHeight: 1.5 }}>{title}</Typography>
            <Typography sx={{ fontSize: 13.5, lineHeight: 1.6, color: "#48583F" }}>
              {message}
              {linkHref && (
                <>
                  {" "}
                  <Link
                    href={linkHref}
                    underline="always"
                    sx={{ color: "#3B7025", fontWeight: 600, whiteSpace: "nowrap" }}
                  >
                    ไปยังเว็บไซต์ใหม่
                  </Link>
                </>
              )}
            </Typography>
            {teaser && (
              <Typography sx={{ fontSize: 13.5, lineHeight: 1.6, color: "#2C3A2A", mt: 0.5 }} data-testid="migration-banner-teaser">
                <Box component="span" sx={{ fontWeight: 700, color: "#3B7025" }}>
                  ใหม่ · 2026 Meeting Wrapped
                </Box>{" "}
                {teaser}
              </Typography>
            )}
          </Box>
          <IconButton
            size="small"
            onClick={dismiss}
            aria-label="ปิดประกาศชั่วคราว"
            sx={{ color: "#697664", mt: -0.25 }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </Container>
    </Box>
  );
}
