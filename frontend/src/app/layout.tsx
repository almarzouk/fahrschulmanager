import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FahrschulManager", template: "%s · FahrschulManager" },
  description: "Verwaltung für Fahrschulen: Schüler, Fahrstunden, Fahrlehrer und Rechnungen.",
  robots: process.env.NEXT_PUBLIC_DEMO_MODE === "true" ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
