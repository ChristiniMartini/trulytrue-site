import { loadSite, loadMode, esc, money, etaFor, chrome } from './common.js';
{
  const [site, mode] = await Promise.all([loadSite(), loadMode()]);
  chrome(site, mode, { home: false });
  const box = document.getElementById('conf'), mail = site.business.email;
  const p = new URLSearchParams(location.search);
  const order = p.get('order'), token = p.get('t');

  const view = (o, demo) => {
    const r = site.readings.find(x => x.id === o.reading) || {};
    const paid = ['paid', 'in_progress', 'delivered'].includes(o.status);
    box.innerHTML = `
      ${demo ? `<div class="notice"><p><b>Demo preview, not a real order.</b> No payment was taken and no email was sent. Once checkout is connected, customers see this page only after their payment is confirmed.</p></div>` : ''}
      <p class="status"><i aria-hidden="true"></i>${demo ? 'Demo: payment would be confirmed here' : paid ? (o.gift ? 'Booked' : 'Payment received') : o.status === 'refunded' ? 'Refunded' : 'Confirming payment'}</p>
      <h1>${paid ? `Thank you, ${esc(String(o.name || "").trim().split(/\s+/)[0])}.` : 'Almost there.'}</h1>
      <p class="lede" style="max-width:60ch">${paid ? `Your question is with me now. I’ll sit with it properly and send your reading to <b>${esc(o.email)}</b>.` : `We’re waiting for the payment provider to confirm. This page will update on its own.`}</p>
      <dl class="review" style="margin-top:40px">
        <div><dt>Order</dt><dd>${esc(o.id)}</dd><span></span></div>
        <div><dt>Reading</dt><dd>${esc(r.name || o.reading)} · ${o.gift ? 'Free' : esc(money(o.amount ?? r.price ?? 0, site.business.currency))}</dd><span></span></div>
        <div><dt>Expected</dt><dd>${esc(o.eta || etaFor(r))}<br><small style="color:var(--muted);font-size:.9rem">${esc(r.turnaround || "")}. I’ll email if anything changes.</small></dd><span></span></div>
        <div><dt>Delivery</dt><dd>${esc(r.delivery || 'By email')}, with a photo of your spread</dd><span></span></div>
      </dl>
      <p style="color:var(--muted);max-width:56ch">${(paid && mode.emailReady) || demo ? `A confirmation email is on its way${demo ? ' (in the live site)' : ''}. If you need to change something, or would like to cancel before I begin, just reply to it or write to` : paid ? 'If you need to change something, or would like to cancel before I begin, write to' : 'Payment can take a minute to confirm. If this page hasn’t updated after a few minutes, write to'} <a href="mailto:${esc(mail)}">${esc(mail)}</a>${paid || demo ? '.' : ` and include your order number, ${esc(o.id)}.`}</p>
      <p style="margin-top:40px"><a class="btn ghost" href="index.html">Back to Truly True</a></p>`;
  };

  if (!mode.live || location.hash === '#demo') {
    let d = {}; try { d = JSON.parse(sessionStorage.getItem('tt-demo') || '{}'); } catch {}
    view({ id: 'TT-DEMO0000', reading: d.reading || site.readings.find(r => r.enabled)?.id, name: d.name || 'Sam', email: d.email || 'you@example.com', status: 'paid' }, true);
  } else if (!order || !token) {
    box.innerHTML = `<h1>We couldn’t find that order.</h1><p>If you’ve paid, your confirmation email has a link back here. Or write to <a href="mailto:${esc(mail)}">${esc(mail)}</a>.</p>`;
  } else {
    let tries = 0;
    const poll = async () => {
      try {
        const r = await fetch(`/api/order-status?order=${encodeURIComponent(order)}&t=${encodeURIComponent(token)}`);
        if (!r.ok) throw 0;
        const o = await r.json(); view(o, false);
        if (o.status === 'new' && ++tries < 20) setTimeout(poll, 3000);
      } catch { box.innerHTML = `<h1>We couldn’t load your order just now.</h1><p>Please refresh in a moment. If you’ve paid and this keeps happening, write to <a href="mailto:${esc(mail)}">${esc(mail)}</a>.</p>`; }
    };
    poll();
  }
}
