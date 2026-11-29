import type { Locale } from './locale';

/**
 * Arabic and German alt text for the shared photos: the homepage hero slides
 * and section images, the ad landing page heroes, and the logo.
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
  'abu-dhabi-sunset-skyline.jpg': {
    ar: 'غروب الشمس فوق أفق أبوظبي والبحر',
    de: 'Sonnenuntergang über der Skyline von Abu Dhabi und dem Meer',
  },
  'dubai-skyline-night.jpg': {
    ar: 'أفق دبي ليلاً ويتوسطه برج خليفة',
    de: 'Die Skyline von Dubai mit dem Burj Khalifa bei Nacht',
  },
  'abu-dhabi-corniche-night.jpg': {
    ar: 'أفق أبوظبي ليلاً من كاسر الأمواج على الكورنيش',
    de: 'Die Skyline von Abu Dhabi bei Nacht, vom Wellenbrecher an der Corniche aus gesehen',
  },
};
export function altIn(img: { alt: string; name?: string }, locale: Locale): string {
  if (locale === 'en') return img.alt;
  return (img.name && ALT[img.name]?.[locale]) || '';
}
