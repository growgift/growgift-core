"use client";

import { useEffect, useState } from "react";
import { api, ApiError, type GoalJar, type JarBalances, type JarChoice, type JarKind, type JarOptions } from "@/lib/api";
import { goalBlocker, INVESTMENT_STATE, JARS } from "@/lib/jars";
import { aud, goalProgress, shortDate } from "@/lib/family";
import { toUploadJpeg } from "@/lib/photo";
import { BlobImage } from "@/components/BlobImage";
import { ErrorNote } from "@/components/ErrorNote";
import { Modal } from "@/components/FamilyModals";
import { GGIcon } from "@/components/GGIcon";

const PRIMARY = "rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-40";
const SECONDARY = "rounded-full border-[1.5px] border-ink bg-white px-4 py-2 text-sm font-semibold hover:bg-sand-soft disabled:opacity-40";
const INPUT = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 font-normal";
const digits = (v: string) => v.replace(/[^\d.]/g, "");
const why = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

type Open = { kind: "edit"; goal: GoalJar | null } | { kind: "money" | "invest" | "delete"; goal: GoalJar };

/**
 * A child's own goals, each a jar of its own. With onChanged this is the parent's view; without it, the child's,
 * which only looks.
 */
export function GoalJars({ childId, goals, jars, choices, onChanged }: {
  childId: string;
  goals: GoalJar[];
  jars: JarBalances;
  choices: JarChoice[];
  onChanged?: () => Promise<void>;
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const [error, setError] = useState<string | null>(null);
  const kid = !onChanged;

  async function photo(goal: GoalJar, file: File) {
    setError(null);
    try {
      await api.uploadGoalJarPhoto(childId, goal.id, await toUploadJpeg(file, 800));
      await onChanged?.();
    } catch (e) {
      setError(why(e, "That photo couldn't be used. Please try a different one."));
    }
  }

  return (
    <section aria-label="Goals" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={`font-display font-semibold ${kid ? "text-4xl font-bold" : "text-3xl"}`}>{kid ? "My goals" : "Goals"}</h2>
        {onChanged && (
          <button type="button" onClick={() => setOpen({ kind: "edit", goal: null })} className={PRIMARY}>
            + Add a goal
          </button>
        )}
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {goals.length === 0 && (
        <p className={kid ? "rounded-3xl border-4 border-kid-sky bg-white px-5 py-4 font-semibold text-ink/75" : "text-ink/60"}>
          {kid ? "No goals yet. Ask a grown-up to add one." : "No goals yet. Add one to save for something special, in its own jar."}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {goals.map((g) => {
          const j = JARS.find((x) => x.kind === g.jar)!;
          const progress = goalProgress(g.balanceAud, g.targetAud);
          const blocker = goalBlocker(g.balanceAud);
          return (
            <article key={g.id} className={`flex flex-col gap-3 p-5 ${kid ? "rounded-[2rem] border-4 border-kid-mint bg-white text-center shadow-card" : "rounded-2xl border border-sand-deep bg-white shadow-card"}`}>
              <p className="text-xs font-bold uppercase tracking-wider text-[#a5813f]">
                {j.label} · {g.symbolName}
              </p>
              <h3 className="font-display text-2xl font-semibold">{g.name}</h3>
              <div className="relative">
                {g.photoVersion ? (
                  <BlobImage load={() => api.goalJarPhoto(childId, g.id)} cacheKey={`${g.id}-${g.photoVersion}`} alt={g.name} className="h-40 w-full rounded-xl object-cover" />
                ) : (
                  <div className="flex h-40 w-full items-center justify-center rounded-xl bg-sand-soft">
                    <GGIcon name={j.icon} badge className="h-20 w-20" />
                  </div>
                )}
                {onChanged && (
                  <label className="absolute bottom-2 right-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ink/70 px-2.5 py-1 text-xs font-bold text-white">
                    <GGIcon name="camera" /> {g.photoVersion ? "Change photo" : "Add photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void photo(g, file);
                      }}
                    />
                  </label>
                )}
              </div>
              <p>
                <span className="font-display text-4xl font-semibold">{aud(g.balanceAud)}</span>
                {g.targetAud ? <span className="text-ink/60"> / {aud(g.targetAud)}</span> : null}
              </p>
              {progress && (
                <>
                  <div role="progressbar" aria-label={g.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} className="h-2 overflow-hidden rounded-full bg-sand-soft">
                    <div className="h-full rounded-full bg-[#6f8f7a]" style={{ width: `${progress.percent}%` }} />
                  </div>
                  <p className="text-sm text-ink/70">
                    {progress.percent}% achieved • {aud(progress.remaining)} remaining
                  </p>
                </>
              )}
              {g.weeklyAud > 0 && (
                <p className="text-sm text-ink/60">
                  {aud(g.weeklyAud)} a week{g.nextWeeklyDate ? ` · next ${shortDate(g.nextWeeklyDate)}` : ""}
                </p>
              )}
              {onChanged && (
                <div className="mt-auto space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setOpen({ kind: "money", goal: g })} className={SECONDARY}>
                      Move money
                    </button>
                    <button type="button" onClick={() => setOpen({ kind: "edit", goal: g })} className={SECONDARY}>
                      Edit
                    </button>
                    <button type="button" onClick={() => setOpen({ kind: "delete", goal: g })} className="px-2 text-sm font-semibold text-red-700 hover:underline">
                      Delete
                    </button>
                  </div>
                  <button type="button" onClick={() => setOpen({ kind: "invest", goal: g })} disabled={blocker !== null} className={`${PRIMARY} w-full`}>
                    Invest in real shares
                  </button>
                  {blocker && <p className="text-xs text-ink/60">{blocker}</p>}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {onChanged && open?.kind === "edit" && <EditModal childId={childId} goal={open.goal} choices={choices} onClose={() => setOpen(null)} onDone={onChanged} />}
      {onChanged && open?.kind === "money" && <MoneyModal childId={childId} goal={open.goal} jars={jars} onClose={() => setOpen(null)} onDone={onChanged} />}
      {onChanged && open?.kind === "delete" && <DeleteModal childId={childId} goal={open.goal} onClose={() => setOpen(null)} onDone={onChanged} />}
      {onChanged && open?.kind === "invest" && <InvestModal childId={childId} goal={open.goal} onClose={() => setOpen(null)} onDone={onChanged} />}
    </section>
  );
}

type ModalProps = { childId: string; onClose: () => void; onDone: () => Promise<void> };

/** Saves, refreshes the page and closes; a failure stays on screen. */
function useSave({ onClose, onDone }: ModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      await onDone();
      onClose();
    } catch (e) {
      setError(why(e, "Couldn't save that. Please try again."));
      setBusy(false);
    }
  }
  return { busy, error, run };
}

function EditModal(props: ModalProps & { goal: GoalJar | null; choices: JarChoice[] }) {
  const { childId, goal, choices, onClose } = props;
  const [options, setOptions] = useState<JarOptions | null>(null);
  const [name, setName] = useState(goal?.name ?? "");
  const [jar, setJar] = useState<JarKind>(goal?.jar ?? "Shares");
  // Starts from what that jar already buys.
  const [symbol, setSymbol] = useState(goal?.symbol ?? choices.find((c) => c.jar === "Shares")?.symbol ?? "");
  const [target, setTarget] = useState(goal?.targetAud?.toString() ?? "");
  const [weekly, setWeekly] = useState(goal?.weeklyAud ? String(goal.weeklyAud) : "");
  const [loadError, setLoadError] = useState(false);
  const { busy, error, run } = useSave(props);
  const list = options?.jars.find((o) => o.jar === jar)?.options ?? [];

  useEffect(() => {
    api.jarOptions().then(setOptions).catch(() => setLoadError(true));
  }, []);

  return (
    <Modal title={goal ? "Edit goal" : "Add a goal"} onClose={onClose}>
      <label className="block text-sm font-bold">
        What is it for?
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="New bike" className={INPUT} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-bold">
          Type
          <select
            value={jar}
            disabled={!!goal && goal.balanceAud > 0}
            onChange={(e) => {
              const next = e.target.value as JarKind;
              setJar(next);
              setSymbol(choices.find((c) => c.jar === next)?.symbol ?? "");
            }}
            className={INPUT}
          >
            {JARS.map((j) => (
              <option key={j.kind} value={j.kind}>
                {j.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-bold">
          Which one?
          <select value={symbol} onChange={(e) => setSymbol(e.target.value)} className={INPUT}>
            <option value="" disabled>
              {options ? "Choose one" : "Loading…"}
            </option>
            {list.map((o) => (
              <option key={o.symbol} value={o.symbol}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-bold">
          Goal amount (A$)
          <input inputMode="decimal" value={target} onChange={(e) => setTarget(digits(e.target.value))} placeholder="120" className={INPUT} />
        </label>
        <label className="block text-sm font-bold">
          Every week (A$)
          <input inputMode="decimal" value={weekly} onChange={(e) => setWeekly(digits(e.target.value))} placeholder="Optional" className={INPUT} />
        </label>
      </div>
      <p className="text-xs text-ink/60">These are choices we list, not a recommendation. No money moves until you invest.</p>
      {(error || loadError) && <ErrorNote>{error ?? "Couldn't load the list right now."}</ErrorNote>}
      <button
        type="button"
        onClick={() => run(() => api.saveGoalJar(childId, goal?.id ?? null, { name: name.trim(), jar, symbol, targetAud: target ? Number(target) : null, weeklyAud: Number(weekly) || 0 }))}
        disabled={busy || !name.trim() || !symbol || !Number(target)}
        className={`${PRIMARY} w-full`}
      >
        {busy ? "Saving…" : "Save"}
      </button>
    </Modal>
  );
}

function MoneyModal(props: ModalProps & { goal: GoalJar; jars: JarBalances }) {
  const { childId, goal, jars, onClose } = props;
  const j = JARS.find((x) => x.kind === goal.jar)!;
  const [back, setBack] = useState(false);
  const [amount, setAmount] = useState("");
  const { busy, error, run } = useSave(props);
  const available = back ? goal.balanceAud : jars[j.key];
  const value = Number(amount) || 0;

  return (
    <Modal title={`Move money · ${goal.name}`} onClose={onClose}>
      <div className="flex gap-2">
        {[false, true].map((toJar) => (
          <button key={String(toJar)} type="button" aria-pressed={back === toJar} onClick={() => setBack(toJar)} className={back === toJar ? PRIMARY : SECONDARY}>
            {toJar ? `Back to ${j.label} jar` : `From ${j.label} jar`}
          </button>
        ))}
      </div>
      <label className="block text-sm font-bold">
        Amount (A$)
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(digits(e.target.value))} className={INPUT} />
      </label>
      <p className="text-sm text-ink/60">{aud(available)} available to move.</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="button" onClick={() => run(() => api.moveGoalMoney(childId, goal.id, back ? -value : value))} disabled={busy || value <= 0 || value > available} className={`${PRIMARY} w-full`}>
        {busy ? "Moving…" : "Move"}
      </button>
    </Modal>
  );
}

function DeleteModal(props: ModalProps & { goal: GoalJar }) {
  const { childId, goal, onClose } = props;
  const label = JARS.find((x) => x.kind === goal.jar)!.label;
  const { busy, error, run } = useSave(props);
  return (
    <Modal title="Delete this goal?" onClose={onClose}>
      <p className="text-sm text-ink/70">
        &quot;{goal.name}&quot; comes off the list.{goal.balanceAud > 0 ? ` Its ${aud(goal.balanceAud)} goes back to the ${label} jar.` : ""}
      </p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} className={SECONDARY}>
          Keep it
        </button>
        <button type="button" onClick={() => run(() => api.deleteGoalJar(childId, goal.id))} disabled={busy} className={PRIMARY}>
          {busy ? "Deleting…" : "Delete goal"}
        </button>
      </div>
    </Modal>
  );
}

function InvestModal({ childId, goal, onClose, onDone }: ModalProps & { goal: GoalJar }) {
  // One key per opening of this box, so a second click can't buy twice.
  const [key] = useState(() => crypto.randomUUID());
  const [amount] = useState(goal.balanceAud);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.investJars>>["items"][number] | null>(null);

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      setResult((await api.investJars(childId, key, goal.id)).items[0] ?? null);
    } catch (e) {
      setError(why(e, "We didn't hear back, so the order may have gone through. Check the goal before trying again."));
    }
    await onDone();
    setBusy(false);
  }

  return (
    <Modal title={result ? "Your order" : `Invest "${goal.name}"?`} onClose={onClose}>
      <p className="flex justify-between gap-3 text-sm">
        <span>
          {goal.symbolName} ({goal.symbol})
        </span>
        <span className="font-mono">{result ? INVESTMENT_STATE[result.state] : aud(amount)}</span>
      </p>
      {!result && (
        <p className="text-sm text-ink/70">
          Paid from the cash already in your ViewTrade account and converted to US dollars. A placed order can&apos;t be undone here.
        </p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="button" onClick={result ? onClose : buy} disabled={busy} className={`${PRIMARY} w-full`}>
        {result ? "Done" : busy ? "Placing order…" : "Place order"}
      </button>
    </Modal>
  );
}
