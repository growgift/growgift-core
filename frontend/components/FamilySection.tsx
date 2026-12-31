"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { parseSession, useRequireAuth } from "@/lib/auth";
import { childAccountView, childOnboardingUrl } from "@/lib/childAccounts";
import { Modal, AddChildModal } from "@/components/FamilyModals";
import { ChoreHistory } from "@/components/ChoreHistory";
import { ViewPhotoButton } from "@/components/ChorePhoto";
import { ResetPinModal } from "@/components/ResetPinModal";
import { GGIcon } from "@/components/GGIcon";
import { ChildJars } from "@/components/ChildJars";
import { FamilyTree } from "@/components/FamilyTree";
import { jarTotal } from "@/lib/jars";

type ChildRow = Awaited<ReturnType<typeof api.listChildren>>[number];

export function FamilySection() {
  // Deliberately no requireKyc. Building a family tree is just organizational
  // data and doesn't need a brokerage account — the backend's "Parent"
  // policy already dropped its KYC requirement for exactly that reason, and
  // the intended order is: build the tree, pick who a gift is for, THEN
  // onboard with ViewTrade. This frontend gate was left over from before
  // that change, and it bounced anyone not yet onboarded straight into the
  // broker application the moment they tried to add a family member.
  const session = useRequireAuth();
  const [children, setChildren] = useState<ChildRow[] | null>(null);
  const [partners, setPartners] = useState<{ id: string; email: string; addedAtUtc: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAddChild, setShowAddChild] = useState(false);
  const [showAddPartner, setShowAddPartner] = useState(false);
  const [addTaskFor, setAddTaskFor] = useState<ChildRow | null>(null);
  const [accounts, setAccounts] = useState<Awaited<ReturnType<typeof api.getChildAccounts>> | null>(null);
  const [removing, setRemoving] = useState<{ kind: "child" | "partner"; id: string; name: string } | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<{ id: string; title: string; repeats: boolean; stop: boolean } | null>(null);
  const [pinFor, setPinFor] = useState<ChildRow | null>(null);
  const [becomingParent, setBecomingParent] = useState(false);
  // Tracks the promotion locally rather than waiting for a full page
  // reload — api.becomeParent() already refreshes the stored token, but
  // this component's own session variable (from useRequireAuth, read once
  // on mount) wouldn't otherwise reflect the change until next navigation.
  const [justBecameParent, setJustBecameParent] = useState(false);

  const load = useCallback(async () => {
    try {
      const [childList, family] = await Promise.all([api.listChildren(), api.getFamily()]);
      setChildren(childList);
      setPartners(family.partners);
      setError(null);
      // Separate from the tree itself: the family still shows if the brokerage service is down.
      api.getChildAccounts().then(setAccounts).catch(() => setAccounts(null));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't load your family right now.");
    }
  }, []);

  const isParent = !!session && (session.role === "parent" || justBecameParent || parseSession()?.role === "parent");

  useEffect(() => {
    if (isParent) void load();
  }, [isParent, load]);

  async function becomeParent() {
    setBecomingParent(true);
    setError(null);
    try {
      await api.becomeParent();
      setJustBecameParent(true);
    } catch {
      setError("Couldn't set up your family right now — try again.");
    } finally {
      setBecomingParent(false);
    }
  }

  async function settle(taskId: string, action: (id: string) => Promise<void>) {
    if (approving) return;
    setApproving(taskId);
    let failure: string | null = null;
    try {
      await action(taskId);
    } catch (e) {
      failure = e instanceof ApiError ? e.message : "That didn't work — try again.";
    }
    // Reload either way, so a chore that is already approved drops off the list instead of keeping its button.
    await load();
    if (failure) setError(failure);
    setApproving(null);
  }

  if (!session) return null; // redirecting to login

  // The family tree starts only after the owner's own brokerage registration (the server enforces the same).
  const registered = parseSession()?.kycApproved ?? session.kycApproved;
  const register = (
    <Link
      href="/kyc?then=/family"
      className="inline-block rounded-full bg-brand text-white px-8 py-3 font-semibold hover:bg-brand-deep transition"
    >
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
          onClick={becomeParent}
          disabled={becomingParent}
          className="rounded-full bg-brand text-white px-8 py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition"
        >
          {becomingParent ? "Setting up…" : "Get started"}
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-5 py-14 space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="w-full">
          <h1 className="font-display text-5xl font-semibold">My family</h1>
          <p className="text-ink/70 mt-2">
            Approve chores, watch jars grow, and hand it all over — officially — at 18.
          </p>
        </div>
        {registered ? (
          <>
            <button
              onClick={() => setShowAddChild(true)}
              className="rounded-full border-[1.5px] border-ink px-5 py-2.5 font-semibold hover:bg-sand-soft transition"
            >
              + Add a child
            </button>
            <button
              onClick={() => setShowAddPartner(true)}
              className="rounded-full border-[1.5px] border-ink px-5 py-2.5 font-semibold hover:bg-sand-soft transition"
            >
              + Add a partner
            </button>
          </>
        ) : (
          <div className="ticket w-full p-5 space-y-3">
            <p className="text-sm text-ink/70">
              Adding people opens once your own registration with our brokerage partner is approved.
            </p>
            {register}
          </div>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[17rem_1fr] lg:items-start">
        <FamilyTree
          refreshKey={`${children?.map((c) => c.id).join()}|${partners?.map((p) => p.id).join()}`}
          onRemovePartner={(p) => setRemoving({ kind: "partner", ...p })}
        />
        <div className="min-w-0 space-y-8">
          {error && <ErrorNote>{error}</ErrorNote>}

          {children === null && <p className="text-ink/50">Loading your family…</p>}

          {registered && children?.length === 0 && (
            <div className="rounded-2xl border-[1.5px] border-dashed border-ink/30 p-12 text-center space-y-3">
              <GGIcon name="sprout" badge className="h-20 w-20" />
              <p className="font-display text-2xl">Plant the first branch</p>
              <p className="text-ink/60 text-sm">Add your first child to open their three savings jars.</p>
              <button
                onClick={() => setShowAddChild(true)}
                className="rounded-full bg-brand text-white px-6 py-2.5 font-semibold hover:bg-brand-deep transition"
              >
                Add a child
              </button>
            </div>
          )}

          <div className="grid gap-8 xl:grid-cols-2">
            {children?.map((child) => {
              const total = jarTotal(child.jars);
              const age = Math.floor(
                (Date.now() - new Date(child.dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000),
              );
              return (
                <section
                  key={child.id}
              id={`child-${child.id}`}
                  className="rounded-2xl border-[1.5px] border-ink bg-white shadow-card overflow-hidden"
                >
                  <header className="flex items-center justify-between px-6 py-4 border-b-[1.5px] border-ink/10">
                    <div>
                      <h2 className="font-display text-2xl">{child.name}</h2>
                      <p className="text-xs text-ink/60">{age} yrs · transfers at 18</p>
                      {child.loginCode && (
                        <p className="text-sm text-ink/60 mt-0.5">
                          Kids&apos; login code: <span className="font-mono">{child.loginCode}</span>{" "}
                          <button type="button" onClick={() => setPinFor(child)} className="ml-2 font-bold text-bronze hover:underline">
                            Reset PIN
                          </button>
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-xl font-semibold text-bronze">${total.toFixed(2)}</p>
                      {child.canRemove && (
                        <button
                          onClick={() => setRemoving({ kind: "child", id: child.id, name: child.name })}
                          className="text-xs font-semibold text-red-700 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </header>

                  {accounts?.enabled && (
                    <div className="px-6 py-3 border-b-[1.5px] border-ink/10 text-sm">
                      {childAccountView(accounts.accounts, child.id) === "approved" ? (
                        <p><GGIcon name="check" /> Share account open — {child.name} can receive shares.</p>
                      ) : childAccountView(accounts.accounts, child.id) === "waiting" ? (
                        <p><GGIcon name="clock" /> Share account application waiting for verification.</p>
                      ) : (
                        <Link href={childOnboardingUrl(child, "/family")} className="font-semibold text-bronze hover:underline">
                          Open a share account for {child.name}
                        </Link>
                      )}
                    </div>
                  )}

                  <ChildJars child={child} onChanged={load} />

                  <div className="px-6 py-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold uppercase tracking-[0.12em] text-ink/70">Chores</p>
                      <button
                        onClick={() => setAddTaskFor(child)}
                        className="rounded-full border-[1.5px] border-ink px-4 py-2 text-base font-bold hover:bg-sand-soft transition"
                      >
                        + Add a chore
                      </button>
                    </div>
                    {child.pendingTasks.length === 0 && (
                      <p className="text-base text-ink/70">No open chores.</p>
                    )}
                    {child.pendingTasks.map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-base font-semibold">{t.title}</p>
                          <p className="text-sm text-ink/60">
                            {t.upcoming
                              ? `Next on ${new Date(`${t.dueDate}T00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}`
                              : t.state === "Submitted" ? "Marked as done" : t.sentBack ? "Sent back to try again" : "Not done yet"}
                          </p>
                          {t.hasPhoto && <ViewPhotoButton taskId={t.id} title={t.title} />}
                          <div className="flex flex-wrap gap-3">
                            {!t.upcoming && (
                              <button
                                onClick={() => setCancelling({ id: t.id, title: t.title, repeats: t.repeats, stop: false })}
                                disabled={approving !== null}
                                className="text-sm font-semibold text-red-700 hover:underline disabled:opacity-40"
                              >
                                {t.repeats ? "Skip this one" : "Cancel chore"}
                              </button>
                            )}
                            {t.repeats && (
                              <button
                                onClick={() => setCancelling({ id: t.id, title: t.title, repeats: t.repeats, stop: true })}
                                disabled={approving !== null}
                                className="text-sm font-semibold text-red-700 hover:underline disabled:opacity-40"
                              >
                                Stop repeating
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-base">${t.reward.toFixed(2)}</span>
                          {!t.upcoming && (
                            <>
                            {t.state === "Submitted" && (
                              <button
                                onClick={() => settle(t.id, api.sendBackChore)}
                                disabled={approving !== null}
                                className="rounded-full border-[1.5px] border-ink px-4 py-2 text-sm font-bold hover:bg-sand-soft disabled:opacity-40 transition"
                              >
                                Send back
                              </button>
                            )}
                            <button
                              onClick={() => settle(t.id, api.approveTask)}
                              disabled={approving !== null}
                              className="rounded-full bg-brand text-white px-5 py-2 text-sm font-bold hover:bg-brand-deep disabled:opacity-40 transition"
                            >
                              {approving === t.id ? "Saving…" : "Approve"}
                            </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                    <ChoreHistory childId={child.id} refreshKey={child.pendingTasks.map((t) => t.id).join()} />
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>

      <p className="text-xs text-ink/50 max-w-2xl">
        Approved rewards split equally into the Shares, Indices and ETFs jars. Jar money is a record of what has
        been earned until you invest it in real shares, from A$50.
      </p>

      {showAddChild && <AddChildModal onClose={() => setShowAddChild(false)} onDone={load} />}
      {showAddPartner && <AddPartnerModal onClose={() => setShowAddPartner(false)} onDone={load} />}
      {cancelling && (
        <Modal
          title={cancelling.stop ? "Stop repeating?" : cancelling.repeats ? "Skip this one?" : "Cancel this chore?"}
          onClose={() => setCancelling(null)}
        >
          <p className="text-sm text-ink/70">
            {cancelling.stop
              ? `"${cancelling.title}" comes off the list and won't repeat again.`
              : cancelling.repeats
                ? `"${cancelling.title}" is closed for this time and comes back on its next date.`
                : `"${cancelling.title}" comes off the list.`}{" "}
            No reward is paid.
          </p>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setCancelling(null)}
              className="rounded-full border-[1.5px] border-ink px-5 py-2 text-sm font-bold hover:bg-sand-soft transition"
            >
              Keep it
            </button>
            <button
              onClick={() => {
                const { id, stop } = cancelling;
                setCancelling(null);
                void settle(id, (taskId) => api.cancelChore(taskId, stop));
              }}
              className="rounded-full bg-brand text-white px-5 py-2 text-sm font-bold hover:bg-brand-deep transition"
            >
              {cancelling.stop ? "Stop repeating" : cancelling.repeats ? "Skip it" : "Cancel chore"}
            </button>
          </div>
        </Modal>
      )}
      {pinFor && <ResetPinModal child={pinFor} onClose={() => setPinFor(null)} />}
      {removing && <RemoveModal target={removing} onClose={() => setRemoving(null)} onDone={load} />}
      {addTaskFor && (
        <AddTaskModal child={addTaskFor} onClose={() => setAddTaskFor(null)} onDone={load} />
      )}
    </section>
  );
}

function RemoveModal({
  target,
  onClose,
  onDone,
}: {
  target: { kind: "child" | "partner"; id: string; name: string };
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await (target.kind === "child" ? api.removeChild(target.id) : api.removePartner(target.id));
      await onDone();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't remove them right now. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={`Remove ${target.name}?`} onClose={onClose}>
      <p className="text-sm text-ink/70">
        {target.kind === "child"
          ? "This deletes their profile, login code and chores. It can't be undone."
          : "They'll no longer be part of your family tree. Their own GrowGift account isn't affected."}
      </p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button
        onClick={remove}
        disabled={busy}
        className="w-full rounded-full bg-red-700 text-white py-3 font-semibold disabled:opacity-40"
      >
        {busy ? "Removing…" : "Remove"}
      </button>
    </Modal>
  );
}

function AddPartnerModal({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.addPartner({ email });
      await onDone();
      onClose();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "Couldn't link that account — check the email and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Add a partner" onClose={onClose}>
      <label className="block">
        <span className="text-sm font-bold">Their GrowGift email</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand outline-none"
          placeholder="partner@example.com"
        />
        <span className="text-xs text-ink/50">
          They need an existing GrowGift account already — if they haven&apos;t signed up yet, ask them to do
          that first.
        </span>
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button
        onClick={submit}
        disabled={!email || busy}
        className="w-full rounded-full bg-brand text-white py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition"
      >
        {busy ? "Linking…" : "Add to family"}
      </button>
    </Modal>
  );
}

function AddTaskModal({
  child,
  onClose,
  onDone,
}: {
  child: ChildRow;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [reward, setReward] = useState("2.00");
  const [dueDate, setDueDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [recurrence, setRecurrence] = useState<"OneTime" | "Daily" | "Weekly" | "Monthly">("OneTime");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.createTask({
        childId: child.id,
        title,
        rewardAmount: Number(reward),
        dueDate,
        recurrence,
        requiresPhotoProof: false,
      });
      await onDone();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't create the chore.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`New chore for ${child.name}`} onClose={onClose}>
      <label className="block">
        <span className="text-sm font-bold">What needs doing?</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand outline-none"
          placeholder="Water the garden"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-sm font-bold">Reward ($)</span>
          <input
            inputMode="decimal"
            value={reward}
            onChange={(e) => setReward(e.target.value.replace(/[^\d.]/g, ""))}
            className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 font-mono focus:border-brand outline-none"
          />
        </label>
        <label className="block">
          <span className="text-sm font-bold">Due</span>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand outline-none"
          />
        </label>
      </div>
      <label className="block">
        <span className="text-sm font-bold">Repeats</span>
        <select
          value={recurrence}
          onChange={(e) => setRecurrence(e.target.value as typeof recurrence)}
          className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand outline-none"
        >
          <option value="OneTime">Just once</option>
          <option value="Daily">Daily</option>
          <option value="Weekly">Weekly</option>
          <option value="Monthly">Monthly</option>
        </select>
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button
        onClick={submit}
        disabled={!title || !Number(reward) || busy}
        className="w-full rounded-full bg-brand text-white py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition"
      >
        {busy ? "Creating…" : "Create chore"}
      </button>
      <p className="text-xs text-ink/50">
        When you approve it, the reward splits equally across {child.name}&apos;s three jars.
      </p>
    </Modal>
  );
}
