// /api/admin/delivery — owner only. Prepares and sends a finished reading.
//   PATCH {id, text, note}                        save the written reading and a personal note
//   PUT   ?id=&kind=photo  (image bytes)          spread photo (the order area shrinks it first)
//   PUT   ?id=&kind=audio&part=&parts=&size=      one piece of the recording, in order
//   DELETE ?id=&kind=audio|photo                  remove a file
//   PUT   ?id=&kind=pdf&part=&parts=&size=        one piece of the finished reading PDF
//   GET   ?id=&kind=audio|photo|pdf                   play or view it (supports byte ranges)
//   POST  {id}                                    send: create the private link, email it, mark delivered
import site, { json, reading as readingFor, siteUrl } from '../lib/site.mjs';
import { authed } from '../lib/auth.mjs';
import { getOrder, putOrder } from '../lib/store.mjs';
import { audioKind } from '../lib/util.mjs';
import { CHUNK, MAX_AUDIO, MAX_PHOTO, MAX_PDF, isPdf, putPiece, deleteFiles, serveFile, imageKind, readyToSend, newLink, expiresAt, publicDelivery } from '../lib/delivery.mjs';
import { readingReady } from '../lib/email.mjs';

const okId = id => /^TT-[A-Z0-9]{8}$/.test(id || '');
const anyReading = id => site.readings.find(r => r.id === id);

export default async req => {
  if (!authed(req)) return json({ error: 'Please sign in.' }, 401);
  const u = new URL(req.url), q = k => u.searchParams.get(k) || '';
  const id = req.method === 'PATCH' || req.method === 'POST' ? null : q('id');
  const body = id === null ? await req.json().catch(() => ({})) : null;
  const oid = id ?? body.id;
  if (!okId(oid)) return json({ error: 'Not found' }, 404);
  const o = await getOrder(oid);
  if (!o) return json({ error: 'Not found' }, 404);
  o.delivery ||= {};
  const kind = q('kind');

  if (req.method === 'GET') {
    if (['audio', 'photo', 'pdf'].includes(kind)) return serveFile(req, o, kind);
    return json(publicDelivery(o.delivery));
  }

  if (req.method === 'PATCH') {
    if (typeof body.text === 'string') o.delivery.text = body.text.slice(0, 20000);
    if (typeof body.note === 'string') o.delivery.note = body.note.slice(0, 2000);
    await putOrder(o); return json(publicDelivery(o.delivery));
  }

  if (req.method === 'PUT') {
    const buf = await req.arrayBuffer();
    if (kind === 'photo') {
      const type = imageKind(buf);
      if (!type) return json({ error: 'Please choose a JPEG, PNG or WebP photo.' }, 400);
      if (buf.byteLength > MAX_PHOTO) return json({ error: 'That photo is too large.' }, 413);
      await deleteFiles(o.id, 'photo'); await putPiece(o.id, 'photo', 0, buf);
      o.delivery.photo = { type, size: buf.byteLength, chunk: CHUNK };
      await putOrder(o); return json(publicDelivery(o.delivery));
    }
    if (kind === 'audio' || kind === 'pdf') {
      const part = Number(q('part')), parts = Number(q('parts')), size = Number(q('size'));
      if (!Number.isInteger(part) || !Number.isInteger(parts) || part < 0 || part >= parts || !(size > 0)) return json({ error: 'Bad upload.' }, 400);
      if (size > (kind === 'pdf' ? MAX_PDF : MAX_AUDIO)) return json({ error: kind === 'pdf' ? 'That PDF is too large. Please keep it under 60 MB.' : 'That recording is too long. Please keep it under about three hours.' }, 413);
      if (parts !== Math.ceil(size / CHUNK)) return json({ error: 'Bad upload.' }, 400);
      const expected = part < parts - 1 ? CHUNK : size - CHUNK * (parts - 1);
      if (buf.byteLength !== expected) return json({ error: 'Part of the upload went missing. Please try again.' }, 400);
      if (part === 0) {
        const type = kind === 'pdf' ? (isPdf(buf) ? 'application/pdf' : null) : audioKind(buf);
        if (!type) return json({ error: kind === 'pdf' ? 'Please choose a PDF file.' : 'Please choose an audio file (M4A, MP3, WAV or similar).' }, 400);
        await deleteFiles(o.id, kind);
        o.delivery[kind] = { type, size, chunk: CHUNK, parts, received: 0, complete: false, name: q('name').slice(0, 120) };
      } else if (!o.delivery[kind] || o.delivery[kind].size !== size || o.delivery[kind].received !== part) {
        return json({ error: 'The upload got out of step. Please start it again.' }, 409);
      }
      await putPiece(o.id, kind, part, buf);
      o.delivery[kind].received = part + 1;
      o.delivery[kind].complete = part + 1 === parts;
      await putOrder(o); return json(publicDelivery(o.delivery));
    }
    return json({ error: 'Unknown file.' }, 400);
  }

  if (req.method === 'DELETE') {
    if (!['audio', 'photo', 'pdf'].includes(kind)) return json({ error: 'Unknown file.' }, 400);
    await deleteFiles(o.id, kind); delete o.delivery[kind];
    await putOrder(o); return json(publicDelivery(o.delivery));
  }

  if (req.method === 'POST') {
    if (!['paid', 'in_progress', 'delivered'].includes(o.status)) return json({ error: 'Only paid orders can be delivered.' }, 400);
    const r = readingFor(o.reading) || anyReading(o.reading);
    const check = readyToSend(o, r);
    if (!check.ok) return json({ error: `Please add ${check.missing.join(' and ')} first.` }, 400);
    const at = new Date().toISOString();
    const t = newLink(o);
    o.deliveredAt ||= at;
    o.delivery.sentAt = at;
    if (o.status !== 'delivered') { o.status = 'delivered'; o.history.push({ status: 'delivered', at, by: 'owner' }); }
    o.history.push({ status: 'reading sent', at, by: 'owner' });
    await putOrder(o);
    const link = `${siteUrl()}/reading.html?order=${encodeURIComponent(o.id)}&t=${encodeURIComponent(t)}`;
    const mail = await readingReady(o, r, link, expiresAt(o.deliveredAt));
    return json({ ...publicDelivery(o.delivery), emailed: mail.sent, link });
  }
  return json({ error: 'Method not allowed' }, 405);
};
export const config = { path: '/api/admin/delivery' };
