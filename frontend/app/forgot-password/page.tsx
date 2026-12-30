"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<"sent" | "unavailable" | "error" | null>(null);

  async function submit() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || busy) return;
    setBusy(true);
    setResult(null);
    try {
      setResult(await api.requestPasswordReset(email.trim()));
    } catch {
      setResult("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 pt-10 pb-16 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="font-display text-4xl font-semibold">Reset your password</h1>
        <p className="text-ink/70">Enter the email you signed up with and we&apos;ll send you a link to choose a new password.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="ticket p-6 space-y-4"
      >
        <label className="block">
          <span className="text-sm font-bold">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 focus:border-brand outline-none"
          />
        </label>

        {result === "sent" && (
          <p role="status" className="rounded-xl bg-sand-soft px-4 py-3 text-sm">
            If an account exists for that email, a reset link is on its way. It can take a few minutes to arrive.
          </p>
        )}
        {result === "unavailable" && (
          <p role="alert" className="rounded-xl bg-sand-soft px-4 py-3 text-sm">
            Password reset isn&apos;t switched on yet. Please contact GrowGift support and we&apos;ll help you get back in.
          </p>
        )}
        {result === "error" && (
          <ErrorNote>
            Something went wrong. Please try again.
          </ErrorNote>
        )}

        <button
          type="submit"
          disabled={!email || busy}
          className="w-full rounded-full bg-brand text-white py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition-colors"
        >
          {busy ? "Sending…" : "Send reset link"}
        </button>
      </form>

      <p className="text-center text-sm text-ink/60">
        <Link href="/login" className="font-semibold text-bronze hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
