"use client";

import { GGIcon } from "@/components/GGIcon";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { parseSession, type Session } from "@/lib/auth";
import { ACCOUNT_MENU_LABEL, isRouteAllowedForRole, navFor, type NavMenu } from "@/lib/navigation";
import { initialsFor } from "@/lib/initials";

// Top bar: Gift a share · Redeem a gift · About ▾ · Login ▾ (My account ▾ when signed in).
export function SiteNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false); // mobile menu
  const [openMenu, setOpenMenu] = useState<string | null>(null); // desktop drop-down
  const [initials, setInitials] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => setSession(parseSession()), []);

  // Re-read on mount, on every route change, whenever a login/logout fires
  // "gg-auth-changed", and when another tab changes the token. (The header
  // lives in the root layout and is not re-mounted on client navigation.)
  useEffect(() => {
    refresh();
    setMounted(true);
    setOpen(false);
    setOpenMenu(null);
  }, [pathname, refresh]);

  useEffect(() => {
    window.addEventListener("gg-auth-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("gg-auth-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  // Close drop-downs on outside click or Escape.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setOpenMenu(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const role = session ? session.role || "user" : null;
  const isChild = role === "child";

  // Typing a URL doesn't get a child around the menu.
  useEffect(() => {
    if (!isRouteAllowedForRole(role, pathname)) router.replace("/kid");
  }, [role, pathname, router]);

  // Initials for the account button: the delivery-address name if there is one, otherwise the email.
  useEffect(() => {
    if (!session || session.role === "child") {
      setInitials(null);
      return;
    }
    let cancelled = false;
    api
      .me()
      .then((me) => !cancelled && setInitials(initialsFor(me.shippingAddress?.fullName, me.email)))
      .catch(() => !cancelled && setInitials("ME"));
    return () => {
      cancelled = true;
    };
  }, [session]);

  function signOut() {
    api.logout();
    setSession(null);
    setOpen(false);
    setOpenMenu(null);
    router.push(isChild ? "/kid-login" : "/");
  }

  if (!mounted) return <span className="w-24" aria-hidden="true" />; // avoid hydration mismatch

  const nav = navFor(role);
  const linkCls = "hover:text-bronze transition-colors";

  // Called as a plain function (not a component) so it is not remounted on every render.
  const renderDropDown = (menu: NavMenu) => {
    const isOpen = openMenu === menu.label;
    const isAccount = menu.label === ACCOUNT_MENU_LABEL;
    return (
      <div className="relative">
        <button
          onClick={() => setOpenMenu(isOpen ? null : menu.label)}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          aria-label={isAccount ? "My account" : undefined}
          className={isAccount ? "" : `${linkCls} inline-flex items-center gap-1`}
        >
          {isAccount ? (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white text-xs font-bold tracking-wide hover:bg-brand-deep transition-colors">
              {initials ?? "…"}
            </span>
          ) : (
            <>
              {menu.label}
              <span aria-hidden="true" className={`text-[10px] transition-transform ${isOpen ? "rotate-180" : ""}`}>
                ▼
              </span>
            </>
          )}
        </button>
        {isOpen && (
          <div
            role="menu"
            className="absolute right-0 mt-3 min-w-[220px] rounded-2xl border-[1.5px] border-ink/15 bg-white py-2 shadow-card"
          >
            {menu.items.map((i) => (
              <Link key={i.href} href={i.href} role="menuitem" className="block px-4 py-2 hover:bg-sand-soft">
                {i.label}
              </Link>
            ))}
            {isAccount && (
              <button
                onClick={signOut}
                role="menuitem"
                className="block w-full border-t border-ink/10 px-4 py-2 text-left font-semibold hover:bg-sand-soft"
              >
                Sign out
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const giveCta = nav.giveCta ? (
    <Link
      href={nav.giveCta.href}
      className="rounded-full bg-brand text-white px-5 py-2 hover:bg-brand-deep transition-colors text-center"
    >
      {nav.giveCta.label}
    </Link>
  ) : null;

  return (
    <div ref={barRef}>
      {/* Desktop */}
      <nav className="hidden md:flex items-center gap-7 text-sm font-semibold" aria-label="Main">
        {giveCta}
        {nav.links.map((l) => (
          <Link key={l.href} href={l.href} className={linkCls}>
            {l.label}
          </Link>
        ))}
        {nav.menus.map((m) => (
          <div key={m.label}>{renderDropDown(m)}</div>
        ))}
        {isChild && (
          <button onClick={signOut} className={`${linkCls} font-semibold`}>
            Sign out
          </button>
        )}
      </nav>

      {/* Mobile: hamburger, everything listed in one panel */}
      <div className="md:hidden">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="rounded-lg border-[1.5px] border-ink/30 px-3 py-1.5 text-sm font-semibold"
        >
          <GGIcon name={open ? "close" : "menu"} className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <nav
          id="mobile-menu"
          aria-label="Main (mobile)"
          className="md:hidden absolute left-0 right-0 top-16 border-b-[1.5px] border-ink/15 bg-white px-5 py-4 flex flex-col gap-3 text-sm font-semibold shadow-card"
        >
          {giveCta}
          {nav.links.map((l) => (
            <Link key={l.href} href={l.href} className="py-1">
              {l.label}
            </Link>
          ))}
          {nav.menus.map((m) => (
            <div key={m.label} className="border-t border-ink/10 pt-3">
              <p className="text-xs uppercase tracking-[0.15em] text-ink/50 mb-1">{m.label}</p>
              {m.items.map((i) => (
                <Link key={i.href} href={i.href} className="block py-1.5">
                  {i.label}
                </Link>
              ))}
              {m.label === ACCOUNT_MENU_LABEL && (
                <button onClick={signOut} className="block w-full py-1.5 text-left font-semibold">
                  Sign out
                </button>
              )}
            </div>
          ))}
        </nav>
      )}
    </div>
  );
}
