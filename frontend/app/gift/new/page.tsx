"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PhotoSlot } from "@/components/PhotoSlot";
import type { DeliveryMethod } from "@/lib/api";
import { collections, findCollection } from "@/lib/collections";
import { addToCart } from "@/lib/cart";

const boxes = [
  { sku: "BOX-CLASSIC", name: "Classic", desc: "Ticket + certificate frame", price: 12 },
  { sku: "BOX-DELUXE", name: "Deluxe", desc: "Classic + themed goodies", price: 29 },
  { sku: "BOX-GRAND", name: "Grand", desc: "Deluxe + keepsake wooden box", price: 49 },
];

// Display-only — the actual Stripe charge always comes from the server's
// own configured value (Fees:PostalCharge / Fees:ServiceCharge), never these.
const postalFee = 6;
const serviceFee = 7;

const amounts = [25, 50, 100, 250];
const MIN_AMOUNT = 20;
const MAX_AMOUNT = 4500;

type Step = 0 | 1 | 2 | 3 | 4;

export default function GiftBuilderPage() {
  return (
    <Suspense>
      <GiftBuilder />
    </Suspense>
  );
}

function GiftBuilder() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // No login check anywhere in this wizard — browsing, picking a company/
  // amount, writing a message, and adding the finished gift to the cart
  // all work anonymously. Login is only asked for later, on the cart page,
  // at the point of actually paying — see that page for why that's a
  // cleaner place for it than here.
  const [step, setStep] = useState<Step>(0);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod | null>(null);
  const [collectionSlug, setCollectionSlug] = useState(() => findCollection(searchParams.get("collection")).slug);
  const activeCollection = useMemo(() => findCollection(collectionSlug), [collectionSlug]);
  const companies = useMemo(() => activeCollection.companies, [activeCollection]);
  // Deliberately starts with nothing picked — a default pre-selected
  // company meant the Continue button on this step was never actually
  // gated on anything, letting someone click straight through without
  // ever choosing which company they're gifting at all.
  const [symbol, setSymbol] = useState<string | null>(null);
  const selected = companies.find((c) => c.symbol === symbol) ?? null;
  const [amount, setAmount] = useState(50);
  const [customAmount, setCustomAmount] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [message, setMessage] = useState("");
  const [box, setBox] = useState(boxes[1]);
  const [added, setAdded] = useState(false);

  const effectiveAmount = customAmount ? Number(customAmount) : amount;
  const amountValid = effectiveAmount >= MIN_AMOUNT && effectiveAmount <= MAX_AMOUNT;
  const recipientEmailValid = /\S+@\S+\.\S+/.test(recipientEmail);
  const feeAmount = deliveryMethod === "Physical" ? postalFee : serviceFee;
  const boxPriceIfAny = deliveryMethod === "Physical" ? box.price : 0;
  const displayTotal = effectiveAmount + boxPriceIfAny + feeAmount;

  function handleAddToCart() {
    if (!selected) return; // guarded by canContinueFromStep[1] already, but no non-null assertion needed either way
    addToCart({
      deliveryMethod: deliveryMethod!,
      symbol: selected.symbol,
      companyName: selected.name,
      amount: effectiveAmount,
      currency: "AUD",
      recipientName,
      recipientEmail: deliveryMethod === "Email" ? recipientEmail : "",
      message,
      boxSku: deliveryMethod === "Physical" ? box.sku : null,
      boxName: deliveryMethod === "Physical" ? box.name : null,
      boxPrice: boxPriceIfAny,
      postalOrServiceFee: feeAmount,
    });
    setAdded(true);
  }

  const stepLabels = ["Delivery", "Company", "Amount", "Make it theirs", "Review"];
  const canContinueFromStep: Record<Step, boolean> = {
    0: deliveryMethod !== null,
    1: selected !== null,
    2: amountValid,
    3: deliveryMethod === "Email" ? !!recipientName && recipientEmailValid : !!recipientName,
    4: true,
  };

  if (added) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center space-y-6">
        <span className="text-6xl">🛒</span>
        <h1 className="font-display text-4xl font-semibold">Added to your cart</h1>
        <p className="text-ink/70">Add another gift, or head to your cart to check out.</p>
        <div className="flex justify-center gap-3">
          <button
            onClick={() => {
              setAdded(false);
              setStep(0);
              setDeliveryMethod(null);
              setRecipientName("");
              setRecipientEmail("");
              setMessage("");
              setCustomAmount("");
            }}
            className="rounded-full border-[1.5px] border-ink px-6 py-2.5 font-semibold hover:bg-sand-soft transition"
          >
            Add another gift
          </button>
          <button
            onClick={() => router.push("/cart")}
            className="rounded-full bg-brand text-white px-6 py-2.5 font-semibold hover:bg-brand-deep transition"
          >
            Go to cart
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`mx-auto px-5 py-14 ${step === 0 ? "max-w-4xl" : "max-w-2xl"}`}>
      <div>
        {step > 0 && (
          <p className="mb-8 text-sm font-semibold text-ink/60">
            Step {step + 1} of {stepLabels.length}: {stepLabels[step]}
          </p>
        )}

        {step === 0 && (
          <section className="space-y-8 text-center">
            <h1 className="font-display text-4xl lg:text-5xl font-semibold">How would you like to gift?</h1>
            <div className="grid gap-6 sm:grid-cols-2 text-left">
              {(
                [
                  {
                    method: "Physical" as const,
                    title: "Physical Gift Box",
                    desc: "A gift box with a share certificate ticket, goodies and the redemption code, posted to your recipient. A postage fee applies.",
                    photo: "/gallery/delivery-gift-box.jpg",
                    alt: "A GrowGift gift box",
                    label: "Photo: the physical gift box",
                  },
                  {
                    method: "Email" as const,
                    title: "Digital via email",
                    desc: "Nothing to post. Their redemption code goes straight to their inbox. A small service fee applies instead of postage.",
                    photo: "/gallery/delivery-email.jpg",
                    alt: "A GrowGift digital gift email",
                    label: "Photo: the digital gift email",
                  },
                ]
              ).map((o) => (
                <button
                  key={o.method}
                  onClick={() => setDeliveryMethod(o.method)}
                  aria-pressed={deliveryMethod === o.method}
                  className={`overflow-hidden rounded-3xl border-2 text-left transition ${
                    deliveryMethod === o.method
                      ? "border-brand bg-sand-soft shadow-card"
                      : "border-ink/15 bg-white hover:border-ink"
                  }`}
                >
                  <PhotoSlot src={o.photo} alt={o.alt} label={o.label} className="h-52 w-full" />
                  <div className="p-6">
                    <p className="font-display text-3xl">{o.title}</p>
                    <p className="text-sm text-ink/70 mt-2">{o.desc}</p>
                  </div>
                </button>
              ))}
            </div>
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
          <section className="space-y-4">
            <h1 className="font-display text-4xl font-semibold">How much to invest?</h1>
            <p className="text-ink/70">
              We buy fractional shares, so any amount works (${MIN_AMOUNT}–${MAX_AMOUNT}).
            </p>
            <div className="flex flex-wrap gap-3">
              {amounts.map((a) => (
                <button
                  key={a}
                  onClick={() => {
                    setAmount(a);
                    setCustomAmount("");
                  }}
                  className={`rounded-full border-[1.5px] px-6 py-3 font-mono font-semibold transition ${
                    !customAmount && amount === a
                      ? "border-brand bg-brand text-white"
                      : "border-ink/20 bg-white hover:border-ink"
                  }`}
                >
                  ${a}
                </button>
              ))}
              <input
                inputMode="decimal"
                placeholder="Custom"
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
          </section>
        )}

        {step === 3 && (
          <section className="space-y-6">
            <h1 className="font-display text-4xl font-semibold">Make it theirs</h1>
            <div className="space-y-3">
              <label className="block">
                <span className="text-sm font-bold">Recipient&apos;s name</span>
                <input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  maxLength={60}
                  className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand"
                  placeholder="Maya"
                />
              </label>
              {deliveryMethod === "Email" && (
                <label className="block">
                  <span className="text-sm font-bold">Recipient&apos;s email</span>
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand"
                    placeholder="maya@example.com"
                  />
                  <span className="text-xs text-ink/50">
                    Their redemption code goes straight here — double-check it&apos;s correct.
                  </span>
                </label>
              )}
              <label className="block">
                <span className="text-sm font-bold">
                  Gift message {deliveryMethod === "Physical" ? "(printed on the ticket)" : "(included in the email)"}
                </span>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={140}
                  rows={2}
                  className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand"
                  placeholder="Happy birthday — you own a piece of Mario now."
                />
              </label>
            </div>

            {deliveryMethod === "Physical" && (
              <div className="grid gap-3 sm:grid-cols-3">
                {boxes.map((b) => (
                  <button
                    key={b.sku}
                    onClick={() => setBox(b)}
                    className={`rounded-2xl border-[1.5px] p-4 text-left transition ${
                      box.sku === b.sku ? "border-brand bg-sand-soft" : "border-ink/20 bg-white hover:border-ink"
                    }`}
                  >
                    <p className="font-display text-xl">{b.name}</p>
                    <p className="text-xs text-ink/60 mb-2">{b.desc}</p>
                    <p className="font-mono font-semibold">+${b.price}</p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {step === 4 && (
          <section className="space-y-5">
            <h1 className="font-display text-4xl font-semibold">Review</h1>
            <dl className="rounded-2xl border-[1.5px] border-ink bg-white divide-y divide-ink/10">
              {[
                ["Shares", `$${effectiveAmount.toFixed(2)} of ${selected?.symbol ?? "—"}`],
                ...(deliveryMethod === "Physical" ? [["Gift box", `${box.name} (+$${box.price})`]] : []),
                [deliveryMethod === "Physical" ? "Postage" : "Service fee", `$${feeAmount.toFixed(2)}`],
                ["Total", `$${displayTotal.toFixed(2)} AUD`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between px-5 py-3 text-sm">
                  <dt className="font-bold">{k}</dt>
                  <dd className="font-mono">{v}</dd>
                </div>
              ))}
            </dl>

            <button
              onClick={handleAddToCart}
              disabled={
                !selected || !recipientName || !amountValid || (deliveryMethod === "Email" && !recipientEmailValid)
              }
              className="rounded-full bg-brand text-white px-8 py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition-colors"
            >
              Add to cart
            </button>
            <p className="text-xs text-ink/50 max-w-md">
              You&apos;re buying a gift, not opening a brokerage account. Your gift locks in a dollar amount of
              the chosen company — the shares are purchased at the moment your recipient redeems, straight
              into an account in their own name.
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
          {step < 4 && (
            <button
              onClick={() => setStep((s) => Math.min(4, s + 1) as Step)}
              disabled={!canContinueFromStep[step]}
              className="rounded-full bg-brand text-white px-8 py-2.5 font-semibold disabled:opacity-30 hover:bg-brand-deep transition"
            >
              Continue
            </button>
          )}
        </div>
      </div>

    </div>
  );
}
