// Figures and wording shared by the family overview and the children's pages.
import type { OwnedItem } from "./api";

export const ageOf = (dateOfBirth: string, now = Date.now()) =>
  Math.floor((now - new Date(dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000));

export const aud = (n: number) => `A$${n.toFixed(2)}`;

const cents = (n: number) => Math.round(n * 100) / 100;

export const ownedTotal = (items: { amountAud: number }[]) => cents(items.reduce((s, i) => s + i.amountAud, 0));

/** One line per company or fund, largest first, with every purchase behind it. */
export function bySymbol(items: OwnedItem[]): { symbol: string; total: number; items: OwnedItem[] }[] {
  const groups = new Map<string, OwnedItem[]>();
  for (const item of items) groups.set(item.symbol, [...(groups.get(item.symbol) ?? []), item]);
  return [...groups]
    .map(([symbol, list]) => ({ symbol, total: ownedTotal(list), items: list }))
    .sort((a, b) => b.total - a.total);
}

export function sourceLabel(i: Pick<OwnedItem, "source" | "from">): string {
  if (i.source === "gift") return i.from ? `Gift from ${i.from}` : "Gift";
  return i.source === "jar" ? "Bought from the jars" : "Invested by a parent";
}

export function goalProgress(balance: number, target: number | null): { percent: number; remaining: number } | null {
  if (!target) return null;
  return { percent: Math.min(100, Math.floor((balance / target) * 100)), remaining: cents(Math.max(0, target - balance)) };
}

export const shortDate = (isoDate: string) =>
  new Date(isoDate.length === 10 ? `${isoDate}T00:00` : isoDate).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
