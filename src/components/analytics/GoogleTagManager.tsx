import Script from 'next/script';

/**
 * Google Tag Manager — container GTM-TM4BTKX6.
 *
 * WHY THIS EXISTS ALONGSIDE <GoogleTag />
 * The WordPress site runs two things: the GT- tag (via Site Kit), which
 * <GoogleTag /> already covers, and this container (via the GTM4WP plugin).
 * The container is where the second Google Ads account, AW-18393555949, and
 * its three conversions live. As read from the published container (v3,
 * 2026-11-28):
 *
 *   phone call  — a click on any link whose URL contains "tel:"
 *   WhatsApp    — a click on any link whose URL contains "send"
 *   enquiry     — a dataLayer event named "contact"
 *
 * The site has to meet those triggers, not the other way round, so nobody has
 * to edit the container for the move: WHATSAPP_URL in src/lib/contact.ts uses
 * api.whatsapp.com/send, and ContactForm pushes `contact` after a stored
 * enquiry. If the container's triggers ever change, these must follow.
 *
 * AW-18393555949 is deliberately NOT configured through gtag as well. The
 * container loads it itself; configuring it twice double-counts page views
 * into that account.
 *
 * Same production-only guard as <GoogleTag />: local clicks and preview
 * traffic must not reach the firm's Ads accounts.
 */
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

function enabled() {
  if (!GTM_ID) return false;
  if (
    process.env.NEXT_PUBLIC_VERCEL_ENV &&
    process.env.NEXT_PUBLIC_VERCEL_ENV !== 'production'
  ) {
    return false;
  }
  return true;
}

export function GoogleTagManager() {
  if (!enabled()) return null;

  return (
    <Script id="google-tag-manager" strategy="afterInteractive">
      {`
        (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
        new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
        j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
        'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
        })(window,document,'script','dataLayer','${GTM_ID}');
      `}
    </Script>
  );
}

/** The no-JavaScript fallback. Belongs immediately inside <body>. */
export function GoogleTagManagerNoScript() {
  if (!enabled()) return null;

  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: 'none', visibility: 'hidden' }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
