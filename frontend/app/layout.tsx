import type { Metadata } from "next";
import { Cormorant_Garamond, Nunito_Sans, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Logo } from "@/components/Logo";
import { ReadOnlyBanner } from "@/components/ReadOnlyBanner";
import { FirstVisitTour } from "@/components/FirstVisitTour";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});
const nunito = Nunito_Sans({ subsets: ["latin"], variable: "--font-nunito" });
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "GrowGift — give a share, grow a future",
  description:
    "Gift real fractional shares in a beautiful box. They unwrap it, scan the code, and own a piece of a company they love.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body
        className={`${display.variable} ${nunito.variable} ${mono.variable} font-body antialiased min-h-screen flex flex-col`}
      >
        <AppHeader />
        <ReadOnlyBanner />
        <FirstVisitTour />

        <main className="flex-1">{children}</main>

        <footer className="border-t border-ink/10 mt-24 bg-sand-soft">
          <div className="mx-auto max-w-6xl px-5 py-10 text-sm text-ink/70 space-y-3">
            <Logo />
            <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-1 font-semibold text-ink">
              <Link href="/about" className="hover:text-bronze">Our story</Link>
              <Link href="/how-it-works" className="hover:text-bronze">How it works</Link>
              <Link href="/faq" className="hover:text-bronze">FAQ</Link>
              <Link href="/terms" className="hover:text-bronze">Terms &amp; conditions</Link>
            </nav>
            <p>
              GrowGift Pty Ltd. Securities are held with our partner broker until redemption.
              Investing involves risk, including loss of principal. Nothing here is financial
              advice.
            </p>
            <p>ABN 00 000 000 000 · AFSL pending · Sydney, Australia</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
