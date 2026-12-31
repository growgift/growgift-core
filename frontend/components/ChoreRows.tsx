"use client";

import type { OpenChore } from "@/components/FamilyDialogs";
import { ViewPhotoButton } from "@/components/ChorePhoto";
import { shortDate } from "@/lib/family";

type Actions = {
  busy: string | null;
  onApprove: (id: string) => void;
  onSendBack: (id: string) => void;
  onCancel: (chore: OpenChore, stop: boolean) => void;
};

const link = "text-sm font-semibold text-red-700 hover:underline disabled:opacity-40";

/** One open chore as the parent sees it: to do, coming up, or waiting for approval. */
export function ChoreRow({ chore: t, childName, busy, onApprove, onSendBack, onCancel }: { chore: OpenChore; childName?: string } & Actions) {
  const waiting = t.state === "Submitted";
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <p className="text-base font-semibold">
          {childName ? `${childName}: ` : ""}
          {t.title}
        </p>
        <p className="text-sm text-ink/60">
          {t.upcoming ? `Next on ${shortDate(t.dueDate)}` : waiting ? "Marked as done" : t.sentBack ? "Sent back to try again" : "Not done yet"}
        </p>
        {t.hasPhoto && <ViewPhotoButton taskId={t.id} title={t.title} />}
        <div className="flex flex-wrap gap-3">
          {!t.upcoming && (
            <button type="button" disabled={busy !== null} onClick={() => onCancel(t, false)} className={link}>
              {t.repeats ? "Skip this one" : "Cancel chore"}
            </button>
          )}
          {t.repeats && (
            <button type="button" disabled={busy !== null} onClick={() => onCancel(t, true)} className={link}>
              Stop repeating
            </button>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-mono text-base">${t.reward.toFixed(2)}</span>
        {!t.upcoming && waiting && (
          <button type="button" onClick={() => onSendBack(t.id)} disabled={busy !== null} className="rounded-full border-[1.5px] border-ink px-4 py-2 text-sm font-bold hover:bg-sand-soft disabled:opacity-40">
            Send back
          </button>
        )}
        {!t.upcoming && (
          <button type="button" onClick={() => onApprove(t.id)} disabled={busy !== null} className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-white hover:bg-brand-deep disabled:opacity-40">
            {busy === t.id ? "Saving…" : "Approve"}
          </button>
        )}
      </div>
    </li>
  );
}
