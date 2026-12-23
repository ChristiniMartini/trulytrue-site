// POST /api/payment-webhook — the only place an order becomes "paid". Signature-verified.
import site, { json, siteUrl, reading } from '../lib/site.mjs';
import { provider } from '../lib/payments/index.mjs';
import { getOrder, putOrder, setRef, findByRef } from '../lib/store.mjs';
import { customerConfirmation, ownerNotice } from '../lib/email.mjs';
import { token, sha256, etaFor } from '../lib/util.mjs';
import { addSubscriber } from '../lib/subscribers.mjs';

const mark = (o, status) => { o.status = status; o[`${status === 'in_progress' ? 'started' : status}At`] = new Date().toISOString(); o.history.push({ status, at: new Date().toISOString() }); };

export default async req => {
  const pay = provider();
  if (!pay) return json({ error: 'not configured' }, 503);
  let ev;
  try { ev = await pay.parseWebhook(req); } catch (e) { console.warn('webhook rejected:', e.message); return json({ error: 'invalid' }, 400); }
  if (!ev) return json({ ok: true, ignored: true });

  const id = ev.orderId || (ev.paymentRef && await findByRef(ev.paymentRef));
  const o = id && await getOrder(id);
  if (!o) return json({ ok: true, unknown: true });

  if (ev.type === 'paid' && o.status === 'new') {
    if (ev.amount != null && ev.amount !== o.amount) console.warn(`amount mismatch on ${o.id}: ${ev.amount} vs ${o.amount}`);
    mark(o, 'paid'); o.paymentRef = ev.paymentRef;
    // the delivery clock starts at payment, not at checkout
    { const e = etaFor(reading(o.reading) || site.readings.find(x => x.id === o.reading), new Date(), site.business.timezone); o.eta = e.text; o.due = e.due.toISOString(); }
    // fresh status link for the email (the original only lives in the customer's browser)
    const t = token(); o.tokenHash2 = sha256(t);
    await putOrder(o);
    if (ev.paymentRef) await setRef(ev.paymentRef, o.id);
    const r = reading(o.reading) || site.readings.find(x => x.id === o.reading);
    await customerConfirmation(o, r, `${siteUrl()}/thanks.html?order=${o.id}&t=${t}`);
    await ownerNotice(o, r);
    if (o.newsletter) await addSubscriber({ email: o.email, name: o.name, source: 'booking' }).catch(e => console.warn('newsletter add failed:', e.message));
  } else if (ev.type === 'expired' && o.status === 'new') {
    mark(o, 'expired'); await putOrder(o);
  } else if (ev.type === 'refunded' && o.status !== 'refunded') {
    mark(o, 'refunded'); await putOrder(o);
  }
  return json({ ok: true });
};
export const config = { path: '/api/payment-webhook' };
