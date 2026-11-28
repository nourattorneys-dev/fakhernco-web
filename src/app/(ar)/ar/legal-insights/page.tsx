import { InsightsIndex, insightsIndexMetadata } from '@/components/insights/InsightsViews';

export const revalidate = 300;

/**
 * The Arabic Legal Insights hub. It exists because the articles were
 * translated on WordPress (TranslatePress) in November 2026 and synced into
 * the CMS; with no Arabic posts it 404s rather than render an empty list.
 */
export const generateMetadata = () => insightsIndexMetadata('ar');

export default function ArabicInsightsPage() {
  return <InsightsIndex locale="ar" />;
}
