import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import Nav from "@/components/Nav";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

export const metadata: Metadata = {
  title: "Retour Check", description: "Check a customer's return history before you ship.",
  manifest: "/manifest.json", appleWebApp: { capable: true, title: "Retour" },
};
export const viewport: Viewport = { themeColor: "#0a7a5a", width: "device-width", initialScale: 1 };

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
