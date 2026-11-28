import {
  InsightsPaged,
  insightsPagedMetadata,
  insightsPagedParams,
} from '@/components/insights/InsightsViews';

export const revalidate = 300;

/**
 * `page` is a literal segment, so it wins over the sibling [category] route.
 * That is intentional — it means /legal-insights/page/2 can never be mistaken
 * for a category called "page".
 */
export const generateStaticParams = () => insightsPagedParams('en');

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }) {
  return insightsPagedMetadata('en', (await params).page);
}

export default async function InsightsPagedPage({ params }: { params: Promise<{ page: string }> }) {
  return <InsightsPaged locale="en" page={(await params).page} />;
}
