"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { toUploadJpeg } from "@/lib/photo";
import { GGIcon } from "@/components/GGIcon";
import { ViewPhotoButton } from "@/components/ChorePhoto";

type Chore = { id: string; title: string; reward: number; state: string; hasPhoto?: boolean; sentBack?: boolean };

/** A child's open chores: add a photo, say it's done (or that it isn't yet). */
export function KidChores({ chores, onChanged }: { chores: Chore[]; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(taskId: string, action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(taskId);
    let failure: string | null = null;
    try {
      await action();
    } catch (e) {
      failure = e instanceof ApiError ? e.message : "That didn't work. Please try again, or try another photo.";
    }
    await onChanged().catch(() => {});
    setError(failure);
    setBusy(null);
  }

  return (
    <section className="space-y-4">
      <h2 className="font-display text-4xl font-bold">
        <GGIcon name="chores" /> My chores
      </h2>
      {error && <p role="alert" className="rounded-2xl bg-kid-coral px-4 py-3 font-semibold">{error}</p>}
      {chores.length === 0 && (
        <p className="rounded-3xl bg-white border-4 border-kid-grape px-5 py-4 font-semibold text-ink/75">No chores to do right now.</p>
      )}
      <div className="space-y-3">
        {chores.map((t) => {
          const done = t.state === "Submitted";
          return (
            <div key={t.id} className="rounded-3xl bg-white border-4 border-kid-grape px-5 py-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-lg font-bold">{t.title}</p>
                  <p className="text-sm font-semibold text-ink/65">{done ? "Done! Waiting for a grown-up to check" : t.sentBack ? "A grown-up asked you to have another go" : "To do"}</p>
                </div>
                <span className="rounded-full bg-kid-sun px-4 py-1.5 font-mono text-lg font-bold">${t.reward.toFixed(2)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-kid-blue px-4 py-2 font-bold text-kid-blue ${busy ? "opacity-40" : ""}`}>
                  <GGIcon name="camera" /> {t.hasPhoto ? "Change photo" : "Add a photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={busy !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = ""; // so the same file can be chosen again
                      if (file) void run(t.id, async () => api.uploadChorePhoto(t.id, await toUploadJpeg(file)));
                    }}
                  />
                </label>
                {t.hasPhoto && <ViewPhotoButton taskId={t.id} title={t.title} />}
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void run(t.id, () => (done ? api.reopenChore(t.id) : api.submitChore(t.id)))}
                  className={`ml-auto rounded-full px-5 py-2 font-extrabold disabled:opacity-40 ${done ? "border-2 border-ink/30" : "bg-kid-blue text-white"}`}
                >
                  {busy === t.id ? "Saving…" : done ? "Not finished yet" : "I've done it!"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
