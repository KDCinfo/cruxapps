// https://nuxt.com/docs/api/configuration/nuxt-config
// Shaped after Clock of Ages' config: a Nuxt app on Cloudflare Workers, its pages prerendered, with
//   strict security headers, and the email updates' two routes.
//
import { LOOK_SCRIPT_PATH } from './shared/constants/looks';
import { LOCAL_SITE_URL, resolveBuildSettings } from './shared/utils/build-settings';
import { contentSecurityPolicy, securityHeaders } from './server/utils/security-headers';

// The build variables (Workers Builds sets them per environment), validated now so a typo fails the build.
const settings = resolveBuildSettings(process.env);

export default defineNuxtConfig({
  // Local modules in modules/ load automatically after these: security-headers (the static pages' CSP).
  modules: ['@nuxt/eslint'],

  // `nuxt dev`: debug logging on, and links point at the dev server.
  $development: {
    runtimeConfig: {
      public: {
        debugLogging: true,
        siteUrl: LOCAL_SITE_URL,
      },
    },
  },

  // Production builds: the security headers on every response (Nitro also writes them into `_headers` for
  // the static files). The hashes of every prerendered page's inline blocks are added once the pages are written
  // (modules/security-headers.ts).
  $production: {
    routeRules: {
      '/**': {
        headers: securityHeaders({
          allowIndexing: settings.allowIndexing,
          csp: contentSecurityPolicy({ scriptHashes: [], styleHashes: [] }),
        }),
      },
    },
  },

  devtools: { enabled: true },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      link: [
        { href: '/favicons/apple-touch-icon.png', rel: 'apple-touch-icon', sizes: '180x180' },
        { href: '/favicons/favicon-32x32.png', rel: 'icon', sizes: '32x32', type: 'image/png' },
        { href: '/favicons/favicon-16x16.png', rel: 'icon', sizes: '16x16', type: 'image/png' },
        { href: '/favicons/site.webmanifest', rel: 'manifest' },
      ],
      meta: [
        { content: 'width=device-width, initial-scale=1', name: 'viewport' },
        // The Lilac palette's page (assets/css/tokens.css).
        { content: '#eeebf7', name: 'theme-color' },
        { content: 'light', name: 'color-scheme' },
      ],
      // Sets the look before the page paints, so it must block: no defer or async (public/look.js says why).
      script: [{ src: LOOK_SCRIPT_PATH, tagPriority: 'critical' }],
    },
  },

  // Global styles, foundation first and features last; the looks last of all, so each can restyle what's before it.
  css: [
    '~/assets/css/tokens.css',
    '~/assets/css/fonts.css',
    '~/assets/css/base.css',
    '~/assets/css/buttons.css',
    '~/assets/css/forms.css',
    '~/assets/css/frame.css',
    '~/assets/css/pages.css',
    '~/assets/css/home.css',
    '~/assets/css/looks/notebook.css',
    '~/assets/css/looks/toybox.css',
    '~/assets/css/looks/cabinet.css',
    '~/assets/css/looks/fieldguide.css',
    '~/assets/css/looks/postcards.css',
    '~/assets/css/looks/cards.css',
    '~/assets/css/looks/almanac.css',
  ],

  // The public values are baked in from the build variables, so prerendered and Worker-rendered pages
  // always agree; none is secret. The rest is server-only and set at runtime.
  runtimeConfig: {
    // Email updates (server/utils/updates-settings.ts checks them; app/DEPLOY.md, section 6): Resend's API key, the
    // list's segment (shared with the toys) and this site's topic, Turnstile's secret key and the confirmation links'
    // signing secret. Runtime values, never build variables: NUXT_RESEND_API_KEY, NUXT_TURNSTILE_SECRET_KEY and
    // NUXT_UPDATES_TOKEN_SECRET are Worker secrets; NUXT_RESEND_SEGMENT_ID and NUXT_RESEND_TOPIC_ID are plain runtime
    // variables in each wrangler file's `vars`. Any one missing turns sign-ups off: the routes answer 503 and the form
    // says so. Nothing else on the site depends on them.
    resendApiKey: '',
    resendSegmentId: '',
    resendTopicId: '',
    turnstileSecretKey: '',
    updatesTokenSecret: '',
    public: {
      allowIndexing: settings.allowIndexing,
      debugLogging: settings.debugLogging,
      siteUrl: settings.siteUrl,
      // The Turnstile widget's site key, for the email sign-up form; empty means no widget (the form still renders,
      // and the server answers that updates aren't available).
      turnstileSiteKey: settings.turnstileSiteKey,
    },
  },

  // Every page is prerendered: the words are the same for everyone, and the look, its chooser and the sign-up form
  // run in the browser. robots.txt and the sitemap are written from the build's settings
  // (shared/utils/search-files.ts). Every page in INDEXED_PATHS (shared/constants/site.ts) belongs here.
  routeRules: {
    '/': { prerender: true },
    '/privacy': { prerender: true },
    '/robots.txt': { prerender: true },
    '/sitemap.xml': { prerender: true },
    '/terms': { prerender: true },
    '/updates': { prerender: true },
    // A static shell: the page reads its token from the link's fragment, in the browser.
    '/updates/confirm': { prerender: true },
  },

  devServer: { port: 3080 },

  compatibilityDate: '2026-10-05',

  nitro: {
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
    },
    preset: 'cloudflare_module',
    prerender: {
      // Write /privacy as privacy.html rather than privacy/index.html (and the same for the other pages), so Workers
      // static assets serve /privacy directly. The old site's /privacy/ redirects to it.
      autoSubfolderIndex: false,
    },
  },

  // No telemetry from the framework.
  telemetry: false,

  eslint: {
    config: {
      stylistic: {
        arrowParens: true,
        braceStyle: '1tbs',
        commaDangle: 'always-multiline',
        indent: 2,
        quotes: 'single',
        semi: true,
      },
    },
  },
});
