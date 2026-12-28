// A child's own share account (see the backend's ChildAccountOptions).

export function childOnboardingUrl(child: { id: string; name: string }, then: string): string {
  const q = new URLSearchParams({ childId: child.id, name: child.name, then });
  return `/onboarding?${q.toString()}`;
}

export type ChildAccountView = "approved" | "waiting" | "none";

export function childAccountView(accounts: { childId: string; status: string }[], childId: string): ChildAccountView {
  const status = accounts.find((a) => a.childId === childId)?.status;
  return status === "Approved" ? "approved" : status === "Pending" ? "waiting" : "none";
}
