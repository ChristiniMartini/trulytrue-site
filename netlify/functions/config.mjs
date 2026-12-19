// GET /api/config — tells the site whether checkout is live, and current availability.
import site, { env, json } from '../lib/site.mjs';
import { provider } from '../lib/payments/index.mjs';
import { emailReady } from '../lib/email.mjs';
import { capacity } from '../lib/capacity.mjs';
import { adminReady } from '../lib/auth.mjs';
export default async () => {
  const checkoutReady = !!provider() && site.business.bookingOpen;
  const cap = checkoutReady ? await capacity() : {};
  return json({ checkoutReady, emailReady: emailReady(), adminReady: adminReady(), remaining: cap.remaining, reopens: cap.reopens, turnstileSiteKey: env('TURNSTILE_SITE_KEY') || null });
};
export const config = { path: '/api/config' };
