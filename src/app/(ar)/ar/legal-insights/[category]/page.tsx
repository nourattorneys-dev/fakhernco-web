import {
  InsightsCategory,
  insightsCategoryMetadata,
  insightsCategoryParams,
} from '@/components/insights/InsightsViews';

export const revalidate = 300;

export const generateStaticParams = () => insightsCategoryParams('ar');

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }) {
  return insightsCategoryMetadata('ar', (await params).category);
}

export default async function ArabicCategoryPage({ params }: { params: Promise<{ category: string }> }) {
  return <InsightsCategory locale="ar" category={(await params).category} />;
}
