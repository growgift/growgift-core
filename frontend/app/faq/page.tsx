import type { Metadata } from "next";
import { FAQS } from "@/lib/content";

export const metadata: Metadata = { title: "FAQ — GrowGift" };

export default function Faq() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold mb-8">Frequently asked questions</h1>
      <div className="divide-y divide-ink/10 border-y border-ink/10">
        {FAQS.map((f) => (
          <details key={f.q} className="group py-4">
            <summary className="cursor-pointer list-none flex items-center justify-between gap-4 font-semibold text-lg">
              {f.q}
              <span aria-hidden="true" className="text-bronze transition-transform group-open:rotate-45 text-2xl leading-none">+</span>
            </summary>
            <p className="mt-3 text-ink/75 leading-relaxed">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
