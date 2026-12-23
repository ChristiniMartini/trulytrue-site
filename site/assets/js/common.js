/* Truly True — shared helpers. Content lives in /content/site.json. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export async function loadSite() {
  const r = await fetch('content/site.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Could not load content/site.json');
  return r.json();
}

/* Is the live back end connected? Anything other than a clear yes means demo. */
export async function loadMode() {
  try {
    const r = await fetch('/api/config', { headers: { accept: 'application/json' } });
    if (!r.ok) return { live: false };
    const j = await r.json();
    return { live: !!j.checkoutReady, server: true, ...j };
  } catch { return { live: false }; }
}

export const money = (cents, cur = 'usd') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: cur.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

/* When a reading should arrive, from its "eta" in site.json:
   { "hours": 48 } or { "businessDays": [3, 5] } (weekends skipped; public holidays not counted). */
export function etaFor(r, from = new Date()) {
  const e = r?.eta || { businessDays: [3, 5] };
  const day = { weekday: 'short', month: 'short', day: 'numeric' };
  if (e.hours) {
    const d = new Date(from.getTime() + e.hours * 36e5);
    return `by ${d.toLocaleDateString('en-US', day)}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  }
  const [min, max] = e.businessDays;
  const add = n => { const d = new Date(from); let k = 0; while (k < n) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w && w !== 6) k++; } return d; };
  return `${add(min).toLocaleDateString('en-US', day)} – ${add(max).toLocaleDateString('en-US', day)}`;
}

/* Card back, drawn from the chevron in the Truly True mark. Original artwork, no deck imagery. */
const back = (x, y, w, r, id) => {
  const h = w * 12 / 7;
  return `<g transform="translate(${x} ${y}) rotate(${r} ${w/2} ${h/2})" filter="url(#sh${id})">
    <rect width="${w}" height="${h}" rx="${w*.05}" fill="#c4c7b7"/>
    <rect x="${w*.07}" y="${w*.07}" width="${w*.86}" height="${h-w*.14}" rx="${w*.03}" fill="none" stroke="#f4efe6" stroke-opacity=".8" stroke-width="1"/>
    <g fill="none" stroke="#f4efe6" stroke-opacity=".85" stroke-width="${Math.max(1.2,w*.022)}" stroke-linecap="square">
      <path d="M${w*.36} ${h*.53} L${w*.5} ${h*.45} L${w*.64} ${h*.53}"/>
      <path d="M${w*.36} ${h*.47} L${w*.5} ${h*.39} L${w*.64} ${h*.47}" stroke-opacity=".5"/>
    </g></g>`;
};
const face = (x, y, w, r, id) => {
  const h = w * 12 / 7, cx = w / 2;
  return `<g transform="translate(${x} ${y}) rotate(${r} ${w/2} ${h/2})" filter="url(#sh${id})">
    <rect width="${w}" height="${h}" rx="${w*.05}" fill="#f1ebe0"/>
    <rect x="${w*.07}" y="${w*.07}" width="${w*.86}" height="${h-w*.14}" rx="${w*.03}" fill="none" stroke="#2a241f" stroke-opacity=".45"/>
    <g fill="none" stroke="#2a241f" stroke-opacity=".55" stroke-width="1">
      <circle cx="${cx}" cy="${h*.4}" r="${w*.17}"/>
      <path d="M${w*.2} ${h*.6} H${w*.8}"/>
      <path d="M${w*.3} ${h*.66} H${w*.7}" stroke-opacity=".3"/></g>
    <path d="M${w*.42} ${h*.82} H${w*.58}" stroke="#2a241f" stroke-opacity=".5"/></g>`;
};
const defs = id => `<defs><filter id="sh${id}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="6" dy="10" stdDeviation="9" flood-color="#3b2c1e" flood-opacity=".28"/></filter></defs>`;
const scenes = {
  hero: id => `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${defs(id)}
    <path d="M40 470 L330 300" stroke="#7a5a40" stroke-width="4" stroke-linecap="round" opacity=".5" filter="url(#sh${id})"/>
    ${back(132, 118, 136, -4, id)}${back(135, 114, 136, -4, id)}${back(138, 110, 136, -4, id)}
    ${back(176, 150, 136, 11, id)}</svg>`,
  spread: id => `<svg viewBox="0 0 500 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${defs(id)}
    ${face(70, 90, 105, -3, id)}${face(198, 80, 105, 0, id)}${face(326, 90, 105, 3, id)}
    <circle cx="455" cy="350" r="54" fill="#efe7da" filter="url(#sh${id})"/><circle cx="455" cy="350" r="40" fill="#8a6a4e" opacity=".5"/></svg>`,
  hands: id => `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${defs(id)}
    ${back(120, 150, 150, -6, id)}${back(130, 160, 150, 4, id)}</svg>`
};
let n = 0;
export function photo(img, scene = 'hero', eager = false) {
  if (img && img.video) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return `<div class="photo">${still ? `<img src="${esc(img.src)}" alt="${esc(img.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>` : `<video src="${esc(img.video)}" poster="${esc(img.src)}" autoplay muted loop playsinline preload="auto" aria-label="${esc(img.alt)}" disablepictureinpicture></video>`}</div>`;
  }
  if (img && img.src) {
    const set = img.srcset ? ` srcset="${esc(img.srcset)}" sizes="(max-width:820px) 100vw, 45vw"` : '';
    return `<div class="photo"><img src="${esc(img.src)}"${set} alt="${esc(img.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></div>`;
  }
  const id = ++n;
  return `<div class="photo" role="img" aria-label="${esc(img?.alt || '')}">
    <div class="ph">${(scenes[scene] || scenes.hero)(id)}</div></div>`;
}

export const logo = (h = '') => `<a class="mark" href="index.html${h}" aria-label="Truly True, home">
  <img class="logo-ink" src="assets/logo-ink.png" alt="Truly True" width="574" height="188">
  <img class="logo-ivory" src="assets/logo-ivory.png" alt="" aria-hidden="true" width="574" height="188"></a>`;

export function header(site, { home = true } = {}) {
  const ids = { Approach: 'approach', Readings: 'readings', 'How it works': 'how', Sample: 'sample', 'Kind words': 'words', About: 'about', FAQ: 'faq' };
  const base = home ? '' : 'index.html';
  const links = site.copy.nav.map(t => `<a href="${base}#${ids[t] || ''}">${esc(t)}</a>`).join('');
  return `<a class="skip" href="#main">Skip to content</a>
  <div class="demo" id="demo" hidden>Prototype. Checkout and email are not connected. No payment is taken and nothing is sent.</div>
  <header class="top"><div class="bar3">
    <nav class="nav" aria-label="Main">${links}</nav>
    ${logo()}
    <div class="right"><a class="book" href="${home ? '' : 'index.html'}#readings">Book a reading</a>
      <button type="button" class="menu" id="menu" aria-expanded="false" aria-controls="drawer">Menu</button></div>
  </div>
  <nav class="drawer" id="drawer" aria-label="Main" hidden>${links}<a href="${base}#readings">Book a reading</a></nav></header>`;
}

export function footer(site) {
  const b = site.business;
  const soc = b.social.map(s => s.url ? `<li><a href="${esc(s.url)}" rel="me noopener">${esc(s.label)}</a></li>` : `<li class="soon">${esc(s.label)} <span>(coming soon)</span></li>`).join('');
  const nl = site.copy.newsletter;
  return `<footer><div class="wrap">${nl ? `<form class="nl" id="nl" novalidate>
    <div><h4>${esc(nl.title)}</h4><p>${esc(nl.line)}</p></div>
    <div><div class="nl-row"><label class="sr" for="nl-e">Email address</label><input id="nl-e" type="email" autocomplete="email" placeholder="Your email" required><input type="text" name="website" id="nl-w" class="sr" tabindex="-1" autocomplete="off" aria-hidden="true"><button type="submit">${esc(nl.button)}</button></div><p class="nl-msg" id="nl-m" role="status"></p></div></form>` : ''}<div class="grid">
    <div>${logo()}<p>${esc(b.tagline)}.<br> <a href="mailto:${esc(b.email)}">${esc(b.email)}</a></p></div>
    <div><h4>Follow</h4><ul>${soc}</ul></div>
    <div><h4>Small print</h4><ul><li><a href="privacy.html">Privacy notice</a></li><li><a href="terms.html">Terms and refunds</a></li><li><a href="mailto:${esc(b.email)}">Contact</a></li></ul></div>
  </div><p class="scope">${esc(site.copy.footer.scope)}</p>
  <p class="scope">© ${new Date().getFullYear()} ${esc(b.name)}</p></div></footer>`;
}

export function chrome(site, mode, opts) {
  document.getElementById('hdr').innerHTML = header(site, opts);
  document.getElementById('ftr').innerHTML = footer(site);
  const nf = document.getElementById('nl');
  if (nf) nf.addEventListener('submit', async e => {
    e.preventDefault();
    const m = document.getElementById('nl-m'), em = document.getElementById('nl-e').value.trim(), btn = nf.querySelector('button');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { m.textContent = 'Please check your email address.'; return; }
    if (!mode.server) { m.textContent = site.copy.newsletter.thanks; return; }
    btn.disabled = true;
    try {
      const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: em, website: document.getElementById('nl-w').value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'That didn’t go through. Please try again.');
      nf.querySelector('.nl-row').remove(); m.textContent = site.copy.newsletter.thanks;
    } catch (x) { m.textContent = x.message; btn.disabled = false; }
  });
  if (!mode.live) document.getElementById('demo').hidden = false;
  const top = document.querySelector('.top'), mb = document.getElementById('menu'), dr = document.getElementById('drawer');
  mb.onclick = () => { const o = mb.getAttribute('aria-expanded') !== 'true'; mb.setAttribute('aria-expanded', o); mb.textContent = o ? 'Close' : 'Menu'; dr.hidden = !o; };
  dr.addEventListener('click', e => { if (e.target.tagName === 'A') { dr.hidden = true; mb.setAttribute('aria-expanded', 'false'); mb.textContent = 'Menu'; } });
  const on = () => top.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', on, { passive: true }); on();
}

export function reveal() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rv').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) return; // already visible: no flash
    el.classList.add('pre'); el.classList.remove('in'); io.observe(el);
  });
}
