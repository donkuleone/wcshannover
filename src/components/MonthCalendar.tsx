import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  clampCalendarSwipeOffset,
  detectCalendarSwipeDirection,
  type CalendarSwipeDirection,
} from '../lib/calendar.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import {
  extractShortTime,
  formatDateDe,
  formatEventDateDisplay,
  getEventLinks,
  getRegistrationLinkLabel,
  getTodayIso,
  pad2,
} from '../lib/events.ts';
import {
  getCategoryLabel,
  getEventDatesInMonth,
  getInklPartyLabel,
  getInklPartyTooltip,
  isProEvent,
} from '../lib/filter.ts';
import { formatCityDisplayName } from '../lib/geo.ts';
import {
  DAY_HEADERS_MON_FIRST,
  MONTH_NAMES,
  getCurrentLocale,
  getCurrentPublicLocale,
  pickPublic,
  t,
} from '../lib/i18n.ts';
import { FR_MONTH_NAMES } from '../lib/i18n.fr.ts';
import { PL_MONTH_NAMES } from '../lib/i18n.pl.ts';
import type { EventCategory, WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

const LEGEND_ITEMS: ReadonlyArray<{ cat: EventCategory; color: string }> = [
  { cat: 'party', color: CATEGORY_COLORS.party },
  { cat: 'kurs', color: CATEGORY_COLORS.kurs },
  { cat: 'workshop', color: CATEGORY_COLORS.workshop },
  { cat: 'festival', color: CATEGORY_COLORS.festival },
  { cat: 'sonstiges', color: CATEGORY_COLORS.sonstiges },
];

interface DayCellInfo {
  colors: string[];
  hasWsdc: boolean;
  hasProWorkshop: boolean;
  count: number;
  events: WcsEvent[];
}

interface SwipeTrackingState {
  startX: number;
  startY: number;
  startTime: number;
  lockedAxis: 'x' | 'y' | null;
}

interface MonthCalendarProps {
  events: readonly WcsEvent[];
  selectedDate: string | null;
  onSelectDate: (isoDate: string | null) => void;
  loading: boolean;
  onOpenCalendarMenu?: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onCloseCalendarMenu?: () => void;
  onFocusOnMap?: (ev: WcsEvent) => void;
  onApplyDateToList?: (isoDate: string) => void;
  onOpenSubscribeModal?: () => void;
  standalone?: boolean;
  fullPageHref?: string;
}

export function MonthCalendar({
  events,
  selectedDate,
  onSelectDate,
  loading,
  onOpenCalendarMenu,
  onCloseCalendarMenu,
  onFocusOnMap,
  onApplyDateToList,
  onOpenSubscribeModal,
  standalone = false,
  fullPageHref,
}: MonthCalendarProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const monthNames: readonly string[] =
    pubLocale === 'fr'
      ? FR_MONTH_NAMES.map((m) => m.charAt(0).toUpperCase() + m.slice(1))
      : pubLocale === 'pl'
        ? PL_MONTH_NAMES.map((m) => m.charAt(0).toUpperCase() + m.slice(1))
        : MONTH_NAMES[locale];
  const dayHeaders: readonly string[] =
    pubLocale === 'fr'
      ? ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di']
      : pubLocale === 'pl'
        ? ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd']
        : DAY_HEADERS_MON_FIRST[locale];
  const todayIso = useMemo(() => getTodayIso(), []);
  const [{ year: viewYear, month: viewMonth }, setViewDate] = useState(() => ({
    year: Number(todayIso.slice(0, 4)),
    month: Number(todayIso.slice(5, 7)) - 1,
  }));
  const [expanded, setExpanded] = useState(false);
  const [previewDate, setPreviewDate] = useState<string | null>(selectedDate);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [snappingBack, setSnappingBack] = useState(false);
  const [slideAnim, setSlideAnim] = useState<{ direction: CalendarSwipeDirection; seq: number } | null>(
    null,
  );
  const calendarRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<SwipeTrackingState | null>(null);
  const suppressClickUntilRef = useRef(0);
  const snapBackTimerRef = useRef<number | null>(null);
  const isWide = expanded || standalone;

  const stepMonth = useCallback(
    (direction: CalendarSwipeDirection, eingabe: 'Klick' | 'Tastatur' | 'Wischen') => {
      trackUmamiEvent('Kalender: Monat', {
        aktion: direction === 'prev' ? 'zurück' : 'weiter',
        ansicht: expanded ? 'vollbild' : 'kompakt',
        eingabe,
      });
      onCloseCalendarMenu?.();
      setSlideAnim((prev) => ({ direction, seq: (prev?.seq ?? 0) + 1 }));
      setViewDate(({ year, month }) =>
        direction === 'prev'
          ? month === 0
            ? { year: year - 1, month: 11 }
            : { year, month: month - 1 }
          : month === 11
            ? { year: year + 1, month: 0 }
            : { year, month: month + 1 },
      );
    },
    [expanded, onCloseCalendarMenu],
  );

  const loadingRef = useRef(loading);
  loadingRef.current = loading;
  const stepMonthRef = useRef(stepMonth);
  stepMonthRef.current = stepMonth;

  const resetSwipeVisuals = useCallback((animateBack: boolean) => {
    if (snapBackTimerRef.current !== null) {
      window.clearTimeout(snapBackTimerRef.current);
      snapBackTimerRef.current = null;
    }
    setDragOffsetX(0);
    if (animateBack) {
      setSnappingBack(true);
      snapBackTimerRef.current = window.setTimeout(() => {
        setSnappingBack(false);
        snapBackTimerRef.current = null;
      }, 200);
    } else {
      setSnappingBack(false);
    }
  }, []);

  // Native passive Touch-Listener (vermeidet Preact-Quirk bei fehlendem ontouchstart auf Desktop/Touch-Laptops)
  useEffect(() => {
    const el = calendarRef.current;
    if (!el) return;

    const clearSuppressedClick = () => {
      suppressClickUntilRef.current = 0;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') {
        clearSuppressedClick();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      clearSuppressedClick();
      if (loadingRef.current || e.touches.length !== 1) {
        swipeRef.current = null;
        resetSwipeVisuals(false);
        return;
      }
      if (document.getElementById('calendar-export-menu')) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('#calendar-day-details')) return;

      const touch = e.touches[0];
      if (snapBackTimerRef.current !== null) {
        window.clearTimeout(snapBackTimerRef.current);
        snapBackTimerRef.current = null;
      }
      setSnappingBack(false);
      swipeRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        startTime: Date.now(),
        lockedAxis: null,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      const tracking = swipeRef.current;
      if (!tracking) return;
      if (e.touches.length !== 1) {
        swipeRef.current = null;
        resetSwipeVisuals(false);
        return;
      }

      const touch = e.touches[0];
      const dx = touch.clientX - tracking.startX;
      const dy = touch.clientY - tracking.startY;

      if (tracking.lockedAxis === null) {
        if (Math.hypot(dx, dy) < 10) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.2) {
          tracking.lockedAxis = 'x';
          setSlideAnim(null);
        } else {
          tracking.lockedAxis = 'y';
          setDragOffsetX(0);
          return;
        }
      }

      if (tracking.lockedAxis === 'x') {
        setDragOffsetX(clampCalendarSwipeOffset(dx));
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      const tracking = swipeRef.current;
      swipeRef.current = null;
      if (!tracking) return;

      if (tracking.lockedAxis === 'y') {
        resetSwipeVisuals(false);
        return;
      }

      const touch = e.changedTouches[0];
      if (!touch) {
        resetSwipeVisuals(true);
        return;
      }

      const dx = touch.clientX - tracking.startX;
      const dy = touch.clientY - tracking.startY;
      const durationMs = Date.now() - tracking.startTime;
      const direction = detectCalendarSwipeDirection(dx, dy, durationMs);

      if (direction) {
        suppressClickUntilRef.current = Date.now() + 250;
        resetSwipeVisuals(false);
        stepMonthRef.current(direction, 'Wischen');
      } else if (tracking.lockedAxis === 'x') {
        suppressClickUntilRef.current = Date.now() + 250;
        resetSwipeVisuals(true);
      } else {
        resetSwipeVisuals(false);
      }
    };

    const onTouchCancel = () => {
      const wasHorizontal = swipeRef.current?.lockedAxis === 'x';
      swipeRef.current = null;
      resetSwipeVisuals(wasHorizontal);
    };

    const onClickCapture = (e: MouseEvent) => {
      if (Date.now() < suppressClickUntilRef.current) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-calendar-swipe-grid]')) {
          clearSuppressedClick();
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    el.addEventListener('pointerdown', onPointerDown, { passive: true });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchCancel, { passive: true });
    el.addEventListener('click', onClickCapture, true);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
      el.removeEventListener('click', onClickCapture, true);
      if (snapBackTimerRef.current !== null) {
        window.clearTimeout(snapBackTimerRef.current);
      }
    };
  }, [resetSwipeVisuals]);

  // Automatisch zum ersten Monat mit Treffern springen, falls der aktuelle Monat leer ist
  useEffect(() => {
    if (selectedDate) {
      setViewDate({
        year: Number(selectedDate.slice(0, 4)),
        month: Number(selectedDate.slice(5, 7)) - 1,
      });
      return;
    }

    const currentPrefix = `${viewYear}-${pad2(viewMonth + 1)}-`;
    const hasEventInCurrentMonth = events.some((ev) =>
      getEventDatesInMonth(ev, viewYear, viewMonth, todayIso).some((d) => d.startsWith(currentPrefix)),
    );
    if (hasEventInCurrentMonth) return;

    const firstDated = events.find((ev) => Boolean(ev.datum));
    if (firstDated) {
      setViewDate({
        year: Number(firstDated.datum.slice(0, 4)),
        month: Number(firstDated.datum.slice(5, 7)) - 1,
      });
    }
  }, [events, selectedDate]);

  // Escape schließt Vollbild-Ansicht + Scroll-Lock
  useEffect(() => {
    if (!expanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (
        document.getElementById('calendar-export-menu') ||
        document.getElementById('calendar-subscribe-modal')
      ) {
        return;
      }
      trackUmamiEvent('Kalender: Vollbild', { status: 'schließen' });
      onCloseCalendarMenu?.();
      setExpanded(false);
    };
    window.addEventListener('keydown', onEscape, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onEscape, true);
    };
  }, [expanded, onCloseCalendarMenu]);

  // Pfeiltasten (Links/Rechts) blättern Monate im Vollbild-Modus und im Kombi-Planer (standalone)
  useEffect(() => {
    if (!expanded && !standalone) return;
    const onArrowKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (
        document.getElementById('calendar-export-menu') ||
        document.getElementById('calendar-subscribe-modal') ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      e.preventDefault();
      stepMonth(e.key === 'ArrowLeft' ? 'prev' : 'next', 'Tastatur');
    };
    window.addEventListener('keydown', onArrowKey, true);
    return () => {
      window.removeEventListener('keydown', onArrowKey, true);
    };
  }, [expanded, standalone, stepMonth]);

  // Events pro Tag abbilden (inkl. Mehrtages-Spannen & wiederkehrender Kurse ab Startdatum)
  const dayMap = useMemo(() => {
    const map = new Map<string, DayCellInfo>();
    for (const ev of events) {
      const span = getEventDatesInMonth(ev, viewYear, viewMonth, todayIso);
      if (span.length === 0) continue;
      const isPro = isProEvent(ev);
      const color = ev.wsdc
        ? CATEGORY_COLORS.wsdc
        : isPro
          ? CATEGORY_COLORS.proWorkshop
          : CATEGORY_COLORS[ev.kategorie];
      for (const iso of span) {
        const entry = map.get(iso) ?? {
          colors: [],
          hasWsdc: false,
          hasProWorkshop: false,
          count: 0,
          events: [],
        };
        entry.count += 1;
        entry.events.push(ev);
        if (ev.wsdc) entry.hasWsdc = true;
        if (isPro) entry.hasProWorkshop = true;
        if (!entry.colors.includes(color) && entry.colors.length < 4) {
          entry.colors.push(color);
        }
        map.set(iso, entry);
      }
    }
    return map;
  }, [events, viewYear, viewMonth, todayIso]);

  const monthPrefix = `${viewYear}-${pad2(viewMonth + 1)}-`;

  const monthEventCount = useMemo(() => {
    const ids = new Set<string>();
    for (const [iso, info] of dayMap.entries()) {
      if (!iso.startsWith(monthPrefix)) continue;
      for (const ev of info.events) ids.add(ev.id);
    }
    return ids.size;
  }, [dayMap, monthPrefix]);

  const hasAnyWsdc = useMemo(() => events.some((ev) => ev.wsdc), [events]);
  const hasAnyProWorkshop = useMemo(() => events.some((ev) => isProEvent(ev)), [events]);

  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // Montag = 0
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: Array<{ day: number; iso: string } | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      day,
      iso: `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`,
    });
  }

  const prevMonth = () => stepMonth('prev', 'Klick');
  const nextMonth = () => stepMonth('next', 'Klick');

  const goToday = () => {
    trackUmamiEvent('Kalender: Monat', {
      aktion: 'heute',
      ansicht: expanded ? 'vollbild' : 'kompakt',
      eingabe: 'Klick',
    });
    onCloseCalendarMenu?.();
    setSlideAnim(null);
    setViewDate({
      year: Number(todayIso.slice(0, 4)),
      month: Number(todayIso.slice(5, 7)) - 1,
    });
  };

  const slideAnimClass =
    dragOffsetX === 0 && slideAnim
      ? slideAnim.direction === 'next'
        ? 'wcs-calendar-slide-next'
        : 'wcs-calendar-slide-prev'
      : '';

  const swipeTrackStyle =
    dragOffsetX !== 0
      ? {
          transform: `translateX(${dragOffsetX}px)`,
          opacity: Math.max(0.72, 1 - Math.abs(dragOffsetX) / 240),
          transition: 'none',
        }
      : snappingBack
        ? {
            transform: 'translateX(0px)',
            opacity: 1,
            transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out',
          }
        : undefined;

  const toggleExpanded = () => {
    setExpanded((prev) => {
      const next = !prev;
      trackUmamiEvent('Kalender: Vollbild', { status: next ? 'öffnen' : 'schließen' });
      if (next) {
        setPreviewDate(selectedDate);
      } else {
        onCloseCalendarMenu?.();
      }
      return next;
    });
  };

  const closeExpanded = () => {
    trackUmamiEvent('Kalender: Vollbild', { status: 'schließen' });
    onCloseCalendarMenu?.();
    setExpanded(false);
  };

  const previewInfo = previewDate ? dayMap.get(previewDate) : undefined;
  const previewEvents = previewInfo?.events ?? [];

  return (
    <>
      {expanded && (
        <div
          id="calendar-expand-backdrop"
          onClick={closeExpanded}
          aria-hidden="true"
        />
      )}

      <div
        ref={calendarRef}
        id="monatskalender"
        class={`wcs-calendar-swipe-area rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-4 sm:p-5 space-y-3 ${
          expanded ? 'wcs-calendar-card-expanded' : ''
        }`}
      >
        {/* Kopfzeile mit Monatsnavigation & Vollbild-Button */}
        {expanded ? (
          <>
            {/* Vollbild Zeile 1: Titel & isolierter Schließen-Button oben rechts */}
            <div class="flex items-start justify-between gap-3 shrink-0 pb-2.5 border-b border-wcsNavy-200/80 dark:border-slate-700/80">
              <div class="min-w-0">
                <h3 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-tight">
                  {monthNames[viewMonth]} {viewYear}
                </h3>
                <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    {loading
                      ? pickPublic(
                          { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Ładowanie…' },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: `${monthEventCount} ${monthEventCount === 1 ? 'Termin' : 'Termine'} im ${monthNames[viewMonth]}`,
                            en: `${monthEventCount} ${monthEventCount === 1 ? 'event' : 'events'} in ${monthNames[viewMonth]}`,
                            fr: `${monthEventCount} ${monthEventCount === 1 ? 'événement' : 'événements'} en ${monthNames[viewMonth].toLowerCase()}`,
                            pl: `${monthEventCount} ${monthEventCount === 1 ? 'wydarzenie' : 'wydarzeń'} · ${monthNames[viewMonth]}`,
                          },
                          pubLocale,
                        )}
                  </p>
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => onSelectDate(null)}
                      class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                    >
                      {pickPublic(
                        {
                          de: '· Tagesfilter aufheben ✕',
                          en: '· Clear day filter ✕',
                          fr: '· Effacer le filtre du jour ✕',
                          pl: '· Wyczyść filtr dnia ✕',
                        },
                        pubLocale,
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                {onOpenSubscribeModal && (
                  <button
                    type="button"
                    id="calendar-subscribe-btn"
                    onClick={() => {
                      trackUmamiEvent('Kalender: Abo-Modal', { position: 'Kalender-Vollbild' });
                      onOpenSubscribeModal();
                    }}
                    class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-900 dark:text-slate-100 border border-wcsPink-500/45 dark:border-wcsPink-500/40 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-colors cursor-pointer"
                  >
                    <svg
                      class="w-3.5 h-3.5 text-wcsPink-500 shrink-0"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-3.75h.008v.008H12v-.008Z"
                      />
                    </svg>
                    <span>{t('common.subscribeCalendar', locale)}</span>
                  </button>
                )}

                <button
                  type="button"
                  id="calendar-expand-btn"
                  onClick={toggleExpanded}
                  title={t('calendar.fullscreenClose', locale)}
                  aria-label={t('calendar.fullscreenClose', locale)}
                  class="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white border border-wcsPink-500 shadow-sm cursor-pointer font-bold text-xs"
                >
                  <span aria-hidden="true">✕</span>
                  <span>{t('common.close', locale)}</span>
                </button>
              </div>
            </div>

            {/* Vollbild Zeile 2: Monatsnavigation links (diagonal getrennt von Schließen) & Kategorie-Legende rechts */}
            <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0">
              <div
                id="calendar-fullscreen-nav"
                class="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={prevMonth}
                  title={`${t('calendar.prevMonth', locale)} (←)`}
                  aria-label={t('calendar.prevMonth', locale)}
                  class="min-w-[38px] min-h-[36px] px-2.5 py-1.5 rounded-xl text-base leading-none font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  class="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                >
                  {t('calendar.today', locale)}
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  title={`${t('calendar.nextMonth', locale)} (→)`}
                  aria-label={t('calendar.nextMonth', locale)}
                  class="min-w-[38px] min-h-[36px] px-2.5 py-1.5 rounded-xl text-base leading-none font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                >
                  ›
                </button>
              </div>

              {!loading && (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-wcsNavy-600 dark:text-slate-300">
                  {LEGEND_ITEMS.map((item) => (
                    <span key={item.cat} class="inline-flex items-center gap-1.5">
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{getCategoryLabel(item.cat, pubLocale)}</span>
                    </span>
                  ))}
                  {hasAnyWsdc && (
                    <span class="inline-flex items-center gap-1 text-violet-700 dark:text-violet-300 font-semibold">
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: CATEGORY_COLORS.wsdc }}
                      />
                      <span>★ WSDC</span>
                    </span>
                  )}
                  {hasAnyProWorkshop && (
                    <span class="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300 font-semibold">
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: CATEGORY_COLORS.proWorkshop }}
                      />
                      <span>{t('card.badge.pro', locale)}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div class="space-y-2.5 shrink-0">
            {/* Zeile 1: Monat/Jahr + Terminzähler & Abo-/Vollbild-Buttons oben rechts */}
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h3 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white leading-tight">
                  {monthNames[viewMonth]} {viewYear}
                </h3>
                <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    {loading
                      ? pickPublic(
                          { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Ładowanie…' },
                          pubLocale,
                        )
                      : monthEventCount === 1
                        ? t('calendar.eventCount', locale)
                        : t('calendar.eventsCount', locale, { count: monthEventCount })}
                  </p>
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => onSelectDate(null)}
                      class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                    >
                      {pickPublic(
                        {
                          de: '· Tagesfilter aufheben ✕',
                          en: '· Clear day filter ✕',
                          fr: '· Effacer le filtre du jour ✕',
                          pl: '· Wyczyść filtr dnia ✕',
                        },
                        pubLocale,
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div class="flex items-center justify-end gap-1.5 shrink-0">
                {onOpenSubscribeModal && (
                  <button
                    type="button"
                    id="calendar-subscribe-btn"
                    title={t('common.subscribeCalendar', locale)}
                    aria-label={t('common.subscribeCalendar', locale)}
                    onClick={() => {
                      trackUmamiEvent('Kalender: Abo-Modal', {
                        position: standalone ? 'Kalender-Seite' : 'Minikalender',
                      });
                      onOpenSubscribeModal();
                    }}
                    class={`inline-flex items-center justify-center rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-900 dark:text-slate-100 border border-wcsPink-500/45 dark:border-wcsPink-500/40 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-colors cursor-pointer ${
                      standalone ? 'gap-1.5 px-2.5 py-1.5' : 'p-1.5'
                    }`}
                  >
                    <svg
                      class={`${standalone ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-wcsPink-500 shrink-0`}
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-3.75h.008v.008H12v-.008Z"
                      />
                    </svg>
                    {standalone && <span>{t('common.subscribeCalendar', locale)}</span>}
                  </button>
                )}

                <button
                  type="button"
                  id="calendar-expand-btn"
                  onClick={toggleExpanded}
                  title={t('calendar.fullscreenOpen', locale)}
                  aria-label={t('calendar.fullscreenOpen', locale)}
                  class="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-wcsPink-500/12 dark:bg-wcsPink-500/20 text-wcsPink-700 dark:text-wcsPink-300 border border-wcsPink-500/40 dark:border-wcsPink-400/45 hover:bg-wcsPink-500 hover:text-white hover:border-wcsPink-500 dark:hover:bg-wcsPink-500 dark:hover:text-white dark:hover:border-wcsPink-500 shadow-xs transition-colors cursor-pointer"
                >
                  <svg
                    class="w-3.5 h-3.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M3.75 9V5.25A1.5 1.5 0 0 1 5.25 3.75H9M15 3.75h3.75a1.5 1.5 0 0 1 1.5 1.5V9M20.25 15v3.75a1.5 1.5 0 0 1-1.5 1.5H15M9 20.25H5.25a1.5 1.5 0 0 1-1.5-1.5V15"
                    />
                  </svg>
                  <span>
                    {pickPublic(
                      { de: 'Vollbild', en: 'Fullscreen', fr: 'Plein écran', pl: 'Pełny ekran' },
                      pubLocale,
                    )}
                  </span>
                </button>
              </div>
            </div>

            {/* Zeile 2: Monatsnavigation (+ Legende auf Standalone-Seite) */}
            <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label={t('calendar.prevMonth', locale)}
                  class="px-2 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer text-xs font-bold leading-none"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                >
                  {t('calendar.today', locale)}
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label={t('calendar.nextMonth', locale)}
                  class="px-2 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer text-xs font-bold leading-none"
                >
                  ›
                </button>
              </div>

              {standalone && !loading && (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-wcsNavy-600 dark:text-slate-300">
                  {LEGEND_ITEMS.map((item) => (
                    <span key={item.cat} class="inline-flex items-center gap-1.5">
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{getCategoryLabel(item.cat, pubLocale)}</span>
                    </span>
                  ))}
                  {hasAnyWsdc && (
                    <span class="inline-flex items-center gap-1.5 font-semibold text-violet-700 dark:text-violet-300">
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: CATEGORY_COLORS.wsdc }}
                      />
                      <span>★ WSDC</span>
                    </span>
                  )}
                  {hasAnyProWorkshop && (
                    <span class="inline-flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-300">
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: CATEGORY_COLORS.proWorkshop }}
                      />
                      <span>{t('card.badge.pro', locale)}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400 py-8 text-center">
            {pickPublic(
              { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Ładowanie…' },
              pubLocale,
            )}
          </p>
        ) : !isWide ? (
          <>
            <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-wcsNavy-500 dark:text-slate-400">
              {dayHeaders.map((d) => (
                <div key={d} class="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div class="overflow-hidden p-0.5 -m-0.5" data-calendar-swipe-grid="compact">
              <div
                key={`${viewYear}-${viewMonth}`}
                class={`grid grid-cols-7 gap-1 ${slideAnimClass}`}
                style={swipeTrackStyle}
                onAnimationEnd={() => setSlideAnim(null)}
              >
                {cells.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} class="h-10" />;

                  const info = dayMap.get(cell.iso);
                  const isSelected = selectedDate === cell.iso;
                  const isToday = cell.iso === todayIso;
                  const hasEvents = Boolean(info && info.count > 0);

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={!hasEvents && !isSelected}
                      onClick={() => {
                        const next = isSelected ? null : cell.iso;
                        if (next) trackUmamiEvent('Filter: Kalender-Tag', { datum: next });
                        onSelectDate(next);
                      }}
                      title={
                        hasEvents
                          ? pickPublic(
                              {
                                de: `${info!.count} Termin(e) am ${cell.day}.${pad2(viewMonth + 1)}.${viewYear}`,
                                en: `${info!.count} event(s) on ${cell.day} ${monthNames[viewMonth]} ${viewYear}`,
                                fr: `${info!.count} événement(s) le ${cell.day} ${monthNames[viewMonth].toLowerCase()} ${viewYear}`,
                                pl: `${info!.count} wydarzeń · ${cell.day} ${monthNames[viewMonth]} ${viewYear}`,
                              },
                              pubLocale,
                            )
                          : undefined
                      }
                      class={`h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-wcsPink-500 text-white shadow-sm cursor-pointer'
                          : hasEvents
                            ? info!.hasWsdc
                              ? 'bg-violet-500/15 dark:bg-violet-500/25 text-wcsNavy-900 dark:text-white border border-violet-400/40 hover:border-wcsPink-500 cursor-pointer'
                              : info!.hasProWorkshop
                                ? 'bg-teal-500/15 dark:bg-teal-500/25 text-wcsNavy-900 dark:text-white border border-teal-500/40 hover:border-wcsPink-500 cursor-pointer'
                                : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 border border-wcsNavy-200/70 dark:border-slate-700/70 cursor-pointer'
                            : 'text-wcsNavy-500/60 dark:text-slate-500 cursor-default pointer-events-none'
                      } ${isToday && !isSelected ? 'ring-2 ring-wcsPink-500/60' : ''}`}
                    >
                      <span>{cell.day}</span>
                      {hasEvents && (
                        <span class="flex items-center gap-0.5">
                          {info!.colors.map((c) => (
                            <span
                              key={c}
                              class="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: isSelected ? '#ffffff' : c }}
                            />
                          ))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            {fullPageHref && (
              <div class="flex items-center justify-between gap-2 text-[11px] text-wcsNavy-500 dark:text-slate-400 pt-1.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
                <span>
                  {pickPublic(
                    {
                      de: 'Tag anklicken zum Filtern',
                      en: 'Click a day to filter',
                      fr: 'Cliquez sur un jour pour filtrer',
                      pl: 'Kliknij dzień, aby filtrować',
                    },
                    pubLocale,
                  )}
                </span>
                <a
                  id="calendar-fullpage-link"
                  href={fullPageHref}
                  rel={fullPageHref.includes('?') ? 'nofollow' : undefined}
                  onClick={() => trackUmamiEvent('Kontext-Link: Planer', { ziel: 'kalender' })}
                  class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                >
                  {t('calendar.openFullPage', locale)}
                </a>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Vergrößertes Monatsraster mit Event-Vorschauen */}
            <div
              class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-0.5"
              data-calendar-swipe-grid={expanded ? 'fullscreen' : 'standalone'}
            >
              <div class="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[11px] font-bold text-wcsNavy-500 dark:text-slate-400 sticky top-0 z-10 bg-wcsNavy-50 dark:bg-wcsNavy-800 pb-1.5 px-0.5">
                {dayHeaders.map((d) => (
                  <div key={d} class="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div
                key={`${viewYear}-${viewMonth}`}
                class={`grid grid-cols-7 gap-1 sm:gap-1.5 p-0.5 ${slideAnimClass}`}
                style={swipeTrackStyle}
                onAnimationEnd={() => setSlideAnim(null)}
              >
                {cells.map((cell, idx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        class="min-h-[56px] sm:min-h-[104px] rounded-xl bg-wcsNavy-100/35 dark:bg-wcsNavy-900/30"
                      />
                    );
                  }

                  const info = dayMap.get(cell.iso);
                  const isPreview = previewDate === cell.iso;
                  const isFilteredDay = selectedDate === cell.iso;
                  const isToday = cell.iso === todayIso;
                  const hasEvents = Boolean(info && info.count > 0);

                  const dayEvents = info?.events ?? [];
                  const maxVisibleChips = dayEvents.length <= 3 ? dayEvents.length : 2;
                  const visibleChips = dayEvents.slice(0, maxVisibleChips);
                  const overflowCount = dayEvents.length - visibleChips.length;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={!hasEvents}
                      data-calendar-day={cell.iso}
                      onClick={() => {
                        if (!hasEvents) return;
                        const next = isPreview ? null : cell.iso;
                        if (next) {
                          trackUmamiEvent('Kalender: Tag-Details', {
                            datum: next,
                            anzahl: info!.count,
                          });
                        }
                        setPreviewDate(next);
                      }}
                      class={`min-h-[56px] sm:min-h-[104px] p-1 sm:p-1.5 rounded-xl flex flex-col items-stretch text-left transition-all overflow-hidden ${
                        isPreview
                          ? 'bg-wcsPink-500/12 dark:bg-wcsPink-500/20 border-2 border-wcsPink-500 shadow-sm cursor-pointer'
                          : hasEvents
                            ? info!.hasWsdc
                              ? 'bg-violet-500/12 dark:bg-violet-500/20 border border-violet-400/45 hover:border-wcsPink-500 cursor-pointer'
                              : info!.hasProWorkshop
                                ? 'bg-teal-500/12 dark:bg-teal-500/20 border border-teal-500/45 hover:border-wcsPink-500 cursor-pointer'
                                : 'bg-wcsNavy-100/85 dark:bg-wcsNavy-900/85 border border-wcsNavy-200/80 dark:border-slate-700/75 hover:border-wcsPink-500 cursor-pointer'
                            : 'bg-wcsNavy-100/30 dark:bg-wcsNavy-900/25 border border-transparent text-wcsNavy-500/50 dark:text-slate-500 cursor-default pointer-events-none'
                      } ${isToday && !isPreview ? 'ring-2 ring-wcsPink-500/60' : ''}`}
                    >
                      {/* Tag-Kopfzeile */}
                      <div class="flex items-center justify-between gap-1 mb-0.5">
                        <span
                          class={`inline-flex items-center justify-center text-xs font-bold leading-none ${
                            isToday
                              ? 'px-1.5 py-0.5 rounded-md bg-wcsPink-500 text-white'
                              : isFilteredDay
                                ? 'text-wcsPink-600 dark:text-wcsPink-400'
                                : hasEvents
                                  ? 'text-wcsNavy-900 dark:text-white'
                                  : 'text-wcsNavy-500/60 dark:text-slate-500'
                          }`}
                        >
                          {cell.day}
                        </span>
                        {hasEvents && (
                          <span class="text-[10px] font-bold text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                            {info!.count}
                          </span>
                        )}
                      </div>

                      {/* Mobile (< sm): farbige Balken/Punkte */}
                      {hasEvents && (
                        <div class="flex sm:hidden flex-wrap items-center gap-0.5 mt-auto pt-1">
                          {info!.colors.map((c) => (
                            <span
                              key={c}
                              class="h-1.5 flex-1 min-w-[6px] max-w-[14px] rounded-full"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      )}

                      {/* Tablet/Desktop (sm+): kompakte Event-Chips mit Zeit & Titel */}
                      {hasEvents && (
                        <div class="hidden sm:flex flex-col gap-1 mt-0.5 min-w-0">
                          {visibleChips.map((ev) => {
                            const isPro = isProEvent(ev);
                            const chipColor = ev.wsdc
                              ? CATEGORY_COLORS.wsdc
                              : isPro
                                ? CATEGORY_COLORS.proWorkshop
                                : CATEGORY_COLORS[ev.kategorie];
                            const shortTime = extractShortTime(ev.uhrzeit);
                            const tooltip = `${shortTime ? `${shortTime} · ` : ''}${ev.titel}${
                              ev.ort ? ` (${ev.ort})` : ''
                            }`;

                            return (
                              <span
                                key={ev.id}
                                title={tooltip}
                                class="block w-full truncate rounded-md px-1.5 py-0.5 text-[10.5px] leading-tight font-medium bg-wcsNavy-50 dark:bg-wcsNavy-800/95 text-wcsNavy-900 dark:text-slate-100 border-l-[3px] shadow-[0_1px_2px_rgba(15,21,36,0.06)]"
                                style={{ borderLeftColor: chipColor }}
                              >
                                {ev.wsdc ? (
                                  <span class="font-bold text-violet-700 dark:text-violet-300">
                                    ★{' '}
                                  </span>
                                ) : isPro ? (
                                  <span class="font-bold text-teal-700 dark:text-teal-300">
                                    ★{' '}
                                  </span>
                                ) : shortTime ? (
                                  <span class="font-bold text-wcsNavy-600 dark:text-slate-300">
                                    {shortTime}{' '}
                                  </span>
                                ) : null}
                                {ev.titel}
                              </span>
                            );
                          })}
                          {overflowCount > 0 && (
                            <span class="px-1 text-[10px] font-bold text-wcsPink-600 dark:text-wcsPink-400">
                              {t('calendar.moreEvents', locale, { count: overflowCount })}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tagesdetails-Panel im Vollbild oder Fußzeilen-Hinweis */}
            {previewDate && previewEvents.length > 0 ? (
              <div
                id="calendar-day-details"
                class="shrink-0 border-t border-wcsNavy-200 dark:border-slate-700 pt-3 space-y-2.5 max-h-[38vh] overflow-y-auto"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <h4 class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white">
                      {formatDateDe(previewDate, locale)}
                    </h4>
                    <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400">
                      ·{' '}
                      {previewEvents.length === 1
                        ? t('calendar.eventCount', locale)
                        : t('calendar.eventsCount', locale, { count: previewEvents.length })}
                    </span>
                  </div>

                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      id="calendar-apply-day-filter-btn"
                      onClick={() => {
                        trackUmamiEvent('Kalender: In Liste filtern', { datum: previewDate });
                        if (selectedDate !== previewDate) {
                          trackUmamiEvent('Filter: Kalender-Tag', { datum: previewDate });
                        }
                        if (onApplyDateToList) {
                          onApplyDateToList(previewDate);
                        } else {
                          onSelectDate(previewDate);
                        }
                        onCloseCalendarMenu?.();
                        setExpanded(false);
                      }}
                      class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors cursor-pointer"
                    >
                      {selectedDate === previewDate
                        ? pickPublic(
                            {
                              de: 'Tagesfilter aktiv · Zur Liste',
                              en: 'Day filter active · Go to list',
                              fr: 'Filtre du jour actif · Voir la liste',
                              pl: 'Filtr dnia aktywny · Przejdź do listy',
                            },
                            pubLocale,
                          )
                        : t('calendar.applyToList', locale)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDate(null)}
                      aria-label={pickPublic(
                        {
                          de: 'Tagesdetails schließen',
                          en: 'Close day details',
                          fr: 'Fermer les détails du jour',
                          pl: 'Zamknij szczegóły dnia',
                        },
                        pubLocale,
                      )}
                      class="px-2 py-1 rounded-lg text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {previewEvents.map((ev) => {
                    const isPro = isProEvent(ev);
                    const badgeColor = ev.wsdc
                      ? CATEGORY_COLORS.wsdc
                      : isPro
                        ? CATEGORY_COLORS.proWorkshop
                        : CATEGORY_COLORS[ev.kategorie];
                    const badgeLabel = ev.wsdc
                      ? t('card.badge.wsdc', locale)
                      : isPro
                        ? t('card.badge.pro', locale)
                        : getCategoryLabel(ev.kategorie, pubLocale);
                    const links = getEventLinks(ev);
                    const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
                    const proFlag = isPro ? 'ja' : 'nein';
                    const locationText =
                      ev.ort || formatCityDisplayName(ev.region, ev.regionLabel);

                    return (
                      <div
                        key={ev.id}
                        class={`rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/80 border border-wcsNavy-200 dark:border-slate-700 p-3 space-y-1.5 ${
                          ev.wsdc
                            ? 'border-l-4 border-l-violet-500 dark:border-l-violet-500'
                            : isPro
                              ? 'border-l-4 border-l-teal-500 dark:border-l-teal-500'
                              : ''
                        }`}
                      >
                        <div class="flex flex-wrap items-center justify-between gap-1.5">
                          <div class="flex flex-wrap items-center gap-1">
                            <span
                              class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: badgeColor }}
                            >
                              {badgeLabel}
                            </span>
                            {getInklPartyLabel(ev.inklParty, pubLocale) && (
                              <span
                                title={getInklPartyTooltip(ev.inklParty, pubLocale)}
                                class={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                  ev.inklParty === 'offen'
                                    ? 'bg-wcsPink-500/15 text-wcsPink-700 dark:bg-wcsPink-500/20 dark:text-wcsPink-300 border-wcsPink-500/30'
                                    : 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300 border-indigo-500/25'
                                }`}
                              >
                                {getInklPartyLabel(ev.inklParty, pubLocale)}
                              </span>
                            )}
                          </div>
                          <span class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                            {formatEventDateDisplay(ev, pubLocale)}
                            {ev.uhrzeit ? ` · ${ev.uhrzeit}` : ''}
                          </span>
                        </div>

                        <div class="text-xs sm:text-sm font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                          {ev.titel}
                        </div>

                        {(locationText || ev.preis) && (
                          <div class="text-[11px] text-wcsNavy-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {locationText && <span>{locationText}</span>}
                            {ev.preis && (
                              <span class="font-semibold text-wcsNavy-700 dark:text-slate-200">
                                · {ev.preis}
                              </span>
                            )}
                          </div>
                        )}

                        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div class="flex flex-wrap items-center gap-1.5">
                            {onFocusOnMap && ev.lat !== null && ev.lng !== null && (
                              <button
                                type="button"
                                onClick={() => {
                                  trackUmamiEvent('Karte: Event fokussieren', {
                                    titel: ev.titel,
                                    wsdc: wsdcFlag,
                                    pro: proFlag,
                                  });
                                  onCloseCalendarMenu?.();
                                  setExpanded(false);
                                  onFocusOnMap(ev);
                                }}
                                class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                              >
                                {t('common.mapShort', locale)}
                              </button>
                            )}
                            {onOpenCalendarMenu && (
                              <button
                                type="button"
                                onClick={(e) =>
                                  onOpenCalendarMenu(ev, 'Kalender', e.currentTarget)
                                }
                                class="calendar-menu-btn px-2 py-1 rounded-lg text-[11px] font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                              >
                                {t('common.addToCalendar', locale)} ▾
                              </button>
                            )}
                          </div>

                          {(links.quelle || links.website || links.anmeldung) && (
                            <div class="flex flex-wrap items-center gap-2">
                              {links.quelle && (
                                <a
                                  href={links.quelle}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() =>
                                    trackUmamiEvent('Event-Link', {
                                      typ: 'quelle',
                                      bereich: 'Kalender',
                                      wsdc: wsdcFlag,
                                      pro: proFlag,
                                    })
                                  }
                                  class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400"
                                >
                                  {t('common.source', locale)} ↗
                                </a>
                              )}
                              {links.website && (
                                <a
                                  href={links.website}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() =>
                                    trackUmamiEvent('Event-Link', {
                                      typ: 'website',
                                      bereich: 'Kalender',
                                      wsdc: wsdcFlag,
                                      pro: proFlag,
                                    })
                                  }
                                  class="px-2 py-1 rounded-lg text-[11px] font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500"
                                >
                                  {t('common.website', locale)} ↗
                                </a>
                              )}
                              {links.anmeldung && (
                                <a
                                  href={links.anmeldung}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() =>
                                    trackUmamiEvent('Event-Link', {
                                      typ: 'anmeldung',
                                      bereich: 'Kalender',
                                      wsdc: wsdcFlag,
                                      pro: proFlag,
                                    })
                                  }
                                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white"
                                >
                                  {getRegistrationLinkLabel(links.anmeldung, locale)} ↗
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-wcsNavy-500 dark:text-slate-400 shrink-0 pt-1 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
                <span>
                  {pickPublic(
                    {
                      de: 'Tag anklicken für alle Details, Links & Kalender-Export',
                      en: 'Click any day for details, links & calendar export',
                      fr: 'Cliquez sur un jour pour les détails, liens et export calendrier',
                      pl: 'Kliknij dowolny dzień, aby zobaczyć szczegóły, linki i eksport do kalendarza',
                    },
                    pubLocale,
                  )}
                </span>
                <span class="sm:hidden">
                  {pickPublic(
                    {
                      de: '← / → Wischen für Monatswechsel',
                      en: 'Swipe ← / → to switch months',
                      fr: 'Glissez ← / → pour changer de mois',
                      pl: 'Przesuń ← / →, aby zmienić miesiąc',
                    },
                    pubLocale,
                  )}
                </span>
                <span class="hidden sm:inline">
                  {expanded
                    ? pickPublic(
                        {
                          de: '← / → Monat wechseln · Escape zum Schließen',
                          en: '← / → switch month · Escape to close',
                          fr: '← / → changer de mois · Échap pour fermer',
                          pl: '← / → zmień miesiąc · Escape, aby zamknąć',
                        },
                        pubLocale,
                      )
                    : pickPublic(
                        {
                          de: 'Wischen oder ‹ / › für Monatswechsel',
                          en: 'Swipe or click ‹ / › to switch months',
                          fr: 'Glissez ou cliquez ‹ / › pour changer de mois',
                          pl: 'Przesuń lub kliknij ‹ / ›, aby zmienić miesiąc',
                        },
                        pubLocale,
                      )}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
