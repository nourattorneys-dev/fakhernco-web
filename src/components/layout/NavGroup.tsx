'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/**
 * A header menu that opens on click.
 *
 * The section name and its arrow are one button. Nothing opens on hover: a
 * hover-opened panel fought the arrow (a click "closed" it while :hover kept
 * it on screen), and touch screens have no hover to leave. The firm asked on
 * 2026-11-29 for click-to-open with a link to the section's own page at the
 * top of the panel, so the page itself is still one click away. That link is
 * part of the children Header passes in.
 *
 * Closes on a second click, on Escape, on a click outside, on choosing a
 * link, and on navigation. Opening one menu closes the others, because that
 * click lands outside them.
 */
export function NavGroup({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // Close on navigation: state adjusted during render, not in an effect.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  return (
    // A wide menu is centred on the page, not on its button: centred on the
    // button, a 1024px screen pushed it 66px off the left edge. With this
    // wrapper unpositioned, the panel is placed against the sticky <header>.
    <div ref={root} className={wide ? undefined : 'relative'}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 py-6 font-display text-[0.9375rem] font-600 text-ink transition-opacity hover:opacity-60"
      >
        {label}
        <span
          aria-hidden
          className={`text-[0.55rem] text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        >
          ▼
        </span>
      </button>

      {/* `hidden`, not removed: the links stay in the HTML for crawlers. */}
      <div
        hidden={!open}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) setOpen(false);
        }}
        className={`absolute top-full z-50 ${
          wide ? 'left-1/2 w-[70rem] max-w-[calc(100vw-2rem)] -translate-x-1/2' : 'start-0'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
