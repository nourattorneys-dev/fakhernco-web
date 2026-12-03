/**
 * Locale configuration.
 *
 * URLs mirror the WordPress site exactly: English at the root, Arabic under
 * /ar/<same-slug>. TranslatePress never translated the slugs, so the paths are
 * identical either side — which is what makes the switcher a simple prefix
 * and keeps every legacy Arabic URL working after cutover.
 */

export const LOCALES = ['en', 'ar', 'de'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** Native names. A switcher labelled "Arabic" is useless to an Arabic reader. */
export const LOCALE_LABEL: Record<Locale, string> = {
  en: 'English',
  ar: 'العربية',
  de: 'Deutsch',
};

/**
 * Compact codes, for the switcher on narrow screens.
 *
 * The header row at mobile widths already carries the wordmark and the contact
 * link. One full language name fitted; with a third locale, two do not — so
 * below the `sm` breakpoint the control shows codes instead of names.
 */
export const LOCALE_CODE: Record<Locale, string> = {
  en: 'EN',
  ar: 'ع',
  de: 'DE',
};

/**
 * Accessible names for the switcher, written IN the language of the page the
 * reader is currently on.
 *
 * The previous version built `Switch to Arabic` in English prose regardless of
 * page. On an Arabic page a screen reader announced English words using Arabic
 * phonetics, which is close to unintelligible — and it would do the same to a
 * German reader. The outer key is the CURRENT locale, the inner key is the
 * destination.
 */
export const LOCALE_SWITCH_ARIA: Record<Locale, Record<Locale, string>> = {
  en: { en: 'Switch to English', ar: 'Switch to Arabic', de: 'Switch to German' },
  ar: {
    en: 'التبديل إلى الإنجليزية',
    ar: 'التبديل إلى العربية',
    de: 'التبديل إلى الألمانية',
  },
  de: { en: 'Zu Englisch wechseln', ar: 'Zu Arabisch wechseln', de: 'Zu Deutsch wechseln' },
};

/**
 * BCP-47 tags for date formatting.
 *
 * Separate from LOCALE_HREFLANG and LOCALE_LANG_TAG because it answers a
 * different question — how Intl should render a date, not how a search engine
 * or a knowledge graph should label the page. Arabic wants ar-AE for its
 * numerals; English wants en-GB for day-month order rather than the American
 * default.
 */
export const LOCALE_DATE: Record<Locale, string> = {
  en: 'en-GB',
  ar: 'ar-AE',
  de: 'de-DE',
};

/** Accessible name for the switcher as a whole, in the current language. */
export const LOCALE_NAV_ARIA: Record<Locale, string> = {
  en: 'Language',
  ar: 'اللغة',
  de: 'Sprache',
};

export const LOCALE_DIR: Record<Locale, 'ltr' | 'rtl'> = {
  en: 'ltr',
  ar: 'rtl',
  de: 'ltr',
};

/**
 * URL prefix per locale. The default locale has none — English is at the root.
 *
 * This table is what makes the functions below stop hardcoding `/ar`. Adding a
 * locale is now an entry here rather than an edit to three regexes, each of
 * which failed differently: a two-branch `if` in pathIn() would have sent
 * German traffic to Arabic URLs without a compile error, because the union
 * widens but the else-branch still catches everything.
 */
export const LOCALE_PREFIX: Record<Locale, string> = {
  en: '',
  ar: '/ar',
  de: '/de',
};

/**
 * hreflang keys.
 *
 * Deliberately kept byte-identical to what the site emits today — `en-AE` is
 * region-qualified and `ar` is not. Both are valid, and normalising them is a
 * live SEO change on 63 Arabic routes that has nothing to do with adding a
 * locale. Change it on purpose, in its own commit, or not at all.
 */
export const LOCALE_HREFLANG: Record<Locale, string> = {
  en: 'en-AE',
  ar: 'ar',
  /*
    Bare `de`, not `de-DE`. The German pages are a UAE law firm addressing
    German speakers wherever they are — clients in the Emirates, and enquiries
    from Germany, Austria and Switzerland alike. Region-qualifying it would tell
    Google this content is for Germany specifically, which is narrower than the
    audience.
  */
  de: 'de',
};

/**
 * openGraph locale values — language_TERRITORY, per the OG spec.
 *
 * NOT the same table as LOCALE_HREFLANG or LOCALE_LANG_TAG. og:locale requires
 * the underscore-territory form; a bare "de" is invalid OG and consumers fall
 * back to en_US. A page-level openGraph REPLACES the layout's, so a page that
 * writes og:locale itself must use this table, not the hreflang one — reusing
 * LOCALE_LANG_TAG.de ("de") is exactly how /de shipped an invalid value while
 * its own layout carried a correct de_DE eight lines away.
 */
export const LOCALE_OG: Record<Locale, string> = {
  en: 'en_US',
  ar: 'ar_AE',
  de: 'de_DE',
};

/**
 * The brand each root layout's title template appends: "%s — Fakher & Co".
 * The layouts build their template from this, so pageTitle() cannot drift
 * from what they actually add.
 */
export const TITLE_SUFFIX: Record<Locale, string> = {
  en: ' — Fakher & Co',
  ar: ' — فاخر ومشاركوه',
  de: ' — Fakher & Co',
};

/**
 * Longest <title> that keeps the brand. Site audits flag titles over 75
 * characters (the Nov 2026 audit flagged 76 and up, never 75), and Google
 * cuts a result title off near 60 anyway, so on a long title the brand was
 * never visible: Google shows the site name above the result instead.
 */
export const TITLE_MAX = 75;

/**
 * Shortest part before a colon that pageTitle() will use as a title on its own.
 * "زيادة الإيجار في دبي" is 20; anything shorter is too thin to be the title.
 */
const MIN_TITLE_HEAD = 20;

/**
 * A page's `title` for generateMetadata. Short titles go through the layout
 * template and get the brand. When the brand would push a title past TITLE_MAX:
 *
 * - If the title is the page's H1 word for word (no separate SEO title in the
 *   CMS) and reads "Topic: subtitle", the title becomes the topic plus the
 *   brand. Sending the H1 out alone made it identical to the H1, which the
 *   Dec 2026 audit flagged on the 35 pages the Nov 30 change had shortened.
 *   The full wording stays in the H1 and og:title.
 * - Otherwise it goes out alone (`absolute`), its own words untouched. If that
 *   still equals the H1, or is longer than TITLE_MAX on its own, give the page
 *   a shorter SEO title in the CMS.
 */
export function pageTitle(
  title: string,
  locale: Locale,
  h1?: string,
): string | { absolute: string } {
  const room = TITLE_MAX - TITLE_SUFFIX[locale].length;
  if (title.length <= room) return title;
  if (title === h1) {
    const cut = title.indexOf(': ');
    if (cut >= MIN_TITLE_HEAD && cut <= room) return title.slice(0, cut).trim();
  }
  return { absolute: title };
}

/**
 * schema.org `inLanguage` tags.
 *
 * A separate table from LOCALE_HREFLANG on purpose. Today Arabic is `ar` in
 * hreflang and `ar-AE` in JSON-LD — both correct for their own spec, and
 * sharing one table would mean a considered change to hreflang silently
 * rewriting structured data too.
 */
export const LOCALE_LANG_TAG: Record<Locale, string> = {
  en: 'en-AE',
  ar: 'ar-AE',
  de: 'de',
};

/**
 * Routes that exist as literal files in a locale's route group, regardless of
 * whether the CMS has any content for that locale.
 *
 * The availability set that href() consults is built from Strapi, which is the
 * right source for CONTENT pages — it is what stops the header linking to
 * /ar/about-us, which was never translated. But it knows nothing about routes
 * that exist because a file exists.
 *
 * German exposed the gap. With no CMS content, its list was empty — and an
 * empty array is truthy, so href() took the availability branch, found nothing,
 * and returned the English path for EVERY link. /de rendered in German and every
 * link out of it landed in English: a one-way door. That is byte-identical to
 * the `locale !== 'ar'` bug the table was introduced to fix.
 *
 * Deliberately separate from the CMS list rather than merged into it. This set
 * answers "can the reader navigate there", which the header needs. The CMS list
 * answers "does a translation of this page exist", which the language switcher
 * and hreflang need — and those must not advertise a locale on the strength of
 * an empty shell.
 */
export const LOCALE_STATIC_ROUTES: Record<Locale, string[]> = {
  en: [],
  ar: ['/', '/contact-us', '/legal-services'],
  de: ['/', '/contact-us', '/legal-services'],
};

/** Which locale a pathname belongs to. */
export function localeOf(pathname: string): Locale {
  /*
    Exact-segment test, not a bare startsWith.

    `pathname.startsWith('/ar')` would classify the real English route
    /articles-of-association-uae as Arabic. That page exists; this is the bug
    the original regex was written to avoid, and it survives the rewrite.
  */
  for (const locale of LOCALES) {
    const prefix = LOCALE_PREFIX[locale];
    if (prefix && (pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return locale;
    }
  }
  return DEFAULT_LOCALE;
}

/** The path with any locale prefix removed. Always starts with a slash. */
export function barePath(pathname: string): string {
  const prefix = LOCALE_PREFIX[localeOf(pathname)];
  return prefix ? pathname.slice(prefix.length) || '/' : pathname;
}

/** The same page in another locale. */
export function pathIn(pathname: string, locale: Locale): string {
  const bare = barePath(pathname);
  const prefix = LOCALE_PREFIX[locale];
  if (!prefix) return bare;
  return bare === '/' ? prefix : `${prefix}${bare}`;
}

/**
 * hreflang alternates for a given path.
 *
 * The WordPress site emits hreflang but omits every Arabic URL from its
 * sitemaps, so Google has to discover ~60 pages by crawling alone. Emitting
 * both directions plus x-default is half of fixing that; the locale-aware
 * sitemap is the other half.
 *
 * Pass only the locales the page genuinely exists in — pointing hreflang at a
 * 404 is worse than omitting it. `localesFor()` in content.ts computes that
 * from the CMS.
 */
export function alternatesFor(path: string, available: Iterable<Locale>) {
  const set = new Set(available);

  /*
    A page whose OWN locale is not in the available set is an untranslated
    shell — the German routes before any German content exists. It must not
    join a cluster at all: the siblings compute their clusters from the same
    availability data, so they will never reciprocate, and hreflang that is not
    confirmed from both sides is discarded wholesale. Worse, the one-way claims
    degrade the siblings' otherwise-valid cluster.

    This replaces an unconditional `set.add(localeOf(path))`, which force-joined
    the shell into a cluster nobody else acknowledged. For English and Arabic
    pages the change is a no-op — their own locale is always in the set — and
    the moment a locale's content is published, localesFor() includes it and the
    full cluster becomes reciprocal on every side by itself.
  */
  if (!set.has(localeOf(path))) return { canonical: path };

  // Nothing to cluster with. A one-entry hreflang set is not wrong so much as
  // meaningless, and emitting it invites Google to treat a page as its own
  // alternate.
  if (set.size < 2) return { canonical: path };

  const languages: Record<string, string> = {};
  for (const locale of LOCALES) {
    if (set.has(locale)) languages[LOCALE_HREFLANG[locale]] = pathIn(path, locale);
  }
  languages['x-default'] = pathIn(path, DEFAULT_LOCALE);

  // Self-canonical, and `path` verbatim. Every caller used to be an English
  // route, where the canonical and the English URL are the same string, so
  // returning the English one looked correct. The moment an Arabic route
  // called this — /ar — it canonicalised the Arabic homepage to the English
  // one, which tells Google the two are duplicates and drops the Arabic page
  // from the index. Pages in an hreflang cluster must each canonicalise to
  // themselves.
  return { canonical: path, languages };
}

/**
 * The languages the header offers.
 *
 * German was held back here while its content was still landing: the pages
 * existed but the header advertised an English/Arabic choice only, so the
 * whole German site was reachable by URL and by nothing a reader could click.
 * The content is complete on both sides now — /de has its own homepage entry,
 * the same as Arabic — so it is advertised.
 *
 * Still deliberately a separate list from LOCALES. This one answers "what does
 * the header put in front of a reader", which is an editorial decision; LOCALES
 * answers "what does the routing understand", which is not.
 */
export const SWITCHER_LOCALES = ['en', 'ar', 'de'] as const satisfies readonly Locale[];

/**
 * Which languages the switcher may offer for `pathname`, and where each goes.
 *
 * Extracted from the component so it can be tested without rendering React.
 * This decision has now been wrong in production three times — twice as a
 * silently missing homepage switcher, once as a whole language nobody could
 * reach — and every one of those was a pure data question wearing a component's
 * clothes. See scripts/verify-switcher.mjs.
 *
 * The default locale is offered unconditionally: English is the baseline and
 * every route has one. Every other locale must prove the exact target path
 * exists, so the switcher never offers a reader a 404 or an empty shell.
 */
export function switcherTargets(
  pathname: string,
  translated: Partial<Record<Locale, string[]>>,
): { locale: Locale; target: string }[] {
  const current = localeOf(pathname);
  return SWITCHER_LOCALES.filter((locale) => locale !== current)
    .map((locale) => ({ locale, target: pathIn(pathname, locale) }))
    .filter(
      ({ locale, target }) =>
        locale === DEFAULT_LOCALE || (translated[locale] ?? []).includes(target),
    );
}

/**
 * Reject a translated-path list that cannot be true.
 *
 * Strapi answers a bad request with an empty 200, not an error, so a degraded
 * response is indistinguishable from "this locale has no content" to every
 * caller above. That is the shape of the switcher bug that has now shipped
 * three times: the list comes back short, the switcher reads it as "there is
 * no Arabic version of this page", renders nothing, and Next caches THAT — so
 * one bad CMS answer during a build becomes a permanently switcher-less page.
 *
 * The homepage is the assertion worth making because it is the one route we
 * know exists in every locale that has a route group at all: LOCALE_STATIC_ROUTES
 * lists '/' for it, and both ar and de carry a `home` entry in `pages`. If it is
 * missing, the response is wrong, not the CMS content.
 *
 * Throwing beats returning a short list for the same reason the retry above
 * throws: at build time it fails loudly instead of shipping a degraded site,
 * and at runtime Next keeps serving the last good render rather than replacing
 * it with a worse one.
 */
export function assertHomepageTranslated(locale: Locale, paths: string[]): string[] {
  if (!LOCALE_STATIC_ROUTES[locale].includes('/')) return paths;
  const home = pathIn('/', locale);
  if (paths.includes(home)) return paths;
  throw new Error(
    `[content] ${locale} came back without its homepage (${home}) among ${paths.length} ` +
      `translated paths. Refusing to cache a page whose language switcher would be wrong.`,
  );
}
