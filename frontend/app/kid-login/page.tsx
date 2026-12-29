"use client";

import { GGIcon } from "@/components/GGIcon";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { parseSession } from "@/lib/auth";

// A child's account is a normal GrowGift login under the hood — the login
// code is stored as their "email" and the PIN as their "password" (see
// Identity's User.RegisterChildLogin) — so this posts to the exact same
// /auth/login endpoint as the adult login page, just with kid-friendly
// labels and a shorter, numeric-only PIN field instead of a real password.
export default function KidLoginPage() {
  const router = useRouter();
  const [loginCode, setLoginCode] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in as a child? Go straight to the portfolio instead of
  // asking for the code and PIN again.
  useEffect(() => {
    if (parseSession()?.role === "child") router.replace("/kid");
  }, [router]);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.login({ email: loginCode, password: pin });
      if (parseSession()?.role !== "child") {
        // Someone typed a grown-up's credentials into the kids' form: don't
        // leave an adult session half-open on a page built for children.
        api.logout();
        setError("That isn't a child login. Grown-ups sign in from the main Log in page.");
        return;
      }
      router.push("/kid");
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 401
          ? "Oops! That code or PIN didn't match. Ask a grown-up to check it with you."
          : "Something went wrong. Let's try again!",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="kid-bg min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-md px-5 py-14 space-y-8">
        <div className="text-center space-y-3">
          <GGIcon name="piggy" badge className="kid-bob h-28 w-28" />
          <h1 className="font-display text-5xl font-bold">Hi there, money explorer!</h1>
          <p className="text-lg text-ink/75">Type your secret code and PIN to see your jars.</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="rounded-[2rem] border-4 border-kid-blue bg-white p-7 space-y-6 shadow-card"
        >
          <label className="block text-center">
            <span className="text-base font-extrabold text-kid-blue"><GGIcon name="key" /> Your login code</span>
            <input
              autoFocus
              inputMode="numeric"
              value={loginCode}
              onChange={(e) => setLoginCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              spellCheck={false}
              autoComplete="off"
              className="mt-2 w-full text-center font-mono text-4xl font-bold tracking-[0.25em] rounded-2xl bg-kid-sky/60 border-2 border-transparent focus:border-kid-blue py-4 outline-none"
              placeholder="000000"
              aria-label="Login code"
            />
          </label>
          <label className="block text-center">
            <span className="text-base font-extrabold text-kid-blue"><GGIcon name="lock" /> Your secret PIN</span>
            <div className="relative mt-2">
              <input
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                autoComplete="off"
                className="w-full text-center font-mono text-4xl font-bold tracking-[0.3em] rounded-2xl bg-kid-sun/50 border-2 border-transparent focus:border-kid-blue py-4 outline-none"
                placeholder="••••"
                aria-label="PIN"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? "Hide PIN" : "Show PIN"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-2xl"
              >
                <GGIcon name={showPin ? "eyeOff" : "eye"} className="h-7 w-7" />
              </button>
            </div>
          </label>

          {error && (
            <p role="alert" className="rounded-2xl bg-kid-coral px-4 py-3 text-center font-semibold text-ink">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!loginCode || !pin || busy}
            className="w-full rounded-full bg-kid-blue text-white py-4 text-xl font-extrabold hover:brightness-110 disabled:opacity-40 transition shadow-lift"
          >
            {busy ? "Checking…" : <>Let&apos;s go! <GGIcon name="rocket" /></>}
          </button>
        </form>

        <p className="text-center text-sm text-ink/70">
          Grown-up?{" "}
          <Link href="/login" className="font-semibold text-bronze hover:underline">
            Sign in here instead
          </Link>
        </p>
      </div>
    </div>
  );
}
