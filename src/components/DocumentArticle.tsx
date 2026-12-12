import Link from 'next/link';
import { BlockRenderer } from '@/components/blocks/BlockRenderer';
import { JsonLd } from '@/components/JsonLd';
import { articleSchema, faqSchema, graph, serviceSchema } from '@/lib/schema';
import { breadcrumbSchema } from '@/lib/schema';
import { LOCALE_DATE, pathIn, type Locale } from '@/lib/locale';
import { t } from '@/lib/ui';
import { articleAuthor, getNavPaths, sectionCrumb, type Doc } from '@/lib/content';
import { TEAM_PAGE_SLUG, TeamSection } from '@/components/TeamSection';
import { CaseStudies } from '@/components/insights/CaseStudies';
import { HEADER_WITH_PHOTO, HeaderPhoto } from '@/components/HeaderPhoto';

/**
 * A document page for a NON-DEFAULT locale.
 *
 * Extracted from the Arabic [slug] route, which German would otherwise have
 * copied wholesale — including a hardcoded `<Link href="/">English</Link>` in
 * the breadcrumb. A German copy would have reproduced that faithfully: a link
 * labelled "English" pointing at the English homepage, in the German
 * breadcrumb. `(ar)/not-found.tsx` records that this exact class of mistake —
 * a locale route copied from another and left pointing at the wrong language —
 * already shipped once.
 *
 * The breadcrumb now goes to the CURRENT locale's home, labelled from the
 * string table, so the link means the same thing in every language.
 *
 * DELIBERATELY NOT USED BY (en). The English route renders a materially richer
 * template — related services from getPracticeAreas, a tel: call to action, a
 * published date — and folding those together is a separate decision about the
 * highest-traffic route on the site, not a side effect of adding a language.
 */
export async function DocumentArticle({
  doc,
  description,
  locale,
}: {
  doc: Doc;
  description: string;
  locale: Locale;
}) {
  const s = t(locale);
  const label = s.kindLabel[doc.kind];
  const home = pathIn('/', locale);
  const self = pathIn(`/${doc.slug}`, locale);
  // getNavPaths is the same cached call the header makes, so no extra request.
  const section = sectionCrumb(doc, locale, await getNavPaths(locale));
  // The lawyer named in the byline, so the Article markup names them too.
  const author = await articleAuthor(doc, locale);

  return (
    <article>
      <JsonLd
        data={graph(
          breadcrumbSchema([
            { name: s.home, path: home },
            ...(section ? [section] : []),
            { name: doc.title, path: self },
          ]),
          /*
            Same branch the English route uses. Applying serviceSchema to every
            kind typed translated posts as Service in one language and Article
            in another, and typed informational pages — meet-your-advocates,
            our-unwavering-principles, why-choose-fakherco — as services.
          */
          doc.kind === 'post' || doc.kind === 'case-study'
            ? articleSchema(doc, description, locale, author)
            : serviceSchema(doc, description, locale),
          faqSchema(doc.blocks),
        )}
      />

      <header className="border-b border-line bg-surface-alt">
        <div className={`site-container section-tight ${doc.headerImage ? HEADER_WITH_PHOTO : ''}`}>
          <div>
          <nav aria-label={s.breadcrumb} className="text-xs text-muted">
            <Link href={home} className="hover:text-ink">
              {s.home}
            </Link>
            {section && (
              <>
                <span aria-hidden className="mx-2">
                  /
                </span>
                <Link href={section.path} className="hover:text-ink">
                  {section.name}
                </Link>
              </>
            )}
            <span aria-hidden className="mx-2">
              /
            </span>
            <span className="text-body">{doc.title}</span>
          </nav>

          {label && <p className="eyebrow mt-6 text-muted">{label}</p>}

          {/* The single H1. */}
          <h1 className="mt-4 max-w-[24ch] text-display">{doc.title}</h1>

          {description && <p className="mt-5 max-w-[62ch] text-lead text-body">{description}</p>}

          {/*
            Articles show when they were published and where they file, as the
            English template does — an Arabic legal guide with no date gives
            the reader no way to judge whether it is current.
          */}
          {doc.kind === 'post' && (doc.publishedDate || (doc.categories ?? []).length > 0) && (
            <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              {doc.publishedDate && (
                <time dateTime={doc.publishedDate}>
                  {new Date(doc.publishedDate).toLocaleDateString(LOCALE_DATE[locale], {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </time>
              )}
              {(doc.categories ?? []).map((c) => (
                <Link
                  key={c.slug}
                  href={pathIn(`/legal-insights/${c.slug}`, locale)}
                  className="underline decoration-faint underline-offset-4 hover:text-ink"
                >
                  {c.name}
                </Link>
              ))}
            </p>
          )}
          </div>
          {doc.headerImage && <HeaderPhoto image={doc.headerImage} locale={locale} />}
        </div>
      </header>

      <div className="site-container section">
        <div className="max-w-[46rem]">
          {doc.blocks.length > 0 ? (
            <BlockRenderer blocks={doc.blocks} />
          ) : (
            <p className="text-muted">{s.noContent}</p>
          )}
        </div>
      </div>

      {doc.slug === TEAM_PAGE_SLUG && <TeamSection locale={locale} />}

      {/*
        A locale with articles has the Legal Insights hub, which lists the case
        studies itself and never reaches this template. German has none, so its
        /de/legal-insights is this CMS page, and the case studies go here.
      */}
      {doc.slug === 'legal-insights' && <CaseStudies locale={locale} />}

      <section className="bg-ink">
        <div className="site-container section-tight flex flex-wrap items-center justify-between gap-8">
          <h2 className="max-w-[26ch] text-section text-white">{s.readyToProtect}</h2>
          <Link
            href={pathIn('/contact-us', locale)}
            className="bg-white px-8 py-4 font-display text-sm font-700 text-ink transition-colors hover:bg-white/85"
          >
            {s.contactUs}
          </Link>
        </div>
      </section>
    </article>
  );
}
