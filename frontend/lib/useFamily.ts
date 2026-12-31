"use client";

// Loading, becoming a parent and settling chores, shared by the family overview and each child's page.
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type FamilyPerson } from "./api";
import { parseSession, useRequireAuth } from "./auth";

export type ChildRow = Awaited<ReturnType<typeof api.listChildren>>[number];
export type Partner = { id: string; email: string; addedAtUtc: string };

export function useFamily() {
  // Deliberately no requireKyc: the server's "Parent" policy decides who may do what.
  const session = useRequireAuth();
  const [children, setChildren] = useState<ChildRow[] | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [people, setPeople] = useState<FamilyPerson[]>([]);
  const [accounts, setAccounts] = useState<Awaited<ReturnType<typeof api.getChildAccounts>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mine, setMine] = useState<Awaited<ReturnType<typeof api.myJars>> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [promoted, setPromoted] = useState(false);

  const isParent = !!session && (session.role === "parent" || promoted || parseSession()?.role === "parent");

  const load = useCallback(async () => {
    try {
      const [childList, family] = await Promise.all([api.listChildren(), api.getFamily()]);
      setChildren(childList);
      setPartners(family.partners);
      setError(null);
      // Extras: the family still shows if pictures or the brokerage service are unavailable.
      api.myJars().then(setMine).catch(() => {});
      api.familyPeople().then(setPeople).catch(() => {});
      api.getChildAccounts().then(setAccounts).catch(() => setAccounts(null));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't load your family right now.");
    }
  }, []);

  useEffect(() => {
    if (isParent) void load();
  }, [isParent, load]);

  async function becomeParent() {
    setBusy("parent");
    setError(null);
    try {
      await api.becomeParent();
      setPromoted(true);
    } catch {
      setError("Couldn't set up your family right now — try again.");
    } finally {
      setBusy(null);
    }
  }

  async function settle(taskId: string, action: (id: string) => Promise<void>) {
    if (busy) return;
    setBusy(taskId);
    let failure: string | null = null;
    try {
      await action(taskId);
    } catch (e) {
      failure = e instanceof ApiError ? e.message : "That didn't work — try again.";
    }
    // Reload either way, so a chore that is already approved drops off the list instead of keeping its button.
    await load();
    if (failure) setError(failure);
    setBusy(null);
  }

  return { session, isParent, children, partners, people, mine, accounts, error, busy, load, becomeParent, settle };
}
