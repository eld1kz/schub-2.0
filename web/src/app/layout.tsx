import type { Metadata } from "next";
import { Suspense } from "react";
import { IBM_Plex_Mono, Instrument_Sans, Noto_Sans, Noto_Sans_KR } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

// Instrument Sans has no Cyrillic or Hangul: Russian and Korean use these, fetched only when a page has such text
const notoSans = Noto_Sans({ variable: "--font-noto-sans", preload: false });
const notoSansKr = Noto_Sans_KR({ variable: "--font-noto-sans-kr", preload: false });

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Schub",
  description: "Find teammates and share ideas with other students.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${instrumentSans.variable} ${notoSans.variable} ${notoSansKr.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <Suspense>{children}</Suspense>
      </body>
    </html>
  );
}
