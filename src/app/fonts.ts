import { Chakra_Petch, IBM_Plex_Sans_Thai_Looped } from "next/font/google";

// The same two families ritthiart.com uses: Plex Sans Thai Looped for body
// text, Chakra Petch for display type (headlines, big numbers in Wrapped).
export const plexThai = IBM_Plex_Sans_Thai_Looped({
  variable: "--font-plex-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Only the public/marketing pages and Wrapped use the display face, so it is
// applied (and preloaded) by those routes, not by the root layout.
export const chakra = Chakra_Petch({
  variable: "--font-chakra",
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});
