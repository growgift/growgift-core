"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { parseSession } from "@/lib/auth";

/** Tells a signed-in person their account is read-only. The server enforces it; this only explains. */
export function ReadOnlyBanner() {
  const pathname = usePathname();
  const [readOnly, setReadOnly] = useState(false);

  // Re-checked on each page change, which covers signing in, signing out and subscribing.
  useEffect(() => {
    setReadOnly(parseSession()?.billingOk === false);
  }, [pathname]);

  if (!readOnly) return null;
  return (
    <p role="status" className="border-b border-sand-deep bg-sand/40 px-5 py-2 text-center text-sm">
      Your account is read-only because your free period or subscription has ended.{" "}
      <Link href="/subscribe" className="font-semibold underline">
        Subscribe to make changes
      </Link>
    </p>
  );
}
