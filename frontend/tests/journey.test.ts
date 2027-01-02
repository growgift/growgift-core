import { test } from "node:test";
import assert from "node:assert/strict";
import { journeyFor, mayOpenTour } from "../lib/journey.ts";

test("a child gets their own tour, which only leads to their own pages", () => {
  const child = journeyFor("child");
  assert.ok(child.every((s) => !s.link || s.link.href.startsWith("/kid")));
  assert.notDeepEqual(child, journeyFor("parent"));
  assert.deepEqual(journeyFor(null), journeyFor("parent"));
});

test("the tour doesn't interrupt signing in, paying, gifting or redeeming", () => {
  for (const busy of ["/login", "/onboarding", "/subscribe", "/subscribe/success", "/redeem", "/gift/new", "/tour"]) assert.equal(mayOpenTour(busy), false, busy);
  for (const free of ["/", "/family", "/family/abc", "/profile", "/kid"]) assert.equal(mayOpenTour(free), true, free);
});
