import { loadSite, loadMode, esc, chrome } from './common.js';
{
  const [site, mode] = await Promise.all([loadSite(), loadMode()]);
  chrome(site, mode, { home: false });
  const box = document.getElementById('rd'), mail = site.business.email;
  const p = new URLSearchParams(location.search);
  const order = p.get('order') || '', t = p.get('t') || '';
  const preview = p.get('preview') === '1';
  const auth = preview ? { authorization: `Bearer ${sessionStorage.getItem('tt-admin') || ''}` } : {};
  const api = (extra = '') => `/api/reading?order=${encodeURIComponent(order)}&t=${encodeURIComponent(t)}${extra}`;
  const EXT = { 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/webm': 'webm', 'audio/ogg': 'ogg' };
  const longDate = d => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const clock = s => !isFinite(s) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const paras = s => String(s || '').trim().split(/\n\s*\n/).map(x => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('');

  const missing = () => {
    document.title = 'Reading not found | Truly True';
    box.innerHTML = `<div class="wrap miss"><h1>This link has closed, or isn’t quite right.</h1>
      <p>Reading pages stay open for ${site.retention.deleteReadingDaysAfterDelivery || 90} days. If you need yours again, write to <a href="mailto:${esc(mail)}">${esc(mail)}</a> with your order number and I’ll help.</p></div>`;
  };

  async function wholeFile(kind, size, type, onProgress) {
    const parts = []; let got = 0;
    while (got < size) {
      const r = await fetch(api(`&kind=${kind}`), { headers: { ...auth, range: `bytes=${got}-` } });
      if (!r.ok) throw new Error('download');
      const b = await r.arrayBuffer(); if (!b.byteLength) throw new Error('download');
      parts.push(b); got += b.byteLength; onProgress?.(got / size);
    }
    return new Blob(parts, { type });
  }

  (async () => {
  if (!order || (!t && !preview)) return missing();
  let d;
  try { const r = await fetch(api(), { headers: auth }); if (!r.ok) throw 0; d = await r.json(); } catch { return missing(); }

  const recorded = !!d.audio, rc = site.copy.reading || {};
  const rdef = site.readings.find(x => x.name === d.reading) || {};
  const fu = rdef.followUpDays && d.sentAt ? new Date(new Date(d.sentAt).getTime() + rdef.followUpDays * 864e5) : null;
  box.innerHTML = `
    ${d.preview ? '<div class="prev">Preview. This is what your customer will see.</div>' : ''}
    <section class="rd-band"><div class="wrap">
      <p class="label">${esc(d.reading)}</p>
      <h1>${esc((rc.greeting || 'Hi {name},').replace('{name}', d.name || 'there'))}</h1>
      ${rc.lede ? `<p class="lede rd-lede">${esc(rc.lede)}</p>` : ''}
      ${d.question ? `<div class="asked"><p class="label">You asked</p><p>“${esc(d.question)}”</p></div>` : ''}
    </div></section>
    <section class="rd"><div class="wrap"><div class="sgrid${d.photo ? '' : ' solo'}"><div>
        ${d.photo ? `<figure style="margin:0"><div class="pic" id="pic"><img alt="Your spread, as it was laid out for this reading" id="spimg"></div><small class="label" style="margin:14px 0 0">Your spread</small></figure>` : ''}
      </div><div>
        ${recorded ? `<p class="label" style="margin-bottom:18px">Your recording</p><div class="player" id="pl">
            <button type="button" id="pp" aria-label="Play your reading"><svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path id="ico" d="M0 0 L14 8 L0 16Z" fill="currentColor"/></svg></button>
            <div class="track"><input type="range" class="seek" id="sk" min="0" max="1000" value="0" step="1" aria-label="Position in your reading"><div class="times"><small id="cur">0:00</small><small id="dur">Recording</small></div></div>
          </div>
          <button type="button" class="dl" id="dl">Download the recording</button>` : ''}
        ${d.pdf ? `<div class="rd-pdf"><p class="label" style="margin-bottom:14px">Your reading</p><p>${recorded ? 'A copy of your reading to keep, as a PDF.' : 'Your reading is ready as a PDF, laid out to read slowly or print.'}</p><p class="rd-pdf-act"><a class="btn" id="pdf" href="#" target="_blank" rel="noopener" aria-disabled="true">Open your reading</a><a class="dl" id="pdfdl" href="#">Download the PDF</a></p><small class="rd-pdf-st" id="pdfst" role="status"></small></div>` : ''}
        ${d.text ? `<div class="excerpt">${paras(d.text)}</div>` : ''}
        ${d.note ? `<div class="note">${paras(d.note)}</div>` : ''}
        <p class="sig">Christine</p>
      </div></div>
    </div></section>
    <div class="after"><div class="wrap"><div>
      <p>This page is private to you and stays open until <b>${esc(longDate(d.availableUntil))}</b>.${recorded ? ' Download the recording if you’d like to keep it.' : d.pdf ? ' Save the PDF if you’d like to keep it.' : ''}</p>
      ${fu ? `<p>Your reading includes one follow-up question. Reply to your email with it by <b>${esc(longDate(fu))}</b> and I’ll answer it briefly in writing.</p>` : ''}
      <p>Questions? Reply to your email, or write to <a href="mailto:${esc(mail)}">${esc(mail)}</a>.</p>
    </div></div></div>`;
  document.title = `Your reading | Truly True`;

  if (d.photo) {
    const img = document.getElementById('spimg');
    if (preview) {
      fetch(api('&kind=photo'), { headers: auth }).then(r => r.ok ? r.blob() : null).then(b => { if (b) img.src = URL.createObjectURL(b); });
    } else img.src = api('&kind=photo');
  }

  if (d.pdf) {
    const btn = document.getElementById('pdf'), st = document.getElementById('pdfst');
    const fname = `Truly True Reading${d.name ? ` for ${d.name}` : ''}.pdf`;
    let url = null;
    const get = () => url ? Promise.resolve(url) : wholeFile('pdf', d.pdf.size, 'application/pdf', f => { st.textContent = `Preparing ${Math.round(f * 100)}%`; })
      .then(b => { url = URL.createObjectURL(new File([b], fname, { type: 'application/pdf' })); st.textContent = ''; btn.href = url; btn.removeAttribute('aria-disabled'); const dl = document.getElementById('pdfdl'); dl.href = url; dl.download = fname; return url; });
    get().catch(() => { st.textContent = 'Couldn’t prepare the PDF. Tap to try again.'; });
    [btn, document.getElementById('pdfdl')].forEach(a => a.addEventListener('click', e => { if (url) return; e.preventDefault(); get().then(() => a.click()).catch(() => { st.textContent = 'That didn’t work. Please try again.'; }); }));
  }

  if (recorded) {
    const a = new Audio(); a.preload = 'metadata';
    const pp = document.getElementById('pp'), ico = document.getElementById('ico'), sk = document.getElementById('sk');
    const cur = document.getElementById('cur'), dur = document.getElementById('dur');
    const PLAY = 'M0 0 L14 8 L0 16Z', PAUSE = 'M0 0 H4.5 V16 H0Z M9.5 0 H14 V16 H9.5Z';
    let seeking = false;
    const paint = () => { const f = a.duration ? a.currentTime / a.duration : 0; if (!seeking) sk.value = Math.round(f * 1000); sk.style.setProperty('--p', `${f * 100}%`); cur.textContent = clock(a.currentTime); };
    a.addEventListener('loadedmetadata', () => { dur.textContent = clock(a.duration); paint(); });
    a.addEventListener('timeupdate', paint);
    a.addEventListener('play', () => { ico.setAttribute('d', PAUSE); pp.setAttribute('aria-label', 'Pause'); });
    a.addEventListener('pause', () => { ico.setAttribute('d', PLAY); pp.setAttribute('aria-label', 'Play your reading'); });
    a.addEventListener('ended', () => { a.currentTime = 0; paint(); });
    a.addEventListener('error', () => { dur.textContent = 'Couldn’t load. Try Download.'; });
    sk.addEventListener('input', () => { seeking = true; if (a.duration) { cur.textContent = clock(sk.value / 1000 * a.duration); sk.style.setProperty('--p', `${sk.value / 10}%`); } });
    sk.addEventListener('change', () => { if (a.duration) a.currentTime = sk.value / 1000 * a.duration; seeking = false; });
    if (preview) {
      dur.textContent = 'Loading…';
      wholeFile('audio', d.audio.size, d.audio.type, f => { dur.textContent = `Loading ${Math.round(f * 100)}%`; })
        .then(b => { a.src = URL.createObjectURL(b); }).catch(() => { dur.textContent = 'Couldn’t load the preview.'; });
    } else a.src = api('&kind=audio');
    pp.addEventListener('click', () => a.paused ? a.play().catch(() => {}) : a.pause());

    const dl = document.getElementById('dl');
    dl.addEventListener('click', async () => {
      const label = dl.textContent; dl.disabled = true;
      try {
        const b = await wholeFile('audio', d.audio.size, d.audio.type, f => { dl.textContent = `Preparing ${Math.round(f * 100)}%`; });
        const u = URL.createObjectURL(b), link = Object.assign(document.createElement('a'), { href: u, download: `Truly True reading ${d.id}.${EXT[d.audio.type] || 'audio'}` });
        document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(u), 60e3);
        dl.textContent = 'Downloaded';
      } catch { dl.textContent = 'Download didn’t work. Please try again.'; }
      dl.disabled = false; setTimeout(() => { dl.textContent = label; }, 4000);
    });
  }
  })();
}
