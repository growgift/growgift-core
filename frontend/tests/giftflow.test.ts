import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSignup, ageOn, isPlausiblePhone, type SignupFields } from "../lib/signup.ts";
import { giftBreakdown, isValidAmount, DEFAULT_AMOUNT, AMOUNT_PRESETS, GIFT_BOX } from "../lib/giftPricing.ts";
import { fingerprintOf, getAttempt, rememberOrder, clearAttempt } from "../lib/orderAttempt.ts";
import { initialsFor } from "../lib/initials.ts";
import { scrubSecrets } from "../lib/secrets.ts";

const today = new Date(Date.UTC(2026, 11, 9));
const good: SignupFields = { firstName: "Bose", familyName: "Babu", email: "b@example.com", phone: "0412 345 678", dateOfBirth: "1988-05-20", password: "Correct#horse" };

test("signup: a complete form has no errors", () => assert.deepEqual(validateSignup(good, today), {}));
test("signup: first and family name are required separately", () => {
  const e = validateSignup({ ...good, firstName: " ", familyName: "" }, today);
  assert.ok(e.firstName && e.familyName);
});
test("signup: phone is mandatory", () => {
  assert.ok(validateSignup({ ...good, phone: "" }, today).phone);
  assert.ok(validateSignup({ ...good, phone: "abc" }, today).phone);
  assert.equal(isPlausiblePhone("+61 412 345 678"), true);
});
test("signup: date of birth must be real, not future, and 18+", () => {
  assert.ok(validateSignup({ ...good, dateOfBirth: "" }, today).dateOfBirth);
  assert.ok(validateSignup({ ...good, dateOfBirth: "2026-02-31" }, today).dateOfBirth);
  assert.ok(validateSignup({ ...good, dateOfBirth: "2030-01-01" }, today).dateOfBirth);
  assert.match(validateSignup({ ...good, dateOfBirth: "2012-01-01" }, today).dateOfBirth!, /18/);
  assert.equal(ageOn("2008-12-09", today), 18);
  assert.equal(ageOn("2008-12-10", today), 17);
});
test("signup: password needs 6+ characters, a capital and a special character", () => {
  for (const bad of ["Ab#1", "abcdef#", "Abcdefg1", "ABCDEF"]) assert.ok(validateSignup({ ...good, password: bad }, today).password, bad);
  for (const ok of ["Abcd#1", "Passw0rd!", "x Y z!A"]) assert.equal(validateSignup({ ...good, password: ok }, today).password, undefined, ok);
});

test("pricing: default amount is $20 and is the first preset", () => {
  assert.equal(DEFAULT_AMOUNT, 20);
  assert.equal(AMOUNT_PRESETS[0], 20);
  assert.deepEqual([...AMOUNT_PRESETS].slice(1), [50, 100, 250]);
});
test("pricing: the $49 gift box includes the first $20 of shares", () => {
  const b = giftBreakdown("Physical", 20);
  assert.equal(b.bundle, 49);
  assert.equal(b.extraShares, 0);
  assert.equal(b.fee, 0); // postage only once an address is entered
  assert.equal(b.total, 49);
  assert.equal(giftBreakdown("Physical", 20, true).total, 55);
});
test("pricing: investing more adds only the extra shares on top of $49", () => {
  const b = giftBreakdown("Physical", 100, true);
  assert.equal(b.extraShares, 80);
  assert.equal(b.total, 49 + 80 + 6);
});
test("pricing: the server charge (box 29 + shares + postage) equals what we show", () => {
  for (const amount of [20, 50, 100, 250, 4500]) {
    const serverTotal = GIFT_BOX.price + amount + 6;
    assert.equal(giftBreakdown("Physical", amount, true).total, serverTotal);
  }
});
test("pricing: digital = shares + service fee", () => assert.deepEqual(giftBreakdown("Email", 20), { shares: 20, box: 0, bundle: 0, extraShares: 0, fee: 7, total: 27 }));
test("pricing: amount limits", () => {
  assert.equal(isValidAmount(19.99), false);
  assert.equal(isValidAmount(20), true);
  assert.equal(isValidAmount(4500), true);
  assert.equal(isValidAmount(4500.01), false);
  assert.equal(isValidAmount(NaN), false);
});

function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
test("order attempt: a retry with the same details reuses the same key and order", () => {
  const s = memStore();
  const fp = fingerprintOf({ symbol: "NKE", amount: 20, recipientName: "Maya" });
  const a1 = getAttempt(s, fp, () => "key-1");
  rememberOrder(s, a1, "order-1");
  const a2 = getAttempt(s, fp, () => "key-2");
  assert.equal(a2.idempotencyKey, "key-1");
  assert.equal(a2.orderId, "order-1");
});
test("order attempt: changed details start a new attempt", () => {
  const s = memStore();
  const a1 = getAttempt(s, fingerprintOf({ amount: 20 }), () => "key-1");
  rememberOrder(s, a1, "order-1");
  const a2 = getAttempt(s, fingerprintOf({ amount: 50 }), () => "key-2");
  assert.equal(a2.idempotencyKey, "key-2");
  assert.equal(a2.orderId, null);
});
test("order attempt: clearing forgets the order; corrupt storage is ignored", () => {
  const s = memStore();
  const fp = fingerprintOf({ a: 1 });
  rememberOrder(s, getAttempt(s, fp, () => "k"), "o");
  clearAttempt(s);
  assert.equal(getAttempt(s, fp, () => "k2").orderId, null);
  s.setItem("gg_order_attempt", "{not json");
  assert.equal(getAttempt(s, fp, () => "k3").idempotencyKey, "k3");
});

test("initials: name first, then email", () => {
  assert.equal(initialsFor("Bose Babu", "x@y.com"), "BB");
  assert.equal(initialsFor(null, "bosebabu88@gmail.com"), "BO");
  assert.equal(initialsFor("", ""), "ME");
});

test("errors never show an API key", () => {
  const msg = scrubSecrets("Invalid API Key provided: sk_test_********************_key");
  assert.ok(!msg.includes("sk_test"));
  assert.equal(scrubSecrets("whsec_abc123 and pk_live_xyz"), "[hidden] and [hidden]");
});

import { filterRows, screenerRows } from "../lib/screener.ts";
test("screener: includes ETFs, filters by text/category/type, never invents prices", () => {
  const rows = screenerRows();
  assert.ok(rows.some((r) => r.kind === "ETF" && r.symbol === "VOO"));
  assert.equal(new Set(rows.map((r) => r.symbol)).size, rows.length);
  const base = { text: "", category: "All", kind: "All" as const, sort: "name" as const };
  assert.deepEqual(filterRows(rows, { ...base, text: "nike" }).map((r) => r.symbol), ["NKE"]);
  assert.ok(filterRows(rows, { ...base, kind: "ETF" }).every((r) => r.kind === "ETF"));
  assert.ok(rows.every((r) => !("price" in r) && !("return1y" in r)));
});
