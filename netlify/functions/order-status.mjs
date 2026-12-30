// GET /api/order-status?order=…&t=… — what the customer's confirmation page shows.
import { json } from '../lib/site.mjs';
import { getOrder } from '../lib/store.mjs';
import { sha256, safeEq } from '../lib/util.mjs';
export default async req => {
  const u = new URL(req.url), id = u.searchParams.get('order') || '', t = u.searchParams.get('t') || '';
  const o = /^TT-[A-Z0-9]{8}$/.test(id) && await getOrder(id);
  const h = sha256(t);
  if (!o || !(safeEq(h, o.tokenHash) || (o.tokenHash2 && safeEq(h, o.tokenHash2)))) return json({ error: 'Not found' }, 404);
  return json({ id: o.id, reading: o.reading, amount: o.amount, gift: !!o.gift, name: o.name, email: o.email, status: o.status, eta: o.eta });
};
export const config = { path: '/api/order-status' };
