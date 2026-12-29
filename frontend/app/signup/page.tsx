"use client";

import { BrandIcon } from "@/components/BrandIcon";
import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { hasPending } from "@/lib/redemption";
import { buildLoginUrl, isRedeemPath, resolvePostAuthDestination, safeInternalPath } from "@/lib/redirects";
import { validateSignup, PASSWORD_HINT, MIN_PASSWORD_LENGTH } from "@/lib/signup";

// One short form for everyone. Whether the person is sending or receiving a gift, they start with the same
// basic details; anything extra (a delivery address, an identity check) is asked for later, when it is needed.
// A link that already knows the person's purpose (?persona=recipient|parent, from the redeem and family
// flows) keeps that role; everyone else starts as a buyer.
type Role = "buyer" | "recipient" | "parent";

export default function SignupPage() {
  return (
    <Suspense>
      <Signup />
    </Suspense>
  );
}

function Signup() {
  const router = useRouter();
  const params = useSearchParams();
  const then = safeInternalPath(params.get("then"), "/");

  const urlPersona = params.get("persona");
  const role: Role = urlPersona === "recipient" || urlPersona === "parent" ? urlPersona : "buyer";

  const [firstName, setFirstName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ verificationSkipped: boolean; emailSent: boolean } | null>(null);

  const errors = validateSignup({ firstName, familyName, email, phone, dateOfBirth, password, confirmPassword });
  const valid = Object.keys(errors).length === 0;

  async function submit() {
    setTouched(true);
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.register({
        email: email.trim(),
        password,
        role,
        firstName: firstName.trim(),
        familyName: familyName.trim(),
        phone: phone.trim(),
        dateOfBirth,
      });
      // Remember name and phone for this browser session only, to pre-fill the delivery address at checkout.
      try {
        sessionStorage.setItem("gg_signup_prefill", JSON.stringify({ firstName: firstName.trim(), familyName: familyName.trim(), phone: phone.trim() }));
      } catch {
        /* optional convenience */
      }
      // Deliberately NOT signing in automatically: the person confirms the account by signing in themselves
      // on the next screen, then continues to wherever they were headed. Clear any token left over from an
      // earlier session so they really do start signed out.
      api.clearSession();
      setDone({ verificationSkipped: created.verificationSkipped ?? false, emailSent: created.emailSent ?? true });
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? "An account with this email already exists. Try signing in instead."
          : e instanceof ApiError
            ? e.message
            : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  // ---------- Success screen ----------
  if (done) {
    // Precedence (see lib/redirects.ts): an explicit destination (e.g. the
    // gift being redeemed, the cart) wins, then a still-valid pending
    // redemption, and only then the role default — which for a recipient or
    // parent signing up directly is the identity check. Broker onboarding is
    // never inserted ahead of a gift the user came here to redeem.
    const roleDefault =
      role === "buyer" ? "/gift/new" : `/kyc?then=${encodeURIComponent(role === "parent" ? "/family" : "/redeem")}`;
    const continueHref = resolvePostAuthDestination({
      then,
      hasPendingRedemption: hasPending(),
      fallback: roleDefault,
    });

    return (
      <div className="mx-auto max-w-xl px-5 py-20 text-center space-y-6">
        <BrandIcon />
        <h1 className="font-display text-5xl font-semibold">Account created!</h1>
        <p className="text-ink/70 max-w-md mx-auto">
          {done.emailSent ? (
            <>
              We&apos;ve sent a verification link to <span className="font-semibold text-ink">{email}</span>.
              Click it to confirm it&apos;s really you.
            </>
          ) : done.verificationSkipped ? (
            <>Email verification is skipped in development, so your account is ready.</>
          ) : (
            <>We couldn&apos;t send a verification email to {email} just now — you can still sign in.</>
          )}{" "}
          Now sign in with your new account to continue
          {then.startsWith("/checkout") ? " to finish your gift" : isRedeemPath(then) ? " and get back to your gift" : ""}.
          {role !== "buyer" && " Your first 90 days are free."}
        </p>
        <button
          onClick={() => router.push(buildLoginUrl(continueHref))}
          className="rounded-full bg-brand text-white px-8 py-3 font-semibold hover:bg-brand-deep transition"
        >
          Sign in to continue
        </button>
      </div>
    );
  }

  // ---------- Single-page form ----------
  const fieldErr = (k: keyof typeof errors) => (touched && errors[k] ? <p className="text-xs text-red-700 mt-1">{errors[k]}</p> : null);
  const inputCls = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-2.5 focus:border-brand outline-none";

  return (
    <div className="mx-auto max-w-xl px-5 pt-6 pb-12 space-y-5">
      <div className="text-center space-y-1">
        <h1 className="font-display text-4xl font-semibold">Create your account, it&apos;s quick</h1>
        {role !== "buyer" && (
          <p className="text-sm text-ink/70">
            {isRedeemPath(then)
              ? "Two minutes now, then you'll go straight back to your gift."
              : "Two minutes now. We'll ask you to verify your identity right after, since you'll be holding real shares."}
          </p>
        )}
      </div>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="ticket p-6 space-y-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm font-bold">First name</span>
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" maxLength={60} className={inputCls} />
            {fieldErr("firstName")}
          </label>
          <label className="block">
            <span className="text-sm font-bold">Family name</span>
            <input value={familyName} onChange={(e) => setFamilyName(e.target.value)} autoComplete="family-name" maxLength={60} className={inputCls} />
            {fieldErr("familyName")}
          </label>
        </div>
        <label className="block">
          <span className="text-sm font-bold">Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={inputCls} placeholder="you@example.com" />
          {fieldErr("email")}
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-bold">Phone</span>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" className={inputCls} placeholder="04xx xxx xxx" />
            {fieldErr("phone")}
          </label>
          <label className="block">
            <span className="text-sm font-bold">Date of birth</span>
            <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} autoComplete="bday" className={inputCls} />
            {fieldErr("dateOfBirth")}
          </label>
        </div>
        <label className="block">
          <span className="text-sm font-bold">Password</span>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              className={`${inputCls} pr-16`}
              placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-bronze hover:underline"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {fieldErr("password") ?? <p className="text-xs text-ink/50 mt-1">{PASSWORD_HINT}</p>}
        </label>
        <label className="block">
          <span className="text-sm font-bold">Repeat password</span>
          <input
            type={showPassword ? "text" : "password"}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            className={inputCls}
          />
          {/* Said as soon as they differ, not only after pressing Create account. */}
          {(touched || confirmPassword.length >= password.length) && confirmPassword && errors.confirmPassword ? (
            <p className="text-xs text-red-700 mt-1">{errors.confirmPassword}</p>
          ) : (
            !confirmPassword && fieldErr("confirmPassword")
          )}
        </label>

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-brand text-white py-3 font-semibold hover:bg-brand-deep disabled:opacity-40 transition-colors"
        >
          {busy ? "Creating account…" : "Create account"}
        </button>

        {role !== "buyer" && (
          <p className="text-xs text-ink/50 text-center">
            Next step after this: a one-time identity check (about 2 minutes with photo ID), required by law before you can own securities.
          </p>
        )}
      </form>

      <p className="text-center text-sm text-ink/60">
        Already have an account?{" "}
        <Link href={buildLoginUrl(then)} className="font-semibold text-bronze hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
