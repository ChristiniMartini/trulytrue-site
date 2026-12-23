// Owner sign-in for the private order area: one passphrase, short-lived signed token.
import { env } from './site.mjs';
import { hmac, safeEq, sha256 } from './util.mjs';
const HOURS = 12;
export const adminReady = () => env('ADMIN_PASSWORD').length >= 12 && env('SESSION_SECRET').length >= 32;
export function login(password) {
  if (!adminReady() || !safeEq(sha256(String(password || '').trim()), sha256(String(env('ADMIN_PASSWORD') || '').trim()))) return null;
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + HOURS * 36e5 })).toString('base64url');
  return `${payload}.${hmac(env('SESSION_SECRET'), payload)}`;
}
export function authed(req) {
  if (!adminReady()) return false;
  const t = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const [p, s] = t.split('.');
  if (!p || !s || !safeEq(s, hmac(env('SESSION_SECRET'), p))) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}
