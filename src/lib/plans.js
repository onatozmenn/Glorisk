/**
 * What Glorisk sells, and where the checkout lives.
 *
 * The checkout URL is configuration, not code: a deployment sets the
 * VITE_CHECKOUT_* variables once a payment provider exists. Until then
 * checkoutUrl returns null and the interface says so instead of pretending a
 * purchase is possible. No card data ever touches this static site.
 */

export const PLANS = [
  { id: 'map', price: 0 },
  { id: 'report', price: 29 },
  // Institutional pricing is negotiated, so it has no number to publish.
  { id: 'institutional', price: null },
];

/** Checkout link for a paid plan, or null when the deployment has none. */
export function checkoutUrl(planId, env = import.meta.env) {
  const plan = PLANS.find((entry) => entry.id === planId);
  // Only the free plan is excluded; a negotiated plan (price null) can still be paid.
  if (!plan || plan.price === 0) return null;
  const value = env?.[`VITE_CHECKOUT_${planId.toUpperCase()}`];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** Contact address for negotiated plans, or null when not configured. */
export function contactAddress(env = import.meta.env) {
  const value = env?.VITE_CONTACT_EMAIL;
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}
