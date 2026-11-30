import type { Metadata } from 'next';
import { Sarabun, Roboto_Condensed, IBM_Plex_Sans_Arabic } from 'next/font/google';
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

/**
 * The Arabic face.
 *
 * Sarabun and Roboto Condensed carry no Arabic glyphs — with only the `latin`
 * subset loaded, every Arabic character was falling back to whatever the
 * system happened to provide, which is inconsistent across platforms and
 * usually badly matched to the Latin type.
 *
 * IBM Plex Sans Arabic is the closest counterpart to the brand's humanist
 * sans: same generation, similar proportions, and a weight range that covers
 * the display sizes.
 */
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: 'فاخر ومشاركوه — خدمات قانونية في الإمارات',
    template: `%s${TITLE_SUFFIX.ar}`,
  },
  description:
    'متخصصون في التقاضي في دولة الإمارات منذ 2011. تسوية النزاعات، صياغة العقود، تأسيس الشركات وخدمات كاتب العدل الخاص.',
  openGraph: {
    type: 'website',
    locale: 'ar_AE',
    siteName: 'Fakher & Co',
    images: [DEFAULT_OG_IMAGE],
  },
};

/**
 * Arabic root layout — right-to-left.
 *
 * There are TWO root layouts — this and (ar) — because <html lang> and
 * <html dir> can only be set in a root layout, and a layout cannot see the
 * pathname. Reading the locale from a header via headers() does work, but it
 * opts the entire route tree into dynamic rendering: every page went from
 * static to server-rendered on demand, which is the whole performance win
 * this migration exists for. Route groups keep both locales fully static.
 */
export default function ArabicRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${sarabun.variable} ${robotoCondensed.variable} ${plexArabic.variable}`}>
      <body>
        <GoogleTagManagerNoScript />
        <JsonLd data={graph(organizationSchema(), websiteSchema('ar'))} />
        <UtilityBar locale="ar" />
        <Header locale="ar" />
        <main>{children}</main>
        <Footer locale="ar" />
        {/* Last in the DOM: it is supplementary, so it should not sit between
            the main content and the footer for a screen-reader user. */}
        <WhatsAppButton locale="ar" />
        <AskQuestion locale="ar" />
        <GoogleTag />
        <GoogleTagManager />
      </body>
    </html>
  );
}
