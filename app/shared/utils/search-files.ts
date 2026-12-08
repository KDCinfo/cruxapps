// robots.txt and sitemap.xml, as text. Both are prerendered at build time from the build's settings
// (server/routes/), so they're static files that cost the Worker nothing. A build that doesn't allow indexing
// (staging, local builds) asks every crawler to stay out; its pages also carry X-Robots-Tag: noindex
// (server/utils/security-headers.ts). (From Clock of Ages'.)

import { INDEXED_PATHS, SITEMAP_PATH } from '../constants/site';

/**
 * The robots.txt for a build: everything off limits unless indexing is on, and then everything open, with the
 * sitemap's address.
 * @param options.allowIndexing - Production only.
 * @param options.siteUrl - The site's origin, for the sitemap's address.
 * @returns The file's text.
 */
export function robotsTxt(options: { allowIndexing: boolean; siteUrl: string }): string {
  if (!options.allowIndexing) {
    return 'User-agent: *\nDisallow: /\n';
  }
  return `User-agent: *\nAllow: /\n\nSitemap: ${options.siteUrl}${SITEMAP_PATH}\n`;
}

/**
 * The sitemap: the site's pages, as absolute addresses on its own origin. Nothing is escaped: the origin is
 * checked when the build starts (shared/utils/build-settings.ts allows only letters, digits, dots, dashes and a
 * port) and the paths are the site's own constants.
 * @param siteUrl - The site's origin, without a trailing slash.
 * @param paths - The pages' paths.
 * @returns The XML.
 */
export function sitemapXml(siteUrl: string, paths: readonly string[] = INDEXED_PATHS): string {
  const urls = paths.map((path) => `  <url><loc>${siteUrl}${path}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
