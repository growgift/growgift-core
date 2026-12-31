"use client";

import { useState } from "react";
import { api, ApiError, type JarBalances, type JarChoice, type JarGoal } from "@/lib/api";
import { JARS } from "@/lib/jars";
import { aud, goalProgress, shortDate } from "@/lib/family";
import { toUploadJpeg } from "@/lib/photo";
import { BlobImage } from "@/components/BlobImage";
import { ErrorNote } from "@/components/ErrorNote";
import { Modal } from "@/components/FamilyModals";
import { GGIcon } from "@/components/GGIcon";

/** The three jars with what each is being saved for. With onChanged the parent can edit; without, it's a view. */
export function GoalCards({ childId, jars, choices, goals, onChanged }: {
  childId: string;
  jars: JarBalances;
  choices: JarChoice[];
  goals: JarGoal[];
  onChanged?: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<(typeof JARS)[number] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function photo(jar: (typeof JARS)[number], file: File) {
    setError(null);
    try {
      await api.uploadGoalPhoto(childId, jar.kind, await toUploadJpeg(file, 800));
      await onChanged?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That photo couldn't be used. Please try a different one.");
    }
  }

  return (
    <div className="space-y-3">
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-3">
        {JARS.map((j) => {
          const goal = goals.find((g) => g.jar === j.kind);
          const pick = choices.find((c) => c.jar === j.kind);
          const progress = goalProgress(jars[j.key], goal?.targetAud ?? null);
          return (
            <article key={j.key} className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-ink/20 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-bronze">
                {j.label} jar{pick ? ` · ${pick.name}` : ""}
              </p>
              <h3 className="font-display text-2xl">{goal?.name ?? "No goal yet"}</h3>
              {goal?.photoVersion ? (
                <BlobImage
                  load={() => api.goalPhoto(childId, j.kind)}
                  cacheKey={`${childId}-${j.kind}-${goal.photoVersion}`}
                  alt={goal.name ?? `${j.label} goal`}
                  className="h-40 w-full rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-40 w-full items-center justify-center rounded-xl bg-sand-soft">
                  <GGIcon name={j.icon} badge className="h-20 w-20" />
                </div>
              )}
              <p>
                <span className="font-mono text-3xl font-semibold">{aud(jars[j.key])}</span>
                {goal?.targetAud ? <span className="text-ink/60"> / {aud(goal.targetAud)}</span> : null}
              </p>
              {progress && (
                <>
                  <div role="progressbar" aria-label={`${j.label} goal`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} className="h-2 overflow-hidden rounded-full bg-ink/10">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${progress.percent}%` }} />
                  </div>
                  <p className="text-sm text-ink/70">{progress.percent}% there · {aud(progress.remaining)} to go</p>
                </>
              )}
              {goal && goal.weeklyAud > 0 && (
                <p className="rounded-xl bg-sand-soft px-3 py-2 text-sm font-bold">
                  {aud(goal.weeklyAud)} added every week
                  {goal.nextWeeklyDate && <span className="block font-normal text-ink/60">Next: {shortDate(goal.nextWeeklyDate)}</span>}
                </p>
              )}
              {onChanged && (
                <div className="mt-auto flex flex-wrap gap-2">
                  <button type="button" onClick={() => setEditing(j)} className="rounded-full border-[1.5px] border-ink px-4 py-2 text-sm font-bold hover:bg-sand-soft">
                    {goal?.name ? "Change goal" : "Add a goal"}
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-ink px-4 py-2 text-sm font-bold hover:bg-sand-soft">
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
              )}
            </article>
          );
        })}
      </div>
      {editing && onChanged && (
        <GoalModal childId={childId} jar={editing} goal={goals.find((g) => g.jar === editing.kind)} onClose={() => setEditing(null)} onDone={onChanged} />
      )}
    </div>
  );
}

function GoalModal({ childId, jar, goal, onClose, onDone }: {
  childId: string;
  jar: (typeof JARS)[number];
  goal?: JarGoal;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal?.targetAud?.toString() ?? "");
  const [weekly, setWeekly] = useState(goal?.weeklyAud ? goal.weeklyAud.toString() : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 font-normal";
  const digits = (v: string) => v.replace(/[^\d.]/g, "");

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.setJarGoal(childId, jar.kind, { name: name.trim() || null, targetAud: target ? Number(target) : null, weeklyAud: Number(weekly) || 0 });
      await onDone();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save that. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={`${jar.label} jar goal`} onClose={onClose}>
      <label className="block text-sm font-bold">
        What is it for?
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="New bike" className={input} />
      </label>
      <label className="block text-sm font-bold">
        Goal amount (A$)
        <input inputMode="decimal" value={target} onChange={(e) => setTarget(digits(e.target.value))} placeholder="120" className={input} />
      </label>
      <label className="block text-sm font-bold">
        Add every week (A$)
        <input inputMode="decimal" value={weekly} onChange={(e) => setWeekly(digits(e.target.value))} placeholder="Leave empty for none" className={input} />
      </label>
      <p className="text-xs text-ink/60">
        The weekly amount is added to this jar&apos;s record, starting a week from when you switch it on. No money moves and
        nothing is bought until you invest the jars.
      </p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="button" onClick={save} disabled={busy} className="w-full rounded-full bg-brand py-3 font-semibold text-white disabled:opacity-40">
        {busy ? "Saving…" : "Save"}
      </button>
    </Modal>
  );
}
