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
      The category name alone, with no "— Legal Insights" section label.

      The layout template already appends "— Fakher & Co", so a second suffix
      cost 31 characters before the name itself was counted, and five of the
      seven categories then ran past the ~60 Google renders — the longest at 75.
      What gets cut is the tail, so the firm's own name was the part going
      missing. The section context is not lost: it is in the description below,
      the breadcrumb, and the URL.
    */
    title: found.name,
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
