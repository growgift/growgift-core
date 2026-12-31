"use client";

// A child's view. Big and friendly, with nothing that moves money. The only things a child can change are their
// own chores (done / not done, and a photo); the server refuses the child role everywhere else.

import { GGIcon } from "@/components/GGIcon";
import { Avatar } from "@/components/Avatar";
import { KidChores } from "@/components/KidChores";
import { JARS, jarTotal } from "@/lib/jars";
import { ChoreHistory } from "@/components/ChoreHistory";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BlobImage } from "@/components/BlobImage";
import { AutoInvest } from "@/components/AutoInvest";
import { LearningPanel } from "@/components/LearningPanel";
import { OwnershipList } from "@/components/OwnershipList";
import { aud, goalProgress, ownedTotal, shortDate } from "@/lib/family";
import { api, ApiError } from "@/lib/api";
import { parseSession } from "@/lib/auth";

type ChildView = Awaited<ReturnType<typeof api.getChildView>>;

const jarColour = { shares: "bg-kid-sky", indices: "bg-kid-mint", etfs: "bg-kid-sun" } as const;

const TABS = [
  ["shares", "My shares"],
  ["gifts", "My gifts"],
  ["jars", "My jars"],
  ["auto", "Auto-invest"],
  ["chores", "My chores"],
  ["learn", "Learn"],
] as const;

export default function KidPage() {
  return (
    <Suspense>
      <KidView />
    </Suspense>
  );
}

function KidView() {
  const requested = useSearchParams().get("tab");
  const tab = TABS.find(([id]) => id === requested)?.[0] ?? "shares";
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
  const gifts = view.owned.filter((i) => i.source === "gift");
  const toDo = view.pendingTasks.filter((t) => !t.upcoming && t.state !== "Submitted").length;

  return (
    <div className="kid-bg min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-5xl px-5 py-10 space-y-10">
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
          <p className="text-lg text-ink/75">
            You have {aud(total)} in your jars and {aud(ownedTotal(view.owned))} put into shares.
          </p>
        </div>

        <nav aria-label="My pages" className="flex flex-wrap justify-center gap-2">
          {TABS.map(([id, label]) => (
            <Link
              key={id}
              href={`/kid?tab=${id}`}
              scroll={false}
              aria-current={id === tab ? "page" : undefined}
              className={`rounded-full border-4 px-5 py-2 text-lg font-bold ${id === tab ? "border-kid-blue bg-white" : "border-white bg-white/60 hover:bg-white"}`}
            >
              {label}
              {id === "chores" && toDo > 0 ? ` (${toDo})` : ""}
            </Link>
          ))}
        </nav>

        {tab === "shares" && (
          <>
            <OwnershipList items={view.owned} complete={view.ownedComplete} />
            <p className="rounded-3xl bg-kid-sun px-5 py-4 text-center font-bold">
              A grown-up looks after these for you. On your 18th birthday, they become officially, legally yours. <GGIcon name="cap" />
            </p>
          </>
        )}

        {tab === "gifts" && (
          <section className="space-y-3">
            <h2 className="font-display text-4xl font-bold"><GGIcon name="gift" /> Gifts you&apos;ve received</h2>
            {gifts.length === 0 ? (
              <p className="rounded-3xl bg-white border-4 border-kid-sky px-5 py-4 font-semibold text-ink/75">
                Nothing yet. When someone sends you a gift, a grown-up can redeem it for you.
              </p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {gifts.map((g, i) => (
                  <li key={i} className="rounded-3xl bg-white border-4 border-kid-mint p-5 space-y-2">
                    <p className="text-lg font-bold">{g.from ? `From ${g.from}` : "A gift for you"}</p>
                    {g.message && <p className="italic">&ldquo;{g.message}&rdquo;</p>}
                    <p className="flex justify-between gap-3 text-sm font-semibold text-ink/70">
                      <span>A piece of {g.symbol} · {shortDate(g.atUtc)}</span>
                      <span className="font-mono">{aud(g.amountAud)}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === "jars" && (
          <div className="grid gap-5 sm:grid-cols-3">
            {JARS.map((j) => {
              const goal = view.goals.find((g) => g.jar === j.kind);
              const progress = goalProgress(view.jars[j.key], goal?.targetAud ?? null);
              return (
                <div key={j.key} className={`rounded-[2rem] ${jarColour[j.key]} p-6 text-center border-4 border-white shadow-card space-y-2`}>
                  <GGIcon name={j.icon} badge className="h-20 w-20" />
                  <p className="font-display text-3xl font-bold">{j.kidLabel}</p>
                  <p className="font-mono text-3xl font-bold">${view.jars[j.key].toFixed(2)}</p>
                  <p className="text-sm font-semibold text-ink/70">{view.jarChoices.find((c) => c.jar === j.kind)?.name ?? "A grown-up will choose"}</p>
                  {/* Only a jar with something to show for a goal gets the extra lines. */}
                  {goal?.name && <p className="text-lg font-bold">Saving for: {goal.name}</p>}
                  {!!goal?.photoVersion && (
                    <BlobImage
                      load={() => api.goalPhoto(view.id, j.kind)}
                      cacheKey={`${j.kind}-${goal.photoVersion}`}
                      alt={goal.name ?? "My goal"}
                      className="h-32 w-full rounded-2xl object-cover"
                    />
                  )}
                  {progress && (
                    <>
                      <div role="progressbar" aria-label="Goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} className="h-3 overflow-hidden rounded-full bg-white">
                        <div className="h-full rounded-full bg-kid-blue" style={{ width: `${progress.percent}%` }} />
                      </div>
                      <p className="text-sm font-bold">{progress.percent}% there!</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === "auto" && (
          <section className="space-y-3">
            <h2 className="font-display text-4xl font-bold">Automatic investing</h2>
            <p className="font-semibold text-ink/70">Money a grown-up adds to your jars every week. Ask them to change it.</p>
            <AutoInvest owner={{ id: view.id, name: view.name, jars: view.jars, jarChoices: view.jarChoices, goals: view.goals, investments: view.investments }} />
          </section>
        )}

        {tab === "chores" && (
          <>
            <KidChores chores={view.pendingTasks} onChanged={load} />
            <section className="rounded-3xl bg-white border-4 border-kid-sky px-5 py-4 empty:hidden">
              <ChoreHistory />
            </section>
          </>
        )}

        {tab === "learn" && (
          <LearningPanel
            done={view.lessonsDone}
            onComplete={async (id) => {
              await api.markLessonDone(id);
              await load();
            }}
          />
        )}
      </div>
    </div>
  );
}
