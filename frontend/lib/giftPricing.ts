// Display-only pricing for the gift builder and checkout. The amount actually charged is always
// calculated by the server (box price from the SKU, Fees:PostalCharge / Fees:ServiceCharge), never from here.
//
// The Signature Share Gift Box is sold as "$49, includes $20 of shares". The server charges the box ($29) and the
// shares (minimum $20) as separate line items, which is how $29 + $20 = $49 for the default gift.

export type GiftMethod = "Physical" | "Email";

export const GIFT_BOX = { sku: "BOX-GRAND", name: "Signature Share Gift Box", price: 29 } as const;
export const POSTAL_FEE = 6;
export const SERVICE_FEE = 7;
export const MIN_AMOUNT = 20;
export const MAX_AMOUNT = 4500;
export const DEFAULT_AMOUNT = 20;
export const AMOUNT_PRESETS = [20, 50, 100, 250] as const;
export const CURRENCY = "AUD";
/** What the gift box is advertised at: the box plus its first $20 of shares. */
export const GIFT_BOX_BUNDLE_PRICE = GIFT_BOX.price + MIN_AMOUNT; // 49

export function isValidAmount(n: number): boolean {
  return Number.isFinite(n) && n >= MIN_AMOUNT && n <= MAX_AMOUNT;
}

/**
 * Physical: the $49 gift box already includes $20 of shares; anything above $20 is extra shares.
 * Postage is only added once a delivery address is known (`withPostage`).
 * Digital: shares plus the service fee.
 */
export function giftBreakdown(method: GiftMethod, amount: number, withPostage = false) {
  if (method === "Physical") {
    const extraShares = Math.max(0, amount - MIN_AMOUNT);
    const bundle = GIFT_BOX.price + Math.min(amount, MIN_AMOUNT);
    const postage = withPostage ? POSTAL_FEE : 0;
    return { shares: amount, box: GIFT_BOX.price, bundle, extraShares, fee: postage, total: bundle + extraShares + postage };
  }
  return { shares: amount, box: 0, bundle: 0, extraShares: 0, fee: SERVICE_FEE, total: amount + SERVICE_FEE };
}
