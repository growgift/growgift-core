import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteNav } from "@/components/SiteNav";

export function AppHeader() {
  return (
    <header className="border-b border-ink/10 bg-canvas/95 backdrop-blur sticky top-0 z-40">
      <div className="mx-auto max-w-6xl px-5 h-16 flex items-center justify-between">
        <Link href="/" aria-label="GrowGift home">
          <Logo />
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
