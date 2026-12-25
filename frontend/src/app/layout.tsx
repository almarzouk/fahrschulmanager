import type { Metadata, Viewport } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FahrschulManager", template: "%s · FahrschulManager" },
  description: "Verwaltung für Fahrschulen: Schüler, Fahrstunden, Fahrlehrer und Rechnungen.",
  robots: process.env.NEXT_PUBLIC_DEMO_MODE === "true" ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = {
  themeColor: "#ffcc00",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className="h-full">
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
