"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SiteNav } from "@/components/SiteNav";

// While someone is building and paying for a gift the full menu is a distraction, so those pages show
// just the logo (each page shows its own "Step n of 3" in the corner).
const FOCUSED_PREFIXES = ["/gift/new", "/checkout"];

export function AppHeader() {
  const pathname = usePathname() ?? "";
  const focused = FOCUSED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  return (
    <header className="border-b border-ink/10 bg-white/95 backdrop-blur sticky top-0 z-40">
      <div className="mx-auto max-w-6xl px-5 h-16 flex items-center justify-between">
        <Link href="/" aria-label="GrowGift home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-horizontal-navy.png" alt="GrowGift" width={160} height={34} className="h-8 w-auto" />
        </Link>
        {focused ? null : <SiteNav />}
      </div>
    </header>
  );
}
