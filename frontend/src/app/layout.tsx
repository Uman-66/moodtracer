import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { Splash } from "@/components/layout/Splash";
import { Providers } from "@/components/providers/Providers";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Moodtracer — Year in Pixels", template: "%s · Moodtracer" },
  description: "A private mood journal with a continuous year in pixels.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080e1c",
};

// Applies the saved theme before first paint so light mode does not flash
// dark on launch. Only sets attributes on <html>; React owns every DOM node.
const THEME_BOOT_SCRIPT = `try{var raw=localStorage.getItem("moodtracer.settings.v1");if(raw){var s=JSON.parse(raw);if(s&&(s.appearance==="light"||s.appearance==="dark")){document.documentElement.dataset.theme=s.appearance;document.documentElement.style.colorScheme=s.appearance;}}}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${geist.variable} ${geistMono.variable} ${instrument.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <Splash />
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
