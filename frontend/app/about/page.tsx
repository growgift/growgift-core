import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Our story — GrowGift" };

// NOTE for the founder: this page is a starting point written from what the
// product does. Replace it with your own story and photos.
export default function About() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 space-y-8">
      <h1 className="font-display text-5xl font-semibold">Our story</h1>
      <p className="text-lg text-ink/80 leading-relaxed">
        Most of us have thought, <em>&ldquo;I wish I&rsquo;d started investing earlier.&rdquo;</em> The best head start
        you can give a child is time, and a gift that grows with them is a good way to begin.
      </p>
      <p className="text-ink/80 leading-relaxed">
        GrowGift lets you give a piece of a real share, on its own or in a gift box that teaches money lessons. The person
        who receives it becomes an owner of a company they know and love, in an account in their own name.
      </p>
      <p className="text-ink/80 leading-relaxed">
        For families, GrowGift also gives children a safe, view-only space to follow their money, and gives parents simple
        tools to reward chores and build good habits early.
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link href="/gift/new" className="rounded-full bg-brand text-white px-6 py-3 font-semibold hover:bg-brand-deep transition-colors">
          Buy a Gift
        </Link>
        <Link href="/how-it-works" className="rounded-full border-[1.5px] border-ink px-6 py-3 font-semibold hover:bg-sand-soft transition-colors">
          How it works
        </Link>
      </div>
    </div>
  );
}
