"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type FamilyPerson } from "@/lib/api";
import { toUploadJpeg } from "@/lib/photo";
import { Avatar } from "@/components/Avatar";

/**
 * The family at a glance, beside the My Family page: the account holder and partners on top, children branching
 * below. Clicking a picture changes it.
 */
export function FamilyTree({
  refreshKey,
  onRemovePartner,
}: {
  /** Changes when someone is added or removed. */
  refreshKey: string;
  onRemovePartner: (partner: { id: string; name: string }) => void;
}) {
  const [people, setPeople] = useState<FamilyPerson[] | null>(null);
  const [myName, setMyName] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () => api.familyPeople().then(setPeople).catch(() => setError("Couldn't load your family tree.")),
    [],
  );

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => {
    api
      .me()
      .then((m) => setMyName([m.firstName, m.familyName].filter(Boolean).join(" ") || m.email))
      .catch(() => {});
  }, []);

  async function change(personId: string, work: () => Promise<void>) {
    setBusy(personId);
    setError(null);
    try {
      await work();
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That photo couldn't be used. Please try a different one.");
    }
    setBusy(null);
  }

  const nameOf = (p: FamilyPerson) => (p.isYou && myName ? myName : (p.name ?? "Account holder"));

  function person(p: FamilyPerson) {
    const name = nameOf(p);
    const picture = <Avatar personId={p.id} name={name} version={p.photoVersion} />;
    return (
      <div className="flex items-center gap-3">
        {p.canChange ? (
          <label className="relative cursor-pointer rounded-full focus-within:ring-2 focus-within:ring-brand" title={`Change ${name}'s photo`}>
            {picture}
            <span aria-hidden="true" className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
              +
            </span>
            <input
              type="file"
              accept="image/*"
              aria-label={`Change ${name}'s photo`}
              className="sr-only"
              disabled={busy !== null}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void change(p.id, async () => api.uploadPersonPhoto(p.id, await toUploadJpeg(file, 512)));
              }}
            />
          </label>
        ) : (
          picture
        )}
        <div className="min-w-0">
          {p.role === "child" ? (
            <a href={`#child-${p.id}`} className="block truncate font-bold hover:underline">{name}</a>
          ) : (
            <p className="truncate font-bold" title={name}>{name}</p>
          )}
          <p className="text-xs text-ink/60">
            {busy === p.id ? "Saving…" : p.role === "owner" ? (p.isYou ? "You" : "Account holder") : p.role === "partner" ? (p.isYou ? "Partner (you)" : "Partner") : "Child"}
          </p>
          <div className="flex gap-3">
            {p.canChange && p.photoVersion !== null && (
              <button type="button" disabled={busy !== null} onClick={() => void change(p.id, () => api.removePersonPhoto(p.id))} className="text-xs text-ink/60 hover:underline">
                Remove photo
              </button>
            )}
            {p.role === "partner" && (
              <button type="button" onClick={() => onRemovePartner({ id: p.id, name })} className="text-xs font-semibold text-red-700 hover:underline">
                Remove partner
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const adults = people?.filter((p) => p.role !== "child") ?? [];
  const children = people?.filter((p) => p.role === "child") ?? [];

  return (
    <aside aria-label="Family tree" className="rounded-2xl border-[1.5px] border-ink bg-white p-5 space-y-3 lg:sticky lg:top-24">
      <h2 className="font-display text-2xl">Family tree</h2>
      {people === null && !error && <p className="text-sm text-ink/50">Loading…</p>}
      <ul className="space-y-3">
        {adults.map((p) => (
          <li key={p.id}>{person(p)}</li>
        ))}
      </ul>
      {children.length > 0 && (
        // The trunk runs down from the adults, with a branch to each child.
        <ul className="ml-6">
          {children.map((p) => (
            <li
              key={p.id}
              className="relative pl-6 pt-4 before:absolute before:left-0 before:top-0 before:h-full before:border-l-2 before:border-ink/30 last:before:h-10 after:absolute after:left-0 after:top-10 after:w-5 after:border-t-2 after:border-ink/30"
            >
              {person(p)}
            </li>
          ))}
        </ul>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </aside>
  );
}
