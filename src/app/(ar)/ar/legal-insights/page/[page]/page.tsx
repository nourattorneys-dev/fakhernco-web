import {
  InsightsPaged,
  insightsPagedMetadata,
  insightsPagedParams,
} from '@/components/insights/InsightsViews';

export const revalidate = 300;

export const generateStaticParams = () => insightsPagedParams('ar');

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }) {
  return insightsPagedMetadata('ar', (await params).page);
}

export default async function ArabicInsightsPagedPage({ params }: { params: Promise<{ page: string }> }) {
  return <InsightsPaged locale="ar" page={(await params).page} />;
}
