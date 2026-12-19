import { loadSite, loadMode, esc, money, chrome } from './common.js';
{
  const [site, mode] = await Promise.all([loadSite(), loadMode()]);
  document.getElementById('ftr')?.remove();
  document.body.insertAdjacentHTML('beforeend', '<div id="ftr" hidden></div>');
  chrome(site, mode, { home: false });
  const app = document.getElementById('app');
  const LABEL = { new: 'Awaiting payment', paid: 'Paid', in_progress: 'In progress', delivered: 'Delivered', refunded: 'Refunded', expired: 'Checkout abandoned' };
  const name = id => site.readings.find(r => r.id === id)?.name || id;
  let tok = sessionStorage.getItem('tt-admin') || '', filter = 'open', orders = [];

  const api = async (path, opt = {}) => {
    const r = await fetch(path, { ...opt, headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}`, ...(opt.headers || {}) } });
    if (r.status === 401) { tok = ''; sessionStorage.removeItem('tt-admin'); signIn('Please sign in again.'); throw new Error('auth'); }
    const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Failed'); return j;
  };

  function signIn(msg = '') {
    app.innerHTML = `<div class="login"><h1>Orders</h1>
      ${!mode.server ? '<div class="notice"><p><b>Not connected yet.</b> The order area works once the site is deployed with its environment variables set. See README.md.</p></div>' : mode.adminReady === false ? '<div class="notice"><p><b>Almost there.</b> Add ADMIN_PASSWORD and SESSION_SECRET in Netlify, then republish.</p></div>' : ''}
      <form id="lf"><div class="field"><label for="pw">Passphrase</label><input type="password" id="pw" autocomplete="current-password" required></div>
      <p class="err" id="le">${esc(msg)}</p><button class="btn">Sign in</button></form></div>`;
    document.getElementById('lf').onsubmit = async e => {
      e.preventDefault();
      try {
        const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: document.getElementById('pw').value }) });
        const j = await r.json().catch(() => ({ error: 'The order area isn’t connected yet.' }));
        if (!r.ok) throw new Error(j.error);
        tok = j.token; sessionStorage.setItem('tt-admin', tok); load();
      } catch (x) { document.getElementById('le').textContent = x.message || 'The order area isn’t connected yet.'; }
    };
  }

  async function load() { orders = await api('/api/admin/orders'); list(); if (location.hash.length > 1) open(location.hash.slice(1)); }

  function list() {
    const f = { open: o => ['paid', 'in_progress'].includes(o.status), done: o => ['delivered', 'refunded'].includes(o.status), all: () => true }[filter];
    const rows = orders.filter(f);
    app.innerHTML = `<h1>Orders</h1>
      <div class="bar" role="group" aria-label="Filter">${[['open', 'To do'], ['done', 'Finished'], ['all', 'Everything']].map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${k === filter}">${l} (${orders.filter({ open: o => ['paid', 'in_progress'].includes(o.status), done: o => ['delivered', 'refunded'].includes(o.status), all: () => true }[k]).length})</button>`).join('')}
        <button type="button" id="out" style="margin-left:auto">Sign out</button></div>
      ${rows.length ? `<table class="stack"><thead><tr><th>Order</th><th>Reading</th><th>Name</th><th>Status</th><th>Due</th></tr></thead><tbody>
      ${rows.map(o => `<tr data-id="${esc(o.id)}" tabindex="0"><td data-l="Order">${esc(o.id)}</td><td data-l="Reading">${esc(name(o.reading))}${o.hasVoice ? ' · voice' : ''}</td><td data-l="Name">${esc(o.name)}</td><td data-l="Status"><span class="pill ${esc(o.status)}">${esc(LABEL[o.status] || o.status)}</span></td><td data-l="Due">${esc(o.due ? new Date(o.due).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')}</td></tr>`).join('')}
      </tbody></table>` : '<p style="color:var(--muted)">Nothing here.</p>'}<div id="det"></div>`;
    app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; list(); });
    app.querySelectorAll('tr[data-id]').forEach(tr => { tr.onclick = () => open(tr.dataset.id); tr.onkeydown = e => e.key === 'Enter' && open(tr.dataset.id); });
    document.getElementById('out').onclick = () => { sessionStorage.removeItem('tt-admin'); tok = ''; signIn(); };
  }

  async function open(id) {
    const o = await api(`/api/admin/orders?id=${encodeURIComponent(id)}`);
    const d = document.getElementById('det'); if (!d) return;
    d.innerHTML = `<div class="detail" tabindex="-1" id="dbox">
      <p class="label" style="margin-bottom:10px">${esc(o.id)} · ${esc(LABEL[o.status] || o.status)}</p>
      <h2 style="font-size:2rem">${esc(o.name)}, ${esc(name(o.reading))}</h2>
      <p style="margin:6px 0 0;color:var(--muted)">${esc(o.email)} · ${esc(money(o.amount, o.currency))} · due ${esc(o.eta)}</p>
      <div class="q">${o.question ? esc(o.question) : '<em style="color:var(--muted)">No written question' + (o.purgedAt ? ' (deleted)' : '') + '</em>'}</div>
      ${o.hasVoice ? '<audio id="va" controls preload="none" style="width:100%"></audio>' : ''}
      <div class="field" style="margin-top:20px"><label for="note">Private note</label><textarea id="note" style="min-height:90px">${esc(o.note || '')}</textarea></div>
      <div class="act">
        ${['in_progress', 'delivered', 'refunded'].map(s => `<button class="btn ${s === 'delivered' ? '' : 'ghost'}" data-s="${s}" ${o.status === s ? 'disabled' : ''}>Mark ${esc(LABEL[s].toLowerCase())}</button>`).join('')}
        <a class="btn ghost" href="mailto:${esc(o.email)}?subject=${encodeURIComponent(`Your Truly True reading (${o.id})`)}">Email ${esc(o.name)}</a>
        <button class="btn ghost" id="purge">Delete question and voice note</button>
      </div>
      <p style="font-size:.82rem;color:var(--muted);margin-top:18px">Refunds are issued in your payment dashboard; this page updates automatically when one goes through. History: ${o.history.map(h => `${esc(h.status)} ${esc(new Date(h.at).toLocaleString())}`).join(' · ')}</p></div>`;
    document.getElementById('dbox').focus();
    if (o.hasVoice) {
      const r = await fetch(`/api/admin/audio?id=${encodeURIComponent(o.id)}`, { headers: { authorization: `Bearer ${tok}` } });
      if (r.ok) document.getElementById('va').src = URL.createObjectURL(await r.blob());
    }
    const note = () => document.getElementById('note').value;
    d.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { await api('/api/admin/orders', { method: 'PATCH', body: JSON.stringify({ id: o.id, status: b.dataset.s, note: note() }) }); await load(); open(o.id); });
    let armed = false;
    document.getElementById('purge').onclick = async e => {
      if (!armed) { armed = true; e.target.textContent = 'Click again to delete permanently'; return; }
      await api('/api/admin/orders', { method: 'DELETE', body: JSON.stringify({ id: o.id }) }); await load(); open(o.id);
    };
  }

  tok ? load().catch(() => {}) : signIn();
}
