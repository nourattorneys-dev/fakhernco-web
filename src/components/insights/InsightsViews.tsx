import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  HIDDEN_FROM_INDEX,
  getCategories,
  getPosts,
  getPostsByCategory,
  localesFor,
} from '@/lib/content';
import { alternatesFor, pathIn, type Locale } from '@/lib/locale';
import { t } from '@/lib/ui';
import { openGraphFor } from '@/lib/og';
import { CaseStudies } from '@/components/insights/CaseStudies';
import { CategoryFilter, InsightGrid, Pagination } from '@/components/InsightGrid';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbSchema, graph } from '@/lib/schema';

/**
 * The Legal Insights hub, its numbered pages and its category archives, for
 * any locale.
 *
 * One implementation behind thin route files in (en) and (ar), rather than a
 * copy per locale: CLAUDE.md records what copying a locale's route did before
 * (a German breadcrumb labelled "English", pointing at the English home).
 * The English output is unchanged from the original English-only routes.
 */

/** Articles per archive page. The unpaginated index was 264 KB. */
export const PER_PAGE = 24;

// ------------------------------------------------------------------ hub

export async function insightsIndexMetadata(locale: Locale): Promise<Metadata> {
  const s = t(locale);
  const path = pathIn('/legal-insights', locale);
  return {
    title: s.insights,
    description: s.insightsList.description,
    alternates: alternatesFor(path, await localesFor('/legal-insights')),
    openGraph: openGraphFor(locale, path),
  };
}

export async function InsightsIndex({ locale }: { locale: Locale }) {
  const s = t(locale);
  const [posts, categories] = await Promise.all([getPosts(locale), getCategories(locale)]);
  if (!posts.length) notFound();
  const listed = categories.filter((c) => !HIDDEN_FROM_INDEX.has(c.slug));
  const pageCount = Math.ceil(posts.length / PER_PAGE);

  return (
    <>
      <header className="border-b border-line">
        <div className="site-container section">
          <p className="eyebrow text-ink">{s.insights}</p>
          <h1 className="mt-4 text-display">{s.insightsHeading}</h1>
          <p className="mt-5 max-w-[58ch] text-lg text-body">
            {s.insightsList.lead(posts.length, listed.length)}
          </p>
          <CategoryFilter categories={categories} locale={locale} />
        </div>
      </header>

      <div className="site-container section-tight">
        <InsightGrid posts={posts.slice(0, PER_PAGE)} locale={locale} />
        <Pagination
          page={1}
          pageCount={pageCount}
          basePath={pathIn('/legal-insights', locale)}
          locale={locale}
        />
      </div>

      <CaseStudies locale={locale} />
    </>
  );
}

// ------------------------------------------------------- numbered pages

/** Page 1 lives at /legal-insights, so the params start at 2. */
export async function insightsPagedParams(locale: Locale) {
  const posts = await getPosts(locale);
  const pageCount = Math.ceil(posts.length / PER_PAGE);
  return Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) => ({ page: String(i + 2) }));
}

export function insightsPagedMetadata(locale: Locale, page: string): Metadata {
  const s = t(locale).insightsList;
  return {
    title: s.pagedTitle(Number(page)),
    description: s.pagedDescription(Number(page)),
    alternates: { canonical: pathIn(`/legal-insights/page/${page}`, locale) },
    openGraph: openGraphFor(locale, pathIn(`/legal-insights/page/${page}`, locale)),
  };
}

export async function InsightsPaged({ locale, page: raw }: { locale: Locale; page: string }) {
  const s = t(locale);
  const page = Number(raw);
  if (!Number.isInteger(page) || page < 2) notFound();

  const [posts, categories] = await Promise.all([getPosts(locale), getCategories(locale)]);
  const pageCount = Math.ceil(posts.length / PER_PAGE);
  if (page > pageCount) notFound();

  const start = (page - 1) * PER_PAGE;

  return (
    <>
      <header className="border-b border-line">
        <div className="site-container section">
          <p className="eyebrow text-ink">{s.insights}</p>
          <h1 className="mt-4 text-display">{s.insightsHeading}</h1>
          <p className="mt-5 text-lg text-body">{s.insightsList.pageOf(page, pageCount)}</p>
          <CategoryFilter categories={categories} locale={locale} />
        </div>
      </header>

      <div className="site-container section-tight">
        <InsightGrid posts={posts.slice(start, start + PER_PAGE)} locale={locale} />
        <Pagination
          page={page}
          pageCount={pageCount}
          basePath={pathIn('/legal-insights', locale)}
          locale={locale}
        />
      </div>
    </>
  );
}

// ---------------------------------------------------- category archives

/**
 * Category archives, namespaced under /legal-insights/ rather than the root:
 * three category slugs collide with practice-area slugs, so a flat /<slug>
 * archive would fight the service page for the same URL.
 */
export async function insightsCategoryParams(locale: Locale) {
  const categories = await getCategories(locale);
  return categories.map((c) => ({ category: c.slug }));
}

export async function insightsCategoryMetadata(locale: Locale, category: string): Promise<Metadata> {
  const s = t(locale).insightsList;
  const found = (await getCategories(locale)).find((c) => c.slug === category);
  if (!found) return {};
  const hidden = HIDDEN_FROM_INDEX.has(category);
  const path = pathIn(`/legal-insights/${category}`, locale);
  return {
    title: hidden ? found.name : s.categoryTitle(found.name),
    description: hidden ? s.achievementsLead : s.categoryDescription(found.name, found.count),
    alternates: alternatesFor(path, await localesFor(`/legal-insights/${category}`)),
    openGraph: openGraphFor(locale, path),
  };
}

export async function InsightsCategory({ locale, category }: { locale: Locale; category: string }) {
  const s = t(locale);
  const categories = await getCategories(locale);
  const found = categories.find((c) => c.slug === category);
  if (!found) notFound();

  const posts = await getPostsByCategory(category, locale);
  const hidden = HIDDEN_FROM_INDEX.has(category);
  const hub = pathIn('/legal-insights', locale);

  return (
    <>
      <JsonLd
        data={graph(
          breadcrumbSchema([
            { name: s.home, path: pathIn('/', locale) },
            { name: s.insights, path: hub },
            { name: found.name, path: `${hub}/${category}` },
          ]),
        )}
      />

      <header className="border-b border-line">
        <div className="site-container section">
          <p className="eyebrow text-ink">{s.insights}</p>
          <h1 className="mt-4 max-w-[24ch] text-display">{found.name}</h1>
          <p className="mt-5 text-lg text-body">
            {hidden ? s.insightsList.achievementsLead : s.insightsList.inArea(found.count)}
          </p>
          <CategoryFilter categories={categories} active={category} locale={locale} />
        </div>
      </header>

      <div className="site-container section-tight">
        <InsightGrid posts={posts} locale={locale} />
      </div>
    </>
  );
}
