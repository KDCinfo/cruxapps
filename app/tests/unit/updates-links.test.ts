// Every link to /updates goes through components/UpdatesPageLink.vue, a plain <a> that loads the page afresh. That
// page's content security policy is the only one that allows Turnstile, and a browser keeps the policy of the page
// it loaded while the app moves between routes: a NuxtLink there would leave the sign-up form's bot check blocked.
// (From Clock of Ages'.)
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const APP = fileURLToPath(new URL('../../app', import.meta.url));
const LINK_COMPONENT = 'components/UpdatesPageLink.vue';

const sources = readdirSync(APP, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(vue|ts)$/.test(entry.name))
  .map((entry) => {
    const file = join(entry.parentPath, entry.name);
    return { name: relative(APP, file), text: readFileSync(file, 'utf8') };
  });

describe('links to /updates', () => {
  it('are all UpdatesPageLink, which alone names the path', () => {
    expect(sources.length).toBeGreaterThan(10);
    for (const { name, text } of sources.filter((source) => source.name !== LINK_COMPONENT)) {
      // PATHS.updates itself (not PATHS.updatesConfirm), or the path written out.
      expect(text, name).not.toMatch(/PATHS\.updates\b(?!Confirm)/);
      expect(text, name).not.toMatch(/["'`]\/updates(?:["'`#?]|\/?["'`])/);
    }
  });

  it('render a plain <a>, never a NuxtLink', () => {
    const component = sources.find((source) => source.name === LINK_COMPONENT)?.text ?? '';
    const template = /<template>([\s\S]*)<\/template>/.exec(component)?.[1] ?? '';
    expect(template).toMatch(/<a\s[^>]*:href="href"/);
    expect(template).not.toMatch(/NuxtLink|RouterLink/);
  });

  it('are used where the sign-up is offered: every page\'s header and foot, the collection, and the privacy page', () => {
    const using = sources.filter((source) => source.text.includes('<UpdatesPageLink')).map((source) => source.name).sort();
    expect(using).toEqual(expect.arrayContaining([
      'components/SiteFooter.vue',
      'components/SiteHeader.vue',
      'pages/index.vue',
      'pages/privacy.vue',
      'pages/updates/confirm.vue',
    ]));
  });
});
