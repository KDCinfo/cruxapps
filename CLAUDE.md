# Cruxially (cruxially.com)

**The home of Cruxially, a collection of educational web toys and puzzles.** It lists the toys,
  links to each one's own terms, privacy page and updates, and takes sign-ups for one email:
  when a new toy joins the collection.

- **Where it stands (2026-12-07):** a Nuxt 4 app on Cloudflare Workers in `app/`, rebuilt from the
  original single static `index.html` (in the archived private repo's history), then redesigned: a
  Lilac palette and seven looks, one for each day of the week, which a visitor can pin ("Looks" in
  `.agent/rules/01-app-architecture.md`). Three toys are live: The Singing Orrery, Clock of Ages and
  The Long Drift. A fourth is on the way.
- **The deploy checklist is `app/DEPLOY.md`:** what Keith sets up in Cloudflare and Resend, in order.
- **This repo is public** (`KDCinfo/cruxapps`), and everything committed to it stays public. Read
  "This repo is public" in `.agent/rules/00-global-rules.md` before committing anything. Private
  notes live in `_dev-notes/` (gitignored, its own private repo); if it's there, its `README.md`
  has context that isn't public.

## Naming

- **The folder is `cruxapps`** (`cruxapps/cruxapps`, the repo `KDCinfo/cruxapps`), and so is the
  production Worker. The name keeps this project apart from the Singing Orrery's folder and Claude
  project, which are called `cruxially` because the Orrery was the collection's first app, and it
  didn't have its own name at the time, and so it inadvertently adopted the umbrella name.
- **The product is the Cruxially collection.** Pages, emails and code comments say
  "the Cruxially collection" or "the collection"; a bare "Cruxially" is the exception (the wordmark,
  tight spots), and never `cruxapps`. A toy is "an educational web toy in the Cruxially collection".
  "Growing" fits the collection until such time as I am not able to continue building for it;
  "small" would fit for a while, but would rather not get locked into using it (updated 2026-11-28).
- **Keith's name.** The footer's "Made by KDC-info" and what the law needs (privacy, terms) are
  enough; no taglines, signatures or "made by Keith" lines.

## Keith's conventions (updated 2026-11-25)

- **Two deployed environments, production and staging,** each its own Worker built by Workers Builds
  from its own branch (`production`, `staging`). Dev is `npm run dev` on the Mac. Details are under
  "Environments" in `.agent/rules/01-app-architecture.md`.
- **Wrangler files are named for their environment,** `app/wrangler-staging.jsonc` and
  `app/wrangler-prod.jsonc`, flat, and each environment's build script copies its own to
  `wrangler.jsonc` (gitignored), as the toys do.
- **Git:** Keith usually handles it; Claude commits or pushes only when asked.

The project rules:

See @.agent/rules/00-global-rules.md
See @.agent/rules/01-app-architecture.md
See @.agent/rules/02-coding-standards.md
See @.agent/rules/comments.md
