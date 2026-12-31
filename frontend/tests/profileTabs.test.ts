import { test } from "node:test";
import assert from "node:assert/strict";
import { activeTab, profileTabs, settingsSection } from "../lib/profileTabs.ts";

test("portfolio comes first and settings last", () => {
  const tabs = profileTabs("parent", true);
  assert.deepEqual(tabs.map((t) => t.id), ["portfolio", "gifts", "subscription", "documents", "settings"]);
  assert.equal(activeTab(null, tabs), "portfolio");
});

test("links to the old personal details and password sections open settings", () => {
  const tabs = profileTabs("parent", false);
  assert.equal(activeTab("profile", tabs), "settings");
  assert.equal(activeTab("password", tabs), "settings");
  assert.equal(activeTab("subscription", tabs), "portfolio");
});

test("a child login only sees its portfolio and gifts", () => {
  const tabs = profileTabs("child", false);
  assert.deepEqual(tabs.map((t) => t.id), ["portfolio", "gifts"]);
  assert.equal(activeTab("settings", tabs), "portfolio");
});

test("settings opens one part at a time", () => {
  assert.equal(settingsSection("settings", null), "details");
  assert.equal(settingsSection("settings", "closure"), "closure");
  assert.equal(settingsSection("password", null), "password");
});
