"use client";

// Kids' read-only view. Big, friendly, zero buttons that move money — every
// mutating endpoint rejects the child role server-side regardless of what
// this UI shows, so nothing here needs its own protection against that.
// Keeps this page's original jar names/emoji/"money garden" framing, now
// wired to GET /me/child-view instead of the hardcoded "Maya" placeholder
// that was here before.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { parseSession } from "@/lib/auth";

type ChildView = Awaited<ReturnType<typeof api.getChildView>>;

const jarMeta = [
  { key: "shortTerm", emoji: "🫙", label: "Soon Jar", sub: "you can use this in 1 year", bg: "bg-kid-sky" },
  { key: "mediumTerm", emoji: "🌿", label: "Growing Jar", sub: "unlocks in 3 years", bg: "bg-kid-mint" },
  { key: "longTerm", emoji: "🌳", label: "Future You Jar", sub: "for 18-year-old you", bg: "bg-kid-sun" },
] as const;

export default function KidView() {
  const router = useRouter();
  const [view, setView] = useState<ChildView | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Not useRequireAuth — its redirect targets (/login, /signup) are built
  // for adult flows and don't fit here. A child who isn't signed in, or
  // isn't actually a child account, goes to the kids' login page instead.
  useEffect(() => {
    const session = parseSession();
    if (!session || session.role !== "child") {
      router.replace("/kid-login");
      return;
    }
    api
      .getChildView()
      .then(setView)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load your jars right now."));
  }, [router]);

  if (error) {
    return (
      <div className="kid-bg min-h-[calc(100vh-4rem)]">
        <div className="mx-auto max-w-md px-5 py-20 text-center space-y-3">
          <span className="text-6xl" aria-hidden="true">🙈</span>
          <p className="rounded-2xl bg-kid-coral px-4 py-3 font-semibold">{error}</p>
        </div>
      </div>
    );
  }

  if (!view) {
    return (
      <div className="kid-bg min-h-[calc(100vh-4rem)]">
        <div className="mx-auto max-w-md px-5 py-20 text-center space-y-3">
          <span className="kid-bob inline-block text-6xl" aria-hidden="true">🐷</span>
          <p className="text-lg font-semibold text-ink/70">Loading your money garden…</p>
        </div>
      </div>
    );
  }

  const total = view.jars.shortTerm + view.jars.mediumTerm + view.jars.longTerm;

  return (
    <div className="kid-bg min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-3xl px-5 py-12 space-y-12">
        <div className="text-center space-y-4">
          <span className="kid-bob inline-block text-7xl" aria-hidden="true">🐷</span>
          <h1 className="font-display text-5xl font-bold">Hi {view.name}!</h1>
          <p className="text-lg text-ink/75">Here is your money garden. Look how much you have!</p>
          <div className="inline-block rounded-[2rem] border-4 border-kid-blue bg-white px-10 py-4 shadow-card">
            <p className="font-mono text-6xl font-bold text-kid-blue">${total.toFixed(2)}</p>
          </div>
          <p className="text-ink/70">and it&apos;s all growing while you sleep 😴</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          {jarMeta.map((j) => (
            <div key={j.key} className={`rounded-[2rem] ${j.bg} p-6 text-center border-4 border-white shadow-card`}>
              <span className="text-6xl" aria-hidden="true">{j.emoji}</span>
              <p className="font-display text-3xl font-bold mt-3">{j.label}</p>
              <p className="font-mono text-3xl font-bold mt-1">${view.jars[j.key].toFixed(2)}</p>
              <p className="text-sm font-semibold text-ink/70 mt-2">{j.sub}</p>
            </div>
          ))}
        </div>

        {view.pendingTasks.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-4xl font-bold">🧹 Chores waiting for a grown-up to check</h2>
            <div className="space-y-3">
              {view.pendingTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-3xl bg-white border-4 border-kid-grape px-5 py-4"
                >
                  <div>
                    <p className="text-lg font-bold">{t.title}</p>
                    <p className="text-sm text-ink/65">{t.state}</p>
                  </div>
                  <span className="rounded-full bg-kid-sun px-4 py-1.5 font-mono text-lg font-bold">
                    ${t.reward.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <h2 className="font-display text-4xl font-bold">🏢 Companies you own a piece of</h2>
          {view.giftedShares.length === 0 ? (
            <p className="rounded-3xl bg-white border-4 border-kid-sky px-5 py-4 font-semibold text-ink/75">
              Nothing yet. Ask a grown-up to redeem a gift for you! 🎁
            </p>
          ) : (
            view.giftedShares.map((s, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-3xl bg-white border-4 border-kid-mint px-5 py-4"
              >
                <div>
                  <p className="text-lg font-bold">You own a piece of {s.symbol}!</p>
                  <p className="text-sm text-ink/65">
                    ${s.amount.toFixed(2)} {s.currency} · {new Date(s.redeemedAtUtc).toLocaleDateString()}
                  </p>
                </div>
                <span className="rounded-full bg-kid-mint px-4 py-1.5 font-mono text-lg font-bold">{s.symbol}</span>
              </div>
            ))
          )}
        </section>

        <p className="rounded-3xl bg-kid-sun px-5 py-4 text-center font-bold">
          On your 18th birthday, all of this becomes officially, legally yours. 🎓
        </p>
      </div>
    </div>
  );
}
