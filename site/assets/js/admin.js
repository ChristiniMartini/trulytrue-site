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
        <button type="button" id="fc" style="margin-left:auto">Free codes</button><button type="button" id="ml">Mailing list</button><button type="button" id="out">Sign out</button></div>
      ${rows.length ? `<table class="stack"><thead><tr><th>Order</th><th>Reading</th><th>Name</th><th>Status</th><th>Due</th></tr></thead><tbody>
      ${rows.map(o => `<tr data-id="${esc(o.id)}" tabindex="0"><td data-l="Order">${esc(o.id)}</td><td data-l="Reading">${esc(name(o.reading))}${o.hasVoice ? ' · voice' : ''}</td><td data-l="Name">${esc(o.name)}</td><td data-l="Status"><span class="pill ${esc(o.status)}">${esc(LABEL[o.status] || o.status)}</span></td><td data-l="Due">${esc(o.due ? new Date(o.due).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')}</td></tr>`).join('')}
      </tbody></table>` : '<p style="color:var(--muted)">Nothing here.</p>'}<div id="det"></div>`;
    app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; list(); });
    app.querySelectorAll('tr[data-id]').forEach(tr => { tr.onclick = () => open(tr.dataset.id); tr.onkeydown = e => e.key === 'Enter' && open(tr.dataset.id); });
    document.getElementById('ml').onclick = mailingList;
    document.getElementById('fc').onclick = () => codes();
    document.getElementById('out').onclick = () => { sessionStorage.removeItem('tt-admin'); tok = ''; signIn(); };
  }

  async function codes(fresh = null) {
    const d = document.getElementById('det'); if (!d) return;
    const list = await api('/api/admin/codes');
    const offers = site.readings.filter(r => r.enabled);
    const link = c => `${location.origin}/book.html?code=${encodeURIComponent(c)}`;
    const when = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    d.innerHTML = `<div class="detail" tabindex="-1" id="dbox">
      <p class="label" style="margin-bottom:10px">For friends</p>
      <h2 style="font-size:2rem">Free codes</h2>
      <p style="margin:6px 0 24px;color:var(--muted);max-width:60ch">Make a code for a friend. It works once, and the reading is booked without payment. Free readings count toward your weekly limit.</p>
      <form id="fcf" class="row" style="gap:12px;align-items:flex-end;flex-wrap:wrap;margin-bottom:28px">
        <div class="field" style="margin:0"><label for="fc-r">Reading</label><select id="fc-r"><option value="any">Either reading</option>${offers.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></div>
        <div class="field" style="margin:0;flex:1;min-width:200px"><label for="fc-l">Who it’s for (only you see this)</label><input type="text" id="fc-l" maxlength="80"></div>
        <button class="btn">Make a code</button>
      </form>
      ${fresh ? `<div class="notice" style="margin-bottom:28px"><p style="margin:0 0 8px">New code${fresh.label ? ` for ${esc(fresh.label)}` : ''}:</p>
        <p style="font:400 1.6rem/1.3 var(--mono);letter-spacing:.08em;margin:0 0 14px">${esc(fresh.code)}</p>
        <div class="row" style="gap:12px;flex-wrap:wrap"><button type="button" class="btn ghost" data-copy="${esc(link(fresh.code))}">Copy booking link</button><button type="button" class="btn ghost" data-copy="${esc(fresh.code)}">Copy code</button></div>
        <p style="margin:12px 0 0;color:var(--muted);font-size:.9rem">The link opens the booking form with the code ready to go.</p></div>` : ''}
      ${list.length ? `<table class="stack"><thead><tr><th>Code</th><th>For</th><th>Reading</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.map(c => `<tr><td data-l="Code" style="font-family:var(--mono)">${esc(c.code)}</td><td data-l="For">${esc(c.label || '')}</td><td data-l="Reading">${esc(c.reading === 'any' ? 'Either' : name(c.reading))}</td>
        <td data-l="Status">${c.usedAt ? `Used by ${esc(c.usedBy || '')}, ${esc(when(c.usedAt))} · <a href="#${esc(c.orderId)}" data-open="${esc(c.orderId)}">Open order</a>` : `Unused, made ${esc(when(c.createdAt))}`}</td>
        <td>${c.usedAt ? '' : `<button type="button" class="link" data-copy="${esc(link(c.code))}">Copy link</button> <button type="button" class="link" data-del="${esc(c.code)}" style="margin-left:12px">Delete</button>`}</td></tr>`).join('')}
      </tbody></table>` : '<p style="color:var(--muted)">No codes yet.</p>'}</div>`;
    document.getElementById('dbox').focus();
    document.getElementById('fcf').onsubmit = async e => {
      e.preventDefault();
      const rec = await api('/api/admin/codes', { method: 'POST', body: JSON.stringify({ reading: document.getElementById('fc-r').value, label: document.getElementById('fc-l').value }) });
      codes(rec);
    };
    d.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
      const t = b.textContent;
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = b.dataset.copy; }
      setTimeout(() => { if (b.textContent === 'Copied') b.textContent = t; }, 1600);
    });
    d.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Click again to delete'; return; }
      await api('/api/admin/codes', { method: 'DELETE', body: JSON.stringify({ code: b.dataset.del }) }); codes();
    });
    d.querySelectorAll('[data-open]').forEach(a => a.onclick = e => { e.preventDefault(); open(a.dataset.open); });
  }

  async function mailingList() {
    const d = document.getElementById('det'); if (!d) return;
    const { count, list } = await api('/api/admin/subscribers');
    d.innerHTML = `<div class="detail" tabindex="-1" id="dbox">
      <p class="label" style="margin-bottom:10px">Truly True Things</p>
      <h2 style="font-size:2rem">Mailing list, ${count} ${count === 1 ? 'person' : 'people'}</h2>
      <p style="margin:6px 0 20px;color:var(--muted)">People who signed up in the footer or ticked the box while booking. Download the list to import it into your newsletter tool.</p>
      <div class="row" style="gap:12px;margin-bottom:24px"><button type="button" class="btn" id="mlcsv">Download list (CSV)</button></div>
      ${list.length ? `<table class="stack"><thead><tr><th>Email</th><th>Name</th><th>From</th><th>Signed up</th><th></th></tr></thead><tbody>
      ${list.map(s => `<tr><td data-l="Email">${esc(s.email)}</td><td data-l="Name">${esc(s.name || '')}</td><td data-l="From">${esc(s.source === 'booking' ? 'Booking' : 'Footer')}</td><td data-l="Signed up">${esc(new Date(s.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }))}</td><td><button type="button" class="link" data-rm="${esc(s.email)}">Remove</button></td></tr>`).join('')}
      </tbody></table>` : '<p style="color:var(--muted)">No one yet.</p>'}</div>`;
    document.getElementById('dbox').focus();
    document.getElementById('mlcsv').onclick = async () => {
      const r = await fetch('/api/admin/subscribers?format=csv', { headers: { authorization: `Bearer ${tok}` } });
      if (!r.ok) return;
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await r.blob()), download: 'truly-true-things.csv' });
      document.body.append(a); a.click(); a.remove();
    };
    d.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Click again to remove'; return; }
      await api('/api/admin/subscribers', { method: 'DELETE', body: JSON.stringify({ email: b.dataset.rm }) }); mailingList();
    });
  }

  async function open(id) {
    const o = await api(`/api/admin/orders?id=${encodeURIComponent(id)}`);
    const d = document.getElementById('det'); if (!d) return;
    d.innerHTML = `<div class="detail" tabindex="-1" id="dbox">
      <p class="label" style="margin-bottom:10px">${esc(o.id)} · ${esc(LABEL[o.status] || o.status)}</p>
      <h2 style="font-size:2rem">${esc(o.name)}, ${esc(name(o.reading))}</h2>
      <p style="margin:6px 0 0;color:var(--muted)">${esc(o.email)} · ${o.gift ? `Free, code ${esc(o.gift)}${o.giftLabel ? ` (${esc(o.giftLabel)})` : ''}` : esc(money(o.amount, o.currency))} · due ${esc(o.eta)}</p>
      <div class="q">${o.question ? esc(o.question) : '<em style="color:var(--muted)">No written question' + (o.purgedAt ? ' (deleted)' : '') + '</em>'}</div>
      ${o.hasVoice ? '<audio id="va" controls preload="none" style="width:100%"></audio>' : ''}
      ${['paid', 'in_progress', 'delivered'].includes(o.status) ? '<div id="dlv"></div>' : ''}
      <div class="field" style="margin-top:20px"><label for="note">Private note (only you see this)</label><textarea id="note" style="min-height:90px">${esc(o.note || '')}</textarea></div>
      <div class="act">
        ${['in_progress', 'delivered', 'refunded'].map(s => `<button class="btn ${s === 'delivered' && !['paid', 'in_progress', 'delivered'].includes(o.status) ? '' : 'ghost'}" data-s="${s}" ${o.status === s ? 'disabled' : ''}>Mark ${esc(LABEL[s].toLowerCase())}</button>`).join('')}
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
    if (document.getElementById('dlv')) deliver(o);
  }

  const CHUNK = 3 * 1024 * 1024;
  const first = n => String(n || '').trim().split(/\s+/)[0];
  const mb = b => `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0)} MB`;
  const put = async (qs, body) => {
    const r = await fetch(`/api/admin/delivery?${qs}`, { method: 'PUT', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/octet-stream' }, body });
    const j = await r.json().catch(() => ({ error: 'Upload failed.' })); if (!r.ok) throw new Error(j.error || 'Upload failed.'); return j;
  };
  async function fileUrl(id, kind, size, type) {
    const parts = []; let got = 0;
    while (got < size) {
      const r = await fetch(`/api/admin/delivery?id=${encodeURIComponent(id)}&kind=${kind}`, { headers: { authorization: `Bearer ${tok}`, range: `bytes=${got}-` } });
      if (!r.ok) throw new Error('load'); const b = await r.arrayBuffer(); if (!b.byteLength) break; parts.push(b); got += b.byteLength;
    }
    return URL.createObjectURL(new Blob(parts, { type }));
  }
  async function shrink(file) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise(res => c.toBlob(res, 'image/jpeg', 0.86));
  }

  async function deliver(o) {
    const box = document.getElementById('dlv'); if (!box) return;
    const r = site.readings.find(x => x.id === o.reading) || {};
    const recorded = /record/i.test(r.format || '');
    let d = o.delivery || {};
    const id = encodeURIComponent(o.id);
    const draw = () => {
      box.innerHTML = `<div class="dv">
        <p class="label" style="margin:28px 0 6px">Deliver this reading</p>
        <p style="margin:0 0 18px;color:var(--muted);font-size:.95rem">${d.sentAt ? `Sent ${esc(new Date(d.sentAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}. Sending again emails a new link and the old one stops working.` : `Add ${recorded ? 'your recording' : 'your reading PDF'} and a photo of the spread, preview it, then send. ${esc(first(o.name))} gets an email with a private link.`}</p>
        <div class="dv-grid">
          <div class="dv-item"><p class="dv-h">Spread photo</p>
            ${d.photo ? `<img id="dv-img" alt="Spread photo" class="dv-img"><p class="dv-meta">${mb(d.photo.size)} · <button type="button" class="lnk" id="dv-rmp">Remove</button></p>` : '<p class="dv-meta">None yet</p>'}
            <label class="btn ghost dv-pick">${d.photo ? 'Replace photo' : 'Choose photo'}<input type="file" accept="image/*" id="dv-photo" hidden></label>
            <p class="dv-st" id="dv-pst" role="status"></p></div>
          ${recorded ? `<div class="dv-item"><p class="dv-h">Recording</p>
            ${d.audio?.complete ? `<button type="button" class="btn ghost" id="dv-listen" style="min-height:44px">Listen</button><audio id="dv-au" controls hidden style="width:100%"></audio><p class="dv-meta">${esc(d.audio.name || 'Recording')} · ${mb(d.audio.size)} · <button type="button" class="lnk" id="dv-rma">Remove</button></p>` : d.audio ? '<p class="dv-meta">Upload didn’t finish. Please choose the file again.</p>' : '<p class="dv-meta">None yet. A voice memo (M4A) from your phone is perfect.</p>'}
            <label class="btn ghost dv-pick">${d.audio?.complete ? 'Replace recording' : 'Choose recording'}<input type="file" accept="audio/*,.m4a,.mp3,.wav" id="dv-audio" hidden></label>
            <div class="dv-bar" hidden id="dv-bar"><i id="dv-fill"></i></div><p class="dv-st" id="dv-ast" role="status"></p></div>` : ''}
          <div class="dv-item"><p class="dv-h">Reading PDF</p>
            ${d.pdf?.complete ? `<button type="button" class="btn ghost" id="dv-openpdf" style="min-height:44px">Open PDF</button><p class="dv-meta">${esc(d.pdf.name || 'Reading.pdf')} · ${mb(d.pdf.size)} · <button type="button" class="lnk" id="dv-rmpdf">Remove</button></p>` : `<p class="dv-meta">${recorded ? 'Optional' : 'None yet'}</p>`}
            <label class="btn ghost dv-pick">${d.pdf?.complete ? 'Replace PDF' : 'Choose PDF'}<input type="file" accept="application/pdf,.pdf" id="dv-pdf" hidden></label>
            <div class="dv-bar" hidden id="dv-pbar"><i id="dv-pfill"></i></div><p class="dv-st" id="dv-pdst" role="status"></p></div>
        </div>
        ${recorded ? '' : `<div class="field" style="margin-top:22px"><label for="dv-text">Backup: paste the reading here only if the PDF won’t upload</label><textarea id="dv-text" style="min-height:280px" placeholder="Paste or write the reading here. Leave a blank line between paragraphs.">${esc(d.text || '')}</textarea></div>`}
        <div class="field" style="margin-top:18px"><label for="dv-note">A short personal note (optional, shown at the end)</label><textarea id="dv-note" style="min-height:90px">${esc(d.note || '')}</textarea></div>
        <div class="act">
          <button type="button" class="btn ghost" id="dv-save">Save</button>
          <button type="button" class="btn ghost" id="dv-prev">Preview</button>
          <button type="button" class="btn" id="dv-send">${d.sentAt ? 'Send again' : `Send to ${esc(first(o.name))}`}</button>
        </div>
        <p class="dv-st" id="dv-msg" role="status" style="margin-top:14px"></p></div>`;
      wire();
    };
    const save = async () => {
      const body = { id: o.id, note: document.getElementById('dv-note').value };
      const tx = document.getElementById('dv-text'); if (tx) body.text = tx.value;
      d = { ...d, ...(await api('/api/admin/delivery', { method: 'PATCH', body: JSON.stringify(body) })) };
    };
    function wire() {
      const msg = t => { document.getElementById('dv-msg').textContent = t; };
      if (d.photo) fileUrl(o.id, 'photo', d.photo.size, d.photo.type).then(u => { const i = document.getElementById('dv-img'); if (i) i.src = u; }).catch(() => {});
      const au = document.getElementById('dv-au'), li = document.getElementById('dv-listen');
      if (au && li) li.onclick = async () => {
        li.disabled = true; li.textContent = 'Loading…';
        try { au.src = await fileUrl(o.id, 'audio', d.audio.size, d.audio.type); li.remove(); au.hidden = false; au.play().catch(() => {}); }
        catch { li.disabled = false; li.textContent = 'Couldn’t load. Try again'; }
      };

      document.getElementById('dv-photo').onchange = async e => {
        const f = e.target.files[0]; if (!f) return; const st = document.getElementById('dv-pst');
        try { st.textContent = 'Uploading…'; await save(); d = { ...d, ...(await put(`id=${id}&kind=photo`, await shrink(f))) }; draw(); }
        catch (x) { st.textContent = x.message === 'auth' ? '' : (x.message || 'That photo couldn’t be read. Try a JPEG.'); }
      };
      const upload = (inputId, kind, stId, barId, fillId, done) => {
        const el = document.getElementById(inputId); if (!el) return;
        el.onchange = async e => {
          const f = e.target.files[0]; if (!f) return;
          const st = document.getElementById(stId), bar = document.getElementById(barId), fill = document.getElementById(fillId);
          const parts = Math.ceil(f.size / CHUNK); bar.hidden = false;
          try {
            await save();
            for (let i = 0; i < parts; i++) {
              st.textContent = `Uploading ${Math.round(i / parts * 100)}%`; fill.style.width = `${i / parts * 100}%`;
              let tries = 0;
              for (;;) {
                try { d = { ...d, ...(await put(`id=${id}&kind=${kind}&part=${i}&parts=${parts}&size=${f.size}&name=${encodeURIComponent(f.name)}`, f.slice(i * CHUNK, Math.min(f.size, (i + 1) * CHUNK)))) }; break; }
                catch (x) { if (++tries > 2 || /choose|too long|too large|step/.test(x.message)) throw x; await new Promise(r => setTimeout(r, 1500 * tries)); }
              }
            }
            draw(); document.getElementById('dv-msg').textContent = done;
          } catch (x) { bar.hidden = true; st.textContent = x.message || 'Upload failed. Please try again.'; }
        };
      };
      upload('dv-audio', 'audio', 'dv-ast', 'dv-bar', 'dv-fill', 'Recording uploaded.');
      upload('dv-pdf', 'pdf', 'dv-pdst', 'dv-pbar', 'dv-pfill', 'PDF uploaded.');
      const op = document.getElementById('dv-openpdf');
      if (op) op.onclick = async () => {
        const w = window.open('', '_blank'); op.disabled = true; op.textContent = 'Loading…';
        try { const u = await fileUrl(o.id, 'pdf', d.pdf.size, 'application/pdf'); if (w) w.location = u; else location.href = u; op.textContent = 'Open PDF'; }
        catch { w?.close(); op.textContent = 'Couldn’t load. Try again'; }
        op.disabled = false;
      };
      const rm = kind => async e => { if (!confirmIt(e.target, 'Click again to remove')) return; d = { ...d, ...(await api(`/api/admin/delivery?id=${id}&kind=${kind}`, { method: 'DELETE' })) }; if (!d[kind]) delete d[kind]; draw(); };
      document.getElementById('dv-rmp')?.addEventListener('click', rm('photo'));
      document.getElementById('dv-rma')?.addEventListener('click', rm('audio'));
      document.getElementById('dv-rmpdf')?.addEventListener('click', rm('pdf'));
      document.getElementById('dv-save').onclick = async () => { await save(); msg('Saved.'); };
      document.getElementById('dv-prev').onclick = async () => { await save(); window.open(`reading.html?order=${id}&preview=1`, '_blank'); };
      document.getElementById('dv-send').onclick = async e => {
        if (!confirmIt(e.target, d.sentAt ? 'Click again to send a new link' : `Click again to email ${first(o.name)}`)) return;
        try {
          await save();
          const res = await api('/api/admin/delivery', { method: 'POST', body: JSON.stringify({ id: o.id }) });
          await load(); await open(o.id);
          const m = document.getElementById('dv-msg');
          if (m) m.innerHTML = res.emailed ? `Sent. ${esc(first(o.name))} has the link in their inbox.` : `Saved and marked delivered, but the email didn’t go out. Send ${esc(first(o.name))} this link yourself: <a href="${esc(res.link)}">${esc(res.link)}</a>`;
        } catch (x) { if (x.message !== 'auth') msg(x.message); }
      };
    }
    const confirmIt = (btn, text = 'Click again to confirm') => { if (btn.dataset.armed) return true; btn.dataset.armed = 1; btn.dataset.label = btn.textContent; btn.textContent = text; setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = btn.dataset.label; } }, 5000); return false; };
    draw();
  }

  tok ? load().catch(() => {}) : signIn();
}
