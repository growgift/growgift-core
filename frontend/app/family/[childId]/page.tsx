"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { childAccountView, childOnboardingUrl } from "@/lib/childAccounts";
import { useFamily } from "@/lib/useFamily";
import { ageOf } from "@/lib/family";
import { ErrorNote } from "@/components/ErrorNote";
import { AddTaskModal, CancelChoreModal, RemoveModal, type ChoreToCancel } from "@/components/FamilyDialogs";
import { TaskBoard } from "@/components/TaskBoard";
import { AutoInvest } from "@/components/AutoInvest";
import { JarCards } from "@/components/JarCards";
import { GoalJars } from "@/components/GoalJars";
import { LearningPanel } from "@/components/LearningPanel";
import { OwnershipList } from "@/components/OwnershipList";
import { PersonPhoto } from "@/components/PersonPhoto";
import { ResetPinModal } from "@/components/ResetPinModal";
import { GGIcon } from "@/components/GGIcon";

const TABS = [
  ["ownership", "Ownership"],
  ["jars", "Jars & goals"],
  ["auto", "Auto-invest"],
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
  const account = accounts?.enabled ? childAccountView(accounts.accounts, child.id) : null;
  const owner = { id: child.id, name: child.name, jars: child.jars, jarChoices: child.jarChoices, goals: child.goals, investments: child.investments };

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
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setAdding(true)} className="rounded-full bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-deep">
            + Assign a new task
          </button>
          {child.loginCode && (
            <button type="button" onClick={() => setResettingPin(true)} className="rounded-full border-[1.5px] border-[#c9a86a] px-5 py-2.5 font-semibold hover:bg-sand-soft">
              Manage PIN
            </button>
          )}
          {child.canRemove && (
            <button type="button" onClick={() => setRemoving(true)} className="text-sm font-semibold text-red-700 hover:underline">
              Remove
            </button>
          )}
        </div>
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
        <div className="space-y-10">
          <JarCards jars={child.jars} choices={child.jarChoices} weekly={child.goals} onInvest={() => router.push(`/family/${child.id}?tab=auto`)} />
          <GoalJars childId={child.id} goals={child.goalJars} jars={child.jars} choices={child.jarChoices} onChanged={load} />
        </div>
      )}

      {tab === "auto" && (
        <div className="space-y-3">
          <h2 className="font-display text-3xl font-semibold">Automatic investing</h2>
          <p className="text-ink/70">
            Add a weekly amount to {child.name}&apos;s jars, choose what each jar buys, and invest once they hold A$50.
          </p>
          <AutoInvest owner={owner} onChanged={load} />
        </div>
      )}

      {tab === "tasks" && (
        <TaskBoard
          childId={child.id}
          open={open}
          busy={busy}
          onApprove={(id) => void family.settle(id, api.approveTask)}
          onSendBack={(id) => void family.settle(id, api.sendBackChore)}
          onCancel={(c, stop) => setCancelling({ id: c.id, title: c.title, repeats: c.repeats, stop })}
        />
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
