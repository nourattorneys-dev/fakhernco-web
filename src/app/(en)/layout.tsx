import type { Metadata } from 'next';
import { Sarabun, Roboto_Condensed } from 'next/font/google';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { WhatsAppButton } from '@/components/layout/WhatsAppButton';
import { AskQuestion } from '@/components/layout/AskQuestion';
import { GoogleTag } from '@/components/analytics/GoogleTag';
import { GoogleTagManager, GoogleTagManagerNoScript } from '@/components/analytics/GoogleTagManager';
import { JsonLd } from '@/components/JsonLd';
import { UtilityBar } from '@/components/layout/UtilityBar';
import { graph, organizationSchema, websiteSchema } from '@/lib/schema';
import '../globals.css';
import { DEFAULT_OG_IMAGE, SITE } from '@/lib/site';
import { TITLE_SUFFIX } from '@/lib/locale';

/**
 * The brand faces, self-hosted.
 *
 * The WordPress site pulls these from fonts.googleapis.com with every weight
 * from 100-900 plus italics, for four families — a render-blocking request for
 * far more than it uses. next/font self-hosts, subsets, and inlines @font-face
 * with size-adjust metrics so there is no layout shift.
 */
const sarabun = Sarabun({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sarabun',
  display: 'swap',
});

const robotoCondensed = Roboto_Condensed({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-roboto-condensed',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    // Imported metaTitles already had "- Fakher & Co" stripped, so the
    // template appends the brand exactly once.
    // Only the homepage uses the default. It names what the business is and
    // where: a legal consultancy (never "law firm") with its UAE office in
    // Abu Dhabi (keyword-map review, 2026-12-13).
    default: 'Fakher & Co — Legal Consultants in Abu Dhabi, UAE',
    template: `%s${TITLE_SUFFIX.en}`,
  },
  description:
    'Trusted litigation specialists in the UAE since 2011. Dispute resolution, contract drafting, company formation and private notary services. Offices in Abu Dhabi, Egypt and India.',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Fakher & Co',
    images: [DEFAULT_OG_IMAGE],
  },
};

/**
 * English root layout.
 *
 * There are TWO root layouts — this and (ar) — because <html lang> and
 * <html dir> can only be set in a root layout, and a layout cannot see the
 * pathname. Reading the locale from a header via headers() does work, but it
 * opts the entire route tree into dynamic rendering: every page went from
 * static to server-rendered on demand, which is the whole performance win
 * this migration exists for. Route groups keep both locales fully static.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${sarabun.variable} ${robotoCondensed.variable}`}>
      <body>
        <GoogleTagManagerNoScript />
        <JsonLd data={graph(organizationSchema(), websiteSchema())} />
        <UtilityBar locale="en" />
        <Header />
        <main>{children}</main>
        <Footer />
        {/* Last in the DOM: it is supplementary, so it should not sit between
            the main content and the footer for a screen-reader user. */}
        <WhatsAppButton />
        <AskQuestion />
        <GoogleTag />
        <GoogleTagManager />
      </body>
    </html>
  );
}
