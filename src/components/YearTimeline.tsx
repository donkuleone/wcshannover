import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { getEventLinks, getRegistrationLinkLabel } from '../lib/events.ts';
import { getCategoryLabel, getEventDateSpan, getInklPartyLabel, isProEvent } from '../lib/filter.ts';
import { formatRadiusKm } from '../lib/geo.ts';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  getWeekdayShortNames,
  pickPublic,
  t,
  type Locale,
  type PublicLocale,
} from '../lib/i18n.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import {
  buildTimelineMonthBlocks,
  groupTimelineEventsByMonth,
  prepareTimelineEvents,
  sliceTimelineMonthBlocks,
  type TimelineEventItem,
} from '../lib/timeline.ts';
import {
  classifyTicketStatus,
  isEarlyBirdStatus,
  parseTrainerList,
  type TicketStatusTone,
} from '../lib/travel.ts';
import type { EventCategory, WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';
import { LIST_PAGE_SIZE, ListLoadMore } from './ListLoadMore.tsx';

interface YearTimelineProps {
  events: readonly WcsEvent[];
  loading: boolean;
  onOpenCalendarMenu: (event: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onFocusOnMap?: (event: WcsEvent) => void;
  onHoverEvent?: (eventId: string | null) => void;
  onResetFilters?: () => void;
  savedIdSet?: ReadonlySet<string>;
  onToggleSaved?: (event: WcsEvent) => void;
  showRecurringToggle?: boolean;
  defaultIncludeRecurring?: boolean;
}

const MIN_GAP_DAYS_TO_SHOW = 7;

const CATEGORY_META: Record<EventCategory, { badgeClass: string }> = {
  party: { badgeClass: 'bg-wcsPink-500 text-white' },
  kurs: { badgeClass: 'bg-sky-500 text-white' },
  workshop: { badgeClass: 'bg-amber-500 text-white' },
  festival: { badgeClass: 'bg-indigo-600 text-white' },
  sonstiges: { badgeClass: 'bg-emerald-500 text-white' },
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
  dotBorderClass: string;
} {
  if (ev.wsdc) {
    return {
      label: '★ WSDC',
      badgeClass: 'bg-violet-600 text-white',
      dotBorderClass: 'border-violet-500',
    };
  }
  if (isProEvent(ev)) {
    return {
      label: t('card.badge.pro', locale),
      badgeClass: 'bg-teal-600 text-white',
      dotBorderClass: 'border-teal-500',
    };
  }
  const style = CATEGORY_META[ev.kategorie] ?? CATEGORY_META.sonstiges;
  return {
    ...style,
    dotBorderClass: 'border-wcsNavy-400 dark:border-slate-500',
    label: getCategoryLabel(ev.kategorie, getCurrentPublicLocale()),
  };
}

export function YearTimeline({
  events,
  loading,
  onOpenCalendarMenu,
  onFocusOnMap,
  onHoverEvent,
  onResetFilters,
  savedIdSet,
  onToggleSaved,
  showRecurringToggle = true,
  defaultIncludeRecurring = false,
}: YearTimelineProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedMonth, setSelectedMonth] = useState<string | 'all'>('all');
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  const [includeRecurring, setIncludeRecurring] = useState(defaultIncludeRecurring);
  const effectiveIncludeRecurring = showRecurringToggle
    ? includeRecurring
    : defaultIncludeRecurring;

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

  const showCountryFlags = useMemo(
    () =>
      visibleMonthGroups.some((g) =>
        g.items.some((item) => item.countryCode.toUpperCase() !== 'DE'),
      ),
    [visibleMonthGroups],
  );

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
              <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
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
              <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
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
                class={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                  effectiveOnlyConflicts
                    ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                    : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-amber-500/60 hover:text-amber-700 dark:hover:text-amber-300'
                }`}
              >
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
                <span class={effectiveOnlyConflicts ? 'opacity-90' : 'opacity-65'}>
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
                      ? hasConflicts
                        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                        : 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                      : hasConflicts
                        ? 'bg-amber-500/15 dark:bg-amber-400/15 border-amber-500/45 dark:border-amber-400/40 text-amber-900 dark:text-amber-200 hover:border-amber-500 hover:bg-amber-500/25 dark:hover:bg-amber-400/25'
                        : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-300 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400'
                  }`}
                >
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
                    const detailPath = getEventDetailPath(sourceEvent, getCurrentPublicLocale());
                    const links = getEventLinks(ev);
                    const ticketBadge = classifyTicketStatus(ev.ticketStatus, undefined, locale);
                    const trainers = parseTrainerList(ev.trainer);
                    const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
                    const proFlag = isPro ? 'ja' : 'nein';
                    const dayEntries = inCluster ? getEventDayEntries(ev, pubLocale) : [];

                    // Nur bei isolierten (z. B. monatsübergreifenden) Überschneidungen kompakter Hinweis
                    const isolatedConflictSummary =
                      !inCluster && conflict
                        ? conflict.peers
                            .slice(0, 2)
                            .map((p) => (showCountryFlags ? `${p.countryFlag} ${p.titel}` : p.titel))
                            .join(', ') +
                          (conflict.peers.length > 2 ? ` +${conflict.peers.length - 2}` : '')
                        : '';

                    return (
                      <article
                        key={instanceKey}
                        data-timeline-event-id={ev.id}
                        data-timeline-conflict={conflict ? 'true' : 'false'}
                        onPointerEnter={(e) => {
                          if (e.pointerType === 'mouse') onHoverEvent?.(sourceEvent.id);
                        }}
                        onPointerLeave={(e) => {
                          if (e.pointerType === 'mouse') onHoverEvent?.(null);
                        }}
                        class={`rounded-2xl bg-white dark:bg-wcsNavy-800/95 border transition-colors px-3.5 sm:px-4 py-3 sm:py-3.5 shadow-xs ${
                          isNext
                            ? 'border-wcsPink-500/45 hover:border-wcsPink-500/70'
                            : 'border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/45'
                        }`}
                      >
                        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          {/* Linker Block: Badges, Titel, Ort, Pros */}
                          <div class="min-w-0 flex-1 space-y-1.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                              <span
                                class={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 whitespace-nowrap ${visual.badgeClass}`}
                              >
                                {visual.label}
                              </span>

                              {isNext && (
                                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400">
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
                                dayEntries.length > 0 &&
                                dayEntries.map((entry) => {
                                  const isOverlapDay = sharedIsoDates?.has(entry.iso) ?? false;
                                  return (
                                    <span
                                      key={entry.iso}
                                      data-overlap-day={isOverlapDay ? 'true' : 'false'}
                                      class={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 whitespace-nowrap border ${
                                        isOverlapDay
                                          ? 'bg-amber-500/18 dark:bg-amber-400/18 text-amber-900 dark:text-amber-200 border-amber-500/40 dark:border-amber-400/35'
                                          : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 dark:text-slate-400 border-wcsNavy-200/80 dark:border-slate-700/70'
                                      }`}
                                    >
                                      {entry.label}
                                    </span>
                                  );
                                })}

                              {occurrenceLabel && (
                                <span
                                  data-occurrence-label="true"
                                  class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap bg-wcsNavy-150 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700"
                                >
                                  {occurrenceLabel}
                                </span>
                              )}

                              {ev.inklParty === 'offen' && (
                                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400 border border-wcsPink-500/25">
                                  {getInklPartyLabel('offen', pubLocale)}
                                </span>
                              )}

                              {ticketBadge && (() => {
                                const earlyBirdHref =
                                  isEarlyBirdStatus(ev.ticketStatus) && links.anmeldung
                                    ? links.anmeldung
                                    : null;
                                if (earlyBirdHref) {
                                  return (
                                    <a
                                      href={earlyBirdHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      data-timeline-ticket-status="true"
                                      class={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap hover:opacity-85 transition-opacity ${getTicketStatusClasses(ticketBadge.tone)}`}
                                      title={ticketBadge.fullLabel}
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
                                      <span>{ticketBadge.label} ↗</span>
                                    </a>
                                  );
                                }
                                return (
                                  <span
                                    data-timeline-ticket-status="true"
                                    class={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap ${getTicketStatusClasses(ticketBadge.tone)}`}
                                    title={ticketBadge.fullLabel}
                                  >
                                    {ticketBadge.label}
                                  </span>
                                );
                              })()}
                            </div>

                            <h3 class="text-sm sm:text-[15px] font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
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
                                  class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                                >
                                  {ev.titel}
                                </a>
                              ) : (
                                ev.titel
                              )}
                            </h3>

                            <p
                              class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-wcsNavy-600 dark:text-slate-300"
                              title={showCountryFlags ? countryName : undefined}
                            >
                              {showCountryFlags && (
                                <span aria-hidden="true">{countryFlag}</span>
                              )}
                              <span class="font-medium">{city}</span>
                              {ev.distanceKm !== null && ev.distanceKm > 0 && (
                                <span class="text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
                                  · ~{formatRadiusKm(ev.distanceKm)}
                                </span>
                              )}
                              {ev.veranstalter && (
                                <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                                  · {ev.veranstalter}
                                </span>
                              )}
                            </p>

                            {trainers.length > 0 && (
                              <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 truncate">
                                <span class="font-semibold">Pros:</span> {trainers.join(', ')}
                              </p>
                            )}

                            {isolatedConflictSummary && (
                              <p
                                data-conflict-notice="true"
                                class="inline-flex flex-wrap items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                              >
                                <svg
                                  class="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400"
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

                            {/* Mobil-kompakter Wochentag (Fallback, falls Datums-Spalte sehr schmal) */}
                            <span class="sr-only">
                              {dateBadge.dateText} {dateBadge.weekdayText}
                            </span>
                          </div>

                          {/* Rechter Block: Kompakte Aktionen */}
                          <div class="flex flex-wrap items-center gap-1.5 md:justify-end shrink-0 pl-0 md:pl-2">
                            {onToggleSaved &&
                              (() => {
                                const isSaved = Boolean(savedIdSet?.has(sourceEvent.id));
                                return (
                                  <button
                                    type="button"
                                    onClick={() => onToggleSaved(sourceEvent)}
                                    data-watchlist-toggle={sourceEvent.id}
                                    aria-pressed={isSaved}
                                    aria-label={
                                      isSaved
                                        ? pickPublic(
                                            {
                                              de: `„${sourceEvent.titel}“ von der Merkliste entfernen`,
                                              en: `Remove “${sourceEvent.titel}” from watchlist`,
                                              fr: `Retirer « ${sourceEvent.titel} » des favoris`,
                                              pl: `Usuń „${sourceEvent.titel}” z zapisanych`,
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
                                        ? pickPublic(
                                            {
                                              de: 'Von Merkliste entfernen',
                                              en: 'Remove from watchlist',
                                              fr: 'Retirer des favoris',
                                              pl: 'Usuń z zapisanych',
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
                                    class={`event-watchlist-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                                      isSaved
                                        ? 'bg-amber-500/15 dark:bg-amber-400/20 border-amber-500/50 text-amber-800 dark:text-amber-200'
                                        : 'bg-wcsNavy-50 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300'
                                    }`}
                                  >
                                    <span aria-hidden="true" class="leading-none">
                                      {isSaved ? '★' : '☆'}
                                    </span>
                                    <span>
                                      {isSaved
                                        ? pickPublic(
                                            {
                                              de: 'Gemerkt',
                                              en: 'Saved',
                                              fr: 'Enregistré',
                                              pl: 'Zapisano',
                                            },
                                            pubLocale,
                                          )
                                        : pickPublic(
                                            {
                                              de: 'Merken',
                                              en: 'Save',
                                              fr: 'Enregistrer',
                                              pl: 'Zapisz',
                                            },
                                            pubLocale,
                                          )}
                                    </span>
                                  </button>
                                );
                              })()}

                            {onFocusOnMap && (
                              <button
                                type="button"
                                onClick={() => onFocusOnMap(sourceEvent)}
                                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
                              >
                                <span>{t('common.mapShort', locale)}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) =>
                                onOpenCalendarMenu(ev, 'Timeline', e.currentTarget as HTMLElement)
                              }
                              class="calendar-menu-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
                            >
                              <span>{t('common.addToCalendar', locale)} ▾</span>
                            </button>

                            {links.website && (
                              <a
                                href={links.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                  trackUmamiEvent('Event-Link', {
                                    typ: 'website',
                                    bereich: 'Timeline',
                                    wsdc: wsdcFlag,
                                    pro: proFlag,
                                  })
                                }
                                class="inline-flex items-center px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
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
                                    bereich: 'Timeline',
                                    wsdc: wsdcFlag,
                                    pro: proFlag,
                                  })
                                }
                                class="inline-flex items-center px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
                              >
                                {getRegistrationLinkLabel(links.anmeldung, pubLocale)} ↗
                              </a>
                            )}

                            {detailPath && (
                              <a
                                href={detailPath}
                                onClick={() =>
                                  trackUmamiEvent('Event-Detailseite', {
                                    bereich: 'Timeline',
                                    wsdc: wsdcFlag,
                                    pro: proFlag,
                                  })
                                }
                                class="inline-flex items-center px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:bg-wcsPink-500/10 transition-colors"
                              >
                                {t('common.details', locale)} →
                              </a>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  };

                  const renderDateColumn = (
                    item: TimelineEventItem,
                    highlight: boolean,
                    extraTopClass = '',
                  ) => (
                    <div class={`py-3 text-right pr-0.5 min-w-0 ${extraTopClass}`}>
                      <div
                        class={`text-xs sm:text-[13px] font-extrabold leading-tight tabular-nums ${
                          highlight
                            ? 'text-wcsPink-600 dark:text-wcsPink-400'
                            : 'text-wcsNavy-900 dark:text-white'
                        }`}
                      >
                        {item.dateBadge.dateText}
                      </div>
                      {(item.dateBadge.weekdayText || item.city || item.countryCode) && (
                        <div class="mt-0.5 flex flex-wrap items-center justify-end gap-1 text-[11px] text-wcsNavy-600 dark:text-slate-300">
                          {item.dateBadge.weekdayText && (
                            <span class="font-medium text-wcsNavy-500 dark:text-slate-400">
                              {item.dateBadge.weekdayText}
                            </span>
                          )}
                          {item.city && (
                            <span class="truncate max-w-full font-medium hidden sm:inline">
                              · {item.city}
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

                  return blocks.map((block, blockIdx) => {
                    const prevEv =
                      blockIdx > 0 ? getLastEventOfBlock(blocks[blockIdx - 1]) : null;
                    const firstEvOfBlock =
                      block.kind === 'single' ? block.item.event : block.items[0].event;
                    const gapDays = prevEv ? getGapDaysBetweenEvents(prevEv, firstEvOfBlock) : null;
                    const isFirstBlockInMonth = blockIdx === 0;
                    const isLastBlockInMonth = blockIdx === blocks.length - 1;

                    if (block.kind === 'single') {
                      const isNext = monthIdx === 0 && isFirstBlockInMonth;
                      const visual = getTimelineEventVisual(block.item.event, locale);
                      const hasIsolatedConflict = Boolean(block.item.conflict);

                      return (
                        <div
                          key={block.item.instanceKey}
                          class="grid grid-cols-[88px_22px_1fr] sm:grid-cols-[136px_28px_1fr] gap-x-2 sm:gap-x-3 items-stretch"
                        >
                          {renderDateColumn(
                            block.item,
                            isNext,
                            gapDays !== null ? 'pt-7' : '',
                          )}
                          <div class="relative flex flex-col items-center" aria-hidden="true">
                            <div
                              class={`w-px flex-1 ${
                                isFirstBlockInMonth
                                  ? 'bg-transparent'
                                  : 'bg-wcsNavy-200 dark:bg-slate-700'
                              }`}
                            />
                            <div class="relative flex items-center justify-center shrink-0">
                              <div
                                class={`w-3.5 h-3.5 rounded-full border-2 ${
                                  isNext
                                    ? 'bg-wcsPink-500 border-wcsPink-500 ring-4 ring-wcsPink-500/20'
                                    : hasIsolatedConflict
                                      ? 'bg-white dark:bg-wcsNavy-900 border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/15'
                                      : `bg-white dark:bg-wcsNavy-900 ${visual.dotBorderClass}`
                                }`}
                              />
                              {hasIsolatedConflict && (
                                <span class="absolute left-full w-2 border-t border-dashed border-amber-500 dark:border-amber-400" />
                              )}
                            </div>
                            <div
                              class={`w-px flex-1 ${
                                isLastBlockInMonth
                                  ? 'bg-transparent'
                                  : 'bg-wcsNavy-200 dark:bg-slate-700'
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

                    // Conflict-Cluster (Alternative C: U-Bahn-Kapsel / Transfer-Balken + Tages-Pills)
                    const isoCounts = new Map<string, number>();
                    for (const item of block.items) {
                      const uniqueIsos = new Set(getEventDateSpan(item.event).slice(0, 5));
                      for (const iso of uniqueIsos) {
                        isoCounts.set(iso, (isoCounts.get(iso) || 0) + 1);
                      }
                    }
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
                        class="space-y-0"
                      >
                        {block.items.map((item, clusterIdx) => {
                          const isClusterFirst = clusterIdx === 0;
                          const isClusterLast = clusterIdx === block.items.length - 1;
                          const isNext = monthIdx === 0 && isFirstBlockInMonth && isClusterFirst;

                          return (
                            <div
                              key={item.instanceKey}
                              class="grid grid-cols-[88px_22px_1fr] sm:grid-cols-[136px_28px_1fr] gap-x-2 sm:gap-x-3 items-stretch"
                            >
                              {renderDateColumn(
                                item,
                                isNext,
                                isClusterFirst
                                  ? gapDays !== null
                                    ? 'pt-12'
                                    : 'pt-8'
                                  : '',
                              )}
                              <div class="relative flex flex-col items-center" aria-hidden="true">
                                {isClusterFirst ? (
                                  <div
                                    class={`w-px h-7 shrink-0 ${
                                      isFirstBlockInMonth
                                        ? 'bg-transparent'
                                        : 'bg-wcsNavy-200 dark:bg-slate-700'
                                    }`}
                                  />
                                ) : null}
                                <div
                                  class={`w-4 sm:w-[18px] flex-1 flex flex-col items-center justify-center bg-amber-500/15 dark:bg-amber-400/15 border-x border-amber-500/70 dark:border-amber-400/65 ${
                                    isClusterFirst ? 'rounded-t-full border-t' : ''
                                  } ${isClusterLast ? 'rounded-b-full border-b' : ''}`}
                                >
                                  <div
                                    class={`w-2.5 h-2.5 rounded-full border-2 shrink-0 ${
                                      isNext
                                        ? 'bg-wcsPink-500 border-wcsPink-500 ring-2 ring-wcsPink-500/25'
                                        : 'bg-white dark:bg-wcsNavy-900 border-amber-500 dark:border-amber-400'
                                    }`}
                                  />
                                </div>
                                {isClusterLast ? (
                                  <div
                                    class={`w-px h-3 shrink-0 ${
                                      isLastBlockInMonth
                                        ? 'bg-transparent'
                                        : 'bg-wcsNavy-200 dark:bg-slate-700'
                                    }`}
                                  />
                                ) : null}
                              </div>
                              <div class="py-1.5 min-w-0">
                                {isClusterFirst && renderGapLabel(gapDays)}
                                {isClusterFirst && (
                                  <div
                                    data-conflict-notice="true"
                                    class="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 px-0.5"
                                  >
                                    <span class="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                                      <svg
                                        class="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400"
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
                                            class={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                                              d.shared
                                                ? 'bg-amber-500/18 dark:bg-amber-400/18 text-amber-900 dark:text-amber-200 border-amber-500/40 dark:border-amber-400/35'
                                                : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 dark:text-slate-400 border-wcsNavy-200/80 dark:border-slate-700/70'
                                            }`}
                                          >
                                            {d.label}
                                          </span>
                                        ))}
                                      </span>
                                    )}
                                  </div>
                                )}
                                {renderCardContent(item, {
                                  inCluster: true,
                                  isNext,
                                  sharedIsoDates,
                                })}
                              </div>
                            </div>
                          );
                        })}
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
    </div>
  );
}
