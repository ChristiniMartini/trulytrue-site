import { loadSite, loadMode, esc, money, photo, chrome, reveal } from './common.js';
{
  const [site, mode] = await Promise.all([loadSite(), loadMode()]);
  const c = site.copy, $ = id => document.getElementById(id);
  const get = k => k.split('.').reduce((o, p) => o?.[p], c);
  document.querySelectorAll('[data-c]').forEach(el => { const v = get(el.dataset.c); if (typeof v === 'string') el.textContent = v; });
  chrome(site, mode);

  $('ph-hero').innerHTML = photo(site.images.hero, 'hero', true);
  $('ph-portrait').innerHTML = photo(site.images.portrait, 'hands');
  if (site.images.portrait?.mono) $('ph-portrait').classList.add('mono');
  $('app-body').innerHTML = c.approach.body.map(p => `<p>${esc(p)}</p>`).join('');
  $('themes').innerHTML = c.approach.themes.map(t => `<li>${esc(t)}</li>`).join('');
  $('about-body').innerHTML = c.about.body.map(p => `<p>${esc(p)}</p>`).join('');

  /* readings: only enabled offers are shown and sold */
  const cur = site.business.currency;
  const offers = site.readings.filter(r => r.enabled);
  const open = site.business.bookingOpen;
  $('offers').innerHTML = offers.map((r, i) => `<article class="offer rv" aria-labelledby="o-${esc(r.id)}">
      <p class="no">N° ${String(i + 1).padStart(2, '0')}</p>
      <h3 id="o-${esc(r.id)}">${esc(r.name)}</h3>
      <p class="fmt">${esc(r.format)}</p>
      <p class="sum">${esc(r.summary)}</p>
      <dl class="spec">
        <div><dt>Price</dt><dd>${esc(money(r.price, cur))}</dd></div>
        <div><dt>Turnaround</dt><dd>${esc(r.turnaround)}</dd></div>
        <div><dt>Delivery</dt><dd>${esc(r.delivery)}</dd></div>
      </dl>
      <ul class="inc">${r.includes.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <a class="btn${open ? '' : ' ghost'}" href="book.html#${esc(r.id)}" ${open ? '' : 'aria-disabled="true" tabindex="-1"'}>Choose this reading<span class="sr">: ${esc(r.name)}</span></a>
    </article>`).join('');

  /* availability: the server is the source of truth; the demo shows the configured weekly number */
  const W = ['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
  const word = n => W[n] ?? String(n);
  let capText = `${c.readings.capacityNote}`;
  if (!open) capText = site.business.closedMessage;
  else if (mode.live && typeof mode.remaining === 'number') {
    capText = mode.remaining > 0
      ? `${c.readings.capacityNote} ${word(mode.remaining)[0].toUpperCase() + word(mode.remaining).slice(1)} of ${word(site.business.weeklyCapacity)} still open this week.`
      : `This week’s readings are taken. Booking reopens ${esc(mode.reopens || 'next week')}.`;
  } else capText += ` Currently ${word(site.business.weeklyCapacity)} a week.`;
  $('cap').textContent = capText;
  const lv = c.readings.live;
  if (lv && lv.text) $('live').innerHTML = `${esc(lv.text)} <a href="mailto:${esc(site.business.email)}?subject=${encodeURIComponent('Live reading')}">${esc(lv.link || 'Get in touch.')}</a>`;
  else $('live').remove();

  $('steps').innerHTML = c.how.steps.map((s, i) => `<li><span class="no">${['One', 'Two', 'Three', 'Four', 'Five'][i]}</span><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`).join('');

  const sm = c.sample;
  $('h-sam').textContent = `“${sm.question}”`;
  const sp = site.images.spread;
  if (sp && sp.src) {
    $('spread').className = 'spread-photo rv';
    $('spread').removeAttribute('role');
    $('spread').innerHTML = photo(sp, 'hero') + `<ol class="cards">${sm.cards.map(k => `<li><span class="sr">${esc(k.name)}: </span>${esc(k.position || k.name)}</li>`).join('')}</ol>`;
  } else {
    $('spread').innerHTML = sm.cards.map(k => `<div class="card" role="listitem"><div class="face" aria-hidden="true"><span class="num">${esc(k.numeral)}</span><span class="nm">${esc(k.name)}</span></div><p class="pos"><span class="sr">${esc(k.name)}, </span>${esc(k.position || '')}</p></div>`).join('');
  }
  if (!sm.disclaimer) document.querySelector('#sample .disc')?.remove();
  if (!sm.showRecording) document.querySelector('#sample .player')?.remove();
  $('excerpt').innerHTML = sm.excerpt.map(p => `<p>${esc(p)}</p>`).join('');

  $('faq-list').innerHTML = c.faq.items.map(f => `<details><summary>${esc(f.q)}</summary><div><p>${esc(f.a)}</p></div></details>`).join('');
  const m = $('faq-mail'); m.href = `mailto:${site.business.email}`; m.textContent = site.business.email;

  reveal();
}
