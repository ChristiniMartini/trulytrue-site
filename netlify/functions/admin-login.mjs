// POST /api/admin/login { password } -> { token }
import { json } from '../lib/site.mjs';
import { login, adminReady } from '../lib/auth.mjs';
import { limited } from '../lib/store.mjs';
import { sha256 } from '../lib/util.mjs';
export default async (req, context) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!adminReady()) return json({ error: 'The order area isn’t set up yet. Add ADMIN_PASSWORD and SESSION_SECRET.' }, 503);
  if (await limited(`login:${sha256(context.ip || 'x')}`, 6, 900)) return json({ error: 'Too many attempts. Wait 15 minutes.' }, 429);
  const { password } = await req.json().catch(() => ({}));
  const t = login(password);
  await new Promise(r => setTimeout(r, 400));
  return t ? json({ token: t }) : json({ error: 'That passphrase didn’t match.' }, 401);
};
export const config = { path: '/api/admin/login' };
