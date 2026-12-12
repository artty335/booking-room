"use client";

import { createTheme } from "@mui/material/styles";

// Fixed light theme — colors never depend on the device's dark/light setting.
// Palette follows ritthiart.com's tokens (app/globals.css there: --t-green,
// --t-ink, --t-bg …) so the booking product reads as part of the same site.
const theme = createTheme({
  colorSchemes: { light: true, dark: false },
  cssVariables: true,
  palette: {
    mode: "light",
    primary: {
      main: "#4A842F",
      dark: "#3B7025",
      contrastText: "#ffffff",
    },
    background: {
      default: "#FBF8EE",
      paper: "#ffffff",
    },
    text: {
      primary: "#2C3A2A",
      secondary: "#697664",
    },
    divider: "#E9E5D5",
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: "var(--font-plex-thai), system-ui, sans-serif",
    button: { textTransform: "none", fontWeight: 500 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
  },
});

export default theme;
