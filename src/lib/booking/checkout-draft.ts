/** The parts of a saved checkout that decide whether it can still be resumed. */
export type StoredCheckout = {
  owner?: string;
  date?: string;
  uploaded?: boolean;
  reservationId?: string;
  checkout?: { checkoutId?: string; expiresAt?: string };
};

/**
 * A saved checkout resumes while its hold runs, or after it ends once a screenshot may already exist.
 * An expired hold with no proof left nothing to recover, so the customer starts clean instead.
 */
export function resumableCheckout<T extends StoredCheckout>(value: T | null | undefined, now = Date.now()): T | null {
  if (!value?.owner || !value.checkout?.checkoutId || !value.date) return null;
  return Date.parse(value.checkout.expiresAt ?? "") > now || Boolean(value.uploaded) || Boolean(value.reservationId) ? value : null;
}
