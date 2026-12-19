// Private storage (Netlify Blobs). Nothing here is publicly readable.
import { getStore } from '@netlify/blobs';
const orders = () => getStore({ name: 'orders', consistency: 'strong' });
const audio = () => getStore({ name: 'voice-notes', consistency: 'strong' });
const index = () => getStore({ name: 'order-index', consistency: 'strong' });

export const getOrder = id => orders().get(id, { type: 'json' });
export const putOrder = o => orders().setJSON(o.id, o);
export async function listOrders() {
  const s = orders(), { blobs } = await s.list();
  const all = await Promise.all(blobs.map(b => s.get(b.key, { type: 'json' })));
  return all.filter(Boolean).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export const deleteOrder = id => orders().delete(id);

export const putAudio = (id, buf, type) => audio().set(id, buf, { metadata: { type } });
export const getAudio = id => audio().getWithMetadata(id, { type: 'arrayBuffer' });
export const deleteAudio = id => audio().delete(id);

export const setRef = (ref, id) => index().set(`ref:${ref}`, id);
export const findByRef = ref => index().get(`ref:${ref}`);

// very small rate limiter: n requests per window per key
export async function limited(key, n, windowSec) {
  const s = index(), k = `rl:${key}`, now = Date.now();
  const rec = (await s.get(k, { type: 'json' })) || { t: now, c: 0 };
  if (now - rec.t > windowSec * 1000) { rec.t = now; rec.c = 0; }
  rec.c++; await s.setJSON(k, rec);
  return rec.c > n;
}
