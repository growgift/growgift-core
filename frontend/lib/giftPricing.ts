// Display-only pricing for the gift builder and checkout. The amount actually charged is always
// calculated by the server (box price from the SKU, Fees:PostalCharge / Fees:ServiceCharge), never from here.

export type GiftMethod = "Physical" | "Email";

export const GIFT_BOX = { sku: "BOX-GRAND", name: "Signature Share Gift Box", price: 49 } as const;
export const POSTAL_FEE = 6;
export const SERVICE_FEE = 7;
export const MIN_AMOUNT = 20;
export const MAX_AMOUNT = 4500;
export const DEFAULT_AMOUNT = 20;
export const AMOUNT_PRESETS = [20, 50, 100, 250] as const;
export const CURRENCY = "AUD";

export function isValidAmount(n: number): boolean {
  return Number.isFinite(n) && n >= MIN_AMOUNT && n <= MAX_AMOUNT;
}

export function giftBreakdown(method: GiftMethod, amount: number) {
  const box = method === "Physical" ? GIFT_BOX.price : 0;
  const fee = method === "Physical" ? POSTAL_FEE : SERVICE_FEE;
  return { shares: amount, box, fee, total: amount + box + fee };
}
