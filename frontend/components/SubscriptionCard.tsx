"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useState } from "react";
import { Modal } from "@/components/FamilyModals";
import { api, ApiError } from "@/lib/api";
import { checkoutErrorMessage, describeSubscription, pauseControl, planSummary, subscribeLabel, trialDaysLeft, type SubscriptionView } from "@/lib/billing";

const TONE: Record<string, string> = {
  good: "border-brand/50 bg-brand/10",
  info: "border-ink/20 bg-white",
  warn: "border-sand-deep bg-sand/40",
  bad: "border-red-700 bg-red-50",
};

const PRIMARY = "rounded-full bg-brand text-white px-6 py-2.5 text-sm font-semibold hover:bg-brand-deep transition disabled:opacity-50";
const SECONDARY = "rounded-full border-[1.5px] border-ink bg-white px-6 py-2.5 text-sm font-semibold hover:bg-sand-soft transition disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Shows where the signed-in person's subscription stands and the buttons that make sense for it.
 * Card entry hands off to Stripe-hosted pages; no card detail ever touches this site.
 */
export function SubscriptionCard({ view }: { view: SubscriptionView }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = describeSubscription(view);
  // Counts down while the account is in its free period, with or without a card on file.
  const daysLeft = view.required && view.status !== "paused" && (view.status === "trialing" || !view.entitled) ? trialDaysLeft(view.freeUntil, view.trialDays) : null;

  const pause = pauseControl(view);
  const [confirming, setConfirming] = useState(false);

  async function setPaused(paused: boolean) {
    setBusy(true);
    setError(null);
    try {
      await api.setSubscriptionPaused(paused);
      // Reload so the read-only banner and every page pick up the new token.
      window.location.reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
      setConfirming(false);
      setBusy(false);
    }
  }

  async function go(kind: "subscribe" | "manage") {
    setBusy(true);
    setError(null);
    try {
      const url = kind === "subscribe" ? await api.startSubscriptionCheckout() : await api.openBillingPortal();
      window.location.assign(url);
    } catch (e) {
      setError(e instanceof ApiError ? checkoutErrorMessage(e.code) : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className={`rounded-2xl border-[1.5px] p-5 space-y-3 ${TONE[d.tone]}`}>
      <div>
        <p className="font-display text-xl font-semibold">{d.headline}</p>
        <p className="text-sm text-ink/70">{d.detail}</p>
      </div>
      {daysLeft !== null && (
        <div className="space-y-1">
          <p className="text-sm">
            <span className="font-mono text-3xl font-semibold">{daysLeft}</span>{" "}
            <span className="font-semibold">
              of {view.trialDays} free {daysLeft === 1 ? "day" : "days"} left
            </span>
          </p>
          <div role="progressbar" aria-label="Free days left" aria-valuemin={0} aria-valuemax={view.trialDays} aria-valuenow={daysLeft} className="h-2 overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(daysLeft / view.trialDays) * 100}%` }} />
          </div>
        </div>
      )}
      {d.action === "subscribe" && view.available && <p className="text-sm font-semibold">{planSummary(view)}</p>}
      {d.action !== "none" && view.available && (
        <div className="flex flex-wrap items-center gap-3">
          {pause.state === "resume" && (
            <button onClick={() => setPaused(false)} disabled={busy} className={PRIMARY}>
              {busy ? "Resuming…" : "Resume subscription"}
            </button>
          )}
          <button
            onClick={() => go(d.action === "manage" ? "manage" : "subscribe")}
            disabled={busy}
            className={pause.state === "resume" ? SECONDARY : PRIMARY}
          >
            {busy && pause.state !== "resume" && !confirming ? "Opening…" : d.action === "manage" ? "Manage card" : subscribeLabel(view)}
          </button>
          {(pause.state === "ready" || pause.state === "locked") && (
            <button onClick={() => setConfirming(true)} disabled={busy || pause.state === "locked"} className={SECONDARY}>
              Pause subscription
            </button>
          )}
        </div>
      )}
      {view.available && pause.note && <p className="text-xs text-ink/60">{pause.note}</p>}
      {d.action !== "none" && !view.available && <p className="text-xs text-ink/60">Subscriptions aren&apos;t available just yet.</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {confirming && (
        <Modal title="Pause your subscription?" onClose={() => setConfirming(false)}>
          <p className="text-sm text-ink/70">
            You won&apos;t be charged while it&apos;s paused. Your account becomes read-only straight away: you can see everything, but not invest, sell, redeem or make
            changes until you resume. The period you&apos;ve already paid for isn&apos;t refunded.
          </p>
          <div className="flex justify-end gap-3">
            <button onClick={() => setConfirming(false)} disabled={busy} className={SECONDARY}>
              Keep it going
            </button>
            <button onClick={() => setPaused(true)} disabled={busy} className={PRIMARY}>
              {busy ? "Pausing…" : "Pause subscription"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
