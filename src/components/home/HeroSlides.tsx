import Image from 'next/image';
import { altIn } from '@/lib/media-alt';
import type { Locale } from '@/lib/locale';

/** Seconds each photo leads, and how long one takes to fade over the last. */
const SLOT = 4;
const FADE = 1.2;

/**
 * Vertical focus per photo, by file name. The hero is far wider than the 3:2
 * originals, so a centred crop can cut through the part worth seeing. The
 * Corniche shot's waterline sits at about 80% of the frame, and a centred
 * crop lost the lit shoreline. Horizontal position stays in the class, so it
 * still mirrors for RTL.
 */
const FOCUS_Y: Record<string, string> = {
  'abu-dhabi-corniche-night.jpg': '78%',
};

/**
 * The homepage hero as an endless, slow crossfade through the CMS heroSlides.
 *
 * CSS only: no client JavaScript, and nothing for the headline to wait on.
 * Each photo runs the same keyframes, offset by one slot. The incoming photo
 * is later in the DOM, so it fades in ON TOP of one that is still fully
 * opaque, and only then does the one underneath fade out. Fading both at once
 * lets the black section background show through mid-transition, which reads
 * as a flicker. A slow zoom-out (1.06 to 1) runs while each photo is up.
 *
 * Under prefers-reduced-motion the photos still change, as a plain crossfade
 * without the zoom: that is what iOS itself does with Reduce Motion on, swapping
 * movement for dissolves. Stopping on the first photo instead looked broken on
 * an iPhone with the setting on (2026-11-29).
 */
export function HeroSlides({
  slides,
  locale,
}: {
  slides: { src: string; alt: string; name?: string }[];
  locale: Locale;
}) {
  const cycle = slides.length * SLOT;
  const fade = (FADE / cycle) * 100;
  const hold = 100 / slides.length;
  const pct = (n: number) => `${n.toFixed(3)}%`;
  const css =
    `@keyframes hero-fade{` +
    `0%{opacity:0;transform:scale(1.06)}` +
    `${pct(fade)}{opacity:1}` +
    `${pct(hold + fade)}{opacity:1}` +
    `${pct(hold + 2 * fade)}{opacity:0;transform:scale(1)}` +
    `100%{opacity:0;transform:scale(1)}}` +
    `@keyframes hero-dissolve{` +
    `0%{opacity:0}` +
    `${pct(fade)}{opacity:1}` +
    `${pct(hold + fade)}{opacity:1}` +
    `${pct(hold + 2 * fade)}{opacity:0}` +
    `100%{opacity:0}}` +
    `.hero-slide{animation:hero-fade ${cycle}s linear infinite both}` +
    `@media (prefers-reduced-motion:reduce){.hero-slide{animation-name:hero-dissolve}}`;

  return (
    <div className="absolute inset-0 z-0">
      <style>{css}</style>
      {slides.map((slide, i) => (
        <Image
          key={slide.src}
          src={slide.src}
          alt={altIn(slide, locale)}
          fill
          priority={i === 0}
          sizes="100vw"
          style={{
            animationDelay: `${i * SLOT - FADE}s`,
            ['--focus-y' as string]: FOCUS_Y[slide.name ?? ''] ?? '50%',
          }}
          className="hero-slide object-cover object-[62%_var(--focus-y)] rtl:object-[38%_var(--focus-y)]"
        />
      ))}
    </div>
  );
}
