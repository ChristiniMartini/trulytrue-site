// Order emails via Resend. Sensitive content (questions, voice notes) is never put in email.
import site, { env, siteUrl } from './site.mjs';
export const emailReady = () => !!(env('RESEND_API_KEY') && env('EMAIL_FROM'));
const money = c => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;

async function send({ to, subject, text }) {
  if (!emailReady()) { console.warn(`[email not configured] would send "${subject}"`); return { sent: false }; }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env('RESEND_API_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env('EMAIL_FROM'), to: [to], reply_to: site.business.email, subject, text })
  });
  if (!r.ok) console.error('email failed', r.status, await r.text());
  return { sent: r.ok };
}

export function customerConfirmation(o, reading, statusLink) {
  return send({
    to: o.email,
    subject: `Your Truly True reading is booked (${o.id})`,
    text: `Hi ${o.name},

Thank you. Your question is with me now.

Order: ${o.id}
Reading: ${reading.name}, ${money(o.amount)}
What you’ll receive: ${reading.includes.join('; ')}
Expected: ${o.eta} (${reading.turnaround})

I’ll send your reading to this address. If you’d like to change something, or cancel before I begin for a full refund, just reply to this email.

Order status: ${statusLink}

Christine
Truly True · ${siteUrl()}

${site.copy.footer.scope}`
  });
}

export function ownerNotice(o, reading) {
  return send({
    to: env('OWNER_EMAIL') || site.business.email,
    subject: `New paid reading: ${reading.name} (${o.id})`,
    text: `A new reading has been paid.

${o.id} · ${reading.name} · ${money(o.amount)}
Due: ${new Date(o.due).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: site.business.timezone })}
Voice note: ${o.hasVoice ? 'yes' : 'no'}

The question is kept private. Open it in your order area:
${siteUrl()}/admin.html#${o.id}`
  });
}
