// /robots.txt, prerendered from the build's settings (shared/utils/search-files.ts).
import { robotsTxt } from '../../shared/utils/search-files';

export default defineEventHandler((event) => {
  const { allowIndexing, siteUrl } = useRuntimeConfig(event).public;
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8');
  return robotsTxt({ allowIndexing, siteUrl });
});
