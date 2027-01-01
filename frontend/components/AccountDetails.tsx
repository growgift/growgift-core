"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError, type Me, type PersonalDetails, type ShippingAddress } from "@/lib/api";
import { AddressFields, emptyAddress, isAddressComplete } from "@/components/AddressFields";
import { isValidPassword } from "@/lib/signup";
import { PasswordRule } from "@/components/PasswordRule";

const inputCls = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-2.5 text-sm focus:border-brand outline-none";
const saveCls = "rounded-full bg-brand text-white px-5 py-2 text-sm font-semibold hover:bg-brand-deep disabled:opacity-40 transition-colors";
const linkCls = "text-sm font-semibold text-bronze hover:underline";

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
}

function addressLines(a: ShippingAddress) {
  return [a.fullName, a.line1, a.line2, `${a.city} ${a.region} ${a.postalCode}`].filter(Boolean).join(", ");
}

/** The signed-in person's own details, delivery address and password. Not shown for a child's PIN login. */
export function AccountDetails({ view }: { view: "profile" | "password" }) {
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<"details" | "address" | null>(null);
  const [details, setDetails] = useState<PersonalDetails>({ firstName: "", familyName: "", phone: "", dateOfBirth: "" });
  const [address, setAddress] = useState<ShippingAddress>(emptyAddress());
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    api.me().then(setMe).catch(() => setFailed(true));
  }, []);

  // Leaving a section drops any half-finished edit and its messages.
  useEffect(() => {
    setEditing(null);
    setError(null);
    setNote(null);
    setCurrent("");
    setNext("");
    setConfirm("");
  }, [view]);

  function open(section: "details" | "address") {
    if (!me) return;
    setError(null);
    setNote(null);
    setDetails({ firstName: me.firstName ?? "", familyName: me.familyName ?? "", phone: me.phone ?? "", dateOfBirth: me.dateOfBirth ?? "" });
    setAddress(me.shippingAddress ?? emptyAddress());
    setEditing(section);
  }

  async function save(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setEditing(null);
      setNote(done);
      setCurrent("");
      setNext("");
      setConfirm("");
      api.me().then(setMe).catch(() => setFailed(true));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const rows: [string, string | null][] = me
    ? [
        ["First name", me.firstName],
        ["Family name", me.familyName],
        ["Email", me.email],
        ["Phone", me.phone],
        ["Date of birth", me.dateOfBirth ? formatDate(me.dateOfBirth) : null],
      ]
    : [];

  const buttons = (label: string, disabled = false) => (
    <div className="flex items-center gap-4">
      <button type="submit" disabled={busy || disabled} className={saveCls}>
        {busy ? "Saving…" : label}
      </button>
      <button type="button" onClick={() => setEditing(null)} className={linkCls}>
        Cancel
      </button>
    </div>
  );

  const passwordProblem = confirm && confirm !== next ? "The new passwords don't match." : null;

  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl font-semibold">{view === "password" ? "Reset password" : "Your details"}</h2>
      {note && <p role="status" className="rounded-xl bg-sand-soft px-4 py-3 text-sm">{note}</p>}
      {!me ? (
        failed ? <ErrorNote>Couldn&apos;t load your details.</ErrorNote> : <p className="text-sm text-ink/50">Loading…</p>
      ) : view === "profile" ? (
        <>
          <div className="ticket p-6 space-y-3">
            {editing === "details" ? (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(
                    () => api.updateDetails({ ...details, dateOfBirth: details.dateOfBirth || null }),
                    "Your details were saved.",
                  );
                }}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["firstName", "First name", "text", "given-name"],
                      ["familyName", "Family name", "text", "family-name"],
                      ["phone", "Phone", "tel", "tel"],
                      ["dateOfBirth", "Date of birth", "date", "bday"],
                    ] as const
                  ).map(([key, label, type, autoComplete]) => (
                    <label key={key} className="block">
                      <span className="text-sm font-bold">{label}</span>
                      <input
                        type={type}
                        autoComplete={autoComplete}
                        value={details[key] ?? ""}
                        onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
                        className={inputCls}
                      />
                    </label>
                  ))}
                </div>
                {error && <ErrorNote>{error}</ErrorNote>}
                {buttons("Save details")}
              </form>
            ) : (
              <>
                <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {rows.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-bold uppercase text-ink/50">{label}</dt>
                      <dd className={value ? "text-sm break-words" : "text-sm text-ink/50"}>{value ?? "Not provided"}</dd>
                    </div>
                  ))}
                </dl>
                <button type="button" onClick={() => open("details")} className={linkCls}>
                  Edit details
                </button>
              </>
            )}
          </div>

          <div className="ticket p-6 space-y-3">
            <h3 className="text-sm font-bold">Delivery address</h3>
            {editing === "address" ? (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(() => api.updateShippingAddress(address), "Your address was saved.");
                }}
              >
                <AddressFields value={address} onChange={setAddress} />
                {error && <ErrorNote>{error}</ErrorNote>}
                {buttons("Save address", !isAddressComplete(address))}
              </form>
            ) : (
              <>
                <p className={me.shippingAddress ? "text-sm" : "text-sm text-ink/50"}>
                  {me.shippingAddress ? addressLines(me.shippingAddress) : "Not provided"}
                </p>
                <button type="button" onClick={() => open("address")} className={linkCls}>
                  {me.shippingAddress ? "Edit address" : "Add address"}
                </button>
              </>
            )}
          </div>

        </>
      ) : (
        <form
          className="ticket p-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save(() => api.changePassword(current, next), "Your password was changed.");
          }}
        >
          {(
            [
              ["Current password", current, setCurrent, "current-password"],
              ["New password", next, setNext, "new-password"],
              ["Confirm new password", confirm, setConfirm, "new-password"],
            ] as const
          ).map(([label, value, set, autoComplete]) => (
            <label key={label} className="block max-w-sm">
              <span className="text-sm font-bold">{label}</span>
              <input type="password" autoComplete={autoComplete} value={value} onChange={(e) => set(e.target.value)} className={inputCls} />
              {label === "New password" && <PasswordRule password={next} />}
            </label>
          ))}
          {(error ?? passwordProblem) && <ErrorNote>{error ?? passwordProblem}</ErrorNote>}
          <button type="submit" disabled={busy || !current || !isValidPassword(next) || confirm !== next} className={saveCls}>
            {busy ? "Saving…" : "Change password"}
          </button>
          <p className="text-sm text-ink/60">
            Forgotten your current password?{" "}
            <Link href="/forgot-password" className={linkCls}>
              Email me a reset link
            </Link>
          </p>
        </form>
      )}
    </section>
  );
}
