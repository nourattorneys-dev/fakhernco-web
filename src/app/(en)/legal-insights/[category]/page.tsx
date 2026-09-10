import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategories, getPostsByCategory } from '@/lib/content';
import { CategoryFilter, InsightGrid } from '@/components/InsightGrid';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbSchema, graph } from '@/lib/schema';

export const revalidate = 300;

/**
 * Category archives.
 *
 * These exist because the WordPress site has seven /category/<slug>/ archives
 * that are live, indexed, and in the sitemap. They are namespaced under
 * /legal-insights/ rather than the root: three category slugs collide with
 * practice-area slugs, so a flat /<slug> archive would fight the service page
 * for the same URL.
 */
export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const found = (await getCategories()).find((c) => c.slug === category);
  if (!found) return {};
  return {
    /*
      "Articles" is NOT decoration — it is what keeps this title unique.

      Two category slugs collide with practice-area slugs of the SAME NAME
      (company-formation-corporate-services, litigation-dispute-resolution),
      per the note above about why these archives are namespaced. So the bare
      category name gives /legal-insights/litigation-dispute-resolution and
      /litigation-dispute-resolution byte-identical titles, and search engines
      are left guessing which to rank. That is a real error; length is only a
      display warning. Do not shorten this to `found.name`.

      It used to read "— Legal Insights", which was unique but spent 17
      characters on top of the template's "— Fakher & Co": five of the seven
      titles then ran past the ~60 Google renders, the longest at 75, and what
      truncation cuts is the tail — the firm's own name. " Articles" costs 9
      instead, so only the two longest overrun, and only slightly. The word
      also matches the description below, which already counts articles.
    */
    title: `${found.name} Articles`,
    description: `${found.count} articles on ${found.name.toLowerCase()} from Fakher & Co, UAE.`,
    alternates: { canonical: `/legal-insights/${category}` },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const categories = await getCategories();
  const found = categories.find((c) => c.slug === category);
  if (!found) notFound();

  const posts = await getPostsByCategory(category);

  return (
    <>
      <JsonLd
        data={graph(
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Legal Insights', path: '/legal-insights' },
            { name: found.name, path: `/legal-insights/${category}` },
          ]),
        )}
      />

      <header className="border-b border-line">
        <div className="site-container section">
          <p className="eyebrow text-ink">Legal Insights</p>
          <h1 className="mt-4 max-w-[24ch] text-display">{found.name}</h1>
          <p className="mt-5 text-lg text-body">
            {found.count} article{found.count === 1 ? '' : 's'} in this area.
          </p>
          <CategoryFilter categories={categories} active={category} />
        </div>
      </header>

      <div className="site-container section-tight">
        <InsightGrid posts={posts} />
      </div>
    </>
  );
}
