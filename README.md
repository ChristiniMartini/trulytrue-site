# Truly True website

A small, fast website for TrulyTrue.com: a homepage, a four-step booking flow, a confirmation page, draft policy pages, and a private order area. It runs on Netlify with no database and no monthly software beyond your payment and email providers.

**Status: prototype.** Everything you can see works in demo mode. Payments, emails and voice-note storage only switch on once the accounts below are connected. Until then the site says so on every page and never pretends a payment or email happened.

---

## What's where

| You want to change… | Edit this |
| --- | --- |
| Prices, which readings are on sale, weekly capacity, pausing bookings | `site/content/site.json` → `business` and `readings` |
| Any wording on the homepage, FAQ, sample reading, About | `site/content/site.json` → `copy` |
| Photos | Put files in `site/assets/`, then set `images.hero.src` etc. in `site.json` |
| Colours and fonts | Top of `site/assets/css/site.css` (the `:root` block) |
| Page title, Google description, social share preview | The top of `site/index.html` |
| Privacy notice / Terms | `site/privacy.html`, `site/terms.html` (drafts, not legally reviewed) |
| How long private data is kept | `site.json` → `retention` |

Prices are in **cents**: `3500` is $35. The server reads the same file, so the price customers pay always matches the price on the page.

To turn on **Time Together** later, set its `"enabled"` to `true`. To pause all bookings, set `"bookingOpen": false`.

Photography: any empty `src` shows a soft placeholder with the art-direction note for that shot. Use JPG or WebP, about 2000px on the long edge, under 400 KB.

## How an order flows

1. Customer chooses a reading, adds name, email and one question (typed or a voice note up to 2 minutes), ticks two consent boxes, and reviews.
2. The server checks everything again, checks this week's capacity, stores the order privately as **new**, and sends the customer to the payment provider's hosted checkout. Card details never touch this site.
3. When the provider confirms payment (a signed webhook), the order becomes **paid**. The customer gets a confirmation email with their order details and expected dates. You get a short notice that links to the order area. The question itself is never put in email.
4. You open `trulytrue.com/admin.html`, sign in with your passphrase, read the question or play the voice note, and mark it **in progress** → **delivered**. Refunds made in the payment dashboard mark the order **refunded** automatically.
5. Deliver the reading by replying to the customer from christine@trulytrue.com, with the spread photo attached, and for recorded readings a private link (for example an unlisted, link-only file from your own cloud storage).
6. A daily clean-up deletes unpaid checkouts after 2 days, voice notes 30 days after delivery, and questions 180 days after delivery.

## Setting it up (about an hour, once)

1. **Code:** put this folder in a private GitHub repository (or drag-and-drop deploy it in Netlify).
2. **Netlify:** create a site from the repository. No build command is needed; the publish folder is `site`.
3. **Stripe** (or another provider, see "Payments" below): create an account, stay in **test mode**, and copy the secret key. Add a webhook endpoint `https://YOUR-SITE/api/payment-webhook` listening for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired` and `charge.refunded`; copy its signing secret.
4. **Resend** (email): create an account, verify a sending subdomain such as `orders.trulytrue.com`. This adds a few DNS records. Ask before changing anything that touches your Microsoft 365 mail records; a separate subdomain avoids that.
5. **Environment variables:** in Netlify, open the app → Manage → Keys and secrets (older dashboards: Site configuration → Environment variables), add everything in `.env.example`. Choose a long `ADMIN_PASSWORD` and a random 64-character `SESSION_SECRET`.
6. Redeploy. The blue "prototype" banner disappears once checkout is configured.
7. Work through `LAUNCH-CHECKLIST.md` with Stripe in test mode before switching to live keys.

### Payments
The checkout is behind a small adapter (`netlify/lib/payments/`). Stripe is implemented. To use another provider, a developer adds one file with the same three functions and sets `PAYMENT_PROVIDER`. **Describe the business openly as tarot readings when you activate your provider account** for your country (see `DECISIONS.md`).

### Spam protection
A hidden honeypot field, a minimum-time check and rate limits are on by default. For extra protection add free Cloudflare Turnstile keys (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`).

## For a developer

- Plain HTML, CSS and ES modules, no build step. Content is rendered from `site/content/site.json`.
- Netlify Functions v2 in `netlify/functions/`, shared code in `netlify/lib/`, private storage in Netlify Blobs (`orders`, `voice-notes`, `order-index`).
- Endpoints: `GET /api/config`, `POST /api/orders`, `POST /api/payment-webhook`, `GET /api/order-status`, `POST /api/admin/login`, `GET|PATCH|DELETE /api/admin/orders`, `GET /api/admin/audio`, plus the scheduled `cleanup`.
- `npm install && npm test` runs unit tests for validation, webhook signatures, admin tokens, capacity weeks and delivery dates. `npx netlify dev` runs everything locally; use `stripe listen --forward-to localhost:8888/api/payment-webhook` for end-to-end tests.

## Editing notes for site.json

Each reading’s delivery promise is set by "eta": use { "hours": 48 } or { "businessDays": [3, 5] }, and keep "turnaround" (the words shown) matching. Prices are in cents (3500 = $35). Save, then redeploy.
