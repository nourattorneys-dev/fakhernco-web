import { LOCALE_OG, type Locale } from './locale';
import { SITE_NAME } from './schema';
import { DEFAULT_OG_IMAGE } from './site';

/**
 * The openGraph block for a page that has nothing of its own to add: its
 * address, plus everything the root layouts set.
 *
 * A page-level openGraph REPLACES the layout's rather than merging with it, so
 * a page cannot add og:url alone — type, site name, locale and image have to
 * be restated or they vanish. That is why 25 pages (the homepages, the contact
 * pages, /services and the Legal Insights lists) had no og:url: adding it
 * meant restating the rest, and they inherited the layout's block instead
 * (SEO audit, 2026-12-12).
 *
 * og:title and og:description are left out on purpose. Next fills them from
 * the page's own title and description when openGraph does not set them.
 *
 * `path` is the page's own address, locale prefix included, the same string
 * its canonical uses.
 */
export function openGraphFor(locale: Locale, path: string) {
  return {
    type: 'website' as const,
    url: path,
    siteName: SITE_NAME[locale],
    locale: LOCALE_OG[locale],
    images: [DEFAULT_OG_IMAGE],
  };
}
