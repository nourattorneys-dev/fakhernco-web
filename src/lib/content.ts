/* eslint-disable @typescript-eslint/no-explicit-any --
   Raw Strapi JSON is untyped at this boundary; this module is where it is
   given a shape, so `any` is confined here on purpose. */
/**
 * The only module that knows Strapi's shape.
 *
 * Everything else in the app consumes the `Block` union and the Page/Post
 * types defined here. Adding a block type is a three-file change: the Strapi
 * component, `toBlock()` below, and BlockRenderer.
 */

import { cache } from 'react';
import {
  mediaUrl,
  strapiFetch,
  strapiFetchAll,
  StrapiError,
  STRUCTURE_REVALIDATE,
} from './strapi';
import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_STATIC_ROUTES,
  assertHomepageTranslated,
  pathIn,
  type Locale,
} from './locale';
import { altIn } from './media-alt';
import { href, t } from './ui';

// ------------------------------------------------------------------- types

export type Block =
  | { type: 'heading'; level: 2 | 3 | 4; text: string }
  | { type: 'paragraph'; html: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'faq'; items: { question: string; answer: string }[] }
  | { type: 'cards'; items: { title: string; text?: string | null; href?: string | null }[] }
  | { type: 'image'; src: string; alt: string }
  | { type: 'gallery'; items: { src: string; alt: string }[] }
  | { type: 'button'; text: string; href: string }
  | { type: 'quote'; html: string; attribution?: string | null };

export type Seo = {
  metaTitle?: string | null;
  metaDescription?: string | null;
  canonicalUrl?: string | null;
  noIndex?: boolean | null;
};

export type Doc = {
  id: number;
  documentId: string;
  title: string;
  slug: string;
  legacyUrl?: string | null;
  excerpt?: string | null;
  summary?: string | null;
  publishedDate?: string | null;
  seo?: Seo | null;
  blocks: Block[];
  kind: 'page' | 'post' | 'case-study' | 'practice-area';
  categories?: { name: string; slug: string }[];
  practiceArea?: { title: string; slug: string } | null;
  /** The article's title card (posts only), used for og:image and listings. */
  image?: MediaImage | null;
  /** Header photo: the practice area's own, or a service page's practice area's. */
  headerImage?: MediaImage | null;
};

export type MediaImage = { src: string; alt: string; width: number; height: number; name?: string };

/** A Strapi media object as a renderable image, or null. */
function mediaImage(f: any, fallbackAlt = ''): MediaImage | null {
  const src = mediaUrl(f?.url);
  if (!src) return null;
  return {
    src,
    alt: f?.alternativeText || fallbackAlt,
    name: f?.name ?? undefined,
    width: f?.width ?? 1200,
    height: f?.height ?? 630,
  };
}

/**
 * Categories kept out of the Legal Insights index, its pagination, the
 * category filter and the homepage teaser — but still with their own archive
 * page, linked from the header.
 *
 * Achievements holds the firm's case wins (e.g. the supplier-impersonation
 * bank-fraud judgment). On WordPress they were hidden from the article
 * listings the same way (Code Snippets #28/#29), because a list of guides is
 * the wrong place for an announcement.
 */
export const HIDDEN_FROM_INDEX = new Set(['achievements']);

type StrapiComponent = Record<string, unknown> & { __component: string };

/**
 * Usable alt text, or a humanised filename.
 *
 * Alt text on the WordPress site is close to unusable: of 107 image blocks
 * only 5 carry meaningful text, 84 are empty, and 18 contain a raw image URL
 * (WordPress fills the field with the src when nothing was entered). Shipping
 * a URL as alt is worse than shipping nothing — a screen reader reads it out
 * character by character.
 *
 * The filename fallback is a floor, not a fix. Real alt text still needs to be
 * written; this just guarantees nothing user-hostile reaches the page.
 */
function altText(raw: string, src: string): string {
  const value = raw.trim();
  if (value && !/^https?:\/\//i.test(value)) return value;

  const file = decodeURIComponent(src.split('/').pop() ?? '');
  return file
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/-?\d{2,4}x\d{2,4}/gi, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Tag-free, entity-decoded text, for comparing a block's content. */
function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#8217;|&rsquo;/g, '’')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Orphaned control labels, left behind by the WordPress migration.
 *
 * These are `blocks.paragraph` whose entire content is the caption of a button
 * or accordion toggle whose link did not survive the import — bare words in the
 * middle of prose, going nowhere. "Expand" on /about-us is the obvious one.
 *
 * Matched by text and not by index, because the index differs per locale and
 * would silently drift the moment anyone edits the page. Matched EXACTLY, in
 * every locale the label exists in, rather than by a heuristic like "a short
 * paragraph with no full stop" — that rule also catches the bare years, the
 * pull quote on /about-us, and any legitimately terse line anywhere else.
 *
 * NOT listed, deliberately: "Why Choose Fakher & Co" and "Meet Your Advocates"
 * (and their German counterparts). Those are the same kind of orphan, but they
 * name real pages — /why-choose-fakherco and /meet-your-advocates — so they
 * were probably links, and the fix is to restore the link rather than delete
 * the text. That is a content decision, not this function's call.
 */
const ORPHAN_LABELS = new Set(['expand', 'mehr anzeigen', 'توسّع']);

/** A paragraph that is nothing but a year: "2008". */
const BARE_YEAR = /^(?:19|20)\d{2}$/;

/**
 * Fold the /about-us timeline into shape.
 *
 * That page tells the firm's history as a bare year in its own paragraph
 * followed by the section heading — "2008", then "The Foundation of
 * Expertise" — which reads as a stray number rather than a date, and gives the
 * heading no anchor in time. The year is merged into the heading it introduces.
 *
 * Structural, so it holds in every locale: the German page has the same shape
 * with German headings, and the Arabic one will too.
 *
 * Belongs in the CMS. It is here because there was no write token when it was
 * written; move it into the content when the CMS is next edited.
 */
function tidyBlocks(blocks: Block[]): Block[] {
  const out: Block[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    if (b.type !== 'paragraph') {
      out.push(b);
      continue;
    }
    const text = plainText(b.html);
    if (ORPHAN_LABELS.has(text.toLowerCase())) continue;

    const next = blocks[i + 1];
    if (BARE_YEAR.test(text) && next?.type === 'heading') {
      out.push({ ...next, text: `${text} — ${next.text}` });
      i += 1; // the heading has been consumed
      continue;
    }
    out.push(b);
  }
  return out;
}

// ----------------------------------------------------------------- mapping

function toBlock(c: StrapiComponent): Block | null {
  switch (c.__component) {
    case 'blocks.heading': {
      const level = Number(c.level ?? 2);
      return { type: 'heading', level: (level >= 2 && level <= 4 ? level : 2) as 2 | 3 | 4, text: String(c.text ?? '') };
    }
    case 'blocks.paragraph':
      return { type: 'paragraph', html: String(c.html ?? '') };
    case 'blocks.list':
      return {
        type: 'list',
        ordered: Boolean(c.ordered),
        items: ((c.items ?? []) as { text?: string }[]).map((i) => String(i.text ?? '')).filter(Boolean),
      };
    case 'blocks.data-table':
      return {
        type: 'table',
        headers: (c.headers ?? []) as string[],
        rows: (c.rows ?? []) as string[][],
      };
    case 'blocks.faq':
      return {
        type: 'faq',
        items: ((c.items ?? []) as { question?: string; answer?: string }[])
          .map((i) => ({ question: String(i.question ?? ''), answer: String(i.answer ?? '') }))
          .filter((i) => i.question),
      };
    case 'blocks.cards':
      return {
        type: 'cards',
        items: ((c.items ?? []) as { title?: string; text?: string; href?: string }[])
          .map((i) => ({ title: String(i.title ?? ''), text: i.text ?? null, href: i.href ?? null }))
          .filter((i) => i.title),
      };
    case 'blocks.image': {
      // The uploaded file only. `legacySrc` is a fakhernco.com/wp-content URL,
      // dead once the domain serves this app, so a block without a file is
      // dropped rather than rendered broken. Every block in the CMS has its
      // file since Nov 2026 (fakhernco-cms scripts/attach-legacy-images.mjs).
      const file = c.file as { url?: string; alternativeText?: string } | null;
      const src = mediaUrl(file?.url);
      if (!src) return null;
      return {
        type: 'image',
        src,
        alt: altText(String(c.alt ?? file?.alternativeText ?? ''), String(c.legacySrc ?? src)),
      };
    }
    case 'blocks.gallery': {
      const items = ((c.items ?? []) as any[])
        .map((i) => {
          const file = i.file as { url?: string; alternativeText?: string } | null;
          const src = mediaUrl(file?.url);
          return src
            ? { src, alt: altText(String(i.alt ?? file?.alternativeText ?? ''), String(i.legacySrc ?? src)) }
            : null;
        })
        .filter(Boolean) as { src: string; alt: string }[];
      return items.length ? { type: 'gallery', items } : null;
    }
    case 'blocks.button':
      return { type: 'button', text: String(c.text ?? ''), href: String(c.href ?? '') };
    case 'blocks.quote':
      return { type: 'quote', html: String(c.html ?? ''), attribution: (c.attribution as string) ?? null };
    default:
      return null;
  }
}

const mapDoc = (raw: Record<string, any>, kind: Doc['kind']): Doc => ({
  id: raw.id,
  documentId: raw.documentId,
  title: raw.title ?? raw.name ?? '',
  slug: raw.slug,
  legacyUrl: raw.legacyUrl ?? null,
  excerpt: raw.excerpt ?? null,
  summary: raw.summary ?? null,
  publishedDate: raw.publishedDate ?? null,
  seo: raw.seo ?? null,
  kind,
  categories: (raw.categories ?? []).map((c: any) => ({ name: c.name, slug: c.slug })),
  practiceArea: raw.practiceArea ? { title: raw.practiceArea.title, slug: raw.practiceArea.slug } : null,
  image: mediaImage(raw.featuredImage, raw.title ?? ''),
  headerImage: mediaImage(kind === 'practice-area' ? raw.heroImage : raw.practiceArea?.heroImage),
  blocks: tidyBlocks(((raw.blocks ?? []) as StrapiComponent[]).map(toBlock).filter(Boolean) as Block[]),
});

/**
 * Dynamic-zone population, per component.
 *
 * `populate[blocks][populate]=*` only reaches one level, so a gallery's items
 * come back with `file: null` and every carousel image silently disappears.
 * The `on` syntax lets each component declare its own depth — but note it is
 * exhaustive: a component missing from this map is not populated at all, so
 * adding a block type means adding a line here too.
 */
const BLOCK_COMPONENTS = [
  'blocks.heading',
  'blocks.paragraph',
  'blocks.list',
  'blocks.data-table',
  'blocks.faq',
  'blocks.cards',
  'blocks.image',
  'blocks.button',
  'blocks.quote',
] as const;

const POPULATE: Record<string, string> = {
  'populate[seo]': 'true',
  // Two levels deep: gallery -> items -> file.
  'populate[blocks][on][blocks.gallery][populate][items][populate]': '*',
  ...Object.fromEntries(
    BLOCK_COMPONENTS.map((c) => [`populate[blocks][on][${c}][populate]`, '*']),
  ),
};

// ------------------------------------------------------------------ queries

async function findBySlug(
  collection: string,
  slug: string,
  extra: Record<string, string> = {},
  locale = 'en',
) {
  const res = await strapiFetch<{ data: Record<string, any>[] }>(collection, {
    'filters[slug][$eq]': slug,
    locale,
    ...POPULATE,
    ...extra,
  });
  return res.data?.[0] ?? null;
}

export async function getPage(slug: string, locale = 'en'): Promise<Doc | null> {
  const raw = await findBySlug('pages', slug, { 'populate[practiceArea][populate][heroImage]': 'true' }, locale);
  return raw ? mapDoc(raw, 'page') : null;
}

export async function getPost(slug: string, locale = 'en'): Promise<Doc | null> {
  const raw = await findBySlug(
    'posts',
    slug,
    { 'populate[categories]': 'true', 'populate[featuredImage]': 'true' },
    locale,
  );
  return raw ? mapDoc(raw, 'post') : null;
}

export async function getCaseStudy(slug: string, locale = 'en'): Promise<Doc | null> {
  const raw = await findBySlug('case-studies', slug, {}, locale);
  return raw ? mapDoc(raw, 'case-study') : null;
}

export async function getPracticeArea(slug: string, locale = 'en'): Promise<Doc | null> {
  const raw = await findBySlug('practice-areas', slug, { 'populate[heroImage]': 'true' }, locale);
  return raw ? mapDoc(raw, 'practice-area') : null;
}

/**
 * Anything reachable at a root-level slug.
 *
 * Ordered by how likely each collection is to hold the answer, not
 * alphabetically: posts are 146 of the 211 English documents, pages 58,
 * practice areas 5, case studies 2. Probing practice areas first — as this did
 * — spent two guaranteed-miss round trips before reaching the collection that
 * holds two thirds of the content, on every one of ~300 prerendered routes and
 * on every on-demand 404. Frequency order takes the average from ~3 round
 * trips to ~1.4.
 *
 * Still sequential rather than parallel, deliberately: the CMS is a 2GB shared
 * box, and firing four queries to answer one lookup would triple its load to
 * save latency it can spare.
 *
 * The order IS the precedence rule, so it only stays behaviour-neutral while
 * slugs are unique across collections. That was verified — 165 slugs, zero
 * collisions — but it is a property of the content, not of the code. If two
 * collections ever share a slug, the winner is now the earlier line here.
 */
const PROBES: Record<Locale, ((slug: string, locale: string) => Promise<Doc | null>)[]> = {
  // Frequency order: posts are 146 of the 211 English documents.
  en: [getPost, getPage, getPracticeArea, getCaseStudy],
  /*
    Arabic and German carry the scoped subset — pages and practice areas; posts
    and case studies are empty BY SCOPE. Probing posts first was a guaranteed
    miss on every one of the ~50 Arabic pages, per build and per on-demand 404.

    Reordered rather than removed, deliberately. Dropping the empty collections
    entirely would be faster for 404 probes, but it plants a trap: the [slug]
    routes' generateStaticParams still enumerates posts, so the day someone
    translates one, the build would create its route and getDocument would 404
    it — a page that exists and cannot render, with the cause two files away.
    Frequency order gets the real win (a hit on the first probe for ~92% of
    Arabic pages) without wiring the scope decision into a second place.
  */
  /*
    Arabic gained the articles in November 2026 (141 posts against ~50
    pages), so it now probes like English. German still carries pages only.
  */
  ar: [getPost, getPage, getPracticeArea, getCaseStudy],
  de: [getPage, getPracticeArea, getPost, getCaseStudy],
};

export async function getDocument(slug: string, locale: Locale = 'en'): Promise<Doc | null> {
  for (const probe of PROBES[locale] ?? PROBES.en) {
    const doc = await probe(slug, locale);
    if (doc) return doc;
  }
  return null;
}

export type Summary = {
  title: string;
  slug: string;
  excerpt?: string | null;
  date?: string | null;
  categories?: string[];
  image?: MediaImage | null;
};

const summarise = (raw: Record<string, any>): Summary => ({
  title: raw.title,
  slug: raw.slug,
  excerpt: raw.excerpt ?? raw.summary ?? raw.seo?.metaDescription ?? null,
  date: raw.publishedDate ?? null,
  categories: (raw.categories ?? []).map((c: any) => c.slug).filter(Boolean),
  image: mediaImage(raw.featuredImage, raw.title ?? ''),
});

const isListed = (p: Summary) => !(p.categories ?? []).some((c) => HIDDEN_FROM_INDEX.has(c));

/** Light query for listings — never pulls block payloads. */
const LIGHT = {
  'fields[0]': 'title',
  'fields[1]': 'slug',
  'fields[2]': 'excerpt',
  'fields[3]': 'publishedDate',
  'populate[seo][fields][0]': 'metaDescription',
  'populate[categories][fields][0]': 'slug',
  'populate[featuredImage][fields][0]': 'url',
  'populate[featuredImage][fields][1]': 'alternativeText',
  'populate[featuredImage][fields][2]': 'width',
  'populate[featuredImage][fields][3]': 'height',
} as const;

/**
 * Posts for listings, newest first.
 *
 * Leaves out HIDDEN_FROM_INDEX categories unless `all` is set — the sitemap,
 * RSS and route generation need every post; the listings do not.
 */
export async function getPosts(locale = 'en', { all = false }: { all?: boolean } = {}): Promise<Summary[]> {
  const rows = await strapiFetchAll<Record<string, any>>('posts', {
    ...LIGHT,
    locale,
    'sort[0]': 'publishedDate:desc',
  });
  const posts = rows.map(summarise);
  return all ? posts : posts.filter(isListed);
}

export async function getPracticeAreas(
  locale = 'en',
): Promise<(Summary & { children: Summary[] })[]> {
  const areas = await strapiFetchAll<Record<string, any>>('practice-areas', {
    locale,
    'fields[0]': 'title',
    'fields[1]': 'slug',
    'sort[0]': 'order:asc',
    'populate[pages][fields][0]': 'title',
    'populate[pages][fields][1]': 'slug',
    'populate[pages][fields][2]': 'menuOrder',
  });
  return areas.map((a) => ({
    ...summarise(a),
    children: [...(a.pages ?? [])].sort(byMenuOrder).map(summarise),
  }));
}

/**
 * The order of a group's services, decided here rather than by Strapi.
 *
 * Strapi returns `pages` in relation order, and that order does not survive
 * publishing: publish a group after some of its pages and those pages move to
 * the end of its list, in that language only. Two CMS edits that changed no
 * order on purpose reordered the Arabic Services menu that way (2026-12-12 and
 * 2026-12-13), while English and German stayed as they were.
 *
 * `menuOrder` comes first. It is one number shared by every language, so an
 * editor can still lift a service above its neighbours. Every page has 0
 * today, so the slug decides, which is the order English and German already
 * had. Slugs are compared by code unit, not localeCompare, because that is
 * the order those lists were in and a locale-aware compare may rank hyphens
 * differently.
 */
function byMenuOrder(a: Record<string, any>, b: Record<string, any>): number {
  const byNumber = (a.menuOrder ?? 0) - (b.menuOrder ?? 0);
  if (byNumber !== 0) return byNumber;
  if (a.slug === b.slug) return 0;
  return a.slug < b.slug ? -1 : 1;
}

export type Homepage = {
  heroEyebrow: string | null;
  heroTitle: string | null;
  heroText: string | null;
  heroImage: { src: string; alt: string; name?: string } | null;
  /** Two or more: the hero crossfades through them, in order. */
  heroSlides: { src: string; alt: string; name?: string }[];
  sectionImages: { src: string; alt: string; name?: string }[];
};

export type SiteSettings = {
  siteName: string;
  tagline: string | null;
  logo: { src: string; alt: string; width: number; height: number } | null;
  footerText: string | null;
  aboutLinks: { title: string; slug: string }[];
};

/**
 * A single type that has no localisation in `locale` yet.
 *
 * Strapi answers 404 for that, not an empty 200 — unlike collections, which
 * return an empty list. So the absence of a translation arrives as a thrown
 * StrapiError, and untreated it fails the whole build: adding the German route
 * group broke `next build` at /de before a single German word existed.
 *
 * "Not translated yet" is a normal state, so it becomes null and the caller
 * falls back. Any other status still throws — a 500 from the CMS is not the
 * same as a missing translation, and silently treating it as one is how a
 * whole locale renders empty and nobody notices.
 */
async function optionalSingleType<T>(
  path: string,
  params: Record<string, string | number>,
): Promise<T | null> {
  try {
    return await strapiFetch<T>(path, params);
  } catch (err) {
    if (err instanceof StrapiError && err.status === 404) return null;
    throw err;
  }
}

export async function getHomepage(locale = 'en'): Promise<Homepage | null> {
  const res = await optionalSingleType<{ data: Record<string, any> | null }>('homepage', {
    locale,
    'populate[heroImage]': 'true',
    'populate[heroSlides]': 'true',
    'populate[sectionImages]': 'true',
  });
  const d = res?.data;
  if (!d) return null;
  const src = mediaUrl(d.heroImage?.url);
  return {
    heroEyebrow: d.heroEyebrow ?? null,
    heroTitle: d.heroTitle ?? null,
    heroText: d.heroText ?? null,
    heroImage: src ? { src, alt: d.heroImage?.alternativeText ?? '', name: d.heroImage?.name } : null,
    heroSlides: ((d.heroSlides ?? []) as any[])
      .map((f) => {
        const url = mediaUrl(f?.url);
        return url ? { src: url, alt: f?.alternativeText ?? '', name: f?.name } : null;
      })
      .filter(Boolean) as { src: string; alt: string; name?: string }[],
    sectionImages: ((d.sectionImages ?? []) as any[])
      .map((f) => {
        const url = mediaUrl(f?.url);
        return url ? { src: url, alt: f?.alternativeText ?? '', name: f?.name } : null;
      })
      .filter(Boolean) as { src: string; alt: string; name?: string }[],
  };
}

export async function getSiteSettings(locale = 'en'): Promise<SiteSettings> {
  const res = await optionalSingleType<{ data: Record<string, any> | null }>('site-setting', {
    locale,
    'populate[logo]': 'true',
  });
  const d = res?.data ?? {};
  const src = mediaUrl(d.logo?.url);
  return {
    siteName: d.siteName ?? 'Fakher & Co',
    tagline: d.tagline ?? null,
    logo: src
      ? {
          /*
            Versioned by the file's update time. "Replace media" in the admin
            keeps the address (/uploads/fakher-co-logo.png) and Vercel caches
            an optimised image for 31 days by address (next.config.ts
            minimumCacheTTL), so a replaced logo would not show for a month.
            With ?v= it shows within the 5-minute page refresh. Found when the
            logo was trimmed on 2026-12-02.
          */
          src: d.logo?.updatedAt ? `${src}?v=${Date.parse(d.logo.updatedAt) || 0}` : src,
          // The file's alt is English; altIn gives the page's own language.
          alt: altIn({ alt: d.logo?.alternativeText ?? '', name: d.logo?.name }, locale as Locale) || d.siteName || 'Fakher & Co',
          width: d.logo?.width ?? 640,
          height: d.logo?.height ?? 171,
        }
      : null,
    footerText: d.footerText ?? null,
    aboutLinks: Array.isArray(d.aboutLinks) ? d.aboutLinks : [],
  };
}

export type CategorySummary = { name: string; slug: string; count: number };

export type TeamMember = {
  name: string;
  slug: string;
  role: string | null;
  photo: MediaImage | null;
  /** True when the member has a bio in this locale, and so a profile page. */
  hasProfile: boolean;
  /** When the CMS entry last changed. The sitemap's lastmod for the profile. */
  updatedAt?: string | null;
};

export type TeamProfile = TeamMember & {
  /** The bio as paragraphs: the CMS field separates them with a blank line. */
  bio: string[];
  languages: string | null;
};

/**
 * Profile pages live under the team page: /meet-your-advocates/<slug>.
 * Slugs are the same in every locale, like the rest of the site.
 */
export const teamProfilePath = (slug: string) => `/meet-your-advocates/${slug}`;

const bioParagraphs = (bio: unknown): string[] =>
  typeof bio === 'string'
    ? bio
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

/** The firm's consultants, for the team grid, in display order. */
export async function getTeamMembers(locale = 'en'): Promise<TeamMember[]> {
  const rows = await strapiFetchAll<Record<string, any>>('team-members', {
    locale,
    'fields[0]': 'name',
    'fields[1]': 'slug',
    'fields[2]': 'role',
    'fields[3]': 'bio',
    'fields[4]': 'updatedAt',
    'sort[0]': 'order:asc',
    'populate[photo]': 'true',
  });
  return rows.map((r) => ({
    name: r.name,
    slug: r.slug,
    role: r.role ?? null,
    photo: mediaImage(r.photo, r.name),
    hasProfile: bioParagraphs(r.bio).length > 0,
    updatedAt: r.updatedAt ?? null,
  }));
}

/**
 * One member's profile, or null if they have none in this locale.
 *
 * A member without a bio gets no page: a photo and a job title alone is a thin
 * page, and the grid already shows both.
 */
export async function getTeamProfile(slug: string, locale = 'en'): Promise<TeamProfile | null> {
  const res = await strapiFetch<{ data: Record<string, any>[] }>('team-members', {
    'filters[slug][$eq]': slug,
    'fields[0]': 'name',
    'fields[1]': 'slug',
    'fields[2]': 'role',
    'fields[3]': 'bio',
    'fields[4]': 'languages',
    'populate[photo]': 'true',
    locale,
  });
  const r = res.data?.[0];
  const bio = bioParagraphs(r?.bio);
  if (!r || !bio.length) return null;
  return {
    name: r.name,
    slug: r.slug,
    role: r.role ?? null,
    photo: mediaImage(r.photo, r.name),
    hasProfile: true,
    bio,
    languages: r.languages?.trim() || null,
  };
}

/** Slugs of the members who have a profile page in this locale. */
export async function getTeamProfileSlugs(locale = 'en'): Promise<string[]> {
  return (await getTeamMembers(locale)).filter((m) => m.hasProfile).map((m) => m.slug);
}

export async function getCaseStudies(locale = 'en'): Promise<Summary[]> {
  const rows = await strapiFetchAll<Record<string, any>>('case-studies', {
    locale,
    'fields[0]': 'title',
    'fields[1]': 'slug',
    'fields[2]': 'summary',
  });
  return rows.map((r) => ({ title: r.title, slug: r.slug, excerpt: r.summary ?? null, date: null }));
}

/**
 * Categories with at least one post in `locale`. Includes the hidden ones —
 * their archive pages must still build; the filter UI drops them itself.
 */
export async function getCategories(locale = 'en'): Promise<CategorySummary[]> {
  const rows = await strapiFetchAll<Record<string, any>>('categories', {
    locale,
    'fields[0]': 'name',
    'fields[1]': 'slug',
    'populate[posts][fields][0]': 'slug',
    'sort[0]': 'name:asc',
  });
  return rows
    .map((c) => ({ name: c.name, slug: c.slug, count: (c.posts ?? []).length }))
    .filter((c) => c.count > 0);
}

export async function getPostsByCategory(slug: string, locale = 'en'): Promise<Summary[]> {
  const rows = await strapiFetchAll<Record<string, any>>('posts', {
    ...LIGHT,
    locale,
    'filters[categories][slug][$eq]': slug,
    'sort[0]': 'publishedDate:desc',
  });
  return rows.map(summarise);
}

/**
 * Paths that genuinely exist in a given locale.
 *
 * Used to decide whether to offer the language switcher at all. Strapi's i18n
 * plugin returns only the requested locale, so an empty result here means that
 * locale's import has not run yet — and the switcher stays hidden rather than
 * linking into a 404.
 */
export const getTranslatedPaths = cache(async (locale: Locale): Promise<string[]> => {
  // The default locale is the baseline, not a translation of anything.
  if (locale === DEFAULT_LOCALE) return [];

  /*
    One retry, then give up loudly. See the failure note below for why giving up
    QUIETLY was the bug — the retry exists so that the loud version does not fire
    on every CMS hiccup, which on a 2GB box measured 29.7s on one endpoint.
  */
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 750));
    try {
      return await fetchTranslatedPaths(locale);
    } catch (err) {
      lastError = err;
    }
  }

  /*
    THROW, rather than returning [].

    Returning an empty list looked defensive and was the opposite. The switcher
    reads it as "no translation exists", renders nothing, and that page — with
    no route into the Arabic site — is what gets CACHED, at build time or at ISR
    regeneration. It then persists until something happens to rebuild it.

    It shipped twice. Both times the homepage, which makes sense: it is the most
    requested page, so it revalidates most often, so it has the most chances to
    lose. Every other page kept its switcher, so nothing looked wrong.

    Throwing is strictly better at both stages. At build time it fails visibly
    instead of shipping a degraded site. At runtime Next serves the last good
    version rather than replacing it with a worse one — which is exactly what
    stale-while-revalidate is for.

    And this catch cannot be hiding a missing locale, which is what the original
    comment worried about: Strapi answers an unknown locale with an empty 200,
    not an error. Verified — ?locale=zz returns the same empty list as ?locale=de.
    So the only thing reaching here is a genuine failure.
  */
  console.error(
    `[content] getTranslatedPaths(${locale}) failed twice — refusing to cache a ` +
      `page with no language switcher. Cause: ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`,
  );
  throw lastError;
});

async function fetchTranslatedPaths(locale: Locale): Promise<string[]> {
  /*
    Cached on a 30-minute window rather than the 300s the rest of the site
    uses. This answer is structural — which pages exist, in which language —
    and changes when something is published, not on a timer.

    The window is the mitigation, not a preference. Every regeneration is
    another chance for a CMS hiccup to yield a page with no language switcher,
    which then gets cached; that has happened repeatedly, always on the
    homepage, because it is requested most and so revalidates most.

    See STRUCTURE_REVALIDATE for what this trades away.
  */
  const opts = { revalidate: STRUCTURE_REVALIDATE };
  const [pages, posts, areas, caseStudies, landings, team] = await Promise.all([
    strapiFetchAll<{ slug: string }>('pages', { 'fields[0]': 'slug', locale }, 100, opts),
    strapiFetchAll<{ slug: string }>('posts', { 'fields[0]': 'slug', locale }, 100, opts),
    strapiFetchAll<{ slug: string }>('practice-areas', { 'fields[0]': 'slug', locale }, 100, opts),
    strapiFetchAll<{ slug: string }>('case-studies', { 'fields[0]': 'slug', locale }, 100, opts),
    strapiFetchAll<{ slug: string }>('landing-pages', { 'fields[0]': 'slug', locale }, 100, opts),
    strapiFetchAll<{ slug: string; bio?: string | null }>(
      'team-members',
      { 'fields[0]': 'slug', 'fields[1]': 'bio', locale },
      100,
      opts,
    ),
  ]);
  const slugs = [...pages, ...posts, ...areas, ...caseStudies]
    .map((r) => r.slug)
    .filter(Boolean);
  const paths = [...new Set(slugs)].map((s) =>
    s === 'home' ? pathIn('/', locale) : pathIn(`/${s}`, locale),
  );

  /*
    Landing pages sit under their own prefix, so they cannot go through the
    mapping above — /ar/contract-drafting is not a page, /ar/legal-services/
    contract-drafting is.

    Until this was added the switcher was hidden on every landing page: it
    only appears where it knows an Arabic version exists, and these were not
    in the list it checks. The Arabic pages existed and were reachable; no
    reader could find them.

    The index itself is listed only when at least one translated page exists
    behind it, which keeps the same promise the rest of this function makes —
    never offer a switch into an empty page.
  */
  /*
    The Legal Insights hub and its category archives are literal routes, not
    CMS entries, so they are added here — and only when the locale really
    has articles, so the switcher never offers an empty hub. Arabic gained
    its articles in November 2026; German has none (its /de/legal-insights is
    a CMS page and arrives through `pages` above).
  */
  if (posts.length) {
    const categories = await strapiFetchAll<{ slug: string; posts?: unknown[] }>(
      'categories',
      { 'fields[0]': 'slug', 'populate[posts][fields][0]': 'slug', locale },
      100,
      opts,
    );
    // The hub may already be listed, from a CMS page of the same slug. The
    // archives must be added either way — gating them on the hub's absence
    // dropped their hreflang whenever such a page existed.
    const hub = pathIn('/legal-insights', locale);
    if (!paths.includes(hub)) paths.push(hub);
    paths.push(
      ...categories
        .filter((c) => c.slug && (c.posts ?? []).length > 0)
        .map((c) => pathIn(`/legal-insights/${c.slug}`, locale)),
    );
  }

  const landingSlugs = [...new Set(landings.map((r) => r.slug).filter(Boolean))];
  if (landingSlugs.length) {
    paths.push(
      pathIn('/legal-services', locale),
      ...landingSlugs.map((s) => pathIn(`/legal-services/${s}`, locale)),
    );
  }

  // Team profiles, under the team page. Only members with a bio in this
  // locale have a page, so only they are offered to the switcher.
  paths.push(
    ...team
      .filter((m) => m.slug && bioParagraphs(m.bio).length > 0)
      .map((m) => pathIn(teamProfilePath(m.slug), locale)),
  );
  return assertHomepageTranslated(locale, paths);
}


/**
 * Every non-default locale's translated paths, in one object.
 *
 * Header and Footer both need this on every render, and both used to call the
 * Arabic version separately — cache() collapses that to one set of requests per
 * request, which matters because each call is five paginated Strapi queries
 * against a 2GB box.
 */
export const getAllTranslatedPaths = cache(
  async (): Promise<Partial<Record<Locale, string[]>>> => {
    const others = LOCALES.filter((l) => l !== DEFAULT_LOCALE);
    const rows = await Promise.all(
      others.map(async (l) => [l, await getTranslatedPaths(l)] as const),
    );
    return Object.fromEntries(rows);
  },
);

/**
 * Which locales a given unprefixed path genuinely exists in.
 *
 * Always includes the default locale — English is the baseline and every page
 * has one. Used to build hreflang clusters, which must never point at a 404.
 */
/**
 * Paths a reader can actually navigate to in `locale`: CMS content plus the
 * routes that exist as files.
 *
 * This is what href() should consult. localesFor() below deliberately does NOT
 * use it — see LOCALE_STATIC_ROUTES for why the two questions are separate.
 */
export async function getNavPaths(locale: Locale): Promise<Set<string>> {
  const fromCms = await getTranslatedPaths(locale);
  return new Set([
    ...fromCms,
    ...LOCALE_STATIC_ROUTES[locale].map((path) => pathIn(path, locale)),
  ]);
}

export async function localesFor(bare: string): Promise<Locale[]> {
  const all = await getAllTranslatedPaths();
  return [
    DEFAULT_LOCALE,
    ...LOCALES.filter(
      (l) => l !== DEFAULT_LOCALE && (all[l] ?? []).includes(pathIn(bare, l)),
    ),
  ];
}

export async function getAllSlugs(collection: string, locale = 'en'): Promise<string[]> {
  const rows = await strapiFetchAll<{ slug: string }>(collection, {
    'fields[0]': 'slug',
    locale,
  });
  return rows.map((r) => r.slug).filter(Boolean);
}

/** A slug with the time its CMS entry last changed. */
export type Dated = { slug: string; updatedAt: string | null };

/**
 * Every slug in a collection with its `updatedAt`, for the sitemap's lastmod.
 *
 * The sitemap used to stamp every URL with the time it was generated, so 561
 * of 563 entries carried the same second (SEO audit, 2026-12-12). Google only
 * trusts lastmod when it tracks real changes, and ignores it site-wide when it
 * does not.
 *
 * `updatedAt` is when the entry was last saved in this locale. Publishing one
 * locale also re-saves the fields the locales share, so it can move on a
 * sibling too. That is still a real write to the page, and far closer to the
 * truth than a build time.
 */
export async function getDatedSlugs(collection: string, locale = 'en'): Promise<Dated[]> {
  const rows = await strapiFetchAll<{ slug: string; updatedAt?: string | null }>(collection, {
    'fields[0]': 'slug',
    'fields[1]': 'updatedAt',
    locale,
  });
  return rows.filter((r) => r.slug).map((r) => ({ slug: r.slug, updatedAt: r.updatedAt ?? null }));
}

/** Posts with their category slugs too: an archive's lastmod is its newest post's. */
export async function getDatedPosts(locale = 'en'): Promise<(Dated & { categories: string[] })[]> {
  const rows = await strapiFetchAll<Record<string, any>>('posts', {
    'fields[0]': 'slug',
    'fields[1]': 'updatedAt',
    'populate[categories][fields][0]': 'slug',
    locale,
  });
  return rows
    .filter((r) => r.slug)
    .map((r) => ({
      slug: r.slug,
      updatedAt: r.updatedAt ?? null,
      categories: (r.categories ?? []).map((c: any) => c.slug).filter(Boolean),
    }));
}

/** Members who have a profile page in this locale, with their `updatedAt`. */
export async function getDatedTeamProfiles(locale = 'en'): Promise<Dated[]> {
  return (await getTeamMembers(locale))
    .filter((m) => m.hasProfile)
    .map((m) => ({ slug: m.slug, updatedAt: m.updatedAt ?? null }));
}

/** The lawyer an article names as its author. `path` is their profile page. */
export type ArticleAuthor = { name: string; path: string | null; jobTitle: string | null };

/** A link to a team profile, in any locale: /meet-your-advocates/<slug> or /ar/… */
const PROFILE_LINK =
  /<a\s[^>]*href="(?:https?:\/\/[^"/]+)?(?:\/[a-z]{2})?\/meet-your-advocates\/([a-z0-9-]+)\/?"[^>]*>(.*?)<\/a>/gi;

/**
 * The named author of an article, read from its byline.
 *
 * Posts have no author field in the CMS. An attributed article opens with a
 * byline paragraph instead: `<em>By <a href="/meet-your-advocates/<slug>">Name
 * </a>, Legal Associate</em>` ("بقلم …" in Arabic, linking /ar/…). The Article
 * markup named the consultancy as author on every article, which contradicted
 * that visible byline (SEO audit, 2026-12-12).
 *
 * Only the FIRST block counts, and only when it is short and holds exactly one
 * profile link. A paragraph further down that happens to mention a colleague
 * is not a byline.
 *
 * The name, role and page come from the team collection in this locale, so the
 * markup matches the profile it points at. If that lookup fails or the member
 * has no page here, the byline's own text is used and the article still names
 * its author. A CMS hiccup on a side query must not take an article down.
 */
export async function articleAuthor(doc: Doc, locale: Locale = DEFAULT_LOCALE): Promise<ArticleAuthor | null> {
  if (doc.kind !== 'post') return null;
  const first = doc.blocks[0];
  if (!first || first.type !== 'paragraph') return null;

  const text = first.html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const links = [...first.html.matchAll(PROFILE_LINK)];
  if (links.length !== 1 || text.length > 120) return null;

  const slug = links[0][1];
  const written = links[0][2].replace(/<[^>]+>/g, '').trim();
  if (!written) return null;

  try {
    const member = (await getTeamMembers(locale)).find((m) => m.slug === slug);
    if (member?.hasProfile) {
      return {
        name: member.name,
        path: pathIn(teamProfilePath(slug), locale),
        jobTitle: member.role,
      };
    }
  } catch {
    // Fall through to the byline's own text.
  }
  return { name: written, path: null, jobTitle: null };
}

/**
 * Each lawyer's articles, newest first, keyed by their team slug.
 *
 * A profile page listed nothing the lawyer had written, and an article's
 * byline was the only link between the two (link review, 2026-12-13). Posts
 * have no author field, so this reads the same byline articleAuthor() reads,
 * for every post at once: the first paragraph, short, with exactly one link to
 * a profile.
 *
 * "First paragraph" and not "first block", because the query asks for
 * paragraphs only. Strapi cannot filter on text inside the block zone (it
 * answers 400), and it cannot return just the first block, so every paragraph
 * of every post comes back: about 0.3 MB per 40 posts. That is why this is
 * kept for STRUCTURE_REVALIDATE (30 minutes) rather than the usual 300 s, and
 * why the pages are 40 and not 100: Next does not keep a response over 2 MB.
 * A new article therefore reaches its author's profile within half an hour.
 *
 * Replace this with a real `author` relation on posts when the CMS gets one.
 *
 * A failure returns no articles instead of throwing. The list is an extra on
 * the profile; it must not fail a build or take a profile page down.
 */
export const getArticlesByAuthor = cache(async (locale: Locale): Promise<Map<string, Summary[]>> => {
  const byAuthor = new Map<string, Summary[]>();
  let rows: Record<string, any>[];
  try {
    rows = await strapiFetchAll<Record<string, any>>(
      'posts',
      {
        locale,
        'fields[0]': 'title',
        'fields[1]': 'slug',
        'fields[2]': 'publishedDate',
        'populate[blocks][on][blocks.paragraph][fields][0]': 'html',
        'sort[0]': 'publishedDate:desc',
      },
      40,
      { revalidate: STRUCTURE_REVALIDATE },
    );
  } catch (err) {
    console.error(
      `[content] getArticlesByAuthor(${locale}) failed; profiles render without their article list. ` +
        `Cause: ${err instanceof Error ? err.message : String(err)}`,
    );
    return byAuthor;
  }

  for (const row of rows) {
    const first = String(row.blocks?.[0]?.html ?? '');
    const text = first.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const links = [...first.matchAll(PROFILE_LINK)];
    if (links.length !== 1 || text.length > 120 || !row.slug) continue;
    const slug = links[0][1];
    byAuthor.set(slug, [
      ...(byAuthor.get(slug) ?? []),
      { title: row.title, slug: row.slug, date: row.publishedDate ?? null },
    ]);
  }
  return byAuthor;
});

/** Clamp to roughly what Google renders, on a word boundary. */
export function clamp(text: string, max = 160): string {
  const flat = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, flat.lastIndexOf(' ', max))}…`;
}

/**
 * The section an article sits in, for its breadcrumb: Home / section / title.
 *
 * Articles keep their flat addresses (/<slug>, as on WordPress). On 2026-12-09
 * the firm asked for the section to show in the breadcrumb instead of moving
 * articles into a folder, which would have changed ~145 indexed addresses.
 * A case win points at its own archive (Achievements, a HIDDEN_FROM_INDEX
 * category). Every other article, and every case study, points at the Legal
 * Insights hub, where both are listed. Pages and services get no section.
 *
 * Pass getNavPaths(locale) as `available`, as the header does. Then a locale
 * whose hub doesn't exist links the English one rather than a 404.
 */
export function sectionCrumb(
  doc: Doc,
  locale: Locale,
  available?: Set<string>,
): { name: string; path: string } | null {
  if (doc.kind !== 'post' && doc.kind !== 'case-study') return null;
  const archive = (doc.categories ?? []).find((c) => HIDDEN_FROM_INDEX.has(c.slug));
  if (archive) {
    return { name: archive.name, path: href(locale, `/legal-insights/${archive.slug}`, available) };
  }
  return { name: t(locale).insights, path: href(locale, '/legal-insights', available) };
}

/** Meta description: the CMS value, else the first real prose on the page. */
export function describe(doc: Doc): string {
  if (doc.seo?.metaDescription) return doc.seo.metaDescription;
  if (doc.excerpt) return clamp(doc.excerpt);
  const para = doc.blocks.find((b) => b.type === 'paragraph');
  return para ? clamp(para.html) : '';
}

// --------------------------------------------------------------- landing pages

/**
 * Campaign landing pages, for paid search.
 *
 * Their own collection rather than `pages`, deliberately: everything that
 * enumerates pages — the sitemap, the orphan gate, the nav — would otherwise
 * pick these up, and they are meant to be invisible to all three. They are
 * served noindex because each one duplicates a service page that already
 * ranks organically.
 *
 * The copy is seeded from markdown in content/landing (npm run wp:landing in
 * the CMS repo) and edited in the admin panel from then on.
 */
export type Landing = {
  slug: string;
  title: string;
  h1: string;
  subhead: string;
  description: string;
  heroImage: { src: string; alt: string; name?: string } | null;
  blocks: Block[];
};

const LANDING_QUERY = {
  'sort[0]': 'order:asc',
  'populate[heroImage]': 'true',
  'populate[seo]': 'true',
  ...Object.fromEntries(
    ['blocks.heading', 'blocks.paragraph', 'blocks.list', 'blocks.faq', 'blocks.image', 'blocks.quote']
      .map((c) => [`populate[blocks][on][${c}][populate]`, '*']),
  ),
} as const;

function toLanding(raw: Record<string, any>): Landing {
  const src = mediaUrl(raw.heroImage?.url);
  return {
    slug: String(raw.slug),
    title: String(raw.title ?? raw.slug),
    h1: String(raw.h1 ?? raw.title ?? raw.slug),
    subhead: String(raw.subhead ?? ''),
    description: String(raw.seo?.metaDescription ?? ''),
    heroImage: src ? { src, alt: raw.heroImage?.alternativeText ?? '', name: raw.heroImage?.name } : null,
    blocks: tidyBlocks(((raw.blocks ?? []) as StrapiComponent[]).map(toBlock).filter(Boolean) as Block[]),
  };
}

export async function getAllLandings(locale = 'en'): Promise<Landing[]> {
  const rows = await strapiFetchAll<Record<string, any>>('landing-pages', {
    ...LANDING_QUERY,
    locale,
  });
  return rows.map(toLanding);
}

export async function getLandingSlugs(locale = 'en'): Promise<string[]> {
  const rows = await strapiFetchAll<{ slug: string }>('landing-pages', {
    'fields[0]': 'slug',
    'sort[0]': 'order:asc',
    locale,
  });
  return rows.map((r) => r.slug).filter(Boolean);
}

export async function getLanding(slug: string, locale = 'en'): Promise<Landing | null> {
  const res = await strapiFetch<{ data: Record<string, any>[] }>('landing-pages', {
    'filters[slug][$eq]': slug,
    ...LANDING_QUERY,
    locale,
  });
  const row = res.data?.[0];
  return row ? toLanding(row) : null;
}
