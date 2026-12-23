import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import Nav from "@/components/Nav";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

export const metadata: Metadata = {
  title: { default: "0ret", template: "%s · 0ret" },
  description: "Check a customer's return history before you ship. Cash-on-delivery tools for sellers in Algeria.",
  applicationName: "0ret", manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "0ret", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: { title: "0ret", description: "Know before you ship: return history for cash-on-delivery orders.", type: "website", siteName: "0ret" },
};
export const viewport: Viewport = { themeColor: "#0a7a5a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={manrope.variable}>
      <body>
        <Providers>
          <Nav />
          <main className="pb-28 md:pb-12 md:pl-60">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
