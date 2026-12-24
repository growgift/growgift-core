import { test } from "node:test";
import assert from "node:assert/strict";
import { formatPrice, loadPrices, shareEstimate } from "../lib/prices.ts";

test("a production build never shows made-up prices", async () => {
  const feed = await loadPrices(["AAPL"], "production");
  assert.deepEqual(feed.prices, {});
  assert.equal(feed.sample, false);
});

test("development prices are stable and marked as samples", async () => {
  const a = await loadPrices(["AAPL", "DIS"], "development");
  const b = await loadPrices(["AAPL", "DIS"], "development");
  assert.equal(a.sample, true);
  assert.equal(a.asAt, null);
  assert.deepEqual(a.prices, b.prices);
  for (const p of Object.values(a.prices)) assert.ok(p >= 20 && p < 500, String(p));
});

test("share estimates and price formatting", () => {
  assert.equal(shareEstimate(50, 312.4), "0.16 of a share");
  assert.equal(shareEstimate(100, 100), "1.00 share");
  assert.equal(shareEstimate(250, 100), "2.50 shares");
  assert.equal(shareEstimate(1, 500), "less than 0.01 of a share");
  assert.equal(shareEstimate(50, undefined), null);
  assert.equal(formatPrice(1312.4), "A$1,312.40");
});
