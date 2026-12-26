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
import { getCurrentLocale } from '../lib/i18n.ts';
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

  const feedGroups: Array<{ key: CalendarFeedGroup; heading: string; feeds: CalendarFeedDefinition[] }> =
    ACTIVE_BRAND.id === 'sugarpush'
      ? [
          {
            key: 'wsdc',
            heading: locale === 'en' ? 'WSDC Festivals' : 'WSDC-Festivals',
            feeds: CALENDAR_FEEDS.filter((f) => f.group === 'wsdc'),
          },
          {
            key: 'community',
            heading: locale === 'en' ? 'Pro Events & Socials' : 'Pro-Events & Socials',
            feeds: CALENDAR_FEEDS.filter((f) => f.group === 'community'),
          },
        ]
      : [
          {
            key: 'region',
            heading:
              locale === 'en'
                ? 'Hannover Region & Surroundings (≤ 175 km)'
                : 'Region Hannover & Umgebung (≤ 175 km)',
            feeds: CALENDAR_FEEDS.filter((f) => f.group === 'region'),
          },
          {
            key: 'overregional',
            heading: locale === 'en' ? 'Overregional & Festivals' : 'Überregional & Festivals',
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
                  {locale === 'en' ? 'Recommended' : 'Empfohlen'}
                </span>
              )}
            </div>
            <p class="text-xs text-wcsNavy-600 dark:text-slate-400 leading-relaxed">
              {getCalendarFeedDescription(feed, locale)}
            </p>
          </div>
          <span class="shrink-0 inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300">
            {count}{' '}
            {locale === 'en'
              ? count === 1
                ? 'event'
                : 'events'
              : count === 1
                ? 'Termin'
                : 'Termine'}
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
            <span>{locale === 'en' ? 'Google Calendar ↗' : 'Google Kalender ↗'}</span>
          </a>

          <button
            type="button"
            onClick={() => handleCopyUrl(feed)}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 transition-colors cursor-pointer"
          >
            <span>
              {isCopied
                ? locale === 'en'
                  ? '✓ URL copied'
                  : '✓ URL kopiert'
                : locale === 'en'
                  ? 'Copy URL'
                  : 'URL kopieren'}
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
              {locale === 'en' ? 'iCal / webcal:// Calendar Feeds' : 'iCal / webcal:// Abo-Feeds'}
            </span>
            <h3
              id="calendar-subscribe-modal-title"
              class="text-lg sm:text-xl font-extrabold text-wcsNavy-900 dark:text-white"
            >
              {locale === 'en' ? 'Subscribe to calendar' : 'Kalender abonnieren'}
            </h3>
            <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
              {locale === 'en'
                ? 'Subscribe to a feed – new and updated West Coast Swing events appear automatically as a separate calendar in Apple Calendar, Google Calendar, or Outlook.'
                : 'Abonniere einen passenden Feed – neue und geänderte West-Coast-Swing-Termine erscheinen automatisch als eigener Kalender in Apple, Google oder Outlook.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'en' ? 'Close' : 'Schließen'}
            class="shrink-0 p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {dynamicFeedInfo && (
          <div class="space-y-2.5">
            <h4 class="text-xs font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
              {locale === 'en' ? 'Your current filter (Live)' : 'Deine aktuelle Auswahl (Live)'}
            </h4>
            <div
              data-feed-id="dynamic"
              class="rounded-2xl p-3.5 sm:p-4 border bg-wcsPink-500/5 dark:bg-wcsPink-500/10 border-wcsPink-500/40 dark:border-wcsPink-500/40"
            >
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <h4 class="text-sm font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                      {locale === 'en'
                        ? 'Subscribe to current selection'
                        : 'Aktuelle Filterauswahl abonnieren'}
                    </h4>
                    <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 border border-wcsPink-500/30">
                      {locale === 'en' ? 'Live' : 'Live'}
                    </span>
                  </div>
                  <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    {dynamicFeedInfo.desc.summaryLabel}
                  </p>
                </div>
                <span class="shrink-0 inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300">
                  {dynamicFeedInfo.count}{' '}
                  {locale === 'en'
                    ? dynamicFeedInfo.count === 1
                      ? 'event'
                      : 'events'
                    : dynamicFeedInfo.count === 1
                      ? 'Termin'
                      : 'Termine'}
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
                  <span>{locale === 'en' ? 'Google Calendar ↗' : 'Google Kalender ↗'}</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleCopyDynamicUrl(dynamicFeedInfo.urls.httpsUrl)}
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 transition-colors cursor-pointer"
                >
                  <span>
                    {copiedFeedId === 'dynamic'
                      ? locale === 'en'
                        ? '✓ URL copied'
                        : '✓ URL kopiert'
                      : locale === 'en'
                        ? 'Copy URL'
                        : 'URL kopieren'}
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
            {locale === 'en'
              ? 'How often does the subscribed calendar update?'
              : 'Wie oft aktualisiert sich der abonnierte Kalender?'}
          </summary>
          <p class="mt-2 leading-relaxed">
            {locale === 'en' ? (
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
