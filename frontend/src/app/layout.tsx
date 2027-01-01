import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${geist.variable} ${geistMono.variable} ${instrument.variable}`}>
      <body>
        <div
          id="moodtracer-splash"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#080e1c",
            transition: "opacity 200ms ease",
          }}
        >
          <div style={{ textAlign: "center", color: "#c8dce8" }}>
            <svg viewBox="0 0 28 18" width="56" height="36" fill="none" aria-hidden="true">
              <path d="M3 13.5 C 7.5 12.6, 9 5.4, 14 6.2 S 19.5 11.6, 25 4.4" stroke="#7FC0C4" strokeWidth="1.1" strokeLinecap="round" />
              <circle cx="3" cy="13.5" r="2" fill="#7FC0C4" />
              <circle cx="14" cy="6.2" r="2" fill="#91C8E3" />
              <circle cx="25" cy="4.4" r="2" fill="#C1E3F2" />
            </svg>
            <div style={{ marginTop: 12, fontFamily: "serif", fontSize: 22 }}>Moodtracer</div>
            <div style={{ marginTop: 4, fontSize: 12, opacity: 0.7 }}>A year in pixels</div>
          </div>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var hide=function(){var s=document.getElementById('moodtracer-splash');if(s&&s.dataset.hiding!=='1'){s.dataset.hiding='1';s.style.opacity='0';setTimeout(function(){s.remove();},220);}};if(document.readyState!=='loading'){hide();}else{document.addEventListener('DOMContentLoaded',hide,{once:true});window.addEventListener('load',hide,{once:true});}})();",
          }}
        />
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
