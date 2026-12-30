// Free reading codes. Created by the owner in the order area, each works once.
import { getStore } from '@netlify/blobs';
import { randomBytes } from 'node:crypto';
import { reading } from './site.mjs';
const store = () => getStore({ name: 'codes', consistency: 'strong' });
const A = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const normalize = c => { const k = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^FRIEND/, ''); return k ? `FRIEND-${k}`.slice(0, 20) : ''; };
const newCode = () => 'FRIEND-' + [...randomBytes(6)].map(b => A[b % A.length]).join('');

export async function createCode({ reading: r = 'any', label = '' } = {}) {
  if (r !== 'any' && !reading(r)) throw new Error('Unknown reading');
  const s = store(); let code;
  do code = newCode(); while (await s.get(code));
  const rec = { code, reading: r, label: String(label).trim().slice(0, 80), createdAt: new Date().toISOString() };
  await s.setJSON(code, rec); return rec;
}
export async function listCodes() {
  const s = store(), { blobs } = await s.list();
  const all = await Promise.all(blobs.map(b => s.get(b.key, { type: 'json' })));
  return all.filter(Boolean).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export const getCode = c => store().get(normalize(c), { type: 'json' });
export const deleteCode = c => store().delete(normalize(c));

// Returns { ok, rec } or { ok:false, error } for this reading.
export async function checkCode(c, readingId) {
  const rec = normalize(c) && await getCode(c);
  if (!rec) return { ok: false, error: 'That code isn’t quite right. Please check it and try again.' };
  if (rec.usedAt) return { ok: false, error: 'That code has already been used.' };
  if (rec.reading !== 'any' && readingId && rec.reading !== readingId) return { ok: false, error: `That code is for ${reading(rec.reading)?.name || 'a different reading'}.`, reading: rec.reading };
  return { ok: true, rec };
}
export async function redeemCode(c, order) {
  const rec = await getCode(c); if (!rec) return;
  Object.assign(rec, { usedAt: new Date().toISOString(), orderId: order.id, usedBy: order.name });
  await store().setJSON(rec.code, rec);
}
