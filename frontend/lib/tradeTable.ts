// Rows for the Buy / Sell table: the curated catalogue, plus anything else the user already holds.

import type { ScreenerRow } from "./screener.ts";

type Held = { symbol: string; quantity: number };

export type TradeRow<H extends Held> = ScreenerRow & { holding: H | null };

/** Owned shares come first. A held ticker outside the catalogue still gets a row, so it can always be sold. */
export function tradeRows<H extends Held>(catalogue: ScreenerRow[], holdings: H[]): TradeRow<H>[] {
  const held = new Map(holdings.filter((h) => h.quantity > 0).map((h) => [h.symbol.toUpperCase(), h]));
  const rows: TradeRow<H>[] = catalogue.map((r) => ({ ...r, holding: held.get(r.symbol) ?? null }));
  const listed = new Set(catalogue.map((r) => r.symbol));
  for (const [symbol, holding] of held) {
    if (!listed.has(symbol)) rows.push({ symbol, name: symbol, hook: "In your portfolio", category: "Other", kind: "Share", holding });
  }
  return rows.sort((a, b) => Number(!a.holding) - Number(!b.holding));
}
