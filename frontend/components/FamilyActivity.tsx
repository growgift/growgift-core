"use client";

import { useEffect, useState } from "react";
import { api, type ChoreHistoryPage } from "@/lib/api";
import type { ChildRow } from "@/lib/useFamily";
import { aud, shortDate } from "@/lib/family";
import { BlobImage } from "@/components/BlobImage";
import { Modal } from "@/components/FamilyModals";
import { ErrorNote } from "@/components/ErrorNote";
import { GGIcon } from "@/components/GGIcon";

type Done = ChoreHistoryPage["items"][number] & { child: ChildRow };

export const panel = "rounded-2xl border border-sand-deep bg-white p-5 space-y-3";

// Shown, and labelled as examples, until the family has photos of its own.
const EXAMPLES = [
  { src: "/family/folding-clothes.png", title: "Folding clothes" },
  { src: "/family/cooking.png", title: "Food prep" },
  { src: "/family/making-bed.png", title: "Tidy bedroom" },
  { src: "/family/watering-garden.png", title: "Watering garden" },
];

/** Every child's latest approved chores, newest first. */
export function useFinishedChores(kids: ChildRow[]) {
  const [done, setDone] = useState<Done[] | null>(null);
  const [failed, setFailed] = useState(false);
  const key = kids.map((k) => `${k.id}:${k.pendingTasks.map((t) => t.id).join()}`).join();

  useEffect(() => {
    let gone = false;
    Promise.all(kids.map((child) => api.choreHistory(1, child.id).then((h) => h.items.map((i) => ({ ...i, child })))))
      .then((lists) => !gone && setDone(lists.flat().sort((a, b) => b.approvedAtUtc.localeCompare(a.approvedAtUtc))))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return { done, failed };
}

export function Achievements({ done, failed, onChanged }: { done: Done[] | null; failed: boolean; onChanged: () => Promise<void> }) {
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  async function reassign(c: Done) {
    setBusy(c.id);
    setNote(null);
    setError(null);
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
      setError("Couldn't add that chore again. Please try again.");
    }
    setBusy(null);
  }

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Recent achievements &amp; completed tasks</h2>
        {done && <span className="rounded-full bg-sand px-3 py-1 text-xs font-bold">Completed ({done.length})</span>}
      </div>
      {(failed || error) && <ErrorNote>{error ?? "Couldn't load the finished chores."}</ErrorNote>}
      {note && <p role="status" className="text-sm font-bold text-bronze">{note}</p>}
      {done === null && !failed && <p className="text-sm text-ink/50">Loading…</p>}
      {done?.length === 0 && <p className="text-sm text-ink/70">Finished chores show up here once you approve them.</p>}
      <ul className="space-y-3">
        {(showAll ? done : done?.slice(0, 4))?.map((c) => (
          <li key={c.id} className="flex items-center gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center self-start rounded-full bg-[#6f8f7a] text-xs text-white">
              <GGIcon name="check" />
            </span>
            <p className="min-w-0 flex-1">
              <b>
                {c.child.name} completed {c.title}
              </b>
              <span className="block text-sm text-ink/60">
                {shortDate(c.approvedAtUtc)} • Approved • +{aud(c.reward)}
              </span>
            </p>
            <button type="button" disabled={busy !== null} onClick={() => void reassign(c)} className="rounded-lg border border-sand-deep px-3 py-1.5 text-sm font-bold hover:bg-sand-soft disabled:opacity-40">
              {busy === c.id ? "Adding…" : "Reassign ↻"}
            </button>
          </li>
        ))}
      </ul>
      {done && done.length > 4 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="text-sm font-bold text-bronze hover:underline">
          {showAll ? "Show fewer" : "Show more"}
        </button>
      )}
    </section>
  );
}

export function PhotoGallery({ done }: { done: Done[] | null }) {
  const [viewing, setViewing] = useState<Done | null>(null);
  const photos = (done ?? []).filter((c) => c.hasPhoto).slice(0, 4);
  const tile = "rounded-xl border border-sand-deep p-1.5";

  return (
    <section className={panel}>
      <h2 className="text-lg font-bold">Completed task photo gallery</h2>
      <ul className="grid grid-cols-2 gap-3">
        {photos.length > 0
          ? photos.map((c) => (
              <li key={c.id} className={tile}>
                <button type="button" onClick={() => setViewing(c)} className="block w-full text-left">
                  <BlobImage load={() => api.chorePhoto(c.id)} cacheKey={c.id} alt={`${c.child.name}: ${c.title}`} className="aspect-[4/3] w-full rounded-lg object-cover" />
                  <span className="mt-1 block truncate text-xs">
                    {c.child.name} • {c.title} • {shortDate(c.approvedAtUtc)}
                  </span>
                </button>
              </li>
            ))
          : EXAMPLES.map((e) => (
              <li key={e.src} className={tile}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.src} alt={`Example: ${e.title}`} className="aspect-[4/3] w-full rounded-lg object-cover" />
                <span className="mt-1 block truncate text-xs">Example • {e.title}</span>
              </li>
            ))}
      </ul>
      {photos.length === 0 && (
        <p className="text-xs text-ink/60">These are example pictures. Your children&apos;s own chore photos replace them.</p>
      )}
      {viewing && (
        <Modal title={viewing.title} onClose={() => setViewing(null)}>
          <BlobImage load={() => api.chorePhoto(viewing.id)} cacheKey={viewing.id} alt={`Photo for ${viewing.title}`} className="max-h-[70vh] min-h-40 w-full rounded-xl object-contain" />
          <p className="text-sm text-ink/70">
            {viewing.child.name} · approved {shortDate(viewing.approvedAtUtc)}
          </p>
        </Modal>
      )}
    </section>
  );
}
