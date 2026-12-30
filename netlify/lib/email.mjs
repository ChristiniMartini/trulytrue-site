// Order emails via Resend. Sensitive content (questions, voice notes) is never put in email.
import site, { env, siteUrl } from './site.mjs';
export const emailReady = () => !!(env('RESEND_API_KEY') && env('EMAIL_FROM'));
const dollars = c => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
const price = o => o.gift ? 'Free' : dollars(o.amount);

const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const firstName = n => String(n || '').trim().split(/\s+/)[0] || 'there';

/* Email-safe HTML: tables, inline styles, no web fonts required. Holds up in Outlook, Gmail and Apple Mail. */
const C = { bg: '#f6f4f0', ink: '#111111', muted: '#5e5c58', rule: '#cfccc5' };
const SERIF = "'Libre Bodoni', Georgia, 'Times New Roman', serif";
const SANS = "'Hanken Grotesk', 'Helvetica Neue', Helvetica, Arial, sans-serif";
const LABEL = `font-family:${SANS};font-size:14px;line-height:20px;letter-spacing:1.5px;text-transform:uppercase;color:${C.muted};`;
const row = (k, v, last) => `<tr><td valign="top" width="150" style="${LABEL}padding:14px 0;border-top:1px solid ${C.rule};${last ? `border-bottom:1px solid ${C.rule};` : ''}">${k}</td><td valign="top" style="font-family:${SANS};font-size:15px;line-height:22px;color:${C.ink};padding:14px 0;border-top:1px solid ${C.rule};${last ? `border-bottom:1px solid ${C.rule};` : ''}">${v}</td></tr>`;

export function confirmationHtml(o, reading, statusLink) {
  const url = siteUrl();
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>Your reading is booked</title>
<!--[if mso]><style>table,td,a,p,h1{font-family:Georgia,serif!important}</style><![endif]-->
<style>@media (max-width:620px){.px{padding-left:24px!important;padding-right:24px!important}.k{display:block!important;width:auto!important;border-bottom:0!important;padding-bottom:2px!important}.v{display:block!important;border-top:0!important;padding-top:0!important}h1{font-size:30px!important;line-height:36px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.bg};" bgcolor="${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">Order ${h(o.id)} · expected ${h(o.eta)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};"><tr><td align="center" style="padding:0;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td class="px" style="padding:44px 48px 0;"><a href="${h(url)}"><img src="${h(url)}/assets/logo-ink.png" width="130" height="42" alt="Truly True" style="display:block;border:0;width:130px;height:auto;"></a></td></tr>
<tr><td class="px" style="padding:36px 48px 0;"><div style="border-top:1px solid ${C.rule};height:1px;line-height:1px;font-size:1px;">&nbsp;</div></td></tr>
<tr><td class="px" style="padding:48px 48px 0;">
<p style="margin:0 0 18px;${LABEL}">${o.gift ? 'Booked' : 'Payment received'}</p>
<h1 style="margin:0 0 20px;font-family:${SERIF};font-weight:400;font-size:36px;line-height:42px;color:${C.ink};">Thank you, ${h(firstName(o.name))}.</h1>
<p style="margin:0 0 36px;font-family:${SANS};font-size:16px;line-height:26px;color:${C.ink};">Your question is with me now. I’ll sit with it properly and send your reading to this address.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${[['Order', h(o.id)], ['Reading', `${h(reading.name)} · ${price(o)}`], ['Expected', `${h(o.eta)}<br><span style="color:${C.muted};font-size:14px;">${h(reading.turnaround)}</span>`], ['Includes', reading.includes.map(h).join('<br>')]].map(([k, v], i, a) => row(k, v, i === a.length - 1).replace('width="150" style="', 'width="150" class="k" style="').replace(/<td valign="top" style="font-family/, '<td valign="top" class="v" style="font-family')).join('')}
</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:36px 0 0;"><tr><td bgcolor="${C.ink}" style="background:${C.ink};"><a href="${h(statusLink)}" style="display:inline-block;padding:16px 28px;font-family:${SANS};font-size:13px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:#ffffff;text-decoration:none;">View your order</a></td></tr></table>
<p style="margin:36px 0 0;font-family:${SANS};font-size:15px;line-height:24px;color:${C.muted};">${o.gift ? 'If you’d like to change something, just reply to this email.' : 'If you’d like to change something, or cancel before I begin for a full refund, just reply to this email.'}</p>
<p style="margin:32px 0 0;font-family:${SERIF};font-style:italic;font-size:22px;line-height:28px;color:${C.ink};">Christine</p>
</td></tr>
<tr><td class="px" style="padding:48px 48px 44px;"><p style="margin:0;padding-top:20px;border-top:1px solid ${C.rule};font-family:${SANS};font-size:14px;line-height:21px;color:${C.muted};">${h(site.copy.footer.scope)}</p>
<p style="margin:12px 0 0;font-family:${SANS};font-size:14px;line-height:20px;color:${C.muted};"><a href="${h(url)}" style="color:${C.muted};">Truly True</a></p></td></tr>
</table></td></tr></table></body></html>`;
}

async function send({ to, subject, text, html }) {
  if (!emailReady()) { console.warn(`[email not configured] would send "${subject}"`); return { sent: false }; }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env('RESEND_API_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env('EMAIL_FROM'), to: [to], reply_to: site.business.email, subject, text, ...(html ? { html } : {}) })
  });
  if (!r.ok) console.error('email failed', r.status, await r.text());
  return { sent: r.ok };
}

export function customerConfirmation(o, reading, statusLink) {
  return send({
    to: o.email,
    subject: `Your Truly True reading is booked (${o.id})`,
    html: confirmationHtml(o, reading, statusLink),
    text: `Hi ${firstName(o.name)},

Thank you. Your question is with me now.

Order: ${o.id}
Reading: ${reading.name}, ${price(o)}
What you’ll receive: ${reading.includes.join('; ')}
Expected: ${o.eta} (${reading.turnaround})

I’ll send your reading to this address. ${o.gift ? 'If you’d like to change something, just reply to this email.' : 'If you’d like to change something, or cancel before I begin for a full refund, just reply to this email.'}

Order status: ${statusLink}

Christine
Truly True · ${siteUrl()}

${site.copy.footer.scope}`
  });
}

export function ownerNotice(o, reading) {
  return send({
    to: env('OWNER_EMAIL') || site.business.email,
    subject: `${o.gift ? 'New free reading' : 'New paid reading'}: ${reading.name} (${o.id})`,
    text: `${o.gift ? 'A new reading has been booked with a free code.' : 'A new reading has been paid.'}

${o.id} · ${reading.name} · ${o.gift ? `Free, code ${o.gift}${o.giftLabel ? ` (${o.giftLabel})` : ''}` : dollars(o.amount)}
Due: ${new Date(o.due).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: site.business.timezone })}
Voice note: ${o.hasVoice ? 'yes' : 'no'}

The question is kept private. Open it in your order area:
${siteUrl()}/admin.html#${o.id}`
  });
}

/* ---------- "Your reading is ready" ---------- */
const longDate = (d, tz = site.business.timezone) => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: tz });

export function readingReadyHtml(o, reading, link, until) {
  const url = siteUrl(), recorded = /record/i.test(reading?.format || '');
  const pdf = !!o.delivery?.pdf?.complete;
  const what = [recorded ? 'Your recorded reading' : pdf ? 'Your written reading, as a PDF to keep' : 'Your written reading', recorded && pdf ? 'A PDF of your reading to keep' : '', o.delivery?.photo ? 'A photo of your spread' : ''].filter(Boolean);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>Your reading is ready</title>
<!--[if mso]><style>table,td,a,p,h1{font-family:Georgia,serif!important}</style><![endif]-->
<style>@media (max-width:620px){.px{padding-left:24px!important;padding-right:24px!important}.k{display:block!important;width:auto!important;border-bottom:0!important;padding-bottom:2px!important}.v{display:block!important;border-top:0!important;padding-top:0!important}h1{font-size:30px!important;line-height:36px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.bg};" bgcolor="${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${h(reading?.name)} · open it whenever you’re ready</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};"><tr><td align="center" style="padding:0;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td class="px" style="padding:44px 48px 0;"><a href="${h(url)}"><img src="${h(url)}/assets/logo-ink.png" width="130" height="42" alt="Truly True" style="display:block;border:0;width:130px;height:auto;"></a></td></tr>
<tr><td class="px" style="padding:36px 48px 0;"><div style="border-top:1px solid ${C.rule};height:1px;line-height:1px;font-size:1px;">&nbsp;</div></td></tr>
<tr><td class="px" style="padding:48px 48px 0;">
<p style="margin:0 0 18px;${LABEL}">Your reading is ready</p>
<h1 style="margin:0 0 20px;font-family:${SERIF};font-weight:400;font-size:36px;line-height:42px;color:${C.ink};">Hi ${h(firstName(o.name))},</h1>
<p style="margin:0 0 36px;font-family:${SANS};font-size:16px;line-height:26px;color:${C.ink};">Your reading is ready whenever you are. There’s no rush. Find a quiet moment and open it when it feels right.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${[['Reading', h(reading?.name)], ['Inside', what.map(h).join('<br>')], ['Open until', h(longDate(until))]].map(([k, v], i, a) => row(k, v, i === a.length - 1).replace('width="150" style="', 'width="150" class="k" style="').replace(/<td valign="top" style="font-family/, '<td valign="top" class="v" style="font-family')).join('')}
</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:36px 0 0;"><tr><td bgcolor="${C.ink}" style="background:${C.ink};"><a href="${h(link)}" style="display:inline-block;padding:16px 28px;font-family:${SANS};font-size:13px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:#ffffff;text-decoration:none;">Open your reading</a></td></tr></table>
${reading?.followUpDays ? `<p style="margin:28px 0 0;font-family:${SANS};font-size:15px;line-height:24px;color:${C.ink};">Your reading includes one follow-up question. Just reply to this email with it within ${reading.followUpDays === 7 ? 'seven' : reading.followUpDays} days.</p>` : ''}
<p style="margin:36px 0 0;font-family:${SANS};font-size:15px;line-height:24px;color:${C.muted};">${reading?.followUpDays ? `Your reading includes one follow-up question. Just reply to this email with it within ${reading.followUpDays === 7 ? 'seven' : reading.followUpDays} days.

` : ''}This link is private to you. ${recorded ? 'You can download the recording to keep. ' : ''}The page closes on ${h(longDate(until))}. If anything is unclear, just reply to this email.</p>
<p style="margin:32px 0 0;font-family:${SERIF};font-style:italic;font-size:22px;line-height:28px;color:${C.ink};">Christine</p>
</td></tr>
<tr><td class="px" style="padding:48px 48px 44px;"><p style="margin:0;padding-top:20px;border-top:1px solid ${C.rule};font-family:${SANS};font-size:14px;line-height:21px;color:${C.muted};">${h(site.copy.footer.scope)}</p>
<p style="margin:12px 0 0;font-family:${SANS};font-size:14px;line-height:20px;color:${C.muted};"><a href="${h(url)}" style="color:${C.muted};">Truly True</a></p></td></tr>
</table></td></tr></table></body></html>`;
}

export function readingReady(o, reading, link, until) {
  const recorded = /record/i.test(reading?.format || '');
  return send({
    to: o.email,
    subject: 'Your Truly True reading is ready',
    html: readingReadyHtml(o, reading, link, until),
    text: `Hi ${firstName(o.name)},

Your reading is ready whenever you are. There’s no rush. Find a quiet moment and open it when it feels right.

Open your reading: ${link}

Reading: ${reading?.name}
Open until: ${longDate(until)}

This link is private to you. ${recorded ? 'You can download the recording to keep. ' : ''}If anything is unclear, just reply to this email.

Christine
Truly True · ${siteUrl()}

${site.copy.footer.scope}`
  });
}
