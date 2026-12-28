// The sections of the account page, chosen from its left-hand menu (and by ?tab= in links).

export type ProfileTab = "profile" | "family" | "portfolio" | "gifts" | "subscription" | "password";

const LABELS: Record<ProfileTab, string> = {
  profile: "My personal details",
  family: "My family",
  portfolio: "My portfolio",
  gifts: "My gifts",
  subscription: "Subscription",
  password: "Reset password",
};

/** A child's PIN login has no details, family or password of its own; Subscription only appears when it applies. */
export function profileTabs(role: string, showSubscription: boolean): { id: ProfileTab; label: string }[] {
  const ids: ProfileTab[] = ["profile", "family", "portfolio", "gifts", "subscription", "password"];
  return ids
    .filter((id) => !(role === "child" && (id === "profile" || id === "family" || id === "password")))
    .filter((id) => id !== "subscription" || showSubscription)
    .map((id) => ({ id, label: LABELS[id] }));
}

/** The requested section if this person has it, otherwise their first one. */
export function activeTab(requested: string | null, tabs: { id: ProfileTab }[]): ProfileTab {
  return tabs.find((t) => t.id === requested)?.id ?? tabs[0].id;
}
