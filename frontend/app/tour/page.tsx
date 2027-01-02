"use client";

import { useEffect, useState } from "react";
import { Journey } from "@/components/Journey";
import { parseSession } from "@/lib/auth";
import { journeyFor } from "@/lib/journey";

export default function TourPage() {
  const [role, setRole] = useState<string | null>(null);
  useEffect(() => setRole(parseSession()?.role ?? null), []);

  return (
    <div className="mx-auto max-w-xl px-5 py-16 space-y-6">
      <h1 className="text-center font-display text-5xl font-semibold">GrowGift Tour</h1>
      <div className="ticket p-7">
        <Journey steps={journeyFor(role)} />
      </div>
    </div>
  );
}
