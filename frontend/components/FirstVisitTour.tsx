"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { parseSession } from "@/lib/auth";
import { journeyFor, mayOpenTour } from "@/lib/journey";
import { Journey } from "@/components/Journey";
import { Modal } from "@/components/FamilyModals";

/** Opens the tour the first time an account is signed in. */
export function FirstVisitTour() {
  const pathname = usePathname();
  const [open, setOpen] = useState<{ userId: string; role: string } | null>(null);

  useEffect(() => {
    const session = parseSession();
    // Signed out, or someone else signed in: whatever was open isn't theirs.
    setOpen((o) => (o && o.userId === session?.userId ? o : null));
    if (!session || !mayOpenTour(pathname)) return;
    let cancelled = false;
    api
      .tourStatus()
      .then((t) => !cancelled && !t.seen && setOpen({ userId: session.userId, role: session.role }))
      .catch(() => {}); // the tour is a nicety; never get in the way
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  if (!open || !mayOpenTour(pathname)) return null;

  function close() {
    setOpen(null);
    api.markTourSeen().catch(() => {});
  }

  return (
    <Modal title="GrowGift Tour" onClose={close}>
      <Journey steps={journeyFor(open.role)} onClose={close} />
    </Modal>
  );
}
