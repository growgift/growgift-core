// Mobile number as two fields: a country code and the number. Saved as "+61412345678" (E.164), the only form the
// brokerage partner accepts.

export const COUNTRY_CODES = [
  { code: "+61", label: "Australia (+61)" },
  { code: "+64", label: "New Zealand (+64)" },
  { code: "+1", label: "US / Canada (+1)" },
  { code: "+44", label: "United Kingdom (+44)" },
  { code: "+353", label: "Ireland (+353)" },
  { code: "+91", label: "India (+91)" },
  { code: "+65", label: "Singapore (+65)" },
  { code: "+852", label: "Hong Kong (+852)" },
  { code: "+86", label: "China (+86)" },
  { code: "+81", label: "Japan (+81)" },
  { code: "+82", label: "South Korea (+82)" },
  { code: "+60", label: "Malaysia (+60)" },
  { code: "+63", label: "Philippines (+63)" },
  { code: "+62", label: "Indonesia (+62)" },
  { code: "+84", label: "Vietnam (+84)" },
  { code: "+971", label: "United Arab Emirates (+971)" },
  { code: "+27", label: "South Africa (+27)" },
  { code: "+49", label: "Germany (+49)" },
  { code: "+33", label: "France (+33)" },
] as const;

export const DEFAULT_CODE = "+61";

export type Phone = { code: string; number: string };

/** Splits a saved or half-typed value. A code that isn't in the list gives code "" so it gets chosen again. */
export function splitPhone(value: string): Phone {
  const typed = value.trimStart();
  if (!typed.startsWith("+")) return { code: DEFAULT_CODE, number: typed };
  // Longest first, so "+852..." isn't read as a shorter code.
  const match = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length).find((c) => typed.startsWith(c.code));
  if (!match) return { code: "", number: typed };
  return { code: match.code, number: typed.slice(match.code.length).trimStart() };
}

/** The value kept while typing: the number stays exactly as entered. */
export const draftPhone = ({ code, number }: Phone) => (code ? `${code} ${number}` : number);

/** Digits after the country code, without the leading 0 that is only dialled inside the country. */
const national = (number: string) => number.replace(/\D/g, "").replace(/^0/, "");

/** What is wrong with the number, or null when it can be saved. */
export function phoneProblem({ code, number }: Phone): string | null {
  if (!code) return "Choose the country code for your mobile number.";
  if (!number.trim()) return "Enter your mobile number.";
  if (!/^[\d\s().-]+$/.test(number.trim()))
    return "Enter the mobile number using digits only. The country code is chosen separately.";
  const digits = national(number);
  if (code === "+61")
    return /^4\d{8}$/.test(digits)
      ? null
      : "An Australian mobile number has 9 digits starting with 4, for example 412 345 678 (or 0412 345 678).";
  const length = code.length - 1 + digits.length;
  return digits.length >= 6 && length <= 15
    ? null
    : `That number isn't the right length for ${code}. Enter your mobile number without the country code.`;
}

export const toE164 = ({ code, number }: Phone) => code + national(number);
