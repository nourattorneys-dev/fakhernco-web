import type { Locale } from './locale';

/**
 * Arabic and German alt text for the shared photos: the homepage hero slides
 * and section images, the practice area header photos, the ad landing page heroes, and the logo.
 *
 * Strapi's media library is not localised, so a file has one alternativeText
 * and it is English. Image BLOCKS inside pages carry their own per-locale alt,
 * so they don't need this; only images attached directly to a homepage or a
 * landing page do. Keyed by the file's name, which
 * fakhernco-cms/scripts/site-images.json sets (and which an editor sees in the
 * media library).
 *
 * A file missing here gets alt="" on Arabic and German pages, which marks it
 * decorative. English alt text on an Arabic page would be worse.
 */
const ALT: Record<string, Record<Exclude<Locale, 'en'>, string>> = {
  'business-team-dubai-skyline.jpg': {
    ar: "فريق أعمال يصافح عميلاً أمام أفق دبي",
    de: "Geschäftsteam begrüßt einen Mandanten vor der Skyline von Dubai",
  },
  'lawyers-reviewing-contract.jpg': {
    ar: "محامون يراجعون عقداً على مكتب بجانب مطرقة",
    de: "Juristen prüfen einen Vertrag am Schreibtisch neben einem Richterhammer",
  },
  'contract-signing-close-up.jpg': {
    ar: "توقيع عقد عن قرب",
    de: "Nahaufnahme einer Vertragsunterzeichnung",
  },
  'notary-stamping-documents.jpg': {
    ar: "كاتب عدل يختم المستندات على مكتبه",
    de: "Notar stempelt Dokumente am Schreibtisch",
  },
  'handshake-over-contract.jpg': {
    ar: "مصافحة فوق أوراق العقد، ومطرقة وميزان على المكتب",
    de: "Händedruck über Vertragsunterlagen, mit Richterhammer und Waage auf dem Tisch",
  },
  'property-contract-signing.jpg': {
    ar: "توقيع عقد عقاري بجانب مجسّم منزل",
    de: "Unterzeichnung eines Immobilienvertrags neben einem Hausmodell",
  },
  'financial-report-meeting.jpg': {
    ar: "فريق يراجع تقريراً مالياً ورسوماً بيانية في اجتماع",
    de: "Team bespricht einen Finanzbericht mit Diagrammen",
  },
  'fakher-co-logo.png': {
    ar: "شعار فاخر ومشاركوه",
    de: "Logo von Fakher & Co",
  },
  'abu-dhabi-skyline-palm-park.jpg': {
    ar: 'أفق أبوظبي خلف بحيرة في حديقة تحيط بها أشجار النخيل',
    de: 'Die Skyline von Abu Dhabi hinter einem Parksee mit Palmen',
  },
  'dubai-burj-khalifa-dusk.jpg': {
    ar: 'برج خليفة وشارع الشيخ زايد في دبي عند الغروب',
    de: 'Burj Khalifa und die Sheikh Zayed Road in Dubai in der Abenddämmerung',
  },
  'abu-dhabi-corniche-night.jpg': {
    ar: 'أفق أبوظبي ليلاً من كاسر الأمواج على الكورنيش',
    de: 'Die Skyline von Abu Dhabi bei Nacht, vom Wellenbrecher an der Corniche aus gesehen',
  },
  'courthouse-columns.jpg': {
    ar: "أعمدة حجرية لمبنى محكمة من الأسفل",
    de: "Steinsäulen eines Gerichtsgebäudes, von unten gesehen",
  },
  'signing-a-contract-document.jpg': {
    ar: "يد توقّع عقداً على مكتب خشبي",
    de: "Eine Hand unterschreibt einen Vertrag auf einem Holzschreibtisch",
  },
  'dubai-downtown-aerial.jpg': {
    ar: "منظر جوي لوسط مدينة دبي ومركزها المالي",
    de: "Luftaufnahme von Downtown Dubai und dem Finanzviertel",
  },
  'private-consultation.jpg': {
    ar: "رجلان في استشارة خاصة هادئة",
    de: "Zwei Männer in einem ruhigen, vertraulichen Gespräch",
  },
  'notary-stamp-on-document.jpg': {
    ar: "ختم مطاطي على مستند قانوني مفتوح",
    de: "Stempel auf einem aufgeschlagenen juristischen Dokument",
  },
  'team-meeting-city-view.jpg': {
    ar: "اجتماع فريق في مكتب يطل على المدينة",
    de: "Teambesprechung in einem Büro mit Blick auf die Stadt",
  },
  'advisers-reviewing-documents.jpg': {
    ar: "مستشارون يراجعون المستندات مع عميل",
    de: "Berater prüfen Unterlagen mit einem Mandanten",
  },
};
export function altIn(img: { alt: string; name?: string }, locale: Locale): string {
  if (locale === 'en') return img.alt;
  return (img.name && ALT[img.name]?.[locale]) || '';
}
