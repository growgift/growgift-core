// The sections of the account page, chosen from its left-hand menu (and by ?tab= in links).

export type ProfileTab = "portfolio" | "gifts" | "subscription" | "documents" | "settings";

const LABELS: Record<ProfileTab, string> = {
  portfolio: "Portfolio",
  gifts: "My gifts",
  subscription: "Subscription",
  documents: "Documents",
  settings: "Settings",
};

// Personal details and the password moved into Settings; older links still work.
const RENAMED: Record<string, ProfileTab> = { profile: "settings", password: "settings" };

/** A child's PIN login has no settings or documents of its own; Subscription only appears when it applies. */
export function profileTabs(role: string, showSubscription: boolean): { id: ProfileTab; label: string }[] {
  const ids: ProfileTab[] = ["portfolio", "gifts", "subscription", "documents", "settings"];
  return ids
    .filter((id) => !(role === "child" && (id === "documents" || id === "settings")))
    .filter((id) => id !== "subscription" || showSubscription)
    .map((id) => ({ id, label: LABELS[id] }));
}

/** The requested section if this person has it, otherwise their first one. */
export function activeTab(requested: string | null, tabs: { id: ProfileTab }[]): ProfileTab {
  const wanted = requested && (RENAMED[requested] ?? requested);
  return tabs.find((t) => t.id === wanted)?.id ?? tabs[0].id;
}
