// Finishes the content security policy for the prerendered pages once they exist (production builds only).
// Workers static assets serve those pages straight from the `_headers` file Nitro writes from
// routeRules['/**'], so their policy is fixed at build time and must allow the hashes of the inline blocks
// the pages actually contain. Nuxt's config script and import map change with every build, so the hashes
// are taken from the pages after prerendering and written into the rule before Nitro writes `_headers`.
//
// With a Turnstile site key, the page with Turnstile's form (FORM_PAGE_PATHS: /updates) gets a policy of
// its own that also allows Turnstile. Nitro can't write a rule that replaces an inherited header, so once it has
// written `_headers`, their rules are appended to it (ownPolicyHeaderRules in the same utils file). Without a site
// key the forms have no widget, so those pages keep the shared policy. Last, the build fails on any `_headers` line
// Cloudflare would drop for its length (overlongHeaderLines). (From Clock of Ages'.)

import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defineNuxtModule } from 'nuxt/kit';
import { FORM_PAGE_PATHS } from '../shared/constants/site';
import { contentSecurityPolicy, HEADERS_FILE_LINE_LIMIT, inlineBlockHashes, overlongHeaderLines, ownPolicyHeaderRules } from '../server/utils/security-headers';

export default defineNuxtModule({
  meta: { name: 'security-headers' },
  setup(_options, nuxt) {
    if (nuxt.options.dev || nuxt.options._prepare) {
      return;
    }
    const { turnstileSiteKey } = nuxt.options.runtimeConfig.public;
    // The sign-up form's pages' own policy, worked out with the shared one and written once `_headers` exists.
    let formPolicy: string | null = null;
    nuxt.hook('nitro:init', (nitro) => {
      nitro.hooks.hook('prerender:done', async ({ prerenderedRoutes }) => {
        const headers = nitro.options.routeRules['/**']?.headers;
        if (!headers?.['content-security-policy']) {
          throw new Error('routeRules[\'/**\'] has no content security policy to finish (see nuxt.config.ts).');
        }
        const scripts = new Set<string>();
        const styles = new Set<string>();
        for (const route of prerenderedRoutes) {
          if (!route.fileName?.endsWith('.html')) {
            continue;
          }
          const html = await readFile(join(nitro.options.output.publicDir, route.fileName), 'utf8');
          const hashes = await inlineBlockHashes(html);
          hashes.scripts.forEach((hash) => scripts.add(hash));
          hashes.styles.forEach((hash) => styles.add(hash));
        }
        // Every Nuxt page has its config script, so finding none means the pages changed shape and the
        // policy would block them all.
        if (scripts.size === 0) {
          throw new Error('No inline scripts found in the prerendered pages; their CSP would block Nuxt.');
        }
        const sources = {
          scriptHashes: [...scripts].sort(),
          styleHashes: [...styles].sort(),
        };
        // Rule objects are shared with the runtime config Nitro bundles, so the Worker gets this too.
        headers['content-security-policy'] = contentSecurityPolicy(sources);
        if (turnstileSiteKey !== '') {
          // Each page with its own policy is prerendered, so it must be among the pages just hashed.
          const missing = FORM_PAGE_PATHS.filter((path) => !prerenderedRoutes.some((route) => route.route === path));
          if (missing.length > 0) {
            throw new Error(`The sign-up form's pages weren't prerendered (${missing.join(', ')}); their CSP would be wrong.`);
          }
          formPolicy = contentSecurityPolicy({ ...sources, turnstile: true });
        }
      });
      // After the Cloudflare preset's own `compiled` hook (registered first, so it runs first) has written
      // `_headers`: these pages' rules go after its shared `/*` rule. Then every line, the shared policy's too, is
      // checked against Workers static assets' limit, which drops a longer one silently.
      nitro.hooks.hook('compiled', async () => {
        const file = join(nitro.options.output.publicDir, '_headers');
        if (formPolicy !== null) {
          if (!(await readFile(file, 'utf8')).includes('content-security-policy:')) {
            throw new Error('_headers has no content security policy to follow with the form pages\' own rules.');
          }
          await appendFile(file, `\n${ownPolicyHeaderRules(FORM_PAGE_PATHS, formPolicy)}`);
        }
        const overlong = overlongHeaderLines(await readFile(file, 'utf8'));
        if (overlong.length > 0) {
          throw new Error(`_headers has lines over ${HEADERS_FILE_LINE_LIMIT} characters, which Cloudflare would drop, leaving those pages with no policy: ${overlong.join(', ')}. Fewer inline blocks (move a component's styles into a global stylesheet) would shorten them.`);
        }
      });
    });
  },
});
