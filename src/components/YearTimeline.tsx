import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { getEventLinks, getRegistrationLinkLabel } from '../lib/events.ts';
import { getCategoryLabel, getInklPartyLabel, isProEvent } from '../lib/filter.ts';
import { formatRadiusKm } from '../lib/geo.ts';
import { getCurrentLocale, getCurrentPublicLocale, pickPublic, t, type Locale } from '../lib/i18n.ts';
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

const CATEGORY_META: Record<
  EventCategory,
  { badgeClass: string; accentClass: string }
> = {
  party: {
    badgeClass: 'bg-wcsPink-500 text-white',
    accentClass: 'bg-wcsPink-500 dark:bg-wcsPink-500',
  },
  kurs: {
    badgeClass: 'bg-sky-500 text-white',
    accentClass: 'bg-sky-500 dark:bg-sky-500',
  },
  workshop: {
    badgeClass: 'bg-amber-500 text-white',
    accentClass: 'bg-amber-500 dark:bg-amber-500',
  },
  festival: {
    badgeClass: 'bg-indigo-600 text-white',
    accentClass: 'bg-indigo-600 dark:bg-indigo-500',
  },
  sonstiges: {
    badgeClass: 'bg-emerald-500 text-white',
    accentClass: 'bg-emerald-500 dark:bg-emerald-500',
  },
};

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
  accentClass: string;
} {
  if (ev.wsdc) {
    return {
      label: '★ WSDC',
      badgeClass: 'bg-violet-600 text-white',
      accentClass: 'bg-violet-600 dark:bg-violet-500',
    };
  }
  if (isProEvent(ev)) {
    return {
      label: t('card.badge.pro', locale),
      badgeClass: 'bg-teal-600 text-white',
      accentClass: 'bg-teal-600 dark:bg-teal-500',
    };
  }
  const style = CATEGORY_META[ev.kategorie] ?? CATEGORY_META.sonstiges;
  return {
    ...style,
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
            {slicedTimeline.months.map(({ group, blocks, renderedCount }) => (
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

              {/* Event-Zeilen & Überschneidungs-Cluster im Monat */}
              <div class="space-y-2.5">
                {(() => {
                  const renderEventRow = (item: TimelineEventItem, inCluster: boolean) => {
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
                        class="relative overflow-hidden rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/95 border border-wcsNavy-200 dark:border-slate-700/80 pl-4 pr-3.5 sm:pl-[19px] sm:pr-4 py-3 shadow-xs hover:border-wcsPink-500/40 transition-colors"
                      >
                        <span
                          aria-hidden="true"
                          class={`pointer-events-none absolute inset-y-0 left-0 w-1 ${visual.accentClass}`}
                        />
                        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          {/* Linker Block: Datum + Inhalt */}
                          <div class="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                            {/* Datums-Spalte */}
                            <div class="shrink-0 w-24 sm:w-28 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900/90 border border-wcsNavy-200/80 dark:border-slate-700/70 px-2.5 py-1.5 text-center">
                              <div class="text-xs sm:text-[13px] font-extrabold text-wcsNavy-900 dark:text-white leading-tight tabular-nums">
                                {dateBadge.dateText}
                              </div>
                              {dateBadge.weekdayText && (
                                <div class="text-[10px] font-semibold text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                                  {dateBadge.weekdayText}
                                </div>
                              )}
                            </div>

                            {/* Titel, Ort, Badges */}
                            <div class="min-w-0 flex-1 space-y-1">
                              <div class="flex flex-wrap items-center gap-1.5">
                                <span
                                  class={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 whitespace-nowrap ${visual.badgeClass}`}
                                >
                                  {visual.label}
                                </span>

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

                                <span
                                  class="inline-flex items-center gap-1 text-xs font-semibold text-wcsNavy-700 dark:text-slate-200"
                                  title={showCountryFlags ? countryName : undefined}
                                >
                                  {showCountryFlags && (
                                    <span aria-hidden="true">{countryFlag}</span>
                                  )}
                                  <span>{city}</span>
                                  {ev.distanceKm !== null && ev.distanceKm > 0 && (
                                    <span class="text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
                                      · ~{formatRadiusKm(ev.distanceKm)}
                                    </span>
                                  )}
                                </span>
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

                              {trainers.length > 0 && (
                                <p class="text-[11px] text-wcsNavy-600 dark:text-slate-400 truncate">
                                  <span class="font-semibold">Pros:</span> {trainers.join(', ')}
                                </p>
                              )}

                              {isolatedConflictSummary && (
                                <p
                                  data-conflict-notice="true"
                                  class="inline-flex flex-wrap items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                                >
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
                            </div>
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
                                        : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300'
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
                                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
                              >
                                <span>{t('common.mapShort', locale)}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) =>
                                onOpenCalendarMenu(ev, 'Timeline', e.currentTarget as HTMLElement)
                              }
                              class="calendar-menu-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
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

                  return blocks.map((block) => {
                    if (block.kind === 'single') {
                      return renderEventRow(block.item, false);
                    }
                    return (
                      <div
                        key={`cluster-${block.key}`}
                        data-timeline-conflict-cluster="true"
                        class="rounded-2xl bg-amber-500/[0.06] dark:bg-amber-400/[0.07] border border-amber-500/35 dark:border-amber-400/30 p-2 sm:p-2.5 space-y-2"
                      >
                        <div
                          data-conflict-notice="true"
                          class="flex items-center justify-end px-1 pt-0.5"
                        >
                          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 dark:bg-amber-400/15 text-amber-900 dark:text-amber-200 border border-amber-500/30 dark:border-amber-400/25">
                            <span>
                              {block.totalCount && block.totalCount > block.items.length
                                ? pickPublic(
                                    {
                                      de: `${block.items.length} von ${block.totalCount} konkurrierenden Terminen · ${block.sameWeekend ? 'selbes Wochenende' : 'selber Tag'}`,
                                      en: `${block.items.length} of ${block.totalCount} overlapping events · ${block.sameWeekend ? 'same weekend' : 'same day'}`,
                                      fr: `${block.items.length} sur ${block.totalCount} chevauchements · ${block.sameWeekend ? 'même week-end' : 'même jour'}`,
                                      pl: `${block.items.length} z ${block.totalCount} nakładających się wydarzeń · ${block.sameWeekend ? 'ten sam weekend' : 'ten sam dzień'}`,
                                    },
                                    pubLocale,
                                  )
                                : pickPublic(
                                    {
                                      de: `${block.items.length} konkurrierende Termine · ${block.sameWeekend ? 'selbes Wochenende' : 'selber Tag'}`,
                                      en: `${block.items.length} overlapping events · ${block.sameWeekend ? 'same weekend' : 'same day'}`,
                                      fr: `${block.items.length} événements simultanés · ${block.sameWeekend ? 'même week-end' : 'même jour'}`,
                                      pl: `${block.items.length} nakładających się wydarzeń · ${block.sameWeekend ? 'ten sam weekend' : 'ten sam dzień'}`,
                                    },
                                    pubLocale,
                                  )}
                            </span>
                          </span>
                        </div>
                        <div class="space-y-2">
                          {block.items.map((item) => renderEventRow(item, true))}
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
    </div>
  );
}
