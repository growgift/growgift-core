"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { GGIcon } from "@/components/GGIcon";
import { collectionIcon } from "@/lib/collectionIcons";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PhotoSlot } from "@/components/PhotoSlot";
import { collections, findCollection, type Company } from "@/lib/collections";
import { saveDraft } from "@/lib/giftDraft";
import {
  AMOUNT_PRESETS,
  CURRENCY,
  DEFAULT_AMOUNT,
  GIFT_BOX,
  GIFT_BOX_BUNDLE_PRICE,
  MAX_AMOUNT,
  MIN_AMOUNT,
  giftBreakdown,
  isValidAmount,
  type GiftMethod,
} from "@/lib/giftPricing";
import { NO_PRICES, formatPrice, loadPrices, shareEstimate, type PriceFeed } from "@/lib/prices";
import { US_ONLY_NOTE, filterRows, screenerRows, type ScreenerQuery } from "@/lib/screener";

// Three steps: 1 type of gift, 2 the share (by interest or with the screener), 3 the amount.
// Then one checkout page. Nothing here needs a login.
type Step = 0 | 1 | 2;
type ShareMode = "choose" | "interests" | "screener";
const STEP_COUNT = 3;

const BOX_BULLETS = [
  "Embossed share certificate featuring both giver and receiver names",
  "Personalised greeting card with your own note",
  "Designed to spark lifelong financial education",
  "Thoughtful tools to build healthy money habits early",
  "Curated fun extras and an Investor Welcome Guide",
  "Tracked delivery straight to the giver's or receiver's doorstep",
];

const btnDark = "rounded-full bg-brand text-white px-6 py-2.5 text-sm font-semibold hover:bg-brand-deep transition-colors";
const btnLight = "rounded-full border-[1.5px] border-ink px-6 py-2.5 text-sm font-semibold hover:bg-sand-soft transition-colors";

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

  const [step, setStep] = useState<Step>(0);
  const [mode, setMode] = useState<ShareMode>("choose");
  const [deliveryMethod, setDeliveryMethod] = useState<GiftMethod | null>(null);
  const [collectionSlug, setCollectionSlug] = useState(() => findCollection(searchParams.get("collection")).slug);
  const [share, setShare] = useState<Company | null>(null);
  const [amount, setAmount] = useState<number>(DEFAULT_AMOUNT);
  const [customAmount, setCustomAmount] = useState("");

  const [feed, setFeed] = useState<PriceFeed>(NO_PRICES);
  useEffect(() => {
    loadPrices(screenerRows().map((r) => r.symbol))
      .then(setFeed)
      .catch(() => setFeed(NO_PRICES)); // no price is better than a wrong one
  }, []);

  const effectiveAmount = customAmount ? Number(customAmount) : amount;
  const amountValid = isValidAmount(effectiveAmount);
  const physical = deliveryMethod === "Physical";
  const breakdown = deliveryMethod ? giftBreakdown(deliveryMethod, amountValid ? effectiveAmount : MIN_AMOUNT) : null;

  function chooseMethod(m: GiftMethod) {
    setDeliveryMethod(m);
    setStep(1);
    setMode("choose");
  }

  function chooseShare(c: Company) {
    setShare(c);
    setStep(2);
  }

  function back() {
    if (step === 2) return setStep(1);
    if (step === 1 && mode !== "choose") return setMode("choose");
    if (step === 1) return setStep(0);
  }

  function goToCheckout() {
    if (!deliveryMethod || !share || !amountValid) return;
    saveDraft({ deliveryMethod, symbol: share.symbol, companyName: share.name, amount: effectiveAmount });
    router.push("/checkout");
  }

  return (
    <div className={`mx-auto px-5 pt-3 pb-8 ${step === 1 && mode === "screener" ? "max-w-5xl" : step === 2 ? "max-w-2xl" : "max-w-4xl"}`}>
      <div className="mb-2 flex items-center justify-between">
        {step === 0 ? (
          <Link href="/" className="text-sm font-semibold text-ink/60 hover:text-ink">
            ← Back
          </Link>
        ) : (
          <span />
        )}
        <p className="text-xs font-semibold uppercase tracking-wider text-ink/60" aria-live="polite">
          Step {step + 1} of {STEP_COUNT}
        </p>
      </div>

      {/* ---------- Step 1: type of gift (fits one screen, selected inside the card) ---------- */}
      {step === 0 && (
        <section className="space-y-4">
          <h1 className="font-display text-3xl lg:text-4xl font-semibold text-center">How would you like to gift?</h1>

          <div className="overflow-hidden rounded-3xl border border-ink/15 bg-sand-soft/50">
            <div className="bg-brand px-5 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.15em] text-white">
              Physical gift box · preferred &amp; most popular
            </div>
            <div className="grid sm:grid-cols-[2fr_3fr] gap-5 p-4 items-center">
              <PhotoSlot
                src="/gallery/gift-box-outside.jpg"
                alt="The GrowGift gift box, wrapped with a chocolate ribbon and a gold tag"
                label="Photo: the gift box"
                className="aspect-[4/3] sm:aspect-square max-h-[250px] w-full rounded-2xl"
              />
              <div className="space-y-2">
                <p className="font-display text-2xl">{GIFT_BOX.name}</p>
                <p className="text-sm text-ink/70">An unforgettable physical unboxing, made to celebrate their ownership milestone.</p>
                <ul className="space-y-0.5 text-[13px]">
                  {BOX_BULLETS.map((t) => (
                    <li key={t} className="flex gap-2">
                      <GGIcon name="check" className="h-4 w-4 text-bronze" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <button onClick={() => chooseMethod("Physical")} className={`${btnDark} mt-1`}>
                  Select Physical Box
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-ink/15 bg-sand-soft/40 px-5 py-4">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-ink/60">Digital via email · need it last-minute?</p>
              <p className="font-display text-xl">Instant Digital Gift</p>
              <p className="text-[13px] text-ink/70">
                No physical gift box. Just the digital share gift and a unique redemption code, delivered straight to their email inbox.
              </p>
              <ul className="text-[13px] text-ink/80">
                <li>• Delivered instantly by email</li>
                <li>• Digital gift and redemption code only (no keepsake box)</li>
              </ul>
            </div>
            <button onClick={() => chooseMethod("Email")} className={btnDark}>
              Select Digital Gift
            </button>
          </div>
        </section>
      )}

      {/* ---------- Step 2a: how to find the share ---------- */}
      {step === 1 && mode === "choose" && (
        <section className="space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-display text-3xl lg:text-4xl font-semibold">Which share will start their story?</h1>
            <p className="text-ink/70">Choose how you want to discover their very first piece of a company.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="relative rounded-3xl border border-ink/15 bg-white p-6 text-center space-y-3">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-sand px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                Recommended · most popular
              </span>
              <p className="flex justify-center gap-2"><GGIcon name="game" badge className="h-14 w-14" /><GGIcon name="rocket" badge className="h-14 w-14" /><GGIcon name="globe" badge className="h-14 w-14" /></p>
              <p className="font-display text-2xl">Interests &amp; Hobbies</p>
              <p className="text-sm text-ink/70">Curated companies that kids know and love, matched to their passions.</p>
              <button onClick={() => setMode("interests")} className={`${btnDark} w-full`}>
                Browse by Interests →
              </button>
            </div>
            <div className="rounded-3xl border border-ink/15 bg-white p-6 text-center space-y-3">
              <p><GGIcon name="search" badge className="h-14 w-14" /></p>
              <p className="font-display text-2xl">Advanced Stock Screener</p>
              <p className="text-sm text-ink/70">Search and compare our vetted list of shares and ETFs to find the ideal starter share.</p>
              <button onClick={() => setMode("screener")} className={`${btnLight} w-full`}>
                Open Stock Screener →
              </button>
            </div>
          </div>
          <p className="text-center text-xs text-ink/60">{US_ONLY_NOTE}</p>
        </section>
      )}

      {/* ---------- Step 2b: by interest ---------- */}
      {step === 1 && mode === "interests" && (
        <InterestsPicker feed={feed} slug={collectionSlug} onSlug={setCollectionSlug} onSelect={chooseShare} />
      )}

      {/* ---------- Step 2c: screener ---------- */}
      {step === 1 && mode === "screener" && <Screener feed={feed} onSelect={chooseShare} />}

      {/* ---------- Step 3: amount ---------- */}
      {step === 2 && breakdown && deliveryMethod && share && (
        <section className="space-y-5">
          <h1 className="font-display text-3xl lg:text-4xl font-semibold">Do you want to invest more?</h1>
          <p className="text-ink/70">
            {physical
              ? `Every $${GIFT_BOX_BUNDLE_PRICE} gift box includes $${MIN_AMOUNT} of shares. Add more up to $${MAX_AMOUNT.toLocaleString("en-AU")}.`
              : `Every digital gift includes at least $${MIN_AMOUNT} of shares. Add more up to $${MAX_AMOUNT.toLocaleString("en-AU")}.`}
          </p>
          <div className="flex flex-wrap gap-3">
            {AMOUNT_PRESETS.map((a) => (
              <button
                key={a}
                onClick={() => {
                  setAmount(a);
                  setCustomAmount("");
                }}
                aria-pressed={!customAmount && amount === a}
                className={`rounded-full border-[1.5px] px-6 py-3 font-mono font-semibold transition ${
                  !customAmount && amount === a ? "border-brand bg-brand text-white shadow-card" : "border-ink/20 bg-white hover:border-ink"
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
            <ErrorNote>Amount must be between ${MIN_AMOUNT} and ${MAX_AMOUNT.toLocaleString("en-AU")}.</ErrorNote>
          )}

          {/* One row only */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/15 bg-white px-5 py-4">
            <div>
              <p className="inline-block rounded-md bg-sand px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                {physical ? GIFT_BOX.name : "Instant Digital Gift"}
              </p>
              <p className="font-display text-xl mt-1">
                {share.name} ({share.symbol}) Share
              </p>
              <p className="text-sm text-ink/60">
                Includes ${amountValid ? effectiveAmount : MIN_AMOUNT} of shares
                {!physical && ` plus a $${breakdown.fee} service fee`}
              </p>
              {amountValid && shareEstimate(effectiveAmount, feed.prices[share.symbol]) && (
                <p className="text-sm text-ink/60">
                  About {shareEstimate(effectiveAmount, feed.prices[share.symbol])} at{" "}
                  {formatPrice(feed.prices[share.symbol])} per share
                  <PriceNote feed={feed} />
                </p>
              )}
            </div>
            <p className="font-semibold">
              Total payable: <span className="font-mono">${(amountValid ? breakdown.total : giftBreakdown(deliveryMethod, MIN_AMOUNT).total).toFixed(2)} {CURRENCY}</span>
            </p>
          </div>
          <p className="text-xs text-ink/60">
            You&apos;re buying a gift, not opening a brokerage account. The shares are bought when your recipient redeems, straight into an account in their own name. {US_ONLY_NOTE}
          </p>
        </section>
      )}

      {/* ---------- Navigation: the first step's Back is at the top; selecting happens inside the cards ---------- */}
      {step > 0 && (
        <div className="mt-6 flex items-center justify-between">
          <button onClick={back} className={btnLight}>
            Back
          </button>
          {step === 2 && (
            <button
              onClick={goToCheckout}
              disabled={!amountValid}
              className={`${btnDark} px-8 py-3 disabled:opacity-30`}
            >
              Continue to checkout →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Says where the figures come from: sample, or the date they were taken. */
function PriceNote({ feed }: { feed: PriceFeed }) {
  if (feed.sample) return <span className="font-semibold text-bronze"> (sample price)</span>;
  return feed.asAt ? <span> (as at {new Date(feed.asAt).toLocaleDateString("en-AU")})</span> : null;
}

function ShareCard({ co, feed, onSelect }: { co: Company; feed: PriceFeed; onSelect: (c: Company) => void }) {
  const price = feed.prices[co.symbol];
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-ink/15 bg-white p-4 w-full sm:w-[calc(33.333%-0.75rem)] min-w-[220px]">
      <div>
        <p className="font-mono text-xs text-bronze">{co.symbol}</p>
        <p className="font-display text-xl">{co.name}</p>
        <p className="text-[13px] text-ink/65 mt-1">{co.blurb}</p>
        {price !== undefined && (
          <p className="mt-2 text-sm">
            <span className="font-mono font-semibold">≈ {formatPrice(price)}</span> per share
            <PriceNote feed={feed} />
          </p>
        )}
      </div>
      <button onClick={() => onSelect(co)} className={`${btnDark} mt-3 w-full`} aria-label={`Select ${co.name} share`}>
        Select Share
      </button>
    </div>
  );
}

function InterestsPicker({ feed, slug, onSlug, onSelect }: { feed: PriceFeed; slug: string; onSlug: (s: string) => void; onSelect: (c: Company) => void }) {
  const active = findCollection(slug);
  return (
    <section className="space-y-5">
      <div className="text-center space-y-1">
        <h1 className="font-display text-3xl lg:text-4xl font-semibold">Whose story are you gifting?</h1>
        <p className="text-ink/70">Select a curated category matched to what they love, then choose their very first share.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Interests">
        {collections.map((c) => (
          <button
            key={c.slug}
            role="tab"
            aria-selected={c.slug === active.slug}
            onClick={() => onSlug(c.slug)}
            className={`rounded-full border-[1.5px] px-4 py-2 text-sm font-semibold transition ${
              c.slug === active.slug ? "border-brand bg-brand text-white" : "border-ink/20 bg-white hover:border-ink"
            }`}
          >
            <GGIcon name={collectionIcon(c.slug)} /> {c.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-4">
        {active.companies.map((co) => (
          <ShareCard key={co.symbol} co={co} feed={feed} onSelect={onSelect} />
        ))}
      </div>
      <p className="text-center text-xs text-ink/60">Curated for young investors. {US_ONLY_NOTE}</p>
    </section>
  );
}

function Screener({ feed, onSelect }: { feed: PriceFeed; onSelect: (c: Company) => void }) {
  const priced = Object.keys(feed.prices).length > 0;
  const rows = useMemo(() => screenerRows(), []);
  const [q, setQ] = useState<ScreenerQuery>({ text: "", category: "All", kind: "All", sort: "name" });
  const shown = filterRows(rows, q);
  const field = "rounded-xl border-[1.5px] border-ink/20 bg-white px-3 py-2 text-sm focus:border-brand outline-none";
  return (
    <section className="space-y-4">
      <div className="text-center space-y-1">
        <h1 className="font-display text-3xl lg:text-4xl font-semibold">Find the perfect share to gift</h1>
        <p className="text-ink/70">Search and filter our vetted list of shares and ETFs to find the ideal starter share.</p>
      </div>
      <div className="grid gap-3 rounded-2xl bg-sand p-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <input
          type="search"
          value={q.text}
          onChange={(e) => setQ({ ...q, text: e.target.value })}
          placeholder="Search stock or brand (e.g. Apple, Disney, Nike)"
          aria-label="Search"
          className={field}
        />
        <select value={q.category} onChange={(e) => setQ({ ...q, category: e.target.value })} aria-label="Category" className={field}>
          <option value="All">All categories</option>
          {collections.map((c) => (
            <option key={c.slug} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={q.kind} onChange={(e) => setQ({ ...q, kind: e.target.value as ScreenerQuery["kind"] })} aria-label="Type" className={field}>
          <option value="All">Shares and ETFs</option>
          <option value="Share">Shares only</option>
          <option value="ETF">ETFs only</option>
        </select>
        <select value={q.sort} onChange={(e) => setQ({ ...q, sort: e.target.value as ScreenerQuery["sort"] })} aria-label="Sort by" className={field}>
          <option value="name">Sort by name</option>
          <option value="symbol">Sort by ticker</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-ink/15 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-sand text-xs uppercase tracking-wider text-ink/70">
            <tr>
              <th className="px-4 py-2">Ticker</th>
              <th className="px-4 py-2">Name &amp; hook</th>
              <th className="px-4 py-2 hidden sm:table-cell">Category</th>
              <th className="px-4 py-2 hidden sm:table-cell">Type</th>
              {priced && <th className="px-4 py-2 text-right">Price per share</th>}
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.symbol} className="border-t border-ink/10">
                <td className="px-4 py-2 font-mono font-semibold">{r.symbol}</td>
                <td className="px-4 py-2">
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-xs text-ink/60">{r.hook}</p>
                </td>
                <td className="px-4 py-2 hidden sm:table-cell text-ink/70">{r.category}</td>
                <td className="px-4 py-2 hidden sm:table-cell text-ink/70">{r.kind}</td>
                {priced && (
                  <td className="px-4 py-2 text-right font-mono whitespace-nowrap">
                    {feed.prices[r.symbol] === undefined ? "—" : `≈ ${formatPrice(feed.prices[r.symbol])}`}
                  </td>
                )}
                <td className="px-4 py-2 text-right">
                  <button onClick={() => onSelect({ symbol: r.symbol, name: r.name, blurb: r.hook })} className={btnDark} aria-label={`Select ${r.name} share`}>
                    Select Share
                  </button>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={priced ? 6 : 5} className="px-4 py-8 text-center text-ink/60">
                  Nothing matches. Try a different search or clear the filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink/60">
        Showing {shown.length} of {rows.length} vetted shares and ETFs. {US_ONLY_NOTE}{" "}
        {feed.sample
          ? "Prices shown are made-up samples for testing, not market data."
          : priced
            ? `Prices are approximate${feed.asAt ? `, as at ${new Date(feed.asAt).toLocaleDateString("en-AU")}` : ""}.`
            : "Prices are not shown yet."}{" "}
        Performance is not shown.
      </p>
    </section>
  );
}
