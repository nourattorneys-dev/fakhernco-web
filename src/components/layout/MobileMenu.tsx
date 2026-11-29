'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { WhatsAppGlyph } from '@/components/icons/WhatsAppGlyph';

export type MobileMenuGroup = {
  label: string;
  href: string;
  /** The chevron's accessible name, in the page's language. */
  toggleLabel?: string;
  children?: { label: string; href: string }[];
};

/**
 * The phone and tablet menu: a ☰ button that opens a panel under the header.
 *
 * Replaces a one-line strip of section links that scrolled sideways. Once
 * Home was added, "Contact Us" ran off the right edge on a phone, and the
 * strip never reached the About Us pages, the practice areas or Achievements
 * at all.
 *
 * Each section is a link plus a chevron, as on desktop (see NavGroup): tapping
 * the name goes to the page, and tapping the chevron shows its sub-pages.
 * The panel closes on navigation, on Escape, and when the button is tapped
 * again. The page behind it does not scroll while it is open.
 */
export function MobileMenu({
  groups,
  openLabel,
  closeLabel,
  whatsapp,
}: {
  groups: MobileMenuGroup[];
  openLabel: string;
  closeLabel: string;
  whatsapp: { href: string; rel: string; label: string; number: string };
}) {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const panelId = useId();

  // Close when the route changes: adjust state during render, not in an effect.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
    setExpanded(null);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      root.style.overflow = before;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-10 items-center justify-center border border-line text-ink lg:hidden"
      >
        <span aria-hidden className="relative block h-3.5 w-5">
          <span
            className={`absolute inset-x-0 top-0 h-0.5 bg-current transition-transform ${open ? 'translate-y-1.5 rotate-45' : ''}`}
          />
          <span
            className={`absolute inset-x-0 top-1.5 h-0.5 bg-current transition-opacity ${open ? 'opacity-0' : ''}`}
          />
          <span
            className={`absolute inset-x-0 top-3 h-0.5 bg-current transition-transform ${open ? '-translate-y-1.5 -rotate-45' : ''}`}
          />
        </span>
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-b border-line bg-surface shadow-[0_24px_48px_-24px_rgba(0,0,0,0.35)] lg:hidden"
      >
        <nav aria-label={openLabel}>
          <ul className="site-container divide-y divide-line">
            {groups.map((g) => {
              const isOpen = expanded === g.href;
              return (
                <li key={g.href}>
                  <div className="flex items-center">
                    <Link
                      href={g.href}
                      onClick={close}
                      className="flex-1 py-4 font-display text-[1.0625rem] font-600 text-ink"
                    >
                      {g.label}
                    </Link>
                    {g.children && g.children.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={g.toggleLabel ?? g.label}
                        onClick={() => setExpanded(isOpen ? null : g.href)}
                        className={`-me-3 p-4 text-[0.6rem] text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      >
                        <span aria-hidden>▼</span>
                      </button>
                    )}
                  </div>
                  {g.children && isOpen && (
                    <ul className="flex flex-col gap-1 pb-4 ps-4">
                      {g.children.map((c) => (
                        <li key={c.href}>
                          <Link
                            href={c.href}
                            onClick={close}
                            className="block py-2 text-[0.9375rem] leading-snug text-body"
                          >
                            {c.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="site-container pb-6 pt-2">
          <a
            href={whatsapp.href}
            target="_blank"
            rel={whatsapp.rel}
            aria-label={whatsapp.label}
            className="flex items-center justify-center gap-2 bg-ink px-5 py-3.5 font-display text-sm font-700 text-white"
          >
            <WhatsAppGlyph className="h-5 w-5 shrink-0 text-whatsapp" />
            <span dir="ltr">{whatsapp.number}</span>
          </a>
        </div>
      </div>
    </>
  );
}
