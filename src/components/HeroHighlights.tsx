import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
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
import { getEventDetailPath } from '../lib/seo.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

interface Props {
  events: readonly WcsEvent[];
  index: number;
  onIndexChange: (i: number) => void;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  descExpanded?: boolean;
  onDescExpandedChange?: (expanded: boolean) => void;
  lockClamp?: boolean;
}

function CategoryBadge({ ev }: { ev: WcsEvent }) {
  const pro = isProEvent(ev);
  const inklPartyLabel = getInklPartyLabel(ev.inklParty);
  const courseSessionCount = getBoundedCourseSessionCount(ev);
  return (
    <span class="inline-flex flex-wrap items-center gap-1 shrink-0">
      <span
        class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0"
        style={{
          backgroundColor: pro ? CATEGORY_COLORS.proWorkshop : CATEGORY_COLORS[ev.kategorie],
        }}
      >
        {pro ? '★ Pro-Event' : getCategoryLabel(ev.kategorie)}
      </span>
      {courseSessionCount !== null && (
        <span
          data-course-sessions={String(courseSessionCount)}
          title={`${courseSessionCount} Kurstermine (${ev.wiederholung})`}
          class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 border bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300 border-sky-500/30"
        >
          {courseSessionCount} Termine
        </span>
      )}
      {inklPartyLabel && (
        <span
          title={getInklPartyTooltip(ev.inklParty)}
          class={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 border ${
            ev.inklParty === 'offen'
              ? 'bg-wcsPink-500/15 text-wcsPink-700 dark:bg-wcsPink-500/20 dark:text-wcsPink-300 border-wcsPink-500/30'
              : 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300 border-indigo-500/25'
          }`}
        >
          {inklPartyLabel}
        </span>
      )}
    </span>
  );
}

function HighlightGeoActions({ ev }: { ev: WcsEvent }) {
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
        Route ↗
      </a>
    </span>
  );
}

function WhereWho({ ev, stacked = false }: { ev: WcsEvent; stacked?: boolean }) {
  const parts = [ev.ort, ev.veranstalter].filter(Boolean);
  if (stacked) {
    return (
      <div class="text-[11px] sm:text-[13px] text-wcsNavy-700 dark:text-slate-300 space-y-1">
        {ev.ort ? (
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span class="inline-flex items-start gap-1 min-w-0">
              <span aria-hidden="true" class="shrink-0">
                📍
              </span>
              <span class="break-words">{ev.ort}</span>
            </span>
            <HighlightGeoActions ev={ev} />
          </div>
        ) : (
          <HighlightGeoActions ev={ev} />
        )}
        {ev.veranstalter && <p>👥 {ev.veranstalter}</p>}
      </div>
    );
  }
  if (parts.length === 0) return <HighlightGeoActions ev={ev} />;
  return (
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-wcsNavy-700 dark:text-slate-300 leading-snug">
      <span class="break-words">📍 {parts.join(' · ')}</span>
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
        <span>Zum Kalender</span>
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
          Quelle ↗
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
          Website ↗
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
          {getRegistrationLinkLabel(links.anmeldung)} ↗
        </a>
      )}
    </div>
  );
}

/** Karte mit allen Details (Variante B/C/D). */
function DetailCard({
  ev,
  onOpenCalendarMenu,
  big = false,
  descExpanded: controlledExpanded,
  onDescExpandedChange,
  lockClamp = false,
}: {
  ev: WcsEvent;
  onOpenCalendarMenu: Props['onOpenCalendarMenu'];
  big?: boolean;
  descExpanded?: boolean;
  onDescExpandedChange?: (expanded: boolean) => void;
  lockClamp?: boolean;
}) {
  const detailPath = getEventDetailPath(ev);
  const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
  const proFlag = isProEvent(ev) ? 'ja' : 'nein';
  const [localDescExpanded, setLocalDescExpanded] = useState(false);
  const descExpanded = controlledExpanded ?? localDescExpanded;
  const setDescExpanded = (next: boolean) => {
    setLocalDescExpanded(next);
    onDescExpandedChange?.(next);
  };
  const [maxLines, setMaxLines] = useState(3);
  const [isDescTruncated, setIsDescTruncated] = useState(false);
  const descContainerRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);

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
      // 24 px Puffer für optionalen „Mehr anzeigen“-Button inkl. Abstand
      const availableForDesc = containerHeight - 24;
      const nextLines = Math.max(3, Math.floor(availableForDesc / lineHeight));
      setMaxLines((prev) => (prev === nextLines ? prev : nextLines));
    };

    computeMaxLines();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(computeMaxLines);
      observer.observe(container);
    }

    window.addEventListener('resize', computeMaxLines);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(computeMaxLines).catch(() => {});
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener('resize', computeMaxLines);
    };
  }, [ev.id, ev.beschreibung, descExpanded, lockClamp]);

  useEffect(() => {
    const el = descRef.current;
    if (!el || descExpanded) return;

    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      // +1 px Toleranz verhindert Fehlalarme durch Subpixel-Rundung bei Browser-Zoom / High-DPI
      setIsDescTruncated(el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 1);
    };

    measure();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(el);
    }

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(measure).catch(() => {});
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [ev.beschreibung, descExpanded, maxLines]);

  const handleToggleDesc = () => {
    const next = !descExpanded;
    setDescExpanded(next);
    if (next) {
      trackUmamiEvent('Event-Beschreibung', { aktion: 'aufklappen', wsdc: wsdcFlag, pro: proFlag });
    }
  };

  return (
    <div class="flex-1 min-h-0 flex flex-col gap-2 sm:gap-2.5 rounded-2xl bg-wcsNavy-100/75 dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3.5 sm:p-4">
      <div class="flex items-center justify-between gap-2 shrink-0">
        <CategoryBadge ev={ev} />
        <span class="text-[11px] sm:text-xs font-semibold text-wcsNavy-500 dark:text-slate-400 text-right">
          {formatEventDateDisplay(ev)}
          {ev.uhrzeit ? ` · ${ev.uhrzeit}` : ''}
        </span>
      </div>
      <h3
        class={`${big ? 'text-sm sm:text-[17px]' : 'text-xs sm:text-sm'} font-bold text-wcsNavy-900 dark:text-white leading-snug shrink-0`}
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
        <WhereWho ev={ev} stacked={big} />
      </div>
      {big && ev.preis && (
        <p class="text-[11px] sm:text-[13px] text-wcsNavy-700 dark:text-slate-300 shrink-0">
          💶 {ev.preis}
        </p>
      )}
      {big && ev.beschreibung && (
        <div
          ref={descContainerRef}
          class={
            descExpanded
              ? 'space-y-1.5 shrink-0'
              : 'flex-1 min-h-0 overflow-hidden flex flex-col gap-1'
          }
        >
          <p
            ref={descRef}
            data-hero-desc="true"
            data-hero-max-lines={String(maxLines)}
            class={`text-[11px] sm:text-[13px] leading-snug sm:leading-relaxed text-wcsNavy-600 dark:text-slate-300 ${
              descExpanded ? 'whitespace-pre-line' : ''
            }`}
            style={
              descExpanded
                ? undefined
                : {
                    display: '-webkit-box',
                    WebkitBoxOrient: 'vertical',
                    WebkitLineClamp: maxLines,
                    overflow: 'hidden',
                  }
            }
          >
            {ev.beschreibung}
          </p>
          {(isDescTruncated || descExpanded) && (
            <div class="shrink-0">
              <button
                type="button"
                data-hero-desc-toggle="true"
                onClick={handleToggleDesc}
                class="text-[11px] sm:text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
              >
                {descExpanded ? 'Weniger anzeigen' : 'Mehr anzeigen'}
              </button>
            </div>
          )}
        </div>
      )}
      <div class="mt-auto shrink-0">
        <ActionRow ev={ev} onOpenCalendarMenu={onOpenCalendarMenu} />
      </div>
    </div>
  );
}

/** Blätter-Pfeile (v1-Stil) für die Kopfzeile der Regionalen Highlights. */
export function HeroArrows({
  index,
  count,
  onChange,
}: {
  index: number;
  count: number;
  onChange: (i: number) => void;
}) {
  if (count <= 1) return null;
  const go = (dir: -1 | 1) => {
    onChange((index + dir + count) % count);
    trackUmamiEvent('Hero: Blättern', { richtung: dir === 1 ? 'weiter' : 'zurück' });
  };
  const btn =
    'p-2 rounded-xl bg-wcsNavy-100 hover:bg-wcsNavy-150 text-wcsNavy-800 border border-wcsNavy-200/70 dark:border-transparent dark:bg-white/10 dark:hover:bg-white/20 dark:text-white transition-colors cursor-pointer';
  return (
    <div class="flex items-center gap-1.5 shrink-0" id="hero-arrows">
      <button
        type="button"
        id="hero-prev-btn"
        aria-label="Vorheriges Highlight"
        class={btn}
        onClick={() => go(-1)}
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
        </svg>
      </button>
      <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 tabular-nums min-w-[2rem] text-center whitespace-nowrap">
        {index + 1}/{count}
      </span>
      <button
        type="button"
        id="hero-next-btn"
        aria-label="Nächstes Highlight"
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
  onIndexChange,
  onOpenCalendarMenu,
  descExpanded,
  onDescExpandedChange,
  lockClamp = false,
}: Props) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const current = Math.min(index, Math.max(0, events.length - 1));
  const ev = events[current];
  if (!ev) return null;

  const handleTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t || events.length <= 1) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      const dir = dx < 0 ? 1 : -1;
      onIndexChange((current + dir + events.length) % events.length);
      trackUmamiEvent('Hero: Blättern', { richtung: dir === 1 ? 'weiter' : 'zurück' });
    }
  };

  return (
    <div
      class="touch-pan-y flex-1 min-h-0 flex flex-col"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <DetailCard
        key={ev.id}
        ev={ev}
        onOpenCalendarMenu={onOpenCalendarMenu}
        descExpanded={descExpanded}
        onDescExpandedChange={onDescExpandedChange}
        lockClamp={lockClamp}
        big
      />
    </div>
  );
}
