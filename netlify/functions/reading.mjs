// GET /api/reading?order=…&t=…              the customer's delivered reading (private link from their email)
// GET /api/reading?order=…&t=…&kind=audio   the recording (byte ranges, so it plays and seeks in every browser)
// GET /api/reading?order=…&t=…&kind=photo   the spread photo
// The owner can preview a reading before sending it by signing in to the order area (no link needed).
import site, { json } from '../lib/site.mjs';
import { authed } from '../lib/auth.mjs';
import { getOrder } from '../lib/store.mjs';
import { linkOk, serveFile, expiresAt, keepDays } from '../lib/delivery.mjs';

export default async req => {
  const u = new URL(req.url), id = u.searchParams.get('order') || '', t = u.searchParams.get('t') || '', kind = u.searchParams.get('kind');
  const o = /^TT-[A-Z0-9]{8}$/.test(id) && await getOrder(id);
  const preview = !!o && authed(req);
  if (!o || !(preview || linkOk(o, t))) return json({ error: 'Not found' }, 404);
  if (['audio', 'photo', 'pdf'].includes(kind)) return serveFile(req, o, kind);

  const d = o.delivery || {}, r = site.readings.find(x => x.id === o.reading) || {};
  return json({
    preview: preview && !linkOk(o, t),
    id: o.id,
    name: String(o.name || '').trim().split(/\s+/)[0],
    reading: r.name || o.reading,
    format: r.format || '',
    question: o.question || '',
    text: d.text || '',
    note: d.note || '',
    audio: d.audio?.complete ? { size: d.audio.size, type: d.audio.type } : null,
    photo: d.photo ? { type: d.photo.type } : null,
    pdf: d.pdf?.complete ? { size: d.pdf.size, type: d.pdf.type } : null,
    sentAt: d.sentAt || null,
    availableUntil: (o.deliveredAt ? expiresAt(o.deliveredAt) : new Date(Date.now() + keepDays() * 864e5)).toISOString()
  });
};
export const config = { path: '/api/reading' };
