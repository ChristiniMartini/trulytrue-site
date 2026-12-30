// POST /api/code — checks a free reading code before booking. Does not use it up.
import { json } from '../lib/site.mjs';
import { checkCode } from '../lib/codes.mjs';
import { limited } from '../lib/store.mjs';
import { sha256 } from '../lib/util.mjs';
export default async (req, context) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const ip = context.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown';
  if (await limited(`code:${sha256(ip)}`, 15, 3600)) return json({ error: 'Too many tries. Please try again later.' }, 429);
  const b = await req.json().catch(() => ({}));
  const r = await checkCode(b.code, b.reading);
  return r.ok ? json({ ok: true, reading: r.rec.reading }) : json({ ok: false, error: r.error, reading: r.reading }, 200);
};
export const config = { path: '/api/code' };
