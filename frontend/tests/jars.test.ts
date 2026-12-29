import { test } from "node:test";
import assert from "node:assert/strict";
import { investBlocker, jarTotal } from "../lib/jars.ts";

const picks = [{ jar: "Shares" }, { jar: "Indices" }, { jar: "Etfs" }];

test("real shares need A$50 across the three jars", () => {
  assert.match(investBlocker({ shares: 16.67, indices: 16.66, etfs: 16.66 }, picks)!, /A\$0\.01 more/);
  assert.equal(investBlocker({ shares: 16.67, indices: 16.67, etfs: 16.66 }, picks), null);
});

test("every jar with money needs a choice", () => {
  assert.match(investBlocker({ shares: 20, indices: 20, etfs: 20 }, picks.slice(1))!, /Choose/);
  assert.equal(investBlocker({ shares: 0, indices: 30, etfs: 30 }, picks.slice(1)), null);
});

test("totals don't drift by fractions of a cent", () => {
  assert.equal(jarTotal({ shares: 0.1, indices: 0.2, etfs: 0 }), 0.3);
});
