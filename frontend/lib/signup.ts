// Sign-up form rules, kept pure so they can be unit tested and reused by the mobile app.

export const MIN_PASSWORD_LENGTH = 12;
export const PASSWORD_HINT = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
export const MIN_AGE_YEARS = 18;

export type SignupFields = {
  firstName: string;
  familyName: string;
  email: string;
  phone: string;
  dateOfBirth: string; // yyyy-mm-dd
  password: string;
  /** The password typed a second time. */
  confirmPassword?: string;
};

export type SignupErrors = Partial<Record<keyof SignupFields, string>>;

export function ageOn(dateOfBirth: string, today: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dob = new Date(Date.UTC(y, mo - 1, d));
  if (dob.getUTCFullYear() !== y || dob.getUTCMonth() !== mo - 1 || dob.getUTCDate() !== d) return null; // e.g. 31 Feb
  let age = today.getUTCFullYear() - y;
  const hadBirthday =
    today.getUTCMonth() > mo - 1 || (today.getUTCMonth() === mo - 1 && today.getUTCDate() >= d);
  if (!hadBirthday) age -= 1;
  return age;
}

/** Same rule the server enforces on sign-up. */
export function isValidPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

export function isPlausiblePhone(phone: string): boolean {
  if (!/^[+\d][\d\s()-]*$/.test(phone.trim())) return false;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

export function validateSignup(f: SignupFields, today: Date = new Date()): SignupErrors {
  const e: SignupErrors = {};
  if (!f.firstName.trim()) e.firstName = "Enter your first name.";
  if (!f.familyName.trim()) e.familyName = "Enter your family name.";
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "Enter a valid email address.";
  if (!isPlausiblePhone(f.phone)) e.phone = "Enter a phone number we can reach you on.";
  const age = ageOn(f.dateOfBirth, today);
  if (age === null || age > 120) e.dateOfBirth = "Enter your date of birth.";
  else if (age < MIN_AGE_YEARS) e.dateOfBirth = `You must be ${MIN_AGE_YEARS} or older to create an account.`;
  if (!isValidPassword(f.password)) e.password = PASSWORD_HINT;
  if (f.confirmPassword !== undefined && f.confirmPassword !== f.password) e.confirmPassword = "The passwords don't match.";
  return e;
}
