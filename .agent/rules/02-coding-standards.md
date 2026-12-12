# Coding Standards and Patterns

The working conventions, carried over from the toys (the Orrery's, as Clock of Ages has them),
  trimmed to what this site has: prerendered pages, one form, two API routes, no database or
  sign-in. See [01-app-architecture.md](01-app-architecture.md) for what is decided and what is TBD.
  ESLint (`npm run lint` in `app/`) enforces the syntax rules below and the 4-tag order of
  single-file components.

## General

- Follow SOLID and shallow OOP principles where they improve clarity and reuse.
- Keep network and data access out of Vue components (put it in composables, utils or server routes).
- Prefer a TDD-style loop for new or modified behavior:
  - Clarify the behavior in plain language.
  - Write or update focused tests for that behavior.
  - Implement the change.
  - Re-run relevant tests until they pass.
- Prioritize tests that are directly related to the current task.
  - It is acceptable to fix nearby tests that are clearly impacted by your task changes when the
    fix is low-risk and keeps scope controlled.
  - When fixing a bug, prefer to identify or add a minimal test that reproduces it, and use that
    test as the primary success criterion.
  - In tests, assert user-facing copy by importing it from the app's constants, never by
    duplicating the string literal.
  - Vitest covers pure logic (`npm test`); Playwright covers flows against the dev server
    (`npm run test:e2e`) and a production build in the Workers runtime
    (`npm run test:e2e:workers`: headers, CSP, rate limits).
- Avoid hard-coded values:
  - Put anything configurable or reused in named constants or shared config, not inline literals.
  - Constants live in `app/shared/constants/`, user-facing copy in `app/app/constants/copy.ts`, and
    the toys in `app/app/constants/toys.ts`.
- Comments (see also [comments.md](comments.md)):
  - End comments with periods except for very short descriptors.
  - Write for an unfamiliar team member reading this in 6+ months.

## Syntax

- Always use semicolons.
- Use trailing commas in multi-line arrays/objects.
  - Oxford commas are also preferred as applicable.
- Use spaces, 2-space indentation. No tabs.
- CSS properties within a rule are alphabetized, unless an inline dependency order
  is clearly documented.
- Do not use `display: grid;`. Like tables, it is not very mobile-friendly. Use `flex`, or
  another approach instead.
  - **Can use when apt.** A responsive `repeat(auto-fit, minmax(...))` grid reflows to a
    single column on narrow screens without media queries, which is a fair counterpoint.
    (The old static page used grid throughout; the rebuild replaced it with flex.)

## Rendering (prerendered Nuxt)

Every page is prerendered, so its HTML carries its words and meta. What's interactive (the sign-up
  form, the look chooser, the confirm page) runs only in the browser once the page has hydrated.

- **The server and the browser must render the same initial markup.** Nothing time-, locale- or
  random-dependent in a page's first render.
- **Code that needs the browser** (measuring, animating, timers, `window`) runs from `onMounted`, a
  watcher or an event handler, never at module top level or during setup on the server.
- **On a prerendered page, read the address after hydration.** While such a page hydrates, Nuxt
  shows its prerendered path and restores the real address (its fragment) only once hydration has
  finished. Read `window.location` in `onNuxtReady`, not `onMounted` (the confirm page's token).
  `npm run dev` doesn't prerender, so the Workers suite tests it.
- **A control that only works once the app runs** (the form's submit button, the confirm button)
  stays `disabled` until mounted, so a press before hydration can't trigger the browser's own behavior.
- **One script runs before the app: `public/look.js`,** blocking in `<head>`, so the day's look is
  set before the first paint. It touches only `<html>`'s data attributes, which Vue doesn't render,
  so hydration never disagrees. Keep it tiny and dependency-free; anything else waits for the app.
- **Progressive enhancement where it's cheap:** the toys' small print is a native `<details>` that
  works without JavaScript; the app only adds the animation and the one-at-a-time rule on top.

### Async rules

- **No `async` computed properties.** Hold async results in a ref and derive from that.
- **Lifecycle hooks don't await.** Call a function that handles its own promise,
  so errors aren't silently dropped.
- **Register lifecycle hooks and watchers before any `await`.**
- **Async event handlers** track their state in refs (busy, outcome) so the UI can
  show progress and prevent double submits, and never leave a rejection unhandled.
- **Keep plugins light.** Nuxt waits for plugins before rendering.

## Vue / Nuxt Patterns

- Use the 4-tag order in single-file components: `<script setup>`, `<template>`, `<script>`, `<style>`.
- Prefer the Composition API and composables for reusable logic.
- Avoid direct DOM access in Vue code; use template refs. Where a part is imperative by nature
  (the look on `<html>` and its storage, Turnstile's widget), keep it in a composable or util,
  isolated from the components.
- In `server/` and `shared/`, import with relative paths, not `#shared` or `~`. `nuxt.config.ts` and
  the build module (`modules/`) load some of that code at build time, before Nuxt's aliases exist.
  App code in `app/` uses `#shared` and `~`.

## Content security policy

Production builds send a strict content security policy, and it's enforced. So:

- No inline scripts or styles of our own. Nuxt's own inline blocks (its config script, import map
  and component styles) are hashed automatically by `modules/security-headers.ts`; anything else
  inline is blocked.
- No `style="..."` attributes in server-rendered markup: they're blocked until the page hydrates.
  That includes `:style` bindings and a `v-show` that starts hidden. Use a class (a BEM modifier)
  instead. Setting `element.style` from script and the Web Animations API are fine.
- Nothing from another origin: no CDN scripts, web fonts or images. Self-host them. The one
  exception, Turnstile, is allowed by its exact origin on `/updates` only (`FORM_PAGE_PATHS`).
- **A page with its own policy is always loaded as a page.** A browser keeps the policy of the page
  it loaded while the app moves between routes, so every link to `/updates` is
  `components/UpdatesPageLink.vue` (a plain `<a>`), and `tests/unit/updates-links.test.ts` fails on
  any other link to its path.
- **Leaving the site is a plain link** (a toy's own site): a navigation, which the policy doesn't govern.
- No `eval` or `new Function`. Import Zod from `shared/zod.ts`, never from `zod` (ESLint enforces it).
- **The `_headers` file's lines must stay under 2,000 characters,** or Cloudflare drops them silently;
  the build fails if one isn't. Fewer inline style blocks (a component's styles moved to
  a global stylesheet) shorten them.
- `npm run test:e2e:workers` fails on any violation; run it after changing what a page loads.

## Logging and Error Handling

- Use the shared logger in `app/shared/utils/log.ts` rather than `console.*` (ESLint's `no-console`
  enforces this): `logDebug()` for debug detail and expected failures (silent unless
  `runtimeConfig.public.debugLogging` is on: always in `npm run dev`), `logError()` for real exceptions.
- `catch` blocks are not for **expected** flows (invalid input, a 404). Handle those in normal control flow.
- Non-2xx HTTP responses are expected outcomes and are logged at debug level, not as errors.
- **Never log an email address,** or an outside service's error message, which can quote one.

## UI Messaging

- **A form's own messages:** a field's error sits under its field, tied to it with
  `aria-describedby`, and stays until it's fixed; how a submission went is one line
  under the button (`role="status"`).

## HTML Structure and SEO

- Exactly one `<h1>` per page, headings in order without skipping levels,
  and the landmark tags (`<header>`, `<nav>`, `<main>`, `<footer>`).
- Every page calls `usePageMeta` with its own title and description, which also sets its
  canonical URL. A page with no address of its own (not found) passes `path: null`.

## Accessibility

- **Focus:** every focusable element shows a ring (`:focus-visible` in `base.css`, in `--focus-ring`,
  which is the accent). Never remove an outline. The look chooser's radios are hidden, so their pills show the
  ring. A look that sets controls on a dark ground sets `--focus-ring` lighter there (the toy box's tiles).
- **Contrast (WCAG AA):** text 4.5:1 and the parts of controls 3:1, on every surface.
  `tests/unit/contrast.test.ts`
  reads the tokens and checks them; a new text color or surface joins that test.
  `tests/e2e/looks-contrast.spec.ts` measures every word and every focus ring as drawn, in every look, on every page.
- **Skip link:** `components/SkipLink.vue`, first in the layout, lands on `<main id="main" tabindex="-1">`
  (`MAIN_ID`), which takes focus without a ring. Once the page runs it jumps by script and leaves the address alone,
  because the confirm page keeps its token in the fragment (`keepsFragmentToken`). Before then it's a plain `#main`
  link, except on that page, where it has no `href` until the page runs.
- **Color never carries meaning alone** (the chosen look is a filled pill with a pin, and
  the line above names it).
- **Controls say what they are and what state they're in:** each toy's small print is named for its
  toy ("Free to play · small print about Clock of Ages") and is a native disclosure; the look
  chooser is a group of real radios; decorative pictures and icons (the pin, the notebook's
  margin notes) are `aria-hidden` or `alt=""`.
- **Forms:** every field has a visible `<label>`. A problem with a field is shown under it, marks it
  `aria-invalid`, and moves focus to it. The form validates itself (`novalidate`, the same Zod
  schema the server uses). A busy submit button stays focusable (`aria-disabled`), and
  when the form goes away after it succeeds, focus moves to the message that replaces it.
- **Motion:** follow `prefers-reduced-motion` live. The toy box's tiles don't lift and the pin
  doesn't drop for anyone who prefers reduced motion.

## CSS Architecture

Custom CSS with design tokens; no Tailwind. The global stylesheets live in `app/app/assets/css/` and
  load in the order listed by `css` in `nuxt.config.ts`: `tokens.css`, `fonts.css`, `base.css`,
  `buttons.css`, `forms.css`, `frame.css` (header, footer, look chooser), `pages.css`, `home.css`,
  then the seven looks (`looks/*.css`, in day order) last, so each can restyle what came before.

- **Tokens:** colors, fonts, radii and widths are `:root` custom properties in `tokens.css`. Colors
  are six-digit hex so the contrast test can read them. `--font-display`, `--font-text` and
  `--display-weight` say what the current look uses; each look sets them, and
  shared parts (the wordpages, the header) read them.
- **Looks:** every rule in a look's stylesheet starts with its `[data-layout='...']` selector
  (the notebook's with `:is([data-layout='notebook'], :root:not([data-layout]))`, as the no-script
  default). A look restyles shared classes; it never needs markup of its own. A toy's own colors
  (the toy box's tiles, the trading cards' frames) key on its `toy--{id}` class.
- **Naming:** BEM (`.toy__title`, `.toy--next`); states are modifiers, not `is-*` classes. Utilities
  (`.visually-hidden`, `.no-wrap`, `.wrap`) live in `base.css`.
- **Scoped vs. global:** default to scoped. Promote a rule to a global file only when it's
  semantically shared (a button, a form field, the word pages' frame) or a look restyles it
  (the header, footer, home page and toy cards are global for that reason), moving it verbatim.
- **No highlighter effects.** Emphasis is a contrasting color (`mark` is the accent, in `base.css`).
- **Give every page some color.** Ink and muted alone read as two tones; headings, list marks,
  rules and underlines take the accent or the fill (the word pages do, in `pages.css`).
- **Decoration drawn with `content`** (a fleuron, a pointing hand, Roman numerals) gives an empty
  alternative for screen readers, after a plain fallback: `content: '☞'; content: '☞' / '';`.
- **Buttons** sit side by side and wrap when they run out of room; stacking them is a deliberate modifier.

## Server Routes

- **Validate every input with a Zod schema** at the route boundary. Each API's contract (paths,
  request schemas, statuses) lives in one shared module (`shared/utils/updates-api.ts`), so the
  route and the browser agree.
- **A route that takes an email address answers the same whether or not the address is known,**
  in body, status and timing.
- **Runtime settings** (secrets and Worker variables) are checked per request with a Zod rule each:
  a missing or malformed one turns its feature off (503) and is logged once per isolate by name,
  never by value. Read them through `useRuntimeConfig(event)`, never `process.env`.
- **Calls to outside services** go through one module each (`server/utils/resend.ts`,
  `turnstile.ts`), with a timeout. No answer, a timeout or an unexpected status is a logged failure
  and a 503. Tests stand in for the service behind a stubbed `fetch`, in the shapes its
  documentation gives (`tests/unit/support/fake-services.ts`).
- Expected failures are responses, not exceptions: a bad body is a 400/413/415.

### Rate limiting

Every mutating route is rate-limited on the Cloudflare Workers Rate Limiting binding, in layers:

- **A global safety net, automatic:** `server/middleware/rate-limit.ts` throttles every mutating
  request by client IP (`CF-Connecting-IP`), so a new route is covered with no code of its own.
- **A stricter limit on the email routes** (`/api/updates/...`), on its own binding.
- **Fail open.** A missing or broken binding, or a limiter outage, never blocks a real visitor.
  Every layer is a no-op in `npm run dev`.
- **One source of truth:** the limits live in `shared/constants/rate-limits.ts` and are mirrored in
  both wrangler files' `ratelimits` bindings; a unit test fails if they disagree.
  Each `namespace_id` is unique across the Cloudflare account
  (`tests/unit/rate-limit.test.ts` holds the taken ones; 01-app-architecture.md has this site's).
