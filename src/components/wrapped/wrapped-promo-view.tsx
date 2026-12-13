"use client";

import { useState } from "react";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { BASE_PATH } from "@/lib/base-path";
import { WRAPPED_PROMO_COOKIE } from "./promo-cookie";

export function WrappedPromoView() {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  const dismiss = () => {
    const maxAge = 60 * 60 * 24 * 120;
    document.cookie = `${WRAPPED_PROMO_COOKIE}=dismissed; Path=${BASE_PATH || "/"}; Max-Age=${maxAge}; SameSite=Lax`;
    setOpen(false);
  };

  return (
    <Box sx={{ px: { xs: 1.5, sm: 3 }, pt: { xs: 1.5, sm: 3 } }}>
      <Box
        component="section"
        aria-labelledby="wrapped-promo-title"
        data-testid="wrapped-promo"
        sx={{
          position: "relative",
          overflow: "hidden",
          borderRadius: 3,
          bgcolor: "#16260F",
          color: "#FBF8EE",
          px: { xs: 2, sm: 3 },
          py: { xs: 2, sm: 2.5 },
          pr: { xs: 6, sm: 8 },
        }}
      >
        {/* Three stacked bars: the same "year of bookings" motif Wrapped opens with. */}
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            right: { xs: -18, sm: 18 },
            bottom: -12,
            display: "flex",
            alignItems: "flex-end",
            gap: "6px",
            opacity: { xs: 0.35, sm: 0.9 },
            "& span": { width: 14, borderRadius: "7px 7px 0 0", display: "block" },
          }}
        >
          <span style={{ height: 34, background: "#4A842F" }} />
          <span style={{ height: 58, background: "#8CC63F" }} />
          <span style={{ height: 82, background: "#F3B93C" }} />
        </Box>
        <Typography
          id="wrapped-promo-title"
          component="h2"
          sx={{ fontFamily: "var(--font-chakra), var(--font-plex-thai), sans-serif", fontWeight: 700, fontSize: { xs: 20, sm: 22 }, lineHeight: 1.2 }}
        >
          2026 Wrapped is here!
        </Typography>
        <Typography sx={{ mt: 0.5, fontSize: 14, color: "rgba(251,248,238,.78)", maxWidth: 460 }}>
          ย้อนดูเรื่องราวและทุกช่วงเวลาที่เราร่วมสร้างขึ้นในปี 2026
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.75 }}>
          <Button
            component={NextLink}
            href="/recap/2026"
            variant="contained"
            size="small"
            sx={{ bgcolor: "#8CC63F", color: "#16260F", fontWeight: 700, "&:hover": { bgcolor: "#9fd456" } }}
          >
            ดูภาพรวมแห่งปี
          </Button>
          <Button
            component={NextLink}
            href="/recap/2026/me"
            variant="outlined"
            size="small"
            sx={{ color: "#FBF8EE", borderColor: "rgba(251,248,238,.45)", fontWeight: 600 }}
          >
            ดู Wrapped ของคุณ
          </Button>
        </Box>
        <IconButton
          onClick={dismiss}
          aria-label="ปิดการ์ด Wrapped"
          size="small"
          sx={{ position: "absolute", top: 8, right: 8, color: "rgba(251,248,238,.7)" }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
    </Box>
  );
}
