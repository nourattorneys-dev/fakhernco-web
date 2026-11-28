import { NextResponse, type NextRequest } from 'next/server';
import rules from '@/lib/redirects.json';

/**
 * Legacy WordPress URL handling.
 *
 * Middleware rather than next.config redirects, for two reasons: it fires at
 * the routing layer before any page cache, and adding a rule does not require
 * a full rebuild the way build-time redirects do.
 *
 * The map is generated from the consolidation table by
 * fakhernco-cms/migration/scripts/build-redirects.mjs, which refuses to emit
 * chains. Do not hand-edit this JSON — regenerate it.
 *
 * Nothing here redirects to the homepage. Google treats mass redirects of
 * dead URLs to `/` as soft 404s, which wastes crawl budget; genuinely removed
 * pages return 410 instead.
 */

type Rule = { source: string; destination: string | null; status: number; reason: string };

const MAP = new Map<string, Rule>((rules as Rule[]).map((r) => [r.source, r]));

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Normalise the trailing slash so /litigation/ and /litigation both match.
  const key = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  const rule = MAP.get(key);
  if (!rule) {
    /*
      The trailing-slash redirect lives here, not in Next's router
      (skipTrailingSlashRedirect in next.config.ts), so a legacy URL takes ONE
      hop. Every WordPress URL ends in a slash: with the router doing it,
      /litigation/ went 308 → /litigation → 301 → /litigation-dispute-
      resolution, a chain on every old link, bookmark and ad.
    */
    if (key !== pathname) {
      // A plain URL, not nextUrl.clone(): NextURL keeps the original trailing
      // slash when the router's own redirect is skipped, which made this an
      // infinite /about-us/ → /about-us/ loop.
      return NextResponse.redirect(new URL(`${key}${request.nextUrl.search}`, request.url), 308);
    }
    return NextResponse.next();
  }

  if (rule.status === 410 || !rule.destination) {
    return new NextResponse(null, { status: 410, statusText: 'Gone' });
  }

  return NextResponse.redirect(new URL(`${rule.destination}${request.nextUrl.search}`, request.url), 301);
}

export const config = {
  /**
   * Match everything except Next internals and static assets.
   *
   * The matcher must be wide: legacy paths are scattered across the root
   * namespace plus /category/, /author/ and the Yoast sitemap files, and a
   * narrow prefix list would silently miss them.
   */
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|txt)$).*)'],
};
