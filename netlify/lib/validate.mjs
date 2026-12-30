import site, { reading } from './site.mjs';
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
export function validateOrder(f) {
  const errors = {};
  const r = reading(clean(f.reading, 40));
  const max = r?.questionMaxChars || site.form.questionMaxChars;
  if (!r) errors.reading = 'Please choose a reading.';
  const name = clean(f.name, 60);
  if (!name) errors.name = 'Please add a name.';
  const email = clean(f.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Please check your email address.';
  const question = clean(f.question, max + 50);
  if (question.length > max) errors.question = `Please keep your question under ${max} characters.`;
  if (!f.hasVoice && question.length < 10) errors.question = 'Please share your question.';
  if (f.consentScope !== 'yes' || f.consentPrivacy !== 'yes') errors.consent = 'Please confirm both statements.';
  return { ok: !Object.keys(errors).length, errors, value: { reading: r, name, email, question } };
}
