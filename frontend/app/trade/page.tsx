"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BuyDialog } from "@/components/BuyDialog";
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

type Target = { side: "BUY" | "SELL"; symbol: string; name: string; holding: Holding | null };

export default function TradePage() {
  const session = useRequireAuth();

  const [status, setStatus] = useState<{ canTrade: boolean; reason: string | null } | null>(null);
  const [holdings, setHoldings] = useState<Holding[] | null>(null);
  const [holdingsFailed, setHoldingsFailed] = useState(false);
  const [feed, setFeed] = useState<PriceFeed>(NO_PRICES);
  const [q, setQ] = useState<ScreenerQuery>({ text: "", category: "All", kind: "All", sort: "name" });
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);

  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [forFamily, setForFamily] = useState<Awaited<ReturnType<typeof api.familyInvestments>>>([]);

  const catalogue = useMemo(() => screenerRows(), []);

  function loadForFamily() {
    api.familyInvestments().then(setForFamily).catch(() => {});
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
  // filterRows sorts; put owned shares back on top afterwards.
  const shown = (filterRows(all, q) as TradeRow<Holding>[])
    .filter((r) => !ownedOnly || r.holding)
    .sort((a, b) => Number(!a.holding) - Number(!b.holding));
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

      {holdingsFailed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 error-in rounded-2xl border-[1.5px] border-red-700/60 border-l-[6px] border-l-red-700 bg-red-50 p-4 text-sm font-bold text-red-800">
          <p>We couldn&apos;t load your holdings, so what you own isn&apos;t shown below.</p>
          <button type="button" onClick={loadHoldings} className={sellButton}>Try again</button>
        </div>
      )}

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

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)} />
        Only show shares I own
      </label>

      <div className="overflow-x-auto rounded-2xl border border-ink/15 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-sand text-xs uppercase tracking-wider text-ink/70">
            <tr>
              <th className="px-4 py-2">Ticker</th>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2 hidden md:table-cell">Category</th>
              <th className="px-4 py-2 text-right">Est. price</th>
              <th className="px-4 py-2 text-right">You hold</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.symbol} className={`border-t border-ink/10 ${r.holding ? "bg-sand-soft" : ""}`}>
                <td className="px-4 py-2 font-mono font-semibold">{r.symbol}</td>
                <td className="px-4 py-2">
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-xs text-ink/60">{r.hook}</p>
                </td>
                <td className="px-4 py-2 hidden md:table-cell text-ink/70">{r.category}</td>
                <td className="px-4 py-2 text-right font-mono whitespace-nowrap">{price(r)}</td>
                <td className="px-4 py-2 text-right whitespace-nowrap">
                  {r.holding ? (
                    <>
                      <p className="font-mono font-semibold">{formatQty(r.holding.quantity)}</p>
                      {r.holding.marketValue !== null && (
                        <p className="text-xs text-ink/60">{formatMoney(r.holding.marketValue, r.holding.currency ?? "USD")}</p>
                      )}
                    </>
                  ) : (
                    <span className="text-ink/40">{holdings === null ? "…" : "—"}</span>
                  )}
                </td>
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
            {shown.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink/60">
                  {ownedOnly && !q.text ? "You don't hold any shares yet." : "Nothing matches. Try a different search or clear the filters."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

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
