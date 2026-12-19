// GET /api/admin/audio?id=… — streams a private voice note to the signed-in owner only.
import { json } from '../lib/site.mjs';
import { authed } from '../lib/auth.mjs';
import { getAudio } from '../lib/store.mjs';
export default async req => {
  if (!authed(req)) return json({ error: 'Please sign in.' }, 401);
  const id = new URL(req.url).searchParams.get('id') || '';
  const a = /^TT-[A-Z0-9]{8}$/.test(id) && await getAudio(id);
  if (!a) return json({ error: 'Not found' }, 404);
  return new Response(a.data, { headers: { 'content-type': a.metadata?.type || 'application/octet-stream', 'cache-control': 'no-store', 'content-disposition': 'inline' } });
};
export const config = { path: '/api/admin/audio' };
