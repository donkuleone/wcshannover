import { useEffect, useMemo, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { getCurrentPublicLocale, pickPublic } from '../lib/i18n.ts';
import type { WcsEvent } from '../lib/types.ts';
import {
  buildDigestFooterUrl,
  formatWhatsAppDigest,
  getDigestMaxItems,
  resolveDigestWindow,
  selectDigestEvents,
  type DigestMode,
} from '../lib/weekendDigest.ts';

export type DigestSource = 'filter' | 'watchlist';

interface WeekendDigestModalProps {
  open: boolean;
  onClose: () => void;
  events: readonly WcsEvent[];
  /** Optional saved/watchlist events to enable the "★ Favoriten" source switch. */
  watchlistEvents?: readonly WcsEvent[];
  /** Preferred source when opening the modal. Defaults to 'filter'. */
  defaultSource?: DigestSource;
  /** Currently selected city key (e.g. 'hannover', 'berlin', or 'all'). */
  city?: string;
  /** Currently selected home/reference city key for radius filters (e.g. 'hannover', 'berlin'). */
  homeCity?: string;
  /** Optional human-readable area label for the digest header. */
  areaLabel?: string;
  /** Calm 1-line summary of the active page filter (e.g. "Ohne Kurse"). */
  filterSummary?: string;
  /** Optional Hannover-only explainer video callback rendered as a calm pill in the header. */
  onOpenVideoGuide?: () => void;
  /** Optional duration stamp for the explainer video pill (e.g. "1:26"). */
  videoGuideDuration?: string;
}

const MODE_OPTIONS: ReadonlyArray<{
  key: DigestMode;
  labelDe: string;
  labelEn: string;
  labelFr: string;
  labelPl: string;
  id: string;
  watchlistOnly?: boolean;
}> = [
  { key: 'all', labelDe: 'Alle', labelEn: 'All', labelFr: 'Tous', labelPl: 'Wszystkie', id: 'digest-mode-all', watchlistOnly: true },
  { key: 'weekend', labelDe: 'WE', labelEn: 'WE', labelFr: 'WE', labelPl: 'WE', id: 'digest-mode-weekend' },
  { key: 'next7days', labelDe: '7 T.', labelEn: '7d', labelFr: '7 j', labelPl: '7 d', id: 'digest-mode-next7days' },
  { key: 'next14days', labelDe: '14 T.', labelEn: '14d', labelFr: '14 j', labelPl: '14 d', id: 'digest-mode-next14days' },
  { key: 'next30days', labelDe: '30 T.', labelEn: '30d', labelFr: '30 j', labelPl: '30 d', id: 'digest-mode-next30days' },
];

export function WeekendDigestModal({
  open,
  onClose,
  events,
  watchlistEvents = [],
  defaultSource = 'filter',
  city,
  homeCity,
  areaLabel,
  filterSummary,
  onOpenVideoGuide,
  videoGuideDuration = '1:26',
}: WeekendDigestModalProps) {
  const pubLocale = getCurrentPublicLocale();
  const hasWatchlist = watchlistEvents.length > 0;
  const resolveInitialSource = (): DigestSource =>
    defaultSource === 'watchlist' && hasWatchlist ? 'watchlist' : 'filter';
  const [source, setSource] = useState<DigestSource>(resolveInitialSource);
  const [mode, setMode] = useState<DigestMode>(() =>
    resolveInitialSource() === 'watchlist' ? 'all' : 'next7days',
  );
  const [includeEventLinks, setIncludeEventLinks] = useState(false);
  const [includeIntroLine, setIncludeIntroLine] = useState(true);
  const [customText, setCustomText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  // Sync source & sensible default timeframe whenever the modal opens
  useEffect(() => {
    if (!open) return;
    const nextSource = resolveInitialSource();
    setSource(nextSource);
    if (nextSource === 'watchlist') {
      setMode('all');
    } else {
      const candidates: DigestMode[] = ['next7days', 'next14days', 'next30days'];
      const now = new Date();
      let picked: DigestMode = 'next7days';
      if (events.length > 0) {
        for (const cand of candidates) {
          const win = resolveDigestWindow(now, cand);
          const sel = selectDigestEvents(events, win, {
            maxItems: getDigestMaxItems(cand),
            locale: pubLocale,
            brand: ACTIVE_BRAND,
          });
          if (sel.shownCount > 0) {
            picked = cand;
            break;
          }
        }
      }
      setMode(picked);
    }
    setCustomText(null);
    setCopied(false);
  }, [open, defaultSource, hasWatchlist, events, pubLocale]);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const isWatchlistSource = source === 'watchlist' && hasWatchlist;
  const activeEvents = isWatchlistSource ? watchlistEvents : events;
  const maxItems = getDigestMaxItems(mode);
  const digestWindow = useMemo(() => resolveDigestWindow(new Date(), mode), [mode, open]);

  const selection = useMemo(
    () =>
      selectDigestEvents(activeEvents, digestWindow, {
        maxItems,
        locale: pubLocale,
        brand: ACTIVE_BRAND,
      }),
    [activeEvents, digestWindow, maxItems, pubLocale],
  );

  const footerUrl = useMemo(
    () =>
      isWatchlistSource
        ? buildDigestFooterUrl(ACTIVE_BRAND, pubLocale, {
            savedIds: watchlistEvents.map((ev) => ev.id),
          })
        : buildDigestFooterUrl(ACTIVE_BRAND, pubLocale, {
            city,
            homeCity,
            currentUrl: typeof window !== 'undefined' ? window.location.href : undefined,
          }),
    [isWatchlistSource, watchlistEvents, city, homeCity, pubLocale, open],
  );

  const introLine = isWatchlistSource && includeIntroLine
    ? pickPublic(
        {
          de: 'Hey! Das sind meine vorgemerkten WCS-Termine – wer ist dabei? ✨',
          en: 'Hey! Here are the WCS events I saved – wanna join? ✨',
          fr: 'Salut ! Voici les événements WCS que j’ai enregistrés – qui vient ? ✨',
          pl: 'Hej! Oto wydarzenia WCS, które zapisałem/am – kto dołączy? ✨',
        },
        pubLocale,
      )
    : undefined;

  const generatedText = useMemo(
    () =>
      formatWhatsAppDigest(selection, {
        locale: pubLocale,
        brand: ACTIVE_BRAND,
        footerUrl,
        areaLabel,
        includeEventLinks,
        isWatchlist: isWatchlistSource,
        introLine,
      }),
    [selection, pubLocale, footerUrl, areaLabel, includeEventLinks, isWatchlistSource, introLine],
  );

  const displayText = customText ?? generatedText;

  // Reset manual edits when regenerating with different options
  useEffect(() => {
    setCustomText(null);
    setCopied(false);
  }, [source, mode, includeEventLinks, includeIntroLine, open]);

  if (!open) return null;

  const handleSourceChange = (next: DigestSource) => {
    if (next === source) return;
    setSource(next);
    setMode(next === 'watchlist' ? 'all' : mode === 'all' ? 'next7days' : mode);
  };

  const handleCopy = async () => {
    if (!displayText.trim()) return;
    try {
      await navigator.clipboard.writeText(displayText);
      setCopied(true);
      trackUmamiEvent('WhatsApp-Digest kopiert', {
        brand: ACTIVE_BRAND.id,
        source: isWatchlistSource ? 'watchlist' : 'filter',
        mode,
        count: selection.shownCount,
        method: 'clipboard',
      });
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleShare = async () => {
    if (!displayText.trim() || !canNativeShare) return;
    try {
      await navigator.share({ text: displayText });
      trackUmamiEvent('WhatsApp-Digest kopiert', {
        brand: ACTIVE_BRAND.id,
        source: isWatchlistSource ? 'watchlist' : 'filter',
        mode,
        count: selection.shownCount,
        method: 'share',
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const isEmpty = selection.shownCount === 0;
  const nextExpandMode: DigestMode | null =
    mode === 'weekend'
      ? 'next7days'
      : mode === 'next7days'
        ? 'next14days'
        : mode === 'next14days'
          ? 'next30days'
          : null;

  return (
    <div
      id="whatsapp-digest-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-digest-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div class="w-full max-w-lg rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div class="px-5 py-4 border-b border-wcsNavy-200 dark:border-slate-700 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3
              id="whatsapp-digest-modal-title"
              class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white flex items-center gap-2"
            >
              <span>
                {pickPublic(
                  {
                    de: 'Nachricht für WhatsApp',
                    en: 'Message for WhatsApp',
                    fr: 'Message pour WhatsApp',
                    pl: 'Wiadomość na WhatsApp',
                  },
                  pubLocale,
                )}
              </span>
            </h3>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
              <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                {isWatchlistSource
                  ? pickPublic(
                      {
                        de: `Basis: Meine Favoriten (${watchlistEvents.length})`,
                        en: `Based on your saved favorites (${watchlistEvents.length})`,
                        fr: `Basé sur vos favoris (${watchlistEvents.length})`,
                        pl: `Na podstawie zapisanych ulubionych (${watchlistEvents.length})`,
                      },
                      pubLocale,
                    )
                  : filterSummary
                    ? pickPublic(
                        {
                          de: `Basis: Aktueller Seitenfilter (${filterSummary})`,
                          en: `Based on active page filter (${filterSummary})`,
                          fr: `Basé sur le filtre actif (${filterSummary})`,
                          pl: `Na podstawie aktywnego filtra (${filterSummary})`,
                        },
                        pubLocale,
                      )
                    : pickPublic(
                        {
                          de: 'Basis: Deine aktuell gefilterte Ergebnisliste.',
                          en: 'Based on your active page filter.',
                          fr: 'Basé sur votre filtre actif.',
                          pl: 'Na podstawie aktywnego filtra strony.',
                        },
                        pubLocale,
                      )}
              </p>
              {onOpenVideoGuide && (
                <button
                  type="button"
                  id="digest-open-video-guide"
                  onClick={() => {
                    trackUmamiEvent('Teaser-Video öffnen', { position: 'WhatsApp-Modal' });
                    onClose();
                    onOpenVideoGuide();
                  }}
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                >
                  <svg class="w-2.5 h-2.5 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 5.14v14l11-7-11-7Z" />
                  </svg>
                  <span>
                    {pickPublic(
                      {
                        de: `Kurz-Erklärung (${videoGuideDuration})`,
                        en: `Quick guide (${videoGuideDuration})`,
                        fr: `Guide rapide (${videoGuideDuration})`,
                        pl: `Krótki przewodnik (${videoGuideDuration})`,
                      },
                      pubLocale,
                    )}
                  </span>
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickPublic(
              {
                de: 'WhatsApp-Nachricht schließen',
                en: 'Close WhatsApp digest',
                fr: 'Fermer le message WhatsApp',
                pl: 'Zamknij wiadomość WhatsApp',
              },
              pubLocale,
            )}
            class="p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div class="p-5 space-y-4 overflow-y-auto">
          {/* Lightweight source switch when user has saved favorites */}
          {hasWatchlist && (
            <div
              class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-xs"
              role="group"
              aria-label={pickPublic(
                {
                  de: 'Quelle wählen',
                  en: 'Choose event source',
                  fr: 'Choisir la source',
                  pl: 'Wybierz źródło wydarzeń',
                },
                pubLocale,
              )}
            >
              <button
                type="button"
                id="digest-source-filter"
                aria-pressed={!isWatchlistSource}
                onClick={() => handleSourceChange('filter')}
                class={`px-2.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                  !isWatchlistSource
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:text-wcsNavy-950 dark:hover:text-white'
                }`}
              >
                {pickPublic(
                  {
                    de: 'Aktueller Filter',
                    en: 'Current filter',
                    fr: 'Filtre actuel',
                    pl: 'Bieżący filtr',
                  },
                  pubLocale,
                )}
              </button>
              <button
                type="button"
                id="digest-source-watchlist"
                aria-pressed={isWatchlistSource}
                onClick={() => handleSourceChange('watchlist')}
                class={`px-2.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                  isWatchlistSource
                    ? 'bg-amber-500 text-wcsNavy-950 shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:text-wcsNavy-950 dark:hover:text-white'
                }`}
              >
                {pickPublic(
                  {
                    de: `★ Favoriten (${watchlistEvents.length})`,
                    en: `★ Favorites (${watchlistEvents.length})`,
                    fr: `★ Favoris (${watchlistEvents.length})`,
                    pl: `★ Ulubione (${watchlistEvents.length})`,
                  },
                  pubLocale,
                )}
              </button>
            </div>
          )}

          {/* Compact 1-line period pills + dynamic limit count */}
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="inline-flex p-1 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-xs gap-0.5">
              {MODE_OPTIONS.filter((opt) => !opt.watchlistOnly || isWatchlistSource).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  id={opt.id}
                  aria-pressed={mode === opt.key}
                  onClick={() => setMode(opt.key)}
                  class={`px-2.5 sm:px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === opt.key
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-wcsNavy-700 dark:text-slate-300 hover:text-wcsNavy-950 dark:hover:text-white'
                  }`}
                >
                  {pickPublic(
                    { de: opt.labelDe, en: opt.labelEn, fr: opt.labelFr, pl: opt.labelPl },
                    pubLocale,
                  )}
                </button>
              ))}
            </div>
            <span
              id="digest-event-count"
              class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            >
              {selection.shownCount} / max. {maxItems}
            </span>
          </div>

          {/* Formatting options */}
          <div class="flex flex-wrap gap-x-5 gap-y-2 text-xs text-wcsNavy-800 dark:text-slate-200">
            <label class="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                id="digest-opt-links"
                checked={includeEventLinks}
                onChange={(e) => setIncludeEventLinks((e.target as HTMLInputElement).checked)}
                class="accent-emerald-600 rounded"
              />
              <span>
                {pickPublic(
                  {
                    de: 'Einzel-Links je Event',
                    en: 'Individual links per event',
                    fr: 'Liens individuels par événement',
                    pl: 'Osobne linki do wydarzeń',
                  },
                  pubLocale,
                )}
              </span>
            </label>
            {isWatchlistSource && (
              <label class="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="digest-opt-intro"
                  checked={includeIntroLine}
                  onChange={(e) => setIncludeIntroLine((e.target as HTMLInputElement).checked)}
                  class="accent-emerald-600 rounded"
                />
                <span>
                  {pickPublic(
                    {
                      de: 'Kurze Einladung oben („Wer ist dabei?“)',
                      en: 'Short invite line on top ("Wanna join?")',
                      fr: 'Courte accroche en haut (« Qui vient ? »)',
                      pl: 'Krótkie zaproszenie na górze („Kto dołączy?”)',
                    },
                    pubLocale,
                  )}
                </span>
              </label>
            )}
          </div>

          {isEmpty ? (
            <div class="rounded-2xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/70 border border-dashed border-wcsNavy-300 dark:border-slate-600 p-6 text-center space-y-3">
              <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  {
                    de: 'Keine Termine im gewählten Zeitraum für den aktuellen Filter.',
                    en: 'No events in this timeframe for your current filter.',
                    fr: 'Aucun événement sur cette période pour votre filtre actuel.',
                    pl: 'Brak wydarzeń w tym okresie dla bieżącego filtra.',
                  },
                  pubLocale,
                )}
              </p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                {pickPublic(
                  {
                    de: 'Erweitere den Zeitraum oder passe oben den Seitenfilter an.',
                    en: 'Expand the timeframe or close to adjust the page filter.',
                    fr: 'Élargissez la période ou fermez pour ajuster le filtre.',
                    pl: 'Wydłuż okres lub zamknij, aby zmienić filtr strony.',
                  },
                  pubLocale,
                )}
              </p>
              <div class="flex flex-wrap justify-center gap-2">
                {nextExpandMode && (
                  <button
                    type="button"
                    onClick={() => setMode(nextExpandMode)}
                    class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                  >
                    {nextExpandMode === 'next7days'
                      ? pickPublic(
                          {
                            de: 'Auf 7 Tage erweitern',
                            en: 'Expand to 7 days',
                            fr: 'Élargir à 7 jours',
                            pl: 'Rozszerz do 7 dni',
                          },
                          pubLocale,
                        )
                      : nextExpandMode === 'next14days'
                        ? pickPublic(
                            {
                              de: 'Auf 14 Tage erweitern',
                              en: 'Expand to 14 days',
                              fr: 'Élargir à 14 jours',
                              pl: 'Rozszerz do 14 dni',
                            },
                            pubLocale,
                          )
                        : pickPublic(
                            {
                              de: 'Auf 30 Tage erweitern',
                              en: 'Expand to 30 days',
                              fr: 'Élargir à 30 jours',
                              pl: 'Rozszerz do 30 dni',
                            },
                            pubLocale,
                          )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  class="px-3 py-1.5 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-600 text-xs font-bold text-wcsNavy-800 dark:text-slate-200 cursor-pointer"
                >
                  {pickPublic(
                    {
                      de: 'Seitenfilter anpassen',
                      en: 'Adjust page filter',
                      fr: 'Ajuster le filtre',
                      pl: 'Dostosuj filtr strony',
                    },
                    pubLocale,
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-xs text-wcsNavy-600 dark:text-slate-400">
                <label for="digest-preview-textarea">
                  {pickPublic(
                    {
                      de: 'Editierbare Vorschau',
                      en: 'Editable preview',
                      fr: 'Aperçu modifiable',
                      pl: 'Podgląd do edycji',
                    },
                    pubLocale,
                  )}
                </label>
                {customText !== null && (
                  <button
                    type="button"
                    onClick={() => setCustomText(null)}
                    class="underline hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
                  >
                    {pickPublic(
                      { de: 'Zurücksetzen', en: 'Reset', fr: 'Réinitialiser', pl: 'Resetuj' },
                      pubLocale,
                    )}
                  </button>
                )}
              </div>
              <textarea
                id="digest-preview-textarea"
                rows={11}
                value={displayText}
                onInput={(e) => setCustomText((e.target as HTMLTextAreaElement).value)}
                class="w-full rounded-2xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-3 text-xs font-mono leading-relaxed text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 resize-y"
              />
              <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                {includeEventLinks
                  ? pickPublic(
                      {
                        de: 'Hinweis: WhatsApp zeigt eine Vorschau für den ersten Event-Link statt der Übersicht.',
                        en: 'Heads up: WhatsApp previews the first event link instead of the overview page.',
                        fr: 'Astuce : WhatsApp affiche un aperçu du premier lien d’événement au lieu de la vue d’ensemble.',
                        pl: 'Uwaga: WhatsApp wyświetli podgląd pierwszego linku do wydarzenia zamiast strony głównej.',
                      },
                      pubLocale,
                    )
                  : pickPublic(
                      {
                        de: 'Nur 1 Link am Ende → saubere OG-Vorschau in WhatsApp.',
                        en: 'Only 1 link at the end so WhatsApp renders a clean preview card.',
                        fr: 'Un seul lien à la fin → aperçu WhatsApp propre.',
                        pl: 'Tylko 1 link na końcu → czysty podgląd w WhatsApp.',
                      },
                      pubLocale,
                    )}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div class="px-5 py-3.5 border-t border-wcsNavy-200 dark:border-slate-700 flex flex-wrap items-center justify-end gap-2 bg-wcsNavy-50 dark:bg-wcsNavy-800">
          {canNativeShare && (
            <button
              type="button"
              id="digest-share-btn"
              disabled={isEmpty}
              onClick={handleShare}
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 hover:border-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <span>
                {pickPublic(
                  {
                    de: 'Direkt teilen',
                    en: 'Share directly',
                    fr: 'Partager directement',
                    pl: 'Udostępnij bezpośrednio',
                  },
                  pubLocale,
                )}
              </span>
            </button>
          )}
          <button
            type="button"
            id="digest-copy-btn"
            disabled={isEmpty}
            onClick={handleCopy}
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
          >
            <span>
              {copied
                ? pickPublic(
                    {
                      de: '✓ Kopiert',
                      en: '✓ Copied',
                      fr: '✓ Copié',
                      pl: '✓ Skopiowano',
                    },
                    pubLocale,
                  )
                : pickPublic(
                    {
                      de: 'Text kopieren',
                      en: 'Copy text',
                      fr: 'Copier le texte',
                      pl: 'Kopiuj tekst',
                    },
                    pubLocale,
                  )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
