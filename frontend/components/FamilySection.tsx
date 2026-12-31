"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { parseSession } from "@/lib/auth";
import { useFamily } from "@/lib/useFamily";
import { ageOf, aud, familyValue, ownedTotal, shortDate } from "@/lib/family";
import { jarTotal, savingsTotal } from "@/lib/jars";
import { ErrorNote } from "@/components/ErrorNote";
import { AddChildModal } from "@/components/FamilyModals";
import { AddPartnerModal, RemoveModal } from "@/components/FamilyDialogs";
import { Achievements, PhotoGallery, panel, useFinishedChores } from "@/components/FamilyActivity";
import { AutoInvest } from "@/components/AutoInvest";
import { FamilyTreeLayout } from "@/components/FamilyTreeLayout";
import { PersonPhoto } from "@/components/PersonPhoto";
import { GGIcon } from "@/components/GGIcon";

const card = "flex min-h-[7.75rem] flex-col justify-between gap-2 rounded-xl border border-sand-deep bg-white p-3 shadow-card";
const primary = "rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-deep";
const secondary = "rounded-full border border-sand-deep px-3 py-1.5 text-xs font-bold hover:bg-sand-soft";
const TREE_FOLDED = "gg_family_tree_folded";

/** The family at a glance: the family tree with what each person holds, their tasks and what they have achieved. */
export function FamilySection() {
  const family = useFamily();
  const { session, isParent, children, partners, people, mine, error, busy, load } = family;
  const [adding, setAdding] = useState<"child" | "partner" | null>(null);
  const [removing, setRemoving] = useState<{ kind: "partner"; id: string; name: string } | null>(null);
  const [myName, setMyName] = useState<string | null>(null);
  const [portfolio, setPortfolio] = useState<Awaited<ReturnType<typeof api.portfolio>> | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  const finished = useFinishedChores(children ?? []);
  const [folded, setFolded] = useState(false);
  // Remembered on this device, so the page opens the way it was left.
  useEffect(() => setFolded(localStorage.getItem(TREE_FOLDED) === "1"), []);
  function fold() {
    localStorage.setItem(TREE_FOLDED, folded ? "0" : "1");
    setFolded(!folded);
  }

  useEffect(() => {
    if (!isParent) return;
    api.me().then((m) => setMyName([m.firstName, m.familyName].filter(Boolean).join(" ") || m.email)).catch(() => {});
    api.portfolio().then(setPortfolio).catch(() => {});
    api.audRate().then((r) => setRate(r.audToUsd)).catch(() => {});
  }, [isParent]);

  if (!session) return null; // redirecting to login

  // The family tree starts only after the owner's own brokerage registration (the server enforces the same).
  const registered = parseSession()?.kycApproved ?? session.kycApproved;
  const register = (
    <Link href="/kyc?then=/family" className="inline-block rounded-full bg-brand text-white px-8 py-3 font-semibold hover:bg-brand-deep transition">
      Complete my registration
    </Link>
  );

  if (!isParent && !registered) {
    return (
      <section className="ticket mx-auto my-16 max-w-lg p-8 text-center space-y-5">
        <h2 className="font-display text-3xl font-semibold">Register yourself first</h2>
        <p className="text-ink/70">
          Your family tree starts with you. Once your registration with our brokerage partner is approved, you can add
          your children and partner.
        </p>
        {register}
      </section>
    );
  }

  if (!isParent) {
    return (
      <section className="ticket mx-auto my-16 max-w-lg p-8 text-center space-y-5">
        <h2 className="font-display text-3xl font-semibold">Set up your family</h2>
        <p className="text-ink/70">
          You&apos;re signed in — no need to create another account. This just adds family features to the one
          you already have: add children (each gets their own read-only login and savings jars), link a partner,
          and redeem gifts directly into whoever they&apos;re for.
        </p>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button
          onClick={family.becomeParent}
          disabled={busy !== null}
          className="rounded-full bg-brand text-white px-8 py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition"
        >
          {busy ? "Setting up…" : "Get started"}
        </button>
      </section>
    );
  }

  const kids = children ?? [];
  const holdings = portfolio?.hasAccount && portfolio.holdings.every((h) => h.marketValue !== null) ? portfolio.holdings : null;
  const marketUsd = holdings?.reduce((sum, h) => sum + (h.marketValue ?? 0), 0) ?? null;
  const costUsd = holdings?.reduce((sum, h) => sum + h.costBasis, 0) ?? 0;
  const growth = marketUsd !== null && costUsd > 0 ? ((marketUsd - costUsd) / costUsd) * 100 : null;
  const ownJars = mine ? jarTotal(mine.jars) : 0;
  const value = familyValue(
    kids.map((c) => ({ jars: savingsTotal(c.jars, c.goalJars), owned: ownedTotal(c.owned) })),
    ownJars,
    marketUsd !== null && rate ? marketUsd / rate : null,
  );
  const active = [value.parent ?? 0, ...value.children].filter((v) => v > 0).length;

  const owner = people.find((p) => p.role === "owner");
  const personOf = (id: string) => people.find((p) => p.id === id);
  const open = kids.flatMap((c) => c.pendingTasks.map((t) => ({ child: c, task: t })));
  // Waiting for the parent first, then to do, then coming up.
  const rank = (t: (typeof open)[number]["task"]) => (t.upcoming ? 2 : t.state === "Submitted" ? 0 : 1);
  open.sort((a, b) => rank(a.task) - rank(b.task) || a.task.dueDate.localeCompare(b.task.dueDate));

  const ownerName = owner?.isYou ? (myName ?? "You") : "Account holder";
  const adults = [
    <div key="owner" className={card}>
      <div className="flex items-center gap-3">
        <PersonPhoto person={owner} name={ownerName} onChanged={load} small />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{ownerName}</p>
          <p className="text-xs text-ink/60">{owner?.isYou ? "You • Account owner" : "Account holder"}</p>
        </div>
        {owner?.isYou && <p className="font-bold">{value.parent === null ? "—" : aud(value.parent)}</p>}
      </div>
      {owner?.isYou && (
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-xs text-ink/60">
            {holdings ? `${holdings.length} ${holdings.length === 1 ? "holding" : "holdings"}` : "Portfolio not available"}
          </p>
          <Link href="/profile?tab=portfolio" className={secondary}>
            View account →
          </Link>
        </div>
      )}
    </div>,
    ...partners.map((p) => {
      const person = personOf(p.id);
      return (
        <div key={p.id} className={card}>
          <div className="flex items-center gap-3">
            <PersonPhoto person={person} name={p.email} onChanged={load} small />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold" title={p.email}>{p.email}</p>
              <p className="text-xs text-ink/60">{person?.isYou ? "Partner (you)" : "Partner"}</p>
              <button type="button" onClick={() => setRemoving({ kind: "partner", id: p.id, name: p.email })} className="text-xs font-semibold text-red-700 hover:underline">
                Remove partner
              </button>
            </div>
          </div>
        </div>
      );
    }),
  ];

  const toApprove = (c: (typeof kids)[number]) => c.pendingTasks.filter((t) => !t.upcoming && t.state === "Submitted").length;

  const branches = kids.map((c, i) => (
    <div key={c.id} className={card}>
      <div className="flex items-center gap-3">
        <PersonPhoto person={personOf(c.id)} name={c.name} onChanged={load} small />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{c.name}</p>
          <p className="text-xs text-ink/60">{ageOf(c.dateOfBirth)} yrs{c.loginCode ? ` • code ${c.loginCode}` : ""}</p>
          {toApprove(c) > 0 && <p className="text-xs font-bold text-bronze">{toApprove(c)} to approve</p>}
        </div>
        <p className="font-bold">{aud(value.children[i])}</p>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Link href={`/family/${c.id}?tab=tasks`} aria-label={`Assign a task to ${c.name}`} className={`${secondary} whitespace-nowrap`}>
          Assign a task
        </Link>
        <Link href={`/family/${c.id}`} className={`${primary} min-w-0 truncate`}>
          Open {c.name}&apos;s Profile →
        </Link>
      </div>
    </div>
  ));

  // The folded tree: one line with everybody on it.
  const chip = "flex items-center gap-2 rounded-full border border-sand-deep bg-white px-4 py-2 text-sm hover:bg-sand-soft";
  const summary = (
    <ul className="flex flex-wrap gap-2">
      {owner?.isYou && (
        <li>
          <Link href="/profile?tab=portfolio" className={chip}>
            <b>{ownerName}</b> {value.parent === null ? "—" : aud(value.parent)}
          </Link>
        </li>
      )}
      {partners.map((p) => (
        <li key={p.id} className={chip}>
          <b>{p.email}</b> Partner
        </li>
      ))}
      {kids.map((c, i) => (
        <li key={c.id}>
          <Link href={`/family/${c.id}`} className={chip}>
            <b>{c.name}</b> {aud(value.children[i])}
            {toApprove(c) > 0 && <span className="rounded-full bg-sand px-2 text-xs font-bold">{toApprove(c)} to approve</span>}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="mx-auto max-w-6xl px-5 py-8 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-5xl font-semibold">Our Family</h1>
          <p className="text-ink/70">Track investments, celebrate chores, and grow lifelong financial habits together.</p>
        </div>
        {registered && (
          <div className="flex gap-3">
            <button onClick={() => setAdding("child")} className="rounded-full border-[1.5px] border-sand-deep px-5 py-2.5 text-sm font-bold hover:bg-sand-soft">
              + Add a child
            </button>
            <button onClick={() => setAdding("partner")} className="rounded-full border-[1.5px] border-sand-deep px-5 py-2.5 text-sm font-bold hover:bg-sand-soft">
              + Add a partner
            </button>
          </div>
        )}
      </div>

      {!registered && (
        <div className="ticket p-5 space-y-3">
          <p className="text-sm text-ink/70">Adding people opens once your own registration with our brokerage partner is approved.</p>
          {register}
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="rounded-2xl border border-[#d8c49a] bg-gradient-to-r from-sand-soft to-sand px-5 py-3">
        <p className="text-xs font-bold uppercase tracking-wider text-[#a5813f]">Total family value</p>
        <p className="flex flex-wrap items-center gap-4">
          <span className="text-3xl font-bold">{children ? aud(value.total) : "…"}</span>
          <span className="rounded-full bg-[#dfece3] px-3 py-1 text-sm">
            {growth === null ? "" : `${growth >= 0 ? "+" : ""}${growth.toFixed(1)}% on your shares • `}
            {active} active {active === 1 ? "portfolio" : "portfolios"}
          </span>
        </p>
        <p className="mt-1 text-xs text-ink/60">
          Jar savings plus shares. Your shares are at today&apos;s value and exchange rate; children&apos;s shares are counted at the amount put in.
          {value.parent === null ? " Your own shares aren't included just now." : ""}
          {kids.some((c) => !c.ownedComplete) ? " Some purchases couldn't be loaded, so this may be short." : ""}
        </p>
      </div>

      {children === null && !error && <p className="text-ink/50">Loading your family…</p>}
      {children && (
        <section aria-label="Family tree" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Family tree</h2>
            <button type="button" aria-expanded={!folded} onClick={fold} className="text-sm font-bold text-bronze hover:underline">
              {folded ? "Show tree ▾" : "Minimise ▴"}
            </button>
          </div>
          {folded ? summary : <FamilyTreeLayout adults={adults} branches={branches} />}
        </section>
      )}

      {registered && children?.length === 0 && (
        <div className="rounded-2xl border-[1.5px] border-dashed border-ink/30 p-10 text-center space-y-3">
          <GGIcon name="sprout" badge className="h-20 w-20" />
          <p className="font-display text-2xl">Plant the first branch</p>
          <p className="text-ink/60 text-sm">Add your first child to open their three savings jars. Then you can give them tasks to earn into them.</p>
        </div>
      )}

      {kids.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-[3fr_2fr] lg:items-start">
          <div className="space-y-5">
            <section className={panel}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Assigned tasks (to do)</h2>
                <span className="rounded-full bg-sand px-3 py-1 text-xs font-bold">Assigned ({open.length})</span>
              </div>
              <div className="rounded-xl bg-sand-soft px-4 py-3 text-sm">
                <p>
                  <GGIcon name="chores" /> <b>How to give a task:</b> open a child&apos;s profile, choose <b>Tasks &amp; chores</b>, then
                  <b> Assign a new task</b>. The reward goes into their jars when you approve it.
                </p>
                <p className="mt-2 flex flex-wrap gap-2">
                  {kids.map((c) => (
                    <Link key={c.id} href={`/family/${c.id}?tab=tasks`} className="rounded-full bg-brand px-4 py-1.5 text-sm font-bold text-white hover:bg-brand-deep">
                      Assign to {c.name} →
                    </Link>
                  ))}
                </p>
              </div>
              <ul className="space-y-2">
                {open.slice(0, 5).map(({ child, task }) => (
                  <li key={task.id}>
                    <Link href={`/family/${child.id}?tab=tasks`} className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-sand-soft">
                      <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded border-2 border-taupe" />
                      <span className="min-w-0 text-sm">
                        <b className="text-base">
                          {child.name}: {task.title}
                        </b>{" "}
                        • {task.upcoming ? "Opens" : "Due"} {shortDate(task.dueDate)} • Reward {aud(task.reward)}
                        {!task.upcoming && task.state === "Submitted" && <b className="text-bronze"> • Waiting for your approval</b>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {open.length === 0 && <p className="text-sm text-ink/70">No tasks assigned yet.</p>}
              {open.length > 5 && <p className="text-sm text-ink/60">Open a child&apos;s profile to see all {open.length} tasks.</p>}
            </section>
            <Achievements done={finished.done} failed={finished.failed} onChanged={load} />
          </div>
          <PhotoGallery done={finished.done} />
        </div>
      )}

      {mine && (
        <section className="space-y-3">
          <h2 className="font-display text-3xl font-semibold">Automatic investing</h2>
          <p className="text-ink/70">
            For you: add a weekly amount to your own three jars, then invest once they hold A$50.
          </p>
          <AutoInvest owner={{ ...mine, name: "you", self: true }} onChanged={load} />
          {kids.length > 0 && (
            <p className="flex flex-wrap items-center gap-3 text-sm">
              <b>For your children:</b>
              {kids.map((c) => (
                <Link key={c.id} href={`/family/${c.id}?tab=auto`} className="rounded-full border-[1.5px] border-ink px-4 py-1.5 font-bold hover:bg-sand-soft">
                  {c.name}&apos;s automatic investing →
                </Link>
              ))}
            </p>
          )}
        </section>
      )}

      <p className="text-xs text-ink/50">
        Approved rewards split equally into Shares, Indices and ETFs jars. Jar money is a record of what has been earned until invested in real shares.
      </p>

      {adding === "child" && <AddChildModal onClose={() => setAdding(null)} onDone={load} />}
      {adding === "partner" && <AddPartnerModal onClose={() => setAdding(null)} onDone={load} />}
      {removing && <RemoveModal target={removing} onClose={() => setRemoving(null)} onDone={load} />}
    </section>
  );
}
