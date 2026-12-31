"use client";

import { useEffect, useState } from "react";
import { api, type ChoreHistoryPage } from "@/lib/api";
import type { ChildRow } from "@/lib/useFamily";
import { shortDate } from "@/lib/family";
import { BlobImage } from "@/components/BlobImage";
import { Modal } from "@/components/FamilyModals";
import { ErrorNote } from "@/components/ErrorNote";
import { GGIcon } from "@/components/GGIcon";

type Done = ChoreHistoryPage["items"][number] & { child: ChildRow };

/** The latest approved chores of every child, with "Reassign", and a gallery of the photos taken of them. */
export function FamilyActivity({ kids, onChanged, onAddChore }: { kids: ChildRow[]; onChanged: () => Promise<void>; onAddChore: () => void }) {
  const [done, setDone] = useState<Done[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Done | null>(null);
  const [showAll, setShowAll] = useState(false);
  const key = kids.map((k) => `${k.id}:${k.pendingTasks.map((t) => t.id).join()}`).join();

  useEffect(() => {
    let gone = false;
    Promise.all(kids.map((child) => api.choreHistory(1, child.id).then((h) => h.items.map((i) => ({ ...i, child })))))
      .then((lists) => !gone && setDone(lists.flat().sort((a, b) => b.approvedAtUtc.localeCompare(a.approvedAtUtc))))
      .catch(() => !gone && setFailed("Couldn't load the finished chores."));
    return () => {
      gone = true;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  async function reassign(c: Done) {
    setBusy(c.id);
    setNote(null);
    setFailed(null);
    try {
      await api.createTask({
        childId: c.child.id,
        title: c.title,
        rewardAmount: c.reward,
        dueDate: new Date().toLocaleDateString("en-CA"),
        recurrence: "OneTime",
        requiresPhotoProof: false,
      });
      await onChanged();
      setNote(`"${c.title}" is back on ${c.child.name}'s list.`);
    } catch {
      setFailed("Couldn't add that chore again. Please try again.");
    }
    setBusy(null);
  }

  const photos = (done ?? []).filter((c) => c.hasPhoto).slice(0, 8);
  const shown = showAll ? done : done?.slice(0, 4);

  return (
    <>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-3xl font-semibold">Recent achievements</h2>
          <button type="button" onClick={onAddChore} className="rounded-full border-[1.5px] border-ink px-4 py-2 text-base font-bold hover:bg-sand-soft">
            + Add a chore
          </button>
        </div>
        {failed && <ErrorNote>{failed}</ErrorNote>}
        {note && <p role="status" className="text-sm font-bold text-bronze">{note}</p>}
        {done === null && !failed && <p className="text-sm text-ink/50">Loading…</p>}
        {done?.length === 0 && <p className="ticket p-5 text-ink/70">Finished chores show up here once you approve them.</p>}
        {shown && shown.length > 0 && (
          <ul className="divide-y divide-ink/10 rounded-2xl border-[1.5px] border-ink/20 bg-white px-5">
            {shown.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <p>
                  <GGIcon name="check" /> <b>{c.child.name}</b> finished {c.title}
                  <span className="block text-sm text-ink/60">
                    {shortDate(c.approvedAtUtc)} · ${c.reward.toFixed(2)} into the jars
                  </span>
                </p>
                <button type="button" disabled={busy !== null} onClick={() => void reassign(c)} className="rounded-full border-[1.5px] border-ink px-4 py-1.5 text-sm font-bold hover:bg-sand-soft disabled:opacity-40">
                  {busy === c.id ? "Adding…" : "Reassign"}
                </button>
              </li>
            ))}
          </ul>
        )}
        {done && done.length > 4 && (
          <button type="button" onClick={() => setShowAll(!showAll)} className="text-sm font-bold text-bronze hover:underline">
            {showAll ? "Show fewer" : "Show more"}
          </button>
        )}
      </section>

      {photos.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-3xl font-semibold">Photo gallery</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setViewing(c)} className="block w-full text-left">
                  <BlobImage load={() => api.chorePhoto(c.id)} cacheKey={c.id} alt={`${c.child.name}: ${c.title}`} className="aspect-square w-full rounded-2xl object-cover" />
                  <span className="mt-1 block truncate text-sm font-bold">{c.title}</span>
                  <span className="block text-xs text-ink/60">{c.child.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {viewing && (
        <Modal title={viewing.title} onClose={() => setViewing(null)}>
          <BlobImage load={() => api.chorePhoto(viewing.id)} cacheKey={viewing.id} alt={`Photo for ${viewing.title}`} className="max-h-[70vh] min-h-40 w-full rounded-xl object-contain" />
          <p className="text-sm text-ink/70">
            {viewing.child.name} · approved {shortDate(viewing.approvedAtUtc)}
          </p>
        </Modal>
      )}
    </>
  );
}
