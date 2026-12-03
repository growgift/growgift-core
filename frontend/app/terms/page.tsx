import type { Metadata } from "next";
import { TERMS_SECTIONS } from "@/lib/content";

export const metadata: Metadata = { title: "Terms & conditions — GrowGift" };

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 space-y-8">
      <h1 className="font-display text-5xl font-semibold">Terms &amp; conditions</h1>
      {TERMS_SECTIONS.map((s) => (
        <section key={s.title} className="space-y-2">
          <h2 className="font-display text-3xl font-semibold">{s.title}</h2>
          {s.body.map((p) => (
            <p key={p} className="text-ink/80 leading-relaxed">
              {p}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
