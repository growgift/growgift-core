"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useEffect, useState } from "react";
import { api, ApiError, type JarKind, type JarOptions } from "@/lib/api";
import { INVESTMENT_STATE, investBlocker, JARS, jarTotal } from "@/lib/jars";
import { Modal } from "@/components/FamilyModals";

type Child = Pick<Awaited<ReturnType<typeof api.listChildren>>[number], "id" | "name" | "jars" | "jarChoices" | "investments"> & {
  /** True for the account holder's own jars. */
  self?: boolean;
};

/** A child's three jars on the parent's page: balances, what each buys, and turning the money into real shares. */
export function ChildJars({ child, onChanged, hideBalances = false }: { child: Child; onChanged: () => Promise<void>; hideBalances?: boolean }) {
  const [choosing, setChoosing] = useState(false);
  const [buying, setBuying] = useState(false);
  const blocker = investBlocker(child.jars, child.jarChoices);

  return (
    <div className="border-b-[1.5px] border-ink/10">
      {!hideBalances && (
      <div className="grid grid-cols-3 divide-x divide-ink/10">
        {JARS.map((j) => {
          const pick = child.jarChoices.find((c) => c.jar === j.kind);
          return (
            <div key={j.key} className="p-4 text-center bg-sand-soft">
              <p className="text-[11px] font-bold uppercase tracking-wider">{j.label}</p>
              <p className="font-mono text-lg font-semibold">${child.jars[j.key].toFixed(2)}</p>
              <p className="text-xs text-ink/70">{pick ? pick.name : "Not chosen"}</p>
            </div>
          );
        })}
      </div>
      )}
      <div className="px-6 py-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setChoosing(true)}
            className="rounded-full border-[1.5px] border-ink px-4 py-2 text-sm font-bold hover:bg-sand-soft transition"
          >
            Choose investments
          </button>
          <button
            onClick={() => setBuying(true)}
            disabled={blocker !== null}
            className="rounded-full bg-brand text-white px-5 py-2 text-sm font-bold hover:bg-brand-deep disabled:opacity-40 transition"
          >
            Invest in real shares
          </button>
        </div>
        {blocker && <p className="text-sm text-ink/60">{blocker}</p>}
        {child.investments.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer font-bold text-ink/70">Shares bought from jars</summary>
            <ul className="mt-2 space-y-1">
              {child.investments.map((i) => (
                <li key={i.id} className="flex justify-between gap-3">
                  <span>
                    {i.symbol} · A${i.amountAud.toFixed(2)}
                  </span>
                  <span className="text-ink/60">
                    {INVESTMENT_STATE[i.state]} · {new Date(i.createdAtUtc).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      {choosing && <ChooseModal child={child} onClose={() => setChoosing(false)} onDone={onChanged} />}
      {buying && <BuyModal child={child} onClose={() => setBuying(false)} onDone={onChanged} />}
    </div>
  );
}

type ModalProps = { child: Child; onClose: () => void; onDone: () => Promise<void> };

function ChooseModal({ child, onClose, onDone }: ModalProps) {
  const [options, setOptions] = useState<JarOptions | null>(null);
  const [picks, setPicks] = useState<Partial<Record<JarKind, string>>>(() =>
    Object.fromEntries(child.jarChoices.map((c) => [c.jar, c.symbol])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.jarOptions().then(setOptions).catch(() => setError("Couldn't load the list right now."));
  }, []);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      for (const j of JARS) {
        const symbol = picks[j.kind];
        if (symbol) await api.setJarChoice(child.id, j.kind, symbol);
      }
      await onDone();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save that. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={child.self ? "What your jars buy" : `What ${child.name}'s jars buy`} onClose={onClose}>
      <div className="space-y-4">
        {!options && !error && <p className="text-sm text-ink/60">Loading…</p>}
        {options &&
          JARS.map((j) => {
            const list = options.jars.find((o) => o.jar === j.kind)?.options ?? [];
            const chosen = list.find((o) => o.symbol === picks[j.kind]);
            return (
              <label key={j.kind} className="block text-sm font-bold">
                {j.label} jar
                <select
                  value={picks[j.kind] ?? ""}
                  onChange={(e) => setPicks({ ...picks, [j.kind]: e.target.value })}
                  className="mt-1 w-full rounded-xl border-[1.5px] border-ink/30 bg-white px-3 py-2 font-normal"
                >
                  <option value="" disabled>
                    Choose one
                  </option>
                  {list.map((o) => (
                    <option key={o.symbol} value={o.symbol}>
                      {o.name} ({o.symbol})
                    </option>
                  ))}
                </select>
                {chosen && <span className="mt-1 block text-xs font-normal text-ink/60">{chosen.about}</span>}
              </label>
            );
          })}
        <p className="text-xs text-ink/50">These are choices we list, not a recommendation. Values can go down as well as up.</p>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button
          onClick={save}
          disabled={busy || !options}
          className="w-full rounded-full bg-brand text-white px-6 py-2.5 font-semibold hover:bg-brand-deep disabled:opacity-40 transition"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

function BuyModal({ child, onClose, onDone }: ModalProps) {
  // One key per opening of this box, so a second click can't buy twice.
  const [key] = useState(() => crypto.randomUUID());
  // What was confirmed; the live balances drop to zero once the order is placed.
  const [lines] = useState(() =>
    JARS.filter((j) => child.jars[j.key] > 0).map((j) => ({
      ...j,
      amount: child.jars[j.key],
      pick: child.jarChoices.find((c) => c.jar === j.kind),
    })),
  );
  const [total] = useState(() => jarTotal(child.jars));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Awaited<ReturnType<typeof api.investJars>>["items"] | null>(null);

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      setResults((await api.investJars(child.id, key)).items);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "We didn't hear back, so the order may have gone through. Check the jars before trying again.",
      );
    }
    await onDone();
    setBusy(false);
  }

  return (
    <Modal title={results ? "Your order" : child.self ? "Invest your jars?" : `Invest for ${child.name}?`} onClose={onClose}>
      <div className="space-y-4">
        <ul className="space-y-1 text-sm">
          {results
            ? results.map((r) => (
                <li key={r.id} className="flex justify-between gap-3">
                  <span>
                    {r.symbol} · A${r.amountAud.toFixed(2)}
                  </span>
                  <span className="font-bold">{INVESTMENT_STATE[r.state]}</span>
                </li>
              ))
            : lines.map((l) => (
                <li key={l.kind} className="flex justify-between gap-3">
                  <span>
                    {l.pick?.name} ({l.pick?.symbol})
                  </span>
                  <span className="font-mono">A${l.amount.toFixed(2)}</span>
                </li>
              ))}
        </ul>
        {!results && (
          <p className="text-sm text-ink/70">
            A${total.toFixed(2)} in total, paid from the cash already in your ViewTrade account and converted to US dollars. A
            placed order can&apos;t be undone here.
          </p>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
        <button
          onClick={results ? onClose : buy}
          disabled={busy}
          className="w-full rounded-full bg-brand text-white px-6 py-2.5 font-semibold hover:bg-brand-deep disabled:opacity-40 transition"
        >
          {results ? "Done" : busy ? "Placing orders…" : "Place orders"}
        </button>
      </div>
    </Modal>
  );
}
