import Image from 'next/image';
import { altIn } from '@/lib/media-alt';
import type { Locale } from '@/lib/locale';
import type { MediaImage } from '@/lib/content';

/** Grid classes for a page header that carries a photo beside its text. */
export const HEADER_WITH_PHOTO =
  'grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-12';

/**
 * The photo in a practice area's page header, and in every service page
 * under it (from the practice area's heroImage). Beside the title on desktop,
 * under it on phones. The alt text comes in the page's own language.
 */
export function HeaderPhoto({ image, locale }: { image: MediaImage; locale: Locale }) {
  return (
    <figure className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
      <Image
        src={image.src}
        alt={altIn(image, locale)}
        fill
        priority
        sizes="(max-width: 1024px) 100vw, 26rem"
        className="object-cover"
      />
    </figure>
  );
}
