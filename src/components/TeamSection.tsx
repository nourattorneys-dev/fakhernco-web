import Image from 'next/image';
import { getTeamMembers } from '@/lib/content';
import type { Locale } from '@/lib/locale';
import { t } from '@/lib/ui';

/** Name, role — with the comma of the page's own script. */
const LIST_SEP: Record<Locale, string> = { en: ', ', ar: '، ', de: ', ' };

/** The page that carries the team grid. */
export const TEAM_PAGE_SLUG = 'meet-your-advocates';

/**
 * "Our Team / Meet the Team" — the grid of the firm's legal consultants, as
 * on the WordPress team page since November 2026 (five people: three, then
 * two centred beneath).
 *
 * Read from the CMS team-member collection, sorted by `order`. The founder
 * is NOT in it: he is the page's own leadership section, which is CMS page
 * content above this grid.
 *
 * Renders nothing when the locale has no team members, so a page in a
 * language the team has not been entered in simply has no grid.
 */
export async function TeamSection({ locale }: { locale: Locale }) {
  const members = await getTeamMembers(locale);
  if (!members.length) return null;
  const s = t(locale).team;

  return (
    <section aria-labelledby="team-heading" className="border-t border-line">
      <div className="site-container section">
        <p className="eyebrow text-center text-ink">{s.eyebrow}</p>
        <h2 id="team-heading" className="mt-4 text-center text-display">
          {s.heading}
        </h2>
        {/* Flex-wrap, centred: a short last row sits in the middle, as on WordPress. */}
        <ul className="section-body flex flex-wrap justify-center gap-10">
          {members.map((m) => (
            <li key={m.slug} className="w-full max-w-[20rem] text-center sm:w-[calc(50%-1.25rem)] lg:w-[calc(33.333%-1.75rem)]">
              {m.photo && (
                <Image
                  src={m.photo.src}
                  alt={m.role ? `${m.name}${LIST_SEP[locale]}${m.role}` : m.name}
                  width={m.photo.width}
                  height={m.photo.height}
                  sizes="(max-width: 640px) 100vw, 320px"
                  className="mx-auto h-auto w-full bg-surface-alt"
                />
              )}
              <h3 className="mt-5 text-card">{m.name}</h3>
              {m.role && <p className="mt-1 text-sm text-muted">{m.role}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
