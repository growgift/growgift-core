"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { childAccountView, childOnboardingUrl } from "@/lib/childAccounts";
import { useFamily } from "@/lib/useFamily";
import { ageOf } from "@/lib/family";
import { ErrorNote } from "@/components/ErrorNote";
import { AddTaskModal, CancelChoreModal, RemoveModal, type ChoreToCancel, type OpenChore } from "@/components/FamilyDialogs";
import { ChoreRow } from "@/components/ChoreRows";
import { ChoreHistory } from "@/components/ChoreHistory";
import { ChildJars } from "@/components/ChildJars";
import { GoalCards } from "@/components/GoalCards";
import { LearningPanel } from "@/components/LearningPanel";
import { OwnershipList } from "@/components/OwnershipList";
import { PersonPhoto } from "@/components/PersonPhoto";
import { ResetPinModal } from "@/components/ResetPinModal";
import { GGIcon } from "@/components/GGIcon";

const TABS = [
  ["ownership", "Ownership"],
  ["jars", "Jars & goals"],
  ["tasks", "Tasks & chores"],
  ["learning", "Learning"],
] as const;

export default function ChildPage() {
  return (
    <Suspense>
      <Child />
    </Suspense>
  );
}

function Child() {
  const { childId } = useParams<{ childId: string }>();
  const requested = useSearchParams().get("tab");
  const tab = TABS.find(([id]) => id === requested)?.[0] ?? "ownership";
  const router = useRouter();
  const family = useFamily();
  const { session, isParent, children, people, accounts, error, busy, load } = family;
  const [adding, setAdding] = useState(false);
  const [resettingPin, setResettingPin] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [cancelling, setCancelling] = useState<ChoreToCancel | null>(null);

  if (!session) return null;

  const back = (
    <Link href="/family" className="text-sm font-bold text-bronze hover:underline">
      ← Our family
    </Link>
  );
  const child = children?.find((c) => c.id === childId);
  if (!isParent || !child) {
    return (
      <section className="mx-auto max-w-5xl px-5 py-12 space-y-4">
        {back}
        {error && <ErrorNote>{error}</ErrorNote>}
        <p className="text-ink/60">{isParent && !children && !error ? "Loading…" : "We couldn't find that child in your family."}</p>
      </section>
    );
  }

  const open = child.pendingTasks;
  const waiting = open.filter((t) => !t.upcoming && t.state === "Submitted");
  const toDo = open.filter((t) => t.upcoming || t.state !== "Submitted");
  const account = accounts?.enabled ? childAccountView(accounts.accounts, child.id) : null;

  const rows = (list: OpenChore[], empty: string) =>
    list.length === 0 ? (
      <p className="text-ink/70">{empty}</p>
    ) : (
      <ul className="divide-y divide-ink/10">
        {list.map((t) => (
          <ChoreRow
            key={t.id}
            chore={t}
            busy={busy}
            onApprove={(id) => void family.settle(id, api.approveTask)}
            onSendBack={(id) => void family.settle(id, api.sendBackChore)}
            onCancel={(c, stop) => setCancelling({ id: c.id, title: c.title, repeats: c.repeats, stop })}
          />
        ))}
      </ul>
    );

  return (
    <section className="mx-auto max-w-5xl px-5 py-10 space-y-8">
      {back}
      <header className="flex flex-wrap items-center gap-5">
        <PersonPhoto person={people.find((p) => p.id === child.id)} name={child.name} onChanged={load} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-5xl font-semibold">{child.name}</h1>
          <p className="text-ink/60">{ageOf(child.dateOfBirth)} yrs · transfers at 18</p>
          {child.loginCode && (
            <p className="text-sm text-ink/60">
              Kids&apos; login code: <span className="font-mono">{child.loginCode}</span>
              <button type="button" onClick={() => setResettingPin(true)} className="ml-3 font-bold text-bronze hover:underline">
                Reset PIN
              </button>
            </p>
          )}
          {account === "approved" && (
            <p className="text-sm">
              <GGIcon name="check" /> Share account open — {child.name} can receive shares.
            </p>
          )}
          {account === "waiting" && (
            <p className="text-sm">
              <GGIcon name="clock" /> Share account application waiting for verification.
            </p>
          )}
          {account === "none" && (
            <Link href={childOnboardingUrl(child, `/family/${child.id}`)} className="text-sm font-semibold text-bronze hover:underline">
              Open a share account for {child.name}
            </Link>
          )}
        </div>
        {child.canRemove && (
          <button type="button" onClick={() => setRemoving(true)} className="text-sm font-semibold text-red-700 hover:underline">
            Remove
          </button>
        )}
      </header>

      <nav aria-label={`${child.name}'s pages`} className="flex gap-2 overflow-x-auto border-b border-ink/10 pb-3">
        {TABS.map(([id, label]) => (
          <Link
            key={id}
            href={`/family/${child.id}?tab=${id}`}
            scroll={false}
            aria-current={id === tab ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${id === tab ? "bg-ink text-canvas" : "hover:bg-sand-soft"}`}
          >
            {label}
            {id === "tasks" && waiting.length > 0 ? ` (${waiting.length})` : ""}
          </Link>
        ))}
      </nav>

      {error && <ErrorNote>{error}</ErrorNote>}

      {tab === "ownership" && (
        <>
          <OwnershipList items={child.owned} complete={child.ownedComplete} childName={child.name} />
          <p className="text-sm text-ink/60">Shares are held in your account on {child.name}&apos;s behalf until age 18.</p>
        </>
      )}

      {tab === "jars" && (
        <div className="space-y-6">
          <GoalCards childId={child.id} jars={child.jars} choices={child.jarChoices} goals={child.goals} onChanged={load} />
          <div className="overflow-hidden rounded-2xl border-[1.5px] border-ink bg-white">
            <ChildJars child={child} onChanged={load} hideBalances />
          </div>
          <p className="max-w-2xl text-xs text-ink/50">
            Approved rewards and weekly amounts are a record of what has been set aside until you invest it in real shares,
            from A$50.
          </p>
        </div>
      )}

      {tab === "tasks" && (
        <div className="space-y-5">
          <button type="button" onClick={() => setAdding(true)} className="rounded-full bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-deep">
            + Assign a new task
          </button>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border-[1.5px] border-ink/20 bg-white p-5">
              <h2 className="font-display text-2xl">To do</h2>
              {rows(toDo, "Nothing to do right now.")}
            </div>
            <div className="rounded-2xl border-[1.5px] border-ink/20 bg-white p-5 space-y-3">
              <h2 className="font-display text-2xl">Finished</h2>
              <p className="text-sm font-bold uppercase tracking-wider text-ink/60">Waiting for you</p>
              {rows(waiting, "Nothing waiting for approval.")}
              <ChoreHistory childId={child.id} refreshKey={open.map((t) => t.id).join()} />
            </div>
          </div>
        </div>
      )}

      {tab === "learning" && <LearningPanel done={child.lessonsDone} />}

      {adding && <AddTaskModal child={child} onClose={() => setAdding(false)} onDone={load} />}
      {resettingPin && <ResetPinModal child={child} onClose={() => setResettingPin(false)} />}
      {removing && (
        <RemoveModal
          target={{ kind: "child", id: child.id, name: child.name }}
          onClose={() => setRemoving(false)}
          onDone={async () => router.replace("/family")}
        />
      )}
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
    </section>
  );
}
