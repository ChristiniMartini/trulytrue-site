import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

process.env.STRIPE_SECRET_KEY = 'sk_test_x';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
process.env.PAYMENT_PROVIDER = 'stripe';
process.env.ADMIN_PASSWORD = 'a-long-test-passphrase';
process.env.SESSION_SECRET = 'x'.repeat(40);

const { validateOrder } = await import('../netlify/lib/validate.mjs');
const { audioKind, etaFor, orderId } = await import('../netlify/lib/util.mjs');
const stripe = await import('../netlify/lib/payments/stripe.mjs');
const { provider } = await import('../netlify/lib/payments/index.mjs');
const auth = await import('../netlify/lib/auth.mjs');
const { weekStart } = await import('../netlify/lib/capacity.mjs');

const good = { reading: 'clarity', name: 'Sam', email: 'Sam@Example.com', question: 'What am I not seeing about this move?', consentScope: 'yes', consentPrivacy: 'yes' };

test('valid order passes and normalises email', () => {
  const v = validateOrder(good);
  assert.ok(v.ok); assert.equal(v.value.email, 'sam@example.com'); assert.equal(v.value.reading.price, 3500);
});
test('disabled or unknown reading is refused (price comes from server)', () => {
  assert.equal(validateOrder({ ...good, reading: 'together' }).ok, false);
  assert.equal(validateOrder({ ...good, reading: 'nope' }).ok, false);
});
test('missing consent, bad email, empty question refused', () => {
  assert.ok(validateOrder({ ...good, consentScope: '' }).errors.consent);
  assert.ok(validateOrder({ ...good, email: 'x@y' }).errors.email);
  assert.ok(validateOrder({ ...good, question: '' }).errors.question);
  assert.ok(validateOrder({ ...good, question: '', hasVoice: true }).ok);
  assert.ok(validateOrder({ ...good, question: 'a'.repeat(900) }).errors.question);
});
test('audio sniffing', () => {
  assert.equal(audioKind(new TextEncoder().encode('ID3\x03....').buffer), 'audio/mpeg');
  assert.equal(audioKind(Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0]).buffer), 'audio/webm');
  assert.equal(audioKind(new TextEncoder().encode('<html>hello').buffer), null);
});
test('order ids and eta', () => {
  assert.match(orderId(), /^TT-[A-Z0-9]{8}$/);
  // Friday 18 Dec 2026 -> Wed 23 – Fri 25
  // Friday 18 Dec 2026, 12:00 PM Pacific
  const t = new Date('2026-12-18T20:00:00Z');
  assert.equal(etaFor({ eta: { businessDays: [3, 5] } }, t).text, 'Wed, Dec 23 – Fri, Dec 25');
  const h = etaFor({ eta: { hours: 48 } }, t);
  assert.equal(h.text, 'by Sun, Dec 20, 12:00 PM'); assert.equal(h.due.toISOString(), '2026-12-20T20:00:00.000Z');
});
test('week starts Monday midnight in owner time zone', () => {
  const s = weekStart(new Date('2026-12-18T20:00:00Z'), 'America/Los_Angeles');
  assert.equal(s.toISOString(), '2026-12-14T08:00:00.000Z');
});
test('provider is selected only with keys', () => { assert.equal(provider(), stripe); });

const signed = (body, secret = 'whsec_test', t = Math.floor(Date.now() / 1000)) =>
  new Request('https://x/api/payment-webhook', { method: 'POST', body, headers: { 'stripe-signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}` } });

test('stripe webhook: valid signature parses paid event', async () => {
  const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id: 'cs_1', payment_status: 'paid', payment_intent: 'pi_1', amount_total: 3500, metadata: { order_id: 'TT-ABCDEFGH' } } } });
  const ev = await stripe.parseWebhook(signed(body));
  assert.deepEqual(ev, { type: 'paid', orderId: 'TT-ABCDEFGH', ref: 'cs_1', paymentRef: 'pi_1', amount: 3500 });
});
test('stripe webhook: forged or stale signature rejected', async () => {
  const body = '{"type":"checkout.session.completed"}';
  await assert.rejects(stripe.parseWebhook(signed(body, 'wrong')));
  await assert.rejects(stripe.parseWebhook(signed(body, 'whsec_test', 1000)));
});
test('admin token', () => {
  assert.equal(auth.login('wrong'), null);
  const t = auth.login('a-long-test-passphrase');
  assert.ok(auth.authed(new Request('https://x', { headers: { authorization: `Bearer ${t}` } })));
  assert.equal(auth.authed(new Request('https://x', { headers: { authorization: `Bearer ${t}x` } })), false);
});
