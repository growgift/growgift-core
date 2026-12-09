// Defence in depth: never show an API key (or a fragment of one) in the UI, whatever a service sent back.
export function scrubSecrets(message: string): string {
  return String(message).replace(/\b(?:sk|rk|pk|whsec)_[A-Za-z0-9_*]*/g, "[hidden]");
}
