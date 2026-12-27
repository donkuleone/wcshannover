import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  CALENDAR_FEEDS,
  getCalendarFeedDescription,
  getCalendarFeedEvents,
  getCalendarFeedGoogleUrl,
  getCalendarFeedHttpsUrl,
  getCalendarFeedTitle,
  getCalendarFeedWebcalUrl,
  isSchedulableForCalendarFeed,
  type CalendarFeedDefinition,
  type CalendarFeedGroup,
  type CalendarFeedId,
} from '../lib/calendarFeeds.ts';
import { ACTIVE_BRAND, SITE_CONFIG } from '../lib/config.ts';
import { buildDynamicFeedUrls, describeDynamicFeed } from '../lib/dynamicFeed.ts';
import { getCurrentLocale, getCurrentPublicLocale, pickPublic } from '../lib/i18n.ts';
import { getPlannerHomeCityOptions, type PlannerFilterState } from '../lib/plannerFilter.ts';
import type { WcsEvent } from '../lib/types.ts';

interface CalendarSubscribeModalProps {
  open: boolean;
  onClose: () => void;
  events: readonly WcsEvent[];
  filterState?: PlannerFilterState;
  filteredEvents?: readonly WcsEvent[];
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Fallback unten */
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CalendarSubscribeModal({
  open,
  onClose,
  events,
  filterState,
  filteredEvents,
}: CalendarSubscribeModalProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [copiedFeedId, setCopiedFeedId] = useState<CalendarFeedId | 'dynamic' | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const feedCounts = useMemo(() => {
    const map = new Map<CalendarFeedId, number>();
    for (const feed of CALENDAR_FEEDS) {
      map.set(feed.id, getCalendarFeedEvents(events, feed).length);
    }
    return map;
  }, [events]);

  const dynamicFeedInfo = useMemo(() => {
    if (!filterState) return null;
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : SITE_CONFIG.canonicalUrl.replace(/\/$/, '');
    const urls = buildDynamicFeedUrls(origin, filterState, locale);
    const homeOptions = getPlannerHomeCityOptions(events);
    const homeCityLabel = homeOptions.find((h) => h.key === filterState.homeCity)?.label;
    const cityLabel =
      filterState.city && filterState.city !== 'all'
        ? homeOptions.find((h) => h.key === filterState.city)?.label
        : undefined;
    const desc = describeDynamicFeed(filterState, locale, ACTIVE_BRAND.title, {
      homeCityLabel,
      cityLabel,
    });
    const sourceEvents = filteredEvents ?? events;
    const count = sourceEvents.filter((ev) => isSchedulableForCalendarFeed(ev)).length;
    return { urls, desc, count };
  }, [filterState, filteredEvents, events, locale]);

  if (!open) return null;

  const formatEventCountLabel = (count: number) =>
    `${count} ${pickPublic(
      {
        de: count === 1 ? 'Termin' : 'Termine',
        en: count === 1 ? 'event' : 'events',
        fr: count === 1 ? 'événement' : 'événements',
        pl: count === 1 ? 'wydarzenie' : 'wydarzeń',
      },
      pubLocale,
    )}`;

  const feedGroups: Array<{ key: CalendarFeedGroup; heading: string; feeds: CalendarFeedDefinition[] }> =
    ACTIVE_BRAND.id === 'sugarpush'
      ? [
          {
            key: 'wsdc',
            heading: pickPublic(
              {
                de: 'WSDC-Festivals',
                en: 'WSDC Festivals',
                fr: 'Festivals WSDC',
                pl: 'Festiwale WSDC',
              },
              pubLocale,
            ),
            feeds: CALENDAR_FEEDS.filter((f) => f.group === 'wsdc'),
          },
          {
            key: 'community',
            heading: pickPublic(
              {
                de: 'Pro-Events & Socials',
                en: 'Pro Events & Socials',
                fr: 'Événements Pro & Socials',
                pl: 'Wydarzenia Pro i sociale',
              },
              pubLocale,
            ),
            feeds: CALENDAR_FEEDS.filter((f) => f.group === 'community'),
          },
        ]
      : [
          {
            key: 'region',
            heading: pickPublic(
              {
                de: 'Region Hannover & Umgebung (≤ 175 km)',
                en: 'Hannover Region & Surroundings (≤ 175 km)',
              },
              pubLocale,
            ),
            feeds: CALENDAR_FEEDS.filter((f) => f.group === 'region'),
          },
          {
            key: 'overregional',
            heading: pickPublic(
              {
                de: 'Überregional & Festivals',
                en: 'Overregional & Festivals',
              },
              pubLocale,
            ),
            feeds: CALENDAR_FEEDS.filter((f) => f.group === 'overregional'),
          },
        ];

  const handleCopyUrl = async (feed: CalendarFeedDefinition) => {
    const url = getCalendarFeedHttpsUrl(feed);
    const ok = await copyTextToClipboard(url);
    trackUmamiEvent('Kalender: Abo', { feed: feed.id, ziel: 'copy' });
    if (ok) {
      setCopiedFeedId(feed.id);
      window.setTimeout(() => {
        setCopiedFeedId((prev) => (prev === feed.id ? null : prev));
      }, 2200);
    }
  };

  const handleCopyDynamicUrl = async (url: string) => {
    const ok = await copyTextToClipboard(url);
    trackUmamiEvent('Kalender: Abo', { feed: 'dynamic', ziel: 'copy' });
    if (ok) {
      setCopiedFeedId('dynamic');
      window.setTimeout(() => {
        setCopiedFeedId((prev) => (prev === 'dynamic' ? null : prev));
      }, 2200);
    }
  };

  const renderFeedCard = (feed: CalendarFeedDefinition) => {
    const count = feedCounts.get(feed.id) ?? 0;
    const webcalUrl = getCalendarFeedWebcalUrl(feed);
    const googleUrl = getCalendarFeedGoogleUrl(feed);
    const isCopied = copiedFeedId === feed.id;

    return (
      <div
        key={feed.id}
        data-feed-id={feed.id}
        class={`rounded-2xl p-3.5 sm:p-4 border transition-colors ${
          feed.recommended
            ? 'bg-wcsNavy-100/90 dark:bg-wcsNavy-900/90 border-wcsPink-500/50 dark:border-wcsPink-500/40'
            : 'bg-wcsNavy-100/60 dark:bg-wcsNavy-900/60 border-wcsNavy-200 dark:border-slate-700/80'
        }`}
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <h4 class="text-sm font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                {getCalendarFeedTitle(feed, locale)}
              </h4>
              {feed.recommended && (
                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 border border-wcsPink-500/30">
                  {pickPublic(
                    {
                      de: 'Empfohlen',
                      en: 'Recommended',
                      fr: 'Recommandé',
                      pl: 'Polecane',
                    },
                    pubLocale,
                  )}
                </span>
              )}
            </div>
            <p class="text-xs text-wcsNavy-600 dark:text-slate-400 leading-relaxed">
              {getCalendarFeedDescription(feed, locale)}
            </p>
          </div>
          <span class="shrink-0 inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300">
            {formatEventCountLabel(count)}
          </span>
        </div>

        <div class="mt-3 flex flex-wrap items-center gap-2">
          <a
            href={webcalUrl}
            onClick={() => trackUmamiEvent('Kalender: Abo', { feed: feed.id, ziel: 'webcal' })}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
          >
            <span>Apple / Outlook</span>
          </a>

          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackUmamiEvent('Kalender: Abo', { feed: feed.id, ziel: 'google' })}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
          >
            <span>
              {pickPublic(
                {
                  de: 'Google Kalender ↗',
                  en: 'Google Calendar ↗',
                  fr: 'Google Agenda ↗',
                  pl: 'Kalendarz Google ↗',
                },
                pubLocale,
              )}
            </span>
          </a>

          <button
            type="button"
            onClick={() => handleCopyUrl(feed)}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 transition-colors cursor-pointer"
          >
            <span>
              {isCopied
                ? pickPublic(
                    {
                      de: '✓ URL kopiert',
                      en: '✓ URL copied',
                      fr: '✓ URL copiée',
                      pl: '✓ Skopiowano URL',
                    },
                    pubLocale,
                  )
                : pickPublic(
                    {
                      de: 'URL kopieren',
                      en: 'Copy URL',
                      fr: 'Copier l’URL',
                      pl: 'Kopiuj URL',
                    },
                    pubLocale,
                  )}
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      id="calendar-subscribe-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calendar-subscribe-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      class="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div class="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-5 sm:p-6 space-y-5">
        <div class="flex items-start justify-between gap-3">
          <div class="space-y-1">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
              {pickPublic(
                {
                  de: 'iCal / webcal:// Abo-Feeds',
                  en: 'iCal / webcal:// Calendar Feeds',
                  fr: 'Flux iCal / webcal://',
                  pl: 'Kanały iCal / webcal://',
                },
                pubLocale,
              )}
            </span>
            <h3
              id="calendar-subscribe-modal-title"
              class="text-lg sm:text-xl font-extrabold text-wcsNavy-900 dark:text-white"
            >
              {pickPublic(
                {
                  de: 'Kalender abonnieren',
                  en: 'Subscribe to calendar',
                  fr: 'S’abonner au calendrier',
                  pl: 'Subskrybuj kalendarz',
                },
                pubLocale,
              )}
            </h3>
            <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
              {pickPublic(
                {
                  de: 'Abonniere einen passenden Feed – neue und geänderte West-Coast-Swing-Termine erscheinen automatisch als eigener Kalender in Apple, Google oder Outlook.',
                  en: 'Subscribe to a feed – new and updated West Coast Swing events appear automatically as a separate calendar in Apple Calendar, Google Calendar, or Outlook.',
                  fr: 'Abonnez-vous à un flux – les événements West Coast Swing nouveaux ou modifiés apparaissent automatiquement dans Apple Calendrier, Google Agenda ou Outlook.',
                  pl: 'Zasubskrybuj kanał – nowe i zaktualizowane wydarzenia West Coast Swing pojawią się automatycznie jako osobny kalendarz w Apple Calendar, Kalendarzu Google lub Outlooku.',
                },
                pubLocale,
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickPublic(
              { de: 'Schließen', en: 'Close', fr: 'Fermer', pl: 'Zamknij' },
              pubLocale,
            )}
            class="shrink-0 p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {dynamicFeedInfo && (
          <div class="space-y-2.5">
            <h4 class="text-xs font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
              {pickPublic(
                {
                  de: 'Deine aktuelle Auswahl (Live)',
                  en: 'Your current filter (Live)',
                  fr: 'Votre filtre actuel (En direct)',
                  pl: 'Twój aktualny filtr (Na żywo)',
                },
                pubLocale,
              )}
            </h4>
            <div
              data-feed-id="dynamic"
              class="rounded-2xl p-3.5 sm:p-4 border bg-wcsPink-500/5 dark:bg-wcsPink-500/10 border-wcsPink-500/40 dark:border-wcsPink-500/40"
            >
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <h4 class="text-sm font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                      {pickPublic(
                        {
                          de: 'Aktuelle Filterauswahl abonnieren',
                          en: 'Subscribe to current selection',
                          fr: 'S’abonner à la sélection actuelle',
                          pl: 'Subskrybuj bieżący wybór',
                        },
                        pubLocale,
                      )}
                    </h4>
                    <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 border border-wcsPink-500/30">
                      {pickPublic(
                        { de: 'Live', en: 'Live', fr: 'Direct', pl: 'Na żywo' },
                        pubLocale,
                      )}
                    </span>
                  </div>
                  <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    {dynamicFeedInfo.desc.summaryLabel}
                  </p>
                </div>
                <span class="shrink-0 inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300">
                  {formatEventCountLabel(dynamicFeedInfo.count)}
                </span>
              </div>

              <div class="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={dynamicFeedInfo.urls.webcalUrl}
                  onClick={() => trackUmamiEvent('Kalender: Abo', { feed: 'dynamic', ziel: 'webcal' })}
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsPink-600 text-white hover:bg-wcsPink-700 transition-colors"
                >
                  <span>Apple / Outlook</span>
                </a>

                <a
                  href={dynamicFeedInfo.urls.googleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackUmamiEvent('Kalender: Abo', { feed: 'dynamic', ziel: 'google' })}
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  <span>
                    {pickPublic(
                      {
                        de: 'Google Kalender ↗',
                        en: 'Google Calendar ↗',
                        fr: 'Google Agenda ↗',
                        pl: 'Kalendarz Google ↗',
                      },
                      pubLocale,
                    )}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => handleCopyDynamicUrl(dynamicFeedInfo.urls.httpsUrl)}
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 transition-colors cursor-pointer"
                >
                  <span>
                    {copiedFeedId === 'dynamic'
                      ? pickPublic(
                          {
                            de: '✓ URL kopiert',
                            en: '✓ URL copied',
                            fr: '✓ URL copiée',
                            pl: '✓ Skopiowano URL',
                          },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: 'URL kopieren',
                            en: 'Copy URL',
                            fr: 'Copier l’URL',
                            pl: 'Kopiuj URL',
                          },
                          pubLocale,
                        )}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div class="space-y-4">
          {feedGroups.map((group) => (
            <div key={group.key} class="space-y-2.5">
              <h4 class="text-xs font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                {group.heading}
              </h4>
              <div class="space-y-2.5">{group.feeds.map(renderFeedCard)}</div>
            </div>
          ))}
        </div>

        <details class="rounded-2xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/60 border border-wcsNavy-200 dark:border-slate-700/80 px-4 py-3 text-xs text-wcsNavy-700 dark:text-slate-300">
          <summary class="font-bold text-wcsNavy-900 dark:text-white cursor-pointer select-none">
            {pickPublic(
              {
                de: 'Wie oft aktualisiert sich der abonnierte Kalender?',
                en: 'How often does the subscribed calendar update?',
                fr: 'À quelle fréquence le calendrier abonné est-il mis à jour ?',
                pl: 'Jak często aktualizuje się subskrybowany kalendarz?',
              },
              pubLocale,
            )}
          </summary>
          <p class="mt-2 leading-relaxed">
            {pubLocale === 'fr' ? (
              <>
                Les flux sont régénérés automatiquement après chaque mise à jour des données.{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  Apple Calendrier &amp; Outlook
                </strong>{' '}
                récupèrent généralement les modifications toutes les quelques heures ;{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  Google Agenda
                </strong>{' '}
                actualise les flux environ une fois par jour. Vous pouvez masquer ou supprimer
                l’abonnement à tout moment dans votre application.
              </>
            ) : pubLocale === 'pl' ? (
              <>
                Kanały są automatycznie generowane na nowo po każdej aktualizacji danych.{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  Apple Calendar &amp; Outlook
                </strong>{' '}
                pobierają zmiany zazwyczaj co kilka godzin, a{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  Kalendarz Google
                </strong>{' '}
                odświeża subskrypcje mniej więcej raz dziennie. W każdej chwili możesz ukryć lub
                usunąć subskrypcję w swojej aplikacji.
              </>
            ) : pubLocale === 'en' ? (
              <>
                Feeds are regenerated automatically after every data update.{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  Apple Calendar &amp; Outlook
                </strong>{' '}
                usually refresh every few hours;{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  Google Calendar
                </strong>{' '}
                typically refreshes subscribed feeds about once a day. You can toggle or unsubscribe
                at any time in your calendar app.
              </>
            ) : (
              <>
                Die Feeds werden automatisch nach jeder Datenaktualisierung neu erzeugt.{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  Apple Kalender &amp; Outlook
                </strong>{' '}
                rufen Änderungen meist alle paar Stunden ab;{' '}
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                  Google Kalender
                </strong>{' '}
                aktualisiert abonnierte Feeds typischerweise ca. einmal täglich. Du kannst den
                abonnierten Kalender jederzeit in deiner Kalender-App ein-/ausblenden oder wieder
                entfernen.
              </>
            )}
          </p>
        </details>
      </div>
    </div>
  );
}
