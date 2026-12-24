// The "find the perfect share" screener: search, filter and sort over our curated catalogue.
// There is no market-data feed yet: prices come from lib/prices.ts (labelled samples in development, nothing in
// production), and there are no performance columns. We never present figures we cannot source as real.

import { collections } from "./collections.ts";

export type ShareKind = "Share" | "ETF";
export type ScreenerRow = { symbol: string; name: string; hook: string; category: string; kind: ShareKind };
export type ScreenerQuery = { text: string; category: string; kind: "All" | ShareKind; sort: "name" | "symbol" };

export const US_ONLY_NOTE = "US-listed shares and ETFs only. Shares are bought in US dollars and valued in AUD at the day's rate.";

export function screenerRows(): ScreenerRow[] {
  const seen = new Map<string, ScreenerRow>();
  for (const c of collections) {
    for (const co of c.companies) {
      const kind: ShareKind = c.slug === "etfs" ? "ETF" : "Share";
      const existing = seen.get(co.symbol);
      if (existing) {
        if (!existing.category.split(", ").includes(c.name)) existing.category += `, ${c.name}`;
      } else {
        seen.set(co.symbol, { symbol: co.symbol, name: co.name, hook: co.blurb, category: c.name, kind });
      }
    }
  }
  return [...seen.values()];
}

export function filterRows(rows: ScreenerRow[], q: ScreenerQuery): ScreenerRow[] {
  const text = q.text.trim().toLowerCase();
  return rows
    .filter((r) => q.kind === "All" || r.kind === q.kind)
    .filter((r) => q.category === "All" || r.category.split(", ").includes(q.category))
    .filter((r) => !text || [r.symbol, r.name, r.hook, r.category].some((f) => f.toLowerCase().includes(text)))
    .sort((a, b) => (q.sort === "symbol" ? a.symbol.localeCompare(b.symbol) : a.name.localeCompare(b.name)));
}
