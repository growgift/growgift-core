import { type JarBalances, type JarChoice, type JarGoal } from "@/lib/api";
import { JARS, jarTotal } from "@/lib/jars";
import { aud } from "@/lib/family";
import { GGIcon } from "@/components/GGIcon";

/** A child's three standard jars on the parent's page. */
export function JarCards({ jars, choices, weekly, onInvest }: { jars: JarBalances; choices: JarChoice[]; weekly: JarGoal[]; onInvest: () => void }) {
  return (
    <section aria-label="Jars" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-3xl font-semibold">Jars</h2>
        <p className="text-sm text-ink/60">In the three jars: {aud(jarTotal(jars))}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {JARS.map((j) => {
          const pick = choices.find((c) => c.jar === j.kind);
          const amount = weekly.find((g) => g.jar === j.kind)?.weeklyAud;
          return (
            <article key={j.key} className="flex flex-col items-center gap-2 rounded-2xl border border-sand-deep bg-sand-soft p-5 text-center">
              <GGIcon name={j.icon} badge className="h-14 w-14" />
              <h3 className="font-display text-2xl font-semibold">{j.label} jar</h3>
              <p className="font-mono text-2xl font-semibold">{aud(jars[j.key])}</p>
              <p className="text-sm text-ink/60">
                {pick ? pick.name : "Nothing chosen yet"}
                {amount ? ` · ${aud(amount)} a week` : ""}
              </p>
              <button type="button" onClick={onInvest} className="mt-auto rounded-full border-[1.5px] border-ink bg-white px-5 py-2 text-sm font-semibold hover:bg-sand-soft">
                Manage
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
