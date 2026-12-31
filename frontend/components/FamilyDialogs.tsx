"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { ErrorNote } from "@/components/ErrorNote";
import { Modal } from "@/components/FamilyModals";

type OpenChore = Awaited<ReturnType<typeof api.listChildren>>[number]["pendingTasks"][number];
export type ChoreToCancel = { id: string; title: string; repeats: boolean; stop: boolean };

export function CancelChoreModal({ chore, onClose, onConfirm }: { chore: ChoreToCancel; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal title={chore.stop ? "Stop repeating?" : chore.repeats ? "Skip this one?" : "Cancel this chore?"} onClose={onClose}>
      <p className="text-sm text-ink/70">
        {chore.stop
          ? `"${chore.title}" comes off the list and won't repeat again.`
          : chore.repeats
            ? `"${chore.title}" is closed for this time and comes back on its next date.`
            : `"${chore.title}" comes off the list.`}{" "}
        No reward is paid.
      </p>
      <div className="flex justify-end gap-3">
        <button onClick={onClose} className="rounded-full border-[1.5px] border-ink px-5 py-2 text-sm font-bold hover:bg-sand-soft transition">
          Keep it
        </button>
        <button onClick={onConfirm} className="rounded-full bg-brand text-white px-5 py-2 text-sm font-bold hover:bg-brand-deep transition">
          {chore.stop ? "Stop repeating" : chore.repeats ? "Skip it" : "Cancel chore"}
        </button>
      </div>
    </Modal>
  );
}

export type { OpenChore };

export function RemoveModal({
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

export function AddPartnerModal({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<void> }) {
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

export function AddTaskModal({
  child,
  onClose,
  onDone,
}: {
  child: { id: string; name: string };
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
