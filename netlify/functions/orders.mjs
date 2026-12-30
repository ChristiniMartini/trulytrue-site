// POST /api/orders — validates the booking, stores it privately, and opens hosted checkout.
import site, { env, json, siteUrl } from '../lib/site.mjs';
import { validateOrder } from '../lib/validate.mjs';
import { provider } from '../lib/payments/index.mjs';
import { capacity } from '../lib/capacity.mjs';
import { putOrder, putAudio, limited } from '../lib/store.mjs';
import { orderId, token, sha256, audioKind, etaFor } from '../lib/util.mjs';
import { checkCode, redeemCode } from '../lib/codes.mjs';
import { customerConfirmation, ownerNotice } from '../lib/email.mjs';
import { addSubscriber } from '../lib/subscribers.mjs';

const POLICY_VERSION = '2026-12-draft';

export default async (req, context) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const pay = provider();
  if (!pay || !site.business.bookingOpen) return json({ error: 'Booking is not open yet. Nothing has been charged.' }, 503);

  const ip = context.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown';
  if (await limited(`order:${sha256(ip)}`, 8, 3600)) return json({ error: 'Too many attempts. Please try again later.' }, 429);

  let f;
  try { f = await req.formData(); } catch { return json({ error: 'Invalid form.' }, 400); }
  const field = k => (typeof f.get(k) === 'string' ? f.get(k) : '');

  // spam: hidden field filled, or form completed impossibly fast
  if (field('website') || Number(field('elapsed')) < 4000) return json({ error: 'Please try again.' }, 400);

  if (env('TURNSTILE_SECRET')) {
    const v = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: new URLSearchParams({ secret: env('TURNSTILE_SECRET'), response: field('cf-turnstile-response'), remoteip: ip })
    }).then(r => r.json()).catch(() => ({}));
    if (!v.success) return json({ error: 'Please complete the spam check and try again.' }, 400);
  }

  // voice note: optional, size and type limited, checked by content not just name
  const file = f.get('voice');
  let voice = null;
  if (file && typeof file === 'object' && file.size) {
    if (file.size > site.form.voiceNoteMaxMB * 1024 * 1024) return json({ error: `Voice notes must be under ${site.form.voiceNoteMaxMB} MB.` }, 413);
    const buf = await file.arrayBuffer(), kind = audioKind(buf);
    if (!kind) return json({ error: 'That voice note format isn’t supported.' }, 415);
    voice = { buf, kind };
  }

  const v = validateOrder({
    reading: field('reading'), name: field('name'), email: field('email'), question: field('question'),
    consentScope: field('consentScope'), consentPrivacy: field('consentPrivacy'), hasVoice: !!voice
  });
  if (!v.ok) return json({ error: Object.values(v.errors)[0], errors: v.errors }, 422);

  const cap = await capacity();
  if (cap.remaining <= 0) return json({ error: `This week’s readings are taken. Booking reopens ${cap.reopens}. Nothing has been charged.` }, 409);

  let gift = null;
  if (field('code')) {
    const c = await checkCode(field('code'), v.value.reading.id);
    if (!c.ok) return json({ error: c.error }, 422);
    gift = c.rec;
  }

  const now = new Date(), t = token(), r = v.value.reading;
  const order = {
    id: orderId(), tokenHash: sha256(t),
    reading: r.id, amount: r.price, currency: site.business.currency,
    name: v.value.name, email: v.value.email, question: v.value.question,
    hasVoice: !!voice, voiceType: voice?.kind || null,
    status: 'new', createdAt: now.toISOString(), ...(({ text, due }) => ({ eta: text, due: due.toISOString() }))(etaFor(r, now, site.business.timezone)),
    consent: { scope: true, privacy: true, at: now.toISOString(), policyVersion: POLICY_VERSION },
    newsletter: field('newsletter') === 'yes',
    history: [{ status: 'new', at: now.toISOString() }]
  };
  if (voice) await putAudio(order.id, voice.buf, voice.kind);

  if (gift) {
    Object.assign(order, { amount: 0, gift: gift.code, giftLabel: gift.label || '', status: 'paid', paidAt: now.toISOString() });
    order.history.push({ status: 'paid', at: now.toISOString(), by: `code ${gift.code}` });
    await putOrder(order);
    await redeemCode(gift.code, order);
    const link = `${siteUrl()}/thanks.html?order=${order.id}&t=${t}`;
    await customerConfirmation(order, r, link).catch(e => console.warn('confirmation failed:', e.message));
    await ownerNotice(order, r).catch(e => console.warn('owner notice failed:', e.message));
    if (order.newsletter) await addSubscriber({ email: order.email, name: order.name, source: 'booking' }).catch(() => {});
    return json({ next: link });
  }

  try {
    const base = siteUrl();
    const s = await pay.createCheckout({
      order, reading: r,
      successUrl: `${base}/thanks.html?order=${order.id}&t=${t}`,
      cancelUrl: `${base}/book.html#${r.id}`
    });
    order.checkoutRef = s.ref;
    await putOrder(order);
    return json({ checkoutUrl: s.url });
  } catch (e) {
    console.error(e);
    return json({ error: 'Checkout is unavailable right now. Nothing has been charged. Please try again shortly.' }, 502);
  }
};
export const config = { path: '/api/orders' };
