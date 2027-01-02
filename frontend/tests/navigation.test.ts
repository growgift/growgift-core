import { test } from "node:test";
import assert from "node:assert/strict";
import { navFor, isRouteAllowedForRole, CHILD_MENU_LABEL } from "../lib/navigation.ts";

const allLinks = (role: string | null) => {
  const n = navFor(role);
  return [...(n.giveCta ? [n.giveCta] : []), ...n.links, ...n.menus.flatMap((m) => m.items)];
};

test("child menu is exactly 'My Portfolio' → /kid, with no parent/buyer entries", () => {
  assert.equal(CHILD_MENU_LABEL, "My Portfolio");
  const nav = navFor("child");
  assert.deepEqual(nav.links, [{ href: "/kid", label: "My Portfolio" }]);
  assert.deepEqual(nav.menus, []);
  assert.equal(nav.giveCta, null);
  assert.equal(nav.signedIn, true);
  const labels = allLinks("child").map((l) => l.label.toLowerCase()).join("|");
  for (const forbidden of ["family", "redeem", "collections", "profile", "gift a share", "about"]) assert.ok(!labels.includes(forbidden));
});

test("signed-out top bar has exactly four entries: Gift a share, Redeem a gift, About, Login", () => {
  const nav = navFor(null);
  const bar = [nav.giveCta?.label, ...nav.links.map((l) => l.label), ...nav.menus.map((m) => m.label)];
  assert.deepEqual(bar, ["Gift a share", "Redeem a gift", "About", "Login"]);
  assert.equal(nav.signedIn, false);
});

test("no Collections entry and no cart anywhere in the menu", () => {
  for (const role of [null, "parent", "buyer", "recipient", "user", "child"]) {
    const text = JSON.stringify(navFor(role)).toLowerCase();
    assert.ok(!text.includes("collections"), String(role));
    assert.ok(!text.includes("cart"), String(role));
  }
});

test("About drop-down: our story, website tour, how it works, FAQ, terms & conditions", () => {
  const about = navFor(null).menus.find((m) => m.label === "About");
  assert.deepEqual(about?.items, [
    { href: "/about", label: "Our story" },
    { href: "/tour", label: "GrowGift Tour" },
    { href: "/how-it-works", label: "How it works" },
    { href: "/faq", label: "FAQ" },
    { href: "/terms", label: "Terms & conditions" },
  ]);
});

test("Login drop-down combines Log in, Sign up and Child login (→ /kid-login)", () => {
  const login = navFor(null).menus.find((m) => m.label === "Login");
  assert.deepEqual(login?.items, [
    { href: "/login", label: "Log in" },
    { href: "/signup", label: "Sign up" },
    { href: "/kid-login", label: "Child login" },
  ]);
});

test("signed-in adults get My account (Buy / Sell, My family, My profile) and no Login or Child login", () => {
  for (const role of ["parent", "buyer", "recipient", "user"]) {
    const nav = navFor(role);
    const hrefs = allLinks(role).map((l) => l.href);
    assert.ok(hrefs.includes("/profile") && hrefs.includes("/trade"), role);
    assert.ok(hrefs.includes("/family"), "family is in the main menu");
    assert.ok(!hrefs.includes("/login") && !hrefs.includes("/kid-login"), role);
    assert.ok(nav.menus.some((m) => m.label === "My account"), role);
    assert.equal(nav.signedIn, true);
    assert.equal(nav.giveCta?.href, "/gift/new");
  }
});

test("a child session may only open /kid and /kid-login", () => {
  for (const ok of ["/kid", "/kid/", "/kid-login"]) assert.equal(isRouteAllowedForRole("child", ok), true, ok);
  for (const no of ["/family", "/redeem", "/gift/new", "/cart", "/checkout", "/profile", "/collections", "/kyc", "/onboarding", "/kidnap", "/", "/about", "/faq"])
    assert.equal(isRouteAllowedForRole("child", no), false, no);
  for (const role of ["parent", "buyer", null]) assert.equal(isRouteAllowedForRole(role, "/family"), true);
});
