import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { AppProvider } from "@/lib/appctx";
import Shell from "@/components/Shell";

export const metadata: Metadata = {
  title: "SADDAM PLAYER — Professional IPTV & Media Player",
  description: "SADDAM PLAYER: complete professional IPTV & media player — Live TV, Movies, Series, Catch-up, Radio, EPG.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-512.png" },
};

export const viewport: Viewport = {
  themeColor: "#0a1120",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-[#0a1120] text-white antialiased">
        <I18nProvider>
          <AppProvider>
            <Shell>{children}</Shell>
          </AppProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
