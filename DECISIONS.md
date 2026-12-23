# Direction, and what needs your approval

## Proposed direction (revised 18 Dec, after "less Claude, more Le Labo / Chanel")

**Feel.** A maison, not a lifestyle blog. Paper white and near-black only, no warm cream, no earthy accents. Hairline rules, square buttons, generous margins, nothing rounded.

**Type.** Libre Bodoni (a Didone with sturdier thin strokes, chosen for legibility) for headlines, Hanken Grotesk light for reading, and IBM Plex Mono in small capitals for the "lab label" details: N° 01, prices, turnaround, navigation, buttons. Your logo sits centred in the header.

**Imagery.** Natural colour against the monochrome page. Placeholders are undyed linen with card backs drawn from your chevron mark. Photos are in colour (set `"mono": true` on any image in site.json to show it in black and white).

**Homepage order.** Contained hero (type beside one image) → recurring phrase on black → Approach → Readings as two numbered product labels → How it works (N° 01–03) → Sample reading on black → About → FAQ → closing line → black footer with scope statement.

**Purchase flow.** Reading → Your details → Your question (type or voice note) → Review with two consent boxes → hosted checkout → confirmation. No account, nothing charged before checkout.

## Needs your decision before launch

1. **Payment provider eligibility.** Stripe's published list prohibits "psychic services and fortune tellers" only in Japan, Mexico and Thailand, and doesn't name tarot elsewhere. PayPal's Acceptable Use Policy doesn't mention it. Neither is a guarantee. **Settled 18 Dec 2026:** the Stripe account description names tarot openly, so no separate written confirmation is needed. Watch for any review request from Stripe.
2. **AI disclosure.** The brief asks for truthful disclosure if AI is used in fulfilling readings. **Deferred 22 Dec 2026** until Christine moves to a business AI plan (likely ChatGPT Business). Before any customer question, voice note or reading text goes into an AI tool: add “I may use AI tools to transcribe audio or proofread.” to the Privacy notice, add OpenAI to “Who else handles it”, change the FAQ privacy answer to “Yes. Your question and any voice note are stored privately and never sold or used for anything else. I may use an AI tool to transcribe voice notes. Both are deleted after a set period once your reading is delivered.”, and change the voice-note help text to “Your voice note is stored privately and used only for your reading.”
3. **Your name on the site.** About now opens "Hello, I'm Christine." with your portrait, per your note. Confirm you're happy with your first name and photo being public, given that the videos may stay faceless.
4. **About copy.** Drafted from the brief only. No credentials or years are claimed. Please rewrite in your own words.
5. **Refund policy.** Drafted as full refund before you start, no refund after delivery, full refund if you decline a question.
6. **Retention.** Voice notes 30 days and questions 180 days after delivery. Shorter is more private; longer helps if a customer comes back.
7. **Colour.** Now strictly monochrome. If you want one signature note later (packaging, social), it can be added as a single variable.
8. **Capacity display.** Shows how many places are open this week once live (e.g. "3 of 4 still open"). It's factual, but you may prefer to say nothing until the week is full.
9. **Sample reading.** The question and excerpt are invented for illustration and labelled as such. Replace them with a reading you write, and record the sample audio, or remove the player.
10. **Delivery of recorded readings.** v1 assumes you send a private link from your own storage. A built-in secure delivery link can be added later.
11. **Policies.** Privacy and Terms are drafts for review, not legal advice. Some US cities and states have rules on selling "fortune telling"; check yours. **22 Dec 2026:** Christine approved both pages as written and dated them; no attorney review. Draft banners removed; the pages make no claim of legal review.

## Reading delivery (23 Dec 2026)
Finished readings are delivered from the order area: upload the recording (or paste the written reading) and a spread photo, preview, then send. The customer gets a designed email with a private link to a Truly True page with a player and download button. The page and its files are deleted 90 days after delivery (`retention.deleteReadingDaysAfterDelivery` in site.json); the Privacy page says so. Page and email open with "Hi {first name}," (page: one line, "Hi {name}, it was a pleasure to read for you.", editable in site.json copy.reading).
