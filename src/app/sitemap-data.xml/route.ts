import {
  getCategories,
  getDatedPosts,
  getDatedSlugs,
  getDatedTeamProfiles,
  teamProfilePath,
  type Dated,
} from '@/lib/content';
import { SITE } from '@/lib/site';
import { DEFAULT_LOCALE, LOCALES, pathIn, type Locale } from '@/lib/locale';

export const revalidate = 3600;

/*
  THE SITEMAP, AT A PATH THAT IS NOT /sitemap.xml ON PURPOSE.

  Readers and Google still fetch /sitemap.xml: next.config.ts rewrites that
  address to this route. Do not move this file back to `app/sitemap.ts` or to
  `app/sitemap.xml/route.ts`.

  Vercel's Next.js builder decides by NAME. Its metadata rules match any route
  ending in /sitemap.xml (also /robots.txt, /favicon.ico, the manifest and the
  icon files) and deploy the copy made at build time as a fixed file. The
  `revalidate` above and the publish webhook's revalidatePath never reach it,
  because there is no function behind the address to run again.

  How it showed: two days after the 2026-12-12 deploy the live sitemap was
  still that build's copy, with an etag and a last-modified like /robots.txt,
  `x-vercel-cache: HIT` at an age of 41 hours, and none of the five pages
  published on 13 December. /rss.xml and /llms.txt, built from the same CMS
  calls on the same deploy, went STALE and regenerated as they should.

  Moving the code into a plain route handler at /sitemap.xml (commit 818e929)
  changed nothing: in the deployment's output list (`vercel api
  /v1/deployments/<id>/builds`) rss.xml was a function with a prerender, and
  sitemap.xml was not in the list at all. So the route has another name, and
  the public address is a rewrite.

  The XML below is byte-for-byte what the file convention produced: loc,
  lastmod, priority, one tag per line.
*/

type Entry = { url: string; lastModified?: Date; priority: number };

/** The latest of some CMS timestamps, or undefined when none is known. */
function latest(...stamps: (string | null | undefined)[]): Date | undefined {
  const times = stamps.map((s) => (s ? Date.parse(s) : NaN)).filter((n) => Number.isFinite(n));
  return times.length ? new Date(Math.max(...times)) : undefined;
}

/**
 * lastmod comes from the CMS: each page's own `updatedAt`.
 *
 * Every entry used to be stamped `new Date()`, so the whole sitemap claimed to
 * have changed each time it was generated — 561 of 563 URLs shared one second
 * (SEO audit, 2026-12-12). Google trusts lastmod only when it tracks real
 * changes, and a sitemap that cries wolf loses the signal for the pages that
 * did change.
 *
 * A listing has no entry of its own, so it takes the date of the newest thing
 * it lists: the homepage and the Legal Insights hub follow the newest article,
 * a category archive follows its newest article. Where no date is known the
 * field is left out, which Google prefers to a guess.
 */
async function localeEntries(locale: Locale): Promise<Entry[]> {
  const isDefault = locale === DEFAULT_LOCALE;
  const [pages, areas, posts, caseStudies, team] = await Promise.all([
    getDatedSlugs('pages', locale),
    getDatedSlugs('practice-areas', locale),
    // Articles, their hub and archives — Arabic since November 2026.
    getDatedPosts(locale),
    /*
      Case studies in EVERY locale. Only the English ones were listed, though
      the Arabic and German translations have been live since the import —
      four indexable pages the sitemap never mentioned (SEO audit, 2026-12-12).
    */
    getDatedSlugs('case-studies', locale),
    // Team profiles: only members with a bio in this locale have a page.
    getDatedTeamProfiles(locale),
  ]);
  const categories = posts.length ? await getCategories(locale) : [];

  const entry = (path: string, priority: number, lastModified?: Date): Entry => ({
    url: `${SITE}${pathIn(path, locale)}`,
    ...(lastModified ? { lastModified } : {}),
    priority,
  });
  const dated = (rows: Dated[], priority: number, path = (slug: string) => `/${slug}`) =>
    rows.map((r) => entry(path(r.slug), priority, latest(r.updatedAt)));

  const newestPost = latest(...posts.map((p) => p.updatedAt));
  const home = pages.find((p) => p.slug === 'home');

  return [
    /*
      A translated locale's homepage is listed only once it genuinely exists.
      'home' is filtered out of the page slugs below because that record IS the
      homepage rather than a /<slug> page, and without this guard the Arabic
      one was silently absent from the sitemap despite being a real, indexable
      page. English always has one.
    */
    ...(isDefault || home
      ? [entry('/', isDefault ? 1 : 0.9, latest(home?.updatedAt, newestPost?.toISOString()))]
      : []),
    // The hub exists only where there are articles to list.
    ...(posts.length ? [entry('/legal-insights', 0.8, newestPost)] : []),
    /*
      Practice areas and pages share the root namespace. A slug that appears in
      both is listed once, as the practice area. Where the hub exists,
      'legal-insights' is that literal route, already listed above at a higher
      priority — emitting it again from the page slugs put the same URL in the
      sitemap twice with two priorities. A locale with no articles (German) has
      no hub, and its /legal-insights IS the CMS page, so it stays in.
    */
    ...dated(areas, isDefault ? 0.9 : 0.7),
    // Category archives, replacing the seven live /category/<slug>/ URLs.
    // Paginated pages are deliberately excluded: they are crawlable via
    // rel=prev/next but carry no unique content worth listing.
    ...categories.map((c) =>
      entry(
        `/legal-insights/${c.slug}`,
        0.6,
        latest(...posts.filter((p) => p.categories.includes(c.slug)).map((p) => p.updatedAt)),
      ),
    ),
    ...dated(
      pages.filter(
        (p) =>
          p.slug !== 'home' &&
          !(posts.length && p.slug === 'legal-insights') &&
          !areas.some((a) => a.slug === p.slug),
      ),
      0.7,
    ),
    ...dated(caseStudies, 0.6),
    ...dated(team, 0.5, teamProfilePath),
    ...dated(posts, 0.5),
  ];
}

/** A URL as XML text. Slugs are plain today; this keeps a stray & from breaking the file. */
const xmlText = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function GET() {
  /*
    Every locale, rather than Arabic by name.

    The WordPress sitemap contained ZERO Arabic URLs — Google had to discover
    ~60 pages by crawling alone. Listing them is half of fixing that; the
    hreflang alternates are the other half. A third language must not have to
    rediscover that lesson.

    One locale after another, not all at once: the CMS is a small shared box
    and each locale is already five requests side by side.
  */
  const all: Entry[] = [];
  for (const locale of LOCALES) all.push(...(await localeEntries(locale)));

  const urls = all
    .map(
      (e) =>
        `<url>\n<loc>${xmlText(e.url)}</loc>\n` +
        (e.lastModified ? `<lastmod>${e.lastModified.toISOString()}</lastmod>\n` : '') +
        `<priority>${e.priority}</priority>\n</url>\n`,
    )
    .join('');
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls +
    '</urlset>\n';

  // Content-Type only, as /rss.xml does.
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
}
