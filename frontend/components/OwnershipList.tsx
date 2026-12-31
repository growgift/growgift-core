"use client";

import { useEffect, useState } from "react";
import { api, type OwnedItem } from "@/lib/api";
import { aud, bySymbol, ownedTotal, shortDate, sourceLabel } from "@/lib/family";
import { screenerRows } from "@/lib/screener";
import { companyFact } from "@/lib/companyFacts";

const rows = () => new Map(screenerRows().map((r) => [r.symbol, r]));

/** A circle with the company's initials; we don't use other companies' logos. */
function Initials({ symbol, small = false }: { symbol: string; small?: boolean }) {
  return (
    <span aria-hidden="true" className={`${small ? "h-9 w-9 text-xs" : "h-14 w-14 text-sm"} flex shrink-0 items-center justify-center rounded-full bg-sand font-display font-bold`}>
      {symbol.slice(0, 4)}
    </span>
  );
}

/** Every company and fund bought for a child, with who it came from. Amounts are what was put in. */
export function OwnershipList({ items, complete, childName }: { items: OwnedItem[]; complete: boolean; childName?: string }) {
  const groups = bySymbol(items);
  const known = rows();
  const [about, setAbout] = useState<Record<string, string>>({});
  const [learning, setLearning] = useState<string | null>(null);

  useEffect(() => {
    api
      .jarOptions()
      .then((o) => setAbout(Object.fromEntries(o.jars.flatMap((j) => j.options.map((x) => [x.symbol, x.about])))))
      .catch(() => {});
  }, []);

  const nameOf = (symbol: string) => known.get(symbol)?.name ?? symbol;
  const lineFor = (symbol: string) => known.get(symbol)?.hook ?? about[symbol];
  const facts = groups.map((g) => ({ symbol: g.symbol, fact: companyFact(g.symbol) })).filter((f) => f.fact);

  return (
    <section className="space-y-4">
      {!complete && <p className="text-sm text-ink/70">Some purchases couldn&apos;t be loaded just now, so this list may be short.</p>}
      {groups.length === 0 ? (
        <p className="rounded-2xl border border-sand-deep bg-sand-soft p-6 text-ink/70">
          Nothing yet. Gifts redeemed {childName ? `for ${childName}` : "for you"} and shares bought from the jars show up here.
        </p>
      ) : (
        <>
          <p className="ml-auto w-fit rounded-lg bg-sand px-4 py-2 text-sm font-bold">
            Total owned: {aud(ownedTotal(items))} • {groups.length} {groups.length === 1 ? "company or fund" : "companies and funds"}
          </p>
          <ul className="space-y-4">
            {groups.map((g) => {
              const latest = g.items[0];
              const gifted = g.items.some((i) => i.source === "gift");
              const detail = about[g.symbol] ?? companyFact(g.symbol) ?? lineFor(g.symbol);
              return (
                <li key={g.symbol} className="rounded-2xl border border-sand-deep bg-sand-soft p-5">
                  <div className="flex flex-wrap items-center gap-4">
                    <Initials symbol={g.symbol} />
                    <div className="min-w-[10rem]">
                      <p className="font-display text-2xl font-semibold">
                        {nameOf(g.symbol)} ({g.symbol})
                      </p>
                      <p className="text-sm text-ink/70">{aud(g.total)}</p>
                    </div>
                    <div className="min-w-[14rem] flex-1 border-sand-deep sm:border-l sm:pl-5">
                      <p className="text-sm font-bold">
                        {sourceLabel(latest)} • {shortDate(latest.atUtc)}
                      </p>
                      <p className="text-sm text-ink/70">{latest.message ? `“${latest.message}”` : lineFor(g.symbol)}</p>
                    </div>
                    {detail && (
                      <button type="button" aria-expanded={learning === g.symbol} onClick={() => setLearning(learning === g.symbol ? null : g.symbol)} className="rounded-full border-[1.5px] border-ink px-4 py-2 text-sm font-bold hover:bg-white">
                        Learn about {nameOf(g.symbol).split(/[ ,.]/)[0]} →
                      </button>
                    )}
                    {gifted && <span className="rounded-full bg-[#c9a86a] px-3 py-1 text-[11px] font-bold uppercase">Gifted</span>}
                  </div>
                  {learning === g.symbol && <p className="mt-3 rounded-xl bg-white px-4 py-3 text-sm">{detail}</p>}
                  {g.items.length > 1 && (
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer font-bold text-ink/70">All {g.items.length} purchases</summary>
                      <ul className="mt-2 divide-y divide-ink/10">
                        {g.items.map((i, n) => (
                          <li key={n} className="flex justify-between gap-3 py-1.5">
                            <span>
                              {sourceLabel(i)} · {shortDate(i.atUtc)}
                            </span>
                            <span className="font-mono">{aud(i.amountAud)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
          {facts.length > 0 && (
            <div className="rounded-2xl border border-sand-deep bg-sand-soft/60 p-5 space-y-3">
              <h3 className="font-bold">About these companies • Fun facts</h3>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {facts.map((f) => (
                  <li key={f.symbol} className="flex gap-3 rounded-xl border border-sand-deep bg-white p-3 text-sm">
                    <Initials symbol={f.symbol} small />
                    <span>
                      <b>{nameOf(f.symbol).split(/[ ,.]/)[0]}:</b> {f.fact}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
