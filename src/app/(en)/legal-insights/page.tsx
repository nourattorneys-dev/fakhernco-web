import { InsightsIndex, insightsIndexMetadata } from '@/components/insights/InsightsViews';

export const revalidate = 300;

/*
  generateMetadata rather than a static object, because the hreflang cluster is
  data-dependent: localesFor() answers from the CMS, so the cluster includes
  /ar/legal-insights (Arabic articles, since November 2026) and the German
  legal-insights page exactly while they exist.
*/
export const generateMetadata = () => insightsIndexMetadata('en');

export default function InsightsPage() {
  return <InsightsIndex locale="en" />;
}
