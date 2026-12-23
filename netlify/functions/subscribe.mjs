// POST /api/subscribe {email, website} — join the "Truly True Things" list. Public, rate-limited.
import { json } from '../lib/site.mjs';
import { limited } from '../lib/store.mjs';
import { sha256 } from '../lib/util.mjs';
import { addSubscriber, EMAIL_RE } from '../lib/subscribers.mjs';
export default async (req, context) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown';
  if (await limited(`sub:${sha256(ip)}`, 5, 3600)) return json({ error: 'Too many tries. Please try again later.' }, 429);
  const b = await req.json().catch(() => ({}));
  if (b.website) return json({ ok: true }); // honeypot: quietly ignore bots
  const email = String(b.email || '').trim();
  if (!EMAIL_RE.test(email)) return json({ error: 'Please check your email address.' }, 422);
  await addSubscriber({ email, source: 'footer' });
  return json({ ok: true });
};
export const config = { path: '/api/subscribe' };
