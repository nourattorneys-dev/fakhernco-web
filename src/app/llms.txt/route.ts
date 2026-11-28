import { getCategories, getPosts, getPostsByCategory, getPracticeAreas, getSiteSettings } from '@/lib/content';
import { SITE } from '@/lib/site';

export const revalidate = 86400;

/**
 * /llms.txt — a plain-text map of the site for AI assistants and crawlers
 * (llmstxt.org). The WordPress site served one from the LLMs.txt plugin, set
 * to update daily; this keeps the URL alive and builds the same shape from
 * the CMS: about pages, services by practice area, articles by category,
 * contact.
 *
 * Generated, never hand-written, so it cannot list a page that no longer
 * exists. Daily revalidation matches the plugin's schedule.
 */
export async function GET() {
  const [site, areas, categories, posts] = await Promise.all([
    getSiteSettings('en'),
    getPracticeAreas('en'),
    getCategories('en'),
    getPosts('en', { all: true }),
  ]);
  const byCategory = await Promise.all(
    categories.map(async (c) => ({ ...c, posts: await getPostsByCategory(c.slug, 'en') })),
  );

  const link = (title: string, path: string) => `- [${title}](${SITE}${path})`;
  const lines: string[] = [
    '# Fakher & Co — فاخر ومشاركوه',
    '',
    '> UAE legal consultancy for litigation, corporate and commercial law, contracts, dispute resolution and private notary services. Offices in Abu Dhabi and Dubai; advice in Arabic and English.',
    '',
    '## About',
    link('Home', '/'),
    link('About Us', '/about-us'),
    ...site.aboutLinks.map((a) => link(a.title, `/${a.slug}`)),
    '',
    '## Services',
    link('All Services', '/services'),
    link('Legal Services', '/legal-services'),
  ];

  for (const area of areas) {
    lines.push('', `### ${area.title}`, link(area.title, `/${area.slug}`));
    for (const child of area.children) lines.push(link(child.title, `/${child.slug}`));
  }

  lines.push('', '## Legal Insights', link('All articles', '/legal-insights'));
  for (const c of byCategory) {
    if (!c.posts.length) continue;
    lines.push('', `### ${c.name}`);
    for (const p of c.posts) lines.push(link(p.title, `/${p.slug}`));
  }
  // Anything not filed under a category (the guides converted from pages).
  const filed = new Set(byCategory.flatMap((c) => c.posts.map((p) => p.slug)));
  const unfiled = posts.filter((p) => !filed.has(p.slug));
  if (unfiled.length) {
    lines.push('', '### Guides');
    for (const p of unfiled) lines.push(link(p.title, `/${p.slug}`));
  }

  lines.push(
    '',
    '## Arabic',
    link('الصفحة الرئيسية', '/ar'),
    link('رؤى قانونية', '/ar/legal-insights'),
    '',
    '## Contact',
    link('Contact Us', '/contact-us'),
    '',
  );

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
