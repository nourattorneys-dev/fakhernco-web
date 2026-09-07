/**
 * Regression tests for the language switcher's availability rule.
 *
 * This decision has been wrong in production three times: twice as a homepage
 * that silently lost its switcher after one bad CMS response, once as a whole
 * language (German) that was reachable by URL and by nothing clickable. All
 * three were pure data questions, so they are tested here rather than through
 * a browser.
 *
 *   node scripts/verify-switcher.mjs --suite switcher
 *   node scripts/verify-switcher.mjs --suite guard
 *   node scripts/verify-switcher.mjs --suite live
 */
import { switcherTargets, assertHomepageTranslated, SWITCHER_LOCALES } from '../src/lib/locale.ts';

const suite = process.argv[process.argv.indexOf('--suite') + 1];
let failed = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`  ok   ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL ${name}\n       ${err.message}`);
  }
}
const eq = (a, b, m) => {
  const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
  if (x !== y) throw new Error(`${m}\n       expected ${y}\n       actual   ${x}`);
};
const throws = (fn, m) => {
  try { fn(); } catch { return; }
  throw new Error(`${m} — expected a throw, got a value back`);
};

const locales = (pathname, translated) =>
  switcherTargets(pathname, translated).map((t) => t.locale);

if (suite === 'switcher') {
  const full = { ar: ['/ar', '/ar/debt-recovery'], de: ['/de', '/de/debt-recovery'] };

  check('German is offered on the English homepage', () =>
    eq(locales('/', full), ['ar', 'de'], 'homepage should offer both translations'));

  check('German is offered on a translated English page', () =>
    eq(locales('/debt-recovery', full), ['ar', 'de'], 'translated page should offer both'));

  // Positive control: the filter must still be able to say no, or the gate
  // above would pass for a switcher that blindly lists every locale.
  check('an untranslated locale is still withheld', () =>
    eq(locales('/debt-recovery', { ar: ['/ar/debt-recovery'], de: ['/de'] }), ['ar'],
      'German has no /de/debt-recovery, so it must not be offered'));

  check('a page translated nowhere offers nothing', () =>
    eq(locales('/about-us', full), [], 'no translation means no switcher'));

  check('English is offered unconditionally from German', () =>
    eq(locales('/de', {}), ['en'], 'the default locale is the baseline and always exists'));

  check('the current locale is never offered to itself', () =>
    eq(locales('/ar', full).includes('ar'), false, 'ar must not link to ar'));

  check('German is actually in the advertised set', () =>
    eq([...SWITCHER_LOCALES].includes('de'), true, 'SWITCHER_LOCALES must carry de'));

  if (!failed) console.log('SWITCHER_SUITE_OK');
} else if (suite === 'guard') {
  check('a response missing the homepage throws', () =>
    throws(() => assertHomepageTranslated('ar', ['/ar/debt-recovery']),
      'ar without /ar is the exact bug that shipped'));

  check('a wholly empty response throws', () =>
    throws(() => assertHomepageTranslated('de', []),
      'an empty 200 from Strapi must not pass as "no content"'));

  // Healthy control: the guard must let a good response through untouched, or
  // it would fail the build on every deploy rather than only on a bad answer.
  check('a healthy response passes through unchanged', () =>
    eq(assertHomepageTranslated('ar', ['/ar', '/ar/debt-recovery']),
      ['/ar', '/ar/debt-recovery'], 'a good list must survive the guard'));

  check('the default locale is not asserted', () =>
    eq(assertHomepageTranslated('en', []), [],
      'English has no static route list and is the baseline, not a translation'));

  if (!failed) console.log('GUARD_SUITE_OK');
} else if (suite === 'live') {
  const html = await (await fetch('https://fakhernco.com/')).text();
  check('the live homepage renders a language switcher', () =>
    eq(/aria-label="Language"/.test(html), true, 'no switcher on the live homepage'));
  check('the live homepage links to German', () =>
    eq(/href="\/de"/.test(html), true, 'no /de link on the live homepage'));
  check('the live homepage links to Arabic', () =>
    eq(/href="\/ar"/.test(html), true, 'no /ar link on the live homepage'));
  if (!failed) console.log('LIVE_SWITCHER_OK');
} else {
  console.error('usage: verify-switcher.mjs --suite <switcher|guard|live>');
  process.exit(2);
}

process.exit(failed ? 1 : 0);
