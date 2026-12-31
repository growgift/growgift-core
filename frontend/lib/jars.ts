// The three jars, shared by the parent's and the child's pages.
export const JARS = [
  { kind: "Shares", key: "shares", label: "Shares", kidLabel: "Shares Jar", icon: "building" },
  { kind: "Indices", key: "indices", label: "Indices", kidLabel: "Index Jar", icon: "sprout" },
  { kind: "Etfs", key: "etfs", label: "ETFs", kidLabel: "ETF Jar", icon: "tree" },
] as const;

export const MIN_INVEST_AUD = 50;

export const INVESTMENT_STATE = {
  placing: "Being checked",
  ordered: "Order sent",
  unconfirmed: "Check ViewTrade",
  not_placed: "Not invested, money returned",
} as const;

type Balances = { shares: number; indices: number; etfs: number };

export const jarTotal = (jars: Balances) => Math.round((jars.shares + jars.indices + jars.etfs) * 100) / 100;

/** Everything saved: the three jars and each goal's own jar. */
export const savingsTotal = (jars: Balances, goalJars: { balanceAud: number }[] = []) =>
  Math.round((jarTotal(jars) + goalJars.reduce((sum, g) => sum + g.balanceAud, 0)) * 100) / 100;

/** Why a goal can't be invested yet, or null when it can. Each goal needs the minimum by itself. */
export function goalBlocker(balanceAud: number): string | null {
  return balanceAud < MIN_INVEST_AUD ? `A$${(MIN_INVEST_AUD - balanceAud).toFixed(2)} more to go before you can invest it.` : null;
}

/** Why real shares can't be bought yet, or null when they can. */
export function investBlocker(jars: Balances, choices: { jar: string }[]): string | null {
  const total = jarTotal(jars);
  if (total < MIN_INVEST_AUD)
    return `A$${(MIN_INVEST_AUD - total).toFixed(2)} more to go before you can invest in real shares.`;
  if (JARS.some((j) => jars[j.key] > 0 && !choices.some((c) => c.jar === j.kind)))
    return "Choose what each jar buys first.";
  return null;
}
