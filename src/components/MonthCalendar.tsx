import { useEffect, useMemo, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import { getTodayIso, pad2 } from '../lib/events.ts';
import { getEventDateSpan } from '../lib/filter.ts';
import type { WcsEvent } from '../lib/types.ts';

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

interface MonthCalendarProps {
  events: readonly WcsEvent[];
  selectedDate: string | null;
  onSelectDate: (isoDate: string | null) => void;
  loading: boolean;
}

export function MonthCalendar({
  events,
  selectedDate,
  onSelectDate,
  loading,
}: MonthCalendarProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [viewYear, setViewYear] = useState(() => Number(todayIso.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(todayIso.slice(5, 7)) - 1);

  // Automatisch zum ersten Monat mit Treffern springen, falls der aktuelle Monat leer ist
  useEffect(() => {
    if (selectedDate) {
      setViewYear(Number(selectedDate.slice(0, 4)));
      setViewMonth(Number(selectedDate.slice(5, 7)) - 1);
      return;
    }

    const currentPrefix = `${viewYear}-${pad2(viewMonth + 1)}-`;
    const hasEventInCurrentMonth = events.some((ev) =>
      getEventDateSpan(ev).some((d) => d.startsWith(currentPrefix)),
    );
    if (hasEventInCurrentMonth) return;

    const firstDated = events.find((ev) => Boolean(ev.datum));
    if (firstDated) {
      setViewYear(Number(firstDated.datum.slice(0, 4)));
      setViewMonth(Number(firstDated.datum.slice(5, 7)) - 1);
    }
  }, [events, selectedDate]);

  // Events pro Tag abbilden (inkl. Mehrtages-Spannen)
  const dayMap = useMemo(() => {
    const map = new Map<string, { colors: string[]; hasWsdc: boolean; count: number }>();
    for (const ev of events) {
      const span = getEventDateSpan(ev);
      if (span.length === 0) continue;
      const color = ev.wsdc ? CATEGORY_COLORS.wsdc : CATEGORY_COLORS[ev.kategorie];
      for (const iso of span) {
        const entry = map.get(iso) ?? { colors: [], hasWsdc: false, count: 0 };
        entry.count += 1;
        if (ev.wsdc) entry.hasWsdc = true;
        if (!entry.colors.includes(color) && entry.colors.length < 4) {
          entry.colors.push(color);
        }
        map.set(iso, entry);
      }
    }
    return map;
  }, [events]);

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
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(Number(todayIso.slice(0, 4)));
    setViewMonth(Number(todayIso.slice(5, 7)) - 1);
  };

  return (
    <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-4 sm:p-5 space-y-3">
      {/* Kopfzeile mit Monatsnavigation */}
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white">
            {MONTH_NAMES_DE[viewMonth]} {viewYear}
          </h3>
          {selectedDate && (
            <button
              type="button"
              onClick={() => onSelectDate(null)}
              class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
            >
              Tagesfilter aufheben ✕
            </button>
          )}
        </div>

        <div class="flex items-center gap-1">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Vorheriger Monat"
            class="p-1.5 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={goToday}
            class="px-2 py-1 rounded-lg text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
          >
            Heute
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Nächster Monat"
            class="p-1.5 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
          >
            ›
          </button>
        </div>
      </div>

      {loading ? (
        <p class="text-xs text-wcsNavy-500 dark:text-slate-400 py-8 text-center">Lade...</p>
      ) : (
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
      )}
    </div>
  );
}
