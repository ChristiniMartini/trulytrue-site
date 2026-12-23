// "Truly True Things" mailing list. Stored privately in Netlify Blobs, one record per email.
// Export as CSV from the order area to import into Resend, Kit or Mailchimp when it's time to send.
import { getStore } from '@netlify/blobs';
const store = () => getStore({ name: 'subscribers', consistency: 'strong' });
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const keyFor = email => String(email).trim().toLowerCase();

export async function addSubscriber({ email, name = '', source = 'site' }) {
  const k = keyFor(email);
  if (!EMAIL_RE.test(k) || k.length > 254) return false;
  const s = store(), had = await s.get(k, { type: 'json' });
  if (had) return true; // already on the list; keep the original sign-up record
  await s.setJSON(k, { email: k, name: String(name).trim().slice(0, 80), source, at: new Date().toISOString() });
  return true;
}
export async function listSubscribers() {
  const s = store(), { blobs } = await s.list();
  const all = await Promise.all(blobs.map(b => s.get(b.key, { type: 'json' })));
  return all.filter(Boolean).sort((a, b) => a.at.localeCompare(b.at));
}
export const removeSubscriber = email => store().delete(keyFor(email));

const cell = v => { const t = String(v ?? ''); const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
export const toCsv = rows => ['email,first_name,source,signed_up', ...rows.map(r => [r.email, r.name, r.source, r.at].map(cell).join(','))].join('\n') + '\n';
