'use client';

import { useState } from 'react';
import type { Locale } from '@/lib/locale';
import { t } from '@/lib/ui';
import { PHONE, TEL_HREF } from '@/lib/contact';

type State = 'idle' | 'sending' | 'sent' | 'error';

/**
 * The contact form, in either locale.
 *
 * `services` comes from the CMS practice areas rather than a hardcoded list,
 * so the Arabic form offers the firm's own Arabic service names and the
 * options stay in step if a practice area is renamed.
 *
 * The submitted locale is passed through to the CMS, which uses it to decide
 * which language to send the auto-reply in.
 */
export function ContactForm({
  locale = 'en',
  services = [],
  compact = false,
}: {
  locale?: Locale;
  services?: string[];
  /**
   * Tighter spacing, shorter fields and a 3-line message box, for the
   * "Ask a question" side panel, where the full form ran well past the fold.
   */
  compact?: boolean;
}) {
  const s = t(locale);
  const c = compact ? COMPACT : ROOMY;
  const [state, setState] = useState<State>('idle');
  const [error, setError] = useState<string | null>(null);
  /** Whether the enquirer gave an email, so the thanks only promises a confirmation then. */
  const [emailed, setEmailed] = useState(false);

  const options = [...services, s.other];

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());

    /*
      Phone is the required contact field and email is optional (since
      2026-12-02): the team calls enquirers back. `required` stops an empty
      field; this stops "123" or a name typed into it, with the message in the
      visitor's own language. The CMS applies the same rule (submit.ts) and
      would otherwise answer in English.

      Arabic-Indic and Persian digits become 0-9 first: an Arabic keyboard can
      type them, and the team needs a number it can dial.
    */
    const phone = String(payload.phone ?? '')
      .trim()
      .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) & 0xf));
    payload.phone = phone;
    const digits = phone.replace(/\D/g, '').length;
    if (!/^[+\d\s().\-\/]+$/.test(phone) || digits < 7 || digits > 20) {
      setState('error');
      setError(s.phoneInvalid);
      return;
    }

    setState('sending');
    setError(null);

    /*
      FormData serialises a ticked checkbox as the STRING "true" and omits an
      unticked one entirely. The CMS stores `body.consent === true` — strict
      equality against a boolean — so every enquiry ever submitted was recorded
      with consent: false, whatever the enquirer actually ticked. For a law firm
      that is not a display bug; it is the consent record being wrong.
    */
    const consent = payload.consent === 'true';

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, consent, sourcePage: window.location.pathname, locale }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error ?? s.genericError);
      }
      /*
        A preview deploy short-circuits the proxy rather than writing a real
        enquiry into the firm's leads table. Say so plainly instead of showing
        the success panel — a green tick that did nothing is the one outcome
        that would make a genuinely broken form look fine during QA.
      */
      if (body.preview) {
        throw new Error('Preview deployment — nothing was sent to the CMS.');
      }
      /*
        Reported here, not on the button click, and only after the CMS has
        confirmed it stored. A click-triggered conversion counts submissions
        that failed validation, timed out, or hit a network error — which
        teaches Google's bidding to buy clicks that never became enquiries.

        `generate_lead` is GA4's standard lead event, so it can be marked as a
        key event in GA4 and imported into Google Ads as a conversion — no
        conversion label to copy around, and it keeps working if the Ads
        account is ever rebuilt.

        source_page is the landing page the enquiry came from, which is the
        number that tells the firm where to move budget.
      */
      window.gtag?.('event', 'generate_lead', {
        source_page: window.location.pathname,
        service: String(payload.service ?? ''),
        language: locale,
      });
      /*
        The Google Ads enquiry conversion in Tag Manager (GTM-TM4BTKX6) fires
        on a dataLayer event named exactly `contact` — the name the WordPress
        Site Kit plugin sent. Pushed directly, not through gtag(), so it works
        whether or not the Google tag loaded, and creating the array first is
        harmless: GTM replays anything already queued when it starts.
      */
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'contact', source_page: window.location.pathname, language: locale });

      setEmailed(String(payload.email ?? '').trim() !== '');
      setState('sent');
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : s.genericError);
    }
  }

  if (state === 'sent') {
    return (
      <div className="border border-ink card-p">
        <h2 className="text-card">{s.thanksTitle}</h2>
        <p className="mt-3 text-body">
          {s.thanksBody} {emailed && `${s.thanksEmailSent} `}
          {s.thanksUrgent}{' '}
          <a href={TEL_HREF} className="font-medium text-ink underline underline-offset-2" dir="ltr">
            {PHONE.DISPLAY}
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={`flex flex-col ${c.gap}`}>
      {/*
        Honeypot. Hidden from people, filled in by bots. Not display:none —
        some bots skip those — and aria-hidden + tabIndex keep it away from
        screen readers and keyboard users.
      */}
      <div className="absolute left-[-9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className={`grid sm:grid-cols-2 ${c.gap}`}>
        <Field c={c} label={s.fullName} name="name" required autoComplete="name" />
        {/* Phone first: it is required, email is optional. */}
        <Field c={c} label={s.phone} name="phone" type="tel" required autoComplete="tel" />
        <Field c={c} label={s.email} name="email" type="email" autoComplete="email" />
        {/*
          min-w-0 is load-bearing.

          Grid items default to min-width:auto, which refuses to shrink below
          the content's intrinsic size. A <select> takes that from its longest
          option — "Company Formation & Corporate Services" measures 326px — so
          on a 390px phone, where this column has 244px, the control pushed 82px
          past the container and the form hung off the right edge of the screen.
          The options come from the CMS, so the longest one is not fixed and
          this cannot be solved by shortening a label.
        */}
        <label className={`flex min-w-0 flex-col ${c.labelGap}`}>
          <span className={`font-display font-600 text-ink ${c.label}`}>{s.howCanWeHelp}</span>
          <select
            name="service"
            className={`w-full border border-line bg-surface focus:border-ink focus:outline-none ${c.input}`}
            defaultValue=""
          >
            <option value="" disabled>
              {s.selectService}
            </option>
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className={`flex min-w-0 flex-col ${c.labelGap}`}>
        <span className={`font-display font-600 text-ink ${c.label}`}>
          {s.yourMessage} <span className="text-muted">*</span>
        </span>
        <textarea
          name="message"
          required
          rows={c.rows}
          className={`w-full border border-line bg-surface focus:border-ink focus:outline-none ${c.input}`}
          placeholder={s.messagePlaceholder}
        />
      </label>

      <label className={`flex items-start gap-3 text-body ${c.consent}`}>
        <input type="checkbox" name="consent" value="true" className="mt-1 accent-[#141414]" />
        <span>{s.consent}</span>
      </label>

      {error && (
        <p role="alert" className="border-s-2 border-ink bg-surface-alt px-4 py-3 text-sm">
          {error}
        </p>
      )}

      <div>
        <button
          type="submit"
          disabled={state === 'sending'}
          className={`bg-ink font-display text-sm font-700 text-white transition-colors hover:bg-ink-2 disabled:opacity-50 ${c.button}`}
        >
          {state === 'sending' ? s.sending : s.sendEnquiry}
        </button>
      </div>
    </form>
  );
}

/** Class sets for the two densities. */
const ROOMY = {
  gap: 'gap-5',
  labelGap: 'gap-2',
  label: 'text-sm',
  input: 'px-4 py-3 text-[0.9375rem]',
  rows: 6,
  consent: 'text-sm',
  button: 'px-8 py-3.5',
};
const COMPACT: typeof ROOMY = {
  gap: 'gap-3',
  labelGap: 'gap-1',
  label: 'text-[0.8125rem]',
  input: 'px-3 py-2 text-sm',
  rows: 3,
  consent: 'text-xs',
  button: 'px-6 py-3',
};

function Field({
  c,
  label,
  name,
  type = 'text',
  required = false,
  autoComplete,
}: {
  c: typeof ROOMY;
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <label className={`flex min-w-0 flex-col ${c.labelGap}`}>
      <span className={`font-display font-600 text-ink ${c.label}`}>
        {label} {required && <span className="text-muted">*</span>}
      </span>
      <input
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        className={`w-full border border-line bg-surface focus:border-ink focus:outline-none ${c.input}`}
      />
    </label>
  );
}
