import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  CALENDAR_ICON_PATH,
  LOCATION_PIN_INNER_PATH,
  LOCATION_PIN_OUTER_PATH,
  PARTY_ICON_PATH,
} from '../lib/brandIcons.ts';
import {
  formatEventDateDisplay,
  formatInlinePrice,
  getEventLinks,
  getRegistrationLinkLabel,
  parseMembershipSources,
} from '../lib/events.ts';
import {
  getCategoryLabel,
  getChildEvents,
  getEventDateSpan,
  getInklPartyLabel,
  getParentEvent,
  isProEvent,
  type EventRelationIndex,
} from '../lib/filter.ts';
import { ACTIVE_BRAND } from '../lib/config.ts';
import { formatRadiusKm, shouldShowCountryBadge } from '../lib/geo.ts';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  getWeekdayShortNames,
  pickPublic,
  t,
  translateLocationDetailTag,
  translateRegistrationMode,
  type Locale,
  type PublicLocale,
} from '../lib/i18n.ts';
import { getOrganizerAnchorHref } from '../lib/organizers.ts';
import { getProRadarUrl, parseProGroups } from '../lib/pros.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import { buildEventPermalink, shareEvent } from '../lib/share.ts';
import {
  buildTimelineMonthBlocks,
  formatTimelineDateBadge,
  groupTimelineEventsByMonth,
  prepareTimelineEvents,
  sliceTimelineMonthBlocks,
  type TimelineEventItem,
} from '../lib/timeline.ts';
import {
  classifyTicketStatus,
  isEarlyBirdStatus,
  parseLocationDetails,
  parseVideoLink,
  type TicketStatusTone,
} from '../lib/travel.ts';
import type { EventCategory, WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';
import { LIST_PAGE_SIZE, ListLoadMore } from './ListLoadMore.tsx';

export type TimelineDensity = 'compact' | 'detailed';

const TIMELINE_DENSITY_STORAGE_KEY = 'wcs-timeline-density';

function readStoredTimelineDensity(): TimelineDensity | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(TIMELINE_DENSITY_STORAGE_KEY);
    if (raw === 'compact' || raw === 'detailed') return raw;
  } catch {
    // Ignore storage errors (private mode / blocked storage)
  }
  return null;
}

interface YearTimelineProps {
  events: readonly WcsEvent[];
  allEvents?: readonly WcsEvent[];
  relationIndex?: EventRelationIndex;
  focusedEventId?: string | null;
  loading: boolean;
  onOpenCalendarMenu: (event: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onFocusOnMap?: (event: WcsEvent) => void;
  onHoverEvent?: (eventId: string | null) => void;
  onResetFilters?: () => void;
  savedIdSet?: ReadonlySet<string>;
  onToggleSaved?: (event: WcsEvent) => void;
  showRecurringToggle?: boolean;
  defaultIncludeRecurring?: boolean;
  defaultDensity?: TimelineDensity;
  headerActions?: preact.ComponentChildren;
}

const MIN_GAP_DAYS_TO_SHOW = 7;

const CATEGORY_META: Record<EventCategory, { badgeClass: string }> = {
  party: { badgeClass: 'bg-cat-party text-white' },
  kurs: { badgeClass: 'bg-sky-500 text-white' },
  workshop: { badgeClass: 'bg-amber-500 text-white' },
  festival: { badgeClass: 'bg-indigo-600 text-white' },
  sonstiges: { badgeClass: 'bg-slate-500 text-white' },
};

function parseIsoUtcMs(iso?: string): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  return Number.isNaN(ms) ? null : ms;
}

function getGapDaysBetweenEvents(prevEv: WcsEvent, currEv: WcsEvent): number | null {
  const prevEnd = parseIsoUtcMs(prevEv.endDatum || prevEv.datum);
  const currStart = parseIsoUtcMs(currEv.datum);
  if (prevEnd === null || currStart === null) return null;
  const diff = Math.round((currStart - prevEnd) / 86_400_000);
  return diff >= MIN_GAP_DAYS_TO_SHOW ? diff : null;
}

function getWeekdayShortForIso(isoDate: string, pubLocale: PublicLocale): string | null {
  const ms = parseIsoUtcMs(isoDate);
  if (ms === null) return null;
  const weekdays = getWeekdayShortNames(pubLocale);
  const day = new Date(ms).getUTCDay();
  return weekdays[day] ?? null;
}

function getEventDayEntries(
  ev: Pick<WcsEvent, 'datum' | 'endDatum'>,
  pubLocale: PublicLocale,
): Array<{ iso: string; label: string }> {
  const span = getEventDateSpan(ev).slice(0, 5);
  const out: Array<{ iso: string; label: string }> = [];
  for (const iso of span) {
    const label = getWeekdayShortForIso(iso, pubLocale);
    if (label) out.push({ iso, label });
  }
  return out;
}

function getTicketStatusClasses(tone: TicketStatusTone): string {
  if (tone === 'positive') {
    return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30';
  }
  if (tone === 'warning') {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/35';
  }
  if (tone === 'danger') {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/35';
  }
  return 'bg-wcsNavy-150 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700';
}

function getTimelineEventVisual(
  ev: WcsEvent,
  locale: Locale,
): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  if (ev.wsdc) {
    return {
      label: '★ WSDC',
      badgeClass: 'bg-violet-600 text-white',
      dotClass: 'bg-violet-500 border-violet-500',
    };
  }
  if (isProEvent(ev)) {
    return {
      label: t('card.badge.pro', locale),
      badgeClass: 'bg-teal-600 text-white',
      dotClass: 'bg-teal-500 border-teal-500',
    };
  }
  const style = CATEGORY_META[ev.kategorie] ?? CATEGORY_META.sonstiges;
  return {
    ...style,
    dotClass: 'bg-wcsNavy-300 dark:bg-slate-500 border-wcsNavy-300 dark:border-slate-500',
    label: getCategoryLabel(ev.kategorie, getCurrentPublicLocale()),
  };
}

function TimelineShareButton({
  sourceEvent,
  wsdcFlag,
  proFlag,
}: {
  sourceEvent: WcsEvent;
  wsdcFlag: 'ja' | 'nein';
  proFlag: 'ja' | 'nein';
}) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [shareCopied, setShareCopied] = useState(false);
  const shareTimerRef = useRef<number | null>(null);
  const permalink = buildEventPermalink(sourceEvent);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const handleShare = async () => {
    const outcome = await shareEvent(sourceEvent);
    if (outcome === 'share' || outcome === 'clipboard') {
      trackUmamiEvent('Event teilen', {
        bereich: 'Timeline',
        methode: outcome,
        wsdc: wsdcFlag,
        pro: proFlag,
      });
    }
    if (outcome === 'clipboard') {
      setShareCopied(true);
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
      shareTimerRef.current = window.setTimeout(() => {
        setShareCopied(false);
        shareTimerRef.current = null;
      }, 2200);
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      data-share-url={permalink}
      aria-label={pickPublic(
        {
          de: `Link zu „${sourceEvent.titel}“ teilen oder kopieren`,
          en: `Share or copy link to "${sourceEvent.titel}"`,
          fr: `Partager ou copier le lien vers « ${sourceEvent.titel} »`,
          pl: `Udostępnij lub skopiuj link do „${sourceEvent.titel}”`,
        },
        pubLocale,
      )}
      title={
        shareCopied
          ? t('common.copied', locale)
          : pickPublic(
              {
                de: 'Permalink teilen oder kopieren',
                en: 'Share or copy permalink',
                fr: 'Partager ou copier le permalien',
                pl: 'Udostępnij lub skopiuj link',
              },
              pubLocale,
            )
      }
      class={`event-share-btn inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
        shareCopied
          ? 'gap-1 px-2 h-7 bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold'
          : 'w-7 h-7 text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900 border-transparent hover:border-wcsNavy-200 dark:hover:border-slate-700'
      }`}
    >
      {shareCopied ? (
        <>
          <svg
            class="w-3.5 h-3.5 shrink-0"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 10.5l3.5 3.5 7.5-8" />
          </svg>
          <span>
            {pickPublic(
              { de: 'Kopiert', en: 'Copied', fr: 'Copié', pl: 'Skopiowano' },
              pubLocale,
            )}
          </span>
        </>
      ) : (
        <svg
          class="w-3.5 h-3.5 shrink-0"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          aria-hidden="true"
        >
          <circle cx="14.5" cy="4.5" r="2.2" />
          <circle cx="5.5" cy="10" r="2.2" />
          <circle cx="14.5" cy="15.5" r="2.2" />
          <path stroke-linecap="round" d="M7.4 8.9l5.2-3.2M7.4 11.1l5.2 3.2" />
        </svg>
      )}
    </button>
  );
}

function TimelineCompactDescription({
  ev,
  sourceEvent,
  wsdcFlag,
  proFlag,
  parentEvent,
  childEvents = [],
  detailPath,
  rightActions,
  density = 'compact',
  showFullPriceLine = false,
}: {
  ev: WcsEvent;
  sourceEvent: WcsEvent;
  wsdcFlag: 'ja' | 'nein';
  proFlag: 'ja' | 'nein';
  parentEvent?: WcsEvent | null;
  childEvents?: readonly WcsEvent[];
  detailPath?: string | null;
  rightActions: preact.ComponentChildren;
  density?: TimelineDensity;
  showFullPriceLine?: boolean;
}) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const paragraphRef = useRef<HTMLParagraphElement>(null);

  const isDetailed = density === 'detailed';
  const text = String(ev.beschreibung || '').trim();
  const fullPrice = ev.preis ? formatInlinePrice(ev.preis) : '';
  const membershipSources = parseMembershipSources(ev.mitgliedschaftQuelle, locale);
  const locationTags = parseLocationDetails(ev.locationDetails).map((tag) =>
    translateLocationDetailTag(tag, locale),
  );
  const videoLink = parseVideoLink(ev.videoUrl, locale);
  const translatedAnmeldungModus = translateRegistrationMode(ev.anmeldungModus, locale);
  const highlightText = String(ev.highlight || '').trim();
  const hasEnrichmentInfo =
    Boolean(ev.hero) ||
    Boolean(highlightText) ||
    Boolean(translatedAnmeldungModus) ||
    Boolean(fullPrice && showFullPriceLine) ||
    locationTags.length > 0 ||
    Boolean(videoLink) ||
    Boolean(ev.hotelUrl);
  const hasMembershipInfo = Boolean(ev.mitgliedschaft) || membershipSources.length > 0;
  const hasRelations = Boolean(parentEvent) || childEvents.length > 0;
  const hasExtraDetails = hasRelations || hasMembershipInfo || hasEnrichmentInfo;

  useEffect(() => {
    const el = paragraphRef.current;
    if (!el || expanded) return;

    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      setIsTruncated(el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 1);
    };

    measure();

    let rafId: number | null = null;
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (rafId !== null) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          measure();
        });
      });
      observer.observe(el);
    }

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(measure).catch(() => {});
    }

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [text, expanded, density]);

  const handleToggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next) {
      trackUmamiEvent('Event-Beschreibung', { aktion: 'aufklappen', wsdc: wsdcFlag, pro: proFlag });
    }
  };

  void sourceEvent;

  return (
    <div data-event-desc-container="true" class="space-y-1.5">
      {text && (
        <div>
          {locale === 'en' &&
            !ev.beschreibungTranslated &&
            String(ev.sourceLang || '').trim().toLowerCase() !== 'en' && (
            <span
              data-german-desc-hint="true"
              class="inline-block mr-1.5 text-[10px] font-medium text-wcsNavy-500 dark:text-slate-400 italic"
            >
              {t('card.germanDescHint', locale)}
            </span>
          )}
          <p
            ref={paragraphRef}
            class={`text-xs leading-relaxed text-wcsNavy-700/90 dark:text-slate-300/90 ${
              !expanded ? (isDetailed ? 'line-clamp-2' : 'line-clamp-1') : 'whitespace-pre-line'
            }`}
          >
            {text}
          </p>
        </div>
      )}

      {!expanded && isDetailed && highlightText && (
        <div
          data-event-highlight="true"
          class="text-[11px] sm:text-xs text-wcsNavy-700 dark:text-slate-300"
        >
          <span class="font-bold text-wcsNavy-900 dark:text-white">
            {t('card.highlight', locale)}{' '}
          </span>
          <span>{highlightText}</span>
        </div>
      )}

      {expanded && hasEnrichmentInfo && (
        <div
          data-event-enrichment="true"
          class="pt-1.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70 text-[11px] sm:text-xs text-wcsNavy-700 dark:text-slate-300 space-y-1.5"
        >
          {fullPrice && showFullPriceLine && (
            <div data-event-full-price="true">
              <span class="font-bold text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  { de: 'Preis:', en: 'Price:', fr: 'Prix :', pl: 'Cena:' },
                  pubLocale,
                )}{' '}
              </span>
              <span>{fullPrice}</span>
            </div>
          )}
          {ev.hero && (
            <div data-event-hero="true">
              <span
                title={t('card.heroTooltip', locale)}
                class="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30 px-2 py-0.5 font-bold cursor-help"
              >
                {t('card.hero', locale)}
              </span>
            </div>
          )}
          {highlightText && (
            <div data-event-highlight="true">
              <span class="font-bold text-wcsNavy-900 dark:text-white">
                {t('card.highlight', locale)}{' '}
              </span>
              <span>{highlightText}</span>
            </div>
          )}
          {translatedAnmeldungModus && (
            <div data-event-partner-mode="true">
              <span class="font-bold text-wcsNavy-900 dark:text-white">
                {t('card.registration', locale)}{' '}
              </span>
              <span>{translatedAnmeldungModus}</span>
            </div>
          )}
          {locationTags.length > 0 && (
            <div class="flex flex-wrap items-center gap-1" data-event-location-details="true">
              <span class="font-bold text-wcsNavy-900 dark:text-white mr-0.5">
                {t('card.location', locale)}
              </span>
              {locationTags.map((tag) => (
                <span
                  key={tag}
                  class="inline-flex items-center px-1.5 py-0.5 rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-[10px] font-semibold text-wcsNavy-700 dark:text-slate-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
          {(ev.hotelUrl || videoLink) && (
            <div class="flex flex-wrap items-center gap-3 pt-0.5">
              {ev.hotelUrl && (
                <a
                  href={ev.hotelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackUmamiEvent('Hotel-Link', { typ: 'offiziell', wsdc: wsdcFlag, pro: proFlag })
                  }
                  class="inline-flex items-center gap-1 font-semibold text-violet-700 dark:text-violet-300 hover:underline"
                >
                  <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 21h18" />
                    <path d="M5 21V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14" />
                    <path d="M9 11h2M13 11h2M9 15h2M13 15h2" />
                  </svg>
                  <span>{t('card.eventHotel', locale)} ↗</span>
                </a>
              )}
              {videoLink && (
                <a
                  href={videoLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackUmamiEvent('Event-Video', {
                      bereich: 'Timeline',
                      wsdc: wsdcFlag,
                      pro: proFlag,
                    })
                  }
                  class="inline-flex items-center gap-1 font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                >
                  <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  <span>{videoLink.label} ↗</span>
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {expanded && hasMembershipInfo && (
        <div
          data-event-membership="true"
          class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 border border-wcsNavy-200 dark:border-slate-700 px-2.5 py-2 text-[11px] sm:text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed space-y-1"
        >
          {ev.mitgliedschaft && (
            <div>
              <span class="font-bold text-wcsNavy-900 dark:text-white">
                {t('card.membership', locale)}{' '}
              </span>
              <span class="whitespace-pre-line">{ev.mitgliedschaft}</span>
            </div>
          )}
          {membershipSources.length > 0 && (
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-wcsNavy-500 dark:text-slate-400">
              <span>
                {membershipSources.length > 1
                  ? `${t('common.sources', locale)}:`
                  : `${t('common.source', locale)}:`}
              </span>
              {membershipSources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                >
                  {src.label} ↗
                </a>
              ))}
            </div>
          )}
          <div class="pt-0.5">
            <a
              href={getOrganizerAnchorHref(ev.veranstalter)}
              onClick={() => trackUmamiEvent('Anbieter-Vergleich', { position: 'Timeline-Card' })}
              class="inline-flex items-center gap-1 text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
            >
              {pickPublic(
                {
                  de: 'Alle Anbieter & Konditionen vergleichen →',
                  en: 'Compare all local clubs & fees (DE) →',
                  fr: 'Comparer les clubs et tarifs locaux (DE) →',
                  pl: 'Porównaj lokalne kluby i ceny (DE) →',
                },
                pubLocale,
              )}
            </a>
          </div>
        </div>
      )}

      {expanded && hasRelations && (
        <div
          data-event-relations="true"
          class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-wcsNavy-600 dark:text-slate-300"
        >
          {parentEvent && (
            <span class="inline-flex items-center gap-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900/70 border border-wcsNavy-200 dark:border-slate-700 px-2 py-0.5">
              <span>{t('card.partOf', locale)}</span>
              {getEventDetailPath(parentEvent, pubLocale) ? (
                <a
                  href={getEventDetailPath(parentEvent, pubLocale)!}
                  class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                >
                  {parentEvent.titel}
                </a>
              ) : (
                <span class="font-semibold">{parentEvent.titel}</span>
              )}
            </span>
          )}
          {childEvents.map((child) => {
            const childPath = getEventDetailPath(child, pubLocale);
            const childLabel =
              child.kategorie === 'party'
                ? t('card.relatedParty', locale)
                : pickPublic(
                    {
                      de: 'Zugehöriger Termin:',
                      en: 'Related event:',
                      fr: 'Événement associé :',
                      pl: 'Powiązane wydarzenie:',
                    },
                    pubLocale,
                  );
            return (
              <span
                key={child.id}
                class="inline-flex items-center gap-1 rounded-lg bg-wcsPink-500/10 dark:bg-wcsPink-500/15 border border-wcsPink-500/25 px-2 py-0.5"
              >
                <svg
                  class="w-3.5 h-3.5 shrink-0 text-wcsPink-600 dark:text-wcsPink-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d={PARTY_ICON_PATH} />
                </svg>
                <span>{childLabel}</span>
                {childPath ? (
                  <a
                    href={childPath}
                    class="font-semibold text-wcsPink-700 dark:text-wcsPink-300 hover:underline"
                  >
                    {child.titel}
                    {child.datum ? ` (${formatEventDateDisplay(child, pubLocale)})` : ''}
                  </a>
                ) : (
                  <span class="font-semibold">
                    {child.titel}
                    {child.datum ? ` (${formatEventDateDisplay(child, pubLocale)})` : ''}
                  </span>
                )}
              </span>
            );
          })}
        </div>
      )}

      {/* Kompakte Fußzeile: Show more/less links, Icon-Toolbar + Details rechts */}
      <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div class="flex items-center gap-2 min-w-0">
          {(isTruncated || hasExtraDetails || expanded) && (
            <button
              type="button"
              onClick={handleToggle}
              aria-expanded={expanded}
              data-has-relations={hasExtraDetails ? 'true' : undefined}
              class="event-desc-toggle-btn inline-flex items-center gap-1 text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
            >
              <span>{expanded ? t('common.less', locale) : t('common.more', locale)}</span>
              <svg
                class={`w-3 h-3 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          )}
        </div>
        <div class="flex items-center gap-1 shrink-0 ml-auto">
          {rightActions}
          {detailPath && (
            <>
              <span
                class="w-px h-3.5 bg-wcsNavy-200 dark:bg-slate-700 mx-0.5 shrink-0"
                aria-hidden="true"
              />
              <a
                href={detailPath}
                data-event-details-link="true"
                onClick={() =>
                  trackUmamiEvent('Event-Detailseite', {
                    bereich: 'Timeline',
                    wsdc: wsdcFlag,
                    pro: proFlag,
                  })
                }
                class="inline-flex items-center gap-0.5 pl-2 pr-1 py-1 rounded-lg text-[11px] font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:bg-wcsPink-500/10 whitespace-nowrap transition-colors"
              >
                <span>{t('common.details', locale)} →</span>
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function YearTimeline({
  events,
  allEvents,
  relationIndex,
  focusedEventId,
  loading,
  onOpenCalendarMenu,
  onFocusOnMap,
  onHoverEvent,
  onResetFilters,
  savedIdSet,
  onToggleSaved,
  showRecurringToggle = true,
  defaultIncludeRecurring = false,
  defaultDensity = 'detailed',
  headerActions,
}: YearTimelineProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedMonth, setSelectedMonth] = useState<string | 'all'>('all');
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  const [includeRecurring, setIncludeRecurring] = useState(defaultIncludeRecurring);
  const [density, setDensity] = useState<TimelineDensity>(
    () => readStoredTimelineDensity() ?? defaultDensity,
  );
  const handleSetDensity = (next: TimelineDensity) => {
    setDensity(next);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(TIMELINE_DENSITY_STORAGE_KEY, next);
      }
    } catch {
      // Ignore storage errors
    }
    trackUmamiEvent('Timeline: Dichte', { modus: next });
  };
  const effectiveIncludeRecurring = showRecurringToggle
    ? includeRecurring
    : defaultIncludeRecurring;
  const [seriesToast, setSeriesToast] = useState<string | null>(null);
  const seriesToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (seriesToastTimerRef.current !== null) {
        window.clearTimeout(seriesToastTimerRef.current);
      }
    };
  }, []);

  const showSeriesToast = (message: string) => {
    setSeriesToast(message);
    if (seriesToastTimerRef.current !== null) {
      window.clearTimeout(seriesToastTimerRef.current);
    }
    seriesToastTimerRef.current = window.setTimeout(() => {
      setSeriesToast(null);
      seriesToastTimerRef.current = null;
    }, 3200);
  };

  const allPrepared = useMemo(
    () =>
      prepareTimelineEvents(events, {
        year: 'all',
        includeRecurring: effectiveIncludeRecurring,
        locale: pubLocale,
      }),
    [events, effectiveIncludeRecurring, pubLocale],
  );

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const occ of allPrepared.items) {
      const yr = Number(occ.event.datum.slice(0, 4));
      if (Number.isFinite(yr)) years.add(yr);
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [allPrepared.items]);

  const effectiveYear = useMemo<number | 'all'>(() => {
    if (selectedYear !== 'all' && availableYears.length > 0 && !availableYears.includes(selectedYear)) {
      return 'all';
    }
    return selectedYear;
  }, [selectedYear, availableYears]);

  const prepared = useMemo(() => {
    if (effectiveYear === 'all') return allPrepared;
    if (effectiveIncludeRecurring) {
      return {
        items: allPrepared.items.filter(
          (occ) => Number(occ.event.datum.slice(0, 4)) === effectiveYear,
        ),
        hiddenRecurringCount: 0,
        hiddenUndatedCount: allPrepared.hiddenUndatedCount,
      };
    }
    return prepareTimelineEvents(events, {
      year: effectiveYear,
      includeRecurring: false,
      locale: pubLocale,
    });
  }, [allPrepared, effectiveYear, effectiveIncludeRecurring, events, pubLocale]);

  const allMonthGroups = useMemo(
    () => groupTimelineEventsByMonth(prepared.items, pubLocale),
    [prepared.items, pubLocale],
  );

  const totalConflictCount = useMemo(
    () => allMonthGroups.reduce((sum, g) => sum + g.conflictCount, 0),
    [allMonthGroups],
  );

  const effectiveOnlyConflicts = onlyConflicts && totalConflictCount > 0;

  useEffect(() => {
    if (!loading && totalConflictCount === 0 && onlyConflicts) {
      setOnlyConflicts(false);
    }
  }, [loading, totalConflictCount, onlyConflicts]);

  const monthGroups = useMemo(() => {
    if (!effectiveOnlyConflicts) return allMonthGroups;
    return allMonthGroups
      .map((group) => {
        const items = group.items.filter((item) => item.conflict !== null);
        if (items.length === 0) return null;
        let wsdcCount = 0;
        let proCount = 0;
        let regionalCount = 0;
        for (const item of items) {
          if (item.event.wsdc) wsdcCount++;
          else if (isProEvent(item.event)) proCount++;
          else regionalCount++;
        }
        return {
          ...group,
          items,
          wsdcCount,
          proCount,
          regionalCount,
          conflictCount: items.length,
        };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);
  }, [allMonthGroups, effectiveOnlyConflicts]);

  const effectiveMonth = useMemo<string | 'all'>(() => {
    if (selectedMonth === 'all') return 'all';
    return monthGroups.some((g) => g.monthKey === selectedMonth) ? selectedMonth : 'all';
  }, [selectedMonth, monthGroups]);

  useEffect(() => {
    if (!loading && selectedMonth !== 'all' && effectiveMonth === 'all') {
      setSelectedMonth('all');
    }
  }, [loading, selectedMonth, effectiveMonth]);

  const visibleMonthGroups = useMemo(
    () =>
      effectiveMonth === 'all'
        ? monthGroups
        : monthGroups.filter((g) => g.monthKey === effectiveMonth),
    [monthGroups, effectiveMonth],
  );

  const visibleMonthBlocks = useMemo(
    () =>
      visibleMonthGroups.map((group) => ({
        group,
        blocks: buildTimelineMonthBlocks(group.items),
      })),
    [visibleMonthGroups],
  );

  const [visibleCount, setVisibleCount] = useState(LIST_PAGE_SIZE);
  useEffect(() => {
    setVisibleCount(LIST_PAGE_SIZE);
  }, [events, effectiveYear, effectiveMonth, effectiveOnlyConflicts, effectiveIncludeRecurring]);

  const slicedTimeline = useMemo(
    () => sliceTimelineMonthBlocks(visibleMonthBlocks, visibleCount),
    [visibleMonthBlocks, visibleCount],
  );

  const activeMonthGroup = effectiveMonth === 'all' ? null : (visibleMonthGroups[0] ?? null);

  const displayedItemCount = useMemo(
    () => visibleMonthGroups.reduce((sum, g) => sum + g.items.length, 0),
    [visibleMonthGroups],
  );

  const showCountryFlags = useMemo(() => {
    const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
    const locale = getCurrentPublicLocale();
    const countries = new Set<string>();
    let hasNonDeEvent = false;
    for (const g of visibleMonthGroups) {
      for (const item of g.items) {
        const cc = String(item.countryCode || '').trim().toUpperCase();
        if (!cc) continue;
        countries.add(cc);
        if (cc !== 'DE') hasNonDeEvent = true;
      }
    }
    const hasMultipleCountries = countries.size > 1;
    return Array.from(countries).some((cc) =>
      shouldShowCountryBadge({
        countryCode: cc,
        locale,
        isSugarPush,
        hasMultipleCountries,
        hasNonDeEvent,
      }),
    );
  }, [visibleMonthGroups]);

  const conflictMonthCount = useMemo(
    () => allMonthGroups.reduce((sum, g) => sum + (g.conflictCount > 0 ? 1 : 0), 0),
    [allMonthGroups],
  );

  const timelineRef = useRef<HTMLDivElement>(null);
  const stickyBarRef = useRef<HTMLDivElement>(null);
  const [stickyBarHeight, setStickyBarHeight] = useState(0);

  // Wenn die Filterleiste im Sticky-Zustand geklickt wird und die Liste dadurch
  // kürzer wird, verhindert das Zurückspringen an den Timeline-Anfang, dass der
  // Viewport nach unten (z. B. Richtung Geschichte/Impressum) abrutscht.
  const scrollTimelineIntoViewIfStuck = () => {
    const container = timelineRef.current;
    const stickyBar = stickyBarRef.current;
    if (!container || !stickyBar || typeof window === 'undefined') return;
    const computed = window.getComputedStyle(stickyBar);
    if (computed.position !== 'sticky') return;
    const stickyTop = Number.parseFloat(computed.top) || 0;
    const containerTop = container.getBoundingClientRect().top;
    if (containerTop < stickyTop - 8) {
      const targetY = Math.max(0, window.scrollY + containerTop - stickyTop);
      window.scrollTo({ top: targetY, behavior: 'auto' });
    }
  };

  useEffect(() => {
    const el = stickyBarRef.current;
    if (!el) return;
    const update = () => setStickyBarHeight(el.offsetHeight);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [monthGroups.length, availableYears.length, effectiveOnlyConflicts, totalConflictCount, loading]);

  return (
    <div
      ref={timelineRef}
      id="wsdc-pro-timeline"
      class="space-y-5"
      style={
        stickyBarHeight > 0
          ? ({ '--timeline-bar-height': `${stickyBarHeight}px` } as Record<string, string>)
          : undefined
      }
    >
      {/* Kompakte Timeline-Leiste: sticky auf ausreichend großen Viewports */}
      <div
        ref={stickyBarRef}
        class="timeline-sticky-bar rounded-3xl bg-wcsNavy-50/95 dark:bg-wcsNavy-800/95 backdrop-blur-md border border-wcsNavy-200 dark:border-slate-700/80 px-4 sm:px-5 py-3.5 sm:py-4 shadow-sm space-y-3"
      >
        <div class="flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-wcsNavy-600 dark:text-slate-400">
            <span id="timeline-result-summary" class="font-extrabold text-wcsNavy-900 dark:text-white">
              {loading
                ? pickPublic(
                    { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Wczytywanie…' },
                    pubLocale,
                  )
                : activeMonthGroup
                  ? pickPublic(
                      {
                        de: `${displayedItemCount} ${displayedItemCount === 1 ? 'Termin' : 'Termine'} im ${activeMonthGroup.label}`,
                        en: `${displayedItemCount} ${displayedItemCount === 1 ? 'event' : 'events'} in ${activeMonthGroup.label}`,
                        fr: `${displayedItemCount} ${displayedItemCount === 1 ? 'événement' : 'événements'} en ${activeMonthGroup.label}`,
                        pl: `${displayedItemCount} wydarzeń (${activeMonthGroup.label})`,
                      },
                      pubLocale,
                    )
                  : pickPublic(
                      {
                        de: `${displayedItemCount} ${displayedItemCount === 1 ? 'Termin' : 'Termine'} in ${visibleMonthGroups.length} ${visibleMonthGroups.length === 1 ? 'Monat' : 'Monaten'}`,
                        en: `${displayedItemCount} ${displayedItemCount === 1 ? 'event' : 'events'} in ${visibleMonthGroups.length} ${visibleMonthGroups.length === 1 ? 'month' : 'months'}`,
                        fr: `${displayedItemCount} ${displayedItemCount === 1 ? 'événement' : 'événements'} sur ${visibleMonthGroups.length} mois`,
                        pl: `${displayedItemCount} wydarzeń w ${visibleMonthGroups.length} mies.`,
                      },
                      pubLocale,
                    )}
            </span>
            {!loading && !effectiveOnlyConflicts && activeMonthGroup && activeMonthGroup.conflictCount > 0 && (
              <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-[#594b42] dark:text-[#cfc0b4]">
                <svg
                  class="w-3 h-3 shrink-0 text-[#8c7768] dark:text-[#a89180]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="11" height="11" rx="2" />
                  <rect x="10" y="9" width="11" height="11" rx="2" />
                </svg>
                <span>
                  {pickPublic(
                    {
                      de: `${activeMonthGroup.conflictCount} ${activeMonthGroup.conflictCount === 1 ? 'Termin' : 'Termine'} mit Überschneidung`,
                      en: `${activeMonthGroup.conflictCount} overlapping ${activeMonthGroup.conflictCount === 1 ? 'event' : 'events'}`,
                      fr: `${activeMonthGroup.conflictCount} chevauchement(s)`,
                      pl: `${activeMonthGroup.conflictCount} nakładających się wydarzeń`,
                    },
                    pubLocale,
                  )}
                </span>
              </span>
            )}
            {!loading && !effectiveOnlyConflicts && !activeMonthGroup && conflictMonthCount > 0 && (
              <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-[#594b42] dark:text-[#cfc0b4]">
                <svg
                  class="w-3 h-3 shrink-0 text-[#8c7768] dark:text-[#a89180]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="11" height="11" rx="2" />
                  <rect x="10" y="9" width="11" height="11" rx="2" />
                </svg>
                <span>
                  {pickPublic(
                    {
                      de: `Überschneidungen in ${conflictMonthCount} ${conflictMonthCount === 1 ? 'Monat' : 'Monaten'} markiert`,
                      en: `Overlaps marked in ${conflictMonthCount} ${conflictMonthCount === 1 ? 'month' : 'months'}`,
                      fr: `Chevauchements marqués sur ${conflictMonthCount} mois`,
                      pl: `Oznaczono kolizje w ${conflictMonthCount} mies.`,
                    },
                    pubLocale,
                  )}
                </span>
              </span>
            )}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            {headerActions}
            {/* Optionaler Toggle für befristete wöchentliche Kurse (alle Einzeltermine) */}
            {showRecurringToggle &&
              !loading &&
              (prepared.hiddenRecurringCount > 0 || includeRecurring) && (
                <button
                  type="button"
                  id="timeline-recurring-toggle"
                  aria-pressed={includeRecurring}
                  title={pickPublic(
                    {
                      de: 'Blendet alle Einzeltermine befristeter Kurse (Start- bis Enddatum) in der Timeline ein',
                      en: 'Shows all individual dates of weekly classes in the timeline',
                      fr: 'Affiche toutes les dates individuelles des cours hebdomadaires dans la frise',
                      pl: 'Pokazuje wszystkie pojedyncze daty kursów cyklicznych na osi czasu',
                    },
                    pubLocale,
                  )}
                  onClick={() => {
                    scrollTimelineIntoViewIfStuck();
                    const next = !includeRecurring;
                    setIncludeRecurring(next);
                    trackUmamiEvent('Timeline: Kurstermine', { aktiv: next ? 'ja' : 'nein' });
                  }}
                  class={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                    includeRecurring
                      ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                      : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500'
                  }`}
                >
                  {includeRecurring
                    ? pickPublic(
                        {
                          de: '✓ Kurstermine aktiv',
                          en: '✓ Weekly classes active',
                          fr: '✓ Cours hebdo affichés',
                          pl: '✓ Kursy aktywne',
                        },
                        pubLocale,
                      )
                    : pickPublic(
                        {
                          de: `+ Kurstermine (${prepared.hiddenRecurringCount} ${prepared.hiddenRecurringCount === 1 ? 'Kurs' : 'Kurse'})`,
                          en: `+ Weekly classes (${prepared.hiddenRecurringCount})`,
                          fr: `+ Cours hebdo (${prepared.hiddenRecurringCount})`,
                          pl: `+ Kursy (${prepared.hiddenRecurringCount})`,
                        },
                        pubLocale,
                      )}
                </button>
              )}

            {/* Nur Konflikte Pill: nur anzeigen, wenn mindestens eine Überschneidung existiert */}
            {!loading && totalConflictCount > 0 && (
              <button
                type="button"
                id="timeline-conflicts-only-toggle"
                aria-pressed={effectiveOnlyConflicts}
                title={pickPublic(
                  {
                    de: 'Zeigt ausschließlich Termine mit zeitlicher Überschneidung an',
                    en: 'Show only events with date/weekend overlaps',
                    fr: 'Afficher uniquement les événements qui se chevauchent',
                    pl: 'Pokaż tylko wydarzenia, które się pokrywają',
                  },
                  pubLocale,
                )}
                onClick={() => {
                  scrollTimelineIntoViewIfStuck();
                  const next = !effectiveOnlyConflicts;
                  setOnlyConflicts(next);
                  trackUmamiEvent('Timeline: Konflikte', { aktiv: next ? 'ja' : 'nein' });
                }}
                class={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                  effectiveOnlyConflicts
                    ? 'bg-[#8c7768]/15 dark:bg-[#a89180]/18 text-[#4a3d35] dark:text-[#e2d6cc] border-[#8c7768]/50 dark:border-[#a89180]/50 shadow-xs'
                    : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-[#8c7768]/60 dark:hover:border-[#a89180]/60 hover:text-[#4a3d35] dark:hover:text-[#e2d6cc]'
                }`}
              >
                <svg
                  class={`w-3 h-3 shrink-0 ${
                    effectiveOnlyConflicts
                      ? 'text-[#8c7768] dark:text-[#a89180]'
                      : 'text-wcsNavy-400 dark:text-slate-500'
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="11" height="11" rx="2" />
                  <rect x="10" y="9" width="11" height="11" rx="2" />
                </svg>
                <span>
                  {pickPublic(
                    {
                      de: 'Nur Konflikte',
                      en: 'Overlaps only',
                      fr: 'Chevauchements',
                      pl: 'Tylko kolizje',
                    },
                    pubLocale,
                  )}
                </span>
                <span class={effectiveOnlyConflicts ? 'opacity-85' : 'opacity-65'}>
                  ({totalConflictCount})
                </span>
              </button>
            )}

            {/* Jahres-Pills */}
            {availableYears.length > 1 && (
              <div
                id="timeline-year-control"
                role="group"
                aria-label={pickPublic(
                  { de: 'Jahr filtern', en: 'Filter year', fr: 'Filtrer par année', pl: 'Filtruj rok' },
                  pubLocale,
                )}
                class="inline-flex items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
              >
                <button
                  type="button"
                  data-timeline-year="all"
                  aria-pressed={effectiveYear === 'all'}
                  onClick={() => {
                    scrollTimelineIntoViewIfStuck();
                    setSelectedYear('all');
                    trackUmamiEvent('Timeline: Jahr', { jahr: 'all' });
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    effectiveYear === 'all'
                      ? 'bg-wcsPink-500 text-white shadow-xs'
                      : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                  }`}
                >
                  {t('timeline.yearAll', locale)}
                </button>
                {availableYears.map((yr) => {
                  const active = effectiveYear === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      data-timeline-year={String(yr)}
                      aria-pressed={active}
                      onClick={() => {
                        scrollTimelineIntoViewIfStuck();
                        setSelectedYear(yr);
                        trackUmamiEvent('Timeline: Jahr', { jahr: String(yr) });
                      }}
                      class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-wcsPink-500 text-white shadow-xs'
                          : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            )}
            {/* Dichte-Umschalter: Kompakt (Planung) | Details (Stöbern) */}
            <div
              id="timeline-density-control"
              role="group"
              aria-label={pickPublic(
                {
                  de: 'Informationsdichte wählen',
                  en: 'Select timeline density',
                  fr: 'Choisir la densité',
                  pl: 'Wybierz gęstość widoku',
                },
                pubLocale,
              )}
              class="inline-flex items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
            >
              <button
                type="button"
                data-timeline-density="compact"
                aria-pressed={density === 'compact'}
                title={pickPublic(
                  {
                    de: 'Kompakt: 1 Zeile Beschreibung, ideal für Termin- & Konfliktplanung',
                    en: 'Compact: 1-line description, ideal for planning & overlap checks',
                    fr: 'Compact : 1 ligne de description, idéal pour planifier',
                    pl: 'Kompaktowy: 1 linia opisu, idealny do planowania',
                  },
                  pubLocale,
                )}
                onClick={() => handleSetDensity('compact')}
                class={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  density === 'compact'
                    ? 'bg-wcsPink-500 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                }`}
              >
                {pickPublic(
                  { de: 'Kompakt', en: 'Compact', fr: 'Compact', pl: 'Kompakt' },
                  pubLocale,
                )}
              </button>
              <button
                type="button"
                data-timeline-density="detailed"
                aria-pressed={density === 'detailed'}
                title={pickPublic(
                  {
                    de: 'Details: 2 Zeilen Beschreibung, Highlight & Preis sofort sichtbar',
                    en: 'Details: 2-line description, highlight & price visible right away',
                    fr: 'Détails : 2 lignes, point fort et tarif visibles',
                    pl: 'Szczegóły: 2 linie opisu, highlight i cena od razu widoczne',
                  },
                  pubLocale,
                )}
                onClick={() => handleSetDensity('detailed')}
                class={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  density === 'detailed'
                    ? 'bg-wcsPink-500 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                }`}
              >
                {pickPublic(
                  { de: 'Details', en: 'Details', fr: 'Détails', pl: 'Szczegóły' },
                  pubLocale,
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Monats-Filter */}
        {!loading && monthGroups.length > 1 && (
          <div
            id="timeline-month-control"
            role="group"
            aria-label={pickPublic(
              { de: 'Monat filtern', en: 'Filter month', fr: 'Filtrer par mois', pl: 'Filtruj miesiąc' },
              pubLocale,
            )}
            class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70"
          >
            <button
              type="button"
              data-timeline-month-filter="all"
              aria-pressed={effectiveMonth === 'all'}
              onClick={() => {
                scrollTimelineIntoViewIfStuck();
                setSelectedMonth('all');
                trackUmamiEvent('Timeline: Monat', { monat: 'all' });
              }}
              class={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                effectiveMonth === 'all'
                  ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                  : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400'
              }`}
            >
              <span>{t('timeline.monthAll', locale)}</span>
            </button>
            {monthGroups.map((group) => {
              const hasConflicts = group.conflictCount > 0;
              const isActive = effectiveMonth === group.monthKey;
              return (
                <button
                  key={group.monthKey}
                  type="button"
                  data-timeline-month-filter={group.monthKey}
                  data-month-has-conflicts={hasConflicts ? 'true' : 'false'}
                  aria-pressed={isActive}
                  title={
                    hasConflicts
                      ? pickPublic(
                          {
                            de: `${group.label}: ${group.conflictCount} Termine mit Überschneidung`,
                            en: `${group.label}: ${group.conflictCount} overlapping events`,
                            fr: `${group.label} : ${group.conflictCount} chevauchement(s)`,
                            pl: `${group.label}: ${group.conflictCount} nakładających się wydarzeń`,
                          },
                          pubLocale,
                        )
                      : group.label
                  }
                  onClick={() => {
                    scrollTimelineIntoViewIfStuck();
                    const next = isActive ? 'all' : group.monthKey;
                    setSelectedMonth(next);
                    trackUmamiEvent('Timeline: Monat', { monat: next });
                  }}
                  class={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                      : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400'
                  }`}
                >
                  {hasConflicts && (
                    <span
                      aria-hidden="true"
                      class={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isActive ? 'bg-white/85' : 'bg-[#8c7768] dark:bg-[#a89180]'
                      }`}
                    />
                  )}
                  <span>{group.shortLabel}</span>
                  <span class={isActive ? 'opacity-90' : 'opacity-65'}>({group.items.length})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Ladezustand / Leerer Zustand / Monatsgruppen */}
      {loading ? (
        <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center text-sm text-wcsNavy-500 dark:text-slate-400">
          {pickPublic(
            { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Wczytywanie…' },
            pubLocale,
          )}
        </div>
      ) : visibleMonthGroups.length === 0 ? (
        <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center space-y-2">
          <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
            {t('timeline.emptyTitle', locale)}
          </p>
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
            {t('timeline.emptyBody', locale)}
          </p>
          <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
            {onResetFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedYear('all');
                  setSelectedMonth('all');
                  setOnlyConflicts(false);
                  onResetFilters();
                }}
                class="inline-flex items-center px-3.5 py-1.5 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors cursor-pointer"
              >
                {t('common.resetFilters', locale)}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div class="space-y-6">
            {slicedTimeline.months.map(({ group, blocks, renderedCount }, monthIdx) => (
              <section
                key={group.monthKey}
                id={`timeline-month-${group.monthKey}`}
                data-timeline-month={group.monthKey}
                aria-labelledby={`timeline-heading-${group.monthKey}`}
                class="timeline-month-section space-y-2.5"
              >
                {/* Monats-Kopfzeile */}
                <div class="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div class="flex items-center gap-2.5">
                    <h2
                      id={`timeline-heading-${group.monthKey}`}
                      class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white tracking-tight"
                    >
                      {group.label}
                    </h2>
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-150 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700">
                      {renderedCount < group.items.length
                        ? pickPublic(
                            {
                              de: `${renderedCount} von ${group.items.length} Terminen`,
                              en: `${renderedCount} of ${group.items.length} events`,
                              fr: `${renderedCount} sur ${group.items.length} événements`,
                              pl: `${renderedCount} z ${group.items.length} wydarzeń`,
                            },
                            pubLocale,
                          )
                        : group.items.length === 1
                          ? t('timeline.eventInMonth', locale)
                          : t('timeline.eventsInMonth', locale, { count: group.items.length })}
                    </span>
                  </div>
                <div class="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold">
                  {group.regionalCount > 0 && (
                    <span class="text-wcsPink-600 dark:text-wcsPink-400">
                      ● {group.regionalCount} Regional
                    </span>
                  )}
                  {group.proCount > 0 && (
                    <span class="text-teal-700 dark:text-teal-300">
                      ★ {group.proCount} Pro
                    </span>
                  )}
                  {group.wsdcCount > 0 && (
                    <span class="text-violet-700 dark:text-violet-300">
                      ★ {group.wsdcCount} WSDC
                    </span>
                  )}
                </div>
              </div>

              {/* Event-Zeilen & Überschneidungs-Cluster im Monat (Tourline-Schiene, Alt. C: Kapsel-Transfer-Balken) */}
              <div class="space-y-0">
                {(() => {
                  const getLastEventOfBlock = (b: (typeof blocks)[number]): WcsEvent =>
                    b.kind === 'single' ? b.item.event : b.items[b.items.length - 1].event;

                  const renderCardContent = (
                    item: TimelineEventItem,
                    options: {
                      inCluster: boolean;
                      isNext: boolean;
                      sharedIsoDates?: ReadonlySet<string>;
                    },
                  ) => {
                    const { inCluster, isNext, sharedIsoDates } = options;
                    const {
                      instanceKey,
                      event: ev,
                      sourceEvent,
                      occurrenceLabel,
                      countryFlag,
                      countryName,
                      city,
                      dateBadge,
                      conflict,
                    } = item;
                    const isPro = isProEvent(ev);
                    const visual = getTimelineEventVisual(ev, locale);
                    const detailPath = getEventDetailPath(sourceEvent, pubLocale);
                    const links = getEventLinks(ev);
                    const ticketBadge = classifyTicketStatus(ev.ticketStatus, undefined, locale);
                    const priceLabel = ev.preis ? formatInlinePrice(ev.preis) : '';
                    const trainerGroups = parseProGroups(ev.trainer);
                    const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
                    const proFlag = isPro ? 'ja' : 'nein';
                    const dayEntries = inCluster ? getEventDayEntries(ev, pubLocale) : [];
                    const isHighlighted = Boolean(focusedEventId && focusedEventId === sourceEvent.id);
                    const parentId = String(sourceEvent.parentId ?? '').trim();
                    const parentEvent = relationIndex
                      ? parentId && parentId !== sourceEvent.id
                        ? (relationIndex.byId.get(parentId) ?? null)
                        : null
                      : allEvents && allEvents.length > 0
                        ? getParentEvent(sourceEvent, allEvents)
                        : null;
                    const childEvents = relationIndex
                      ? sourceEvent.id
                        ? (relationIndex.childrenByParentId.get(sourceEvent.id) ?? [])
                        : []
                      : allEvents && allEvents.length > 0
                        ? getChildEvents(sourceEvent, allEvents)
                        : [];

                    // Nur bei isolierten (z. B. monatsübergreifenden) Überschneidungen kompakter Hinweis
                    const isolatedConflictSummary =
                      !inCluster && conflict
                        ? conflict.peers
                            .slice(0, 2)
                            .map((p) => (showCountryFlags ? `${p.countryFlag} ${p.titel}` : p.titel))
                            .join(', ') +
                          (conflict.peers.length > 2 ? ` +${conflict.peers.length - 2}` : '')
                        : '';

                    const isSaved = Boolean(savedIdSet?.has(sourceEvent.id));

                    const iconBtnClass =
                      'inline-flex items-center justify-center w-7 h-7 rounded-lg text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900 border border-transparent hover:border-wcsNavy-200 dark:hover:border-slate-700 transition-colors cursor-pointer';

                    const rightIconToolbar = (
                      <>
                        <TimelineShareButton
                          sourceEvent={sourceEvent}
                          wsdcFlag={wsdcFlag}
                          proFlag={proFlag}
                        />
                        {onFocusOnMap && (
                          <button
                            type="button"
                            onClick={() => onFocusOnMap(sourceEvent)}
                            title={t('common.mapShort', locale)}
                            aria-label={t('common.mapShort', locale)}
                            class={iconBtnClass}
                          >
                            <svg
                              class="w-3.5 h-3.5"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              aria-hidden="true"
                            >
                              <path d={LOCATION_PIN_INNER_PATH} />
                              <path d={LOCATION_PIN_OUTER_PATH} />
                            </svg>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) =>
                            onOpenCalendarMenu(ev, 'Timeline', e.currentTarget as HTMLElement)
                          }
                          title={t('common.addToCalendar', locale)}
                          aria-label={t('common.addToCalendar', locale)}
                          class={`calendar-menu-btn ${iconBtnClass}`}
                        >
                          <svg
                            class="w-3.5 h-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                          >
                            <path d={CALENDAR_ICON_PATH} />
                          </svg>
                        </button>

                        {links.website && (
                          <a
                            href={links.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={t('common.website', locale)}
                            aria-label={t('common.website', locale)}
                            onClick={() =>
                              trackUmamiEvent('Event-Link', {
                                typ: 'website',
                                bereich: 'Timeline',
                                wsdc: wsdcFlag,
                                pro: proFlag,
                              })
                            }
                            class={iconBtnClass}
                          >
                            <svg
                              class="w-3.5 h-3.5"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                              <polyline points="15 3 21 3 21 9" />
                              <line x1="10" y1="14" x2="21" y2="3" />
                            </svg>
                          </a>
                        )}

                        {links.anmeldung && (
                          <a
                            href={links.anmeldung}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={getRegistrationLinkLabel(links.anmeldung, pubLocale)}
                            aria-label={getRegistrationLinkLabel(links.anmeldung, pubLocale)}
                            onClick={() =>
                              trackUmamiEvent('Event-Link', {
                                typ: 'anmeldung',
                                bereich: 'Timeline',
                                wsdc: wsdcFlag,
                                pro: proFlag,
                              })
                            }
                            class="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white whitespace-nowrap transition-colors"
                          >
                            <span class="hidden sm:inline">
                              {getRegistrationLinkLabel(links.anmeldung, pubLocale)}
                            </span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        )}
                      </>
                    );

                    return (
                      <article
                        key={instanceKey}
                        id={`event-${sourceEvent.id}`}
                        data-timeline-event-id={ev.id}
                        data-timeline-conflict={conflict ? 'true' : 'false'}
                        onPointerEnter={(e) => {
                          if (e.pointerType === 'mouse') onHoverEvent?.(sourceEvent.id);
                        }}
                        onPointerLeave={(e) => {
                          if (e.pointerType === 'mouse') onHoverEvent?.(null);
                        }}
                        class={`rounded-2xl bg-white dark:bg-wcsNavy-800/95 border transition-colors px-3.5 sm:px-4 py-2.5 sm:py-3 shadow-xs space-y-1 ${
                          isHighlighted
                            ? 'border-wcsPink-500 ring-2 ring-wcsPink-500/25'
                            : isNext
                              ? 'border-wcsPink-500/45 hover:border-wcsPink-500/70'
                              : inCluster
                                ? 'border-wcsNavy-200/80 dark:border-slate-700/65 hover:border-wcsPink-500/45'
                                : 'border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/45'
                        }`}
                      >
                        {/* Zeile 1: Badges + Titel inline in voller Breite | Preis/Status + Merk-Stern rechts */}
                        <div class="flex items-start justify-between gap-2.5">
                          <h3 class="min-w-0 flex-1 text-sm sm:text-[15px] font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                            {inCluster && (
                              <span
                                class="inline-flex items-center align-middle mr-1.5 mb-0.5 font-mono text-[11px] font-bold tabular-nums text-wcsNavy-700 dark:text-slate-200"
                              >
                                {dateBadge.dateText}
                              </span>
                            )}
                            <span
                              class={`inline-flex items-center align-middle mr-1.5 mb-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap ${visual.badgeClass}`}
                            >
                              {visual.label}
                            </span>

                            {isNext && (
                              <span class="inline-flex items-center align-middle mr-1.5 mb-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400">
                                {pickPublic(
                                  {
                                    de: 'Nächster Termin',
                                    en: 'Next event',
                                    fr: 'Prochain événement',
                                    pl: 'Najbliższe wydarzenie',
                                  },
                                  pubLocale,
                                )}
                              </span>
                            )}

                            {inCluster &&
                              density === 'detailed' &&
                              dayEntries.length > 0 &&
                              dayEntries.map((entry) => {
                                const isOverlapDay = sharedIsoDates?.has(entry.iso) ?? false;
                                return (
                                  <span
                                    key={entry.iso}
                                    data-overlap-day={isOverlapDay ? 'true' : 'false'}
                                    class={`inline-flex items-center align-middle mr-1 mb-0.5 rounded-md text-[10px] whitespace-nowrap ${
                                      isOverlapDay
                                        ? 'px-1.5 py-0.5 font-bold bg-white dark:bg-wcsNavy-900/85 text-[#4a3d35] dark:text-[#e2d6cc] border border-[#8c7768]/38 dark:border-[#a89180]/34'
                                        : 'px-1 py-0.5 font-medium text-wcsNavy-500/80 dark:text-slate-400/80'
                                    }`}
                                  >
                                    {entry.label}
                                  </span>
                                );
                              })}

                            {occurrenceLabel && (
                              <span
                                data-occurrence-label="true"
                                class="inline-flex items-center align-middle mr-1.5 mb-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-wcsNavy-150 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700"
                              >
                                {occurrenceLabel}
                              </span>
                            )}

                            {ev.inklParty === 'offen' && (
                              <span class="inline-flex items-center align-middle mr-1.5 mb-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400 border border-wcsPink-500/25">
                                {getInklPartyLabel('offen', pubLocale)}
                              </span>
                            )}

                            {detailPath ? (
                              <a
                                href={detailPath}
                                onClick={() =>
                                  trackUmamiEvent('Event-Detailseite', {
                                    bereich: 'Timeline',
                                    wsdc: wsdcFlag,
                                    pro: proFlag,
                                  })
                                }
                                class="align-middle hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                              >
                                {ev.titel}
                              </a>
                            ) : (
                              <span class="align-middle">{ev.titel}</span>
                            )}
                          </h3>

                          <div class="flex items-center gap-1.5 shrink-0">
                            {ticketBadge ? (() => {
                              const earlyBirdHref =
                                isEarlyBirdStatus(ev.ticketStatus) && links.anmeldung
                                  ? links.anmeldung
                                  : null;
                              const badgeLabel =
                                priceLabel && priceLabel.length <= 18 && !ticketBadge.label.includes('€')
                                  ? `${ticketBadge.label} · ${priceLabel}`
                                  : ticketBadge.label;
                              const badgeTitle =
                                priceLabel && !badgeLabel.includes(priceLabel)
                                  ? `${ticketBadge.fullLabel} · ${ev.preis}`
                                  : ticketBadge.fullLabel;
                              if (earlyBirdHref) {
                                return (
                                  <a
                                    href={earlyBirdHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    data-timeline-ticket-status="true"
                                    class={`hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap hover:opacity-85 transition-opacity ${getTicketStatusClasses(ticketBadge.tone)}`}
                                    title={badgeTitle}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      trackUmamiEvent('Event-Link', {
                                        typ: 'anmeldung',
                                        bereich: 'Timeline-Early-Bird',
                                        wsdc: wsdcFlag,
                                        pro: proFlag,
                                      });
                                    }}
                                  >
                                    <span>{badgeLabel} ↗</span>
                                  </a>
                                );
                              }
                              return (
                                <span
                                  data-timeline-ticket-status="true"
                                  class={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap ${getTicketStatusClasses(ticketBadge.tone)}`}
                                  title={badgeTitle}
                                >
                                  {badgeLabel}
                                </span>
                              );
                            })() : priceLabel ? (
                              <span
                                data-timeline-price="true"
                                class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 max-w-[200px] truncate whitespace-nowrap bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-200 border border-wcsNavy-200/80 dark:border-slate-700"
                                title={ev.preis}
                              >
                                {priceLabel}
                              </span>
                            ) : null}

                            {onToggleSaved && (() => {
                              const isRecurringOccurrence = Boolean(occurrenceLabel);
                              return (
                              <button
                                type="button"
                                onClick={() => {
                                  const willSave = !isSaved;
                                  onToggleSaved(sourceEvent);
                                  if (isRecurringOccurrence) {
                                    showSeriesToast(
                                      willSave
                                        ? pickPublic(
                                            {
                                              de: 'Alle Termine dieser Serie gemerkt',
                                              en: 'All dates in this series saved',
                                              fr: 'Toutes les dates de cette série enregistrées',
                                              pl: 'Zapisano wszystkie terminy z tej serii',
                                            },
                                            pubLocale,
                                          )
                                        : pickPublic(
                                            {
                                              de: 'Ganze Serie von der Merkliste entfernt',
                                              en: 'Full series removed from watchlist',
                                              fr: 'Toute la série retirée des favoris',
                                              pl: 'Usunięto całą serię z zapisanych',
                                            },
                                            pubLocale,
                                          ),
                                    );
                                  }
                                }}
                                data-watchlist-toggle={sourceEvent.id}
                                aria-pressed={isSaved}
                                aria-label={
                                  isSaved
                                    ? isRecurringOccurrence
                                      ? pickPublic(
                                          {
                                            de: `Ganze Serie „${sourceEvent.titel}“ von der Merkliste entfernen`,
                                            en: `Remove full series “${sourceEvent.titel}” from watchlist`,
                                            fr: `Retirer toute la série « ${sourceEvent.titel} » des favoris`,
                                            pl: `Usuń całą serię „${sourceEvent.titel}” z zapisanych`,
                                          },
                                          pubLocale,
                                        )
                                      : pickPublic(
                                          {
                                            de: `„${sourceEvent.titel}“ von der Merkliste entfernen`,
                                            en: `Remove “${sourceEvent.titel}” from watchlist`,
                                            fr: `Retirer « ${sourceEvent.titel} » des favoris`,
                                            pl: `Usuń „${sourceEvent.titel}” z zapisanych`,
                                          },
                                          pubLocale,
                                        )
                                    : isRecurringOccurrence
                                      ? pickPublic(
                                          {
                                            de: `Ganze Serie „${sourceEvent.titel}“ zur Merkliste hinzufügen`,
                                            en: `Save full series “${sourceEvent.titel}” to watchlist`,
                                            fr: `Ajouter toute la série « ${sourceEvent.titel} » aux favoris`,
                                            pl: `Zapisz całą serię „${sourceEvent.titel}”`,
                                          },
                                          pubLocale,
                                        )
                                      : pickPublic(
                                          {
                                            de: `„${sourceEvent.titel}“ zur Merkliste hinzufügen`,
                                            en: `Save “${sourceEvent.titel}” to watchlist`,
                                            fr: `Ajouter « ${sourceEvent.titel} » aux favoris`,
                                            pl: `Zapisz „${sourceEvent.titel}”`,
                                          },
                                          pubLocale,
                                        )
                                }
                                title={
                                  isSaved
                                    ? isRecurringOccurrence
                                      ? pickPublic(
                                          {
                                            de: 'Ganze Serie von Merkliste entfernen',
                                            en: 'Remove full series from watchlist',
                                            fr: 'Retirer toute la série des favoris',
                                            pl: 'Usuń całą serię z zapisanych',
                                          },
                                          pubLocale,
                                        )
                                      : pickPublic(
                                          {
                                            de: 'Von Merkliste entfernen',
                                            en: 'Remove from watchlist',
                                            fr: 'Retirer des favoris',
                                            pl: 'Usuń z zapisanych',
                                          },
                                          pubLocale,
                                        )
                                    : isRecurringOccurrence
                                      ? pickPublic(
                                          {
                                            de: 'Ganze Serie merken (alle Termine)',
                                            en: 'Save full series (all dates)',
                                            fr: 'Enregistrer toute la série (toutes les dates)',
                                            pl: 'Zapisz całą serię (wszystkie terminy)',
                                          },
                                          pubLocale,
                                        )
                                      : pickPublic(
                                          {
                                            de: 'Zur Merkliste hinzufügen',
                                            en: 'Add to watchlist',
                                            fr: 'Ajouter aux favoris',
                                            pl: 'Dodaj do zapisanych',
                                          },
                                          pubLocale,
                                        )
                                }
                                class={`event-watchlist-btn inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer ${
                                  isSaved
                                    ? 'bg-amber-500/15 dark:bg-amber-400/20 border-amber-500/50 text-amber-600 dark:text-amber-300'
                                    : 'bg-transparent border-transparent text-wcsNavy-400 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900 hover:border-wcsNavy-200 dark:hover:border-slate-700'
                                }`}
                              >
                                <svg
                                  class="w-4 h-4"
                                  viewBox="0 0 24 24"
                                  fill={isSaved ? 'currentColor' : 'none'}
                                  stroke="currentColor"
                                  stroke-width="2"
                                  stroke-linecap="round"
                                  stroke-linejoin="round"
                                  aria-hidden="true"
                                >
                                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                </svg>
                              </button>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Zeile 2: Kompakte Meta-Zeile (Ort · Veranstalter · Uhrzeit · Pros) */}
                        <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-wcsNavy-600 dark:text-slate-300">
                          <span
                            class="inline-flex items-center gap-1"
                            title={showCountryFlags ? countryName : undefined}
                          >
                            {showCountryFlags && <span aria-hidden="true">{countryFlag}</span>}
                            <span class="font-medium text-wcsNavy-800 dark:text-slate-200">{city}</span>
                          </span>
                          {ev.distanceKm !== null && ev.distanceKm > 0 && (
                            <span class="text-wcsNavy-500 dark:text-slate-400">
                              · ~{formatRadiusKm(ev.distanceKm)}
                            </span>
                          )}
                          {ev.veranstalter && (
                            <span class="text-wcsNavy-500 dark:text-slate-400">
                              · {ev.veranstalter}
                            </span>
                          )}
                          {ev.uhrzeit && (
                            <span class="text-wcsNavy-500 dark:text-slate-400">
                              · {ev.uhrzeit}
                            </span>
                          )}
                          {trainerGroups.length > 0 && (
                            <span
                              class="text-wcsNavy-500 dark:text-slate-400"
                              data-event-trainers="true"
                            >
                              ·{' '}
                              <strong class="font-semibold text-wcsNavy-700 dark:text-slate-300">
                                {wsdcFlag === 'ja' || proFlag === 'ja'
                                  ? t('card.pros', locale)
                                  : t('card.trainers', locale)}
                              </strong>{' '}
                              {trainerGroups.map((group, groupIdx) => {
                                const groupKey = group.members.map((m) => m.slug).join('&');
                                return (
                                  <span
                                    key={groupKey}
                                    data-trainer-group={group.members.length > 1 ? 'pair' : 'solo'}
                                  >
                                    {groupIdx > 0 && ', '}
                                    {group.members.map((member, memberIdx) => {
                                      const isCourse =
                                        String(ev.kategorie || '').trim().toLowerCase() === 'kurs';
                                      const proUrl = isCourse
                                        ? ''
                                        : getProRadarUrl(member.slug, pubLocale);
                                      const isExternal = proUrl.startsWith('http');
                                      return (
                                        <span key={member.slug}>
                                          {memberIdx > 0 && (
                                            <span
                                              aria-hidden="true"
                                              class="text-wcsNavy-400 dark:text-slate-500"
                                            >
                                              {' & '}
                                            </span>
                                          )}
                                          {isCourse ? (
                                            <span class="font-medium text-wcsNavy-700 dark:text-slate-200">
                                              {member.name}
                                            </span>
                                          ) : (
                                            <a
                                              href={proUrl}
                                              target={isExternal ? '_blank' : undefined}
                                              rel={isExternal ? 'noopener noreferrer' : undefined}
                                              title={pickPublic(
                                                {
                                                  de: `Alle kommenden Termine mit ${member.name} im Pro-Radar`,
                                                  en: `All upcoming events with ${member.name} in Pro Radar`,
                                                  fr: `Tous les prochains événements avec ${member.name} dans le Radar Pros`,
                                                  pl: `Wszystkie nadchodzące wydarzenia z ${member.name} w Radarze Pros`,
                                                },
                                                pubLocale,
                                              )}
                                              onClick={() =>
                                                trackUmamiEvent('Pro-Radar (Timeline)', {
                                                  trainer: member.name,
                                                })
                                              }
                                              class="font-medium text-wcsNavy-700 dark:text-slate-200 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 hover:underline transition-colors"
                                            >
                                              {member.name}
                                              {isExternal && (
                                                <span aria-hidden="true" class="ml-0.5 text-[10px]">
                                                  ↗
                                                </span>
                                              )}
                                            </a>
                                          )}
                                        </span>
                                      );
                                    })}
                                  </span>
                                );
                              })}
                            </span>
                          )}
                        </div>

                        {/* Mobiler Preis-/Status-Hinweis falls auf <sm oben ausgeblendet */}
                        {(ticketBadge || priceLabel) && (
                          <div class="flex sm:hidden flex-wrap items-center gap-1.5 pt-0.5">
                            {ticketBadge && (
                              <span
                                data-timeline-ticket-status="true"
                                class={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${getTicketStatusClasses(ticketBadge.tone)}`}
                              >
                                {ticketBadge.label}
                              </span>
                            )}
                            {priceLabel && (
                              <span
                                data-timeline-price="true"
                                class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold max-w-full truncate bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-200 border border-wcsNavy-200/80 dark:border-slate-700"
                                title={ev.preis}
                              >
                                {priceLabel}
                              </span>
                            )}
                          </div>
                        )}

                        {isolatedConflictSummary && (
                          <p
                            data-conflict-notice="true"
                            class="inline-flex flex-wrap items-center gap-1 text-[11px] font-semibold text-[#594b42] dark:text-[#cfc0b4]"
                          >
                            <svg
                              class="w-3.5 h-3.5 shrink-0 text-[#8c7768] dark:text-[#a89180]"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              aria-hidden="true"
                            >
                              <rect x="3" y="4" width="11" height="11" rx="2" />
                              <rect x="10" y="9" width="11" height="11" rx="2" />
                            </svg>
                            <span>
                              {pickPublic(
                                {
                                  de: 'Überschneidung mit',
                                  en: 'Overlaps with',
                                  fr: 'Chevauchement avec',
                                  pl: 'Kolizja z',
                                },
                                pubLocale,
                              )}{' '}
                              {isolatedConflictSummary}
                            </span>
                          </p>
                        )}

                        {/* Zeile 3: Kompakte (1 Zeile) oder ausführliche (2 Zeilen) Beschreibung inkl. Details + schlanke Icon-Toolbar */}
                        <TimelineCompactDescription
                          ev={ev}
                          sourceEvent={sourceEvent}
                          wsdcFlag={wsdcFlag}
                          proFlag={proFlag}
                          parentEvent={parentEvent}
                          childEvents={childEvents}
                          detailPath={detailPath}
                          rightActions={rightIconToolbar}
                          density={density}
                          showFullPriceLine={Boolean(
                            priceLabel && (ticketBadge || priceLabel.length > 24),
                          )}
                        />

                        {/* Mobil-kompakter Wochentag (Screenreader-Fallback) */}
                        <span class="sr-only">
                          {dateBadge.dateText} {dateBadge.weekdayText}
                        </span>
                      </article>
                    );
                  };

                  const renderDateColumn = (
                    item: TimelineEventItem,
                    highlight: boolean,
                    extraTopClass = 'pt-3',
                  ) => (
                    <div class={`pb-3 text-right px-0.5 min-w-0 ${extraTopClass}`}>
                      <div
                        class={`text-xs sm:text-[13px] font-extrabold leading-tight tabular-nums ${
                          highlight
                            ? 'text-wcsPink-600 dark:text-wcsPink-400'
                            : 'text-wcsNavy-900 dark:text-white'
                        }`}
                      >
                        {item.dateBadge.dateText}
                      </div>
                      {(item.dateBadge.weekdayText || (showCountryFlags && item.countryCode)) && (
                        <div class="mt-0.5 flex flex-wrap items-center justify-end gap-1 text-[11px] text-wcsNavy-600 dark:text-slate-300">
                          {item.dateBadge.weekdayText && (
                            <span class="font-medium text-wcsNavy-500 dark:text-slate-400">
                              {item.dateBadge.weekdayText}
                            </span>
                          )}
                          {showCountryFlags && item.countryCode && (
                            <span class="inline-flex items-center px-1 py-px rounded bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200/80 dark:border-slate-700 font-mono text-[10px] font-bold text-wcsNavy-600 dark:text-slate-300">
                              {item.countryCode}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );

                  const renderGapLabel = (gapDays: number | null) =>
                    gapDays !== null ? (
                      <div class="mb-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
                        <svg
                          class="w-3 h-3 shrink-0 text-wcsNavy-400 dark:text-slate-500"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2.2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 5v14" />
                          <path d="m19 12-7 7-7-7" />
                        </svg>
                        <span class="font-mono tabular-nums">{gapDays}d</span>
                      </div>
                    ) : null;

                  const isFirstMonthOverall = monthIdx === 0;
                  const isLastMonthOverall = monthIdx === slicedTimeline.months.length - 1;

                  return blocks.map((block, blockIdx) => {
                    const prevEv =
                      blockIdx > 0 ? getLastEventOfBlock(blocks[blockIdx - 1]) : null;
                    const firstEvOfBlock =
                      block.kind === 'single' ? block.item.event : block.items[0].event;
                    const gapDays = prevEv ? getGapDaysBetweenEvents(prevEv, firstEvOfBlock) : null;
                    const isFirstBlockInMonth = blockIdx === 0;
                    const isLastBlockInMonth = blockIdx === blocks.length - 1;
                    const isVeryFirstBlock = isFirstMonthOverall && isFirstBlockInMonth;
                    const isVeryLastBlock = isLastMonthOverall && isLastBlockInMonth;

                    if (block.kind === 'single') {
                      const isNext = isVeryFirstBlock;
                      const visual = getTimelineEventVisual(block.item.event, locale);
                      const hasIsolatedConflict = Boolean(block.item.conflict);

                      return (
                        <div
                          key={block.item.instanceKey}
                          class="grid grid-cols-[62px_18px_1fr] sm:grid-cols-[74px_22px_1fr] gap-x-1.5 sm:gap-x-2 items-stretch"
                        >
                          {renderDateColumn(
                            block.item,
                            isNext,
                            gapDays !== null ? 'pt-[42px]' : 'pt-[18px]',
                          )}
                          <div class="relative flex flex-col items-center" aria-hidden="true">
                            <div
                              class={`w-[1.5px] shrink-0 ${
                                gapDays !== null ? 'h-[44px]' : 'h-[20px]'
                              } ${
                                isVeryFirstBlock
                                  ? 'bg-transparent'
                                  : 'bg-wcsNavy-200 dark:bg-slate-600'
                              }`}
                            />
                            <div class="relative flex items-center justify-center shrink-0">
                              <div
                                class={`rounded-full ${
                                  isNext
                                    ? 'w-3.5 h-3.5 bg-wcsPink-500 border-2 border-wcsPink-500 ring-4 ring-wcsPink-500/20'
                                    : hasIsolatedConflict
                                      ? 'w-3 h-3 bg-white dark:bg-wcsNavy-900 border-2 border-[#8c7768] dark:border-[#a89180] ring-2 ring-[#8c7768]/20 dark:ring-[#a89180]/20'
                                      : `w-2.5 h-2.5 border ${visual.dotClass}`
                                }`}
                              />
                              {hasIsolatedConflict && (
                                <span class="absolute left-full w-2 border-t border-dashed border-[#8c7768] dark:border-[#a89180]" />
                              )}
                            </div>
                            <div
                              class={`w-[1.5px] flex-1 ${
                                isVeryLastBlock
                                  ? 'bg-transparent'
                                  : 'bg-wcsNavy-200 dark:bg-slate-600'
                              }`}
                            />
                          </div>
                          <div class="py-1.5 min-w-0">
                            {renderGapLabel(gapDays)}
                            {renderCardContent(block.item, {
                              inCluster: false,
                              isNext,
                            })}
                          </div>
                        </div>
                      );
                    }

                    // Conflict-Cluster (Konzept C+ Hybrid: Gruppierte Kachel mit Steingrau-Akzent & ruhiger 1,5px-Linie)
                    const isoCounts = new Map<string, number>();
                    let minIso = block.items[0].event.datum;
                    let maxIso = block.items[0].event.endDatum || block.items[0].event.datum;
                    for (const item of block.items) {
                      const evStart = item.event.datum;
                      const evEnd = item.event.endDatum || item.event.datum;
                      if (evStart && evStart < minIso) minIso = evStart;
                      if (evEnd && evEnd > maxIso) maxIso = evEnd;
                      const uniqueIsos = new Set(getEventDateSpan(item.event).slice(0, 5));
                      for (const iso of uniqueIsos) {
                        isoCounts.set(iso, (isoCounts.get(iso) || 0) + 1);
                      }
                    }
                    const clusterRangeLabel = formatTimelineDateBadge(
                      { datum: minIso, endDatum: maxIso > minIso ? maxIso : '' },
                      pubLocale,
                    ).dateText;
                    const clusterCountLabel =
                      block.totalCount && block.totalCount > block.items.length
                        ? pickPublic(
                            {
                              de: `${block.items.length}/${block.totalCount} parallel`,
                              en: `${block.items.length}/${block.totalCount} parallel`,
                              fr: `${block.items.length}/${block.totalCount} parallèles`,
                              pl: `${block.items.length}/${block.totalCount} równol.`,
                            },
                            pubLocale,
                          )
                        : pickPublic(
                            {
                              de: `${block.items.length} parallel`,
                              en: `${block.items.length} parallel`,
                              fr: `${block.items.length} parallèles`,
                              pl: `${block.items.length} równol.`,
                            },
                            pubLocale,
                          );
                    const sharedIsoDates = new Set<string>();
                    for (const [iso, count] of isoCounts.entries()) {
                      if (count >= 2) sharedIsoDates.add(iso);
                    }
                    const unionDays = Array.from(isoCounts.keys())
                      .sort()
                      .slice(0, 5)
                      .map((iso) => ({
                        iso,
                        label: getWeekdayShortForIso(iso, pubLocale),
                        shared: sharedIsoDates.has(iso),
                      }))
                      .filter((d): d is { iso: string; label: string; shared: boolean } => Boolean(d.label));

                    return (
                      <div
                        key={`cluster-${block.key}`}
                        data-timeline-conflict-cluster="true"
                        class="grid grid-cols-[62px_18px_1fr] sm:grid-cols-[74px_22px_1fr] gap-x-1.5 sm:gap-x-2 items-stretch"
                      >
                        {/* Linke Datumsspalte: ruhiger Zeitraum-Anker für die gesamte Gruppe */}
                        <div
                          class={`pb-3 text-right px-0.5 min-w-0 ${
                            gapDays !== null ? 'pt-[42px]' : 'pt-[18px]'
                          }`}
                        >
                          <div class="text-xs font-extrabold leading-tight tabular-nums text-wcsNavy-900 dark:text-white">
                            {clusterRangeLabel}
                          </div>
                          <div class="mt-0.5 text-[10px] font-semibold text-[#594b42] dark:text-[#cfc0b4]">
                            {clusterCountLabel}
                          </div>
                        </div>

                        {/* Vertikale Timeline-Schiene: bleibt schlanke 1,5px-Linie mit Doppelring-Knoten */}
                        <div class="relative flex flex-col items-center" aria-hidden="true">
                          <div
                            class={`w-[1.5px] shrink-0 ${gapDays !== null ? 'h-[44px]' : 'h-[20px]'} ${
                              isVeryFirstBlock
                                ? 'bg-transparent'
                                : 'bg-wcsNavy-200 dark:bg-slate-600'
                            }`}
                          />
                          <div class="w-3 h-3 rounded-full flex items-center justify-center shrink-0 bg-wcsNavy-50 dark:bg-wcsNavy-950 border-[1.5px] border-[#8c7768] dark:border-[#a89180] ring-4 ring-[#8c7768]/20 dark:ring-[#a89180]/20">
                            <div class="w-1.5 h-1.5 rounded-full bg-[#8c7768] dark:bg-[#a89180]" />
                          </div>
                          <div
                            class={`w-[1.5px] flex-1 ${
                              isVeryLastBlock
                                ? 'bg-transparent'
                                : 'bg-wcsNavy-200 dark:bg-slate-600'
                            }`}
                          />
                        </div>

                        {/* Gruppierte Sammel-Kachel mit dünnem Steingrau-Rand links */}
                        <div class="py-1.5 min-w-0">
                          {renderGapLabel(gapDays)}
                          <div class="rounded-2xl overflow-hidden border border-wcsNavy-200/90 dark:border-slate-700/75 border-l-[3px] border-l-[#8c7768] dark:border-l-[#a89180] bg-wcsNavy-150/40 dark:bg-white/[0.025]">
                            <div
                              data-conflict-notice="true"
                              class="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-wcsNavy-200/70 dark:border-slate-700/60 bg-wcsNavy-150/55 dark:bg-white/[0.03]"
                            >
                              <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#594b42] dark:text-[#cfc0b4]">
                                <svg
                                  class="w-3.5 h-3.5 shrink-0 text-[#8c7768] dark:text-[#a89180]"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  stroke-width="2"
                                  stroke-linecap="round"
                                  stroke-linejoin="round"
                                  aria-hidden="true"
                                >
                                  <rect x="3" y="4" width="11" height="11" rx="2" />
                                  <rect x="10" y="9" width="11" height="11" rx="2" />
                                </svg>
                                <span>
                                  {block.totalCount && block.totalCount > block.items.length
                                    ? pickPublic(
                                        {
                                          de: `${block.items.length} von ${block.totalCount} parallel · ${block.sameWeekend ? 'selbes Wochenende' : 'selber Tag'}`,
                                          en: `${block.items.length} of ${block.totalCount} parallel · ${block.sameWeekend ? 'same weekend' : 'same day'}`,
                                          fr: `${block.items.length} sur ${block.totalCount} parallèles · ${block.sameWeekend ? 'même week-end' : 'même jour'}`,
                                          pl: `${block.items.length} z ${block.totalCount} równoległych · ${block.sameWeekend ? 'ten sam weekend' : 'ten sam dzień'}`,
                                        },
                                        pubLocale,
                                      )
                                    : pickPublic(
                                        {
                                          de: `${block.items.length} parallel · ${block.sameWeekend ? 'selbes Wochenende' : 'selber Tag'}`,
                                          en: `${block.items.length} parallel · ${block.sameWeekend ? 'same weekend' : 'same day'}`,
                                          fr: `${block.items.length} parallèles · ${block.sameWeekend ? 'même week-end' : 'même jour'}`,
                                          pl: `${block.items.length} równoległe · ${block.sameWeekend ? 'ten sam weekend' : 'ten sam dzień'}`,
                                        },
                                        pubLocale,
                                      )}
                                </span>
                              </span>
                              {unionDays.length > 0 && (
                                <span class="hidden sm:inline-flex items-center gap-1" aria-hidden="true">
                                  {unionDays.map((d) => (
                                    <span
                                      key={d.iso}
                                      class={`inline-flex items-center rounded-md text-[10px] ${
                                        d.shared
                                          ? 'px-1.5 py-0.5 font-bold bg-white dark:bg-wcsNavy-900/85 text-[#4a3d35] dark:text-[#e2d6cc] border border-[#8c7768]/38 dark:border-[#a89180]/34'
                                          : 'px-1 py-0.5 font-medium text-wcsNavy-500/80 dark:text-slate-400/80'
                                      }`}
                                    >
                                      {d.label}
                                    </span>
                                  ))}
                                </span>
                              )}
                            </div>
                            <div class="p-2 space-y-1.5">
                              {block.items.map((item, clusterIdx) => {
                                const isNext = isVeryFirstBlock && clusterIdx === 0;
                                return renderCardContent(item, {
                                  inCluster: true,
                                  isNext,
                                  sharedIsoDates,
                                });
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </section>
          ))}
          </div>
          <ListLoadMore
            total={displayedItemCount}
            visible={slicedTimeline.renderedCount}
            locale={locale}
            onLoadMore={() => setVisibleCount((prev) => prev + LIST_PAGE_SIZE)}
            onShowAll={() => setVisibleCount(displayedItemCount)}
          />
        </>
      )}

      {seriesToast && (
        <div
          role="status"
          aria-live="polite"
          data-timeline-series-toast="true"
          class="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2 rounded-full text-xs font-semibold shadow-lg bg-wcsNavy-900 text-white dark:bg-white dark:text-wcsNavy-900 border border-wcsNavy-700/60 dark:border-slate-200 whitespace-nowrap"
        >
          {seriesToast}
        </div>
      )}
    </div>
  );
}
