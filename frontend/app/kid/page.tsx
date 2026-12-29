"use client";

// A child's view. Big and friendly, with nothing that moves money. The only things a child can change are their
// own chores (done / not done, and a photo); the server refuses the child role everywhere else.

import { GGIcon } from "@/components/GGIcon";
import { Avatar } from "@/components/Avatar";
import { KidChores } from "@/components/KidChores";
import { JARS, jarTotal } from "@/lib/jars";
import { ChoreHistory } from "@/components/ChoreHistory";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { parseSession } from "@/lib/auth";

type ChildView = Awaited<ReturnType<typeof api.getChildView>>;

const jarColour = { shares: "bg-kid-sky", indices: "bg-kid-mint", etfs: "bg-kid-sun" } as const;

export default function KidView() {
  const router = useRouter();
  const [view, setView] = useState<ChildView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api.getChildView().then(setView), []);

  // Not useRequireAuth — its redirect targets (/login, /signup) are built
  // for adult flows and don't fit here. A child who isn't signed in, or
  // isn't actually a child account, goes to the kids' login page instead.
  useEffect(() => {
    const session = parseSession();
    if (!session || session.role !== "child") {
      router.replace("/kid-login");
      return;
    }
    load().catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load your jars right now."));
  }, [router, load]);

  if (error) {
    return (
      <div className="kid-bg min-h-[calc(100vh-4rem)]">
        <div className="mx-auto max-w-md px-5 py-20 text-center space-y-3">
          <GGIcon name="piggy" badge className="h-20 w-20" />
          <p className="rounded-2xl bg-kid-coral px-4 py-3 font-semibold">{error}</p>
        </div>
      </div>
    );
  }

  if (!view) {
    return (
      <div className="kid-bg min-h-[calc(100vh-4rem)]">
        <div className="mx-auto max-w-md px-5 py-20 text-center space-y-3">
          <GGIcon name="piggy" badge className="kid-bob h-20 w-20" />
          <p className="text-lg font-semibold text-ink/70">Loading your money garden…</p>
        </div>
      </div>
    );
  }

  const total = jarTotal(view.jars);

  return (
    <div className="kid-bg min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-3xl px-5 py-12 space-y-12">
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <Avatar
              personId={view.id}
              name={view.name}
              version={view.photoVersion}
              className="h-32 w-32"
              fallback={<GGIcon name="piggy" badge className="kid-bob h-24 w-24" />}
            />
          </div>
          <h1 className="font-display text-5xl font-bold">Hi {view.name}!</h1>
          <p className="text-lg text-ink/75">Here is your money garden. Look how much you have!</p>
          <div className="inline-block rounded-[2rem] border-4 border-kid-blue bg-white px-10 py-4 shadow-card">
            <p className="font-mono text-6xl font-bold text-kid-blue">${total.toFixed(2)}</p>
          </div>
          <p className="text-ink/70">and it&apos;s all growing while you sleep <GGIcon name="moon" /></p>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          {JARS.map((j) => (
            <div key={j.key} className={`rounded-[2rem] ${jarColour[j.key]} p-6 text-center border-4 border-white shadow-card`}>
              <GGIcon name={j.icon} badge className="h-20 w-20" />
              <p className="font-display text-3xl font-bold mt-3">{j.kidLabel}</p>
              <p className="font-mono text-3xl font-bold mt-1">${view.jars[j.key].toFixed(2)}</p>
              <p className="text-sm font-semibold text-ink/70 mt-2">{view.jarChoices.find((c) => c.jar === j.kind)?.name ?? "A grown-up will choose"}</p>
            </div>
          ))}
        </div>

        {view.investments.some((i) => i.state === "ordered") && (
          <section className="space-y-3">
            <h2 className="font-display text-4xl font-bold">Bought with your jars</h2>
            {view.investments
              .filter((i) => i.state === "ordered")
              .map((i) => (
                <p key={i.id} className="flex justify-between gap-3 rounded-3xl bg-white border-4 border-kid-mint px-5 py-4 text-lg font-bold">
                  <span>{i.symbol}</span>
                  <span className="font-mono">${i.amountAud.toFixed(2)}</span>
                </p>
              ))}
          </section>
        )}

        <KidChores chores={view.pendingTasks} onChanged={load} />

        <section className="rounded-3xl bg-white border-4 border-kid-sky px-5 py-4 empty:hidden">
          <ChoreHistory />
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-4xl font-bold"><GGIcon name="building" /> Companies you own a piece of</h2>
          {view.giftedShares.length === 0 ? (
            <p className="rounded-3xl bg-white border-4 border-kid-sky px-5 py-4 font-semibold text-ink/75">
              Nothing yet. Ask a grown-up to redeem a gift for you! <GGIcon name="gift" />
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
          On your 18th birthday, all of this becomes officially, legally yours. <GGIcon name="cap" />
        </p>
      </div>
    </div>
  );
}
