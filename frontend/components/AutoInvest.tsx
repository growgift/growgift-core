"use client";

import { useState } from "react";
import { api, ApiError, type JarBalances, type JarChoice, type JarGoal, type JarInvestment } from "@/lib/api";
import { JARS, jarTotal } from "@/lib/jars";
import { aud, shortDate } from "@/lib/family";
import { ChildJars } from "@/components/ChildJars";
import { ErrorNote } from "@/components/ErrorNote";
import { Modal } from "@/components/FamilyModals";

type Owner = {
  id: string;
  name: string;
  self?: boolean;
  jars: JarBalances;
  jarChoices: JarChoice[];
  goals: JarGoal[];
  investments: JarInvestment[];
};

/**
 * Automatic investing for one person: a weekly amount into each jar, then real shares once the jars hold A$50.
 * With onChanged the parent controls it; without, it is a view (a child's own login).
 */
export function AutoInvest({ owner, onChanged }: { owner: Owner; onChanged?: () => Promise<void> }) {
  const [editing, setEditing] = useState<(typeof JARS)[number] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function switchOff(jar: (typeof JARS)[number], goal: JarGoal) {
    setBusy(jar.key);
    setError(null);
    try {
      await api.setJarGoal(owner.id, jar.kind, { name: goal.name, targetAud: goal.targetAud, weeklyAud: 0 });
      await onChanged?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't switch that off. Please try again.");
    }
    setBusy(null);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-sand-deep bg-white">
      <ul className="divide-y divide-ink/10">
        {JARS.map((j) => {
          const goal = owner.goals.find((g) => g.jar === j.kind);
          const pick = owner.jarChoices.find((c) => c.jar === j.kind);
          const on = !!goal && goal.weeklyAud > 0;
          return (
            <li key={j.key} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4">
              <div className="min-w-[12rem] flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-bronze">
                  {j.label} jar{pick ? ` · ${pick.name}` : ""}
                </p>
                <p className="font-display text-xl">{goal?.name ?? "Unnamed investment"}</p>
                <p className="text-sm text-ink/60">
                  {on
                    ? `${aud(goal.weeklyAud)} a week${goal.nextWeeklyDate ? ` · next ${shortDate(goal.nextWeeklyDate)}` : ""}`
                    : "Automatic investing is off"}
                </p>
              </div>
              <p className="font-mono text-lg font-semibold">{aud(owner.jars[j.key])}</p>
              {onChanged && (
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => setEditing(j)} className="text-sm font-bold text-bronze hover:underline">
                    {on ? "Change" : "Set up"}
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`Automatic investing for the ${j.label} jar`}
                    disabled={busy !== null}
                    onClick={() => (on ? void switchOff(j, goal) : setEditing(j))}
                    className={`relative h-7 w-12 rounded-full transition-colors ${on ? "bg-[#6f8f7a]" : "bg-ink/20"}`}
                  >
                    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <div className="px-5 pb-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <p className="border-t border-ink/10 bg-sand-soft px-5 py-3 text-sm">
        <b>{aud(jarTotal(owner.jars))}</b> set aside. Weekly amounts are a record until invested; real shares can be bought from A$50.
      </p>
      {onChanged && <ChildJars child={owner} onChanged={onChanged} hideBalances />}
      {editing && onChanged && (
        <WeeklyModal owner={owner} jar={editing} goal={owner.goals.find((g) => g.jar === editing.kind)} onClose={() => setEditing(null)} onDone={onChanged} />
      )}
    </div>
  );
}

function WeeklyModal({ owner, jar, goal, onClose, onDone }: {
  owner: Owner;
  jar: (typeof JARS)[number];
  goal?: JarGoal;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [weekly, setWeekly] = useState(goal?.weeklyAud ? String(goal.weeklyAud) : "5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 font-normal";

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.setJarGoal(owner.id, jar.kind, { name: name.trim() || null, targetAud: goal?.targetAud ?? null, weeklyAud: Number(weekly) || 0 });
      await onDone();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save that. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={`Automatic investing · ${jar.label} jar`} onClose={onClose}>
      <label className="block text-sm font-bold">
        Name of this investment
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Holiday fund" className={input} />
      </label>
      <label className="block text-sm font-bold">
        Amount every week (A$)
        <input inputMode="decimal" value={weekly} onChange={(e) => setWeekly(e.target.value.replace(/[^\d.]/g, ""))} className={input} />
      </label>
      <p className="text-xs text-ink/60">
        The first amount is added a week after you switch it on. No money moves until you choose &quot;Invest in real shares&quot;.
      </p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="button" onClick={save} disabled={busy || !Number(weekly)} className="w-full rounded-full bg-brand py-3 font-semibold text-white disabled:opacity-40">
        {busy ? "Saving…" : goal?.weeklyAud ? "Save" : "Switch on"}
      </button>
    </Modal>
  );
}
