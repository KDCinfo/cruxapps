# App Architecture: Cruxially (cruxially.com; code name/alias: cruxapps)

Cruxially is the umbrella site for a collection of educational web toys and puzzles. **Rebuilt on
  2026-11-25** from a single static `index.html` into a Nuxt app, so it can take email sign-ups
  (which need a server for their secrets) and share the toys' proven set-up. This file holds
  what's true now. Decisions get recorded here as they're made.

- **The repo:** the folder `cruxapps/cruxapps`, public on GitHub as `KDCinfo/cruxapps` (the
  remote `origin`). We work on `main`; `production` and `staging` are the branches the two Workers
  build from, and working branches are created and used for larger features. This repo began as a
  fresh copy of a private repo, now archived as `KDCinfo/cruxapps-archive`, which keeps the
  earlier history, notes, and the redesign prototypes. **Being public has rules of its own**
  ("This repo is public" in [00-global-rules.md](00-global-rules.md)).
- Anything marked **TBD** is undecided. Don't guess; ask or propose.

## The Cruxially collection

- **The toys:** The Singing Orrery (`singingorrery.com`, the first, whose folder and Claude project
  are a misnomer and inadvertently became named `cruxially`), Clock of Ages (`clockofages.com`),
  The Long Drift (`thelongdrift.com`, built in `cruxapps/c3b1`; joined the collection here
  2026-12-07), and A Fair Guess (`afairguess.com`, built in `cruxapps/c3b2`; joined 2026-12-17).
  Each toy has its own domain, contact address, terms, privacy page, updates and Worker.
- **Each toy is a way of seeing:** the Orrery is harmony, Clock of Ages is time, The Long Drift
  is motion, and A Fair Guess is chance.
- **The collection's shared set-up:** one Stripe account for every toy, billed as Cruxially; one
  Resend account, with every site's list kept apart by its own topic; and one sending domain,
  `cruxially.com` (decided 2026-11-25: `clockofages.com` was removed from Resend and `cruxially.com`
  verified in its place). Each site sends as its own address there: `singingorrery@`,
  `clockofages@`, and this site's `updates@` (in use since 2026-11-25).

## What this site does

- **Lists the toys** (`app/constants/toys.ts`) on the home page as cards (`components/ToyItem.vue`):
  picture, label, name, words and play link, with the small print behind a native `<details>`.
  Then a card for the next toy, with the way to hear about it, and why the collection exists.
  Every word is in the prerendered HTML.
- **Wears a different look each day** (redesigned 2026-11-28; see "Looks" below).
- **Links to each toy's own pages:** `/updates`, `/privacy` and `/terms` each list every live toy's
  page of that kind (`components/ToyDirectory.vue`), so a new live toy appears there by itself.
- **Takes sign-ups for one email,** sent when a new toy joins the collection (decided 2026-11-25).
  The form is on `/updates`; the home page links to it. Double opt-in through `/updates/confirm`,
  with Turnstile on the form, exactly as Clock of Ages does it (from the Orrery). Addresses live
  only at Resend, in the shared segments, opted into this site's `Cruxially` topic
  (`server/utils/resend.ts` explains the cross-site consent rules). Each toy's own release
  news stays on its own site, with its own sign-up and topic.
- **Has a privacy section of its own** on `/privacy`, for the email and hosting;
  the terms page stays a directory.
- **Shows one picture when a link is shared** (added 2026-11-28): `public/og/site.png`, 1200 by 630,
  on every page as `og:image` with a `summary_large_image` card (`composables/usePageMeta.ts`). It's
  a card in the notebook look and the Lilac palette: the wordmark, the home page's heading, and the
  toys as taped photos. The repo's `README.md` shows it too, so GitHub's page for the repo opens
  with it. `scripts/preview-image.html` draws it and `npm run preview-image`
  photographs it; remake it when the heading, the palette or the toys change, and raise
  `PREVIEW_IMAGE.path`'s version (`shared/constants/site.ts`) so Bluesky and the like fetch it again.

## Stack

- **Nuxt 4 on Cloudflare Workers, TypeScript,** in `app/`, set up from Clock of Ages' app
  (2026-11-25): its build scripts, wrangler files, security headers and CSP module, build-variable
  validation, logger, Zod set-up, rate limiting, robots and sitemap, and its email updates code
  (Resend, Turnstile, signed confirmation tokens), with their tests. Server code runs in the
  Workers runtime, not Node.
- **Every page is prerendered,** so its HTML carries its words and meta (link-preview bots don't run
  JavaScript). The Worker itself renders only the not-found page and answers the two email routes.
- **No Tailwind:** custom CSS with design tokens (`app/app/assets/css/`). **Zod** for every input,
  response and build variable (imported from `shared/zod.ts`).
- **TypeScript 6.x, not 7,** while Nuxt's typecheck runs vue-tsc.
- **No database, no sign-in, no payments.** None is planned; the toys have their own.
- **Pinned versions are Clock of Ages'** (its `package-lock.json` seeded this one), so `npm audit`
  reports what it reports there. Upgrade them together.

## Environments

- **Production:** the Worker `cruxapps`, on `cruxially.com` (live on this version since 2026-11-25),
  built by Workers Builds from the `production` branch (root directory `app`, `npm run build:prod`).
- **Staging:** the Worker `cruxapps-staging`, built from the `staging` branch
  (`npm run build:staging`). No custom domain: its `workers.dev` address is turned on in the
  dashboard only while it's being tested, and every deploy turns it off again (`workers_dev:
  false`). Decided 2026-12-07, Cruxially is the first of the Cruxially sites to work this way;
  the toys will follow as they are worked on. The address itself never goes
  in this repo (`app/DEPLOY.md`, section 2).
- **Dev:** `npm run dev` in `app/`, on port 3080. With no settings, the sign-up form answers that
  updates aren't available, and prints the confirmation link it would have sent (`app/.env.example`).
- **Rate-limit `namespace_id`s are unique across the Cloudflare account,** which other Cruxially
  projects share. **This site takes 5001 and 5002 (production) and 5101 and 5102 (staging).**
  `tests/unit/rate-limit.test.ts` holds the IDs the others have taken and fails on a clash; which
  project holds which is in the private notes (`_dev-notes/`).
- **Ports on the Mac:** `npm run dev` on 3080, and the Workers test suite on 8780 (inspector 9280),
  clear of the other projects' (listed in the private notes).

## Looks

The site wears one of several looks each day; a visitor can pin one instead, kept on their device.
  Decided with Keith on 2026-11-28, from prototypes kept in the archive repo
  (`prototypes/redesign/`; `daily/` is the one built).

- **Seven looks, one for each day of the week** (all seven since 2026-11-29): Monday Notebook,
  Tuesday Toy box, Wednesday Cabinet, Thursday Field guide, Friday Postcards, Saturday Trading
  cards, Sunday Almanac. The order in `LOOK_IDS` is the order of the days.
- **Same markup and words in every look,** so nobody misses anything on another day. A look is a
  stylesheet keyed on `<html data-layout>` (`app/assets/css/looks/`); components carry structure
  classes and the looks lay them out. The word pages wear the look through its fonts only, with the
  palette's accents (teal section headings, violet subheadings, accent list marks and underlines)
  so they don't read in two tones.
- **One palette for every look: Lilac** (`assets/css/tokens.css`). Only the layout rotates.
  The logo's mark is drawn in the header so it takes the palette: the C in the accent, the ring and
  speaker in ink, like "crux." around "ially". (The favicons are still the old green PNGs.)
- **How it's picked:** `public/look.js` runs blocking in `<head>`, before the page paints: the
  device's kept look (localStorage, never sent anywhere), or else the look of the day from the
  visitor's own date, the cycle starting on a Monday. The look chooser on the home page
  (`components/LookChooser.vue`, `composables/useLook.ts`) reads what it set and applies a new
  choice at once; the chosen button wears a push-pin. Without JavaScript, the page wears the
  notebook look and the chooser stays hidden. The looks are a design feature, not a test:
  nothing counts which one people keep.
- **Fonts are self-hosted** from `@fontsource` packages (all SIL Open Font License),
  Latin subsets only (`assets/css/fonts.css`); a browser downloads only the current look's.
- **A new look** is an id in `shared/constants/looks.ts` and `public/look.js` (a unit test checks
  they agree), a stylesheet in `assets/css/looks/` (listed in `nuxt.config.ts`), and a name in
  `COPY.looks`. With seven, adding or reordering one moves every later look to a different day.

## Principles every Cruxially site keeps

- **No telemetry, tracking or third-party scripts,** and no outside calls beyond the stack's
  services. This site has no analytics at all (Clock of Ages' optional Web Analytics was left out);
  adding any needs Keith's sign-off, recorded here. Turnstile loads on `/updates` only.
  Self-host fonts and assets (the fonts come from `@fontsource` packages).
- **Security headers and a strict CSP** in production builds (rules in
  [02-coding-standards.md](02-coding-standards.md)).
- **Validate everything a client sends,** enforce anything that matters on the server, and
  rate-limit mutating routes.
- **Never commit secrets, API keys or account IDs,** masked or not; the repo is public. (Resend's
  segment and topic IDs aren't secrets; they're committed in the wrangler files, as the toys do.)
- **No AI calls at runtime, and no ads.**

## Division of labor

- **Keith** orchestrates. He usually handles git (Claude commits or pushes only when he asks),
  owns the domains, service accounts and secrets, sets up Cloudflare and Resend (`app/DEPLOY.md`),
  and decides anything TBD.
- **Claude** designs and implements, and does browser and Playwright testing.

## TBD

- Nothing open.
