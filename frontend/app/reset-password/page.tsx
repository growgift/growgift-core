"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { isValidPassword } from "@/lib/signup";
import { PasswordRule } from "@/components/PasswordRule";

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  );
}

function ResetPassword() {
  const token = useSearchParams().get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!token || busy || !isValidPassword(password) || password !== confirm) return;
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword(token, password);
      api.clearSession(); // any earlier sign-in on this browser used the old password
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const problem = confirm && confirm !== password ? "The passwords don't match." : null;
  const inputCls = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand outline-none";

  return (
    <div className="mx-auto max-w-md px-5 pt-10 pb-16 space-y-6">
      <h1 className="font-display text-4xl font-semibold text-center">Choose a new password</h1>
      {done ? (
        <p role="status" className="rounded-xl bg-sand-soft px-4 py-3 text-sm text-center">
          Your password was changed. You can sign in with it now.
        </p>
      ) : !token ? (
        <p role="alert" className="rounded-xl bg-sand-soft px-4 py-3 text-sm text-center">
          This reset link is incomplete.{" "}
          <Link href="/forgot-password" className="font-semibold text-bronze hover:underline">
            Ask for a new one
          </Link>
          .
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="ticket p-6 space-y-4"
        >
          <label className="block">
            <span className="text-sm font-bold">New password</span>
            <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
            <PasswordRule password={password} />
          </label>
          <label className="block">
            <span className="text-sm font-bold">Confirm new password</span>
            <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputCls} />
          </label>
          {(error ?? problem) && <ErrorNote>{error ?? problem}</ErrorNote>}
          <button
            type="submit"
            disabled={busy || !isValidPassword(password) || confirm !== password}
            className="w-full rounded-full bg-brand text-white py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition-colors"
          >
            {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
      )}
      <p className="text-center text-sm text-ink/60">
        <Link href="/login" className="font-semibold text-bronze hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
