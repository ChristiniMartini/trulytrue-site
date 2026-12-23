// /api/admin/orders — owner only.
//   GET               list (no question text)
//   GET ?id=          one order, with question
//   PATCH {id,status} change status: paid, in_progress, delivered, refunded
//   DELETE {id}       remove the question and voice note now (keeps the order record)
import { json } from '../lib/site.mjs';
import { authed } from '../lib/auth.mjs';
import { listOrders, getOrder, putOrder, deleteAudio } from '../lib/store.mjs';
import { publicDelivery } from '../lib/delivery.mjs';
const STATUSES = ['new', 'paid', 'in_progress', 'delivered', 'refunded', 'expired'];
const summary = ({ question, tokenHash, tokenHash2, delivery, ...o }) => ({ ...o, hasQuestion: !!question, sent: !!delivery?.sentAt });
const strip = ({ tokenHash, tokenHash2, delivery, ...o }) => ({ ...o, delivery: publicDelivery(delivery) || null });

export default async req => {
  if (!authed(req)) return json({ error: 'Please sign in.' }, 401);
  const u = new URL(req.url);
  if (req.method === 'GET') {
    const id = u.searchParams.get('id');
    if (id) { const o = await getOrder(id); return o ? json(strip(o)) : json({ error: 'Not found' }, 404); }
    return json((await listOrders()).map(summary));
  }
  const body = await req.json().catch(() => ({}));
  const o = body.id && await getOrder(body.id);
  if (!o) return json({ error: 'Not found' }, 404);
  if (req.method === 'PATCH') {
    if (!STATUSES.includes(body.status)) return json({ error: 'Unknown status' }, 400);
    const at = new Date().toISOString();
    o.status = body.status; o.history.push({ status: body.status, at, by: 'owner' });
    if (body.status === 'delivered') o.deliveredAt = at;
    if (body.status === 'refunded') o.refundedAt = at;
    if (typeof body.note === 'string') o.note = body.note.slice(0, 2000);
    await putOrder(o); return json(strip(o));
  }
  if (req.method === 'DELETE') {
    if (o.hasVoice) await deleteAudio(o.id);
    o.question = ''; o.hasVoice = false; o.purgedAt = new Date().toISOString();
    o.history.push({ status: 'personal content deleted', at: o.purgedAt, by: 'owner' });
    await putOrder(o); return json(strip(o));
  }
  return json({ error: 'Method not allowed' }, 405);
};
export const config = { path: '/api/admin/orders' };
