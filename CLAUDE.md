# fakhernco-web

Next.js 16 front end for fakhernco.com, a UAE legal consultancy. Reads from a
Strapi 5 CMS at `cms.fakhernco.com` (separate repo: `../fakhernco-cms`).

## Deploying

Push to `main`. Vercel (team **Nour Attorneys**, project `fakhernco-web`)
builds and ships in ~30–60s. Nothing manual.

```bash
curl -s https://fakhernco.com/api/version   # commit must match your HEAD
```

## Building locally

```bash
STRAPI_URL=https://cms.fakhernco.com SITE_URL=https://fakhernco.com \
BUILD_CPUS=2 BUILD_PAGE_CONCURRENCY=2 npm run build:fresh
```

**The build is CMS-bound, not CPU-bound.** The CMS is a 2 GB shared box.
Uncapped, nine workers open ~72 concurrent connections and the build dies with
ETIMEDOUT. `BUILD_PAGE_CONCURRENCY` is the knob that bounds connections — lower
it, never raise it, if the CMS 5xxs mid-build. Do not "optimise" the caps away.

**Both caps are 2, not 4, and that is load-bearing.** At 4 the build 508s.
The failure does not look like a capacity problem, which is what makes it
expensive to diagnose: it dies about three seconds into static generation on
an arbitrary page, and that page serves in ~0.5s if you curl it yourself
straight afterwards. The cause is the ACCOUNT, not the request — CloudLinux
answers 508 for CPU as readily as for memory, so once a build pushes the
account past its allowance every request 508s at once, dozens of unrelated
endpoints in the same second. Retrying through it does not help and mildly
hurts, since the retries are more load on a throttled account.

At 2 the build walks 381 pages in 50s at a steady ~95 pages per 11s with
literally zero 508s. Treat a build that dies seconds in on a random page as
this, not as a problem with that page. Note also that a build at 4 sometimes
PASSES — it passed three minutes before an identical one failed — so a single
green build is not evidence the caps can be raised.

`STRAPI_URL` is required at build time (next.config.ts throws without it) AND
at runtime (missing turns every 404 into a 500).

## Locales

English at the root, Arabic `/ar`, German `/de`. **Slugs identical across
locales** — `pathIn()` is a pure prefix swap and hreflang/sitemap/switcher all
depend on that. Route groups `(en)` `(ar)` `(de)`, each with its own root
layout (only a root layout can set `<html lang dir>`).

Everything locale-shaped is a `Record<Locale, …>` table in `src/lib/locale.ts`.
Adding a locale = widen `LOCALES`, fix the compile errors it names. Never write
`locale === 'ar' ? … : …` — that pattern shipped four separate bugs.

Links typed into CMS text are moved into the page's language at render time
(`localiseBlocks()` in `src/lib/localise-links.ts`, called by
`DocumentArticle`), but only when that exact page exists in the locale, the
same rule `href()` follows. German page text held 165 links to English pages
before this (Dec 2026). English pages are never rewritten.

Two different availability sets, deliberately:

- `getNavPaths(locale)` — CMS content **plus** literal routes. What `href()`
  consults. (An empty CMS list once made every German link resolve to English.)
- `getTranslatedPaths(locale)` — CMS only. What the language switcher and
  `localesFor()`/hreflang consult, so an empty shell is never advertised.

**German is live and indexed.** `/de/*` serves real translated content and is
advertised in hreflang. It used to be a noindex shell held back by
`ALLOW_EMPTY_DE=1`; that variable is gone from the Vercel project and the
assertion in `(de)/de/[slug]` is load-bearing again — if a German page ever
comes back empty, the build is supposed to fail rather than ship it. German UI
strings (`src/lib/ui.ts`) and the CMS auto-reply are reviewed; keep any edit to
them to the same standard.

## Brand assets

`public/logo.png` is the square mark in the JSON-LD `logo`/`image` on the
organisation node, so it must stay at that exact crawlable URL — Google
re-fetches it long after the page that referenced it was rendered.

**The favicons are a deliberate stopgap.** `src/app/{favicon.ico,icon.png,
apple-icon.png}` are generated from that same wordmark by
`node scripts/make-icons.mjs` — run it after replacing the logo and commit the
results; they are build inputs, not build output.

`icon.png` and `favicon.ico` are masked to a circle, transparent corners.
`apple-icon.png` is square and full-bleed **on purpose**: iOS applies its own
squircle mask to the touch icon, and transparent corners under it render black.

A wordmark does not survive being a favicon at any shape. The ink is a 1579×424
strip, 3.7:1, so in a square box it can never be more than 27% taller than it
already is, and a circle does not help — the chord at that height is 96% of the
diameter, so masking trims the corners and not the mark. At 32px it is
unreadable and at 16px it is a grey smear. **Replace all three with a monogram
when one exists** — neither this repo nor the CMS has a square mark today, only
the bilingual wordmark.

**Image blocks render their uploaded `file` only.** `legacySrc` (a dead
fakhernco.com/wp-content URL) is ignored, and a block without a file is dropped
rather than shown broken. The `LEGACY_IMAGES` stand-in table is gone: in Nov
2026 every image block in the CMS got its real file attached by
`fakhernco-cms/scripts/attach-legacy-images.mjs`, matched by filename.
`scripts/relink-legacy-images.mjs` is superseded for that database.

**Alt text for shared photos is per locale.** Strapi's media library has one
English `alternativeText` per file. Image blocks carry their own per-locale
`alt`. Photos attached directly to the homepage, landing pages or the logo
get Arabic and German from `src/lib/media-alt.ts`, keyed by file name; a file
missing there renders `alt=""` on ar/de, never English. Team photos use the
member's own localised name and role.

**`tidyBlocks()` in `src/lib/content.ts` is a content shim.** The
/about-us timeline stores each year as its own bare paragraph before the
section heading — "2008", then "The Foundation of Expertise" — which reads as
a stray number. It merges them, structurally, so it holds in every locale.
It also drops orphaned control labels: paragraphs that are nothing but the
caption of a button whose link did not survive the import ("Expand",
"Mehr anzeigen"). Matched by exact text, never by index, which differs per
locale. **"Why Choose Fakher & Co" and "Meet Your Advocates" are deliberately
NOT dropped** — same kind of orphan, but they name real pages, so the fix is
to restore the link, which is a content decision.

## Missing Arabic pages

`/ar/about-us` and `/ar/legal-consultations` are 404s. 49 slugs have an Arabic
localisation; those two never got one.

Nothing is broken-linked by this — `getNavPaths` builds from CMS content, so
the Arabic header simply omits them (verified: 47 `/ar/*` links, neither of
those among them), and `getTranslatedPaths` keeps the language switcher from
offering a locale that does not exist. Both availability sets behave exactly
as designed. The cost is narrower and quieter: an Arabic reader on the English
/about-us is offered no Arabic at all, and the two URLs 404 if reached
directly.

`content/translations/ar/*.json` holds the copy, keyed by block index; the
structure is cloned live from the English entry at run time, so images and
block order cannot drift. Apply with:

```bash
STRAPI_URL=https://cms.fakhernco.com npm run import:translation -- --apply --token=…
```

The Arabic in `content/translations/` is reviewed. **Note the script
publishes** — a `PUT` without an explicit `status` writes the published
version, so the URL is live as soon as it succeeds. Add `status=draft` to the
query if you want a review step instead.

## Release gates

```bash
STRAPI_URL=https://cms.fakhernco.com npm run check:cms
STRAPI_URL=https://cms.fakhernco.com SITE=https://fakhernco.com npm run verify:seo
```

The `STRAPI_URL=` prefix on `verify:seo` is mandatory — without it the script
compares production against your local sqlite CMS and false-passes.

## Traps that already bit someone

- `title: undefined` in generateMetadata **suppresses** the layout default; it
  does not inherit. Omit the key instead.
- Page-level `openGraph` **replaces** the layout's — restate `type`,
  `siteName`, `locale` (from `LOCALE_OG`, not the hreflang table).
- The contact form's consent checkbox arrives as the *string* `"true"`; it is
  converted to a boolean before sending. Don't undo that.
- `REVALIDATE_SECRET` lives in the Strapi **webhook row** (Settings →
  Webhooks → Headers), not in any `.env`.
- A trailing space/slash in `STRAPI_URL` breaks every image, not the API.
- The sitemap's route is `src/app/sitemap-data.xml/route.ts`, and
  `/sitemap.xml` is a rewrite to it in `next.config.ts`. Vercel's builder
  deploys any route whose path ends in `/sitemap.xml` as a fixed file from the
  build (it does the same for `/robots.txt`), so `revalidate` and the publish
  webhook never refreshed it: the 12 Dec 2026 build's copy was still live two
  days later. Neither `app/sitemap.ts` nor `app/sitemap.xml/route.ts` works.
  Check with `vercel api /v1/deployments/<id>/builds`: the route must appear
  as a function with a prerender, as `rss.xml` does.

Full history and the DNS/cutover runbook: `DEPLOYMENT.md`.

## Back from WordPress (Nov 2026)

The site ran on WordPress again from mid-September to late November 2026.
Branch `wp-parity` brings this app level with what WordPress gained meanwhile.
Content comes in through `fakhernco-cms/migration/scripts/sync-from-wp.mjs`.

- **Arabic articles:**
  - `/ar/legal-insights`, its numbered pages and category archives exist.
  - One implementation lives in `src/components/insights/InsightsViews.tsx`.
  - Title cards are English text, so they show on English listings and
    English og:image only.
- **Achievements:** `HIDDEN_FROM_INDEX` in `content.ts` keeps the category out of
  listings. It has its own archive, linked from the Legal Insights menu.
- **Team grid:** `TeamSection` renders the CMS team-member collection on
  `/meet-your-advocates`, in rows of 3, 2, 3, 2 on desktop. Photos must be
  900×1031, because the grid shows them at their natural size.
- **Team profiles:** a member with a `bio` in a locale gets a page at
  `/meet-your-advocates/<slug>` in that locale.
  - Rendered by `components/team/TeamProfile.tsx`, shared by all three route
    groups.
  - In the bio field, paragraphs are separated by a blank line.
  - The grid links only members who have a page, and the switcher, hreflang
    and sitemap list only those pages.
  - Content edits need no deploy.
- **Google tags:**
  - `GT-NN6G692R` (`NEXT_PUBLIC_GOOGLE_TAG_ID`) plus Tag Manager `GTM-TM4BTKX6`
    (`NEXT_PUBLIC_GTM_ID`), both production only.
  - The container's Ads conversions fire on `tel:` links, links containing
    "send", and the dataLayer event `contact`. Keep `WHATSAPP_URL` on
    api.whatsapp.com/send and the `contact` push in ContactForm.
- **Release gate:** `SITE=… node scripts/verify-wp-parity.mjs` checks every URL
  in WordPress's sitemaps (cached in `scripts/.wp-sitemap-urls.json`; 482 URLs).
  Each one must end on a 200, in one hop. Trailing slashes are stripped in
  `src/proxy.ts` (`skipTrailingSlashRedirect`), in the same hop as legacy rules.
