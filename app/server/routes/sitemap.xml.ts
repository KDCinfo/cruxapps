// /sitemap.xml, prerendered from the build's settings (shared/utils/search-files.ts).
import { sitemapXml } from '../../shared/utils/search-files';

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8');
  return sitemapXml(useRuntimeConfig(event).public.siteUrl);
});
