import { useState } from 'preact/hooks';
import { getCurrentPublicLocale, pickPublic, type Locale } from '../lib/i18n.ts';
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
  const pubLocale = getCurrentPublicLocale() === 'de' ? locale : getCurrentPublicLocale();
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
          {pickPublic(
            {
              de: '🦸 Du bist Community Hero',
              en: '🦸 You are a Community Hero',
              fr: '🦸 Vous êtes Community Hero',
              pl: '🦸 Jesteś Community Hero',
            },
            pubLocale,
          )}
        </div>
        <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
          {pickPublic(
            {
              de: 'Danke für alles, was du für die Community tust! Deine Änderungen gehen sofort live.',
              en: 'Thank you for everything you do for the community! Your changes go live immediately.',
              fr: 'Merci pour tout ce que vous faites pour la communauté ! Vos modifications sont publiées immédiatement.',
              pl: 'Dziękujemy za wszystko, co robisz dla społeczności! Twoje zmiany pojawiają się od razu online.',
            },
            pubLocale,
          )}
        </p>
      </div>
    );
  }

  if (status === 'pending') {
    return (
      <div class={wrap}>
        <div class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">
          {pickPublic(
            {
              de: '🦸 Community-Hero-Anfrage eingegangen',
              en: '🦸 Community Hero request received',
              fr: '🦸 Demande Community Hero reçue',
              pl: '🦸 Otrzymaliśmy prośbę o status Community Hero',
            },
            pubLocale,
          )}
        </div>
        <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
          {pickPublic(
            {
              de: 'Danke! Wir prüfen Anfragen persönlich und melden uns per E-Mail bei dir.',
              en: 'Thank you! We review requests personally and will get back to you by email.',
              fr: 'Merci ! Nous examinons les demandes personnellement et vous répondrons par e-mail.',
              pl: 'Dziękujemy! Przeglądamy zgłoszenia osobiście i odezwiemy się e-mailem.',
            },
            pubLocale,
          )}
        </p>
      </div>
    );
  }

  if (status === 'cooldown') {
    const days = retryAfterDays ?? 30;
    return (
      <div class={wrap}>
        <div class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">🦸 Community Hero</div>
        <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
          {pickPublic(
            {
              de: `Deine letzte Anfrage konnte nicht angenommen werden. Eine neue Anfrage ist in ${days} Tagen möglich.`,
              en: `Your last request could not be granted. You can apply again in ${days} days.`,
              fr: `Votre dernière demande n’a pas pu être acceptée. Vous pourrez réessayer dans ${days} jours.`,
              pl: `Twoja ostatnia prośba nie mogła zostać przyjęta. Kolejną możesz wysłać za ${days} dni.`,
            },
            pubLocale,
          )}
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
            pickPublic(
              {
                de: 'Die Anfrage konnte nicht gesendet werden.',
                en: 'Could not send the request.',
                fr: 'Impossible d’envoyer la demande.',
                pl: 'Nie udało się wysłać prośby.',
              },
              pubLocale,
            ),
        );
      }
      onRequested();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : pickPublic(
              {
                de: 'Netzwerkfehler beim Senden.',
                en: 'Network error while sending.',
                fr: 'Erreur réseau lors de l’envoi.',
                pl: 'Błąd sieci podczas wysyłania.',
              },
              pubLocale,
            ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class={wrap}>
      <div class="text-sm font-extrabold text-wcsNavy-900 dark:text-white">
        {pickPublic(
          {
            de: '🦸 Community Hero werden',
            en: '🦸 Become a Community Hero',
            fr: '🦸 Devenir Community Hero',
            pl: '🦸 Zostań Community Hero',
          },
          pubLocale,
        )}
      </div>
      <p class="text-xs text-wcsNavy-700 dark:text-slate-300">
        {pickPublic(
          {
            de: 'Du hältst deine Events aktuell und tust viel für die Community? Als Community Hero gehen alle deine Änderungen sofort live – ohne Prüfschritt. Wir prüfen Anfragen persönlich.',
            en: 'You keep your events up to date and do a lot for the community? As a Community Hero, all your changes go live immediately – no review step. We review requests personally.',
            fr: 'Vous tenez vos événements à jour et faites beaucoup pour la communauté ? En tant que Community Hero, toutes vos modifications sont publiées immédiatement, sans étape de validation. Nous examinons les demandes personnellement.',
            pl: 'Dbając o aktualność swoich wydarzeń, pomagasz społeczności? Jako Community Hero wszystkie Twoje zmiany pojawiają się od razu online – bez etapu weryfikacji. Zgłoszenia sprawdzamy osobiście.',
          },
          pubLocale,
        )}
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          class="inline-flex items-center rounded-xl border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-bold text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-400 transition-colors"
        >
          {pickPublic(
            {
              de: 'Hero-Status anfragen',
              en: 'Request Hero status',
              fr: 'Demander le statut Hero',
              pl: 'Poproś o status Hero',
            },
            pubLocale,
          )}
        </button>
      ) : (
        <form onSubmit={submit} class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class={labelCls} for="hero-name">
                {pickPublic(
                  { de: 'Dein Name *', en: 'Your name *', fr: 'Votre nom *', pl: 'Twoje imię *' },
                  pubLocale,
                )}
              </label>
              <input id="hero-name" type="text" required minLength={2} maxLength={80} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} class={inputCls} />
            </div>
            <div>
              <label class={labelCls} for="hero-org">
                {pickPublic(
                  {
                    de: 'Verein / Gruppe (optional)',
                    en: 'Club / group (optional)',
                    fr: 'Club / groupe (facultatif)',
                    pl: 'Klub / grupa (opcjonalnie)',
                  },
                  pubLocale,
                )}
              </label>
              <input id="hero-org" type="text" maxLength={100} value={organisation} onInput={(e) => setOrganisation((e.target as HTMLInputElement).value)} class={inputCls} />
            </div>
            <div class="sm:col-span-2">
              <label class={labelCls} for="hero-website">
                {pickPublic(
                  {
                    de: 'Website oder Profil (optional)',
                    en: 'Website or profile (optional)',
                    fr: 'Site web ou profil (facultatif)',
                    pl: 'Strona lub profil (opcjonalnie)',
                  },
                  pubLocale,
                )}
              </label>
              <input id="hero-website" type="text" maxLength={200} value={website} onInput={(e) => setWebsite((e.target as HTMLInputElement).value)} class={inputCls} />
            </div>
            <div class="sm:col-span-2">
              <label class={labelCls} for="hero-message">
                {pickPublic(
                  {
                    de: 'Was machst du für die Community? (optional)',
                    en: 'What do you do for the community? (optional)',
                    fr: 'Que faites-vous pour la communauté ? (facultatif)',
                    pl: 'Co robisz dla społeczności? (opcjonalnie)',
                  },
                  pubLocale,
                )}
              </label>
              <textarea id="hero-message" rows={3} maxLength={600} value={message} onInput={(e) => setMessage((e.target as HTMLTextAreaElement).value)} class={inputCls} />
            </div>
          </div>
          <label class="flex items-start gap-2 text-xs text-wcsNavy-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent((e.target as HTMLInputElement).checked)} class="mt-0.5 h-4 w-4 accent-wcsPink-500" />
            <span>
              {pickPublic(
                {
                  de: 'Ich bin einverstanden, dass meine Angaben (Name, E-Mail, Text) zur Bearbeitung dieser Anfrage gespeichert und nicht an Dritte weitergegeben werden.',
                  en: 'I agree that my details (name, email, text) are stored to process this request and are not shared with third parties.',
                  fr: 'J’accepte que mes coordonnées (nom, e-mail, message) soient enregistrées pour traiter cette demande et ne soient pas transmises à des tiers.',
                  pl: 'Zgadzam się na przechowywanie moich danych (imię, e-mail, treść) w celu rozpatrzenia tej prośby; nie będą one przekazywane osobom trzecim.',
                },
                pubLocale,
              )}
            </span>
          </label>
          {error && <p class="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <div class="flex gap-2">
            <button
              type="submit"
              disabled={busy || !consent || name.trim().length < 2}
              class="inline-flex items-center rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white transition-colors"
            >
              {busy
                ? pickPublic(
                    { de: 'Wird gesendet…', en: 'Sending…', fr: 'Envoi…', pl: 'Wysyłanie…' },
                    pubLocale,
                  )
                : pickPublic(
                    { de: 'Anfrage senden', en: 'Send request', fr: 'Envoyer la demande', pl: 'Wyślij prośbę' },
                    pubLocale,
                  )}
            </button>
            <button type="button" onClick={() => setOpen(false)} class="rounded-xl border border-wcsNavy-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-wcsNavy-700 dark:text-slate-300">
              {pickPublic(
                { de: 'Abbrechen', en: 'Cancel', fr: 'Annuler', pl: 'Anuluj' },
                pubLocale,
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
