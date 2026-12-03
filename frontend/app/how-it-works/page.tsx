import type { Metadata } from "next";
import Link from "next/link";
import { GiftingSteps } from "@/components/GiftingSteps";

export const metadata: Metadata = { title: "How it works — GrowGift" };

export default function HowItWorks() {
  return (
    <>
      <div className="mx-auto max-w-6xl px-5 pt-16">
        <h1 className="font-display text-5xl font-semibold">How GrowGift works</h1>
        <p className="mt-4 text-ink/75 max-w-2xl">
          Gifting a share takes a few minutes. Here is what happens from the moment you choose a company to the day it
          becomes theirs.
        </p>
      </div>
      <GiftingSteps heading="Gifting in 3 simple steps" />
      <div className="mx-auto max-w-6xl px-5 -mt-8 flex flex-wrap gap-3">
        <Link href="/gift/new" className="rounded-full bg-brand text-white px-6 py-3 font-semibold hover:bg-brand-deep transition-colors">
          Buy a Gift
        </Link>
        <Link href="/faq" className="rounded-full border-[1.5px] border-ink px-6 py-3 font-semibold hover:bg-sand-soft transition-colors">
          Read the FAQ
        </Link>
      </div>
    </>
  );
}
