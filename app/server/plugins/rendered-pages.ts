// What happens to each page the Worker renders itself on its way out. Every page is prerendered, so so far that's only
// the not-found page (for an address the site doesn't have), which Nuxt draws with inline blocks of its own that the
// prerendered pages' hashes don't cover:
// - its content security policy, hashed from exactly this HTML (prerendered pages get theirs from the build;
//   see modules/security-headers.ts);
// - nothing about the framework is announced, as Nuxt's renderer otherwise does with X-Powered-By.
// (From Clock of Ages', from the Singing Orrery's. tests/e2e-workers/csp.spec.ts and headers.spec.ts check both.)

import { contentSecurityPolicy, inlineBlockHashes } from '../utils/security-headers';

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', async (response) => {
    const headers = response.headers ?? {};
    response.headers = headers;
    delete headers['x-powered-by'];
    const html = response.body;
    // Dev has no security headers (Vite's dev server needs inline scripts a strict policy blocks).
    if (import.meta.dev || typeof html !== 'string' || !(headers['content-type'] ?? '').includes('text/html')) {
      return;
    }
    const hashes = await inlineBlockHashes(html);
    headers['content-security-policy'] = contentSecurityPolicy({ scriptHashes: hashes.scripts, styleHashes: hashes.styles });
  });
});
