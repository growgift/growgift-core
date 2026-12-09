"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PhotoSlot } from "@/components/PhotoSlot";
import { collections, findCollection } from "@/lib/collections";
import { saveDraft } from "@/lib/giftDraft";
import {
  AMOUNT_PRESETS,
  CURRENCY,
  DEFAULT_AMOUNT,
  GIFT_BOX,
  MAX_AMOUNT,
  MIN_AMOUNT,
  POSTAL_FEE,
  SERVICE_FEE,
  giftBreakdown,
  isValidAmount,
  type GiftMethod,
} from "@/lib/giftPricing";

type Step = 0 | 1 | 2;
const STEP_COUNT = 3;

export default function GiftBuilderPage() {
  return (
    <Suspense>
      <GiftBuilder />
    </Suspense>
  );
}

// Three short steps (type of gift, company, amount), then one checkout page that collects everything else
// (recipient, message, delivery address, sign-in, payment). No login is needed until checkout.
function GiftBuilder() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [step, setStep] = useState<Step>(0);
  const [deliveryMethod, setDeliveryMethod] = useState<GiftMethod | null>(null);
  const [collectionSlug, setCollectionSlug] = useState(() => findCollection(searchParams.get("collection")).slug);
  const activeCollection = useMemo(() => findCollection(collectionSlug), [collectionSlug]);
  const companies = useMemo(() => activeCollection.companies, [activeCollection]);
  // Deliberately starts with nothing picked, so Continue is genuinely gated on a choice.
  const [symbol, setSymbol] = useState<string | null>(null);
  const selected = companies.find((c) => c.symbol === symbol) ?? null;
  const [amount, setAmount] = useState<number>(DEFAULT_AMOUNT);
  const [customAmount, setCustomAmount] = useState("");

  const effectiveAmount = customAmount ? Number(customAmount) : amount;
  const amountValid = isValidAmount(effectiveAmount);
  const breakdown = deliveryMethod ? giftBreakdown(deliveryMethod, amountValid ? effectiveAmount : 0) : null;

  const canContinue: Record<Step, boolean> = {
    0: deliveryMethod !== null,
    1: selected !== null,
    2: amountValid,
  };

  function goToCheckout() {
    if (!deliveryMethod || !selected || !amountValid) return;
    saveDraft({ deliveryMethod, symbol: selected.symbol, companyName: selected.name, amount: effectiveAmount });
    router.push("/checkout");
  }

  return (
    <div className={`mx-auto px-5 pt-4 pb-14 ${step === 0 ? "max-w-3xl" : "max-w-2xl"}`}>
      <p className="mb-4 text-right text-sm font-semibold text-ink/60" aria-live="polite">
        Step {step + 1} of {STEP_COUNT}
      </p>

      {step === 0 && (
        <section className="space-y-6">
          <h1 className="font-display text-4xl lg:text-5xl font-semibold text-center">How would you like to gift?</h1>

          {/* Physical gift box first, digital below it */}
          <button
            onClick={() => setDeliveryMethod("Physical")}
            aria-pressed={deliveryMethod === "Physical"}
            className={`block w-full overflow-hidden rounded-3xl border-2 text-left transition ${
              deliveryMethod === "Physical" ? "border-brand bg-sand-soft shadow-card" : "border-ink/15 bg-white hover:border-ink"
            }`}
          >
            <div className="flex items-center justify-between bg-brand px-5 py-2 text-xs font-bold uppercase tracking-[0.15em] text-white">
              <span>Physical Gift Box</span>
              <span>Most popular</span>
            </div>
            <div className="grid gap-0 sm:grid-cols-2">
              <PhotoSlot src="/gallery/delivery-gift-box.jpg" alt="The GrowGift gift box" label="Photo: the gift box" className="h-64 w-full sm:h-full" />
              <div className="p-6 space-y-3">
                <p className="font-display text-3xl">{GIFT_BOX.name}</p>
                <p className="text-sm text-ink/70">An unforgettable physical unboxing, made to celebrate their ownership milestone.</p>
                <ul className="space-y-1.5 text-sm">
                  {[
                    "Embossed share certificate featuring both giver and receiver names",
                    "Personalised greeting card with your own note",
                    "Designed to spark lifelong financial education",
                    "Thoughtful tools to build healthy money habits early",
                    "Curated fun extras and an Investor Welcome Guide",
                    "Tracked delivery straight to the giver's or receiver's doorstep",
                  ].map((t) => (
                    <li key={t} className="flex gap-2">
                      <span aria-hidden="true" className="text-bronze">✓</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <p className="pt-1 font-mono text-sm">
                  ${GIFT_BOX.price} gift box + shares from ${MIN_AMOUNT} + ${POSTAL_FEE} postage
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => setDeliveryMethod("Email")}
            aria-pressed={deliveryMethod === "Email"}
            className={`block w-full rounded-3xl border-2 p-6 text-left transition ${
              deliveryMethod === "Email" ? "border-brand bg-sand-soft shadow-card" : "border-ink/15 bg-white hover:border-ink"
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-ink/60">Digital via email · need it last-minute?</p>
            <p className="font-display text-3xl mt-1">Instant Digital Gift</p>
            <p className="text-sm text-ink/70 mt-2">
              No physical gift box. Just the digital share gift and a unique redemption code, delivered straight to their email inbox.
            </p>
            <ul className="mt-3 space-y-1 text-sm text-ink/80">
              <li>• Delivered by email</li>
              <li>• Digital gift and redemption code only (no keepsake box)</li>
            </ul>
            <p className="pt-3 font-mono text-sm">Shares from ${MIN_AMOUNT} + ${SERVICE_FEE} service fee</p>
          </button>
        </section>
      )}

      {step === 1 && (
        <section className="space-y-5">
          <h1 className="font-display text-4xl font-semibold">Whose story are you gifting?</h1>
          <div className="flex flex-wrap gap-2">
            {collections.map((col) => (
              <button
                key={col.slug}
                onClick={() => setCollectionSlug(col.slug)}
                className={`rounded-full border-[1.5px] px-4 py-1.5 text-sm font-semibold transition ${
                  col.slug === activeCollection.slug
                    ? "border-brand bg-brand text-white"
                    : "border-ink/20 bg-white hover:border-ink"
                }`}
              >
                {col.emoji} {col.name}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {companies.map((c) => (
              <button
                key={c.symbol}
                onClick={() => setSymbol(c.symbol)}
                className={`rounded-2xl border-[1.5px] p-4 text-left transition ${
                  selected?.symbol === c.symbol
                    ? "border-brand bg-sand-soft"
                    : "border-ink/20 bg-white hover:border-ink"
                }`}
              >
                <p className="font-mono text-sm font-semibold text-bronze">{c.symbol}</p>
                <p className="font-semibold">{c.name}</p>
                <p className="text-xs text-ink/60 mt-1">{c.blurb}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5">
          <h1 className="font-display text-4xl font-semibold">Do you want to invest more?</h1>
          <p className="text-ink/70">
            Every gift starts with ${MIN_AMOUNT} of shares. We buy fractional shares, so any amount from ${MIN_AMOUNT} to ${MAX_AMOUNT} {CURRENCY} works.
          </p>
          <div className="flex flex-wrap gap-3">
            {AMOUNT_PRESETS.map((a) => (
              <button
                key={a}
                onClick={() => {
                  setAmount(a);
                  setCustomAmount("");
                }}
                className={`rounded-full border-[1.5px] px-6 py-3 font-mono font-semibold transition ${
                  !customAmount && amount === a ? "border-brand bg-brand text-white" : "border-ink/20 bg-white hover:border-ink"
                }`}
              >
                ${a}
              </button>
            ))}
            <input
              inputMode="decimal"
              placeholder="Custom"
              aria-label={`Custom amount in ${CURRENCY}`}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value.replace(/[^\d.]/g, ""))}
              className="w-32 rounded-full border-[1.5px] border-ink/20 px-5 py-3 font-mono bg-white focus:border-brand"
            />
          </div>
          {!amountValid && customAmount && (
            <p className="text-sm text-red-700">
              Amount must be between ${MIN_AMOUNT} and ${MAX_AMOUNT}.
            </p>
          )}

          {breakdown && deliveryMethod && (
            <dl className="rounded-2xl border-[1.5px] border-ink bg-white divide-y divide-ink/10">
              <div className="px-5 py-3 text-sm">
                <dt className="font-bold">{deliveryMethod === "Physical" ? GIFT_BOX.name : "Instant Digital Gift"}</dt>
                <dd className="text-ink/60">{selected ? `${selected.name} (${selected.symbol})` : ""}</dd>
              </div>
              <div className="flex justify-between px-5 py-3 text-sm">
                <dt>Shares</dt>
                <dd className="font-mono">${breakdown.shares.toFixed(2)}</dd>
              </div>
              {breakdown.box > 0 && (
                <div className="flex justify-between px-5 py-3 text-sm">
                  <dt>Gift box</dt>
                  <dd className="font-mono">${breakdown.box.toFixed(2)}</dd>
                </div>
              )}
              <div className="flex justify-between px-5 py-3 text-sm">
                <dt>{deliveryMethod === "Physical" ? "Postage" : "Service fee"}</dt>
                <dd className="font-mono">${breakdown.fee.toFixed(2)}</dd>
              </div>
              <div className="flex justify-between px-5 py-3 text-sm font-bold">
                <dt>Total payable</dt>
                <dd className="font-mono">${breakdown.total.toFixed(2)} {CURRENCY}</dd>
              </div>
            </dl>
          )}
          <p className="text-xs text-ink/50">
            You&apos;re buying a gift, not opening a brokerage account. The shares are bought when your recipient redeems, straight into an account in their own name.
          </p>
        </section>
      )}

      <div className={`flex mt-10 ${step === 0 ? "justify-center" : "justify-between"}`}>
        {step > 0 && (
          <button
            onClick={() => setStep((s) => Math.max(0, s - 1) as Step)}
            className="rounded-full border-[1.5px] border-ink px-6 py-2.5 font-semibold hover:bg-sand-soft transition"
          >
            Back
          </button>
        )}
        <button
          onClick={() => (step < 2 ? setStep((s) => (s + 1) as Step) : goToCheckout())}
          disabled={!canContinue[step]}
          className="rounded-full bg-brand text-white px-8 py-2.5 font-semibold disabled:opacity-30 hover:bg-brand-deep transition"
        >
          {step < 2 ? "Continue" : "Continue to checkout"}
        </button>
      </div>
    </div>
  );
}
