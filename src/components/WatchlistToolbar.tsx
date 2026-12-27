import { useEffect, useRef, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { downloadMultiEventIcs, isSchedulableForCalendarFeed } from '../lib/calendarFeeds.ts';
import { getCurrentPublicLocale, pickPublic } from '../lib/i18n.ts';
import type { WcsEvent } from '../lib/types.ts';
import {
  buildWatchlistShareUrl,
  buildWatchlistShortShareUrl,
  createSharedWatchlistCode,
  type WatchlistViewMode,
} from '../lib/watchlist.ts';

interface WatchlistToolbarProps {
  mode: WatchlistViewMode;
  events: readonly WcsEvent[];
  missingCount: number;
  ownSavedIdSet: ReadonlySet<string>;
  sharedLoading?: boolean;
  sharedError?: string | null;
  sharePathname?: string;
  shareView?: 'list' | 'timeline' | 'calendar' | 'map';
  plannerHref?: string;
  onImportShared: () => number;
  onClearMine: () => void;
  onExitWatchlist: () => void;
  onSwitchToMine?: () => void;
  onShareWhatsApp?: () => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback unten
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand && document.execCommand('copy');
    document.body.removeChild(ta);
    return Boolean(ok);
  } catch {
    return false;
  }
}

export function WatchlistToolbar({
  mode,
  events,
  missingCount,
  ownSavedIdSet,
  sharedLoading = false,
  sharedError = null,
  sharePathname = '/planer/',
  shareView = 'timeline',
  plannerHref,
  onImportShared,
  onClearMine,
  onExitWatchlist,
  onSwitchToMine,
  onShareWhatsApp,
}: WatchlistToolbarProps) {
  const pubLocale = getCurrentPublicLocale();
  const [shareCopied, setShareCopied] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [icsFeedback, setIcsFeedback] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setConfirmClear(false);
    setImportedCount(null);
    setIcsFeedback(null);
  }, [mode, events.length]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (mode === 'off') return null;

  const schedulableCount = events.filter((ev) => isSchedulableForCalendarFeed(ev)).length;
  const unschedulableCount = Math.max(0, events.length - schedulableCount);
  const unownedSharedCount =
    mode === 'shared' ? events.filter((ev) => !ownSavedIdSet.has(ev.id)).length : 0;

  const handleShareList = async () => {
    const ids = events.map((ev) => ev.id);
    if (ids.length === 0 || isSharing) return;
    setIsSharing(true);
    let shareUrl: string;
    let isShortLink = false;
    try {
      const code = await createSharedWatchlistCode(ids);
      if (code) {
        shareUrl = buildWatchlistShortShareUrl(code, {
          pathname: sharePathname,
          view: shareView,
        });
        isShortLink = true;
      } else {
        shareUrl = buildWatchlistShareUrl(ids, {
          pathname: sharePathname,
          view: shareView,
        });
      }
    } finally {
      setIsSharing(false);
    }
    const isCoarse =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(hover: none)').matches);

    if (isCoarse && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: pickPublic(
            {
              de: `Mein WCS-Jahr – Merkliste (${ACTIVE_BRAND.domain})`,
              en: `My WCS Year – Watchlist (${ACTIVE_BRAND.domain})`,
              fr: `Mon année WCS – Favoris (${ACTIVE_BRAND.domain})`,
              pl: `Mój rok WCS – Zapisane (${ACTIVE_BRAND.domain})`,
            },
            pubLocale,
          ),
          text: pickPublic(
            {
              de: `Meine West Coast Swing Merkliste (${ids.length} ${ids.length === 1 ? 'Termin' : 'Termine'})`,
              en: `My West Coast Swing watchlist (${ids.length} ${ids.length === 1 ? 'event' : 'events'})`,
              fr: `Mes favoris West Coast Swing (${ids.length} ${ids.length === 1 ? 'événement' : 'événements'})`,
              pl: `Moje zapisane wydarzenia West Coast Swing (${ids.length})`,
            },
            pubLocale,
          ),
          url: shareUrl,
        });
        trackUmamiEvent('Merkliste: Teilen', {
          methode: 'share',
          anzahl: ids.length,
          kurzlink: isShortLink ? 'ja' : 'nein',
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    const copied = await copyTextToClipboard(shareUrl);
    if (copied) {
      setShareCopied(true);
      trackUmamiEvent('Merkliste: Teilen', {
        methode: 'clipboard',
        anzahl: ids.length,
        kurzlink: isShortLink ? 'ja' : 'nein',
      });
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setShareCopied(false);
        timerRef.current = null;
      }, 2400);
    }
  };

  const handleExportIcs = () => {
    if (schedulableCount === 0) return;
    const filename = mode === 'shared' ? 'wcs-merkliste.ics' : 'mein-wcs-jahr.ics';
    const result = downloadMultiEventIcs(events, filename, {
      calendarName:
        mode === 'shared'
          ? pickPublic(
              {
                de: `Geteilte WCS-Merkliste (${ACTIVE_BRAND.domain})`,
                en: `Shared WCS Watchlist (${ACTIVE_BRAND.domain})`,
                fr: `Favoris WCS partagés (${ACTIVE_BRAND.domain})`,
                pl: `Udostępnione wydarzenia WCS (${ACTIVE_BRAND.domain})`,
              },
              pubLocale,
            )
          : pickPublic(
              {
                de: `Mein WCS-Jahr (${ACTIVE_BRAND.domain})`,
                en: `My WCS Year (${ACTIVE_BRAND.domain})`,
                fr: `Mon année WCS (${ACTIVE_BRAND.domain})`,
                pl: `Mój rok WCS (${ACTIVE_BRAND.domain})`,
              },
              pubLocale,
            ),
    });
    trackUmamiEvent('Merkliste: ICS-Export', {
      modus: mode,
      anzahl: result.exportedCount,
    });
    setIcsFeedback(
      result.skippedCount > 0
        ? pickPublic(
            {
              de: `${result.exportedCount} exportiert (${result.skippedCount} ohne festen Termin übersprungen)`,
              en: `${result.exportedCount} exported (${result.skippedCount} without fixed date skipped)`,
              fr: `${result.exportedCount} exporté(s) (${result.skippedCount} sans date fixe ignoré(s))`,
              pl: `Wyeksportowano: ${result.exportedCount} (pominięto bez stałej daty: ${result.skippedCount})`,
            },
            pubLocale,
          )
        : pickPublic(
            {
              de: `${result.exportedCount} ${result.exportedCount === 1 ? 'Termin' : 'Termine'} exportiert`,
              en: `${result.exportedCount} ${result.exportedCount === 1 ? 'event' : 'events'} exported`,
              fr: `${result.exportedCount} ${result.exportedCount === 1 ? 'événement exporté' : 'événements exportés'}`,
              pl: `Wyeksportowano wydarzenia: ${result.exportedCount}`,
            },
            pubLocale,
          ),
    );
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setIcsFeedback(null);
      timerRef.current = null;
    }, 3200);
  };

  const handleImport = () => {
    const added = onImportShared();
    setImportedCount(added);
    trackUmamiEvent('Merkliste: Uebernehmen', { neu: added, gesamt: events.length });
  };

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    onClearMine();
    trackUmamiEvent('Merkliste: Leeren');
  };

  return (
    <div
      id="watchlist-toolbar"
      data-watchlist-mode={mode}
      class={`rounded-2xl border px-4 py-3 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 ${
        mode === 'shared'
          ? 'bg-violet-500/10 dark:bg-violet-500/12 border-violet-500/35 dark:border-violet-400/35'
          : 'bg-amber-500/10 dark:bg-amber-400/10 border-amber-500/35 dark:border-amber-400/30'
      }`}
    >
      <div class="space-y-0.5 min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span
            class={`inline-flex items-center gap-1 text-xs sm:text-sm font-extrabold ${
              mode === 'shared'
                ? 'text-violet-900 dark:text-violet-200'
                : 'text-amber-900 dark:text-amber-200'
            }`}
          >
            <span aria-hidden="true">★</span>
            <span>
              {mode === 'shared'
                ? pickPublic(
                    {
                      de: `Geteilte Merkliste (${events.length} ${events.length === 1 ? 'Termin' : 'Termine'})`,
                      en: `Shared watchlist (${events.length} ${events.length === 1 ? 'event' : 'events'})`,
                      fr: `Favoris partagés (${events.length} ${events.length === 1 ? 'événement' : 'événements'})`,
                      pl: `Udostępnione wydarzenia (${events.length})`,
                    },
                    pubLocale,
                  )
                : pickPublic(
                    {
                      de: `Mein WCS-Jahr · Merkliste (${events.length} ${events.length === 1 ? 'Termin' : 'Termine'})`,
                      en: `My WCS Year · Watchlist (${events.length} ${events.length === 1 ? 'event' : 'events'})`,
                      fr: `Mon année WCS · Favoris (${events.length} ${events.length === 1 ? 'événement' : 'événements'})`,
                      pl: `Mój rok WCS · Zapisane (${events.length})`,
                    },
                    pubLocale,
                  )}
            </span>
          </span>
          {missingCount > 0 && (
            <span class="text-[11px] font-semibold text-wcsNavy-600 dark:text-slate-300">
              {pickPublic(
                {
                  de: `· ${missingCount} ${missingCount === 1 ? 'vergangener Termin' : 'vergangene Termine'} nicht mehr aktiv`,
                  en: `· ${missingCount} past ${missingCount === 1 ? 'event' : 'events'} no longer active`,
                  fr: `· ${missingCount} ${missingCount === 1 ? 'événement passé n’est' : 'événements passés ne sont'} plus actif(s)`,
                  pl: `· ${missingCount} minionych wydarzeń już nieaktywnych`,
                },
                pubLocale,
              )}
            </span>
          )}
        </div>
        <p class="text-[11px] sm:text-xs text-wcsNavy-700 dark:text-slate-300">
          {mode === 'shared'
            ? sharedLoading
              ? pickPublic(
                  {
                    de: 'Geteilte Merkliste wird geladen…',
                    en: 'Loading shared watchlist…',
                    fr: 'Chargement des favoris partagés…',
                    pl: 'Wczytywanie udostępnionych wydarzeń…',
                  },
                  pubLocale,
                )
              : sharedError
                ? sharedError
                : importedCount !== null
                  ? importedCount === 0
                    ? pickPublic(
                        {
                          de: 'Alle Termine waren bereits in deiner Merkliste.',
                          en: 'All events were already in your watchlist.',
                          fr: 'Tous les événements étaient déjà dans vos favoris.',
                          pl: 'Wszystkie wydarzenia były już na Twojej liście.',
                        },
                        pubLocale,
                      )
                    : pickPublic(
                        {
                          de: `${importedCount} neue ${importedCount === 1 ? 'Termin' : 'Termine'} in deine Merkliste übernommen.`,
                          en: `${importedCount} new ${importedCount === 1 ? 'event' : 'events'} added to your watchlist.`,
                          fr: `${importedCount} nouvel/nouveaux événement(s) ajouté(s) à vos favoris.`,
                          pl: `Dodano nowe wydarzenia do listy: ${importedCount}.`,
                        },
                        pubLocale,
                      )
                  : pickPublic(
                      {
                        de: 'Du siehst eine geteilte Auswahl – deine eigene lokale Merkliste bleibt unverändert.',
                        en: 'You are viewing a shared selection – your own local watchlist remains unchanged.',
                        fr: 'Vous consultez une sélection partagée — vos propres favoris locaux restent inchangés.',
                        pl: 'Przeglądasz udostępniony wybór — Twoja własna lokalna lista pozostaje bez zmian.',
                      },
                      pubLocale,
                    )
            : events.length === 0
              ? pickPublic(
                  {
                    de: 'Noch keine Termine gemerkt. Klicke auf „★ Merken“ bei beliebigen Events, um dein WCS-Jahr zusammenzustellen.',
                    en: 'No saved events yet. Click “☆ Save” on any event to build your WCS year.',
                    fr: 'Aucun événement enregistré pour l’instant. Cliquez sur « ☆ Enregistrer » pour composer votre année WCS.',
                    pl: 'Brak zapisanych wydarzeń. Kliknij „☆ Zapisz” przy dowolnym wydarzeniu, aby zaplanować swój rok WCS.',
                  },
                  pubLocale,
                )
              : pickPublic(
                  {
                    de: 'Zeigt alle gemerkten Termine über alle Regionen hinweg – inkl. Überschneidungs-Check in der Timeline.',
                    en: 'Shows all saved events across all regions – including overlap checks in the timeline.',
                    fr: 'Affiche tous vos favoris dans toutes les régions — avec détection des chevauchements dans la frise.',
                    pl: 'Pokazuje wszystkie zapisane wydarzenia ze wszystkich regionów — wraz ze sprawdzaniem kolizji na osi czasu.',
                  },
                  pubLocale,
                )}
          {icsFeedback && (
            <span class="ml-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              · ✓ {icsFeedback}
            </span>
          )}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 shrink-0">
        {mode === 'shared' ? (
          <>
            {unownedSharedCount > 0 ? (
              <button
                type="button"
                id="watchlist-import-btn"
                onClick={handleImport}
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-xs transition-colors cursor-pointer"
              >
                <span>
                  {pickPublic(
                    {
                      de: 'In meine Merkliste übernehmen',
                      en: 'Add to my watchlist',
                      fr: 'Ajouter à mes favoris',
                      pl: 'Dodaj do mojej listy',
                    },
                    pubLocale,
                  )}
                </span>
              </button>
            ) : (
              events.length > 0 && (
                <button
                  type="button"
                  id="watchlist-switch-mine-btn"
                  onClick={() => onSwitchToMine?.()}
                  class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <span>
                    {pickPublic(
                      {
                        de: '✓ In meiner Merkliste öffnen',
                        en: '✓ Open in my watchlist',
                        fr: '✓ Ouvrir dans mes favoris',
                        pl: '✓ Otwórz na mojej liście',
                      },
                      pubLocale,
                    )}
                  </span>
                </button>
              )
            )}
          </>
        ) : (
          events.length > 0 && (
            <>
              {onShareWhatsApp && (
                <button
                  type="button"
                  id="watchlist-whatsapp-btn"
                  onClick={onShareWhatsApp}
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <svg
                    class="w-3.5 h-3.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M8.625 9.75a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 0 1 .778-.332 48.294 48.294 0 0 0 5.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z"
                    />
                  </svg>
                  <span>WhatsApp</span>
                </button>
              )}
              <button
                type="button"
                id="watchlist-share-btn"
                disabled={isSharing}
                onClick={handleShareList}
                class={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
                  shareCopied
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-800 dark:text-emerald-200'
                    : 'bg-wcsPink-500 hover:bg-wcsPink-600 border-wcsPink-500 text-white shadow-xs'
                }`}
              >
                <span>
                  {isSharing
                    ? pickPublic(
                        {
                          de: 'Link wird erstellt…',
                          en: 'Creating link…',
                          fr: 'Création du lien…',
                          pl: 'Tworzenie linku…',
                        },
                        pubLocale,
                      )
                    : shareCopied
                      ? pickPublic(
                          {
                            de: '✓ Link kopiert',
                            en: '✓ Link copied',
                            fr: '✓ Lien copié',
                            pl: '✓ Skopiowano link',
                          },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: 'Merkliste teilen',
                            en: 'Share watchlist',
                            fr: 'Partager',
                            pl: 'Udostępnij listę',
                          },
                          pubLocale,
                        )}
                </span>
              </button>
            </>
          )
        )}

        {events.length > 0 && (
          <button
            type="button"
            id="watchlist-export-ics-btn"
            disabled={schedulableCount === 0}
            title={
              schedulableCount === 0
                ? pickPublic(
                    {
                      de: 'Keine datierten Termine für den Kalender-Export vorhanden',
                      en: 'No dated events available for calendar export',
                      fr: 'Aucun événement daté disponible pour l’export calendrier',
                      pl: 'Brak wydarzeń z datą do eksportu do kalendarza',
                    },
                    pubLocale,
                  )
                : unschedulableCount > 0
                  ? pickPublic(
                      {
                        de: `${schedulableCount} terminierbare Events als .ics exportieren (${unschedulableCount} ohne festen Termin werden übersprungen)`,
                        en: `Export ${schedulableCount} schedulable events as .ics (${unschedulableCount} without fixed date will be skipped)`,
                        fr: `Exporter ${schedulableCount} événement(s) en .ics (${unschedulableCount} sans date fixe seront ignorés)`,
                        pl: `Eksportuj ${schedulableCount} wydarzeń do .ics (${unschedulableCount} bez stałej daty zostanie pominiętych)`,
                      },
                      pubLocale,
                    )
                  : pickPublic(
                      {
                        de: 'Alle gemerkten Termine als einzelne .ics-Datei herunterladen',
                        en: 'Download all saved events as a single .ics file',
                        fr: 'Télécharger tous les favoris dans un seul fichier .ics',
                        pl: 'Pobierz wszystkie zapisane wydarzenia jako jeden plik .ics',
                      },
                      pubLocale,
                    )
            }
            onClick={handleExportIcs}
            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <span>
              {pickPublic(
                {
                  de: 'Als .ics exportieren',
                  en: 'Export as .ics',
                  fr: 'Exporter en .ics',
                  pl: 'Eksportuj .ics',
                },
                pubLocale,
              )}
            </span>
          </button>
        )}

        {mode === 'mine' && plannerHref && events.length > 0 && (
          <a
            id="watchlist-open-planner-link"
            href={plannerHref}
            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-300 dark:border-slate-600 text-wcsPink-600 dark:text-wcsPink-400 hover:border-wcsPink-500 transition-colors"
          >
            <span>
              {pickPublic(
                {
                  de: 'Im Event-Planer ↗',
                  en: 'In Event Planner ↗',
                  fr: 'Dans le planificateur ↗',
                  pl: 'W planerze wydarzeń ↗',
                },
                pubLocale,
              )}
            </span>
          </a>
        )}

        {mode === 'mine' && events.length > 0 && (
          <button
            type="button"
            id="watchlist-clear-btn"
            onClick={handleClear}
            class={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              confirmClear
                ? 'bg-red-600 hover:bg-red-700 border-red-600 text-white'
                : 'bg-wcsNavy-50 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-600 dark:text-slate-300 hover:border-red-500 hover:text-red-600 dark:hover:text-red-400'
            }`}
          >
            <span>
              {confirmClear
                ? pickPublic(
                    {
                      de: 'Wirklich leeren?',
                      en: 'Really clear?',
                      fr: 'Vraiment vider ?',
                      pl: 'Na pewno wyczyścić?',
                    },
                    pubLocale,
                  )
                : pickPublic(
                    { de: 'Leeren', en: 'Clear', fr: 'Vider', pl: 'Wyczyść' },
                    pubLocale,
                  )}
            </span>
          </button>
        )}

        <button
          type="button"
          id="watchlist-exit-btn"
          onClick={onExitWatchlist}
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
        >
          <span>
            {pickPublic(
              {
                de: 'Alle Events',
                en: 'All events',
                fr: 'Tous les événements',
                pl: 'Wszystkie wydarzenia',
              },
              pubLocale,
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
