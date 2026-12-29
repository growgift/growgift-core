"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { AMOUNT_PRESETS, MAX_AMOUNT, MIN_AMOUNT } from "@/lib/giftPricing";
import { formatMoney } from "@/lib/portfolio";
import { formatPrice } from "@/lib/prices";
import { checkBuy, describeState, newIdempotencyKey, type OrderResult } from "@/lib/trading";

type Step = "choose" | "review" | "submitting" | "result";

/**
 * Buy a share at the market price for an amount in AUD, which can buy a fraction. The server converts it to US
 * dollars. Same safety rules as SellDialog: review then confirm, one Idempotency-Key per deliberate attempt,
 * and an unconfirmed order is never resubmitted.
 */
export function BuyDialog({
  symbol,
  name,
  lastPrice,
  members = [],
  onClose,
  onChanged,
}: {
  symbol: string;
  name: string;
  /** ViewTrade's last price in US$, when we have one (shares the user already holds). Never a sample figure. */
  lastPrice?: number | null;
  /** The people in the family this can be for, besides the account holder. */
  members?: { id: string; name: string }[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [input, setInput] = useState("");
  const [memberId, setMemberId] = useState(""); // "" = the account holder
  const [step, setStep] = useState<Step>("choose");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OrderResult | null>(null);
  const keyRef = useRef<string | null>(null); // one key per deliberate attempt
  const inFlight = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const check = checkBuy(input);
  const member = members.find((m) => m.id === memberId);
  const price = typeof lastPrice === "number" && lastPrice > 0 ? lastPrice : null;
  const what = check.ok ? `${formatPrice(check.amount)} of ${symbol}` : "";

  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && step !== "submitting") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function close() {
    if (step === "result") onChanged();
    onClose();
  }

  function review() {
    setError(null);
    if (!check.ok) return setError(check.message);
    keyRef.current = newIdempotencyKey();
    setStep("review");
  }

  async function submit() {
    if (!check.ok || inFlight.current || !keyRef.current) return;
    inFlight.current = true; // a double click can't start a second request
    setStep("submitting");
    setError(null);
    try {
      const r = await api.placeOrder(
        { side: "BUY", symbol, quantity: 0, amount: check.amount, forMemberId: member?.id },
        keyRef.current,
      );
      setResult(r);
      setStep("result");
      keyRef.current = null;
    } catch (e) {
      // The server said nothing was placed (validation, eligibility, session): safe to edit and retry.
      setError(e instanceof ApiError ? e.message : "Something went wrong. No order was placed.");
      keyRef.current = null;
      setStep("choose");
    } finally {
      inFlight.current = false;
    }
  }

  const view = result ? describeState(result.state) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 px-4" onMouseDown={(e) => e.target === e.currentTarget && step !== "submitting" && close()}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-title"
        className="w-full max-w-md space-y-5 rounded-2xl border-[1.5px] border-ink bg-white p-6 outline-none"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="buy-title" className="font-display text-2xl font-semibold">Invest in {symbol}</h2>
            <p className="text-sm text-ink/60">
              {name}
              {price !== null ? ` · last price ${formatMoney(price)}` : ""}
            </p>
          </div>
          <button type="button" onClick={close} disabled={step === "submitting"} aria-label="Close" className="rounded-full px-2 text-xl leading-none text-ink/60 hover:text-ink disabled:opacity-40">×</button>
        </div>

        {step === "result" && result && view ? (
          <div role="status" className="space-y-3">
            <h3 className={`font-display text-xl font-semibold ${view.tone === "bad" ? "text-red-700" : ""}`}>{view.title}</h3>
            <p className="text-sm">{result.message}</p>
            {what && <p className="text-sm">Investment (buy order): <span className="font-mono font-semibold">{what}</span> at the market price.</p>}
            {result.usdAmount ? <p className="text-sm">Sent to ViewTrade as {formatMoney(result.usdAmount)}.</p> : null}
            {result.orderRef ? <p className="text-sm">Order reference: <span className="font-mono font-semibold">{result.orderRef}</span></p> : null}
            {result.state === "unconfirmed" && (
              <p className="text-sm font-semibold text-red-700">Don&apos;t invest again until you&apos;ve checked your open orders — this one may already have been placed.</p>
            )}
            <button type="button" onClick={close} className="w-full rounded-full bg-ink py-3 text-sm font-bold text-white">Done</button>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {members.length > 0 && (
                <label className="block text-sm font-semibold">
                  Who is this for?
                  <select
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    disabled={step !== "choose"}
                    className="mt-1 w-full rounded-xl border-[1.5px] border-ink bg-white px-4 py-2 font-normal"
                  >
                    <option value="">Me (account holder)</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block text-sm font-semibold">
                Amount to invest (A$)
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={step !== "choose"}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={`${MIN_AMOUNT} to ${MAX_AMOUNT.toLocaleString("en-AU")}`}
                  className="mt-1 w-full rounded-xl border-[1.5px] border-ink bg-white px-4 py-2 font-mono"
                />
              </label>
              <div className="flex gap-2" aria-label="Quick amounts">
                {AMOUNT_PRESETS.map((a) => (
                  <button key={a} type="button" disabled={step !== "choose"} onClick={() => setInput(String(a))}
                    className="rounded-full border border-ink/30 px-3 py-1 text-xs font-semibold hover:bg-ink/5 disabled:opacity-50">
                    A${a}
                  </button>
                ))}
              </div>
              <p className="text-xs text-ink/60">
                A${MIN_AMOUNT} to A${MAX_AMOUNT.toLocaleString("en-AU")}. If that&apos;s less than one share costs, you get a fraction of a share.
              </p>
            </div>

            {check.ok && (
              <div className="rounded-xl bg-ink/5 p-3 text-sm">
                <p>Investing <strong>{what}</strong>{member ? <> for <strong>{member.name}</strong></> : null}</p>
                <p className="mt-1 text-xs text-ink/60">
                  Converted to US dollars at the day&apos;s rate. A market order fills at the price when it executes.
                </p>
              </div>
            )}

            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

            {step === "choose" ? (
              <button type="button" onClick={review} className="w-full rounded-full bg-ink py-3 text-sm font-bold text-white">Review order</button>
            ) : (
              check.ok && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold">Confirm: place a buy order for {what} at the market price.</p>
                  <p className="text-xs text-ink/60">Once placed, this order can&apos;t be changed here.</p>
                  <div className="flex gap-3">
                    <button type="button" onClick={submit} disabled={step === "submitting"} className="flex-1 rounded-full bg-ink py-3 text-sm font-bold text-white disabled:opacity-50">
                      {step === "submitting" ? "Placing…" : "Confirm investment"}
                    </button>
                    <button type="button" onClick={() => setStep("choose")} disabled={step === "submitting"} className="rounded-full border-[1.5px] border-ink px-5 text-sm font-semibold disabled:opacity-50">Edit</button>
                  </div>
                </div>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
