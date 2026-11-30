import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { IntlProvider } from "@/i18n/provider";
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

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: "Schub", description: t("description") };
}

// The page's language comes from the request (a cookie), so nothing above it can be prerendered
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense>
      <Document>{children}</Document>
    </Suspense>
  );
}

async function Document({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${instrumentSans.variable} ${notoSans.variable} ${notoSansKr.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <IntlProvider locale={locale} messages={await getMessages()} timeZone="UTC">
          <Suspense>{children}</Suspense>
        </IntlProvider>
      </body>
    </html>
  );
}
