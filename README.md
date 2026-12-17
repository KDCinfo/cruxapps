# Cruxially

<a href="https://cruxially.com"><img src="app/public/og/site.png" width="600" alt="The Cruxially collection: toys for people who like to know how things work. The Singing Orrery, Clock of Ages, The Long Drift and A Fair Guess, taped up like photos."></a>

The source of [cruxially.com](https://cruxially.com), the home of the Cruxially collection: free
  educational web toys and puzzles for people who like to know how things work.

The site lists the toys, links to each one's own terms, privacy page and updates, and takes sign-ups
  for one email, sent when a new toy joins the collection. The toys so far:

- [The Singing Orrery](https://singingorrery.com): hear the planets sing.
- [Clock of Ages](https://clockofages.com): travel through the history of timekeeping.
- [The Long Drift](https://thelongdrift.com): set a bottle adrift on real ocean currents.
- [A Fair Guess](https://afairguess.com): guess tomorrow's number.

## A note from the site owner

As a web app creator open to clients, I'm building the Cruxially collection as a portfolio to help
  demonstrate the building of a brand, and provide hands-on experiences of the level of detail and
  work that I am able to offer.

For instance, in The Long Drift web app, the ocean retrieves live data every 24 hours, but it
  advances the ocean's currents every hour (so thrown bottles can enter the shared ocean). Advancing
  the currents involves hitting the Neon database, which can cost CU-hrs. Having the wherewithal to
  inject rate limiting options, like allowing the site owner to throttle back the ocean advances to
  every 3, 6, or 12 hours, helps in keeping the project within the database's monthly tier limits.

In addition to the development aspects of these apps, I hope web apps like The Long Drift are both
  informative and entertaining, as that is the goal for all the apps I create. Apps don't have to
  be stiff if you're willing to think outside the box. - Keith DC

## What's inside

- **Nuxt 4 on Cloudflare Workers, in TypeScript,** in [`app/`](app). Every page is prerendered,
  so its HTML carries its words; the Worker itself answers only the not-found page and
  the two email routes.
- **Seven looks, one for each day of the week.** Same markup and words every day; only the stylesheet
  changes ([`app/app/assets/css/looks/`](app/app/assets/css/looks)). A tiny blocking script,
  [`public/look.js`](app/public/look.js), picks the day's look from the visitor's own date before
  the first paint, and a visitor can pin one instead (kept on their device, never sent anywhere).
- **Email sign-ups with double opt-in,** through [Resend](https://resend.com), with Cloudflare
  Turnstile on the form and a signed, expiring confirmation link. The site stores no addresses.
- **No tracking, analytics, ads or third-party scripts.** Fonts and pictures are self-hosted, and
  production sends a strict content security policy.
- **Custom CSS with design tokens** (no Tailwind), **Zod** for every input and setting, and tests in
  Vitest and Playwright, including a run against a production build in the local Workers runtime.

## Running it locally

Node 24 (see [`app/.nvmrc`](app/.nvmrc)):

```bash
cd app
npm ci
npm run dev
```

Then open <http://localhost:3080>. The whole site works with no settings; the sign-up form answers
  that updates aren't available and prints the confirmation link it would have sent.
  [`app/.env.example`](app/.env.example) lists the optional local settings.

```bash
npm run lint
npm run typecheck
npm test                  # Vitest
npm run test:e2e          # Playwright against the dev server
npm run test:e2e:workers  # Playwright against a production build in the Workers runtime
```

Deploying (Cloudflare Workers Builds, Resend and Turnstile) is in [`app/DEPLOY.md`](app/DEPLOY.md).
  The project's conventions are in [`.agent/rules/`](.agent/rules).

## Security

If you find a security problem, please write to hello@cruxially.com rather than opening a public issue.

## License

The code is under the [MIT License](LICENSE). The name Cruxially, the logo, the site's words and the
  pictures of the toys aren't covered by it: all rights reserved. The fonts come from
  [Fontsource](https://fontsource.org) packages under the SIL Open Font License.
