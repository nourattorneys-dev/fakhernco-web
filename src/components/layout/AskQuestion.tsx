import { getPracticeAreas } from '@/lib/content';
import type { Locale } from '@/lib/locale';
import { t } from '@/lib/ui';
import { AskQuestionPanel } from './AskQuestionPanel';

/** Server half: the practice areas for the form's service list, and the labels. */
export async function AskQuestion({ locale = 'en' }: { locale?: Locale }) {
  const s = t(locale);
  const areas = await getPracticeAreas(locale);
  return (
    <AskQuestionPanel
      locale={locale}
      services={areas.map((a) => a.title)}
      labels={{ tab: s.askQuestion, close: s.close, eyebrow: s.landing.getInTouch, lead: s.landing.formLead }}
    />
  );
}
