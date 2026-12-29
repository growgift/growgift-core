import Link from "next/link";
import { GGIcon } from "@/components/GGIcon";
import { PhotoSlot } from "@/components/PhotoSlot";
import { GiftingSteps } from "@/components/GiftingSteps";
import { FAMILY } from "@/lib/content";

export default function Landing() {
  return (
    <>
      {/* Hero */}
      <section className="grain border-b border-ink/10">
        <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20 grid gap-12 lg:grid-cols-2 lg:items-center">
          <div className="space-y-6">
            <h1 className="font-display text-5xl lg:text-6xl leading-[1.05] font-bold uppercase tracking-tight">
              Gift a share.
              <br />
              Grow their future.
            </h1>
            <p className="text-lg text-ink/75 max-w-lg">
              Ever caught yourself thinking, <em>&ldquo;I wish I&rsquo;d started investing earlier&rdquo;</em>? Gift a
              piece of a share in a premium keepsake box that teaches money lessons, launching their journey as an owner.
            </p>
            <div>
              <Link
                href="/gift/new"
                className="inline-block rounded-full bg-brand text-white px-8 py-3.5 font-semibold hover:bg-brand-deep transition-colors"
              >
                Buy a Gift <span aria-hidden="true">→</span>
              </Link>
            </div>
            <p className="text-sm text-ink/60">
              <Link href="/terms" className="underline underline-offset-2 hover:text-bronze">
                Terms and conditions apply.
              </Link>
            </p>
          </div>
          <div className="flex justify-center lg:justify-end">
            <PhotoSlot
              src="/gallery/gift-box-inside.jpg"
              alt="The GrowGift gift box, opened to show the engraved share certificate, a small gift and a ribbon"
              label="Photo: the gift box"
              className="aspect-square w-full max-w-lg rounded-3xl shadow-card"
            />
          </div>
        </div>
      </section>

      <GiftingSteps />

      {/* Family */}
      <section className="bg-ink text-white">
        <div className="mx-auto max-w-6xl px-5 py-20 grid gap-12 lg:grid-cols-2 lg:items-center">
          <div className="space-y-6">
            <h2 className="font-display text-4xl lg:text-5xl font-semibold leading-tight">{FAMILY.heading}</h2>
            <p className="text-white/80 max-w-lg">{FAMILY.description}</p>
            <ul className="space-y-2 text-white/90">
              {FAMILY.features.map((f) => (
                <li key={f.bold} className="flex gap-3">
                  <GGIcon name="check" className="h-4 w-4 text-sand" />
                  <span>
                    <strong>{f.bold}</strong> {f.rest}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              href="/family"
              className="inline-block rounded-full bg-sand text-ink px-6 py-3 font-semibold hover:bg-white transition"
            >
              {FAMILY.cta}
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {FAMILY.jars.map((j) => (
              <div key={j.name} className="rounded-2xl bg-white text-ink p-5 text-center space-y-1">
                <p className="font-display text-2xl">{j.name}</p>
                <p className="font-mono text-2xl font-semibold text-bronze">{j.pct}</p>
                <p className="text-xs text-ink/65">{j.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
