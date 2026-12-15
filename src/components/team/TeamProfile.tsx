import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  clamp,
  getArticlesByAuthor,
  getTeamProfile,
  localesFor,
  teamProfilePath,
} from '@/lib/content';
import {
  alternatesFor,
  LOCALE_DATE,
  LOCALE_OG,
  pageTitle,
  pathIn,
  type Locale,
} from '@/lib/locale';
import { breadcrumbSchema, graph, profilePageSchema, SITE_NAME } from '@/lib/schema';
import { JsonLd } from '@/components/JsonLd';
import { LIST_SEP, TEAM_PAGE_SLUG } from '@/components/TeamSection';
import { t } from '@/lib/ui';

/**
 * A team member's profile page, /meet-your-advocates/<slug>, in any locale.
 *
 * One component for all three route groups, as DocumentArticle is for ar/de:
 * the routes only pass the locale. Only members with a bio in that locale have
 * a page (getTeamProfile returns null otherwise), and the team grid links to a
 * member only when they do.
 */

const PHOTO_WIDTH = 320;

/** "Name, Role": the tab title, so it differs from the H1 (the name alone). */
const titleFor = (name: string, role: string | null, locale: Locale) =>
  role ? `${name}${LIST_SEP[locale]}${role}` : name;

export async function teamProfileMetadata(slug: string, locale: Locale): Promise<Metadata> {
  const m = await getTeamProfile(slug, locale);
  if (!m) return {};

  const bare = teamProfilePath(m.slug);
  const path = pathIn(bare, locale);
  const title = titleFor(m.name, m.role, locale);
  const description = clamp(m.bio[0]);

  return {
    title: pageTitle(title, locale, m.name),
    description,
    alternates: alternatesFor(path, await localesFor(bare)),
    openGraph: {
      title,
      description,
      type: 'profile',
      url: path,
      // Restated: a page-level openGraph replaces the layout's (CLAUDE.md).
      siteName: SITE_NAME[locale],
      locale: LOCALE_OG[locale],
      images: m.photo
        ? [{ url: m.photo.src, width: m.photo.width, height: m.photo.height }]
        : undefined,
    },
  };
}

export async function TeamProfile({ slug, locale }: { slug: string; locale: Locale }) {
  const m = await getTeamProfile(slug, locale);
  if (!m) notFound();

  const s = t(locale);
  const home = pathIn('/', locale);
  const teamPage = pathIn(`/${TEAM_PAGE_SLUG}`, locale);
  const self = pathIn(teamProfilePath(m.slug), locale);
  // The articles whose byline names this lawyer. None in a language without
  // articles (German), and none for a member who has not written one.
  const articles = (await getArticlesByAuthor(locale)).get(m.slug) ?? [];

  return (
    <article>
      <JsonLd
        data={graph(
          breadcrumbSchema([
            { name: s.home, path: home },
            { name: s.team.teamPage, path: teamPage },
            { name: m.name, path: self },
          ]),
          profilePageSchema(m, clamp(m.bio[0]), self, locale),
        )}
      />

      <header className="border-b border-line bg-surface-alt">
        <div className="site-container section-tight">
          <nav aria-label={s.breadcrumb} className="text-xs text-muted">
            <Link href={home} className="hover:text-ink">
              {s.home}
            </Link>
            <span aria-hidden className="mx-2">
              /
            </span>
            <Link href={teamPage} className="hover:text-ink">
              {s.team.teamPage}
            </Link>
            <span aria-hidden className="mx-2">
              /
            </span>
            <span className="text-body">{m.name}</span>
          </nav>

          <p className="eyebrow mt-6 text-muted">{s.team.eyebrow}</p>
          {/* The single H1: the name. The role sits under it, not inside it. */}
          <h1 className="mt-4 text-display">{m.name}</h1>
          {m.role && <p className="mt-3 text-lead text-body">{m.role}</p>}
        </div>
      </header>

      <div className="site-container section grid gap-12 lg:grid-cols-[20rem_minmax(0,44rem)] lg:gap-16">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          {m.photo && (
            <Image
              src={m.photo.src}
              alt={titleFor(m.name, m.role, locale)}
              width={m.photo.width}
              height={m.photo.height}
              sizes={`${PHOTO_WIDTH}px`}
              priority
              className="h-auto w-full max-w-[20rem] bg-surface-alt"
            />
          )}
          {m.languages && (
            <dl className="mt-6 max-w-[20rem] border-t border-line pt-4">
              <dt className="eyebrow text-muted">{s.team.languages}</dt>
              <dd className="mt-2 text-[0.9375rem] text-body">{m.languages}</dd>
            </dl>
          )}
        </aside>

        <div>
          {/*
            Justified, on every screen size, at the firm's request
            (2026-12-07): the ragged right edge read as untidy. No
            hyphenation: the firm does not want words split across lines,
            even though a phone's narrow column then gets wider gaps between
            words. The last line of each paragraph stays aligned to the
            start, as usual.
          */}
          <div className="flex flex-col gap-5">
            {m.bio.map((p, i) => (
              <p key={i} className="prose-body text-justify text-[1.0625rem] leading-relaxed">
                {p}
              </p>
            ))}
          </div>
          {/*
            The lawyer's own articles. The byline on each article already
            links here; this is the link back, so a reader on the profile can
            reach the work and each article gains a link from its author's page.
          */}
          {articles.length > 0 && (
            <section className="mt-12 border-t border-line pt-8">
              <h2 className="text-2xl leading-snug">{s.team.articlesBy(m.name)}</h2>
              <ul className="mt-4 flex flex-col">
                {articles.map((a) => (
                  <li key={a.slug} className="border-b border-line-soft last:border-0">
                    <Link href={pathIn(`/${a.slug}`, locale)} className="group block py-3.5">
                      <span className="block text-[1.0625rem] leading-snug text-ink underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-ink">
                        {a.title}
                      </span>
                      {a.date && (
                        <time dateTime={a.date} className="mt-1 block text-sm text-muted">
                          {new Date(a.date).toLocaleDateString(LOCALE_DATE[locale], {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}
                        </time>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Link
            href={teamPage}
            className="mt-10 inline-block font-display text-sm font-600 underline decoration-faint underline-offset-4 hover:decoration-ink"
          >
            {s.team.backToTeam}
          </Link>
        </div>
      </div>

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
