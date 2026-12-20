import { useState } from 'preact/hooks';
import type { Locale } from '../lib/i18n.ts';
import { localizeError } from '../lib/publicErrors.ts';

export type HeroUiStatus = 'ready' | 'pending' | 'cooldown' | 'unavailable' | 'hero';

interface HeroRequestCardProps {
  endpoint: string;
  token: string;
  locale: Locale;
  status: HeroUiStatus;
  retryAfterDays?: number;
  onRequested: () => void;
}

/**
 * „Community Hero werden“ – Antrag im Bearbeitungsmodus (Vision: docs/community-heroes.md).
 * Wertschätzender Ton, datensparsam (Name Pflicht, Rest optional), Einwilligung Pflicht.
 */
export function HeroRequestCard({ endpoint, token, locale, status, retryAfterDays, onRequested }: HeroRequestCardProps) {
  const isEn = locale === 'en';
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [website, setWebsite] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (status === 'unavailable') return null;

  const wrap = 'rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-5 sm:p-6 space-y-3';
  const inputCls =
    'w-full rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/40';
  const labelCls = 'block text-xs font-bold text-wcsNavy-700 dark:text-slate-300 mb-1';

  if (status === 'hero') {
    return (
      <div class={wrap}>
        <div class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">
          {isEn ? '🦸 You are a Community Hero' : '🦸 Du bist Community Hero'}
        </div>
        <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
          {isEn
            ? 'Thank you for everything you do for the community! Your changes go live immediately.'
            : 'Danke für alles, was du für die Community tust! Deine Änderungen gehen sofort live.'}
        </p>
      </div>
    );
  }

  if (status === 'pending') {
    return (
      <div class={wrap}>
        <div class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">
          {isEn ? '🦸 Community Hero request received' : '🦸 Community-Hero-Anfrage eingegangen'}
        </div>
        <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
          {isEn
            ? 'Thank you! We review requests personally and will get back to you by email.'
            : 'Danke! Wir prüfen Anfragen persönlich und melden uns per E-Mail bei dir.'}
        </p>
      </div>
    );
  }

  if (status === 'cooldown') {
    return (
      <div class={wrap}>
        <div class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">🦸 Community Hero</div>
        <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
          {isEn
            ? `Your last request could not be granted. You can apply again in ${retryAfterDays ?? 30} days.`
            : `Deine letzte Anfrage konnte nicht angenommen werden. Eine neue Anfrage ist in ${retryAfterDays ?? 30} Tagen möglich.`}
        </p>
      </div>
    );
  }

  const submit = async (e: Event) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Edit-Token': token },
        body: JSON.stringify({
          action: 'request_hero',
          name,
          organisation,
          website,
          message,
          consent,
          locale,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(
          (data.error ? localizeError(data.error, locale) : '') ||
            (isEn ? 'Could not send the request.' : 'Die Anfrage konnte nicht gesendet werden.'),
        );
      }
      onRequested();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : isEn ? 'Network error while sending.' : 'Netzwerkfehler beim Senden.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class={wrap}>
      <div class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">
        {isEn ? '🦸 Become a Community Hero' : '🦸 Community Hero werden'}
      </div>
      <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
        {isEn
          ? 'You keep your events up to date and do a lot for the community? As a Community Hero, all your changes go live immediately – no review step. We review requests personally.'
          : 'Du hältst deine Events aktuell und tust viel für die Community? Als Community Hero gehen alle deine Änderungen sofort live – ohne Prüfschritt. Wir prüfen Anfragen persönlich.'}
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          class="inline-flex items-center rounded-xl border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-bold text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-400 transition-colors"
        >
          {isEn ? 'Request Hero status' : 'Hero-Status anfragen'}
        </button>
      ) : (
        <form onSubmit={submit} class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class={labelCls} for="hero-name">{isEn ? 'Your name *' : 'Dein Name *'}</label>
              <input id="hero-name" type="text" required minLength={2} maxLength={80} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} class={inputCls} />
            </div>
            <div>
              <label class={labelCls} for="hero-org">{isEn ? 'Club / group (optional)' : 'Verein / Gruppe (optional)'}</label>
              <input id="hero-org" type="text" maxLength={100} value={organisation} onInput={(e) => setOrganisation((e.target as HTMLInputElement).value)} class={inputCls} />
            </div>
            <div class="sm:col-span-2">
              <label class={labelCls} for="hero-website">{isEn ? 'Website or profile (optional)' : 'Website oder Profil (optional)'}</label>
              <input id="hero-website" type="text" maxLength={200} value={website} onInput={(e) => setWebsite((e.target as HTMLInputElement).value)} class={inputCls} />
            </div>
            <div class="sm:col-span-2">
              <label class={labelCls} for="hero-message">{isEn ? 'What do you do for the community? (optional)' : 'Was machst du für die Community? (optional)'}</label>
              <textarea id="hero-message" rows={3} maxLength={600} value={message} onInput={(e) => setMessage((e.target as HTMLTextAreaElement).value)} class={inputCls} />
            </div>
          </div>
          <label class="flex items-start gap-2 text-xs text-wcsNavy-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent((e.target as HTMLInputElement).checked)} class="mt-0.5 h-4 w-4 accent-wcsPink-500" />
            <span>
              {isEn
                ? 'I agree that my details (name, email, text) are stored to process this request and are not shared with third parties.'
                : 'Ich bin einverstanden, dass meine Angaben (Name, E-Mail, Text) zur Bearbeitung dieser Anfrage gespeichert und nicht an Dritte weitergegeben werden.'}
            </span>
          </label>
          {error && <p class="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <div class="flex gap-2">
            <button
              type="submit"
              disabled={busy || !consent || name.trim().length < 2}
              class="inline-flex items-center rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white transition-colors"
            >
              {busy ? (isEn ? 'Sending…' : 'Wird gesendet…') : isEn ? 'Send request' : 'Anfrage senden'}
            </button>
            <button type="button" onClick={() => setOpen(false)} class="rounded-xl border border-wcsNavy-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-wcsNavy-700 dark:text-slate-300">
              {isEn ? 'Cancel' : 'Abbrechen'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
