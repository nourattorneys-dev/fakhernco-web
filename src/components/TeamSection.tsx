import Image from 'next/image';
import Link from 'next/link';
import { getTeamMembers, teamProfilePath, type TeamMember } from '@/lib/content';
import { pathIn, type Locale } from '@/lib/locale';
import { t } from '@/lib/ui';

/** Name, role — with the comma of the page's own script. */
export const LIST_SEP: Record<Locale, string> = { en: ', ', ar: '، ', de: ', ' };

/** The page that carries the team grid. */
export const TEAM_PAGE_SLUG = 'meet-your-advocates';

/**
 * The founder's team-member entry. He has a profile page like everyone else
 * (/meet-your-advocates/ahmed-fakher, since 2026-12-15) but is not a card in
 * the grid: the team page presents him in its own leadership section above it,
 * and an eleventh card would also break the 3-2-3-2 rows.
 */
export const FOUNDER_SLUG = 'ahmed-fakher';

/**
 * Wide screens: rows of three, then two, repeating (3-2-3-2), the firm's
 * choice on 2026-12-07, when the team grew to ten.
 *
 * The grid has six columns and every card spans two, so a row of `k` cards
 * is centred by starting it at column 4 - k: a row of three at 1, a row of
 * two at 2, a lone card at 3. Only each row's first card is placed; the rest
 * follow on automatically. A short last row is centred the same way.
 *
 * The class names are written out in full because Tailwind only generates
 * classes it can find in the source.
 */
const LG_ROW_SIZES = [3, 2];
const LG_ROW_START: Record<number, string> = {
  3: 'lg:col-start-1',
  2: 'lg:col-start-2',
  1: 'lg:col-start-3',
};

/** For each card, the class that places it on wide screens. */
function lgPlacement(count: number): string[] {
  const classes = Array<string>(count).fill('lg:col-start-auto');
  for (let i = 0, row = 0; i < count; row++) {
    const size = Math.min(LG_ROW_SIZES[row % LG_ROW_SIZES.length], count - i);
    classes[i] = LG_ROW_START[size];
    i += size;
  }
  return classes;
}

/**
 * "Our Team / Meet the Team" — the grid of the firm's legal consultants.
 * Rows of 3, 2, 3, 2 on desktop, two per row on tablets, one on phones.
 *
 * Read from the CMS team-member collection, sorted by `order`. The founder
 * is in the collection (for his profile page) but left out here: he is the
 * page's own leadership section, which is CMS page content above this grid.
 *
 * Renders nothing when the locale has no team members, so a page in a
 * language the team has not been entered in simply has no grid.
 */
export async function TeamSection({ locale }: { locale: Locale }) {
  const members = (await getTeamMembers(locale)).filter((m) => m.slug !== FOUNDER_SLUG);
  if (!members.length) return null;
  const s = t(locale).team;
  const lg = lgPlacement(members.length);
  // Two per row on tablets (four columns, cards span two): an odd last
  // card starts at column 2, which centres it.
  const smOddLast = members.length % 2 === 1 ? members.length - 1 : -1;

  return (
    <section aria-labelledby="team-heading" className="border-t border-line">
      <div className="site-container section">
        <p className="eyebrow text-center text-ink">{s.eyebrow}</p>
        <h2 id="team-heading" className="mt-4 text-center text-display">
          {s.heading}
        </h2>
        {/*
          The max widths keep cards at 20rem with a 2.5rem gap: two cards
          plus one gap on tablets (42.5rem), three plus two on desktop
          (65rem). A grid in an RTL page runs right to left, so the
          placement mirrors on the Arabic site without extra rules.
        */}
        <ul className="section-body mx-auto grid grid-cols-1 gap-10 sm:max-w-[42.5rem] sm:grid-cols-4 lg:max-w-[65rem] lg:grid-cols-6">
          {members.map((m, i) => (
            <li
              key={m.slug}
              className={`w-full max-w-[20rem] justify-self-center text-center sm:col-span-2 ${
                i === smOddLast ? 'sm:col-start-2' : ''
              } ${lg[i]}`}
            >
              {m.photo && <MemberPhoto member={m} locale={locale} />}
              <h3 className="mt-5 text-card">
                {m.hasProfile ? (
                  <Link
                    href={pathIn(teamProfilePath(m.slug), locale)}
                    className="underline decoration-transparent underline-offset-4 transition-colors hover:decoration-ink"
                  >
                    {m.name}
                  </Link>
                ) : (
                  m.name
                )}
              </h3>
              {m.role && <p className="mt-1 text-sm text-muted">{m.role}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * The card's photo, linked to the profile when there is one.
 *
 * The name below is the link a screen reader or keyboard uses; this one is a
 * larger target for the pointer only, so it is out of the tab order and hidden
 * from assistive technology rather than announced twice.
 */
function MemberPhoto({
  member: m,
  locale,
}: {
  member: TeamMember;
  locale: Locale;
}) {
  if (!m.photo) return null;
  const image = (
    <Image
      src={m.photo.src}
      alt={m.role ? `${m.name}${LIST_SEP[locale]}${m.role}` : m.name}
      width={m.photo.width}
      height={m.photo.height}
      sizes="(max-width: 640px) 100vw, 320px"
      className="mx-auto h-auto w-full bg-surface-alt transition-opacity hover:opacity-90"
    />
  );
  return m.hasProfile ? (
    <Link href={pathIn(teamProfilePath(m.slug), locale)} tabIndex={-1} aria-hidden className="block">
      {image}
    </Link>
  ) : (
    image
  );
}
