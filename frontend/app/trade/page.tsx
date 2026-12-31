"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BuyDialog } from "@/components/BuyDialog";
import { LoadingMark } from "@/components/LoadingMark";
import { SellDialog } from "@/components/SellDialog";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { collections } from "@/lib/collections";
import { formatMoney, type Holding } from "@/lib/portfolio";
import { formatPrice, loadPrices, NO_PRICES, type PriceFeed } from "@/lib/prices";
import { filterRows, screenerRows, type ScreenerQuery } from "@/lib/screener";
import { tradeRows, type TradeRow } from "@/lib/tradeTable";
import { formatQty, ineligibleMessage, isValidSymbol, normaliseSymbol } from "@/lib/trading";

const field = "rounded-xl border-[1.5px] border-ink/20 bg-white px-3 py-2 text-sm focus:border-brand outline-none";
const buyButton = "rounded-full bg-brand text-white px-5 py-2 text-sm font-semibold hover:bg-brand-deep transition-colors disabled:opacity-40";
const sellButton = "rounded-full border-[1.5px] border-ink px-5 py-2 text-sm font-semibold hover:bg-sand-soft transition-colors disabled:opacity-40";
const LOADING = ["Fetching your shares…", "Checking their latest value with our broker…", "Nearly there. Thanks for waiting."];

type Target = { side: "BUY" | "SELL"; symbol: string; name: string; holding: Holding | null };

export default function TradePage() {
  const session = useRequireAuth();

  const [status, setStatus] = useState<{ canTrade: boolean; reason: string | null } | null>(null);
  const [holdings, setHoldings] = useState<Holding[] | null>(null);
  const [holdingsFailed, setHoldingsFailed] = useState(false);
  const [feed, setFeed] = useState<PriceFeed>(NO_PRICES);
  const [q, setQ] = useState<ScreenerQuery>({ text: "", category: "All", kind: "All", sort: "name" });
  const [target, setTarget] = useState<Target | null>(null);

  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [forFamily, setForFamily] = useState<Awaited<ReturnType<typeof api.familyInvestments>>>([]);

  const catalogue = useMemo(() => screenerRows(), []);

  function loadForFamily() {
    api.familyInvestments().then(setForFamily).catch(() => {});
  }

  function retryHoldings() {
    setHoldings(null);
    setHoldingsFailed(false);
    loadHoldings();
  }

  function loadHoldings() {
    api
      .portfolio()
      .then((p) => {
        setHoldings(p.holdings);
        setHoldingsFailed(false);
      })
      .catch(() => {
        setHoldings((h) => h ?? []);
        setHoldingsFailed(true);
      });
  }

  useEffect(() => {
    if (!session) return;
    api.tradingStatus().then(setStatus).catch(() => setStatus({ canTrade: false, reason: "unavailable" }));
    loadHoldings();
    loadForFamily();
    // Only the person who heads the family invests for others; without a family it's just "Me".
    api
      .getFamily()
      .then((f) =>
        setMembers(
          f.familyId === session.userId
            ? [...f.children.map((c) => ({ id: c.id, name: c.displayName })), ...f.partners.map((p) => ({ id: p.id, name: p.email }))]
            : [],
        ),
      )
      .catch(() => setMembers([]));
    loadPrices(catalogue.map((r) => r.symbol)).then(setFeed);
  }, [session, catalogue]);

  if (!session) return null;

  const canTrade = status?.canTrade === true;
  const blocked = status && !status.canTrade ? ineligibleMessage(status.reason) : null;
  const all = tradeRows(catalogue, holdings ?? []);
  // What is already held has its own section; the search and filters cover everything else.
  const owned = all.filter((r) => r.holding).sort((a, b) => a.name.localeCompare(b.name));
  const shown = filterRows(all.filter((r) => !r.holding), q) as TradeRow<Holding>[];
  const matchesOwned = q.text.trim() ? (filterRows(owned, q) as TradeRow<Holding>[]) : [];
  const typed = normaliseSymbol(q.text);
  const unlisted = isValidSymbol(typed) && !all.some((r) => r.symbol === typed);

  function price(r: TradeRow<Holding>) {
    const last = r.holding?.lastPrice;
    if (last && last > 0) return <>{formatMoney(last, r.holding?.currency ?? "USD")}</>;
    const estimate = feed.prices[r.symbol];
    if (estimate === undefined) return <span className="text-ink/40">—</span>;
    return (
      <>
        ≈ {formatPrice(estimate)}
        {feed.sample && <span className="ml-1 rounded bg-sand px-1 text-[10px] font-sans uppercase text-ink/60">sample</span>}
      </>
    );
  }

  // The held shares carry a "You hold" column; the rest don't need one.
  function table(rows: TradeRow<Holding>[], empty = "") {
    const held = rows.length > 0 && rows.every((r) => r.holding);
    return (
      <div className="overflow-x-auto rounded-2xl border border-ink/15 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-sand text-xs uppercase tracking-wider text-ink/70">
            <tr>
              <th className="px-4 py-2">Ticker</th>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2 hidden md:table-cell">Category</th>
              <th className="px-4 py-2 text-right">{held ? "Price" : "Est. price"}</th>
              {held && <th className="px-4 py-2 text-right">You hold</th>}
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.symbol} className={`border-t border-ink/10`}>
                <td className="px-4 py-2 font-mono font-semibold">{r.symbol}</td>
                <td className="px-4 py-2">
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-xs text-ink/60">{r.hook}</p>
                </td>
                <td className="px-4 py-2 hidden md:table-cell text-ink/70">{r.category}</td>
                <td className="px-4 py-2 text-right font-mono whitespace-nowrap">{price(r)}</td>
                {held && (
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <p className="font-mono font-semibold">{formatQty(r.holding!.quantity)}</p>
                    {r.holding!.marketValue !== null && (
                      <p className="text-xs text-ink/60">{formatMoney(r.holding!.marketValue, r.holding!.currency ?? "USD")}</p>
                    )}
                  </td>
                )}
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={!canTrade}
                      onClick={() => setTarget({ side: "BUY", symbol: r.symbol, name: r.name, holding: r.holding })}
                      className={buyButton}
                      aria-label={`Invest in ${r.name}`}
                    >
                      Invest
                    </button>
                    {r.holding && (
                      <button
                        type="button"
                        disabled={!canTrade}
                        onClick={() => setTarget({ side: "SELL", symbol: r.symbol, name: r.name, holding: r.holding })}
                        className={sellButton}
                        aria-label={`Sell ${r.name}`}
                      >
                        Sell
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink/60">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-12 space-y-4">
      <div className="text-center space-y-1">
        <h1 className="font-display text-4xl lg:text-5xl font-semibold">Invest / Sell</h1>
        <p className="text-sm text-ink/60">Market orders for US-listed shares and ETFs through your GrowGift brokerage account.</p>
      </div>

      {blocked && (
        <div className="rounded-2xl border-[1.5px] border-ink bg-white p-5 text-sm space-y-2">
          <p>{blocked.text}</p>
          {blocked.href && (
            <Link href={blocked.href} className="font-semibold text-bronze hover:underline">
              {blocked.cta}
            </Link>
          )}
        </div>
      )}

      <section aria-labelledby="your-shares" className="space-y-3">
        <h2 id="your-shares" className="font-display text-3xl font-semibold">Your shares</h2>
        {holdings === null ? (
          <div className="rounded-2xl border border-ink/15 bg-white">
            <LoadingMark messages={LOADING} />
          </div>
        ) : holdingsFailed ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 error-in rounded-2xl border-[1.5px] border-red-700/60 border-l-[6px] border-l-red-700 bg-red-50 p-4 text-sm font-bold text-red-800">
            <p>We couldn&apos;t load your shares just now.</p>
            <button type="button" onClick={retryHoldings} className={sellButton}>Try again</button>
          </div>
        ) : owned.length === 0 ? (
          <p className="rounded-2xl border border-ink/15 bg-white p-5 text-sm text-ink/70">You don&apos;t hold any shares yet. Find one below.</p>
        ) : (
          table(owned)
        )}
      </section>

      <h2 className="font-display text-3xl font-semibold pt-4">Find more to invest in</h2>

      <div className="grid gap-3 rounded-2xl bg-sand p-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <input
          type="search"
          value={q.text}
          onChange={(e) => setQ({ ...q, text: e.target.value })}
          placeholder="Search by name or ticker"
          aria-label="Search"
          className={field}
        />
        <select value={q.category} onChange={(e) => setQ({ ...q, category: e.target.value })} aria-label="Category" className={field}>
          <option value="All">All categories</option>
          {collections.map((c) => (
            <option key={c.slug} value={c.name}>{c.name}</option>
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

      {matchesOwned.length > 0 && (
        <p className="text-sm">
          You already hold {matchesOwned.map((r) => r.symbol).join(", ")}. See <a href="#your-shares" className="font-bold text-bronze hover:underline">Your shares</a> above.
        </p>
      )}

      {table(shown, matchesOwned.length > 0 ? "Nothing else matches." : "Nothing matches. Try a different search or clear the filters.")}

      {unlisted && canTrade && (
        <button type="button" onClick={() => setTarget({ side: "BUY", symbol: typed, name: "Not in our list", holding: null })} className={sellButton}>
          Invest in {typed} by ticker
        </button>
      )}

      {forFamily.length > 0 && (
        <section className="rounded-2xl border-[1.5px] border-ink bg-white p-5 space-y-2">
          <h2 className="font-display text-2xl">Invested for your family</h2>
          <ul className="space-y-1 text-sm">
            {forFamily.map((i) => (
              <li key={`${i.createdAtUtc}-${i.symbol}`} className="flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{i.memberName}</strong> · {i.symbol} · A${i.amountAud.toFixed(2)}
                </span>
                <span className="text-ink/60">
                  {i.state === "unconfirmed" ? "Check ViewTrade" : "Order sent"} · {new Date(i.createdAtUtc).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink/50">A record of what you ordered. Shares held in your account stay in your name.</p>
        </section>
      )}

      <p className="text-xs text-ink/60">
        Prices in US$ are ViewTrade&apos;s last price for shares you hold.{" "}
        {feed.sample
          ? "Prices marked sample are made up for testing and are not market data. "
          : "A price isn't shown for other shares yet. "}
        Orders fill at the market price when they execute.
      </p>

      {target?.side === "BUY" && (
        <BuyDialog
          symbol={target.symbol}
          name={target.name}
          lastPrice={target.holding?.lastPrice}
          members={members}
          onClose={() => setTarget(null)}
          onChanged={() => {
            loadHoldings();
            loadForFamily();
          }}
        />
      )}
      {target?.side === "SELL" && target.holding && (
        <SellDialog holding={target.holding} onTradePage onClose={() => setTarget(null)} onChanged={loadHoldings} />
      )}
    </div>
  );
}
