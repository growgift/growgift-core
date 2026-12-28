"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";

// The family tree now lives on the account page. This address is still used by sign-up and older links, and
// signing in first from here keeps the "parent" sign-up journey.
export default function FamilyRedirect() {
  const session = useRequireAuth();
  const router = useRouter();

  useEffect(() => {
    if (session) router.replace("/profile?tab=family");
  }, [session, router]);

  return null;
}
