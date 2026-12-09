// Stops a retry (failed payment start, refresh, double click) from creating a second order.
// One attempt = one idempotency key and, once the server has created the order, its id. While the
// order details are unchanged we reuse that order and only ask for a fresh payment session.

export type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
export type Attempt = { fingerprint: string; idempotencyKey: string; orderId: string | null };

const KEY = "gg_order_attempt";

export function fingerprintOf(parts: Record<string, string | number | null | undefined>): string {
  return JSON.stringify(Object.keys(parts).sort().map((k) => [k, parts[k] ?? null]));
}

export function getAttempt(store: Store, fingerprint: string, newKey: () => string): Attempt {
  try {
    const raw = store.getItem(KEY);
    if (raw) {
      const a = JSON.parse(raw) as Attempt;
      if (a.fingerprint === fingerprint && a.idempotencyKey) return a;
    }
  } catch {
    /* fall through to a fresh attempt */
  }
  const fresh: Attempt = { fingerprint, idempotencyKey: newKey(), orderId: null };
  try { store.setItem(KEY, JSON.stringify(fresh)); } catch { /* ignore */ }
  return fresh;
}

export function rememberOrder(store: Store, attempt: Attempt, orderId: string): Attempt {
  const next = { ...attempt, orderId };
  try { store.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export function clearAttempt(store: Store) {
  try { store.removeItem(KEY); } catch { /* ignore */ }
}
