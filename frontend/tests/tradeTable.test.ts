import { test } from "node:test";
import assert from "node:assert/strict";
import { tradeRows } from "../lib/tradeTable.ts";
import { screenerRows } from "../lib/screener.ts";
import { checkBuy } from "../lib/trading.ts";

test("owned shares are listed first, including ones outside the catalogue", () => {
  const rows = tradeRows(screenerRows(), [{ symbol: "zzz", quantity: 0.5 }, { symbol: "AAPL", quantity: 2 }]);
  assert.deepEqual(rows.slice(0, 2).map((r) => r.symbol).sort(), ["AAPL", "ZZZ"]);
  assert.equal(rows.length, screenerRows().length + 1);
  assert.equal(rows[2].holding, null);
});

test("an empty position is not treated as owned", () => {
  assert.ok(tradeRows(screenerRows(), [{ symbol: "AAPL", quantity: 0 }]).every((r) => r.holding === null));
});

test("a buy is held to the gift limits, inclusive", () => {
  assert.deepEqual(checkBuy("20"), { ok: true, amount: 20 });
  assert.deepEqual(checkBuy("4500"), { ok: true, amount: 4500 });
  assert.deepEqual(checkBuy("25.50"), { ok: true, amount: 25.5 });
  for (const bad of ["", "19.99", "4500.01", "30.005", "abc", "-50"]) assert.equal(checkBuy(bad).ok, false, bad);
});
