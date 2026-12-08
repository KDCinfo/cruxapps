// Every page's title, description, canonical link and link-preview tags, set the same way. Link-preview bots don't run
// JavaScript, so pages call this in setup and the tags land in the prerendered HTML. (From Clock of Ages', with one
// preview image for the whole site.)

import { PREVIEW_IMAGE, SITE_NAME } from '#shared/constants/site';
import { COPY } from '~/constants/copy';

/** What a page says about itself. Getters are for a page whose words depend on its state (the error page). */
export interface PageMeta {
  title: MaybeRefOrGetter<string>;
  description: MaybeRefOrGetter<string>;
  /** Keeps the page out of search results. */
  robots?: string;
  /** Null for a page with no address of its own (not found). Otherwise the current route's path. */
  path?: null;
}

/**
 * Sets a page's meta tags.
 * @param meta - Its title (in full, site name included), description and how it's indexed.
 */
export function usePageMeta(meta: PageMeta): void {
  const { siteUrl } = useRuntimeConfig().public;
  const route = useRoute();
  const canonical = meta.path === null ? undefined : new URL(route.path, siteUrl).href;
  useSeoMeta({
    description: meta.description,
    ogDescription: meta.description,
    // An absolute address: link previews don't resolve a relative one.
    ogImage: new URL(PREVIEW_IMAGE.path, siteUrl).href,
    ogImageAlt: COPY.pages.previewImageAlt,
    ogImageHeight: PREVIEW_IMAGE.height,
    ogImageType: 'image/png',
    ogImageWidth: PREVIEW_IMAGE.width,
    ogSiteName: SITE_NAME,
    ogTitle: meta.title,
    ogType: 'website',
    ogUrl: canonical,
    robots: meta.robots,
    title: meta.title,
    // The large card, picture across the top (Bluesky reads this too).
    twitterCard: 'summary_large_image',
  });
  if (canonical) {
    useHead({ link: [{ href: canonical, rel: 'canonical' }] });
  }
}
