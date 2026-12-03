import { GIFTING_STEPS } from "@/lib/content";

export function GiftingSteps({ heading = "Gifting in 3 simple steps" }: { heading?: string }) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <h2 className="font-display text-4xl lg:text-5xl font-semibold mb-12">{heading}</h2>
      <div className="grid gap-8 md:grid-cols-3">
        {GIFTING_STEPS.map((s) => (
          <div key={s.n} className="rounded-2xl border border-ink/15 bg-white p-6 shadow-card">
            <p className="font-mono text-bronze font-semibold">{s.n}</p>
            <h3 className="font-display text-3xl mt-3 mb-3">{s.title}</h3>
            <ul className="space-y-2 text-sm text-ink/75 leading-relaxed list-disc pl-5 marker:text-bronze">
              {s.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
