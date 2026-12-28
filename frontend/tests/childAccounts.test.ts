import { test } from "node:test";
import assert from "node:assert/strict";
import { childAccountView, childOnboardingUrl } from "../lib/childAccounts.ts";

test("only an approved application counts as an account", () => {
  const rows = [{ childId: "a", status: "Approved" }, { childId: "b", status: "Pending" }, { childId: "c", status: "InProgress" }];
  assert.deepEqual(["a", "b", "c", "d"].map((id) => childAccountView(rows, id)), ["approved", "waiting", "none", "none"]);
});

test("the application link names the child and where to return", () => {
  const url = new URL(childOnboardingUrl({ id: "a b", name: "Sam & Co" }, "/family"), "http://x");
  assert.equal(url.pathname, "/onboarding");
  assert.equal(url.searchParams.get("childId"), "a b");
  assert.equal(url.searchParams.get("name"), "Sam & Co");
  assert.equal(url.searchParams.get("then"), "/family");
});
