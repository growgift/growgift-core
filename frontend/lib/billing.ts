// Wording and small decisions for the subscription pages. Dependency-free so it can be unit-tested with plain Node.
// Nothing here decides who may do what: the server (Identity) decides and puts it in the token and the status
// response. These helpers only describe what the server said, and fail safe on anything unfamiliar.

export type PlanPrice = { amount: number; currency: string; interval: string | null } | null;

export type SubscriptionView = {
  required: boolean;
  enforced: boolean;
  status: string;
  entitled: boolean;
  billingOk: boolean;
  trialEligible: boolean;
  trialDays: number;
  minCardMonths: number;
  trialEndsAt: string | null;
  /** End of this person's free period, counted from registration. Null when no subscription applies. */
  freeUntil?: string | null;
  /** True for accounts registered after billing began: adding a card is part of finishing registration. */
  cardRequired?: boolean;
  cancelAtPeriodEnd: boolean;
  /** True once the free trial is over and payments are up to date. The server decides. */
  canPause?: boolean;
  price: PlanPrice;
  available: boolean;
};

export type SubscriptionTone = "good" | "info" | "warn" | "bad";
export type SubscriptionAction = "subscribe" | "manage" | "none";

/** The button that leads to Stripe's card page. */
export function subscribeLabel(v: Pick<SubscriptionView, "billingOk" | "trialEligible">): string {
  return v.billingOk && v.trialEligible ? "Add card" : "Add card and subscribe";
}

export function formatPrice(price: PlanPrice): string | null {
  if (!price) return null;
  const currency = (price.currency || "AUD").toUpperCase();
  let amount: string;
  try {
    amount = new Intl.NumberFormat("en-AU", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(price.amount);
  } catch {
    amount = price.amount.toFixed(2);
  }
  const per = price.interval === "month" ? " a month" : price.interval === "year" ? " a year" : "";
  return `${amount} ${currency}${per}`;
}

export function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** Whole days of free access left, from 0 to trialDays. Null when there is no free period to count. */
export function trialDaysLeft(freeUntil: string | null | undefined, trialDays: number, nowMs: number = Date.now()): number | null {
  const end = freeUntil ? new Date(freeUntil).getTime() : NaN;
  if (Number.isNaN(end) || trialDays <= 0) return null;
  return Math.min(trialDays, Math.max(0, Math.ceil((end - nowMs) / 86_400_000)));
}

/** "90 days free, then $3.00 AUD a month." — the sentence shown before anyone enters a card. */
export function planSummary(v: Pick<SubscriptionView, "trialEligible" | "trialDays" | "price"> & { freeUntil?: string | null }, nowMs: number = Date.now()): string {
  const price = formatPrice(v.price);
  const then = price ? `${price}` : "the standard monthly price";
  const until = formatDate(v.freeUntil);
  if (v.trialEligible && until && new Date(v.freeUntil as string).getTime() > nowMs) {
    return `Free until ${until}, then ${then}.`;
  }
  // A dated free period that has passed must not be offered again.
  if (v.trialEligible && !until && v.trialDays > 0) {
    return `${v.trialDays} days free, then ${then}.`;
  }
  return `${then.charAt(0).toUpperCase()}${then.slice(1)}.`;
}

/** Registration is not finished until the card is on file, so there is no "Not now" for those accounts. */
export function canSkipSubscribe(v: Pick<SubscriptionView, "cardRequired">): boolean {
  return v.cardRequired !== true;
}

export function cardRuleNote(minCardMonths: number): string {
  const rule = "Add your card before your free period ends, or your account becomes read-only.";
  if (minCardMonths <= 0) return rule;
  return `${rule} It must stay valid for at least ${minCardMonths} months from today, so a card that expires sooner can't be used.`;
}

export function describeSubscription(v: SubscriptionView): { headline: string; detail: string; tone: SubscriptionTone; action: SubscriptionAction } {
  if (!v.required) {
    return { headline: "No subscription needed", detail: "Your account type doesn't need a subscription.", tone: "info", action: "none" };
  }
  const trialEnd = formatDate(v.trialEndsAt);
  switch (v.status) {
    case "trialing":
      return {
        headline: "Free trial",
        detail: trialEnd ? `Your free period runs until ${trialEnd}. You'll only be charged after that.` : "You're in your free period.",
        tone: "good",
        action: "manage",
      };
    case "active":
      return {
        headline: v.cancelAtPeriodEnd ? "Ends at the close of this period" : "Subscribed",
        detail: v.cancelAtPeriodEnd ? "You've cancelled; you keep full access until the period you've paid for ends." : "Thanks for subscribing.",
        tone: v.cancelAtPeriodEnd ? "warn" : "good",
        action: "manage",
      };
    case "paused":
      return {
        headline: "Subscription paused",
        detail: "Nothing is charged while you're paused. Your account is read-only: you can sign in and see everything. Resume to make changes again; your next payment is then on your usual billing date.",
        tone: "warn",
        action: "manage",
      };
    case "past_due":
      return {
        headline: "Payment didn't go through",
        detail: "We'll try again shortly. Update your card to be sure you keep full access.",
        tone: "warn",
        action: "manage",
      };
    case "card_rejected":
      return {
        headline: "That card can't be used",
        detail: `The card expires too soon. Please use one that stays valid for at least ${v.minCardMonths} months.`,
        tone: "bad",
        action: "subscribe",
      };
    case "canceled":
    case "unpaid":
    case "incomplete_expired":
      return {
        headline: "Subscription ended",
        detail: v.billingOk
          ? "You can keep using your account until your free period ends."
          : "Your account is read-only. Your gifts and investments are safe. Subscribe again to make changes.",
        tone: "warn",
        action: "subscribe",
      };
    case "none": {
      const until = formatDate(v.freeUntil);
      if (v.cardRequired) {
        return {
          headline: "Add your card to finish signing up",
          detail: until
            ? `Nothing is charged now. Your first payment is on ${until}, ${v.trialDays} days after you registered.`
            : "Nothing is charged now. Your first payment comes after your free months.",
          tone: "warn",
          action: "subscribe",
        };
      }
      if (v.billingOk) {
        return {
          headline: until ? `Free until ${until}` : "Subscription not started",
          detail: until
            ? "Add your card before then. It is checked now, nothing is charged until that date, and without it your account becomes read-only."
            : "You can subscribe any time.",
          tone: "info",
          action: "subscribe",
        };
      }
      return {
        headline: "Your free period has ended",
        detail: "Your account is read-only: you can sign in and see everything, but not invest, sell, redeem or make changes. Add a card to carry on.",
        tone: "warn",
        action: "subscribe",
      };
    }
    default:
      return { headline: "Checking your subscription", detail: "We're confirming the latest status with our payment provider.", tone: "info", action: "subscribe" };
  }
}

/**
 * The pause button: "ready" once out of the free trial, "locked" (shown but disabled, with the reason) before that
 * or while a payment is failing, "resume" when paused, and hidden when there is nothing to pause.
 */
export function pauseControl(v: Pick<SubscriptionView, "required" | "status" | "canPause" | "billingOk">): { state: "ready" | "locked" | "resume" | "hidden"; note: string | null } {
  if (!v.required) return { state: "hidden", note: null };
  if (v.status === "paused") return { state: "resume", note: null };
  if (v.canPause) return { state: "ready", note: null };
  if (v.status === "trialing" || (v.status === "none" && v.billingOk)) return { state: "locked", note: "You can pause once your free period has ended." };
  if (v.status === "past_due") return { state: "locked", note: "You can pause once the failed payment has gone through." };
  return { state: "hidden", note: null };
}

/** After sign-in: anyone the server says must sort out billing goes to the subscribe page first, then on to where they were headed. */
export function postLoginDestination(
  billingOk: boolean | undefined,
  destination: string,
  prompt: { billingPrompt?: boolean; alreadyPrompted?: boolean } = {},
): string {
  // Blocked: always. Still inside the free period: a gentle invitation to add a card, once per browser session.
  const send = billingOk === false || (prompt.billingPrompt === true && prompt.alreadyPrompted !== true);
  return send ? `/subscribe?then=${encodeURIComponent(destination)}` : destination;
}

/** True when an API error means "subscription needed" (HTTP 402 or its code). */
export function isSubscriptionError(e: unknown): boolean {
  if (typeof e !== "object" || e === null) return false;
  const err = e as { status?: unknown; code?: unknown };
  return err.status === 402 || err.code === "subscription.required";
}

export function checkoutErrorMessage(code: string | undefined): string {
  switch (code) {
    case "subscription.already_active":
      return "You already have a subscription. Use Manage card to change your card.";
    case "subscription.not_required":
      return "Your account type doesn't need a subscription.";
    case "billing.not_configured":
      return "Subscriptions aren't available just yet. Please try again soon.";
    default:
      return "We couldn't start checkout just now. Please try again.";
  }
}
