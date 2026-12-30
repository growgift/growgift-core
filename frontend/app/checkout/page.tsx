"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError, type ShippingAddress } from "@/lib/api";
import { parseSession } from "@/lib/auth";
import { CertificatePreview } from "@/components/CertificatePreview";
import { AddressFields, emptyAddress, isAddressComplete } from "@/components/AddressFields";
import { loadDraft, saveDraft, type GiftDraft } from "@/lib/giftDraft";
import { CURRENCY, GIFT_BOX, giftBreakdown } from "@/lib/giftPricing";
import { fingerprintOf, getAttempt, rememberOrder } from "@/lib/orderAttempt";

// One gift, one checkout: who it is for, the message, where the box goes, sign-in if needed, and payment.
export default function CheckoutPage() {
  const [draft, setDraft] = useState<GiftDraft | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [address, setAddress] = useState<ShippingAddress | null>(null);
  const [addressDraft, setAddressDraft] = useState<ShippingAddress>(emptyAddress());
  const [editingAddress, setEditingAddress] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(loadDraft());
    setSignedIn(!!parseSession());
    setLoaded(true);
  }, []);

  const physical = draft?.deliveryMethod === "Physical";

  // Suggest the buyer's own name as the "from" name, once.
  useEffect(() => {
    if (!signedIn) return;
    api
      .me()
      .then((me) => {
        const name = me.shippingAddress?.fullName;
        if (name) setDraft((d) => (d && d.giverName === undefined ? { ...d, giverName: name.slice(0, 60) } : d));
      })
      .catch(() => {});
  }, [signedIn]);

  // Once signed in, load the saved delivery address (if any) so it only has to be typed once.
  useEffect(() => {
    if (!signedIn || !physical) return;
    api
      .me()
      .then((me) => {
        if (me.shippingAddress) {
          setAddress(me.shippingAddress);
          setAddressDraft(me.shippingAddress);
        } else {
          let prefill: { firstName?: string; familyName?: string; phone?: string } = {};
          try {
            prefill = JSON.parse(sessionStorage.getItem("gg_signup_prefill") ?? "{}");
          } catch {
            /* optional */
          }
          setAddressDraft((a) => ({
            ...a,
            fullName: a.fullName || [prefill.firstName, prefill.familyName].filter(Boolean).join(" "),
            phone: a.phone || prefill.phone || "",
          }));
          setEditingAddress(true);
        }
      })
      .catch(() => setEditingAddress(true));
  }, [signedIn, physical]);

  function update(patch: Partial<GiftDraft>) {
    setDraft((d) => {
      if (!d) return d;
      const next = { ...d, ...patch };
      saveDraft(next);
      return next;
    });
  }

  if (!loaded) return null;

  if (!draft) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-4xl font-semibold">Nothing to check out yet</h1>
        <p className="text-ink/70">Start by choosing a gift.</p>
        <Link href="/gift/new" className="inline-block rounded-full bg-brand text-white px-8 py-3 font-semibold hover:bg-brand-deep transition">
          Buy a Gift
        </Link>
      </div>
    );
  }

  const recipientName = draft.recipientName ?? "";
  const recipientEmail = draft.recipientEmail ?? "";
  const message = draft.message ?? "";
  const giverName = draft.giverName ?? "";
  const emailOk = /^\S+@\S+\.\S+$/.test(recipientEmail.trim());
  const detailsOk = recipientName.trim().length > 0 && (physical || emailOk);
  // Postage is only added once a delivery address is known (saved, or complete and about to be saved by Pay).
  const addressKnown = !!address || isAddressComplete(addressDraft);
  const b = giftBreakdown(draft.deliveryMethod, draft.amount, physical && signedIn && addressKnown);
  // Comment 19: Pay never stays greyed out just because "Save address" wasn't pressed. A complete address is saved by Pay itself.
  const addressReady = !physical || (editingAddress ? isAddressComplete(addressDraft) : !!address);
  const inputCls = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand outline-none";

  async function saveAddress() {
    setError(null);
    try {
      await api.updateShippingAddress(addressDraft);
      setAddress(addressDraft);
      setEditingAddress(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save that address. Please try again.");
    }
  }

  async function pay() {
    if (!draft || busy || !detailsOk || !addressReady) return;
    setBusy(true);
    setError(null);
    try {
      if (physical && editingAddress) {
        await api.updateShippingAddress(addressDraft);
        setAddress(addressDraft);
        setEditingAddress(false);
      }
      // A retry (failed payment start, refresh, double click) reuses the order already created for these exact
      // details instead of creating another. Only the payment session is requested again.
      const boxSku = physical ? GIFT_BOX.sku : null;
      const fp = fingerprintOf({
        symbol: draft.symbol,
        amount: draft.amount,
        method: draft.deliveryMethod,
        recipientName: recipientName.trim(),
        recipientEmail: physical ? null : recipientEmail.trim(),
        message: message.trim(),
        giverName: giverName.trim(),
        boxSku,
      });
      let attempt = getAttempt(sessionStorage, fp, () => crypto.randomUUID());
      if (!attempt.orderId) {
        const order = await api.createGiftOrder({
          symbol: draft.symbol,
          amount: draft.amount,
          currency: CURRENCY,
          recipientName: recipientName.trim(),
          message: message.trim(),
          giverName: giverName.trim(),
          deliveryMethod: draft.deliveryMethod,
          boxSku: boxSku ?? undefined,
          recipientEmail: physical ? undefined : recipientEmail.trim(),
          idempotencyKey: attempt.idempotencyKey,
        });
        attempt = rememberOrder(sessionStorage, attempt, order.id);
      }
      const url = await api.createMultiOrderCheckoutSession([attempt.orderId!]);
      window.location.href = url;
      // No setBusy(false) on the happy path: the browser is navigating to Stripe.
    } catch (e) {
      if (e instanceof ApiError && e.message.toLowerCase().includes("shipping address")) {
        setEditingAddress(true);
        setError("Add a delivery address below so we know where to send the box.");
      } else {
        setError(e instanceof ApiError ? e.message : "Something went wrong. Nothing was charged.");
      }
      setBusy(false);
    }
  }

  const priceBox = (
    <>
  <dl className="rounded-2xl border-[1.5px] border-ink bg-white divide-y divide-ink/10 text-sm">
  {physical ? (
    <div className="flex justify-between px-5 py-2.5">
      <dt>Gift box (includes ${Math.min(draft.amount, 20)} of {draft.companyName} shares)</dt>
      <dd className="font-mono">${b.bundle.toFixed(2)}</dd>
    </div>
  ) : (
    <div className="flex justify-between px-5 py-2.5">
      <dt>Digital gift: {draft.companyName} shares</dt>
      <dd className="font-mono">${b.shares.toFixed(2)}</dd>
    </div>
  )}
  {b.extraShares > 0 && (
    <div className="flex justify-between px-5 py-2.5">
      <dt>Additional shares</dt>
      <dd className="font-mono">${b.extraShares.toFixed(2)}</dd>
    </div>
  )}
  {(b.fee > 0 || !physical) && (
    <div className="flex justify-between px-5 py-2.5">
      <dt>{physical ? "Postage (standard delivery)" : "Service fee"}</dt>
      <dd className="font-mono">${b.fee.toFixed(2)}</dd>
    </div>
  )}
  <div className="flex justify-between px-5 py-2.5 font-bold">
    <dt>Total</dt>
    <dd className="font-mono">${b.total.toFixed(2)} {CURRENCY}</dd>
  </div>
</dl>
{physical && b.fee === 0 && <p className="-mt-3 text-xs text-ink/55">Postage is added once you enter the delivery address.</p>}
    </>
  );

  return (
    <div className="mx-auto max-w-5xl px-5 pt-4 pb-14 grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <div className="min-w-0 space-y-6">
      <div>
        <Link href="/gift/new" className="text-sm font-semibold text-ink/60 hover:text-ink">
          ← Change my gift
        </Link>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold">Who is it for?</h2>
        <label className="block">
          <span className="text-sm font-bold">Recipient&apos;s name</span>
          <input value={recipientName} onChange={(e) => update({ recipientName: e.target.value })} maxLength={60} className={inputCls} placeholder="Maya" />
        </label>
        {!physical && (
          <label className="block">
            <span className="text-sm font-bold">Recipient&apos;s email</span>
            <input type="email" value={recipientEmail} onChange={(e) => update({ recipientEmail: e.target.value })} className={inputCls} placeholder="maya@example.com" />
            <span className="text-xs text-ink/50">Their redemption code goes straight here. Please double-check it.</span>
          </label>
        )}
        <label className="block">
          <span className="text-sm font-bold">Your name (Printed as Giver on the share certificate)</span>
          <input value={giverName} onChange={(e) => update({ giverName: e.target.value })} maxLength={60} className={inputCls} placeholder="Grandpa Joe" />
        </label>
        <label className="block">
          <span className="text-sm font-bold">Gift message {physical ? "(printed on the greeting card)" : "(included in the email)"}</span>
          <textarea value={message} onChange={(e) => update({ message: e.target.value })} maxLength={140} rows={2} className={inputCls} placeholder="Happy birthday! You now own a piece of a company you love." />
        </label>
      </section>

      {!signedIn ? (
        <section className="rounded-2xl border-[1.5px] border-ink bg-white p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold">Sign in to pay</h2>
          <p className="text-sm text-ink/70">Your gift stays exactly as it is. Sign in or create an account and you&apos;ll land right back here.</p>
          <div className="flex gap-3">
            <Link href="/login?then=/checkout" className="rounded-full bg-brand text-white px-6 py-2.5 font-semibold hover:bg-brand-deep transition">
              Sign in
            </Link>
            <Link href="/signup?then=/checkout" className="rounded-full border-[1.5px] border-ink px-6 py-2.5 font-semibold hover:bg-sand-soft transition">
              Create an account
            </Link>
          </div>
        </section>
      ) : (
        <>
                {physical && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold">Where should we send the box?</h2>
                {address && !editingAddress && (
                  <button onClick={() => setEditingAddress(true)} className="text-sm font-bold text-bronze hover:underline">
                    Change
                  </button>
                )}
              </div>
              {!editingAddress && address && (
                <p className="rounded-2xl border-[1.5px] border-ink/20 bg-white p-4 text-sm">
                  {address.fullName}
                  <br />
                  {address.line1}
                  {address.line2 ? `, ${address.line2}` : ""}
                  <br />
                  {address.city} {address.region} {address.postalCode}
                </p>
              )}
              {editingAddress && (
                <div className="space-y-4 rounded-2xl border-[1.5px] border-ink/20 bg-white p-4">
                  <AddressFields value={addressDraft} onChange={setAddressDraft} />
                  <div className="flex gap-3">
                    <button
                      onClick={saveAddress}
                      disabled={!isAddressComplete(addressDraft)}
                      className="rounded-full bg-brand text-white px-5 py-2 text-sm font-semibold disabled:opacity-40 hover:bg-brand-deep transition"
                    >
                      Save address
                    </button>
                    {address && (
                      <button
                        onClick={() => {
                          setAddressDraft(address);
                          setEditingAddress(false);
                        }}
                        className="rounded-full border-[1.5px] border-ink px-5 py-2 text-sm font-semibold hover:bg-sand-soft transition"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {error && (
            <ErrorNote>
              {error}
            </ErrorNote>
          )}
          {priceBox}
          <button
            onClick={pay}
            disabled={busy || !detailsOk || !addressReady}
            className="w-full rounded-full bg-brand text-white py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition-colors"
          >
            {busy ? "Taking you to secure payment…" : `Pay securely with Stripe, $${b.total.toFixed(2)} ${CURRENCY}`}
          </button>
          {!detailsOk && <p className="text-xs text-ink/50 text-center">Add the recipient&apos;s {physical ? "name" : "name and email"} to continue.</p>}
        </>
      )}
      {!signedIn && priceBox}
      <p className="text-xs text-ink/50 text-center">Payment is taken on Stripe&apos;s secure page. Card details never touch GrowGift.</p>
      </div>
      <aside className="lg:sticky lg:top-24">
        <CertificatePreview giver={giverName} receiver={recipientName} amount={draft.amount} company={draft.companyName} symbol={draft.symbol} />
      </aside>
    </div>
  );
}
