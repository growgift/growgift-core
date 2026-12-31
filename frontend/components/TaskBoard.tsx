"use client";

import { useEffect, useState } from "react";
import { api, type ChoreHistoryPage } from "@/lib/api";
import type { OpenChore } from "@/components/FamilyDialogs";
import { BlobImage } from "@/components/BlobImage";
import { ViewPhotoButton } from "@/components/ChorePhoto";
import { ErrorNote } from "@/components/ErrorNote";
import { GGIcon } from "@/components/GGIcon";
import { shortDate } from "@/lib/family";

type Props = {
  childId: string;
  open: OpenChore[];
  busy: string | null;
  onApprove: (id: string) => void;
  onSendBack: (id: string) => void;
  onCancel: (chore: OpenChore, stop: boolean) => void;
};

const card = "rounded-2xl border border-sand-deep bg-white p-4";
const chip = "mt-1 inline-block rounded-md bg-sand px-2 py-0.5 text-sm";
const menuItem = "block w-full px-4 py-2 text-left text-sm font-semibold text-red-700 hover:bg-sand-soft disabled:opacity-40";
const every: Record<string, string> = { Daily: "Repeats daily", Weekly: "Repeats weekly", Monthly: "Repeats monthly", OneTime: "One-time" };

const Count = ({ n }: { n: number }) => <span className="ml-2 inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-sand px-2 text-sm font-bold">{n}</span>;

/** A child's chores in two columns: what is still to do, and what is finished (waiting or approved). */
export function TaskBoard({ childId, open, busy, onApprove, onSendBack, onCancel }: Props) {
  const toDo = open.filter((t) => t.upcoming || t.state !== "Submitted");
  const waiting = open.filter((t) => !t.upcoming && t.state === "Submitted");
  const [page, setPage] = useState(1);
  const [done, setDone] = useState<ChoreHistoryPage | null>(null);
  const [failed, setFailed] = useState(false);
  const key = open.map((t) => `${t.id}${t.state}`).join();

  useEffect(() => {
    api
      .choreHistory(page, childId)
      .then((d) => (setDone(d), setFailed(false)))
      .catch(() => setFailed(true));
  }, [childId, page, key]);

  const pages = done ? Math.max(1, Math.ceil(done.total / done.pageSize)) : 1;

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-3">
        <h2 className="font-display text-2xl font-semibold">
          Assigned tasks (to do)
          <Count n={toDo.length} />
        </h2>
        {toDo.length === 0 && <p className={card}>Nothing to do right now.</p>}
        {toDo.map((t) => (
          <div key={t.id} className={`${card} flex flex-wrap items-center gap-3`}>
            <span aria-hidden="true" className="h-5 w-5 shrink-0 self-start rounded-full border-2 border-taupe" />
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{t.title}</p>
              <p className="text-sm text-ink/60">
                {every[t.recurrence] ?? "One-time"} • {t.upcoming ? `Opens ${shortDate(t.dueDate)}` : `Due ${shortDate(t.dueDate)}`}
                {t.sentBack ? " • Sent back" : ""}
              </p>
              <span className={chip}>${t.reward.toFixed(2)}</span>
              {t.hasPhoto && (
                <span className="ml-3">
                  <ViewPhotoButton taskId={t.id} title={t.title} />
                </span>
              )}
            </div>
            {!t.upcoming && (
              <button type="button" disabled={busy !== null} onClick={() => onApprove(t.id)} className="rounded-full border border-sand-deep px-4 py-2 text-sm font-bold hover:bg-sand-soft disabled:opacity-40">
                {busy === t.id ? "Saving…" : "Mark done"}
              </button>
            )}
            {(!t.upcoming || t.repeats) && (
              <details className="relative">
                <summary aria-label={`More options for ${t.title}`} className="cursor-pointer list-none rounded-full px-3 py-1 text-xl font-bold hover:bg-sand-soft">
                  ⋯
                </summary>
                <div className="absolute right-0 z-10 w-44 overflow-hidden rounded-xl border border-sand-deep bg-white shadow-card">
                  {!t.upcoming && (
                    <button type="button" disabled={busy !== null} onClick={() => onCancel(t, false)} className={menuItem}>
                      {t.repeats ? "Skip this one" : "Cancel chore"}
                    </button>
                  )}
                  {t.repeats && (
                    <button type="button" disabled={busy !== null} onClick={() => onCancel(t, true)} className={menuItem}>
                      Stop repeating
                    </button>
                  )}
                </div>
              </details>
            )}
          </div>
        ))}
        <p className="text-sm text-ink/60">
          &quot;Mark done&quot; approves the chore and splits the reward into the Shares, Indices and ETFs jars.
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-2xl font-semibold">
          Finished tasks (waiting &amp; approved)
          <Count n={waiting.length + (done?.total ?? 0)} />
        </h2>
        {waiting.map((t) => (
          <div key={t.id} className={`${card} flex flex-wrap items-center gap-3`}>
            <GGIcon name="clock" className="h-6 w-6 self-start" />
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{t.title}</p>
              <p className="text-sm text-ink/60">Marked as done{t.hasPhoto ? " • Photo attached" : ""}</p>
              <span className={chip}>${t.reward.toFixed(2)}</span>
            </div>
            {t.hasPhoto && <ViewPhotoButton taskId={t.id} title={t.title} />}
            <div className="flex flex-col items-end gap-2">
              <span className="rounded-full bg-[#f3e6c8] px-3 py-1 text-xs font-bold">Waiting approval</span>
              <div className="flex gap-2">
                <button type="button" disabled={busy !== null} onClick={() => onSendBack(t.id)} className="rounded-full border border-ink px-3 py-1.5 text-sm font-bold disabled:opacity-40">
                  Send back
                </button>
                <button type="button" disabled={busy !== null} onClick={() => onApprove(t.id)} className="rounded-full bg-brand px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40">
                  {busy === t.id ? "Saving…" : "Approve"}
                </button>
              </div>
            </div>
          </div>
        ))}
        {failed && <ErrorNote>Couldn&apos;t load the finished chores.</ErrorNote>}
        {done?.total === 0 && waiting.length === 0 && <p className={card}>Finished chores show up here.</p>}
        {done?.items.map((c) => (
          <div key={c.id} className={`${card} flex items-center gap-3`}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center self-start rounded-full bg-[#6f8f7a] text-white">
              <GGIcon name="check" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{c.title}</p>
              <p className="text-sm text-ink/60">Completed {shortDate(c.approvedAtUtc)}</p>
              <span className={chip}>${c.reward.toFixed(2)}</span>
              {c.hasPhoto && (
                <span className="ml-3">
                  <ViewPhotoButton taskId={c.id} title={c.title} />
                </span>
              )}
            </div>
            {c.hasPhoto && <BlobImage load={() => api.chorePhoto(c.id)} cacheKey={c.id} alt="" className="h-12 w-12 rounded-lg object-cover" />}
            <span className="rounded-full bg-[#dfece3] px-3 py-1 text-xs font-bold">Approved</span>
          </div>
        ))}
        {pages > 1 && (
          <nav aria-label="Finished chores pages" className="flex items-center justify-between text-sm">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="font-bold disabled:opacity-30">
              Previous
            </button>
            <span>
              Page {page} of {pages}
            </span>
            <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="font-bold disabled:opacity-30">
              Next
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
