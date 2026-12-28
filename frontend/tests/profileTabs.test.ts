import { test } from "node:test";
import assert from "node:assert/strict";
import { activeTab, profileTabs } from "../lib/profileTabs.ts";

test("an adult lands on their profile and can open any section in the menu", () => {
  const tabs = profileTabs("parent", false);
  assert.deepEqual(tabs.map((t) => t.id), ["profile", "family", "portfolio", "gifts", "password"]);
  assert.equal(activeTab(null, tabs), "profile");
  assert.equal(activeTab("gifts", tabs), "gifts");
});

test("subscription only shows when it applies", () => {
  assert.equal(activeTab("subscription", profileTabs("buyer", false)), "profile");
  assert.equal(activeTab("subscription", profileTabs("parent", true)), "subscription");
});

test("a child login has no profile, family or password section", () => {
  const tabs = profileTabs("child", false);
  assert.deepEqual(tabs.map((t) => t.id), ["portfolio", "gifts"]);
  assert.equal(activeTab("password", tabs), "portfolio");
});
