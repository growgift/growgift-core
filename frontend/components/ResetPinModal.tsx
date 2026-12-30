"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Modal } from "@/components/FamilyModals";

export function ResetPinModal({ child, onClose }: { child: { id: string; name: string; loginCode: string | null }; onClose: () => void }) {
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputCls = "mt-1 w-full rounded-xl border-[1.5px] border-ink/20 bg-white px-4 py-3 font-mono text-xl tracking-[0.3em] focus:border-brand outline-none";

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.resetChildPin(child.id, pin);
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't change the PIN. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`New PIN for ${child.name}`} onClose={onClose}>
      {done ? (
        <p role="status" className="rounded-xl bg-sand-soft px-4 py-3 text-sm">
          The PIN was changed. {child.name} signs in with login code <span className="font-mono font-semibold">{child.loginCode}</span> and the new PIN.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-3"
        >
          {(
            [
              ["New PIN (4–6 digits)", pin, setPin],
              ["Type it again", confirm, setConfirm],
            ] as const
          ).map(([label, value, set]) => (
            <label key={label} className="block">
              <span className="text-sm font-bold">{label}</span>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                value={value}
                onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className={inputCls}
              />
            </label>
          ))}
          {(error ?? (confirm.length >= pin.length && confirm && confirm !== pin ? "The PINs don't match." : null)) && (
            <ErrorNote>{error ?? "The PINs don't match."}</ErrorNote>
          )}
          <button
            type="submit"
            disabled={busy || pin.length < 4 || pin !== confirm}
            className="w-full rounded-full bg-brand text-white py-3 font-semibold hover:bg-brand-deep disabled:opacity-40"
          >
            {busy ? "Saving…" : "Set new PIN"}
          </button>
        </form>
      )}
    </Modal>
  );
}
