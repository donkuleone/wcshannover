import { useEffect, useMemo, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { getCurrentLocale } from '../lib/i18n.ts';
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
  id: string;
  watchlistOnly?: boolean;
}> = [
  { key: 'all', labelDe: 'Alle', labelEn: 'All', id: 'digest-mode-all', watchlistOnly: true },
  { key: 'weekend', labelDe: 'WE', labelEn: 'WE', id: 'digest-mode-weekend' },
  { key: 'next7days', labelDe: '7 T.', labelEn: '7d', id: 'digest-mode-next7days' },
  { key: 'next14days', labelDe: '14 T.', labelEn: '14d', id: 'digest-mode-next14days' },
  { key: 'next30days', labelDe: '30 T.', labelEn: '30d', id: 'digest-mode-next30days' },
];

export function WeekendDigestModal({
  open,
  onClose,
  events,
  watchlistEvents = [],
  defaultSource = 'filter',
  city,
  areaLabel,
  filterSummary,
  onOpenVideoGuide,
  videoGuideDuration = '1:26',
}: WeekendDigestModalProps) {
  const locale = getCurrentLocale();
  const isEn = locale === 'en';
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
    setMode(nextSource === 'watchlist' ? 'all' : 'next7days');
    setCustomText(null);
    setCopied(false);
  }, [open, defaultSource, hasWatchlist]);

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
        locale,
        brand: ACTIVE_BRAND,
      }),
    [activeEvents, digestWindow, maxItems, locale],
  );

  const footerUrl = useMemo(
    () =>
      isWatchlistSource
        ? buildDigestFooterUrl(ACTIVE_BRAND, locale, {
            savedIds: watchlistEvents.map((ev) => ev.id),
          })
        : buildDigestFooterUrl(ACTIVE_BRAND, locale, {
            city,
            currentUrl: typeof window !== 'undefined' ? window.location.href : undefined,
          }),
    [isWatchlistSource, watchlistEvents, city, locale, open],
  );

  const introLine = isWatchlistSource && includeIntroLine
    ? isEn
      ? 'Hey! Here are the WCS events I saved – wanna join? ✨'
      : 'Hey! Das sind meine vorgemerkten WCS-Termine – wer ist dabei? ✨'
    : undefined;

  const generatedText = useMemo(
    () =>
      formatWhatsAppDigest(selection, {
        locale,
        brand: ACTIVE_BRAND,
        footerUrl,
        areaLabel,
        includeEventLinks,
        isWatchlist: isWatchlistSource,
        introLine,
      }),
    [selection, locale, footerUrl, areaLabel, includeEventLinks, isWatchlistSource, introLine],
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
              <span>{isEn ? 'Message for WhatsApp' : 'Nachricht für WhatsApp'}</span>
            </h3>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
              <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                {isWatchlistSource
                  ? isEn
                    ? `Based on your saved favorites (${watchlistEvents.length})`
                    : `Basis: Meine Favoriten (${watchlistEvents.length})`
                  : filterSummary
                    ? isEn
                      ? `Based on active page filter (${filterSummary})`
                      : `Basis: Aktueller Seitenfilter (${filterSummary})`
                    : isEn
                      ? 'Based on your active page filter.'
                      : 'Basis: Deine aktuell gefilterte Ergebnisliste.'}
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
                    {isEn
                      ? `Quick guide (${videoGuideDuration})`
                      : `Kurz-Erklärung (${videoGuideDuration})`}
                  </span>
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close WhatsApp digest' : 'WhatsApp-Nachricht schließen'}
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
              aria-label={isEn ? 'Choose event source' : 'Quelle wählen'}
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
                {isEn ? 'Current filter' : 'Aktueller Filter'}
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
                {isEn
                  ? `★ Favorites (${watchlistEvents.length})`
                  : `★ Favoriten (${watchlistEvents.length})`}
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
                  {isEn ? opt.labelEn : opt.labelDe}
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
              <span>{isEn ? 'Individual links per event' : 'Einzel-Links je Event'}</span>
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
                  {isEn
                    ? 'Short invite line on top ("Wanna join?")'
                    : 'Kurze Einladung oben („Wer ist dabei?“)'}
                </span>
              </label>
            )}
          </div>

          {isEmpty ? (
            <div class="rounded-2xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/70 border border-dashed border-wcsNavy-300 dark:border-slate-600 p-6 text-center space-y-3">
              <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                {isEn
                  ? 'No events in this timeframe for your current filter.'
                  : 'Keine Termine im gewählten Zeitraum für den aktuellen Filter.'}
              </p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                {isEn
                  ? 'Expand the timeframe or close to adjust the page filter.'
                  : 'Erweitere den Zeitraum oder passe oben den Seitenfilter an.'}
              </p>
              <div class="flex flex-wrap justify-center gap-2">
                {nextExpandMode && (
                  <button
                    type="button"
                    onClick={() => setMode(nextExpandMode)}
                    class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                  >
                    {nextExpandMode === 'next7days'
                      ? isEn
                        ? 'Expand to 7 days'
                        : 'Auf 7 Tage erweitern'
                      : nextExpandMode === 'next14days'
                        ? isEn
                          ? 'Expand to 14 days'
                          : 'Auf 14 Tage erweitern'
                        : isEn
                          ? 'Expand to 30 days'
                          : 'Auf 30 Tage erweitern'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  class="px-3 py-1.5 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-600 text-xs font-bold text-wcsNavy-800 dark:text-slate-200 cursor-pointer"
                >
                  {isEn ? 'Adjust page filter' : 'Seitenfilter anpassen'}
                </button>
              </div>
            </div>
          ) : (
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-xs text-wcsNavy-600 dark:text-slate-400">
                <label for="digest-preview-textarea">
                  {isEn ? 'Editable preview' : 'Editierbare Vorschau'}
                </label>
                {customText !== null && (
                  <button
                    type="button"
                    onClick={() => setCustomText(null)}
                    class="underline hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
                  >
                    {isEn ? 'Reset' : 'Zurücksetzen'}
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
                  ? isEn
                    ? 'Heads up: WhatsApp previews the first event link instead of the overview page.'
                    : 'Hinweis: WhatsApp zeigt eine Vorschau für den ersten Event-Link statt der Übersicht.'
                  : isEn
                    ? 'Only 1 link at the end so WhatsApp renders a clean preview card.'
                    : 'Nur 1 Link am Ende → saubere OG-Vorschau in WhatsApp.'}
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
              <span>{isEn ? 'Share directly' : 'Direkt teilen'}</span>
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
                ? isEn
                  ? '✓ Copied'
                  : '✓ Kopiert'
                : isEn
                  ? 'Copy text'
                  : 'Text kopieren'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
