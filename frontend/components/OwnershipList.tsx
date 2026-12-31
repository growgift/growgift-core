"use client";

import { useEffect, useState } from "react";
import { api, type OwnedItem } from "@/lib/api";
import { aud, bySymbol, ownedTotal, shortDate, sourceLabel } from "@/lib/family";
import { screenerRows } from "@/lib/screener";
import { GGIcon } from "@/components/GGIcon";

const companyName = (symbol: string) => screenerRows().find((r) => r.symbol === symbol)?.name ?? symbol;

/** Every company and fund bought for a child, with who it came from. Amounts are what was put in. */
export function OwnershipList({ items, complete, childName }: { items: OwnedItem[]; complete: boolean; childName?: string }) {
  const groups = bySymbol(items);
  const [about, setAbout] = useState<Record<string, string>>({});
  const [learning, setLearning] = useState<string | null>(null);

  // A short "what is this?" for the ones we have a description of.
  useEffect(() => {
    api
      .jarOptions()
      .then((o) => setAbout(Object.fromEntries(o.jars.flatMap((j) => j.options.map((x) => [x.symbol, x.about])))))
      .catch(() => {});
  }, []);
  return (
    <section className="space-y-4">
      {!complete && <p className="text-sm text-ink/70">Some purchases couldn&apos;t be loaded just now, so this list may be short.</p>}
      {groups.length === 0 ? (
        <p className="ticket p-6 text-ink/70">
          Nothing yet. Gifts redeemed {childName ? `for ${childName}` : "for you"} and shares bought from the jars show up here.
        </p>
      ) : (
        <>
          <p className="font-bold">
            {aud(ownedTotal(items))} put into {groups.length} {groups.length === 1 ? "company or fund" : "companies and funds"}
          </p>
          <ul className="space-y-3">
            {groups.map((g) => (
              <li key={g.symbol} className="rounded-2xl border-[1.5px] border-ink/20 bg-white p-5">
                <div className="flex items-center gap-4">
                  <GGIcon name="building" badge className="h-12 w-12 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-2xl">{companyName(g.symbol)}</p>
                    <p className="text-sm text-ink/60">{g.symbol}</p>
                  </div>
                  <p className="font-mono text-lg font-semibold">{aud(g.total)}</p>
                </div>
                {about[g.symbol] && (
                  <div className="mt-2">
                    <button type="button" aria-expanded={learning === g.symbol} onClick={() => setLearning(learning === g.symbol ? null : g.symbol)} className="text-sm font-bold text-bronze hover:underline">
                      {learning === g.symbol ? "Hide" : "Learn about it"}
                    </button>
                    {learning === g.symbol && <p className="mt-1 rounded-xl bg-sand-soft px-3 py-2 text-sm">{about[g.symbol]}</p>}
                  </div>
                )}
                <ul className="mt-3 divide-y divide-ink/10 border-t border-ink/10">
                  {g.items.map((i, n) => (
                    <li key={n} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                      <span>
                        {i.source === "gift" && <GGIcon name="gift" />} <b>{sourceLabel(i)}</b> · {shortDate(i.atUtc)}
                        {i.message && <span className="block italic text-ink/70">&ldquo;{i.message}&rdquo;</span>}
                      </span>
                      <span className="font-mono">{aud(i.amountAud)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
