import { useEffect, useMemo, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import {
  extractShortTime,
  formatDateDe,
  formatEventDateDisplay,
  getEventLinks,
  getTodayIso,
  pad2,
} from '../lib/events.ts';
import { getCategoryLabel, getEventDateSpan, isDeProWorkshop } from '../lib/filter.ts';
import { formatCityDisplayName } from '../lib/geo.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

const MONTH_NAMES_DE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];
const DAY_HEADERS_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

const LEGEND_ITEMS: ReadonlyArray<{ label: string; color: string }> = [
  { label: 'Party', color: CATEGORY_COLORS.party },
  { label: 'Kurs', color: CATEGORY_COLORS.kurs },
  { label: 'Workshop', color: CATEGORY_COLORS.workshop },
  { label: 'Festival', color: CATEGORY_COLORS.festival },
  { label: 'Sonstiges', color: CATEGORY_COLORS.sonstiges },
];

interface DayCellInfo {
  colors: string[];
  hasWsdc: boolean;
  hasProWorkshop: boolean;
  count: number;
  events: WcsEvent[];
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
  standalone?: boolean;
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
  standalone = false,
}: MonthCalendarProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [{ year: viewYear, month: viewMonth }, setViewDate] = useState(() => ({
    year: Number(todayIso.slice(0, 4)),
    month: Number(todayIso.slice(5, 7)) - 1,
  }));
  const [expanded, setExpanded] = useState(false);
  const [previewDate, setPreviewDate] = useState<string | null>(selectedDate);
  const isWide = expanded || standalone;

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
      getEventDateSpan(ev).some((d) => d.startsWith(currentPrefix)),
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

  // Escape schließt Vollbild-Ansicht + Pfeiltasten blättern Monate + Scroll-Lock
  useEffect(() => {
    if (!expanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.getElementById('calendar-export-menu')) return;
        trackUmamiEvent('Kalender: Vollbild', { status: 'schließen' });
        onCloseCalendarMenu?.();
        setExpanded(false);
        return;
      }

      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (document.getElementById('calendar-export-menu')) return;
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

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        trackUmamiEvent('Kalender: Monat', {
          aktion: 'zurück',
          ansicht: 'vollbild',
          eingabe: 'Tastatur',
        });
        setViewDate(({ year, month }) =>
          month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 },
        );
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        trackUmamiEvent('Kalender: Monat', {
          aktion: 'weiter',
          ansicht: 'vollbild',
          eingabe: 'Tastatur',
        });
        setViewDate(({ year, month }) =>
          month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 },
        );
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey, true);
    };
  }, [expanded, onCloseCalendarMenu]);

  // Events pro Tag abbilden (inkl. Mehrtages-Spannen)
  const dayMap = useMemo(() => {
    const map = new Map<string, DayCellInfo>();
    for (const ev of events) {
      const span = getEventDateSpan(ev);
      if (span.length === 0) continue;
      const isPro = isDeProWorkshop(ev);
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
  }, [events]);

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
  const hasAnyProWorkshop = useMemo(() => events.some((ev) => isDeProWorkshop(ev)), [events]);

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

  const prevMonth = () => {
    trackUmamiEvent('Kalender: Monat', {
      aktion: 'zurück',
      ansicht: expanded ? 'vollbild' : 'kompakt',
      eingabe: 'Klick',
    });
    setViewDate(({ year, month }) =>
      month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 },
    );
  };

  const nextMonth = () => {
    trackUmamiEvent('Kalender: Monat', {
      aktion: 'weiter',
      ansicht: expanded ? 'vollbild' : 'kompakt',
      eingabe: 'Klick',
    });
    setViewDate(({ year, month }) =>
      month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 },
    );
  };

  const goToday = () => {
    trackUmamiEvent('Kalender: Monat', {
      aktion: 'heute',
      ansicht: expanded ? 'vollbild' : 'kompakt',
      eingabe: 'Klick',
    });
    setViewDate({
      year: Number(todayIso.slice(0, 4)),
      month: Number(todayIso.slice(5, 7)) - 1,
    });
  };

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
        id="monatskalender"
        class={`rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-4 sm:p-5 space-y-3 ${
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
                  {MONTH_NAMES_DE[viewMonth]} {viewYear}
                </h3>
                <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    {loading
                      ? 'Lade...'
                      : `${monthEventCount} ${monthEventCount === 1 ? 'Termin' : 'Termine'} im ${MONTH_NAMES_DE[viewMonth]}`}
                  </p>
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => onSelectDate(null)}
                      class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                    >
                      · Tagesfilter aufheben ✕
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                id="calendar-expand-btn"
                onClick={toggleExpanded}
                title="Vollbild schließen"
                aria-label="Vollbild schließen"
                class="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white border border-wcsPink-500 shadow-sm cursor-pointer font-bold text-xs"
              >
                <span aria-hidden="true">✕</span>
                <span>Schließen</span>
              </button>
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
                  title="Vorheriger Monat (←)"
                  aria-label="Vorheriger Monat"
                  class="min-w-[38px] min-h-[36px] px-2.5 py-1.5 rounded-xl text-base leading-none font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  class="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                >
                  Heute
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  title="Nächster Monat (→)"
                  aria-label="Nächster Monat"
                  class="min-w-[38px] min-h-[36px] px-2.5 py-1.5 rounded-xl text-base leading-none font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                >
                  ›
                </button>
              </div>

              {!loading && (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-wcsNavy-600 dark:text-slate-300">
                  {LEGEND_ITEMS.map((item) => (
                    <span key={item.label} class="inline-flex items-center gap-1.5">
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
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
                      <span>★ Pro-Workshop</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div class="space-y-2.5 shrink-0">
            {/* Zeile 1: Monat/Jahr + Terminzähler & klar erkennbarer Vollbild-Button oben rechts */}
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h3 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white leading-tight">
                  {MONTH_NAMES_DE[viewMonth]} {viewYear}
                </h3>
                <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    {loading
                      ? 'Lade...'
                      : `${monthEventCount} ${monthEventCount === 1 ? 'Termin' : 'Termine'}`}
                  </p>
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => onSelectDate(null)}
                      class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                    >
                      · Tagesfilter aufheben ✕
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                id="calendar-expand-btn"
                onClick={toggleExpanded}
                title="Kalender im Vollbild mit allen Termin-Details öffnen"
                aria-label="Kalender im Vollbild öffnen"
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
                <span>Vollbild</span>
              </button>
            </div>

            {/* Zeile 2: Monatsnavigation (+ Legende auf Standalone-Seite) */}
            <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Vorheriger Monat"
                  class="px-2 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer text-xs font-bold leading-none"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                >
                  Heute
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Nächster Monat"
                  class="px-2 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer text-xs font-bold leading-none"
                >
                  ›
                </button>
              </div>

              {standalone && !loading && (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-wcsNavy-600 dark:text-slate-300">
                  {LEGEND_ITEMS.map((item) => (
                    <span key={item.label} class="inline-flex items-center gap-1.5">
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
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
                      <span>★ Pro-Workshop</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400 py-8 text-center">Lade...</p>
        ) : !isWide ? (
          <>
            <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-wcsNavy-500 dark:text-slate-400">
              {DAY_HEADERS_DE.map((d) => (
                <div key={d} class="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div class="grid grid-cols-7 gap-1">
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
                        ? `${info!.count} Termin(e) am ${cell.day}.${pad2(viewMonth + 1)}.${viewYear}`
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
                          : 'text-wcsNavy-500/60 dark:text-slate-500 cursor-default'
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
          </>
        ) : (
          <>
            {/* Vergrößertes Monatsraster mit Event-Vorschauen */}
            <div class="flex-1 min-h-0 overflow-y-auto pr-0.5">
              <div class="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[11px] font-bold text-wcsNavy-500 dark:text-slate-400 sticky top-0 z-10 bg-wcsNavy-50 dark:bg-wcsNavy-800 pb-1.5">
                {DAY_HEADERS_DE.map((d) => (
                  <div key={d} class="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div class="grid grid-cols-7 gap-1 sm:gap-1.5">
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
                            : 'bg-wcsNavy-100/30 dark:bg-wcsNavy-900/25 border border-transparent text-wcsNavy-500/50 dark:text-slate-500 cursor-default'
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
                            const isPro = isDeProWorkshop(ev);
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
                              +{overflowCount} weitere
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
                      {formatDateDe(previewDate)}
                    </h4>
                    <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400">
                      · {previewEvents.length}{' '}
                      {previewEvents.length === 1 ? 'Termin' : 'Termine'}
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
                        ? 'Tagesfilter aktiv · Zur Liste'
                        : 'In Liste filtern'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDate(null)}
                      aria-label="Tagesdetails schließen"
                      class="px-2 py-1 rounded-lg text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {previewEvents.map((ev) => {
                    const isPro = isDeProWorkshop(ev);
                    const badgeColor = ev.wsdc
                      ? CATEGORY_COLORS.wsdc
                      : isPro
                        ? CATEGORY_COLORS.proWorkshop
                        : CATEGORY_COLORS[ev.kategorie];
                    const badgeLabel = ev.wsdc
                      ? '★ WSDC-Festival'
                      : isPro
                        ? '★ Pro-Workshop'
                        : getCategoryLabel(ev.kategorie);
                    const links = getEventLinks(ev);
                    const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
                    const locationText =
                      ev.ort || formatCityDisplayName(ev.region, ev.regionLabel);

                    return (
                      <div
                        key={ev.id}
                        class={`rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/80 border border-wcsNavy-200 dark:border-slate-700 p-3 space-y-1.5 ${
                          ev.wsdc
                            ? 'border-l-4 border-l-violet-500'
                            : isPro
                              ? 'border-l-4 border-l-teal-500'
                              : ''
                        }`}
                      >
                        <div class="flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: badgeColor }}
                          >
                            {badgeLabel}
                          </span>
                          <span class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                            {formatEventDateDisplay(ev)}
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
                                  });
                                  onCloseCalendarMenu?.();
                                  setExpanded(false);
                                  onFocusOnMap(ev);
                                }}
                                class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                              >
                                Karte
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
                                Zum Kalender ▾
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
                                    })
                                  }
                                  class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400"
                                >
                                  Quelle ↗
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
                                    })
                                  }
                                  class="px-2 py-1 rounded-lg text-[11px] font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500"
                                >
                                  Website ↗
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
                                    })
                                  }
                                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white"
                                >
                                  Anmeldung ↗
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
              <div class="flex items-center justify-between gap-2 text-[11px] text-wcsNavy-500 dark:text-slate-400 shrink-0 pt-1 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
                <span>Tag anklicken für alle Details, Links &amp; Kalender-Export</span>
                <span class="hidden sm:inline">← / → Monat wechseln · Escape zum Schließen</span>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
