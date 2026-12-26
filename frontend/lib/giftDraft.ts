"use client";

// The single gift being built. There is deliberately no cart: one gift, one delivery address, one payment.

import type { GiftMethod } from "./giftPricing";

export type GiftDraft = {
  deliveryMethod: GiftMethod;
  symbol: string;
  companyName: string;
  amount: number;
  /** Filled in on the checkout page; kept so signing in or reloading doesn't lose them. */
  recipientName?: string;
  recipientEmail?: string;
  message?: string;
  giverName?: string;
};

const KEY = "growgift_gift_draft";

export function loadDraft(): GiftDraft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if ((d.deliveryMethod !== "Physical" && d.deliveryMethod !== "Email") || !d.symbol || typeof d.amount !== "number") return null;
    return d as GiftDraft;
  } catch {
    return null;
  }
}

export function saveDraft(d: GiftDraft) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* storage unavailable: the user will simply be asked to start the gift again */
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
