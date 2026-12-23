// /api/admin/subscribers — owner only.
//   GET               { count, list }
//   GET ?format=csv   CSV download
//   DELETE {email}    remove someone (for unsubscribe requests)
import { json } from '../lib/site.mjs';
import { authed } from '../lib/auth.mjs';
import { listSubscribers, removeSubscriber, toCsv } from '../lib/subscribers.mjs';
export default async req => {
  if (!authed(req)) return json({ error: 'Please sign in.' }, 401);
  if (req.method === 'GET') {
    const list = await listSubscribers();
    if (new URL(req.url).searchParams.get('format') === 'csv')
      return new Response(toCsv(list), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="truly-true-things.csv"', 'cache-control': 'no-store' } });
    return json({ count: list.length, list });
  }
  if (req.method === 'DELETE') { const b = await req.json().catch(() => ({})); if (!b.email) return json({ error: 'No email given.' }, 400); await removeSubscriber(b.email); return json({ ok: true }); }
  return json({ error: 'Method not allowed' }, 405);
};
export const config = { path: '/api/admin/subscribers' };
