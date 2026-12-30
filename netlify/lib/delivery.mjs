// Delivered readings: the recording, spread photo and written text the customer opens from a private link.
// Files are stored in pieces so uploads and playback stay under Netlify's per-request size limit.
import { getStore } from '@netlify/blobs';
import site from './site.mjs';
import { sha256, safeEq, token } from './util.mjs';

export const CHUNK = 3 * 1024 * 1024;           // bytes per stored piece (and per streamed response)
export const MAX_AUDIO = 200 * 1024 * 1024;      // about three hours of voice memo
export const MAX_PHOTO = CHUNK;
export const MAX_PDF = 60 * 1024 * 1024;                  // the order area shrinks photos before upload
const files = () => getStore({ name: 'deliveries', consistency: 'strong' });

export const keepDays = () => site.retention.deleteReadingDaysAfterDelivery || 90;
export const expiresAt = deliveredAt => new Date(new Date(deliveredAt).getTime() + keepDays() * 864e5);

/* ---------- private link ---------- */
export function newLink(o) {
  const t = token();
  o.delivery.tokenHash = sha256(t);
  return t;
}
export const linkOk = (o, t) => !!(o?.delivery?.tokenHash && t && safeEq(sha256(t), o.delivery.tokenHash) && expiresAt(o.deliveredAt) > new Date());

/* ---------- storage ---------- */
const key = (id, kind, i = 0) => `${id}/${kind}/${i}`;
export const putPiece = (id, kind, i, buf) => files().set(key(id, kind, i), buf);
export const getPiece = (id, kind, i) => files().get(key(id, kind, i), { type: 'arrayBuffer' });
export async function deleteFiles(id, kind) {
  const s = files(), { blobs } = await s.list({ prefix: kind ? `${id}/${kind}/` : `${id}/` });
  await Promise.all(blobs.map(b => s.delete(b.key)));
}

/* ---------- byte ranges ----------
   Browsers ask audio for pieces ("bytes=0-" or "bytes=1000-1999"). We answer with at most one piece's worth,
   which every browser handles: it simply asks again for the next part. */
export function parseRange(header, size, max = CHUNK) {
  let start = 0, end = size - 1, partial = false;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (m) {
    partial = true;
    if (m[1] === '' && m[2] !== '') { start = Math.max(0, size - Number(m[2])); }      // last N bytes
    else { start = Number(m[1] || 0); if (m[2] !== '') end = Math.min(Number(m[2]), size - 1); }
    if (start >= size || start > end) return { invalid: true };
  }
  if (end - start + 1 > max) { end = start + max - 1; partial = true; }
  return { start, end, partial: partial || end < size - 1 };
}

// Reads bytes [start, end] across stored pieces.
export async function readRange(id, kind, meta, start, end) {
  const first = Math.floor(start / meta.chunk), last = Math.floor(end / meta.chunk);
  const parts = await Promise.all(Array.from({ length: last - first + 1 }, (_, k) => getPiece(id, kind, first + k)));
  if (parts.some(p => !p)) return null;
  const all = new Uint8Array(parts.reduce((n, p) => n + p.byteLength, 0));
  let off = 0; for (const p of parts) { all.set(new Uint8Array(p), off); off += p.byteLength; }
  const from = start - first * meta.chunk;
  return all.slice(from, from + (end - start + 1));
}

export async function serveFile(req, o, kind) {
  const meta = o.delivery?.[kind];
  if (!meta?.size) return new Response('Not found', { status: 404 });
  const r = parseRange(req.headers.get('range'), meta.size);
  const base = { 'content-type': meta.type, 'accept-ranges': 'bytes', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' };
  if (r.invalid) return new Response(null, { status: 416, headers: { ...base, 'content-range': `bytes */${meta.size}` } });
  const body = await readRange(o.id, kind, meta, r.start, r.end);
  if (!body) return new Response('Not found', { status: 404 });
  return new Response(body, {
    status: r.partial ? 206 : 200,
    headers: { ...base, 'content-length': String(body.byteLength), ...(r.partial ? { 'content-range': `bytes ${r.start}-${r.end}/${meta.size}` } : {}) }
  });
}

/* ---------- images ---------- */
export const isPdf = buf => String.fromCharCode(...new Uint8Array(buf.slice(0, 5))) === '%PDF-';

export function imageKind(buf) {
  const b = new Uint8Array(buf.slice(0, 12));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

// What a reading needs before it can be sent.
export function readyToSend(o, reading) {
  const d = o.delivery || {}, recorded = /record/i.test(reading?.format || '');
  const missing = [];
  if (recorded && !d.audio?.complete) missing.push('the recording');
  if (!recorded && !String(d.text || '').trim() && !d.pdf?.complete) missing.push('the written reading or its PDF');
  return { ok: !missing.length, missing, recorded };
}

// What the order area may see (never the link token).
export const publicDelivery = d => d && ({
  text: d.text || '', note: d.note || '', sentAt: d.sentAt || null,
  audio: d.audio ? { size: d.audio.size, type: d.audio.type, complete: !!d.audio.complete, name: d.audio.name || '' } : null,
  photo: d.photo ? { size: d.photo.size, type: d.photo.type } : null,
  pdf: d.pdf ? { size: d.pdf.size, type: d.pdf.type, complete: !!d.pdf.complete, name: d.pdf.name || '' } : null
});
