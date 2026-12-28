"use client";

type Chore = { id: string; title: string; reward: number; approvedAtUtc: string };

/** A child's approved chores, newest first. Folded away until asked for, so open chores stay in view. */
export function ChoreHistory({ chores }: { chores: Chore[] }) {
  if (chores.length === 0) return null;
  const earned = chores.reduce((sum, c) => sum + c.reward, 0);

  return (
    <details className="border-t border-ink/10 pt-3">
      <summary className="cursor-pointer text-base font-bold">
        Approved chores ({chores.length}) · ${earned.toFixed(2)} earned
      </summary>
      <ul className="mt-2 max-h-72 divide-y divide-ink/10 overflow-y-auto">
        {chores.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2">
            <div>
              <p className="text-base font-semibold">{c.title}</p>
              <p className="text-sm text-ink/60">
                Approved {new Date(c.approvedAtUtc).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}
              </p>
            </div>
            <span className="shrink-0 font-mono text-base">${c.reward.toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
