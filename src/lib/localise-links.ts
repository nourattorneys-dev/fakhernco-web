import type { Block } from './content';
import { DEFAULT_LOCALE, localeOf, pathIn, type Locale } from './locale';

/**
 * Links written inside page text, moved into the page's own language.
 *
 * The header, footer and breadcrumb already go through href(), so they stay in
 * the reader's language. Text that editors and translators write in the CMS
 * did not: a link typed as `/debt-recovery` stayed `/debt-recovery` on the
 * German page. Counted on 2026-12-13, German page text held 165 links to
 * English pages, and 146 of those pages exist in German; on
 * /de/litigation-dispute-resolution 19 of the 23 links in the text left the
 * German site. Arabic held two.
 *
 * A link is moved only when that exact page exists in the locale, which is the
 * same rule href() follows, so a page that was never translated keeps its
 * English link instead of gaining a 404. A link that already names a language
 * (`/ar/…` on a German page) is left alone: someone chose it.
 *
 * `available` is getNavPaths(locale), the set the header uses.
 */

/** This site written out in full: https://fakhernco.com/… or www. */
const OWN_ORIGIN = /^https?:\/\/(?:www\.)?fakhernco\.com(?=[/?#]|$)/i;

/** One link target. Returns `url` untouched unless it moves. */
export function localiseHref(url: string, locale: Locale, available: Set<string>): string {
  if (locale === DEFAULT_LOCALE) return url;

  const trimmed = url.trim();
  const own = OWN_ORIGIN.test(trimmed);
  const local = own ? trimmed.replace(OWN_ORIGIN, '') || '/' : trimmed;
  // Another site, mailto:, tel:, a bare #anchor, or a protocol-relative URL.
  if (!local.startsWith('/') || local.startsWith('//')) return url;

  const cut = local.search(/[?#]/);
  const path = (cut === -1 ? local : local.slice(0, cut)).replace(/\/+$/, '') || '/';
  const rest = cut === -1 ? '' : local.slice(cut);

  if (localeOf(path) !== DEFAULT_LOCALE) return url;
  const target = pathIn(path, locale);
  return available.has(target) ? `${target}${rest}` : url;
}

/** The href of every <a> in a piece of CMS HTML. Double or single quotes. */
const ANCHOR_HREF = /(<a\b[^>]*?\shref=)(["'])(.*?)\2/gi;

export function localiseHtml(html: string, locale: Locale, available: Set<string>): string {
  if (locale === DEFAULT_LOCALE || !html.includes('href')) return html;
  return html.replace(
    ANCHOR_HREF,
    (_match, before: string, quote: string, url: string) =>
      `${before}${quote}${localiseHref(url, locale, available)}${quote}`,
  );
}

/**
 * Every block that can carry a link. FAQ answers, headings and table headers
 * are rendered as plain text, so they hold none.
 */
export function localiseBlocks(blocks: Block[], locale: Locale, available: Set<string>): Block[] {
  if (locale === DEFAULT_LOCALE) return blocks;
  const html = (s: string) => localiseHtml(s, locale, available);
  const url = (s: string) => localiseHref(s, locale, available);

  return blocks.map((block): Block => {
    switch (block.type) {
      case 'paragraph':
      case 'quote':
        return { ...block, html: html(block.html) };
      case 'list':
        return { ...block, items: block.items.map(html) };
      case 'table':
        return {
          ...block,
          rows: block.rows.map((row) =>
            Array.isArray(row) ? row.map((cell) => (typeof cell === 'string' ? html(cell) : cell)) : row,
          ),
        };
      case 'cards':
        return {
          ...block,
          items: block.items.map((card) => (card.href ? { ...card, href: url(card.href) } : card)),
        };
      case 'button':
        return { ...block, href: url(block.href) };
      default:
        return block;
    }
  });
}
