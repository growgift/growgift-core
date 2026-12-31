"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { aud, bySymbol, ownedTotal, shortDate } from "@/lib/family";
import type { ChildRow } from "@/lib/useFamily";
import { ErrorNote } from "@/components/ErrorNote";

/** Under the parent's own portfolio: what has been bought for each child. */
export function ChildrenPortfolios() {
  const [children, setChildren] = useState<ChildRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api.listChildren().then(setChildren).catch(() => setFailed(true));
  }, []);

  if (failed) return <ErrorNote>Couldn&apos;t load your children&apos;s portfolios.</ErrorNote>;
  if (!children || children.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-semibold">Your children&apos;s share</h2>
      <p className="text-sm text-ink/70">
        Bought for each child and held in your account until they turn 18, so it is already part of the holdings above.
        Amounts are what was put in, not today&apos;s value.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {children.map((c) => (
          <div key={c.id} className="rounded-2xl border-[1.5px] border-ink bg-white p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-xl">{c.name}</h3>
              <span className="font-mono font-semibold">{aud(ownedTotal(c.owned))}</span>
            </div>
            {!c.ownedComplete && <p className="text-xs text-ink/60">Some purchases couldn&apos;t be loaded just now.</p>}
            {c.owned.length === 0 ? (
              <p className="mt-2 text-sm text-ink/60">Nothing bought yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-ink/10 text-sm">
                {bySymbol(c.owned).map((g) => (
                  <li key={g.symbol} className="flex justify-between py-1.5">
                    <span className="font-bold">{g.symbol}</span>
                    <span className="font-mono">{aud(g.total)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/family/${c.id}`} className="mt-3 inline-block text-sm font-bold text-bronze hover:underline">
              Open {c.name}&apos;s Profile
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Documents() {
  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl font-semibold">Documents</h2>
      <div className="ticket p-6 space-y-2">
        <p className="font-bold">Statements and reports</p>
        <p className="text-sm text-ink/70">Your statements and reports will appear here. There are none yet.</p>
      </div>
    </section>
  );
}

/** Asks support to close the account. Nothing is deleted from here. */
export function AccountClosure() {
  const [requestedAt, setRequestedAt] = useState<string | null | undefined>(undefined);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.closureRequest().then((r) => setRequestedAt(r.requestedAtUtc)).catch(() => setError("Couldn't check for an earlier request."));
  }, []);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await api.requestClosure(reason.trim());
      setRequestedAt(new Date().toISOString());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't send your request. Please try again.");
    }
    setBusy(false);
  }

  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl font-semibold">Account closure</h2>
      <div className="ticket p-6 space-y-3">
        {requestedAt ? (
          <p role="status" className="text-sm">
            We have your closure request from {shortDate(requestedAt)}. Our support team will contact you. Your account stays
            open until then.
          </p>
        ) : (
          <>
            <p className="text-sm text-ink/70">
              Send us a request to close your account. Nothing is deleted or sold automatically; our support team will contact
              you about your holdings first.
            </p>
            {asking ? (
              <div className="space-y-3">
                <label className="block text-sm font-bold">
                  Why are you leaving? (optional)
                  <textarea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} rows={3} className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-2.5 font-normal" />
                </label>
                <div className="flex gap-3">
                  <button type="button" onClick={send} disabled={busy} className="rounded-full bg-red-700 px-5 py-2 text-sm font-bold text-white disabled:opacity-40">
                    {busy ? "Sending…" : "Send closure request"}
                  </button>
                  <button type="button" onClick={() => setAsking(false)} className="text-sm font-bold text-bronze hover:underline">
                    Keep my account
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setAsking(true)} disabled={requestedAt === undefined} className="rounded-full border-[1.5px] border-ink px-5 py-2 text-sm font-bold hover:bg-sand-soft disabled:opacity-40">
                Request account closure
              </button>
            )}
          </>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </section>
  );
}
