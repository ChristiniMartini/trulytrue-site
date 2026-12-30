import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
export const sha256 = s => createHash('sha256').update(s).digest('hex');
export const token = (n = 24) => randomBytes(n).toString('base64url');
const A = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const orderId = () => 'TT-' + [...randomBytes(8)].map(b => A[b % A.length]).join('');
export const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export const hmac = (key, msg) => createHmac('sha256', key).update(msg).digest('hex');

// When a reading is due, from its "eta" in site.json. Returns { text, due }.
export function etaFor(r, from = new Date(), tz = 'America/Los_Angeles') {
  const e = r?.eta || { businessDays: [3, 5] };
  const day = { weekday: 'short', month: 'short', day: 'numeric', timeZone: tz };
  if (e.hours) {
    const d = new Date(from.getTime() + e.hours * 36e5);
    return { due: d, text: `by ${d.toLocaleDateString('en-US', day)}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz })}` };
  }
  const [min, max] = e.businessDays;
  const add = n => { const d = new Date(from); let k = 0; while (k < n) { d.setUTCDate(d.getUTCDate() + 1); const w = d.getUTCDay(); if (w && w !== 6) k++; } return d; };
  if (min === max) return { due: add(max), text: `by ${add(max).toLocaleDateString('en-US', day)}` };
  return { due: add(max), text: `${add(min).toLocaleDateString('en-US', day)} – ${add(max).toLocaleDateString('en-US', day)}` };
}

/* audio magic-byte check so the upload is what it claims to be */
export function audioKind(buf) {
  const b = new Uint8Array(buf.slice(0, 12)), s = (i, t) => String.fromCharCode(...b.slice(i, i + t.length)) === t;
  if (s(0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  if (s(4, 'ftyp')) return 'audio/mp4';
  if (s(0, 'RIFF') && s(8, 'WAVE')) return 'audio/wav';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'audio/webm';
  if (s(0, 'OggS')) return 'audio/ogg';
  return null;
}
