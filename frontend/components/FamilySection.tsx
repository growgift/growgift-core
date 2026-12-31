"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { parseSession } from "@/lib/auth";
import { useFamily, type ChildRow } from "@/lib/useFamily";
import { ageOf, aud, ownedTotal } from "@/lib/family";
import { jarTotal } from "@/lib/jars";
import { ErrorNote } from "@/components/ErrorNote";
import { Modal, AddChildModal } from "@/components/FamilyModals";
import { AddPartnerModal, AddTaskModal, CancelChoreModal, RemoveModal, type ChoreToCancel } from "@/components/FamilyDialogs";
import { ChoreRow } from "@/components/ChoreRows";
import { FamilyActivity } from "@/components/FamilyActivity";
import { PersonPhoto } from "@/components/PersonPhoto";
import { GGIcon } from "@/components/GGIcon";

const card = "rounded-2xl border-[1.5px] border-ink bg-white p-5 shadow-card";
const openButton = "inline-block rounded-full bg-brand px-5 py-2 text-sm font-bold text-white hover:bg-brand-deep";

/** The family at a glance: what each person holds, what needs attention, and what the children have done. */
export function FamilySection() {
  const family = useFamily();
  const { session, isParent, children, partners, people, error, busy, load } = family;
  const [adding, setAdding] = useState<"child" | "partner" | null>(null);
  const [choreFor, setChoreFor] = useState<ChildRow | "pick" | null>(null);
  const [cancelling, setCancelling] = useState<ChoreToCancel | null>(null);
  const [removing, setRemoving] = useState<{ kind: "partner"; id: string; name: string } | null>(null);
  const [myName, setMyName] = useState<string | null>(null);
  const [mine, setMine] = useState<number | null>(null);

  useEffect(() => {
    if (!isParent) return;
    api.me().then((m) => setMyName([m.firstName, m.familyName].filter(Boolean).join(" ") || m.email)).catch(() => {});
    api
      .portfolio()
      .then((p) => {
        const priced = p.holdings.every((h) => h.marketValue !== null);
        if (p.hasAccount && priced) setMine(p.holdings.reduce((s, h) => s + (h.marketValue ?? 0), 0));
      })
      .catch(() => {});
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
  const jarSavings = kids.reduce((s, c) => s + jarTotal(c.jars), 0);
  const investedForKids = kids.reduce((s, c) => s + ownedTotal(c.owned), 0);
  const owner = people.find((p) => p.role === "owner");
  const personOf = (id: string) => people.find((p) => p.id === id);
  const open = kids.flatMap((c) => c.pendingTasks.map((t) => ({ child: c, task: t })));
  // Waiting for the parent first, then to do, then coming up.
  const rank = (t: (typeof open)[number]["task"]) => (t.upcoming ? 2 : t.state === "Submitted" ? 0 : 1);
  open.sort((a, b) => rank(a.task) - rank(b.task) || a.task.dueDate.localeCompare(b.task.dueDate));

  function addChore() {
    if (kids.length === 1) setChoreFor(kids[0]);
    else setChoreFor("pick");
  }

  return (
    <section className="mx-auto max-w-5xl px-5 py-12 space-y-10">
      <div className="space-y-2">
        <h1 className="font-display text-5xl font-semibold">Our family</h1>
        <p className="text-ink/70">Approve chores, watch jars grow, and hand it all over — officially — at 18.</p>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      <dl className="ticket grid gap-5 p-6 sm:grid-cols-3">
        <div>
          <dt className="text-sm font-bold text-ink/60">In the children&apos;s jars</dt>
          <dd className="font-mono text-3xl font-semibold">{children ? aud(jarSavings) : "…"}</dd>
        </div>
        <div>
          <dt className="text-sm font-bold text-ink/60">Put into shares for the children</dt>
          <dd className="font-mono text-3xl font-semibold">{children ? aud(investedForKids) : "…"}</dd>
        </div>
        <div>
          <dt className="text-sm font-bold text-ink/60">Your portfolio today</dt>
          <dd className="font-mono text-3xl font-semibold">{mine === null ? "—" : `US$${mine.toFixed(2)}`}</dd>
        </div>
      </dl>
      {kids.some((c) => !c.ownedComplete) && (
        <p className="text-sm text-ink/70">Some purchases couldn&apos;t be loaded just now, so the share figures may be short.</p>
      )}

      <div className="space-y-3">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <li className={card}>
            <div className="flex gap-4">
              <PersonPhoto person={owner} name={owner?.isYou && myName ? myName : "Account holder"} onChanged={load} />
              <div className="min-w-0">
                <p className="truncate font-display text-2xl">{owner?.isYou ? (myName ?? "You") : "Account holder"}</p>
                <p className="text-sm text-ink/60">{owner?.isYou ? "You" : "Account holder"}</p>
              </div>
            </div>
            {owner?.isYou && (
              <p className="mt-4">
                <Link href="/profile?tab=portfolio" className={openButton}>
                  View account
                </Link>
              </p>
            )}
          </li>

          {partners.map((p) => {
            const person = personOf(p.id);
            return (
              <li key={p.id} className={card}>
                <div className="flex gap-4">
                  <PersonPhoto person={person} name={p.email} onChanged={load} />
                  <div className="min-w-0">
                    <p className="truncate font-bold" title={p.email}>{p.email}</p>
                    <p className="text-sm text-ink/60">{person?.isYou ? "Partner (you)" : "Partner"}</p>
                    <button type="button" onClick={() => setRemoving({ kind: "partner", id: p.id, name: p.email })} className="text-xs font-semibold text-red-700 hover:underline">
                      Remove partner
                    </button>
                  </div>
                </div>
              </li>
            );
          })}

          {kids.map((c) => {
            const waiting = c.pendingTasks.filter((t) => !t.upcoming && t.state === "Submitted").length;
            return (
              <li key={c.id} className={card}>
                <div className="flex gap-4">
                  <PersonPhoto person={personOf(c.id)} name={c.name} onChanged={load} />
                  <div className="min-w-0">
                    <p className="truncate font-display text-2xl">{c.name}</p>
                    <p className="text-sm text-ink/60">{ageOf(c.dateOfBirth)} yrs · transfers at 18</p>
                    {c.loginCode && (
                      <p className="text-sm text-ink/60">
                        Login code <span className="font-mono">{c.loginCode}</span>
                      </p>
                    )}
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-ink/60">Jars</dt>
                    <dd className="font-mono text-lg font-semibold">{aud(jarTotal(c.jars))}</dd>
                  </div>
                  <div>
                    <dt className="text-ink/60">Shares</dt>
                    <dd className="font-mono text-lg font-semibold">{aud(ownedTotal(c.owned))}</dd>
                  </div>
                </dl>
                <p className="mt-4 flex flex-wrap items-center gap-3">
                  <Link href={`/family/${c.id}`} className={openButton}>
                    Open {c.name}&apos;s pages
                  </Link>
                  {waiting > 0 && <span className="text-sm font-bold text-bronze">{waiting} to approve</span>}
                </p>
              </li>
            );
          })}
        </ul>

        {children === null && !error && <p className="text-ink/50">Loading your family…</p>}

        {registered ? (
          <div className="flex flex-wrap gap-3">
            <button onClick={() => setAdding("child")} className="rounded-full border-[1.5px] border-ink px-5 py-2.5 font-semibold hover:bg-sand-soft transition">
              + Add a child
            </button>
            <button onClick={() => setAdding("partner")} className="rounded-full border-[1.5px] border-ink px-5 py-2.5 font-semibold hover:bg-sand-soft transition">
              + Add a partner
            </button>
          </div>
        ) : (
          <div className="ticket p-5 space-y-3">
            <p className="text-sm text-ink/70">Adding people opens once your own registration with our brokerage partner is approved.</p>
            {register}
          </div>
        )}
      </div>

      {registered && children?.length === 0 && (
        <div className="rounded-2xl border-[1.5px] border-dashed border-ink/30 p-12 text-center space-y-3">
          <GGIcon name="sprout" badge className="h-20 w-20" />
          <p className="font-display text-2xl">Plant the first branch</p>
          <p className="text-ink/60 text-sm">Add your first child to open their three savings jars.</p>
        </div>
      )}

      {kids.length > 0 && (
        <>
          <section className="space-y-3">
            <h2 className="font-display text-3xl font-semibold">Assigned tasks</h2>
            {open.length === 0 ? (
              <p className="ticket p-5 text-ink/70">No open chores.</p>
            ) : (
              <ul className="divide-y divide-ink/10 rounded-2xl border-[1.5px] border-ink/20 bg-white px-5">
                {open.map(({ child, task }) => (
                  <ChoreRow
                    key={task.id}
                    chore={task}
                    childName={child.name}
                    busy={busy}
                    onApprove={(id) => void family.settle(id, api.approveTask)}
                    onSendBack={(id) => void family.settle(id, api.sendBackChore)}
                    onCancel={(t, stop) => setCancelling({ id: t.id, title: t.title, repeats: t.repeats, stop })}
                  />
                ))}
              </ul>
            )}
          </section>
          <FamilyActivity kids={kids} onChanged={load} onAddChore={addChore} />
        </>
      )}

      {adding === "child" && <AddChildModal onClose={() => setAdding(null)} onDone={load} />}
      {adding === "partner" && <AddPartnerModal onClose={() => setAdding(null)} onDone={load} />}
      {choreFor === "pick" && (
        <Modal title="Who is the chore for?" onClose={() => setChoreFor(null)}>
          <div className="flex flex-wrap gap-3">
            {kids.map((c) => (
              <button key={c.id} type="button" onClick={() => setChoreFor(c)} className="rounded-full border-[1.5px] border-ink px-5 py-2 font-bold hover:bg-sand-soft">
                {c.name}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {choreFor && choreFor !== "pick" && <AddTaskModal child={choreFor} onClose={() => setChoreFor(null)} onDone={load} />}
      {cancelling && (
        <CancelChoreModal
          chore={cancelling}
          onClose={() => setCancelling(null)}
          onConfirm={() => {
            const { id, stop } = cancelling;
            setCancelling(null);
            void family.settle(id, (taskId) => api.cancelChore(taskId, stop));
          }}
        />
      )}
      {removing && <RemoveModal target={removing} onClose={() => setRemoving(null)} onDone={load} />}
    </section>
  );
}
