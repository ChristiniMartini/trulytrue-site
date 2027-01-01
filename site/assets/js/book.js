import { loadSite, loadMode, esc, money, etaFor, chrome } from './common.js';
(async () => {
  const [site, mode] = await Promise.all([loadSite(), loadMode()]);
  chrome(site, mode, { home: false });
  const $ = id => document.getElementById(id);
  const cur = site.business.currency, lim = site.form;
  const offers = site.readings.filter(r => r.enabled);
  const KEY = 'tt-draft';
  const startedAt = Date.now();
  let step = 0, voice = null, mode_ = 'write', code = null;
  const codeFromLink = new URLSearchParams(location.search).get('code') || '';

  if (!site.business.bookingOpen || (mode.live && mode.remaining === 0)) {
    $('f').innerHTML = `<div class="notice"><p>${esc(!site.business.bookingOpen ? site.business.closedMessage : `This week’s readings are taken. Booking reopens ${mode.reopens || 'next week'}.`)}</p></div>`;
    $('prog').hidden = true; return;
  }

  $('choices').innerHTML = offers.map(r => `<label class="opt">
      <input type="radio" name="reading" value="${esc(r.id)}">
      <span class="r" aria-hidden="true"></span>
      <span><h3>${esc(r.name)}</h3><p>${esc(r.summary)}</p><small>${esc(r.format)} · ${esc(r.turnaround)}</small></span>
      <span class="pr" data-price="${esc(r.id)}">${esc(money(r.price, cur))}</span></label>`).join('');
  const prices = () => offers.forEach(r => { const el = document.querySelector(`[data-price="${CSS.escape(r.id)}"]`); if (el) el.textContent = code && (code.reading === 'any' || code.reading === r.id) ? 'Free' : money(r.price, cur); });

  const q = $('question');
  const maxQ = () => sel()?.questionMaxChars || lim.questionMaxChars;
  const count = () => { q.maxLength = maxQ(); $('count').textContent = `${q.value.length} / ${maxQ()}`; $('deep-hint').hidden = !(sel()?.questionMaxChars > lim.questionMaxChars); };
  q.addEventListener('input', count);
  $('vlimit').textContent = `up to ${Math.round(lim.voiceNoteMaxSeconds / 60)} min, ${lim.voiceNoteMaxMB} MB`;

  try {
    const d = JSON.parse(sessionStorage.getItem(KEY) || '{}');
    for (const k of ['name', 'email', 'question']) if (d[k]) $(k).value = d[k];
    if (d.reading) pick(d.reading);
  } catch {}
  const hash = location.hash.slice(1);
  if (offers.some(o => o.id === hash)) pick(hash);
  function pick(id) { const el = document.querySelector(`input[name=reading][value="${CSS.escape(id)}"]`); if (el) el.checked = true; }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ reading: sel()?.id, name: $('name').value, email: $('email').value, question: q.value })); } catch {} };
  $('f').addEventListener('input', () => { save(); aside(); count(); });
  $('f').addEventListener('change', e => {
    if (e.target.type === 'checkbox') $('e-consent').textContent = '';
    if (e.target.name === 'reading') { $('e-reading').textContent = ''; const r = sel(); if (code && code.reading !== 'any' && r && code.reading !== r.id) clearCode(`That code is for ${offers.find(o => o.id === code.reading)?.name || 'a different reading'}.`); }
  });
  count();

  function sel() { return offers.find(o => o.id === document.querySelector('input[name=reading]:checked')?.value); }

  function aside() {
    const r = sel();
    $('aside').innerHTML = r ? `<p class="label" style="margin-bottom:18px">Your reading</p><h3>${esc(r.name)}</h3><p style="margin:0;color:var(--muted);font-size:.9rem">${esc(r.format)}</p>
      <p class="pr">${code ? 'Free' : esc(money(r.price, cur))}</p><ul>${r.includes.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <p class="eta">Expected ${esc(etaFor(r))} if booked now.${r.eta?.hours ? '' : ' Business days only, so weekends and public holidays may add a day or two.'}</p>`
      : `<p class="label" style="margin-bottom:18px">Your reading</p><p style="margin:0;color:var(--muted)">Choose a reading to see what’s included.</p>`;
  }
  aside();

  const setMode = m => {
    mode_ = m;
    $('t-write').setAttribute('aria-pressed', m === 'write'); $('t-voice').setAttribute('aria-pressed', m === 'voice');
    $('w-voice').hidden = m !== 'voice';
    $('question').previousElementSibling.firstChild.textContent = m === 'voice' ? 'Anything to add in writing? (optional) ' : 'Your question ';
  };
  $('t-write').onclick = () => setMode('write');
  $('t-voice').onclick = () => setMode('voice');

  const okTypes = ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg'];
  function setVoice(blob, name) {
    $('e-voice').textContent = '';
    const type = (blob.type || '').split(';')[0];
    if (!okTypes.includes(type)) return $('e-voice').textContent = 'Please use an MP3, M4A, WAV, WebM or OGG audio file.';
    if (blob.size > lim.voiceNoteMaxMB * 1024 * 1024) return $('e-voice').textContent = `That file is over ${lim.voiceNoteMaxMB} MB. A shorter note will work.`;
    const url = URL.createObjectURL(blob), a = $('vplay');
    a.src = url; a.hidden = false; $('vclear').hidden = false; $('vfile').parentElement.hidden = true;
    a.onloadedmetadata = () => { if (isFinite(a.duration) && a.duration > lim.voiceNoteMaxSeconds + 2) { clearVoice(); $('e-voice').textContent = `Please keep your voice note under ${Math.round(lim.voiceNoteMaxSeconds / 60)} minutes.`; } };
    voice = { blob, name: name || 'voice-note' };
  }
  function clearVoice() { voice = null; $('vplay').hidden = true; $('vplay').removeAttribute('src'); $('vclear').hidden = true; $('vfile').value = ''; $('vfile').parentElement.hidden = false; }
  $('vfile').onchange = e => e.target.files[0] && setVoice(e.target.files[0], e.target.files[0].name);
  $('vclear').onclick = clearVoice;

  let rec = null, timer = 0;
  if (!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)) { $('rec').hidden = true; $('rec-status').textContent = 'Upload a recording from your phone or computer.'; }
  $('rec').onclick = async () => {
    const b = $('rec');
    if (rec) { rec.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); clearInterval(timer); b.classList.remove('on'); b.setAttribute('aria-label', 'Start recording');
        $('rec-status').textContent = 'Recorded. Listen back below, or record again.'; setVoice(new Blob(chunks, { type: rec.mimeType.split(';')[0] }), 'voice-note'); rec = null; };
      rec.start(); b.classList.add('on'); b.setAttribute('aria-label', 'Stop recording');
      let s = 0; $('rec-status').textContent = 'Recording… 0:00';
      timer = setInterval(() => { s++; $('rec-status').textContent = `Recording… ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s >= lim.voiceNoteMaxSeconds) rec?.stop(); }, 1000);
    } catch { $('rec-status').textContent = "Your browser didn’t allow the microphone. You can upload a recording instead."; }
  };

  const err = (id, msg, field) => { $(id).textContent = msg || ''; if (field) $(field).setAttribute('aria-invalid', !!msg); return !msg; };
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  function valid(s) {
    if (s === 0) return err('e-reading', sel() ? '' : 'Please choose a reading.');
    if (s === 1) {
      const a = err('e-name', $('name').value.trim() ? '' : 'Please add a name for your reading.', 'name');
      const b = err('e-email', emailOk($('email').value.trim()) ? '' : 'Please check your email address.', 'email');
      return a && b;
    }
    if (s === 2) {
      if (voice) return err('e-question', '', 'question');
      const v = q.value.trim();
      return err('e-question', v.length < 10 ? (mode_ === 'voice' ? 'Please record or upload a voice note, or write your question.' : 'Please share your question, even briefly.') : '', 'question');
    }
    if (s === 3) return err('e-consent', $('c-scope').checked && $('c-privacy').checked ? '' : 'Please confirm both statements to continue.');
    return true;
  }

  function review() {
    const r = sel(), rows = [
      ['Reading', `${r.name} · ${code ? 'Free' : money(r.price, cur)}`, 0],
      ['Name', $('name').value.trim(), 1],
      ['Email', $('email').value.trim(), 1],
      ['Question', q.value.trim() || '(no written question)', 2, 'q'],
      ...(voice ? [['Voice note', 'Attached', 2]] : []),
      ['Delivery', `${r.delivery}, expected ${etaFor(r)}`, null]
    ];
    $('review').innerHTML = rows.map(([k, v, s, cls]) => `<div><dt>${esc(k)}</dt><dd class="${cls || ''}">${esc(v)}</dd>${s === null ? '<span></span>' : `<button type="button" class="link" data-go="${s}" aria-label="Edit ${esc(k.toLowerCase())}">Edit</button>`}</div>`).join('');
    $('review').querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
    $('demo-notice').hidden = mode.live;
    if (code && code.reading !== 'any' && code.reading !== r.id) clearCode(`That code is for ${offers.find(o => o.id === code.reading)?.name || 'a different reading'}.`);
  }

  function go(s) {
    step = s;
    document.querySelectorAll('.step').forEach(el => el.hidden = +el.dataset.step !== s);
    [...$('prog').children].forEach((li, i) => { li.className = i === s ? 'on' : i < s ? 'done' : ''; li.toggleAttribute('aria-current', i === s); });
    $('back').hidden = s === 0;
    const last = s === 3;
    if (last) review();
    const cb = $('codebox'); if (last) $('code-spot').append(cb); else document.querySelector(`.step[data-step="${s}"]`).append(cb);
    cb.hidden = !(last || s <= entry);
    $('next').innerHTML = last ? (code ? 'Book my reading' : mode.live ? `Continue to secure checkout` : `Preview confirmation (demo)`) : `Continue`;
    $(`s${s}`).focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  $('back').onclick = () => go(Math.max(0, step - 1));

  function clearCode(msg = '') {
    code = null; $('code-ok').hidden = true; $('code-row').hidden = false;
    $('e-code').textContent = msg; aside(); prices(); if (step === 3) { review(); $('next').innerHTML = mode.live ? 'Continue to secure checkout' : 'Preview confirmation (demo)'; }
  }
  async function applyCode() {
    const v = $('code').value.trim(); $('e-code').textContent = '';
    if (!v) { $('e-code').textContent = 'Please enter your code.'; return; }
    if (!mode.live) { $('e-code').textContent = 'Codes work on the live site.'; return; }
    const b = $('code-apply'); b.disabled = true;
    try {
      const r = await fetch('/api/code', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: v, reading: sel()?.id }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || 'That code couldn’t be checked just now. Please try again.');
      code = { value: v, reading: j.reading };
      if (j.reading !== 'any' && !sel()) pick(j.reading);
      const name = j.reading === 'any' ? '' : offers.find(o => o.id === j.reading)?.name;
      $('code-row').hidden = true; $('code-msg').textContent = `Code applied${name ? ` for ${name}` : ''}. There’s nothing to pay.`; $('code-ok').hidden = false;
      prices(); aside(); save(); if (step === 3) { review(); $('next').innerHTML = 'Book my reading'; }
    } catch (x) { $('e-code').textContent = x.message; }
    b.disabled = false;
  }
  $('code-apply').onclick = applyCode;
  $('code').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } });
  $('code-rm').onclick = () => { clearCode(); $('code').value = ''; $('code').focus(); };
  if (codeFromLink) { $('code').value = codeFromLink; applyCode(); }

  $('f').addEventListener('submit', async e => {
    e.preventDefault();
    if (!valid(step)) { document.querySelector('[aria-invalid=true]')?.focus(); return; }
    if (step < 3) return go(step + 1);
    if (!mode.live) { try { sessionStorage.setItem('tt-demo', JSON.stringify({ reading: sel().id, name: $('name').value.trim(), email: $('email').value.trim() })); } catch {} location.href = 'thanks.html#demo'; return; }

    const btn = $('next'); btn.disabled = true; btn.textContent = code ? 'Booking your reading…' : 'Opening secure checkout…'; $('e-submit').textContent = '';
    const fd = new FormData();
    fd.set('reading', sel().id); fd.set('name', $('name').value.trim()); fd.set('email', $('email').value.trim());
    fd.set('question', q.value.trim()); fd.set('consentScope', 'yes'); fd.set('consentPrivacy', 'yes');
    if ($('c-news')?.checked) fd.set('newsletter', 'yes');
    fd.set('website', $('website').value); fd.set('elapsed', String(Date.now() - startedAt));
    if (voice) fd.set('voice', voice.blob, voice.name);
    if (code) fd.set('code', code.value);
    if (mode.turnstileSiteKey && window.turnstile) fd.set('cf-turnstile-response', window.turnstile.getResponse() || '');
    try {
      const r = await fetch('/api/orders', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !(j.checkoutUrl || j.next)) throw new Error(j.error || 'Something went wrong. Nothing has been charged. Please try again.');
      try { sessionStorage.removeItem(KEY); } catch {}
      location.href = j.checkoutUrl || j.next;
    } catch (x) { $('e-submit').textContent = x.message; btn.disabled = false; go(3); }
  });

  if (mode.live && mode.turnstileSiteKey) {
    const sc = document.createElement('script');
    sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; sc.async = true;
    sc.onload = () => window.turnstile?.render('#ts', { sitekey: mode.turnstileSiteKey, theme: 'light' });
    document.head.append(sc);
  }

  const entry = sel() && hash ? 1 : 0;
  go(entry);
})();
