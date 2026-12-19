import type { Metadata, Viewport } from "next";
import { Google_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { brand } from "@bulten/email-templates";
import { introInitScript } from "@/components/site/intro-script";
import { themeInitScript } from "@/components/theme/theme-script";
import "./globals.css";

// Google Sans, değişken (variable) sürüm: wght + GRAD + opsz eksenleri ve italik.
const googleSans = Google_Sans({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["GRAD", "opsz"],
  display: "swap",
  variable: "--font-google-sans",
});

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.tagline,
  applicationName: brand.name,
  // iPhone'da "Ana Ekrana Ekle" ile kurulunca tam ekran açılır, adı "Bülten" görünür.
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6FAF9" },
    { media: "(prefers-color-scheme: dark)", color: "#102426" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className={googleSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript + introInitScript }} />
      </head>
      <body className="min-h-screen bg-white font-sans text-gray-900 antialiased">{children}</body>
    </html>
  );
}
