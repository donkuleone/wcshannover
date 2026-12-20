import { useState } from 'preact/hooks';
import type { Locale } from '../lib/i18n.ts';
import { localizeError } from '../lib/publicErrors.ts';

function resolveVerifyApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.endsWith('.pages.dev') || host === 'sugarpush.dance' || host === 'www.sugarpush.dance') {
      return '/api/verify-submission';
    }
  }
  return 'https://sugarpush.dance/api/verify-submission';
}

type State = 'idle' | 'busy' | 'published' | 'review' | 'error';

/**
 * Bestätigungs-Seite für Community Heroes (`/melden/#verify=<token>`): Klick auf den Mail-Link zeigt zuerst
 * nur diese Seite – erst der Button löst die Veröffentlichung aus (Mail-Scanner können nichts auslösen).
 */
export function VerifySubmissionPanel({ token, locale }: { token: string; locale: Locale }) {
  const isEn = locale === 'en';
  const [state, setState] = useState<State>('idle');
  const [error, setError] = useState('');
  const [eventUrl, setEventUrl] = useState('');

  const confirm = async () => {
    if (state === 'busy') return;
    setState('busy');
    setError('');
    try {
      const res = await fetch(resolveVerifyApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; state?: string; eventUrl?: string };
      if (!res.ok || !data.ok) {
        throw new Error(
          (data.error ? localizeError(data.error, locale) : '') ||
            (isEn ? 'The confirmation did not work.' : 'Die Bestätigung hat nicht geklappt.'),
        );
      }
      if (data.state === 'published') {
        setEventUrl(String(data.eventUrl || ''));
        setState('published');
      } else {
        setState('review');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : isEn ? 'Network error.' : 'Netzwerkfehler.');
      setState('error');
    }
  };

  const wrap = 'rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-6 sm:p-8 space-y-4';

  if (state === 'published') {
    return (
      <div class={wrap}>
        <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          {isEn ? 'Live now' : 'Sofort live'}
        </div>
        <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
          {isEn ? 'Thank you, Community Hero! 🦸 Your event is live.' : 'Danke, Community Hero! 🦸 Dein Event ist live.'}
        </h2>
        <p class="text-sm text-wcsNavy-700 dark:text-slate-300">
          {isEn
            ? 'You will receive an email with the link to your event and your personal edit link. The event page refreshes within a few minutes.'
            : 'Du bekommst eine E-Mail mit dem Link zu deinem Event und deinem persönlichen Bearbeitungs-Link. Die Event-Seite aktualisiert sich in wenigen Minuten.'}
        </p>
        {eventUrl && (
          <a href={eventUrl} class="inline-flex items-center rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 px-4 py-2 text-sm font-bold text-white">
            {isEn ? 'Open event' : 'Event öffnen'}
          </a>
        )}
      </div>
    );
  }

  if (state === 'review') {
    return (
      <div class={wrap}>
        <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
          {isEn ? 'Thank you – confirmation received' : 'Danke – Bestätigung erhalten'}
        </h2>
        <p class="text-sm text-wcsNavy-700 dark:text-slate-300">
          {isEn
            ? 'Your event could not go live automatically this time (for example because a similar event already exists or a daily limit was reached). We will take a quick look and publish it as soon as possible.'
            : 'Dein Event konnte diesmal nicht automatisch live gehen (z. B. weil es ein ähnliches Event schon gibt oder ein Tageslimit erreicht ist). Wir schauen kurz drauf und veröffentlichen es so schnell wie möglich.'}
        </p>
      </div>
    );
  }

  return (
    <div class={wrap}>
      <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
        {isEn ? '🦸 Confirm and publish your event' : '🦸 Event bestätigen und veröffentlichen'}
      </h2>
      <p class="text-sm text-wcsNavy-700 dark:text-slate-300">
        {isEn
          ? 'As a Community Hero your event goes live as soon as you confirm that this submission is from you.'
          : 'Als Community Hero geht dein Event sofort live, sobald du bestätigst, dass die Meldung von dir stammt.'}
      </p>
      {state === 'error' && <p class="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}
      <button
        type="button"
        onClick={() => void confirm()}
        disabled={state === 'busy'}
        class="inline-flex items-center rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors"
      >
        {state === 'busy' ? (isEn ? 'Publishing…' : 'Wird veröffentlicht…') : isEn ? 'Confirm & publish' : 'Bestätigen & veröffentlichen'}
      </button>
    </div>
  );
}
