"use client";

import { useState } from "react";
import { api, ApiError, type JarBalances, type JarChoice, type JarGoal } from "@/lib/api";
import { JARS, jarTotal } from "@/lib/jars";
import { aud, choresToGo, goalProgress } from "@/lib/family";
import { toUploadJpeg } from "@/lib/photo";
import { BlobImage } from "@/components/BlobImage";
import { ErrorNote } from "@/components/ErrorNote";
import { Modal } from "@/components/FamilyModals";
import { GGIcon } from "@/components/GGIcon";

type Jar = (typeof JARS)[number];

/** A parent's view of a child's three jars and what each is being saved for. */
export function GoalCards({ childId, jars, choices, goals, rewards, onChanged, onInvest }: {
  childId: string;
  jars: JarBalances;
  choices: JarChoice[];
  goals: JarGoal[];
  /** Rewards of the child's open chores, to estimate how many more are needed. */
  rewards: number[];
  onChanged: () => Promise<void>;
  onInvest: () => void;
}) {
  const [editing, setEditing] = useState<Jar | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function photo(jar: Jar, file: File) {
    setError(null);
    try {
      await api.uploadGoalPhoto(childId, jar.kind, await toUploadJpeg(file, 800));
      await onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That photo couldn't be used. Please try a different one.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-4">
        <p className="text-sm text-ink/60">Total jar savings: {aud(jarTotal(jars))}</p>
        <button type="button" onClick={() => setEditing("new")} className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-deep">
          + Add a goal
        </button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-3">
        {JARS.map((j) => {
          const goal = goals.find((g) => g.jar === j.kind);
          const pick = choices.find((c) => c.jar === j.kind);
          const progress = goalProgress(jars[j.key], goal?.targetAud ?? null);
          const chores = progress ? choresToGo(progress.remaining, rewards) : null;
          return (
            <article key={j.key} className="flex flex-col gap-3 rounded-2xl border border-sand-deep bg-sand-soft p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#a5813f]">
                {j.label} jar{pick ? ` • ${pick.name}` : ""}
              </p>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-2xl font-semibold">{goal?.name ?? "No goal yet"}</h3>
                <button type="button" onClick={() => setEditing(j)} className="shrink-0 rounded-full border border-sand-deep px-3 py-1 text-xs font-bold hover:bg-white">
                  {goal?.name ? "Change goal" : "Set goal"}
                </button>
              </div>
              <div className="relative">
                {goal?.photoVersion ? (
                  <BlobImage
                    load={() => api.goalPhoto(childId, j.kind)}
                    cacheKey={`${childId}-${j.kind}-${goal.photoVersion}`}
                    alt={goal.name ?? `${j.label} goal`}
                    className="h-40 w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-40 w-full items-center justify-center rounded-xl bg-white">
                    <GGIcon name={j.icon} badge className="h-20 w-20" />
                  </div>
                )}
                <label className="absolute bottom-2 right-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ink/70 px-2.5 py-1 text-xs font-bold text-white">
                  <GGIcon name="camera" /> {goal?.photoVersion ? "Change photo" : "Add photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void photo(j, file);
                    }}
                  />
                </label>
              </div>
              <p>
                <span className="font-display text-4xl font-semibold">{aud(jars[j.key])}</span>
                {goal?.targetAud ? <span className="text-ink/60"> / {aud(goal.targetAud)}</span> : null}
              </p>
              {progress ? (
                <>
                  <div role="progressbar" aria-label={`${j.label} goal`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} className="h-2 overflow-hidden rounded-full bg-white">
                    <div className="h-full rounded-full bg-[#6f8f7a]" style={{ width: `${progress.percent}%` }} />
                  </div>
                  <p className="text-sm text-ink/70">{progress.percent}% achieved • {aud(progress.remaining)} remaining</p>
                  {chores && (
                    <p className="self-start rounded-full border border-sand-deep bg-white/60 px-3 py-1 text-sm">
                      About {chores.count} chores to go ({aud(chores.each)} each, split three ways)
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-ink/60">Set a goal amount to see the progress.</p>
              )}
              <button type="button" onClick={onInvest} className="mt-auto rounded-full bg-brand py-2.5 font-semibold text-white hover:bg-brand-deep">
                Invest more
              </button>
            </article>
          );
        })}
      </div>
      {editing && (
        <GoalModal childId={childId} first={editing === "new" ? (JARS.find((j) => !goals.find((g) => g.jar === j.kind)?.name) ?? JARS[0]) : editing} choose={editing === "new"} goals={goals} onClose={() => setEditing(null)} onDone={onChanged} />
      )}
    </div>
  );
}

function GoalModal({ childId, first, choose, goals, onClose, onDone }: {
  childId: string;
  first: Jar;
  /** Let the parent pick which jar the goal is for. */
  choose: boolean;
  goals: JarGoal[];
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [jar, setJar] = useState(first);
  const goal = goals.find((g) => g.jar === jar.kind);
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal?.targetAud?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 font-normal";

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.setJarGoal(childId, jar.kind, { name: name.trim() || null, targetAud: target ? Number(target) : null, weeklyAud: goal?.weeklyAud ?? 0 });
      await onDone();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save that. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={choose ? "Add a goal" : `${jar.label} jar goal`} onClose={onClose}>
      {choose && (
        <label className="block text-sm font-bold">
          Which jar?
          <select
            value={jar.kind}
            onChange={(e) => {
              const next = JARS.find((j) => j.kind === e.target.value)!;
              const existing = goals.find((g) => g.jar === next.kind);
              setJar(next);
              setName(existing?.name ?? "");
              setTarget(existing?.targetAud?.toString() ?? "");
            }}
            className={input}
          >
            {JARS.map((j) => (
              <option key={j.kind} value={j.kind}>
                {j.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block text-sm font-bold">
        What is it for?
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="New bike" className={input} />
      </label>
      <label className="block text-sm font-bold">
        Goal amount (A$)
        <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d.]/g, ""))} placeholder="120" className={input} />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="button" onClick={save} disabled={busy || !name.trim()} className="w-full rounded-full bg-brand py-3 font-semibold text-white disabled:opacity-40">
        {busy ? "Saving…" : "Save"}
      </button>
    </Modal>
  );
}
