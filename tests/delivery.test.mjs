import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.SITE_URL = 'https://trulytrue.com';
const { parseRange, imageKind, readyToSend, linkOk, newLink, expiresAt, CHUNK, publicDelivery } = await import('../netlify/lib/delivery.mjs');
const { readingReadyHtml } = await import('../netlify/lib/email.mjs');

test('byte ranges: whole, open-ended, suffix, capped, invalid', () => {
  assert.deepEqual(parseRange(null, 1000), { start: 0, end: 999, partial: false });
  assert.deepEqual(parseRange('bytes=0-1', 1000), { start: 0, end: 1, partial: true });
  assert.deepEqual(parseRange('bytes=500-', 1000), { start: 500, end: 999, partial: true });
  assert.deepEqual(parseRange('bytes=-100', 1000), { start: 900, end: 999, partial: true });
  assert.deepEqual(parseRange('bytes=0-', 10 * CHUNK), { start: 0, end: CHUNK - 1, partial: true });
  assert.deepEqual(parseRange(null, 10 * CHUNK), { start: 0, end: CHUNK - 1, partial: true });
  assert.ok(parseRange('bytes=1000-', 1000).invalid);
  assert.deepEqual(parseRange('bytes=10-99999', 1000), { start: 10, end: 999, partial: true });
});
test('image sniffing', () => {
  assert.equal(imageKind(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]).buffer), 'image/jpeg');
  assert.equal(imageKind(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0]).buffer), 'image/png');
  assert.equal(imageKind(new TextEncoder().encode('<svg onload=x>').buffer), null);
});
test('what each reading needs before sending', () => {
  const rec = { format: 'Recorded reading' }, wr = { format: 'Written reading' };
  assert.equal(readyToSend({ delivery: {} }, rec).ok, false);
  assert.equal(readyToSend({ delivery: { audio: { complete: false } } }, rec).ok, false);
  assert.equal(readyToSend({ delivery: { audio: { complete: true } } }, rec).ok, true);
  assert.equal(readyToSend({ delivery: { text: '  ' } }, wr).ok, false);
  assert.equal(readyToSend({ delivery: { text: 'The Star…' } }, wr).ok, true);
});
test('private link: right token works, wrong or expired does not, token never exposed', () => {
  const o = { deliveredAt: new Date().toISOString(), delivery: {} };
  const t = newLink(o);
  assert.ok(linkOk(o, t)); assert.equal(linkOk(o, t + 'x'), false); assert.equal(linkOk(o, ''), false);
  assert.equal(linkOk({ ...o, deliveredAt: new Date(Date.now() - 91 * 864e5).toISOString() }, t), false);
  assert.ok(expiresAt(o.deliveredAt) > new Date(Date.now() + 89 * 864e5));
  assert.equal(JSON.stringify(publicDelivery(o.delivery)).includes(o.delivery.tokenHash), false);
});
test('reading-ready email escapes names and links the private page', () => {
  const html = readingReadyHtml({ id: 'TT-ABCDEFGH', name: '<b>Sam</b> Lee', delivery: { photo: {} } }, { name: 'A Deeper Look', format: 'Recorded reading' }, 'https://trulytrue.com/reading.html?order=TT-ABCDEFGH&t=abc', new Date('2027-03-22T12:00:00Z'));
  assert.ok(html.includes('Hi &lt;b&gt;Sam&lt;/b&gt;,'));
  assert.ok(html.includes('reading.html?order=TT-ABCDEFGH&amp;t=abc'));
  assert.ok(html.includes('March 22, 2027') && html.includes('A photo of your spread') && html.includes('download the recording'));
});

import { toCsv, EMAIL_RE, keyFor } from '../netlify/lib/subscribers.mjs';
test('mailing list csv is safe and quoted', () => {
  const csv = toCsv([{ email: 'a@b.co', name: '=HYPERLINK("x")', source: 'footer', at: '2026-12-23T00:00:00Z' }, { email: 'c@d.co', name: 'Ann, Jr', source: 'booking', at: 'x' }]);
  assert.ok(csv.startsWith('email,first_name,source,signed_up\n'));
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(csv.includes('"Ann, Jr"'));
  assert.ok(EMAIL_RE.test('x@y.com') && !EMAIL_RE.test('nope'));
  assert.equal(keyFor(' A@B.Co '), 'a@b.co');
});
