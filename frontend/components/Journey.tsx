"use client";

import { useState } from "react";
import Link from "next/link";
import { GGIcon } from "@/components/GGIcon";
import type { JourneyStep } from "@/lib/journey";

/** The tour, one step at a time. onClose is given when it sits in a pop-up. */
export function Journey({ steps, onClose }: { steps: JourneyStep[]; onClose?: () => void }) {
  const [at, setAt] = useState(0);
  const index = Math.min(at, steps.length - 1);
  const step = steps[index];
  const last = index === steps.length - 1;
  const secondary = "rounded-full border-[1.5px] border-ink px-5 py-2 text-sm font-semibold hover:bg-sand-soft disabled:opacity-30";
  const primary = "rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-deep";

  return (
    <div className="space-y-5 text-center">
      <p className="text-xs font-bold uppercase tracking-wider text-bronze">
        Step {index + 1} of {steps.length}
      </p>
      <div aria-live="polite" className="flex min-h-[15rem] flex-col items-center justify-center gap-3">
        <GGIcon name={step.icon} badge className="h-20 w-20" />
        <h2 className="font-display text-3xl font-semibold">{step.title}</h2>
        <p className="max-w-sm text-ink/75">{step.text}</p>
        {step.link && (
          <Link href={step.link.href} onClick={onClose} className="text-sm font-bold text-bronze hover:underline">
            {step.link.label} →
          </Link>
        )}
      </div>
      <div className="flex justify-center gap-2">
        {steps.map((s, i) => (
          <button
            key={s.title}
            type="button"
            onClick={() => setAt(i)}
            aria-label={`Step ${i + 1}: ${s.title}`}
            aria-current={i === index ? "step" : undefined}
            className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-brand" : "w-2.5 bg-ink/20 hover:bg-ink/40"}`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => setAt(index - 1)} disabled={index === 0} className={secondary}>
          Back
        </button>
        {onClose && !last && (
          <button type="button" onClick={onClose} className="text-sm text-ink/60 hover:underline">
            Skip tour
          </button>
        )}
        {last && !onClose ? (
          <button type="button" onClick={() => setAt(0)} className={primary}>
            Start again
          </button>
        ) : (
          <button type="button" onClick={() => (last ? onClose?.() : setAt(index + 1))} className={primary}>
            {last ? "Finish" : "Next"}
          </button>
        )}
      </div>
    </div>
  );
}
