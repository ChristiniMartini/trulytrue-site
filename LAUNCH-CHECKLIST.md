# Launch checklist

Tick these in order. Nothing here changes your domain or email until you choose to.

## Decisions (see DECISIONS.md)
- [x] Stripe account created; business described openly as tarot readings for reflection (Christine, 18 Dec 2026). No separate written confirmation sought; watch for any review request from Stripe during activation.
- [x] Netlify plan: staying on Free for now (decided 22 Dec 2026), badge stays. Free pauses the site at 0 of 300 monthly credits (15 per publish), so batch changes; upgrade to Personal ($9/mo) if busy
- [x] Launch day (22 Dec 2026): removed the "PRE-LAUNCH ONLY" noindex block from netlify.toml so search engines can find the site
- [ ] Prices, names and weekly capacity approved in `site.json`
- [ ] AI disclosure deferred (22 Dec 2026). Before any customer question, voice note or reading goes into an AI tool: add the AI line to the Privacy notice, list OpenAI under “Who else handles it”, and update the FAQ privacy answer and voice-note help text (wording in DECISIONS.md)
- [x] Privacy notice and Terms approved by Christine and dated 22 Dec 2026 (no attorney review)
- [ ] Reading delivery (built 23 Dec 2026): after publishing, send yourself one test reading and play it on your iPhone (Safari) and laptop
- [ ] After launch: Sebastopol city business license ($27/yr if under $3,000/yr; apply at sebastopol.progressivecloud.net/blwebapplication). No fortune-telling permit needed in Sebastopol
- [ ] Optional: add a PO box to Privacy and Terms once Christine has one. Never use her home address on the site or in emails
- [ ] About copy, name and portrait approved
- [ ] Final photography shot and added; placeholder captions gone
- [x] Sample reading text approved; sample recording player hidden (`showRecording: false`)

## Accounts and configuration
- [x] Netlify site created from the repository (trulytrue-site.netlify.app; production public, previews private)
- [ ] Stripe account verified, business description says "personal tarot readings for reflection, delivered digitally"
- [x] Stripe webhook added with the four events; signing secret saved (sandbox)
- [x] Resend account, sending subdomain verified (`orders.trulytrue.com`, DNS added at GoDaddy via Resend auto-configure, 22 Dec 2026)
- [x] Stripe live branding set (logo and colours)
- [x] Stripe payment methods trimmed to Cards, Apple Pay, Google Pay and Link
- [ ] All variables from `.env.example` set in Netlify
- [x] Order area sign-in works at `/admin.html`
- [ ] Social links added in `site.json` once accounts exist
- [ ] Social preview image (`site/assets/social-preview.jpg`, 1200×630) replaced with a designed version

## Checkout testing (Stripe test mode)
- [x] Written reading: book → pay with test card 4242 4242 4242 4242 → confirmation page shows "Payment received" (18 Dec 2026, sandbox)
- [x] Customer confirmation email arrives, shows order and dates, contains no question text (22 Dec 2026)
- [x] Owner notice arrives at christine@trulytrue.com and links to the order (22 Dec 2026)
- [ ] Recorded reading with an uploaded voice note: plays in the order area
- [ ] Recorded on a phone in Safari and Chrome: voice note records, plays back, uploads
- [ ] Declined card (4000 0000 0000 0002) leaves the order unpaid and sends no emails
- [ ] Abandon checkout: order disappears after 2 days
- [ ] Refund in Stripe: order shows "Refunded"
- [ ] Fill capacity: fifth booking in a week is politely refused before payment
- [ ] `"bookingOpen": false` shows the paused message
- [x] Live secret key (Live app only), live webhook "Truly True Site" (4 events, https://trulytrue.com/api/payment-webhook) and its signing secret set 22 Dec 2026
- [x] One real $35 purchase (TT-GRGDWSWB) and refund, 22 Dec 2026: payment, both emails and refund worked

## Domain (only with your explicit go-ahead)
- [x] Add TrulyTrue.com in Netlify and follow its DNS instructions (22 Dec 2026: GoDaddy A @ → 75.2.60.5, CNAME www → trulytrue-site.netlify.app)
- [x] Confirm Microsoft 365 MX, SPF, DKIM and autodiscover records are untouched
- [x] HTTPS certificate active; `www` redirects to the main domain (22 Dec 2026)
- [x] `SITE_URL` set to `https://trulytrue.com`

## Accessibility and quality
- [ ] Whole booking flow possible with keyboard only; focus always visible
- [ ] VoiceOver (iPhone) reads each step, error and checkbox sensibly
- [ ] Text contrast checked on any new colours
- [ ] Every real photo has meaningful alt text in `site.json`
- [ ] Pages load quickly on a phone on mobile data (Lighthouse, aim for 90+)
- [ ] Tested on iPhone Safari, Android Chrome, and the in-app browsers of Instagram and TikTok
