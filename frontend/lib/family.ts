// Figures and wording shared by the family overview and the children's pages.
import type { OwnedItem } from "./api";

export const ageOf = (dateOfBirth: string, now = Date.now()) =>
  Math.floor((now - new Date(dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000));

export const aud = (n: number) => `A$${n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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

/**
 * What each part of the family holds, in A$. The children's shares sit inside the parent's account, so their amount is
 * taken out of the parent's figure rather than counted twice. Without a portfolio figure, the parent's shares are unknown.
 */
export function familyValue(kids: { jars: number; owned: number }[], ownJars: number, portfolioAud: number | null) {
  const owned = cents(kids.reduce((s, k) => s + k.owned, 0));
  const parent = portfolioAud === null ? null : cents(Math.max(0, portfolioAud - owned) + ownJars);
  const children = kids.map((k) => cents(k.jars + k.owned));
  const total = cents(children.reduce((s, v) => s + v, 0) + (parent ?? ownJars));
  return { parent, children, total };
}

/** Roughly how many more chores fill a jar: each reward is split three ways. */
export function choresToGo(remaining: number, rewards: number[]): { count: number; each: number } | null {
  if (remaining <= 0) return null;
  const each = rewards.length ? cents(rewards.reduce((s, r) => s + r, 0) / rewards.length) : 5;
  return { count: Math.ceil((remaining * 3) / each - 1e-9), each };
}
