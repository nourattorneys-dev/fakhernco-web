import Link from 'next/link';
import Image from 'next/image';
import { HIDDEN_FROM_INDEX, type CategorySummary, type Summary } from '@/lib/content';
import { DEFAULT_LOCALE, LOCALE_DATE, pathIn, type Locale } from '@/lib/locale';
import { t } from '@/lib/ui';

/**
 * Article cards, image above text — the layout the WordPress Legal Insights
 * grid used. The image is the article's title card (featuredImage), so every
 * post has one; a post without one simply renders text-only.
 *
 * Locale-aware throughout: links, dates and labels follow `locale`. The
 * listings only ever pass posts that exist in that locale, so pathIn() never
 * produces a link into a missing translation.
 */
export function InsightGrid({ posts, locale = DEFAULT_LOCALE }: { posts: Summary[]; locale?: Locale }) {
  const s = t(locale);
  /*
    The title cards carry the ENGLISH title as text in the image, so they are
    shown on English listings only; elsewhere the cards are text-only rather
    than an Arabic title under an English one.
  */
  const showImages = locale === DEFAULT_LOCALE;
  return (
    /*
      Separate cards with space between them, each with its own border, the
      same as the Services cards. The grid used to be one tiled block with
      shared cell borders, which the firm found read as a solid cube
      (2026-12-10). Own borders also keep a short last row, or a one-article
      archive such as Achievements, free of empty grey cells — the reason the
      old 1px-gap-over-grey trick was dropped.
    */
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {posts.map((post, i) => (
        <li key={post.slug}>
          <Link
            href={pathIn(`/${post.slug}`, locale)}
            className="group flex h-full flex-col overflow-hidden border border-line bg-surface transition-colors hover:border-ink hover:bg-surface-alt"
          >
            {showImages && post.image && (
              <Image
                src={post.image.src}
                alt=""
                width={post.image.width}
                height={post.image.height}
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 400px"
                // The first row is above the fold on the index; the rest wait.
                preload={i < 3}
                className="aspect-[1200/630] h-auto w-full object-cover"
              />
            )}
            <div className="flex flex-1 flex-col p-7">
              {post.date && (
                <time dateTime={post.date} className="text-xs uppercase tracking-[0.08em] text-muted">
                  {new Date(post.date).toLocaleDateString(LOCALE_DATE[locale], {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </time>
              )}
              <h2 className="mt-3 text-lg leading-snug">{post.title}</h2>
              {post.excerpt && (
                <p className="mt-3 line-clamp-4 text-start text-sm leading-relaxed text-body">{post.excerpt}</p>
              )}
              <span className="mt-auto pt-5 font-display text-sm font-600 text-ink underline decoration-faint underline-offset-4 transition-colors group-hover:decoration-ink">
                {s.readArticle}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Numbered pagination.
 *
 * Real links, not a "load more" button: every page of the archive has to be
 * crawlable, and 146 articles behind a JavaScript control would be invisible
 * to a crawler that does not execute it.
 *
 * `basePath` is already locale-prefixed by the caller.
 */
export function Pagination({
  page,
  pageCount,
  basePath,
  locale = DEFAULT_LOCALE,
}: {
  page: number;
  pageCount: number;
  basePath: string;
  locale?: Locale;
}) {
  if (pageCount <= 1) return null;
  const s = t(locale).insightsList;

  const href = (n: number) => (n === 1 ? basePath : `${basePath}/page/${n}`);
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);

  return (
    <nav aria-label={s.paginationAria} className="mt-12 flex flex-wrap items-center gap-2">
      {page > 1 && (
        <Link
          href={href(page - 1)}
          rel="prev"
          className="border border-line px-4 py-2 font-display text-sm font-600 transition-colors hover:border-ink"
        >
          {s.previous}
        </Link>
      )}

      {pages.map((n) => (
        <Link
          key={n}
          href={href(n)}
          aria-current={n === page ? 'page' : undefined}
          className={`min-w-10 border px-3 py-2 text-center font-display text-sm font-600 tabular-nums transition-colors ${
            n === page
              ? 'border-ink bg-ink text-white'
              : 'border-line hover:border-ink'
          }`}
        >
          {n}
        </Link>
      ))}

      {page < pageCount && (
        <Link
          href={href(page + 1)}
          rel="next"
          className="border border-line px-4 py-2 font-display text-sm font-600 transition-colors hover:border-ink"
        >
          {s.next}
        </Link>
      )}
    </nav>
  );
}

/**
 * Category chips. HIDDEN_FROM_INDEX categories (Achievements) get no chip:
 * they are reached from the header instead, as on WordPress.
 */
export function CategoryFilter({
  categories,
  active,
  locale = DEFAULT_LOCALE,
}: {
  categories: CategorySummary[];
  active?: string;
  locale?: Locale;
}) {
  const s = t(locale).insightsList;
  const base = pathIn('/legal-insights', locale);
  return (
    <nav aria-label={s.filterAria} className="mt-10 flex flex-wrap gap-2">
      <Link
        href={base}
        aria-current={!active ? 'true' : undefined}
        className={`border px-4 py-2 text-sm transition-colors ${
          !active ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink'
        }`}
      >
        {s.all}
      </Link>
      {categories
        .filter((c) => !HIDDEN_FROM_INDEX.has(c.slug))
        .map((c) => (
          <Link
            key={c.slug}
            href={`${base}/${c.slug}`}
            aria-current={active === c.slug ? 'true' : undefined}
            className={`border px-4 py-2 text-sm transition-colors ${
              active === c.slug ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink'
            }`}
          >
            {c.name}
            <span className="ms-2 text-xs text-muted">{c.count}</span>
          </Link>
        ))}
    </nav>
  );
}
