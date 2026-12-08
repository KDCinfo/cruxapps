# Deploying Cruxially (cruxially.com)

What the site owner (Keith) sets up, in order. The site is a Nuxt app on Cloudflare Workers in
   `app/`; every page is prerendered and served as a static asset, and the Worker answers only
   the not-found page and the two email routes.

- Without any email settings, the whole site works: the form on `/updates` says updates aren't
   available yet, and its routes answer `503`.
- Nothing here is a secret except the values marked **Secret**,
   which go only in the Worker's dashboard.

## 1. The production Worker's build settings

The site lives in `app/` and needs a build. The same settings apply whenever the Worker is connected to a repository.

Cloudflare dashboard → **Workers & Pages** → `cruxapps` → **Settings** → **Build**:

| Setting | Value |
|---|---|
| Git repository / branch | `KDCinfo/cruxapps`, `production` |
| **Root directory** | `app` |
| **Build command** | `npm run build:prod` |
| **Deploy command** | `npx wrangler deploy` |

Node comes from `app/.nvmrc` (24). `npm run build:prod` copies `wrangler-prod.jsonc` to
   `wrangler.jsonc` and builds; the Worker's name there is `cruxapps`, which must match the Worker's.

**Build variables** (same page, **Variables and secrets** under Build):

| Name | Value |
|---|---|
| `NUXT_PUBLIC_SITE_URL` | `https://cruxially.com` |
| `NUXT_PUBLIC_ALLOW_INDEXING` | `true` |
| `NUXT_PUBLIC_TURNSTILE_SITE_KEY` | The site key (6.3), once there is one. |

A misspelled value fails the build with a message naming the variable, and so does
   a missing `NUXT_PUBLIC_SITE_URL`.

The custom domain (`cruxially.com`) is production's only address: every deploy keeps its
   `workers.dev` address and preview URLs off (`workers_dev: false`, `preview_urls: false`).

## 2. The staging Worker

**Workers & Pages** → **Create** → **Import a repository** → `KDCinfo/cruxapps`:

| Setting | Value |
|---|---|
| Worker name | `cruxapps-staging` (must match `wrangler-staging.jsonc`) |
| Branch | `staging` |
| Root directory | `app` |
| Build command | `npm run build:staging` |
| Deploy command | `npx wrangler deploy` |

Build variables: `NUXT_PUBLIC_SITE_URL` = the staging Worker's own `workers.dev` origin
   (`https://cruxapps-staging.<account subdomain>.workers.dev`; **Settings** → **Domains & Routes**
   shows it), and `NUXT_PUBLIC_TURNSTILE_SITE_KEY` once there is one. **Not**
   `NUXT_PUBLIC_ALLOW_INDEXING`: staging stays out of search results (`noindex` on every response,
   and a `robots.txt` that disallows everything).

### Staging's address: off except while testing

Staging has no custom domain (decided 2026-12-07: a staging subdomain gets found and hit once it
   exists). Its only address is its `workers.dev` one, and that stays off except while it's being
   tested. **Never write that address in this repo:** it's public, and the address stays quiet only
   while few people know it.

- **To test:** push to `staging` and wait for the deploy, then **Settings** → **Domains & Routes** →
  `workers.dev` → **Enable**, and run the checks in section 5.
- **When done:** **Disable** it again.
- **If it's forgotten,** the next deploy turns it off anyway: `wrangler-staging.jsonc` says
  `workers_dev: false`, and every deploy applies it. That's also why it's enabled after a deploy,
  not before. (Check this on the first deploy: the address should be off afterwards.)
- **A change headed straight for production** (a wording tweak) can pass through `staging` without
  turning the address on at all.

## 3. Releasing

`main` → `staging` (turn its address on, check it in section 5, turn it off: section 2) →
   `production`. Each Worker builds and deploys on a push to
   its branch. CI (`.github/workflows/ci.yml`) runs lint, typecheck, the unit tests, the build and
   both Playwright suites on a push to `staging` and on pull requests.

## 4. Running it locally

```bash
cd app
npm ci
npm run dev
```

`http://localhost:3080`. `npm test`, `npm run test:e2e` (starts the dev server itself) and
   `npm run test:e2e:workers` (builds, then serves the build in the Workers runtime on 8780; don't
   run it while `npm run dev` runs, since both write `.nuxt`).
   Local email settings are in `app/.env.example`.

## 5. Checks after a deploy

On `$SITE` (staging's `workers.dev` origin while it's on, then `https://cruxially.com`):

- [ ] `/` shows both toys as compact rows; **Show more** opens one, smoothly,
      and opening the other closes it.
- [ ] `/privacy/`, `/terms/` and `/updates/` (the old addresses) redirect to `/privacy`,
      `/terms` and `/updates`.
- [ ] Each directory page links to each toy's own page of that kind.
- [ ] Response headers on `/` include `content-security-policy` and `strict-transport-security`;
      production has no `x-robots-tag`, staging has `noindex, nofollow`.
- [ ] Once section 6 is done, the email flow below.

## 6. Email updates (Resend and Turnstile)

Decided 2026-11-25: one email, sent when a new toy joins the collection. Addresses are collected for
   that only, with double opt-in (an address joins the list only when its owner presses the button
   in the confirmation email), kept only at Resend (the site stores none), with an unsubscribe link
   in every email, never shared or used for anything else,
   and for people 13 and older. `/privacy` says so.

How it works: `/updates` has the form. A sign-up passes Cloudflare Turnstile, then the Worker emails
   a link to `/updates/confirm`, signed so it can't be forged and good for 48 hours; nothing is
   stored. The confirm page's button (never the link itself, since email scanners open links) adds
   the address to that environment's Resend segment and opts it into the `Cruxially` topic.
   Unsubscribing is Resend's own page, linked from every broadcast.

**What to do, in order:** 6.1 Resend, 6.2 the API keys, 6.3 Turnstile, 6.4 the signing secrets, 6.5
   put each value where it goes, then release to staging and run the checks in 6.7, then production.

### 6.1 Resend: the topic

In the collection's Resend account (the toys'). `cruxially.com` is already the verified sending
   domain (2026-11-25), and this site shares the toys' two segments: `Updates` (production) and
   `Updates (staging)`. Their IDs are already in the wrangler files.

1. **Audience** → **Topics** → **Create topic**: `Cruxially`, **Default subscription: Opt-out**,
   **Visibility: Public**. Opt-out matters most and can't be changed later: an opt-in topic would
   reach every contact in the segments, every toy's people included. Public shows it on Resend's
   unsubscribe page beside the toys' topics.
2. **Put the topic's ID in both `wrangler-staging.jsonc` and `wrangler-prod.jsonc`,** as
   `NUXT_RESEND_TOPIC_ID` (done 2026-11-25). Without it, sign-ups answer `503`.
3. **Every broadcast picks its segment and its topic** (6.6). A broadcast with no topic goes to
   everyone in the segment who hasn't unsubscribed: every site's people.

Nothing else changes for the toys. Their confirmation code opts a contact who had unsubscribed from
   everything out of every other topic, which now includes `Cruxially`, before subscribing them
   again; and confirming a Cruxially sign-up does the same for theirs (`server/utils/resend.ts`).

### 6.2 API keys

**API Keys** → **Create API key**, twice: `cruxially` and `cruxially-staging`, each with **Full
   access** (confirming must create contacts, add them to a segment and set their topics; a
   sending-only key can't). In a shared account a key can reach every site's contacts,
   so it's a Worker secret only (6.5); Resend shows it once.

### 6.3 Turnstile

Cloudflare dashboard → **Turnstile** → **Add widget manually**
   (not **Set up with Spin**: the code is already wired).

- **Name:** `Cruxially updates`.
- **Hostnames:** `cruxially.com` and staging's `workers.dev` hostname (section 2; it goes in the
  widget's settings, never in this repo).
  Not `localhost`: local development uses Cloudflare's test keys (`app/.env.example`). The Worker
  also checks that each pass was for its own hostname and for this form's action (`updates-subscribe`).
- **Widget mode:** **Managed**. **Pre-clearance:** off.

| Key | Where it goes | Secret? |
|---|---|---|
| **Site key** (shorter, about 24 characters) | Build variable `NUXT_PUBLIC_TURNSTILE_SITE_KEY` on **both** Workers. It's written into the page. | No |
| **Secret key** (longer, about 35) | Secret `NUXT_TURNSTILE_SECRET_KEY` on **both** Workers. | Yes |

The build fails if the site key looks like a secret key or is one of Cloudflare's test keys, and
   the Worker refuses a test secret key.

### 6.4 The confirmation links' signing secret

A random secret per environment, made on the Mac and pasted straight into the Worker's secret:

```bash
openssl rand -base64 48
```

A different one for staging and production, so a staging link can never confirm on production.
   Rotating it makes every unconfirmed link sent before it stop working; people just sign up again.

### 6.5 Every setting, per environment

Secrets go in each Worker → **Settings** → **Variables and Secrets** (type **Secret**); the site key
   is a build variable; the segment and topic IDs are committed in the environment's wrangler file:

| Name | Where | `cruxapps-staging` | `cruxapps` |
|---|---|---|---|
| `NUXT_PUBLIC_TURNSTILE_SITE_KEY` | **Build** variable | The site key. | The same site key. |
| `NUXT_TURNSTILE_SECRET_KEY` | Secret | The secret key. | The same secret key. |
| `NUXT_RESEND_API_KEY` | Secret | The `cruxially-staging` key (`re_...`). | The `cruxially` key. |
| `NUXT_UPDATES_TOKEN_SECRET` | Secret | Its own `openssl rand -base64 48`. | Its own, different one. |
| `NUXT_RESEND_SEGMENT_ID` | `vars` in the wrangler file (committed; set) | `Updates (staging)` | `Updates` |
| `NUXT_RESEND_TOPIC_ID` | `vars` in both wrangler files (committed; set) | The `Cruxially` topic. | The same topic. |

Any one missing turns sign-ups off (`503`, and the form says updates aren't available yet); a
   malformed one is logged once by name in the Worker's logs, never its value.

The confirmation email comes from `Cruxially <updates@cruxially.com>` (`shared/constants/updates.ts`;
   no mailbox needed) with `hello@cruxially.com` as its reply-to,
   which must keep delivering (Email Routing).

### 6.6 Announcing a new toy

Resend → **Broadcasts** → **Create**: from `Cruxially <updates@cruxially.com>`, to the segment
   `Updates (staging)` first (send it to yourself), then `Updates`, **and the topic `Cruxially`**.
   Keep open and click tracking off (the privacy page promises none).

### 6.7 Email checks, on staging first

- [ ] **Sign up** on `$SITE/updates` with a fresh address: "Almost there...", and one email arrives
      from Cruxially, with a button and the link written out.
- [ ] **Nothing joined yet:** Resend → **Audience** → **Contacts**: the address isn't in the segment.
- [ ] **Confirm:** open the link, press **Yes, tell me about new toys**: "You're on the list." The
      contact is now in this environment's segment, subscribed, opted into `Cruxially` only.
- [ ] **An expired or cut-short link** says so and offers a fresh sign-up.
- [ ] **Unsubscribe:** send yourself a test broadcast (6.6) and use its unsubscribe link: Resend's
      page shows the topics.
