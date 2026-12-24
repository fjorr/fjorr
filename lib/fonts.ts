import localFont from "next/font/local";
import { preload } from "react-dom";
import "./fonts.css"; // Inter, Inter Tight, JetBrains Mono, Courier Prime

/** CircularXX Web Bold — licensed for fjorr.com. About sentences. */
const circularXXBold = localFont({
  src: "../public/fonts/CircularXXWeb-Bold.woff2",
  weight: "700",
  style: "normal",
  variable: "--font-circular",
  display: "swap",
  preload: false,
});

/** CircularXX Web Black — licensed for fjorr.com. Headlines. */
const circularXXBlack = localFont({
  src: "../public/fonts/CircularXXWeb-Black.woff2",
  weight: "900",
  style: "normal",
  variable: "--font-circular-black",
  display: "swap",
  preload: true,
});

export const fontVariables = `${circularXXBold.variable} ${circularXXBlack.variable}`;

/** Every page uses Inter: ask for it early. Call from each layout that renders <html>. */
export function preloadFonts() {
  preload("/fonts/google/inter-latin.woff2", {
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  });
}
