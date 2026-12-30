// Stripe Checkout (hosted page). Card details never touch this site.
import { env } from '../site.mjs';
import { hmac, safeEq } from '../util.mjs';
const API = 'https://api.stripe.com/v1';
export const ready = () => !!(env('STRIPE_SECRET_KEY') && env('STRIPE_WEBHOOK_SECRET'));

export async function createCheckout({ order, reading, successUrl, cancelUrl }) {
  const p = new URLSearchParams({
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': order.currency,
    'line_items[0][price_data][unit_amount]': String(order.amount),
    'line_items[0][price_data][product_data][name]': `${reading.name} (tarot reading)`,
    'line_items[0][price_data][product_data][description]': `${reading.format}. Delivered in ${reading.turnaround.replace(/^up/i, 'up')}.`,
    customer_email: order.email,
    client_reference_id: order.id,
    'metadata[order_id]': order.id,
    'payment_intent_data[metadata][order_id]': order.id,
    success_url: successUrl,
    cancel_url: cancelUrl,
    expires_at: String(Math.floor(Date.now() / 1000) + 30 * 60)
  });
  const r = await fetch(`${API}/checkout/sessions`, {
    method: 'POST', body: p,
    headers: { authorization: `Bearer ${env('STRIPE_SECRET_KEY')}`, 'content-type': 'application/x-www-form-urlencoded', 'idempotency-key': order.id }
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Stripe: ${j.error?.message || r.status}`);
  return { url: j.url, ref: j.id };
}

export async function parseWebhook(req) {
  const body = await req.text(), sig = req.headers.get('stripe-signature') || '';
  const parts = Object.fromEntries(sig.split(',').map(x => x.split('=')));
  const t = Number(parts.t), v1s = sig.split(',').filter(x => x.startsWith('v1=')).map(x => x.slice(3));
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) throw new Error('stale or missing signature');
  const expected = hmac(env('STRIPE_WEBHOOK_SECRET'), `${t}.${body}`);
  if (!v1s.some(v => safeEq(v, expected))) throw new Error('bad signature');
  const ev = JSON.parse(body), o = ev.data?.object || {};
  if (ev.type === 'checkout.session.completed' && o.payment_status === 'paid')
    return { type: 'paid', orderId: o.metadata?.order_id, ref: o.id, paymentRef: o.payment_intent, amount: o.amount_total };
  if (ev.type === 'checkout.session.async_payment_succeeded')
    return { type: 'paid', orderId: o.metadata?.order_id, ref: o.id, paymentRef: o.payment_intent, amount: o.amount_total };
  if (ev.type === 'checkout.session.expired')
    return { type: 'expired', orderId: o.metadata?.order_id, ref: o.id };
  if (ev.type === 'charge.refunded' && o.refunded)
    return { type: 'refunded', paymentRef: o.payment_intent, ref: o.id };
  return null;
}
