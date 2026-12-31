"use client";

import { useState } from "react";
import { api, ApiError, type FamilyPerson } from "@/lib/api";
import { toUploadJpeg } from "@/lib/photo";
import { Avatar } from "@/components/Avatar";

/** A family member's picture. Where allowed, clicking it changes it. */
export function PersonPhoto({ person, name, onChanged, small = false }: { person: FamilyPerson | undefined; name: string; onChanged: () => Promise<unknown>; small?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const big = small ? "h-11 w-11 text-sm" : "h-16 w-16 text-lg";

  if (!person) return <span aria-hidden="true" className={`${big} block shrink-0 rounded-full bg-sand-soft`} />;

  async function change(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      await onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That photo couldn't be used. Please try a different one.");
    }
    setBusy(false);
  }

  const picture = <Avatar personId={person.id} name={name} version={person.photoVersion} className={big} />;

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      {person.canChange ? (
        <label className="relative cursor-pointer rounded-full focus-within:ring-2 focus-within:ring-brand" title={`Change ${name}'s photo`}>
          {picture}
          <span aria-hidden="true" className={`absolute -bottom-1 -right-1 flex items-center justify-center rounded-full bg-ink font-bold text-white ${small ? "h-4 w-4 text-xs" : "h-6 w-6 text-sm"}`}>
            +
          </span>
          <input
            type="file"
            accept="image/*"
            aria-label={`Change ${name}'s photo`}
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void change(async () => api.uploadPersonPhoto(person.id, await toUploadJpeg(file, 512)));
            }}
          />
        </label>
      ) : (
        picture
      )}
      {busy && <span className="text-xs text-ink/60">Saving…</span>}
      {!busy && person.canChange && person.photoVersion !== null && (
        <button type="button" onClick={() => void change(() => api.removePersonPhoto(person.id))} className="text-xs text-ink/60 hover:underline">
          Remove photo
        </button>
      )}
      {error && <span role="alert" className="max-w-[8rem] text-center text-xs font-bold text-red-700">{error}</span>}
    </div>
  );
}
