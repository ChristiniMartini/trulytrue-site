// /api/admin/codes — owner only. GET list, POST {reading,label} create, DELETE {code} remove an unused code.
import { json } from '../lib/site.mjs';
import { authed } from '../lib/auth.mjs';
import { listCodes, createCode, deleteCode, getCode } from '../lib/codes.mjs';
export default async req => {
  if (!authed(req)) return json({ error: 'Please sign in.' }, 401);
  if (req.method === 'GET') return json(await listCodes());
  const b = await req.json().catch(() => ({}));
  if (req.method === 'POST') { try { return json(await createCode(b)); } catch (e) { return json({ error: e.message }, 400); } }
  if (req.method === 'DELETE') {
    const rec = await getCode(b.code);
    if (!rec) return json({ error: 'Not found' }, 404);
    if (rec.usedAt) return json({ error: 'Used codes stay on record.' }, 409);
    await deleteCode(b.code); return json({ ok: true });
  }
  return json({ error: 'Method not allowed' }, 405);
};
export const config = { path: '/api/admin/codes' };
