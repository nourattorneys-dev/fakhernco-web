'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { ContactForm } from '@/components/ContactForm';
import type { Locale } from '@/lib/locale';

/**
 * The "Ask a question" tab on the page edge and the enquiry panel it opens.
 *
 * WordPress had the same: a vertical tab fixed to the right edge that slid in
 * a short contact form. This one opens the site's own ContactForm, so a
 * question lands in the CMS like any other enquiry, gets the auto-reply, and
 * fires the `contact` dataLayer event the Ads conversion listens for.
 *
 * The tab sits on the inline-end edge: right in English, left in Arabic, and
 * the panel slides in from the same side. It is not shown on the contact page
 * or the ad landing pages, which already end in the same form.
 */
export function AskQuestionPanel({
  locale,
  services,
  labels,
}: {
  locale: Locale;
  services: string[];
  labels: { tab: string; close: string; eyebrow: string; lead: string };
}) {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const tabRef = useRef<HTMLButtonElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  /** Whichever button opened the panel, to give focus back to on close. */
  const lastTrigger = useRef<HTMLButtonElement | null>(null);

  // Close on navigation (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    const trigger = lastTrigger.current;
    return () => {
      root.style.overflow = before;
      window.removeEventListener('keydown', onKey);
      trigger?.focus();
    };
  }, [open]);

  if (/\/contact-us$|\/legal-services(\/|$)/.test(pathname)) return null;

  return (
    <div data-ask-question>
      {/* Desktop: a vertical tab on the page edge. */}
      <button
        ref={tabRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          lastTrigger.current = tabRef.current;
          setOpen(true);
        }}
        className="fixed end-0 top-1/2 z-40 hidden -translate-y-1/2 rounded-s-lg bg-ink px-2.5 py-4 font-display text-[0.8125rem] font-700 tracking-wide text-white ring-1 ring-white/70 shadow-[0_0_10px_1px_rgba(255,255,255,0.28),0_6px_16px_rgba(0,0,0,0.3)] transition-colors hover:bg-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:block"
      >
        {/*
          Vertical text on the span, not the button: writing-mode on the fixed
          element itself turns its inline axis vertical, and `end-0` then no
          longer means the right-hand edge.
        */}
        <span className="block [writing-mode:vertical-rl] ltr:rotate-180">{labels.tab}</span>
      </button>

      {/*
        Phones and tablets: a horizontal button at the top of the floating
        stack, above Call and WhatsApp. On a phone, a tab mid-way down the edge
        sat over the hero text; here it lines up with the other two.
        7.75rem = the two round buttons (3.5rem each) plus the gap between them;
        0.75rem more is the same gap again.
      */}
      <button
        ref={pillRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          lastTrigger.current = pillRef.current;
          setOpen(true);
        }}
        className="fixed end-5 bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+8.5rem)] z-40 rounded-full bg-ink px-4 py-2.5 font-display text-sm font-700 text-white ring-1 ring-white/70 shadow-[0_0_10px_1px_rgba(255,255,255,0.28),0_6px_16px_rgba(0,0,0,0.3)] transition-colors hover:bg-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:hidden"
      >
        {labels.tab}
      </button>

      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-[60] bg-black/40 transition-opacity duration-200 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        inert={!open}
        className={`fixed inset-y-0 end-0 z-[61] w-full max-w-[28rem] overflow-y-auto bg-surface shadow-[-8px_0_32px_rgba(0,0,0,0.2)] transition-transform duration-300 motion-reduce:transition-none ${open ? 'translate-x-0' : 'translate-x-full rtl:-translate-x-full'}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <p className="eyebrow text-muted">{labels.eyebrow}</p>
            <h2 id={titleId} className="mt-2 font-display text-2xl font-700 text-ink">
              {labels.tab}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label={labels.close}
            onClick={() => setOpen(false)}
            className="-me-2 p-2 text-3xl leading-none text-muted hover:text-ink"
          >
            <span aria-hidden>×</span>
          </button>
        </div>
        <div className="px-6 py-6">
          <p className="prose-body">{labels.lead}</p>
          <div className="mt-6">
            <ContactForm locale={locale} services={services} />
          </div>
        </div>
      </div>
    </div>
  );
}
