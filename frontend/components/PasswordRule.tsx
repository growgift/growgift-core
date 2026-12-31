import { PASSWORD_HINT, isValidPassword } from "@/lib/signup";
import { GGIcon } from "@/components/GGIcon";

/** The same password condition sign-up states, shown under a new-password box and ticked once it is met. */
export function PasswordRule({ password }: { password: string }) {
  const met = isValidPassword(password);
  return (
    <span className={`mt-1 block text-xs ${met ? "font-bold text-bronze" : password ? "font-bold text-red-700" : "text-ink/60"}`}>
      {met && <GGIcon name="check" />} {PASSWORD_HINT}
    </span>
  );
}
