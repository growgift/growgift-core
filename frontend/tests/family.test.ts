import { test } from "node:test";
import assert from "node:assert/strict";
import { ageOf, bySymbol, goalProgress, sourceLabel } from "../lib/family.ts";

const item = (symbol: string, amountAud: number) => ({ symbol, amountAud, source: "gift" as const, from: null, message: null, atUtc: "2027-01-01T00:00:00Z" });

test("what a child owns is totalled by company, largest first", () => {
  const groups = bySymbol([item("AAPL", 10.1), item("VOO", 25), item("AAPL", 20.2)]);
  assert.deepEqual(groups.map((g) => [g.symbol, g.total]), [["AAPL", 30.3], ["VOO", 25]]);
});

test("goal progress never passes 100 percent", () => {
  assert.deepEqual(goalProgress(85, 120), { percent: 70, remaining: 35 });
  assert.deepEqual(goalProgress(200, 120), { percent: 100, remaining: 0 });
  assert.equal(goalProgress(5, null), null);
});

test("wording and age", () => {
  assert.equal(sourceLabel({ source: "gift", from: "Aunt Priya" }), "Gift from Aunt Priya");
  assert.equal(sourceLabel({ source: "jar", from: null }), "Bought from the jars");
  assert.equal(ageOf("2016-06-01", Date.parse("2027-01-01")), 10);
});
