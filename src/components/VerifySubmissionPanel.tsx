import { useState } from 'preact/hooks';
import { getCurrentPublicLocale, pickPublic, type Locale } from '../lib/i18n.ts';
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
  const pubLocale = getCurrentPublicLocale() === 'de' ? locale : getCurrentPublicLocale();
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
            pickPublic(
              {
                de: 'Die Bestätigung hat nicht geklappt.',
                en: 'The confirmation did not work.',
                fr: 'La confirmation a échoué.',
                pl: 'Potwierdzenie nie powiodło się.',
              },
              pubLocale,
            ),
        );
      }
      if (data.state === 'published') {
        setEventUrl(String(data.eventUrl || ''));
        setState('published');
      } else {
        setState('review');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : pickPublic(
              {
                de: 'Netzwerkfehler.',
                en: 'Network error.',
                fr: 'Erreur réseau.',
                pl: 'Błąd sieci.',
              },
              pubLocale,
            ),
      );
      setState('error');
    }
  };

  const wrap = 'rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-6 sm:p-8 space-y-4';

  if (state === 'published') {
    return (
      <div class={wrap}>
        <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          {pickPublic(
            { de: 'Sofort live', en: 'Live now', fr: 'En ligne maintenant', pl: 'Już online' },
            pubLocale,
          )}
        </div>
        <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
          {pickPublic(
            {
              de: 'Danke, Community Hero! 🦸 Dein Event ist live.',
              en: 'Thank you, Community Hero! 🦸 Your event is live.',
              fr: 'Merci, Community Hero ! 🦸 Votre événement est en ligne.',
              pl: 'Dziękujemy, Community Hero! 🦸 Twoje wydarzenie jest już online.',
            },
            pubLocale,
          )}
        </h2>
        <p class="text-sm text-wcsNavy-700 dark:text-slate-300">
          {pickPublic(
            {
              de: 'Du bekommst eine E-Mail mit dem Link zu deinem Event und deinem persönlichen Bearbeitungs-Link. Die Event-Seite aktualisiert sich in wenigen Minuten.',
              en: 'You will receive an email with the link to your event and your personal edit link. The event page refreshes within a few minutes.',
              fr: 'Vous recevrez un e-mail avec le lien vers votre événement et votre lien personnel de modification. La page de l’événement se mettra à jour dans quelques minutes.',
              pl: 'Otrzymasz e-mail z linkiem do wydarzenia oraz osobistym linkiem do edycji. Strona wydarzenia zaktualizuje się w ciągu kilku minut.',
            },
            pubLocale,
          )}
        </p>
        {eventUrl && (
          <a href={eventUrl} class="inline-flex items-center rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 px-4 py-2 text-sm font-bold text-white">
            {pickPublic(
              { de: 'Event öffnen', en: 'Open event', fr: 'Ouvrir l’événement', pl: 'Otwórz wydarzenie' },
              pubLocale,
            )}
          </a>
        )}
      </div>
    );
  }

  if (state === 'review') {
    return (
      <div class={wrap}>
        <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
          {pickPublic(
            {
              de: 'Danke – Bestätigung erhalten',
              en: 'Thank you – confirmation received',
              fr: 'Merci – confirmation reçue',
              pl: 'Dziękujemy – otrzymaliśmy potwierdzenie',
            },
            pubLocale,
          )}
        </h2>
        <p class="text-sm text-wcsNavy-700 dark:text-slate-300">
          {pickPublic(
            {
              de: 'Dein Event konnte diesmal nicht automatisch live gehen (z. B. weil es ein ähnliches Event schon gibt oder ein Tageslimit erreicht ist). Wir schauen kurz drauf und veröffentlichen es so schnell wie möglich.',
              en: 'Your event could not go live automatically this time (for example because a similar event already exists or a daily limit was reached). We will take a quick look and publish it as soon as possible.',
              fr: 'Votre événement n’a pas pu être publié automatiquement cette fois (par exemple parce qu’un événement similaire existe déjà ou que la limite quotidienne est atteinte). Nous allons vérifier rapidement et le publier dès que possible.',
              pl: 'Twoje wydarzenie nie mogło zostać opublikowane automatycznie tym razem (np. dlatego, że podobne wydarzenie już istnieje lub osiągnięto limit dzienny). Sprawdzimy je szybko i opublikujemy tak prędko, jak to możliwe.',
            },
            pubLocale,
          )}
        </p>
      </div>
    );
  }

  return (
    <div class={wrap}>
      <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
        {pickPublic(
          {
            de: '🦸 Event bestätigen und veröffentlichen',
            en: '🦸 Confirm and publish your event',
            fr: '🦸 Confirmer et publier votre événement',
            pl: '🦸 Potwierdź i opublikuj wydarzenie',
          },
          pubLocale,
        )}
      </h2>
      <p class="text-sm text-wcsNavy-700 dark:text-slate-300">
        {pickPublic(
          {
            de: 'Als Community Hero geht dein Event sofort live, sobald du bestätigst, dass die Meldung von dir stammt.',
            en: 'As a Community Hero your event goes live as soon as you confirm that this submission is from you.',
            fr: 'En tant que Community Hero, votre événement est mis en ligne dès que vous confirmez que cette soumission vient de vous.',
            pl: 'Jako Community Hero Twoje wydarzenie pojawi się od razu po potwierdzeniu, że zgłoszenie pochodzi od Ciebie.',
          },
          pubLocale,
        )}
      </p>
      {state === 'error' && <p class="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}
      <button
        type="button"
        onClick={() => void confirm()}
        disabled={state === 'busy'}
        class="inline-flex items-center rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors"
      >
        {state === 'busy'
          ? pickPublic(
              { de: 'Wird veröffentlicht…', en: 'Publishing…', fr: 'Publication…', pl: 'Publikowanie…' },
              pubLocale,
            )
          : pickPublic(
              { de: 'Bestätigen & veröffentlichen', en: 'Confirm & publish', fr: 'Confirmer et publier', pl: 'Potwierdź i opublikuj' },
              pubLocale,
            )}
      </button>
    </div>
  );
}
