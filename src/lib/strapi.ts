/**
 * Thin server-side Strapi REST client.
 *
 * The only module that knows the CMS origin. Every fetch carries an explicit
 * revalidate window so pages are statically generated and refreshed on a
 * timer rather than re-fetched per request.
 */

/*
  Trimmed and de-slashed, because both failures are invisible.

  A trailing SPACE does not break the API calls — `new URL('/api/...', BASE)`
  tolerates it — it breaks every IMAGE, because mediaUrl() below concatenates
  rather than parses. The symptom is a site whose text is perfect and whose
  every photograph is missing, and the cause is one character in an env var.
  A trailing SLASH is the same story via `${BASE}/uploads/...`.
*/
const BASE = (process.env.STRAPI_URL ?? 'http://localhost:1337').trim().replace(/\/$/, '');
const TOKEN = process.env.STRAPI_API_TOKEN;

/*
  Integer seconds only.

  `300s`, `5m` or `5 minutes` make Number() NaN, which Next's fetch validator
  rejects — and it throws naming the ROUTE that was rendering, not this
  variable, so the trail leads nowhere near the cause. An empty string coerces
  to 0, which is worse than wrong: it silently disables ISR and turns every
  build into a full uncached crawl of a 2GB CMS.
*/
const parsedRevalidate = Number(process.env.STRAPI_REVALIDATE);
export const REVALIDATE =
  process.env.STRAPI_REVALIDATE?.trim() &&
  Number.isFinite(parsedRevalidate) &&
  parsedRevalidate > 0
    ? parsedRevalidate
    : 300;

export class StrapiError extends Error {
  constructor(readonly status: number, path: string) {
    super(`Strapi ${status} for ${path}`);
    this.name = 'StrapiError';
  }
}

/**
 * Absolute URL for a media file.
 *
 * Strapi returns origin-relative `/uploads/...` paths. If PUBLIC_URL is unset
 * on the CMS it emits `localhost:1337` instead, which is why images 404 in
 * production — the cause is a CMS env var, not this function.
 */
export function mediaUrl(url?: string | null): string | null {
  if (!url) return null;
  return /^https?:\/\//.test(url) ? url : `${BASE}${url}`;
}

/**
 * How long "which pages exist, in which locale" stays fresh: 30 minutes,
 * against 300s for page content.
 *
 * The language switcher is built from this, and every revalidation is another
 * chance for a CMS hiccup to produce a page with no switcher on it — which is
 * then cached until something regenerates it. That has happened repeatedly, and
 * always on the homepage, because it is requested most and so revalidates most.
 * Six times fewer regenerations is six times less exposure.
 *
 * The cost is bounded and small: a newly translated page can take up to half an
 * hour to start being OFFERED by the switcher. The page itself is reachable
 * immediately, and its content still follows the 300s window — only the "does a
 * translation exist" answer lags.
 *
 * Tagging these queries and purging on publish would remove even that lag.
 * Next 16's revalidateTag now requires a cache-life profile, which ties it to
 * the `use cache` model this app does not use, and it was not worth shipping a
 * cache-invalidation path that could not be verified from outside. Revisit if
 * the lag ever actually bites.
 */
export const STRUCTURE_REVALIDATE = Number(process.env.STRAPI_STRUCTURE_REVALIDATE ?? 1800);

type FetchOpts = { revalidate?: number; tags?: string[] };

/*
  Statuses worth trying again, and the waits between tries.

  The CMS is a 2GB CloudLinux account, and CloudLinux answers 508 "Resource
  Limit Is Reached" for CPU, memory, I/O **or entry processes** — the last of
  which counts concurrent requests, so a burst trips it even when the box is
  nowhere near out of memory. Measured behaviour: it serves in ~0.45s, then
  stalls hard for tens of seconds, then recovers on its own. One sample in a
  two-minute probe timed out at 25s with the ones either side under half a
  second.

  Untreated, that arithmetic is brutal. A build renders 381 pages over a
  minute or more, so crossing at least one stall is close to certain, and a
  single throw aborts the whole export — which is exactly how three
  consecutive production deploys died, each on a different arbitrary page
  (/mediation-uae, /skp-business-federation), three seconds into generation.
  It is not a page problem: every one of those URLs returns 200 in ~0.5s when
  asked on its own.

  So the waits are sized to OUTLAST a stall rather than to be polite: ~53s of
  patience in total, where the old 750ms retry in getTranslatedPaths was short
  enough that both of its attempts landed inside the same stall.

  It was ~21s and that was not enough. A build at concurrency 2 reached 285 of
  381 pages and then lost exactly THREE requests out of roughly eight hundred —
  the retries absorbed every other stall, and those three each burned all four
  attempts and gave up. One lost request fails the whole export, so the last
  wait is the one that matters: it has to be longer than the worst stall, not
  the typical one. 30s covers the 25s timeout actually observed while probing.

  4xx is deliberately absent. 404 is load-bearing — it is how an untranslated
  page is detected — and retrying it would turn every such lookup into a 21s
  pause.
*/
const RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504, 508]);
const RETRY_WAITS_MS = [1_500, 5_000, 15_000, 30_000];

export async function strapiFetch<T>(
  path: string,
  params: Record<string, string | number> = {},
  opts: FetchOpts = {},
): Promise<T> {
  const url = new URL(`/api/${path}`, BASE);
  // Strapi's bracket syntax is passed through verbatim — no qs dependency.
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  const where = url.pathname + url.search;
  let last: unknown;

  for (let attempt = 0; attempt <= RETRY_WAITS_MS.length; attempt += 1) {
    if (attempt > 0) {
      /*
        Jittered, because the build runs four workers against one box. Without
        it a stall synchronises them: all four fail together, all four sleep
        the same 1.5s, and all four retry in the same instant — recreating the
        burst that caused the 508 and turning a recoverable stall into a
        thundering herd.
      */
      const base = RETRY_WAITS_MS[attempt - 1];
      await new Promise((r) => setTimeout(r, base + Math.random() * base * 0.5));
    }

    let res: Response;
    try {
      res = await fetch(url, {
        headers: TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {},
        next: {
          revalidate: opts.revalidate ?? REVALIDATE,
          ...(opts.tags ? { tags: opts.tags } : {}),
        },
      });
    } catch (err) {
      // A stall long enough to abort the connection surfaces here rather than
      // as a status, and it means the same thing. Same treatment.
      last = err;
      continue;
    }

    if (res.ok) return res.json() as Promise<T>;
    if (!RETRY_STATUS.has(res.status)) throw new StrapiError(res.status, where);
    last = new StrapiError(res.status, where);
  }

  /*
    Out of patience. Report how hard we tried, because the bare "Strapi 508"
    this used to throw reads as "the CMS is down" when it is very often "the
    CMS was busy for twenty seconds" — and those two want completely
    different responses from whoever is reading the build log.
  */
  const tries = RETRY_WAITS_MS.length + 1;
  console.error(
    `[strapi] ${where} failed ${tries}x over ~${Math.round(
      RETRY_WAITS_MS.reduce((a, b) => a + b, 0) / 1000,
    )}s — giving up. Last: ${last instanceof Error ? last.message : String(last)}`,
  );
  throw last instanceof Error ? last : new StrapiError(0, where);
}

/** Walk every page of a collection. Strapi caps page size, so this matters. */
export async function strapiFetchAll<T>(
  path: string,
  params: Record<string, string | number> = {},
  pageSize = 100,
  opts: FetchOpts = {},
): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; ; page += 1) {
    const res = await strapiFetch<{
      data: T[];
      meta?: { pagination?: { pageCount?: number } };
    }>(
      path,
      { ...params, 'pagination[page]': page, 'pagination[pageSize]': pageSize },
      opts,
    );

    out.push(...(res.data ?? []));
    const pageCount = res.meta?.pagination?.pageCount ?? 1;
    if (page >= pageCount) break;
  }
  return out;
}
