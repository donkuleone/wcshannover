import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  BANKNOTE_ICON_PATH,
  LOCATION_PIN_INNER_PATH,
  LOCATION_PIN_OUTER_PATH,
  PARTY_ICON_PATH,
  USERS_ICON_PATH,
} from '../lib/brandIcons.ts';
import { formatCityDisplayName } from '../lib/geo.ts';
import { buildGoogleMapsDirectionsUrl, buildGoogleMapsPlaceUrl } from '../lib/calendar.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import { formatEventDateDisplay, getEventLinks, getRegistrationLinkLabel } from '../lib/events.ts';
import {
  getBoundedCourseSessionCount,
  getCategoryLabel,
  getInklPartyLabel,
  getInklPartyTooltip,
  isProEvent,
} from '../lib/filter.ts';
import {
  formatHighlightCounter,
  getHighlightPageCount,
  getVisibleHighlightEvents,
  type HighlightItemsPerPage,
  normalizeHighlightStartIndex,
  stepHighlightIndex,
} from '../lib/heroHighlights.ts';
import { getCurrentLocale, getCurrentPublicLocale, pickPublic, t } from '../lib/i18n.ts';
import { getProRadarUrl, parseProGroups } from '../lib/pros.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import {
  classifyTicketStatus,
  isEarlyBirdStatus,
} from '../lib/travel.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

interface Props {
  events: readonly WcsEvent[];
  index: number;
  itemsPerPage?: HighlightItemsPerPage;
  onIndexChange: (i: number) => void;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  expandedDescIds?: readonly string[];
  onToggleDescExpanded?: (eventId: string, expanded: boolean) => void;
  lockClamp?: boolean;
  pinnedPartyEvent?: WcsEvent | null;
  onSelectPinnedPartyCity?: (cityKey: string) => void;
}

function CategoryBadge({
  ev,
  regionalPartyLabel,
}: {
  ev: WcsEvent;
  regionalPartyLabel?: string;
}) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const pro = isProEvent(ev);
  const inklPartyLabel = getInklPartyLabel(ev.inklParty, pubLocale);
  const courseSessionCount = getBoundedCourseSessionCount(ev);
  const ticketBadge = classifyTicketStatus(ev.ticketStatus, undefined, locale);
  const badgeColor = ev.wsdc
    ? CATEGORY_COLORS.wsdc
    : pro
      ? CATEGORY_COLORS.proWorkshop
      : CATEGORY_COLORS[ev.kategorie];
  const badgeLabel = ev.wsdc
    ? t('card.badge.wsdc', locale)
    : pro
      ? t('card.badge.pro', locale)
      : getCategoryLabel(ev.kategorie, pubLocale);
  const ticketToneClass = ticketBadge
    ? ticketBadge.tone === 'positive'
      ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/30'
      : ticketBadge.tone === 'warning'
        ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border-amber-500/35'
        : ticketBadge.tone === 'danger'
          ? 'bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300 border-red-500/30'
          : 'bg-wcsNavy-100 text-wcsNavy-700 dark:bg-wcsNavy-900 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700'
    : '';
  return (
    <span class="inline-flex flex-wrap items-center gap-1 shrink-0">
      <span
        data-hero-category-badge="true"
        class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0"
        style={{ backgroundColor: badgeColor }}
      >
        {badgeLabel}
      </span>
      {regionalPartyLabel && (
        <span
          data-hero-regional-party-badge="true"
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 border border-wcsPink-500/40 bg-wcsPink-500/12 text-wcsPink-700 dark:bg-wcsPink-500/20 dark:text-wcsPink-300"
        >
          <svg
            class="w-3 h-3 shrink-0 text-wcsPink-500"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d={PARTY_ICON_PATH} />
          </svg>
          <span>{regionalPartyLabel}</span>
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
          )} (${ev.wiederholung})`}
          class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 border bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300 border-sky-500/30"
        >
          {t('card.sessionsCount', locale, { count: courseSessionCount })}
        </span>
      )}
      {inklPartyLabel && (
        <span
          title={getInklPartyTooltip(ev.inklParty, pubLocale)}
          class={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 border ${
            ev.inklParty === 'offen'
              ? 'bg-wcsPink-500/15 text-wcsPink-700 dark:bg-wcsPink-500/20 dark:text-wcsPink-300 border-wcsPink-500/30'
              : 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300 border-indigo-500/25'
          }`}
        >
          {inklPartyLabel}
        </span>
      )}
      {ticketBadge && (() => {
        const earlyBirdHref = isEarlyBirdStatus(ev.ticketStatus)
          ? getEventLinks(ev).anmeldung
          : null;
        if (earlyBirdHref) {
          return (
            <a
              href={earlyBirdHref}
              target="_blank"
              rel="noopener noreferrer"
              data-hero-ticket-status="true"
              title={ticketBadge.fullLabel}
              onClick={(e) => {
                e.stopPropagation();
                trackUmamiEvent('Event-Link', {
                  typ: 'anmeldung',
                  bereich: 'Highlights-Early-Bird',
                  wsdc: ev.wsdc ? 'ja' : 'nein',
                  pro: pro ? 'ja' : 'nein',
                });
              }}
              class={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border hover:opacity-85 transition-opacity ${ticketToneClass}`}
            >
              <span>{ticketBadge.label} ↗</span>
            </a>
          );
        }
        return (
          <span
            data-hero-ticket-status="true"
            class={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border ${ticketToneClass}`}
          >
            {ticketBadge.label}
          </span>
        );
      })()}
    </span>
  );
}

function HighlightGeoActions({ ev }: { ev: WcsEvent }) {
  const locale = getCurrentLocale();
  const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
  const proFlag = isProEvent(ev) ? 'ja' : 'nein';
  const mapsPlaceUrl = buildGoogleMapsPlaceUrl(ev);
  const mapsDirUrl = buildGoogleMapsDirectionsUrl(ev);
  const pillClass =
    'inline-flex items-center px-1.5 py-0.5 rounded-md bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-[11px] sm:text-xs font-semibold text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors';

  return (
    <span class="inline-flex flex-wrap items-center gap-1 align-middle">
      <a
        href={mapsPlaceUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-hero-geo="maps"
        onClick={() => trackUmamiEvent('Google Maps (Highlight)', { wsdc: wsdcFlag, pro: proFlag })}
        class={pillClass}
      >
        Google Maps ↗
      </a>
      <a
        href={mapsDirUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-hero-geo="route"
        onClick={() =>
          trackUmamiEvent('Google Maps (Route)', {
            bereich: 'Highlight',
            wsdc: wsdcFlag,
            pro: proFlag,
          })
        }
        class={pillClass}
      >
        {t('common.route', locale)} ↗
      </a>
    </span>
  );
}

function LocationPinIcon() {
  return (
    <svg
      class="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 mt-[0.12em] text-wcsPink-600 dark:text-wcsPink-400"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_INNER_PATH} />
      <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_OUTER_PATH} />
    </svg>
  );
}

function OrganizerIcon() {
  return (
    <svg
      class="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 mt-[0.12em] text-wcsPink-600 dark:text-wcsPink-400"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d={USERS_ICON_PATH} />
    </svg>
  );
}

function BanknoteIcon() {
  return (
    <svg
      class="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 mt-[0.12em] text-wcsPink-600 dark:text-wcsPink-400"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d={BANKNOTE_ICON_PATH} />
    </svg>
  );
}

function WhereWho({ ev, stacked = false }: { ev: WcsEvent; stacked?: boolean }) {
  const parts = [ev.ort, ev.veranstalter].filter(Boolean);
  if (stacked) {
    return (
      <div class="text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 space-y-1">
        {ev.ort ? (
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span class="inline-flex items-start gap-1 min-w-0">
              <LocationPinIcon />
              <span class="break-words">{ev.ort}</span>
            </span>
            <HighlightGeoActions ev={ev} />
          </div>
        ) : (
          <HighlightGeoActions ev={ev} />
        )}
        {ev.veranstalter && (
          <p class="inline-flex items-start gap-1 min-w-0">
            <OrganizerIcon />
            <span class="break-words">{ev.veranstalter}</span>
          </p>
        )}
      </div>
    );
  }
  if (parts.length === 0) return <HighlightGeoActions ev={ev} />;
  return (
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-snug">
      <span class="inline-flex items-start gap-1 min-w-0">
        <LocationPinIcon />
        <span class="break-words">{parts.join(' · ')}</span>
      </span>
      <HighlightGeoActions ev={ev} />
    </div>
  );
}

function ActionRow({
  ev,
  onOpenCalendarMenu,
}: {
  ev: WcsEvent;
  onOpenCalendarMenu: Props['onOpenCalendarMenu'];
}) {
  const locale = getCurrentLocale();
  const links = getEventLinks(ev);
  const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
  const proFlag = isProEvent(ev) ? 'ja' : 'nein';
  const track = (typ: 'quelle' | 'website' | 'anmeldung') =>
    trackUmamiEvent('Event-Link', { typ, bereich: 'Highlight', wsdc: wsdcFlag, pro: proFlag });
  return (
    <div
      data-hero-action-row="true"
      class="flex flex-wrap items-center justify-end gap-1.5 pt-1 text-[11px] sm:text-xs font-semibold"
    >
      <button
        type="button"
        data-hero-calendar-btn="true"
        onClick={(e) => onOpenCalendarMenu(ev, 'Highlight', e.currentTarget)}
        class="calendar-menu-btn inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors cursor-pointer"
      >
        <span>{t('common.addToCalendar', locale)}</span>
        <span class="wcs-cal-chevron text-[10px]">▾</span>
      </button>
      {links.quelle && (
        <a
          href={links.quelle}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track('quelle')}
          class="inline-flex items-center px-1 py-1 text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
        >
          {t('common.source', locale)} ↗
        </a>
      )}
      {links.website && (
        <a
          href={links.website}
          target="_blank"
          rel="noopener noreferrer"
          data-hero-website-link="true"
          onClick={() => track('website')}
          class="inline-flex items-center px-2.5 py-1 rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors"
        >
          {t('common.website', locale)} ↗
        </a>
      )}
      {links.anmeldung && (
        <a
          href={links.anmeldung}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track('anmeldung')}
          class="inline-flex items-center px-2.5 py-1 rounded-lg border border-transparent bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
        >
          {getRegistrationLinkLabel(links.anmeldung, locale)} ↗
        </a>
      )}
    </div>
  );
}

/** Karte mit allen Details (einzeln oder kompakt im 2er-Stapel). */
function DetailCard({
  ev,
  onOpenCalendarMenu,
  big = false,
  compact = false,
  descExpanded: controlledExpanded,
  onDescExpandedChange,
  lockClamp = false,
  isPinnedParty = false,
}: {
  ev: WcsEvent;
  onOpenCalendarMenu: Props['onOpenCalendarMenu'];
  big?: boolean;
  compact?: boolean;
  descExpanded?: boolean;
  onDescExpandedChange?: (expanded: boolean) => void;
  lockClamp?: boolean;
  isPinnedParty?: boolean;
}) {
  const locale = getCurrentLocale();
  const detailPath = getEventDetailPath(ev, getCurrentPublicLocale());
  const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
  const proFlag = isProEvent(ev) ? 'ja' : 'nein';
  const highlightText = String(ev.highlight || '').trim();
  const hasEnrichmentInfo = Boolean(highlightText);
  const minLines = 3;
  const [localDescExpanded, setLocalDescExpanded] = useState(false);
  const descExpanded = controlledExpanded ?? localDescExpanded;
  const setDescExpanded = (next: boolean) => {
    setLocalDescExpanded(next);
    onDescExpandedChange?.(next);
  };
  const [maxLines, setMaxLines] = useState<number | null>(null);
  const [isDescTruncated, setIsDescTruncated] = useState(false);
  const descContainerRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const effectiveMaxLines = maxLines ?? minLines;

  useLayoutEffect(() => {
    const container = descContainerRef.current;
    const el = descRef.current;
    if (!container || !el || descExpanded || lockClamp || typeof window === 'undefined') return;

    let cancelled = false;
    const computeMaxLines = () => {
      if (cancelled) return;
      const containerHeight = container.clientHeight;
      if (containerHeight <= 0) return;
      const computed = window.getComputedStyle(el);
      const parsedLh = Number.parseFloat(computed.lineHeight);
      const lineHeight = Number.isFinite(parsedLh) && parsedLh > 0 ? parsedLh : 20;
      const availableForDesc = containerHeight - 4;
      const nextLines = Math.max(minLines, Math.floor(availableForDesc / lineHeight));
      setMaxLines((prev) => (prev === nextLines ? prev : nextLines));
    };

    computeMaxLines();

    let rafId: number | null = null;
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (rafId !== null) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          computeMaxLines();
        });
      });
      observer.observe(container);
    }

    window.addEventListener('resize', computeMaxLines);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(computeMaxLines).catch(() => {});
    }

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', computeMaxLines);
    };
  }, [ev.id, ev.beschreibung, descExpanded, lockClamp, minLines]);

  useEffect(() => {
    const el = descRef.current;
    const container = descContainerRef.current;
    if (!el || descExpanded) return;

    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const clampedHeight = el.clientHeight;
      if (clampedHeight <= 0) {
        setIsDescTruncated(false);
        return;
      }
      // +1 px Toleranz verhindert Fehlalarme durch Subpixel-Rundung bei Browser-Zoom / High-DPI
      if (
        el.scrollHeight > clampedHeight + 1 ||
        (container && container.clientHeight > 0 && container.scrollHeight > container.clientHeight + 1)
      ) {
        setIsDescTruncated(true);
        return;
      }
      // WebKit/iPadOS-Safari liefert unter `-webkit-line-clamp` teils `scrollHeight === clientHeight`.
      // Daher synchron ohne Clamp gegenmessen (vor dem nächsten Paint wiederhergestellt).
      const prevDisplay = el.style.display;
      const prevOrient = el.style.webkitBoxOrient;
      const prevClamp = el.style.webkitLineClamp;
      try {
        el.style.display = 'block';
        el.style.webkitBoxOrient = 'initial';
        el.style.webkitLineClamp = 'unset';
        const unclampedHeight = el.scrollHeight;
        const containerLimit = container && container.clientHeight > 0 ? container.clientHeight : clampedHeight;
        setIsDescTruncated(unclampedHeight > clampedHeight + 1 || unclampedHeight > containerLimit + 1);
      } finally {
        el.style.display = prevDisplay;
        el.style.webkitBoxOrient = prevOrient;
        el.style.webkitLineClamp = prevClamp;
      }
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
  }, [ev.beschreibung, descExpanded, effectiveMaxLines]);

  const handleToggleDesc = () => {
    const next = !descExpanded;
    setDescExpanded(next);
    if (next) {
      trackUmamiEvent('Event-Beschreibung', { aktion: 'aufklappen', wsdc: wsdcFlag, pro: proFlag });
    }
  };

  const regionalPartyBadgeLabel = isPinnedParty
    ? pickPublic(
        {
          de: 'Nächste Party im Umkreis',
          en: 'Next nearby party',
          fr: 'Prochaine soirée à proximité',
          pl: 'Najbliższa impreza w okolicy',
        },
        getCurrentPublicLocale(),
      )
    : undefined;

  return (
    <div
      data-hero-card="true"
      data-hero-regional-party-card={isPinnedParty ? 'true' : undefined}
      class={`${
        descExpanded ? 'shrink-0' : 'flex-1 min-h-0'
      } flex flex-col ${
        compact ? 'gap-1.5 sm:gap-2 p-3 sm:p-3.5' : 'gap-1.5 sm:gap-2 p-3 sm:p-3.5 xl:gap-2.5 xl:p-4'
      } rounded-2xl ${
        isPinnedParty
          ? 'bg-wcsPink-500/[0.06] dark:bg-wcsPink-500/[0.09] border border-dashed border-wcsPink-500/55 dark:border-wcsPink-400/50'
          : 'bg-wcsNavy-100/75 dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70'
      } overflow-hidden`}
    >
      <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 shrink-0">
        <CategoryBadge ev={ev} regionalPartyLabel={regionalPartyBadgeLabel} />
        <span class="text-[11px] sm:text-xs xl:text-[13px] font-semibold text-wcsNavy-500 dark:text-slate-400">
          {formatEventDateDisplay(ev, locale)}
          {ev.uhrzeit ? ` · ${ev.uhrzeit}` : ''}
        </span>
      </div>
      <h3
        class={`${
          compact
            ? 'text-sm sm:text-base xl:text-[17px]'
            : big
              ? 'text-sm sm:text-[17px]'
              : 'text-xs sm:text-sm'
        } font-bold text-wcsNavy-900 dark:text-white leading-snug shrink-0`}
      >
        {detailPath ? (
          <a
            href={detailPath}
            data-hero-detail-link="true"
            onClick={() =>
              trackUmamiEvent('Event-Detailseite', {
                bereich: 'Highlight',
                wsdc: wsdcFlag,
                pro: proFlag,
              })
            }
            class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
          >
            {ev.titel}
          </a>
        ) : (
          ev.titel
        )}
      </h3>
      <div class="shrink-0">
        <WhereWho ev={ev} stacked={big && !compact} />
      </div>
      {big && (() => {
        const trainerGroups = parseProGroups(ev.trainer);
        if (trainerGroups.length === 0) return null;
        const pubLocale = getCurrentPublicLocale();
        const plainSummary = trainerGroups
          .map((g) => g.members.map((m) => m.name).join(' & '))
          .join(', ');
        return (
          <p
            data-hero-trainers-preview="true"
            title={plainSummary}
            class="text-[11px] sm:text-xs text-wcsNavy-600 dark:text-slate-300 truncate shrink-0"
          >
            <span class="font-semibold text-wcsNavy-800 dark:text-slate-200">
              {ev.wsdc || isProEvent(ev) ? t('card.pros', locale) : t('card.trainers', locale)}
            </span>{' '}
            {trainerGroups.map((group, gi) => (
              <span key={group.members.map((m) => m.slug).join('&')}>
                {gi > 0 && ', '}
                {group.members.map((member, mi) => {
                  const proUrl = getProRadarUrl(member.slug, pubLocale);
                  const isExternal = proUrl.startsWith('http');
                  return (
                    <span key={member.slug}>
                      {mi > 0 && ' & '}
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
                          trackUmamiEvent('Pro-Radar (HeroHighlight)', { trainer: member.name })
                        }
                        class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 hover:underline transition-colors"
                      >
                        {member.name}
                      </a>
                    </span>
                  );
                })}
              </span>
            ))}
          </p>
        );
      })()}
      {big && ev.preis && (
        <p class="inline-flex items-start gap-1 min-w-0 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 shrink-0">
          <BanknoteIcon />
          <span class="break-words">{ev.preis}</span>
        </p>
      )}
      {big && (ev.beschreibung || hasEnrichmentInfo) && (
        <>
          <div
            ref={descContainerRef}
            class={
              descExpanded
                ? 'space-y-1.5 shrink-0'
                : 'flex-1 min-h-[2.75rem] lg:min-h-[3.5rem] flex flex-col gap-1'
            }
          >
            {ev.beschreibung && (
              <p
                ref={descRef}
                data-hero-desc="true"
                data-hero-max-lines={String(effectiveMaxLines)}
                class={`text-xs sm:text-sm leading-snug sm:leading-relaxed text-wcsNavy-600 dark:text-slate-300 ${
                  descExpanded ? 'whitespace-pre-line' : ''
                }`}
                style={
                  descExpanded
                    ? undefined
                    : {
                        display: '-webkit-box',
                        WebkitBoxOrient: 'vertical',
                        WebkitLineClamp: effectiveMaxLines,
                        overflow: 'hidden',
                      }
                }
              >
                {ev.beschreibung}
              </p>
            )}
            {descExpanded && hasEnrichmentInfo && (
              <div
                data-hero-enrichment="true"
                class="pt-1.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70 text-[11px] sm:text-xs text-wcsNavy-700 dark:text-slate-300 space-y-1.5"
              >
                {highlightText && (
                  <div data-hero-highlight="true">
                    <span class="font-bold text-wcsNavy-900 dark:text-white">
                      {t('card.highlight', locale)}{' '}
                    </span>
                    <span>{highlightText}</span>
                  </div>
                )}
              </div>
            )}
          </div>
          {(isDescTruncated || hasEnrichmentInfo || descExpanded) && (
            <div class="shrink-0 pt-0.5">
              <button
                type="button"
                data-hero-desc-toggle="true"
                onClick={handleToggleDesc}
                class="text-xs xl:text-[13px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
              >
                {descExpanded ? t('common.less', locale) : t('common.more', locale)}
              </button>
            </div>
          )}
        </>
      )}
      <div class="mt-auto shrink-0 relative z-10">
        <ActionRow ev={ev} onOpenCalendarMenu={onOpenCalendarMenu} />
      </div>
    </div>
  );
}

/** Blätter-Pfeile (v1-Stil) für die Kopfzeile der Regionalen Highlights. */
export function HeroArrows({
  index,
  count,
  itemsPerPage = 1,
  visibleCount,
  onChange,
}: {
  index: number;
  count: number;
  itemsPerPage?: HighlightItemsPerPage;
  visibleCount?: number;
  onChange: (i: number) => void;
}) {
  const pageCount = getHighlightPageCount(count, itemsPerPage);
  if (pageCount <= 1) return null;
  const startIndex = normalizeHighlightStartIndex(index, count, itemsPerPage);
  const shown = visibleCount ?? Math.min(itemsPerPage, Math.max(0, count - startIndex));
  const go = (dir: -1 | 1) => {
    onChange(stepHighlightIndex(startIndex, dir, count, itemsPerPage));
    trackUmamiEvent('Hero: Blättern', { richtung: dir === 1 ? 'weiter' : 'zurück' });
  };
  const btn =
    'p-2 rounded-xl bg-wcsNavy-100 hover:bg-wcsNavy-150 text-wcsNavy-800 border border-wcsNavy-200/70 dark:border-transparent dark:bg-white/10 dark:hover:bg-white/20 dark:text-white transition-colors cursor-pointer';
  return (
    <div class="flex items-center gap-1.5 shrink-0" id="hero-arrows">
      <button
        type="button"
        id="hero-prev-btn"
        aria-label={itemsPerPage > 1 ? 'Vorherige Highlights' : 'Vorheriges Highlight'}
        class={btn}
        onClick={() => go(-1)}
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
        </svg>
      </button>
      <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 tabular-nums min-w-[2rem] text-center whitespace-nowrap">
        {formatHighlightCounter(startIndex, shown, count)}
      </span>
      <button
        type="button"
        id="hero-next-btn"
        aria-label={itemsPerPage > 1 ? 'Nächste Highlights' : 'Nächstes Highlight'}
        class={btn}
        onClick={() => go(1)}
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
        </svg>
      </button>
    </div>
  );
}

export function HeroHighlights({
  events,
  index,
  itemsPerPage = 1,
  onIndexChange,
  onOpenCalendarMenu,
  expandedDescIds,
  onToggleDescExpanded,
  lockClamp = false,
  pinnedPartyEvent = null,
  onSelectPinnedPartyCity,
}: Props) {
  const locale = getCurrentLocale();
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const hasPinnedDual = Boolean(pinnedPartyEvent) && itemsPerPage === 2;
  const effectiveItemsPerPage: HighlightItemsPerPage = hasPinnedDual ? 1 : itemsPerPage;
  const { startIndex, items: baseItems } = getVisibleHighlightEvents(
    events,
    index,
    effectiveItemsPerPage,
  );
  if (baseItems.length === 0) return null;

  const items = hasPinnedDual && pinnedPartyEvent ? [baseItems[0], pinnedPartyEvent] : baseItems;
  const isDual = items.length > 1;
  const showMobilePartyTeaser = Boolean(pinnedPartyEvent) && !hasPinnedDual;
  const hasAnyExpanded = (expandedDescIds?.length ?? 0) > 0;
  const pageCount = getHighlightPageCount(events.length, effectiveItemsPerPage);

  const handleTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t || pageCount <= 1) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      const dir = dx < 0 ? 1 : -1;
      onIndexChange(stepHighlightIndex(startIndex, dir, events.length, effectiveItemsPerPage));
      trackUmamiEvent('Hero: Blättern', { richtung: dir === 1 ? 'weiter' : 'zurück' });
    }
  };

  return (
    <div
      data-hero-items-per-page={String(itemsPerPage)}
      class={`touch-pan-y flex-1 min-h-0 ${
        isDual
          ? 'grid grid-cols-1 xl:grid-cols-2 gap-3.5 xl:items-stretch'
          : 'flex flex-col gap-2'
      }`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {items.map((ev, i) => {
        const isEvExpanded = expandedDescIds ? expandedDescIds.includes(ev.id) : undefined;
        const siblingExpanded = hasAnyExpanded && !isEvExpanded;
        const isPinnedParty = hasPinnedDual && i === 1 && ev.id === pinnedPartyEvent?.id;
        return (
          <DetailCard
            key={isPinnedParty ? `pinned-${ev.id}` : ev.id}
            ev={ev}
            onOpenCalendarMenu={onOpenCalendarMenu}
            descExpanded={isEvExpanded}
            onDescExpandedChange={(next) => onToggleDescExpanded?.(ev.id, next)}
            lockClamp={lockClamp || siblingExpanded}
            compact={isDual}
            isPinnedParty={isPinnedParty}
            big
          />
        );
      })}
      {showMobilePartyTeaser && pinnedPartyEvent && (
        <button
          type="button"
          data-hero-regional-party-teaser="true"
          onClick={() => {
            onSelectPinnedPartyCity?.(pinnedPartyEvent.region);
            trackUmamiEvent('Hero-Filter: Party-Teaser', { stadt: pinnedPartyEvent.region });
          }}
          class="shrink-0 w-full text-left flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl border border-dashed border-wcsPink-500/55 dark:border-wcsPink-400/50 bg-wcsPink-500/[0.06] dark:bg-wcsPink-500/[0.09] hover:bg-wcsPink-500/[0.11] dark:hover:bg-wcsPink-500/[0.14] transition-colors cursor-pointer"
        >
          <span class="flex items-center gap-2.5 min-w-0">
            <span class="w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 bg-wcsPink-500/15 text-wcsPink-500 border border-wcsPink-500/35">
              <svg
                class="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.1"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d={PARTY_ICON_PATH} />
              </svg>
            </span>
            <span class="min-w-0 block">
              <span class="block text-[10px] font-bold uppercase tracking-wide text-wcsPink-600 dark:text-wcsPink-400 truncate">
                {pickPublic(
                  {
                    de: 'Nächste Party im Umkreis',
                    en: 'Next nearby party',
                    fr: 'Prochaine soirée à proximité',
                    pl: 'Najbliższa impreza w okolicy',
                  },
                  getCurrentPublicLocale(),
                )}
                {pinnedPartyEvent.distanceKm != null ? ` · ~${pinnedPartyEvent.distanceKm} km` : ''}
              </span>
              <span class="block text-[11px] font-semibold text-wcsNavy-900 dark:text-white truncate">
                {formatEventDateDisplay(pinnedPartyEvent, locale)} ·{' '}
                {formatCityDisplayName(pinnedPartyEvent.region, pinnedPartyEvent.regionLabel)}:{' '}
                {pinnedPartyEvent.titel}
              </span>
            </span>
          </span>
          <span class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 shrink-0" aria-hidden="true">
            →
          </span>
        </button>
      )}
    </div>
  );
}
