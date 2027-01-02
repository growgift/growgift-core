// Which menu a given session sees, and which routes a child may open.
// Pure data/logic (no React) so it is unit-tested directly and shared by the
// desktop and mobile menus — one place for labels, no duplicated strings.
//
// The top bar has four entries (website review, comment 1):
//   Gift a share · Redeem a gift · My Family (signed in) · About ▾ · Login ▾ (My account ▾ when signed in)

export type NavLink = { href: string; label: string };
export type NavMenu = { label: string; items: NavLink[] };

export const CHILD_MENU_LABEL = "My Portfolio";
export const CHILD_LOGIN_LABEL = "Child login";
export const ACCOUNT_MENU_LABEL = "My account"; // shown as the person's initials once signed in
export const GIVE_LABEL = "Gift a share";
export const REDEEM_LABEL = "Redeem a gift";
export const FAMILY_LABEL = "My Family";

// A child's login may only ever see their own portfolio area. Anything else
// is redirected to /kid client-side; the backend independently rejects the
// child role on every parent/buyer endpoint (this is only the UX layer).
export const CHILD_ALLOWED_PREFIXES = ["/kid", "/kid-login"];

export function isRouteAllowedForRole(role: string | null, pathname: string): boolean {
  if (role !== "child") return true;
  return CHILD_ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export const ABOUT_MENU: NavMenu = {
  label: "About",
  items: [
    { href: "/about", label: "Our story" },
    { href: "/tour", label: "GrowGift Tour" },
    { href: "/how-it-works", label: "How it works" },
    { href: "/faq", label: "FAQ" },
    { href: "/terms", label: "Terms & conditions" },
  ],
};

export type NavModel = {
  /** The highlighted call-to-action button, if any. */
  giveCta: NavLink | null;
  /** Plain links shown in the bar. */
  links: NavLink[];
  /** Drop-down menus shown in the bar, in order. */
  menus: NavMenu[];
  /** Child sessions show a single link and Sign out only. */
  signedIn: boolean;
};

export function navFor(role: string | null): NavModel {
  if (role === "child") {
    return {
      giveCta: null,
      links: [{ href: "/kid", label: CHILD_MENU_LABEL }],
      menus: [],
      signedIn: true,
    };
  }
  const giveCta: NavLink = { href: "/gift/new", label: GIVE_LABEL };
  const links: NavLink[] = [{ href: "/redeem", label: REDEEM_LABEL }];
  if (role) {
    return {
      giveCta,
      links: [...links, { href: "/family", label: FAMILY_LABEL }],
      menus: [
        ABOUT_MENU,
        {
          label: ACCOUNT_MENU_LABEL,
          items: [
            { href: "/trade", label: "Invest / Sell" },
            { href: "/profile", label: "My profile" },
          ],
        },
      ],
      signedIn: true,
    };
  }
  return {
    giveCta,
    links,
    menus: [
      ABOUT_MENU,
      {
        label: "Login",
        items: [
          { href: "/login", label: "Log in" },
          { href: "/signup", label: "Sign up" },
          { href: "/kid-login", label: CHILD_LOGIN_LABEL },
        ],
      },
    ],
    signedIn: false,
  };
}
