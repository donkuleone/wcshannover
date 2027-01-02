import { useEffect, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  BANKNOTE_ICON_PATH,
  LOCATION_PIN_INNER_PATH,
  LOCATION_PIN_OUTER_PATH,
  PARTY_ICON_PATH,
  PIN_ICON_PATH,
  USERS_ICON_PATH,
} from '../lib/brandIcons.ts';
import { buildGoogleMapsDirectionsUrl, buildGoogleMapsPlaceUrl } from '../lib/calendar.ts';
import { ACTIVE_BRAND, CATEGORY_COLORS } from '../lib/config.ts';
import { formatBoardCountChipText, type BoardEventCounts } from '../lib/board.ts';
import { fetchBoardCountsOnce, getCachedBoardCounts } from '../lib/boardClient.ts';
import {
  formatEventDateDisplay,
  formatInlinePrice,
  getEventLinks,
  getRegistrationLinkLabel,
  isOrganizerInLocation,
  parseMembershipSources,
} from '../lib/events.ts';
import {
  getBoundedCourseSessionCount,
  getCategoryLabel,
  getChildEvents,
  getInklPartyLabel,
  getInklPartyTooltip,
  getParentEvent,
  isProEvent,
  type EventRelationIndex,
} from '../lib/filter.ts';
import { cleanRegionLabel, formatRadiusKm, shouldShowCountryBadge } from '../lib/geo.ts';
import { getOrganizerAnchorHref } from '../lib/organizers.ts';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  pickPublic,
  t,
  translateLocationDetailTag,
  translateRecurrence,
  translateRegistrationMode,
} from '../lib/i18n.ts';
import {
  getEventScoringLink,
  getResultsLinkLabel,
  isEventPast,
  resolveScoringUrl,
  TROPHY_ICON_PATH,
} from '../lib/scoringResults.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import { buildEventPermalink, shareEvent } from '../lib/share.ts';
import { getProRadarUrl, parseProGroups } from '../lib/pros';
import {
  classifyTicketStatus,
  isEarlyBirdStatus,
  parseLocationDetails,
  parseTrainerList,
  parseVideoLink,
} from '../lib/travel.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

interface EventCardProps {
  event: WcsEvent;
  sourceEvent?: WcsEvent;
  occurrenceIndex?: number;
  occurrenceTotal?: number;
  domId?: string;
  allEvents?: readonly WcsEvent[];
  relationIndex?: EventRelationIndex;
  isHighlighted?: boolean;
  isOverlayWsdc?: boolean;
  isOverlayProWorkshop?: boolean;
  showDistance?: boolean;
  isSaved?: boolean;
  onToggleSaved?: (ev: WcsEvent) => void;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onFocusOnMap?: (ev: WcsEvent) => void;
  onHoverEvent?: (eventId: string | null) => void;
}

function CompactDescription({
  text,
  wsdcFlag,
  proFlag,
  parentEvent,
  childEvents = [],
  mitgliedschaft,
  mitgliedschaftQuelle,
  veranstalter,
  trainer,
  anmeldungModus,
  locationDetails,
  videoUrl,
  hotelUrl,
  highlight,
  hero,
  detailPath,
  descriptionIsTranslated,
}: {
  text: string;
  wsdcFlag: 'ja' | 'nein';
  proFlag: 'ja' | 'nein';
  parentEvent?: WcsEvent | null;
  childEvents?: readonly WcsEvent[];
  mitgliedschaft?: string;
  mitgliedschaftQuelle?: string;
  veranstalter?: string;
  trainer?: string;
  anmeldungModus?: string;
  locationDetails?: string;
  videoUrl?: string;
  hotelUrl?: string;
  highlight?: string;
  /** Von einem Community Hero betreut (Badge „Hero“, anonym). */
  hero?: boolean;
  detailPath?: string | null;
  descriptionIsTranslated?: boolean;
}) {
  const locale = getCurrentLocale();
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const paragraphRef = useRef<HTMLParagraphElement>(null);
  const membershipSources = parseMembershipSources(mitgliedschaftQuelle, locale);
  const trainers = parseTrainerList(trainer);
  void trainers;
  const locationTags = parseLocationDetails(locationDetails).map((tag) =>
    translateLocationDetailTag(tag, locale),
  );
  const videoLink = parseVideoLink(videoUrl, locale);
  const translatedAnmeldungModus = translateRegistrationMode(anmeldungModus, locale);
  const highlightText = String(highlight || '').trim();
  const hasEnrichmentInfo =
    Boolean(hero) ||
    Boolean(highlightText) ||
    Boolean(translatedAnmeldungModus) ||
    locationTags.length > 0 ||
    Boolean(videoLink) ||
    Boolean(hotelUrl);
  const hasMembershipInfo = Boolean(mitgliedschaft) || membershipSources.length > 0;
  const hasRelations = Boolean(parentEvent) || childEvents.length > 0;
  const hasExtraDetails = hasRelations || hasMembershipInfo || hasEnrichmentInfo;

  useEffect(() => {
    const el = paragraphRef.current;
    if (!el || expanded) return;

    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      // +1 px Toleranz verhindert Fehlalarme durch Subpixel-Rundung bei Browser-Zoom / High-DPI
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
  }, [text, expanded]);

  const handleToggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next) {
      trackUmamiEvent('Event-Beschreibung', { aktion: 'aufklappen', wsdc: wsdcFlag, pro: proFlag });
    }
  };

  return (
    <div
      data-event-desc-container="true"
      class="text-xs text-wcsNavy-700/90 dark:text-slate-300/90 leading-relaxed"
    >
      {text && (
        <>
          {locale === 'en' && !descriptionIsTranslated && (
            <span
              data-german-desc-hint="true"
              class="inline-block mb-0.5 text-[10px] font-medium text-wcsNavy-500 dark:text-slate-400 italic"
            >
              {t('card.germanDescHint', locale)}
            </span>
          )}
          <p
            ref={paragraphRef}
            class={`text-xs sm:text-sm leading-snug sm:leading-relaxed ${
              !expanded ? 'line-clamp-2' : 'whitespace-pre-line'
            }`}
          >
            {text}
          </p>
        </>
      )}
      {expanded && hasEnrichmentInfo && (
        <div
          data-event-enrichment="true"
          class="mt-2 pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70 text-[11px] sm:text-xs text-wcsNavy-700 dark:text-slate-300 space-y-1.5"
        >
          {hero && (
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
                  class="inline-flex items-center px-1.5 py-0.5 rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
          {(hotelUrl || videoLink) && (
            <div class="flex flex-wrap items-center gap-2 pt-0.5">
              {hotelUrl && (
                <a
                  href={hotelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackUmamiEvent('Hotel-Link', { typ: 'offiziell', wsdc: wsdcFlag, pro: proFlag })
                  }
                  class="font-semibold text-violet-700 dark:text-violet-300 hover:underline"
                >
                  🏨 {t('card.eventHotel', locale)} ↗
                </a>
              )}
              {videoLink && (
                <a
                  href={videoLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackUmamiEvent('Event-Video', {
                      bereich: 'Liste',
                      wsdc: wsdcFlag,
                      pro: proFlag,
                    })
                  }
                  class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                >
                  ▶ {videoLink.label} ↗
                </a>
              )}
            </div>
          )}
        </div>
      )}
      {expanded && hasMembershipInfo && (
        <div
          data-event-membership="true"
          class="mt-1.5 rounded-xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200 dark:border-slate-700 px-2.5 py-2 text-[11px] sm:text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed space-y-1"
        >
          {mitgliedschaft && (
            <div>
              <span class="font-bold text-wcsNavy-900 dark:text-white">
                🪪 {t('card.membership', locale)}{' '}
              </span>
              <span class="whitespace-pre-line">{mitgliedschaft}</span>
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
              href={getOrganizerAnchorHref(veranstalter)}
              onClick={() =>
                trackUmamiEvent('Anbieter-Vergleich', { position: 'Event-Card' })
              }
              class="inline-flex items-center gap-1 text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
            >
              {pickPublic(
                {
                  de: 'Alle Anbieter & Konditionen vergleichen →',
                  en: 'Compare all local clubs & fees (DE) →',
                  fr: 'Comparer les clubs et tarifs locaux (DE) →',
                  pl: 'Porównaj lokalne kluby i ceny (DE) →',
                },
                getCurrentPublicLocale(),
              )}
            </a>
          </div>
        </div>
      )}
      {expanded && hasRelations && (
        <div
          data-event-relations="true"
          class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-wcsNavy-600 dark:text-slate-300"
        >
          {parentEvent && (
            <span class="inline-flex items-center gap-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900/70 border border-wcsNavy-200 dark:border-slate-700 px-2 py-0.5">
              <span aria-hidden="true">🔗</span>
              <span>{t('card.partOf', locale)}</span>
              {getEventDetailPath(parentEvent, getCurrentPublicLocale()) ? (
                <a
                  href={getEventDetailPath(parentEvent, getCurrentPublicLocale())!}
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
            const childPath = getEventDetailPath(child, getCurrentPublicLocale());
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
                    getCurrentPublicLocale(),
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
                  focusable="false"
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
                    {child.datum ? ` (${formatEventDateDisplay(child, getCurrentPublicLocale())})` : ''}
                  </a>
                ) : (
                  <span class="font-semibold">
                    {child.titel}
                    {child.datum ? ` (${formatEventDateDisplay(child, getCurrentPublicLocale())})` : ''}
                  </span>
                )}
              </span>
            );
          })}
        </div>
      )}
      {(isTruncated || hasExtraDetails || expanded || detailPath) && (
        <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {(isTruncated || hasExtraDetails || expanded) && (
            <button
              type="button"
              onClick={handleToggle}
              data-has-relations={hasExtraDetails ? 'true' : undefined}
              class="event-desc-toggle-btn text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
            >
              {expanded ? t('common.less', locale) : t('common.more', locale)}
            </button>
          )}
          {(isTruncated || hasExtraDetails || expanded) && detailPath && (
            <span aria-hidden="true" class="text-[11px] text-wcsNavy-300 dark:text-slate-600">
              ·
            </span>
          )}
          {detailPath && (
            <a
              href={detailPath}
              data-event-details-link="true"
              onClick={() =>
                trackUmamiEvent('Event-Detailseite', {
                  bereich: 'Liste',
                  wsdc: wsdcFlag,
                  pro: proFlag,
                })
              }
              class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
            >
              {pickPublic(
                {
                  de: 'Mehr Details →',
                  en: 'More details →',
                  fr: 'Plus de détails →',
                  pl: 'Więcej szczegółów →',
                },
                locale,
              )}
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function InlineGeoActions({
  event,
  wsdcFlag,
  proFlag,
  mapsPlaceUrl,
  mapsDirUrl,
  onFocusOnMap,
}: {
  event: WcsEvent;
  wsdcFlag: 'ja' | 'nein';
  proFlag: 'ja' | 'nein';
  mapsPlaceUrl: string;
  mapsDirUrl: string;
  onFocusOnMap?: (ev: WcsEvent) => void;
}) {
  const locale = getCurrentLocale();
  const pillClass =
    'inline-flex items-center px-1.5 py-0.5 rounded-md bg-wcsNavy-100 dark:bg-wcsNavy-900/90 border border-wcsNavy-200/90 dark:border-slate-700 text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors';

  return (
    <span class="inline-flex flex-wrap items-center gap-1 align-middle">
      {onFocusOnMap && event.lat !== null && event.lng !== null && (
        <button
          type="button"
          onClick={() => {
            trackUmamiEvent('Karte: Event fokussieren', {
              titel: event.titel,
              wsdc: wsdcFlag,
              pro: proFlag,
            });
            onFocusOnMap(event);
          }}
          class={`${pillClass} cursor-pointer`}
        >
          {t('common.mapShort', locale)}
        </button>
      )}
      <a
        href={mapsPlaceUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackUmamiEvent('Google Maps (Liste)', { wsdc: wsdcFlag, pro: proFlag })}
        class={pillClass}
      >
        Maps ↗
      </a>
      <a
        href={mapsDirUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackUmamiEvent('Google Maps (Route)', { bereich: 'Liste', wsdc: wsdcFlag, pro: proFlag })
        }
        class={pillClass}
      >
        {t('common.route', locale)} ↗
      </a>
    </span>
  );
}

export function EventCard({
  event,
  sourceEvent,
  occurrenceIndex,
  occurrenceTotal,
  domId,
  allEvents,
  relationIndex,
  isHighlighted = false,
  isOverlayWsdc = false,
  isOverlayProWorkshop = false,
  showDistance = ACTIVE_BRAND.id !== 'sugarpush',
  isSaved = false,
  onToggleSaved,
  onOpenCalendarMenu,
  onFocusOnMap,
  onHoverEvent,
}: EventCardProps) {
  const locale = getCurrentLocale();
  const canonicalEvent = sourceEvent ?? event;
  const links = getEventLinks(canonicalEvent);
  const wsdcFlag = canonicalEvent.wsdc ? 'ja' : 'nein';
  const isProWorkshop = isProEvent(canonicalEvent);
  const proFlag = isProWorkshop ? 'ja' : 'nein';
  const pubLocale = getCurrentPublicLocale();
  const inklPartyLabel = getInklPartyLabel(canonicalEvent.inklParty, pubLocale);
  const hasOccurrenceBadge =
    occurrenceIndex !== undefined && occurrenceTotal !== undefined && occurrenceTotal >= 2;
  const courseSessionCount = hasOccurrenceBadge
    ? null
    : getBoundedCourseSessionCount(canonicalEvent);
  const parentId = String(canonicalEvent.parentId ?? '').trim();
  const parentEvent = relationIndex
    ? parentId && parentId !== canonicalEvent.id
      ? (relationIndex.byId.get(parentId) ?? null)
      : null
    : allEvents
      ? getParentEvent(canonicalEvent, allEvents)
      : null;
  const childEvents = relationIndex
    ? canonicalEvent.id
      ? (relationIndex.childrenByParentId.get(canonicalEvent.id) ?? [])
      : []
    : allEvents
      ? getChildEvents(canonicalEvent, allEvents)
      : [];
  const badgeColor = canonicalEvent.wsdc
    ? CATEGORY_COLORS.wsdc
    : isProWorkshop
      ? CATEGORY_COLORS.proWorkshop
      : CATEGORY_COLORS[canonicalEvent.kategorie];
  const badgeLabel = canonicalEvent.wsdc
    ? t('card.badge.wsdc', locale)
    : isProWorkshop
      ? t('card.badge.pro', locale)
      : getCategoryLabel(canonicalEvent.kategorie, pubLocale);

  const mapsPlaceUrl = buildGoogleMapsPlaceUrl(canonicalEvent);
  const mapsDirUrl = buildGoogleMapsDirectionsUrl(canonicalEvent);

  const showOrganizerSeparately =
    Boolean(canonicalEvent.veranstalter) &&
    !isOrganizerInLocation(canonicalEvent.veranstalter, canonicalEvent.ort);
  const detailPath = getEventDetailPath(canonicalEvent, getCurrentPublicLocale());
  const permalink = buildEventPermalink(canonicalEvent);
  const recurrenceDisplay = translateRecurrence(canonicalEvent.wiederholung, locale);

  const [shareCopied, setShareCopied] = useState(false);
  const [boardCounts, setBoardCounts] = useState<BoardEventCounts | null>(() => {
    const cached = getCachedBoardCounts();
    return cached ? (cached[canonicalEvent.id] ?? null) : null;
  });
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchBoardCountsOnce().then((map) => {
      if (cancelled) return;
      const entry = map[canonicalEvent.id] ?? null;
      if (entry && (entry.tickets > 0 || entry.pairup > 0)) {
        setBoardCounts(entry);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [canonicalEvent.id]);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const handleShare = async () => {
    const outcome = await shareEvent(canonicalEvent);
    if (outcome === 'share' || outcome === 'clipboard') {
      trackUmamiEvent('Event teilen', {
        bereich: 'Liste',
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
    <article
      id={domId ?? `event-${canonicalEvent.id}`}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') onHoverEvent?.(canonicalEvent.id);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') onHoverEvent?.(null);
      }}
      class={`rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border p-3.5 sm:p-4 space-y-2 shadow-sm transition-all ${
        isHighlighted
          ? 'border-wcsPink-500 ring-2 ring-wcsPink-500/30'
          : 'border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsNavy-300 dark:hover:border-slate-600'
      } ${
        isOverlayWsdc
          ? 'border-l-4 border-l-violet-600 dark:border-l-violet-500'
          : isOverlayProWorkshop
            ? ACTIVE_BRAND.id === 'sugarpush'
              ? 'border-l-4 border-l-amber-600 dark:border-l-amber-500'
              : 'border-l-4 border-l-teal-600 dark:border-l-teal-500'
            : ''
      }`}
    >
      {/* Kompakte Kopfzeile: Badge + Datum/Uhrzeit links, Region/km rechts */}
      <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <span
            class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-white shrink-0 whitespace-nowrap"
            style={{ backgroundColor: badgeColor }}
          >
            {badgeLabel}
          </span>
          {hasOccurrenceBadge && (
            <span
              data-course-occurrence={`${occurrenceIndex}/${occurrenceTotal}`}
              title={`${pickPublic(
                {
                  de: `Termin ${occurrenceIndex} von ${occurrenceTotal}`,
                  en: `Session ${occurrenceIndex} of ${occurrenceTotal}`,
                  fr: `Séance ${occurrenceIndex} sur ${occurrenceTotal}`,
                  pl: `Spotkanie ${occurrenceIndex} z ${occurrenceTotal}`,
                },
                getCurrentPublicLocale(),
              )}${recurrenceDisplay ? ` (${recurrenceDisplay})` : ''}`}
              class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300 border-sky-500/30"
            >
              {pickPublic(
                {
                  de: `Termin ${occurrenceIndex} von ${occurrenceTotal}`,
                  en: `Session ${occurrenceIndex} of ${occurrenceTotal}`,
                  fr: `Séance ${occurrenceIndex} sur ${occurrenceTotal}`,
                  pl: `Spotkanie ${occurrenceIndex} z ${occurrenceTotal}`,
                },
                getCurrentPublicLocale(),
              )}
            </span>
          )}
          {courseSessionCount !== null && (
            <span
              data-course-sessions={String(courseSessionCount)}
              title={`${pickPublic(
                {
                  de: `${courseSessionCount} Kurstermine`,
                  en: `${courseSessionCount} class sessions`,
                  fr: `${courseSessionCount} séances de cours`,
                  pl: `${courseSessionCount} zajęć w kursie`,
                },
                getCurrentPublicLocale(),
              )}${recurrenceDisplay ? ` (${recurrenceDisplay})` : ''}`}
              class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300 border-sky-500/30"
            >
              {t('card.sessionsCount', locale, { count: courseSessionCount })}
            </span>
          )}
          {inklPartyLabel && (
            <span
              data-inkl-party={event.inklParty}
              title={getInklPartyTooltip(event.inklParty, pubLocale)}
              class={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border ${
                event.inklParty === 'offen'
                  ? 'bg-wcsPink-500/15 text-wcsPink-700 dark:bg-wcsPink-500/20 dark:text-wcsPink-300 border-wcsPink-500/30'
                  : 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300 border-indigo-500/25'
              }`}
            >
              {inklPartyLabel}
            </span>
          )}
          {(() => {
            const ticketBadge = classifyTicketStatus(event.ticketStatus, undefined, locale);
            if (!ticketBadge) return null;
            const toneClass =
              ticketBadge.tone === 'positive'
                ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/30'
                : ticketBadge.tone === 'warning'
                  ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border-amber-500/35'
                  : ticketBadge.tone === 'danger'
                    ? 'bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300 border-red-500/30'
                    : 'bg-wcsNavy-100 text-wcsNavy-700 dark:bg-wcsNavy-900 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700';
            const earlyBirdHref =
              isEarlyBirdStatus(event.ticketStatus) && links.anmeldung ? links.anmeldung : null;
            if (earlyBirdHref) {
              return (
                <a
                  href={earlyBirdHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-event-ticket-status="true"
                  title={ticketBadge.fullLabel}
                  onClick={(e) => {
                    e.stopPropagation();
                    trackUmamiEvent('Event-Link', {
                      typ: 'anmeldung',
                      bereich: 'Liste-Early-Bird',
                      wsdc: wsdcFlag,
                      pro: proFlag,
                    });
                  }}
                  class={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border hover:opacity-85 transition-opacity ${toneClass}`}
                >
                  <span>{ticketBadge.label} ↗</span>
                </a>
              );
            }
            return (
              <span
                data-event-ticket-status="true"
                class={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border ${toneClass}`}
              >
                {ticketBadge.label}
              </span>
            );
          })()}
          {boardCounts && (boardCounts.tickets > 0 || boardCounts.pairup > 0) && (() => {
            const isHannover = ACTIVE_BRAND.id !== 'sugarpush';
            const chipText = formatBoardCountChipText(boardCounts, locale);
            if (!chipText) return null;
            const href = isHannover
              ? `https://sugarpush.dance${detailPath ? `/de${detailPath}` : '/'}#board`
              : `${detailPath || '/'}#board`;
            return (
              <a
                href={href}
                target={isHannover ? '_blank' : undefined}
                rel={isHannover ? 'noopener noreferrer' : undefined}
                data-event-board-chip="true"
                onClick={(e) => e.stopPropagation()}
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border bg-teal-500/12 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300 border-teal-500/35 hover:opacity-85 transition-opacity"
              >
                <svg
                  class="w-3 h-3 text-wcsPink-600 dark:text-wcsPink-400 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path fill="currentColor" transform="rotate(35 12 12)" d={PIN_ICON_PATH} />
                </svg>
                <span>{chipText}{isHannover ? ' ↗' : ' →'}</span>
              </a>
            );
          })()}
          <span class="text-xs sm:text-[13px] font-semibold text-wcsPink-600 dark:text-wcsPink-400">
            {formatEventDateDisplay(event, getCurrentPublicLocale())}
            {event.uhrzeit ? ` · ${event.uhrzeit}` : ''}
          </span>
        </div>

        {(() => {
          const cityLabel = cleanRegionLabel(event.regionLabel);
          const hasDistance =
            showDistance && typeof event.distanceKm === 'number' && Number.isFinite(event.distanceKm);
          const cc = String(event.countryCode || '').trim().toUpperCase();
          const showBadge = shouldShowCountryBadge({
            countryCode: cc,
            locale: getCurrentPublicLocale(),
            isSugarPush: ACTIVE_BRAND.id === 'sugarpush',
          });
          if (!cityLabel && !hasDistance && !showBadge) return null;
          return (
            <span class="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-wcsNavy-500 dark:text-slate-400 shrink-0">
              <span>
                {cityLabel}
                {hasDistance
                  ? `${cityLabel ? ' · ' : ''}${event.distanceKm === 0 ? '0 km' : `~${formatRadiusKm(event.distanceKm!)}`}`
                  : ''}
              </span>
              {showBadge && (
                <span class="inline-flex items-center px-1 py-px rounded bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200/80 dark:border-slate-700 font-mono text-[10px] font-bold text-wcsNavy-600 dark:text-slate-300">
                  {cc}
                </span>
              )}
            </span>
          );
        })()}
      </div>

      {/* Titel (bei allen aktiven Events direkt mit statischer Detailseite verlinkt) */}
      <h3 class="text-base sm:text-[17px] font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
        {detailPath ? (
          <a
            href={detailPath}
            onClick={() =>
              trackUmamiEvent('Event-Detailseite', {
                bereich: 'Liste',
                wsdc: wsdcFlag,
                pro: proFlag,
              })
            }
            class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
          >
            {event.titel}
          </a>
        ) : (
          event.titel
        )}
      </h3>

      {/* Details: Ort + Inline-Geo, redundanzfreier Veranstalter/Preis, Beschreibung */}
      <div class="space-y-1 text-xs sm:text-[13px] text-wcsNavy-700 dark:text-slate-300">
        {event.ort && (
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span class="inline-flex items-start gap-1.5 min-w-0">
              <svg
                class="w-3.5 h-3.5 shrink-0 mt-[0.15em] text-wcsPink-600 dark:text-wcsPink-400"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_INNER_PATH} />
                <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_OUTER_PATH} />
              </svg>
              <span class="break-words">{event.ort}</span>
            </span>
            <InlineGeoActions
              event={event}
              wsdcFlag={wsdcFlag}
              proFlag={proFlag}
              mapsPlaceUrl={mapsPlaceUrl}
              mapsDirUrl={mapsDirUrl}
              onFocusOnMap={onFocusOnMap}
            />
          </div>
        )}

        {(showOrganizerSeparately || event.preis) && (
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-wcsNavy-500 dark:text-slate-400">
            {showOrganizerSeparately && (
              <span class="inline-flex items-start gap-1.5 min-w-0 font-semibold text-wcsNavy-700 dark:text-slate-300">
                <svg
                  class="w-3.5 h-3.5 shrink-0 mt-[0.15em] text-wcsPink-600 dark:text-wcsPink-400"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d={USERS_ICON_PATH} />
                </svg>
                <span class="break-words">{event.veranstalter}</span>
              </span>
            )}
            {event.preis && (
              <span class="inline-flex items-start gap-1.5 min-w-0">
                <svg
                  class="w-3.5 h-3.5 shrink-0 mt-[0.15em] text-wcsPink-600 dark:text-wcsPink-400"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d={BANKNOTE_ICON_PATH} />
                </svg>
                <span class="break-words">{formatInlinePrice(event.preis)}</span>
              </span>
            )}
          </div>
        )}

        {(() => {
          const trainerGroups = parseProGroups(event.trainer);
          if (trainerGroups.length === 0) return null;
          const isCourse = String(event.kategorie || '').trim().toLowerCase() === 'kurs';
          const pubLocale = getCurrentPublicLocale();
          return (
            <div
              class="flex flex-wrap items-center gap-1 pt-0.5 text-[11px] sm:text-xs"
              data-event-trainers="true"
            >
              <span class="font-bold text-wcsNavy-900 dark:text-white mr-0.5">
                {wsdcFlag === 'ja' || proFlag === 'ja'
                  ? t('card.pros', locale)
                  : t('card.trainers', locale)}
              </span>
              {trainerGroups.map((group) => {
                const groupKey = group.members.map((m) => m.slug).join('&');
                return (
                  <span
                    key={groupKey}
                    data-trainer-group={group.members.length > 1 ? 'pair' : 'solo'}
                    class="inline-flex flex-wrap items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 font-semibold text-wcsNavy-800 dark:text-slate-200"
                  >
                    {group.members.map((member, idx) => {
                      const proUrl = isCourse ? '' : getProRadarUrl(member.slug, pubLocale);
                      const isExternal = proUrl.startsWith('http');
                      return (
                        <span key={member.slug} class="inline-flex items-center gap-0.5">
                          {idx > 0 && (
                            <span
                              aria-hidden="true"
                              class="px-0.5 font-normal text-wcsNavy-500 dark:text-slate-400"
                            >
                              &amp;
                            </span>
                          )}
                          {isCourse ? (
                            <span>{member.name}</span>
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
                                trackUmamiEvent('Pro-Radar (EventCard)', { trainer: member.name })
                              }
                              class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 hover:underline transition-colors"
                            >
                              {member.name} <span aria-hidden="true">{isExternal ? '↗' : '→'}</span>
                            </a>
                          )}
                        </span>
                      );
                    })}
                  </span>
                );
              })}
            </div>
          );
        })()}

        {(event.beschreibung ||
          parentEvent ||
          childEvents.length > 0 ||
          event.mitgliedschaft ||
          event.mitgliedschaftQuelle ||
          event.anmeldungModus ||
          event.locationDetails ||
          event.videoUrl ||
          event.hotelUrl ||
          event.highlight ||
          detailPath) && (
          <CompactDescription
            text={event.beschreibung}
            wsdcFlag={wsdcFlag}
            proFlag={proFlag}
            parentEvent={parentEvent}
            childEvents={childEvents}
            mitgliedschaft={event.mitgliedschaft}
            mitgliedschaftQuelle={event.mitgliedschaftQuelle}
            veranstalter={event.veranstalter}
            trainer={event.trainer}
            anmeldungModus={event.anmeldungModus}
            locationDetails={event.locationDetails}
            videoUrl={event.videoUrl}
            hotelUrl={event.hotelUrl}
            highlight={event.highlight}
            hero={event.hero}
            detailPath={detailPath}
            descriptionIsTranslated={
              event.beschreibungTranslated ||
              String(event.sourceLang || '').trim().toLowerCase() === 'en'
            }
          />
        )}
      </div>

      {/* Schlanker Footer: Zum Kalender + Teilen + Feste Link-Hierarchie */}
      <div class="pt-2 border-t border-wcsNavy-200/75 dark:border-slate-700/75 flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          {!event.ort && (
            <InlineGeoActions
              event={event}
              wsdcFlag={wsdcFlag}
              proFlag={proFlag}
              mapsPlaceUrl={mapsPlaceUrl}
              mapsDirUrl={mapsDirUrl}
              onFocusOnMap={onFocusOnMap}
            />
          )}
          <button
            type="button"
            onClick={(e) => onOpenCalendarMenu(event, 'Liste', e.currentTarget)}
            class="calendar-menu-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-xs font-semibold text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors cursor-pointer"
          >
            <span>{t('common.addToCalendar', locale)}</span>
            <span class="wcs-cal-chevron text-[10px]">▾</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            data-share-url={permalink}
            aria-label={pickPublic(
              {
                de: `Link zu „${event.titel}“ teilen oder kopieren`,
                en: `Share or copy link to "${event.titel}"`,
                fr: `Partager ou copier le lien vers « ${event.titel} »`,
                pl: `Udostępnij lub skopiuj link do „${event.titel}”`,
              },
              getCurrentPublicLocale(),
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
                    getCurrentPublicLocale(),
                  )
            }
            class={`event-share-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              shareCopied
                ? 'bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600'
            }`}
          >
            {shareCopied ? (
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
            <span>
              {shareCopied
                ? pickPublic(
                    { de: 'Kopiert', en: 'Copied', fr: 'Copié', pl: 'Skopiowano' },
                    getCurrentPublicLocale(),
                  )
                : t('common.share', locale)}
            </span>
          </button>
          {onToggleSaved && (
            <button
              type="button"
              onClick={() => onToggleSaved(canonicalEvent)}
              data-watchlist-toggle={canonicalEvent.id}
              aria-pressed={isSaved}
              aria-label={
                isSaved
                  ? pickPublic(
                      {
                        de: `„${canonicalEvent.titel}“ von der Merkliste entfernen`,
                        en: `Remove “${canonicalEvent.titel}” from watchlist`,
                        fr: `Retirer « ${canonicalEvent.titel} » des favoris`,
                        pl: `Usuń „${canonicalEvent.titel}” z zapisanych`,
                      },
                      getCurrentPublicLocale(),
                    )
                  : pickPublic(
                      {
                        de: `„${canonicalEvent.titel}“ zur Merkliste hinzufügen`,
                        en: `Save “${canonicalEvent.titel}” to watchlist`,
                        fr: `Ajouter « ${canonicalEvent.titel} » aux favoris`,
                        pl: `Zapisz „${canonicalEvent.titel}” na liście`,
                      },
                      getCurrentPublicLocale(),
                    )
              }
              title={
                isSaved
                  ? pickPublic(
                      {
                        de: 'Von Merkliste entfernen',
                        en: 'Remove from watchlist',
                        fr: 'Retirer des favoris',
                        pl: 'Usuń z zapisanych',
                      },
                      getCurrentPublicLocale(),
                    )
                  : pickPublic(
                      {
                        de: 'Zur Merkliste hinzufügen',
                        en: 'Add to watchlist',
                        fr: 'Ajouter aux favoris',
                        pl: 'Dodaj do zapisanych',
                      },
                      getCurrentPublicLocale(),
                    )
              }
              class={`event-watchlist-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-amber-500/15 dark:bg-amber-400/20 border-amber-500/50 text-amber-800 dark:text-amber-200'
                  : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300'
              }`}
            >
              <span aria-hidden="true" class="leading-none">
                {isSaved ? '★' : '☆'}
              </span>
              <span>
                {isSaved
                  ? pickPublic(
                      { de: 'Gemerkt', en: 'Saved', fr: 'Enregistré', pl: 'Zapisano' },
                      locale,
                    )
                  : pickPublic(
                      { de: 'Merken', en: 'Save', fr: 'Enregistrer', pl: 'Zapisz' },
                      locale,
                    )}
              </span>
            </button>
          )}
        </div>

        {(() => {
          const scoringLink = getEventScoringLink(canonicalEvent.id);
          const eventIsPast = isEventPast(event);
          const showResultsAsPrimary = Boolean(scoringLink && eventIsPast);
          if (!links.website && !links.anmeldung && !showResultsAsPrimary) return null;
          return (
            <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {links.website && (
                <a
                  href={links.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackUmamiEvent('Event-Link', {
                      typ: 'website',
                      bereich: 'Liste',
                      wsdc: wsdcFlag,
                      pro: proFlag,
                    })
                  }
                  class="px-2.5 py-1 rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-wcsNavy-100/80 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors"
                >
                  {t('common.website', locale)} ↗
                </a>
              )}
              {showResultsAsPrimary && scoringLink ? (
                <a
                  href={resolveScoringUrl(scoringLink, eventIsPast)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-event-scoring-link="true"
                  onClick={() =>
                    trackUmamiEvent('Event-Link', {
                      typ: 'ergebnisse',
                      bereich: 'Liste',
                      wsdc: wsdcFlag,
                      pro: proFlag,
                    })
                  }
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-colors"
                >
                  <svg
                    class="w-3.5 h-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d={TROPHY_ICON_PATH} />
                  </svg>
                  <span>{getResultsLinkLabel(getCurrentPublicLocale())}</span> ↗
                </a>
              ) : (
                links.anmeldung && (
                  <a
                    href={links.anmeldung}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackUmamiEvent('Event-Link', {
                        typ: 'anmeldung',
                        bereich: 'Liste',
                        wsdc: wsdcFlag,
                        pro: proFlag,
                      })
                    }
                    class="px-2.5 py-1 rounded-lg bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-colors"
                  >
                    {getRegistrationLinkLabel(links.anmeldung, getCurrentPublicLocale())} ↗
                  </a>
                )
              )}
            </div>
          );
        })()}
      </div>
    </article>
  );
}
