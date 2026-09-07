/**
 * The homepage hero eyebrow, checked where a reader would see it.
 *
 * The string lives in Strapi (homepage.heroEyebrow), not in this repository, so
 * a grep over the source can never answer whether the site says it. Both modes
 * read the published article over the public API — no token, because anything
 * a token can see is not what the public gets.
 *
 *   node scripts/verify-hero-copy.mjs --cms    what the CMS publishes
 *   node scripts/verify-hero-copy.mjs --live   what fakhernco.com serves
 */
const WANT = /legal consultanc/i;
const BANNED = /law\s+firm/i;

let failed = 0;
const check = (name, ok, detail) => {
  if (ok) return console.log(`  ok   ${name}`);
  failed += 1;
  console.error(`  FAIL ${name}\n       ${detail}`);
};

if (process.argv.includes('--cms')) {
  const r = await fetch('https://cms.fakhernco.com/api/homepage?locale=en');
  const v = (await r.json())?.data?.heroEyebrow ?? '';
  console.log(`  heroEyebrow = ${JSON.stringify(v)}`);
  check('published hero says "legal consultancy"', WANT.test(v), `got ${JSON.stringify(v)}`);
  check('published hero no longer says "law firm"', !BANNED.test(v), `still ${JSON.stringify(v)}`);
  if (!failed) console.log('HERO_COPY_OK');
} else if (process.argv.includes('--live')) {
  const html = await (await fetch('https://fakhernco.com/')).text();
  // Scoped to the hero eyebrow element. A bare page-wide search would pass on
  // any other paragraph that happens to carry the phrase.
  const m = html.match(/class="eyebrow[^"]*"[^>]*>([^<]{0,120})</);
  const v = m ? m[1] : '(no eyebrow found)';
  console.log(`  live eyebrow = ${JSON.stringify(v)}`);
  check('live hero says "legal consultancy"', WANT.test(v), `got ${JSON.stringify(v)}`);
  check('live hero no longer says "law firm"', !BANNED.test(v), `still ${JSON.stringify(v)}`);
  if (!failed) console.log('LIVE_HERO_OK');
} else {
  console.error('usage: verify-hero-copy.mjs --cms | --live');
  process.exit(2);
}
process.exit(failed ? 1 : 0);
