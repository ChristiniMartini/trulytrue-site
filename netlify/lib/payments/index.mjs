// Payment providers are swappable. Each adapter exports:
//   ready()                              -> true when its keys are set
//   createCheckout({ order, reading, successUrl, cancelUrl }) -> { url, ref }
//   parseWebhook(request)                -> { type: 'paid'|'expired'|'refunded', orderId?, ref, paymentRef? } | null
// To switch provider, add an adapter beside stripe.mjs and set PAYMENT_PROVIDER.
import { env } from '../site.mjs';
import * as stripe from './stripe.mjs';
const providers = { stripe };
export function provider() {
  const p = providers[env('PAYMENT_PROVIDER').toLowerCase()];
  return p && p.ready() ? p : null;
}
