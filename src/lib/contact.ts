/**
 * The firm's primary contact number, in one place.
 *
 * It was written out in five: the header's WhatsApp button, two `tel:` links,
 * the organisation schema, and now the floating button. Five copies of a phone
 * number is five chances for four of them to be right.
 *
 * `E164` is what wa.me and `tel:` want — digits only, no punctuation. `DISPLAY`
 * is what a person reads. Keep them in step.
 */
export const PHONE = {
  E164: '971502057209',
  DISPLAY: '+971 50 205 7209',
  /** Compact form, for buttons where the spaces would wrap awkwardly. */
  COMPACT: '+971502057209',
} as const;

/**
 * api.whatsapp.com/send, not wa.me — and that is load-bearing.
 *
 * The Google Ads WhatsApp conversion in Tag Manager (GTM-TM4BTKX6) fires on a
 * click on a link whose URL contains "send". A wa.me link opens the same chat
 * but never counts. See src/components/analytics/GoogleTagManager.tsx.
 */
export const WHATSAPP_URL = (prefill?: string) =>
  `https://api.whatsapp.com/send?phone=${PHONE.E164}${prefill ? `&text=${encodeURIComponent(prefill)}` : ''}`;

export const TEL_HREF = `tel:+${PHONE.E164}`;

/**
 * `rel` for every outbound WhatsApp link, of which there are seven.
 *
 * Centralised for the same reason the number above is: seven inline copies of
 * a string that must stay in step is six chances to update the wrong ones.
 *
 * `nofollow` because this is a utility link repeated on EVERY page — 359 of
 * them — and site-wide outbound repetition is what nofollow is for; there is
 * no reason to hand wa.me link equity from the whole site. It also tends to
 * quiet link-audit tools, which crawl this one URL once per page, get
 * rate-limited by WhatsApp, and report the resulting 429 as hundreds of broken
 * links. That is a false positive — the link returns 200 — and the real cure
 * is excluding wa.me in the audit tool, not here. Treat any quieting as a
 * side effect, not the purpose.
 *
 * `noopener noreferrer` stays: these open in a new tab.
 */
export const WHATSAPP_REL = 'nofollow noopener noreferrer';
