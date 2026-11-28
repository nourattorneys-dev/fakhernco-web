import {
  InsightsCategory,
  insightsCategoryMetadata,
  insightsCategoryParams,
} from '@/components/insights/InsightsViews';

export const revalidate = 300;

/**
 * Category archives, replacing WordPress's /category/<slug>/ archives (which
 * 301 here — see src/lib/redirects.json). Includes Achievements, which is
 * kept out of the hub and the filter but linked from the header.
 */
export const generateStaticParams = () => insightsCategoryParams('en');

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }) {
  return insightsCategoryMetadata('en', (await params).category);
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  return <InsightsCategory locale="en" category={(await params).category} />;
}
