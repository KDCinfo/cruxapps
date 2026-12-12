// The site's name and the paths other code builds links from. Cruxially (cruxially.com) is the umbrella site for
// Keith's collection of educational web toys and puzzles: it lists them (app/constants/toys.ts), links to each one's
// own terms, privacy page and updates, and takes sign-ups for an email when a new toy arrives.

// The wordmark and the senders' name. In words, the site is "the Cruxially collection" (CLAUDE.md, Naming).
export const SITE_NAME = 'Cruxially';
// The production domain, as the pages name it. Links use the build's own site URL instead
// (runtimeConfig.public.siteUrl), so staging's stay on staging.
export const SITE_DOMAIN = 'cruxially.com';
export const PRODUCTION_SITE_URL = `https://${SITE_DOMAIN}`;

// Who runs the collection, as the privacy page and the footer name him.
export const OPERATOR = {
  name: 'Keith D Commiskey',
  // Stripe's receipts for every toy show this (the collection shares one Stripe account).
  receiptName: 'Keith D Commiskey | Cruxially',
} as const;

// The operator's own site, which replies to the contact address come from.
export const OPERATOR_SITE = {
  domain: 'kdcinfo.com',
  name: 'KDC-info',
  url: 'https://kdcinfo.com',
} as const;

export const PATHS = {
  home: '/',
  privacy: '/privacy',
  terms: '/terms',
  // The collection's updates: the email sign-up form, and each toy's own updates page. Its policy allows Turnstile,
  // so links to it load it as a new page (components/UpdatesPageLink.vue).
  updates: '/updates',
  // Where the confirmation email's link lands (its token in the fragment).
  updatesConfirm: '/updates/confirm',
} as const;

// Every page's <main> (with tabindex="-1"), where the skip link (components/SkipLink.vue) lands.
export const MAIN_ID = 'main';

/**
 * Whether a page keeps a token in its address's fragment: the confirm page's, from the confirmation email's link. The
 * skip link's plain "#main" would replace it before the page's script has read it, so there the link waits for the
 * page to run.
 * @param path - The page's path.
 * @returns Whether its fragment may carry a token.
 */
export function keepsFragmentToken(path: string): boolean {
  const bare = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return bare === PATHS.updatesConfirm;
}

// The picture a shared link shows (og:image), the same for every page: a card with the wordmark, the home page's
// heading and the toys, made by scripts/make-preview-image.ts. Link previews (Bluesky's among them) keep a picture by
// its address, so raise the version when the picture changes. A unit test checks the file is this size.
export const PREVIEW_IMAGE = { height: 630, path: '/og/site.png?v=2', width: 1200 } as const;

// The home page's sections, for the header's links.
export const HOME_SECTION_IDS = {
  about: 'about',
  collection: 'collection',
} as const;

// The sign-up form's place on /updates, for links that jump straight to it.
export const UPDATES_FORM_ID = 'get-updates';

// The pages with a form Cloudflare Turnstile checks, and so the only ones whose content security policy allows it
// (modules/security-headers.ts): the email sign-up form on /updates. A policy belongs to the page a browser loaded,
// not to a route the app moves to afterwards, so links into these pages load them as new pages
// (components/UpdatesPageLink.vue).
export const FORM_PAGE_PATHS: readonly string[] = [PATHS.updates];

// The email updates' API: /api/updates/subscribe and /api/updates/confirm (shared/utils/updates-api.ts). Both are
// POSTs, which the rate limits cover (shared/constants/rate-limits.ts).
export const UPDATES_API_PREFIX = '/api/updates/';

// The pages a search engine should list (sitemap.xml, shared/utils/search-files.ts): every page but the confirm
// page, which only makes sense from its email (it says noindex). Each must also be prerendered (routeRules in
// nuxt.config.ts).
export const INDEXED_PATHS: readonly string[] = [PATHS.home, PATHS.updates, PATHS.privacy, PATHS.terms];

// The sitemap's own address, which robots.txt points crawlers to (server/routes/sitemap.xml.ts serves it).
export const SITEMAP_PATH = '/sitemap.xml';

// Where people can write to the collection: received by Cloudflare Email Routing and forwarded to Keith's inbox. The
// privacy page shows it, and the confirmation email uses it as its reply-to address. Each toy has its own address
// as well.
export const CONTACT_EMAIL = 'hello@cruxially.com';
