// The same content file the website uses, so prices and capacity have one source of truth.
import site from '../../site/content/site.json' with { type: 'json' };
export default site;
export const reading = id => site.readings.find(r => r.id === id && r.enabled);
export const env = k => (globalThis.Netlify?.env?.get?.(k) ?? process.env[k] ?? '').trim();
export const siteUrl = () => env('SITE_URL') || 'https://trulytrue.com';
export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
