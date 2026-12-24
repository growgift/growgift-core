// Price per share, in AUD, for the gift builder. Display only: nothing is charged or bought from these figures.
//
// There is no market-data feed yet. To plug one in, have loadPrices() call our own backend (which holds the
// provider key and caches the answer) and return the same PriceFeed shape. Until then development shows
// made-up SAMPLE figures, labelled as such, and a production build shows no price at all.

export type PriceFeed = {
  /** AUD per share by ticker. A missing ticker has no price to show. */
  prices: Record<string, number>;
  /** ISO date the prices were taken; null for sample figures. */
  asAt: string | null;
  sample: boolean;
};

export const NO_PRICES: PriceFeed = { prices: {}, asAt: null, sample: false };

/** A made-up but stable figure between $20 and $500, derived from the ticker. Not market data. */
function samplePrice(symbol: string): number {
  const seed = [...symbol].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 48000, 7);
  return (2000 + seed) / 100;
}

export async function loadPrices(symbols: string[], env: string | undefined = process.env.NODE_ENV): Promise<PriceFeed> {
  if (env === "production") return NO_PRICES;
  return { prices: Object.fromEntries(symbols.map((s) => [s, samplePrice(s)])), asAt: null, sample: true };
}

export function formatPrice(aud: number): string {
  return `A$${aud.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** What an amount buys at a price, e.g. "0.16 of a share". Null when there is nothing sensible to say. */
export function shareEstimate(amount: number, price: number | undefined): string | null {
  if (!price || price <= 0 || !(amount > 0)) return null;
  const shares = amount / price;
  if (shares < 0.01) return "less than 0.01 of a share";
  if (shares < 0.995) return `${shares.toFixed(2)} of a share`;
  const rounded = shares.toFixed(2);
  return `${rounded} ${rounded === "1.00" ? "share" : "shares"}`;
}
