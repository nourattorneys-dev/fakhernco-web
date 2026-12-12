import Link from 'next/link';
import { getCaseStudies } from '@/lib/content';
import { pathIn, type Locale } from '@/lib/locale';
import { t } from '@/lib/ui';

/**
 * The case studies in one locale, as a section of the Legal Insights page.
 * Renders nothing when the locale has none.
 *
 * Case studies once had no listing anywhere and no inbound links — they
 * imported cleanly, returned 200, and were unreachable. The English and
 * Arabic hubs fixed that for their own locales. German has no article hub:
 * its /de/legal-insights is a CMS page, so its two translated case studies
 * stayed live with no link from anywhere (SEO audit, 2026-12-12). One
 * component now serves both kinds of page.
 */
export async function CaseStudies({ locale }: { locale: Locale }) {
  const caseStudies = await getCaseStudies(locale);
  if (caseStudies.length === 0) return null;
  const s = t(locale).insightsList;

  return (
    <section className="border-t border-line bg-surface-alt">
      <div className="site-container section">
        <p className="eyebrow text-ink">{s.caseStudiesEyebrow}</p>
        <h2 className="mt-4 text-display">{s.caseStudiesTitle}</h2>
        <p className="mt-4 max-w-[62ch] text-body">{s.caseStudiesLead}</p>
        <div className="section-body grid gap-px border border-line bg-line md:grid-cols-2">
          {caseStudies.map((c) => (
            <Link
              key={c.slug}
              href={pathIn(`/${c.slug}`, locale)}
              className="group flex flex-col bg-surface card-p transition-colors hover:bg-surface-alt"
            >
              <h3 className="text-card">{c.title}</h3>
              {c.excerpt && (
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-body">{c.excerpt}</p>
              )}
              <span className="mt-auto pt-5 font-display text-sm font-600 underline decoration-faint underline-offset-4 group-hover:decoration-ink">
                {s.readCaseStudy}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
