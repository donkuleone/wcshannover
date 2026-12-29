import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  RADIUS_OPTIONS,
  buildCityOptions,
  getClubOptions,
  getProWorkshopCount,
  getRadiusCount,
  getWsdcRegionCounts,
  type CategoryFilter,
  type FilterState,
  type ProWorkshopMode,
  type WsdcMode,
} from '../lib/filter.ts';
import { formatRadiusKm } from '../lib/geo.ts';
import type { WcsEvent, WsdcRegion } from '../lib/types.ts';
import { CalendarSubscribeModal } from './CalendarSubscribeModal.tsx';

interface EventsFilterBarProps {
  events: readonly WcsEvent[];
  filteredEvents: readonly WcsEvent[];
  state: FilterState;
  loading: boolean;
  onUpdateState: (patch: Partial<FilterState>) => void;
  onResetFilters: () => void;
  onOpenSubmitModal?: () => void;
  onOpenSubscribeModal?: () => void;
  hideOrganizersLink?: boolean;
}

const CATEGORY_TABS: ReadonlyArray<{
  key: CategoryFilter;
  label: string;
  activeClass: string;
  dotClass?: string;
}> = [
  {
    key: 'all',
    label: 'Alle Kategorien',
    activeClass: 'bg-wcsNavy-900 dark:bg-slate-100 text-white dark:text-wcsNavy-950 shadow-sm',
  },
  {
    key: 'party',
    label: 'Partys',
    activeClass: 'bg-cat-party text-white shadow-sm',
    dotClass: 'bg-cat-party',
  },
  {
    key: 'kurs',
    label: 'Kurse',
    activeClass: 'bg-sky-500 text-white shadow-sm',
    dotClass: 'bg-sky-500',
  },
  {
    key: 'workshop',
    label: 'Workshops',
    activeClass: 'bg-amber-500 text-white shadow-sm',
    dotClass: 'bg-amber-500',
  },
  {
    key: 'sonstiges',
    label: 'Sonstiges',
    activeClass: 'bg-slate-500 text-white shadow-sm',
    dotClass: 'bg-slate-500',
  },
];

const WSDC_MODES: ReadonlyArray<{ key: WsdcMode; label: string }> = [
  { key: 'off', label: 'Aus' },
  { key: 'include', label: '+ Einblenden' },
  { key: 'only', label: 'Nur WSDC' },
];

const PRO_WORKSHOP_MODES: ReadonlyArray<{ key: ProWorkshopMode; label: string }> = [
  { key: 'off', label: 'Aus' },
  { key: 'include', label: '+ Einblenden' },
  { key: 'only', label: 'Nur Pro' },
];

const WSDC_REGIONS: ReadonlyArray<{ key: WsdcRegion; label: string }> = [
  { key: 'de', label: 'DE' },
  { key: 'dach', label: 'DACH' },
  { key: 'eu', label: 'Europa' },
  { key: 'all', label: 'Alle' },
];

export function EventsFilterBar({
  events,
  state,
  loading,
  onUpdateState,
  onResetFilters,
  onOpenSubmitModal,
  onOpenSubscribeModal,
  hideOrganizersLink = false,
}: EventsFilterBarProps) {
  const [noticeExpanded, setNoticeExpanded] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [wsdcCitiesExpanded, setWsdcCitiesExpanded] = useState(false);
  const [proCitiesExpanded, setProCitiesExpanded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [openInfo, setOpenInfo] = useState<'wsdc' | 'pro' | null>(null);
  const [subscribeModalOpen, setSubscribeModalOpen] = useState(false);
  const searchTrackTimer = useRef<number | null>(null);
  const wsdcControlRef = useRef<HTMLDivElement | null>(null);
  const proControlRef = useRef<HTMLDivElement | null>(null);

  const isWsdcOnly = state.wsdcMode === 'only';
  const isProOnly = state.proWorkshopMode === 'only';
  const isSpecialOnly = isWsdcOnly || isProOnly;
  const activeCityKey = isWsdcOnly
    ? state.wsdcCity
    : isProOnly
      ? state.proWorkshopCity
      : state.city;
  const cityOptions = buildCityOptions(events, state);
  const wsdcCounts = getWsdcRegionCounts(events);
  const proWorkshopCount = getProWorkshopCount(events);
  const clubOptions = getClubOptions(events, state);

  const extraFilterCount =
    (state.maxRadius !== null ? 1 : 0) +
    (state.club !== 'all' ? 1 : 0) +
    (state.search.trim() ? 1 : 0);

  useEffect(() => {
    return () => {
      if (searchTrackTimer.current !== null) window.clearTimeout(searchTrackTimer.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!openInfo) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      const activeContainer =
        openInfo === 'wsdc' ? wsdcControlRef.current : proControlRef.current;
      if (activeContainer && target && !activeContainer.contains(target)) {
        setOpenInfo(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenInfo(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openInfo]);

  const handleSearchInput = (value: string) => {
    onUpdateState({ search: value });
    if (searchTrackTimer.current !== null) window.clearTimeout(searchTrackTimer.current);
    const trimmed = value.trim();
    if (trimmed.length >= 2) {
      searchTrackTimer.current = window.setTimeout(() => {
        trackUmamiEvent('Filter: Suche', { suchbegriff: trimmed });
      }, 900);
    }
  };

  const handleSelectCity = (cityKey: string, quelle: 'Pill' | 'Dropdown') => {
    trackUmamiEvent('Filter: Stadt', { stadt: cityKey, quelle });
    if (isWsdcOnly) {
      onUpdateState({ wsdcCity: cityKey });
    } else if (isProOnly) {
      onUpdateState({ proWorkshopCity: cityKey });
    } else {
      onUpdateState({ city: cityKey });
    }
  };

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      trackUmamiEvent('Filter-Link kopieren', {
        modus: isProOnly ? 'pro-only' : state.wsdcMode,
      });
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  // In Nur WSDC / Nur DE ab > 12 Orten einklappbar, ausgewählter Ort bleibt sichtbar
  const shouldCollapseWsdcCities = isWsdcOnly && cityOptions.length > 12 && !wsdcCitiesExpanded;
  const shouldCollapseProCities = isProOnly && cityOptions.length > 12 && !proCitiesExpanded;
  const visibleCityOptions =
    shouldCollapseWsdcCities || shouldCollapseProCities
      ? cityOptions.filter((opt, idx) => idx < 12 || opt.key === activeCityKey)
      : cityOptions;

  const allCitiesLabel = isWsdcOnly
    ? 'Alle WSDC-Orte'
    : isProOnly
      ? 'Alle Pro-Orte'
      : 'Alle Städte';

  return (
    <div class="space-y-4">
      {/* Kopfzeile + Aktionen (Link kopieren) */}
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
            Live-Kalender &amp; Event-Karte
          </span>
          <h2 class="text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white">
            Veranstaltungen &amp; Kurse
          </h2>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="open-calendar-subscribe-btn"
            onClick={() => {
              trackUmamiEvent('Kalender: Abo-Modal', { position: 'Aktionsleiste' });
              if (onOpenSubscribeModal) {
                onOpenSubscribeModal();
              } else {
                setSubscribeModalOpen(true);
              }
            }}
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsPink-500/45 dark:border-wcsPink-500/40 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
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
            <span>Kalender abonnieren</span>
          </button>

          {!hideOrganizersLink && (
            <a
              href="/veranstalter/"
              id="open-organizers-link"
              onClick={() =>
                trackUmamiEvent('Anbieter-Vergleich', { position: 'Aktionsleiste' })
              }
              class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
            >
              <span>Anbieter &amp; Konditionen →</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleCopyShareUrl}
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 transition-colors cursor-pointer"
          >
            <span>{copiedLink ? '✓ Link kopiert' : 'Filter-Link kopieren'}</span>
          </button>
        </div>
      </div>

      {/* Hinweisbox (Mobil kompakt aufklappbar, ab sm: vollständig inline, mit Pink-Akzentbalken) */}
      <div class="rounded-2xl bg-wcsNavy-150/85 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 border-l-4 border-l-wcsPink-500 dark:border-l-wcsPink-500 px-3.5 sm:px-4 py-3 sm:py-3.5 flex items-start gap-2.5 sm:gap-3">
        <svg
          class="w-5 h-5 text-wcsPink-500 shrink-0 mt-0.5"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
          />
        </svg>
        <div class="min-w-0 flex-1 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
          <p>
            <strong class="font-semibold text-wcsNavy-900 dark:text-white">Hinweis:</strong>{' '}
            Termine werden{' '}
            <strong class="font-semibold text-wcsNavy-900 dark:text-white">
              automatisiert
            </strong>{' '}
            aus öffentlichen Quellen (Vereine, Tanzschulen, Facebook) erfasst.
            <span
              id="content-notice-details"
              class={noticeExpanded ? 'block mt-1.5 sm:mt-0 sm:inline' : 'hidden sm:inline'}
            >
              {' '}
              Stimmt eine Angabe nicht, liegt das meist an der Originalquelle. Fehlende Termine oder
              Korrekturen kannst du vorab über{' '}
              <button
                type="button"
                id="open-submit-modal-notice"
                onClick={() => {
                  trackUmamiEvent('Veranstaltung melden öffnen', { position: 'Hinweisbox' });
                  onOpenSubmitModal?.();
                }}
                class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 underline hover:no-underline cursor-pointer"
              >
                „Veranstaltung melden“
              </button>{' '}
              einreichen – noch besser ist die Pflege direkt an der Quelle, damit alles automatisch
              aktuell bleibt.
            </span>
          </p>
          <button
            type="button"
            id="toggle-content-notice-btn"
            aria-expanded={noticeExpanded}
            aria-controls="content-notice-details"
            onClick={() => setNoticeExpanded((open) => !open)}
            class="sm:hidden mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 cursor-pointer"
          >
            {noticeExpanded ? 'Weniger anzeigen' : 'Mehr Infos & Korrekturen'}
          </button>
        </div>
      </div>

      {/* Haupt-Filterkarte */}
      <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-4 sm:p-5 space-y-4">
        {/* Zeile 1: Kategorie-Tabs + überregionale 3-Stufen-Steuerungen (WSDC & DE-Pro-Workshops) */}
        <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div
            class={`flex flex-wrap items-center gap-1.5 ${isSpecialOnly ? 'opacity-50 pointer-events-none' : ''}`}
            aria-disabled={isSpecialOnly}
          >
            {CATEGORY_TABS.map((tab) => {
              const active = state.category === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    trackUmamiEvent('Filter: Kategorie', { kategorie: tab.key });
                    onUpdateState({ category: tab.key });
                  }}
                  class={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? tab.activeClass
                      : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-200 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                  }`}
                >
                  {tab.dotClass && (
                    <span
                      class={`w-2 h-2 rounded-full shrink-0 ${active ? 'bg-white' : tab.dotClass}`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div class="flex flex-wrap items-start gap-2">
            {/* 3-Stufen WSDC-Steuerung (inkl. integriertem Raum-Filter & Info-Popover) */}
            <div
              ref={wsdcControlRef}
              id="wsdc-mode-control"
              data-mode={state.wsdcMode}
              class={`relative inline-flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 p-1 rounded-2xl border max-w-full transition-colors ${
                state.wsdcMode !== 'off'
                  ? 'bg-violet-500/10 dark:bg-violet-500/15 border-violet-400/50 dark:border-violet-500/50'
                  : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700'
              }`}
            >
              <div class="inline-flex flex-wrap items-center gap-1">
                <span class="inline-flex items-center gap-1 pl-2 pr-0.5 text-[11px] font-extrabold text-violet-700 dark:text-violet-300">
                  <span>★ WSDC</span>
                  <button
                    type="button"
                    id="wsdc-info-btn"
                    aria-label="Infos zum WSDC-Filter"
                    aria-expanded={openInfo === 'wsdc'}
                    aria-controls="wsdc-info-popover"
                    onClick={() => setOpenInfo((cur) => (cur === 'wsdc' ? null : 'wsdc'))}
                    class={`inline-flex items-center justify-center w-4 h-4 rounded-full transition-colors cursor-pointer ${
                      openInfo === 'wsdc'
                        ? 'bg-violet-600 text-white'
                        : 'text-violet-600/80 dark:text-violet-300/80 hover:bg-violet-500/15 hover:text-violet-800 dark:hover:text-violet-100'
                    }`}
                  >
                    <svg
                      class="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
                      />
                    </svg>
                  </button>
                </span>
                {WSDC_MODES.map((m) => {
                  const active = state.wsdcMode === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        trackUmamiEvent('WSDC-Filter', { modus: m.key });
                        onUpdateState({
                          wsdcMode: m.key,
                          ...(m.key === 'only' ? { proWorkshopMode: 'off' } : {}),
                        });
                      }}
                      class={`px-2 sm:px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? m.key === 'off'
                            ? 'bg-wcsNavy-200 dark:bg-slate-700 text-wcsNavy-700 dark:text-slate-200'
                            : 'bg-violet-600 text-white shadow-sm'
                          : 'text-wcsNavy-700 dark:text-slate-300 hover:text-violet-700 dark:hover:text-violet-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Integrierter WSDC-Raum-Filter (DE / DACH / Europa) bei aktivem WSDC-Modus */}
              {state.wsdcMode !== 'off' && (
                <div
                  id="wsdc-region-control"
                  class="inline-flex flex-wrap items-center gap-1 pt-1 mt-0.5 border-t border-violet-300/50 dark:border-violet-600/50 sm:pt-0 sm:mt-0 sm:border-t-0 sm:border-l sm:pl-1.5 sm:ml-0.5"
                >
                  <span class="sm:hidden pl-2 pr-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700/80 dark:text-violet-300/80">
                    Raum:
                  </span>
                  {WSDC_REGIONS.map((r) => {
                    const active = state.wsdcRegion === r.key;
                    return (
                      <button
                        key={r.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          trackUmamiEvent('WSDC-Raum', { raum: r.key, modus: state.wsdcMode });
                          onUpdateState({ wsdcRegion: r.key, wsdcCity: 'all' });
                        }}
                        class={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-violet-600 text-white shadow-sm'
                            : 'text-violet-800 dark:text-violet-200 hover:bg-violet-500/15'
                        }`}
                      >
                        {r.label} ({wsdcCounts[r.key]})
                      </button>
                    );
                  })}
                </div>
              )}

              {openInfo === 'wsdc' && (
                <div
                  id="wsdc-info-popover"
                  role="dialog"
                  aria-label="Infos zum WSDC-Filter"
                  class="absolute left-0 xl:left-auto xl:right-0 top-full mt-1.5 z-40 w-[min(19rem,calc(100vw-3rem))] rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-violet-400/50 dark:border-violet-500/50 shadow-lg p-3 text-xs text-wcsNavy-700 dark:text-slate-200 space-y-1.5 leading-relaxed"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-extrabold text-violet-700 dark:text-violet-300">
                      ★ WSDC-Festivals
                    </span>
                    <button
                      type="button"
                      aria-label="Info schließen"
                      onClick={() => setOpenInfo(null)}
                      class="text-wcsNavy-500 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white font-bold px-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <p>Offizielle World Swing Dance Council Events in DE, DACH &amp; Europa.</p>
                  <ul class="space-y-1 text-[11px]">
                    <li>
                      <strong class="text-wcsNavy-900 dark:text-white">+ Einblenden:</strong>{' '}
                      Ergänzt deine Auswahl als Planungs-Overlay (unabhängig von Stadt &amp;
                      Kategorie).
                    </li>
                    <li>
                      <strong class="text-wcsNavy-900 dark:text-white">Nur WSDC:</strong> Zeigt
                      nur WSDC-Festivals (Kategoriefilter pausiert, Umkreis bleibt aktiv).
                    </li>
                  </ul>
                </div>
              )}
            </div>

            {/* 3-Stufen Pro-Events-Steuerung (WSDC Advanced/All-Star/Champion – regional & DE-weit) */}
            <div
              ref={proControlRef}
              id="pro-workshop-mode-control"
              data-mode={state.proWorkshopMode}
              title="Pro-Events mit Gast-Trainer:innen (WSDC Advanced/All-Star/Champion – regional & deutschlandweit)"
              class={`relative inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl border max-w-full transition-colors ${
                state.proWorkshopMode !== 'off'
                  ? 'bg-teal-500/10 dark:bg-teal-500/15 border-teal-500/50 dark:border-teal-500/50'
                  : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700'
              }`}
            >
              <span class="inline-flex items-center gap-1 pl-2 pr-0.5 text-[11px] font-extrabold text-teal-700 dark:text-teal-300">
                <span>
                  ★ Pro{!loading && proWorkshopCount > 0 ? ` (${proWorkshopCount})` : ''}
                </span>
                <button
                  type="button"
                  id="pro-info-btn"
                  aria-label="Infos zum Pro-Events-Filter"
                  aria-expanded={openInfo === 'pro'}
                  aria-controls="pro-info-popover"
                  onClick={() => setOpenInfo((cur) => (cur === 'pro' ? null : 'pro'))}
                  class={`inline-flex items-center justify-center w-4 h-4 rounded-full transition-colors cursor-pointer ${
                    openInfo === 'pro'
                      ? 'bg-teal-600 text-white'
                      : 'text-teal-600/80 dark:text-teal-300/80 hover:bg-teal-500/15 hover:text-teal-800 dark:hover:text-teal-100'
                  }`}
                >
                  <svg
                    class="w-3.5 h-3.5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
                    />
                  </svg>
                </button>
              </span>
              {PRO_WORKSHOP_MODES.map((m) => {
                const active = state.proWorkshopMode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      trackUmamiEvent('DE-Workshops-Filter', { modus: m.key });
                      onUpdateState({
                        proWorkshopMode: m.key,
                        ...(m.key === 'only' ? { wsdcMode: 'off' } : {}),
                      });
                    }}
                    class={`px-2 sm:px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? m.key === 'off'
                          ? 'bg-wcsNavy-200 dark:bg-slate-700 text-wcsNavy-700 dark:text-slate-200'
                          : 'bg-teal-600 text-white shadow-sm'
                        : 'text-wcsNavy-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}

              {openInfo === 'pro' && (
                <div
                  id="pro-info-popover"
                  role="dialog"
                  aria-label="Infos zum Pro-Events-Filter"
                  class="absolute left-0 xl:left-auto xl:right-0 top-full mt-1.5 z-40 w-[min(19rem,calc(100vw-3rem))] rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-teal-500/50 dark:border-teal-500/50 shadow-lg p-3 text-xs text-wcsNavy-700 dark:text-slate-200 space-y-1.5 leading-relaxed"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-extrabold text-teal-700 dark:text-teal-300">
                      ★ Pro-Events ({proWorkshopCount} aktiv)
                    </span>
                    <button
                      type="button"
                      aria-label="Info schließen"
                      onClick={() => setOpenInfo(null)}
                      class="text-wcsNavy-500 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white font-bold px-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <p>
                    Workshops &amp; Intensives mit Gast-Trainer:innen (WSDC Advanced, All-Star oder
                    Champion) – regional &amp; deutschlandweit.
                  </p>
                  <ul class="space-y-1 text-[11px]">
                    <li>
                      <strong class="text-wcsNavy-900 dark:text-white">+ Einblenden:</strong>{' '}
                      Ergänzt deine Auswahl als Planungs-Overlay (unabhängig von Stadt &amp;
                      Kategorie).
                    </li>
                    <li>
                      <strong class="text-wcsNavy-900 dark:text-white">Nur Pro:</strong> Zeigt alle
                      Pro-Events regional &amp; DE-weit (Kategoriefilter pausiert, Umkreis bleibt
                      aktiv).
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Zeile 2: Städte-Filter (Mobil Dropdown + Desktop Pills) */}
        <div class="space-y-2">
          {/* Mobil (< sm): kompaktes Dropdown + Mehr-Filter-Button */}
          <div class="flex sm:hidden items-center gap-2">
            <select
              aria-label={
                isWsdcOnly
                  ? 'WSDC-Ort wählen'
                  : isProOnly
                    ? 'Pro-Event-Ort wählen'
                    : 'Stadt wählen'
              }
              value={activeCityKey}
              onChange={(e) =>
                handleSelectCity((e.target as HTMLSelectElement).value, 'Dropdown')
              }
              class={`flex-1 min-w-0 px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border text-wcsNavy-900 dark:text-slate-100 ${
                isWsdcOnly
                  ? 'border-violet-400/70 dark:border-violet-600'
                  : isProOnly
                    ? 'border-teal-500/70 dark:border-teal-600'
                    : 'border-wcsNavy-200 dark:border-slate-700'
              }`}
            >
              <option value="all">
                {allCitiesLabel} ({cityOptions.reduce((sum, c) => sum + c.count, 0)})
              </option>
              {cityOptions.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label} ({c.count})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMobileMoreOpen((o) => !o)}
              class="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 cursor-pointer"
            >
              <span>Mehr Filter</span>
              {extraFilterCount > 0 && (
                <span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-wcsPink-500 text-white text-[10px]">
                  {extraFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Desktop/Tablet (sm+): Städte-Pills */}
          <div class="hidden sm:flex flex-wrap items-center gap-1.5">
            {loading ? (
              <span class="text-xs text-wcsNavy-500 dark:text-slate-400">Lade...</span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectCity('all', 'Pill')}
                  class={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    activeCityKey === 'all'
                      ? isWsdcOnly
                        ? 'bg-violet-600 text-white shadow-sm'
                        : isProOnly
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'bg-wcsNavy-800 dark:bg-white text-white dark:text-wcsNavy-950 shadow-sm'
                      : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                  }`}
                >
                  {allCitiesLabel} ({cityOptions.reduce((sum, c) => sum + c.count, 0)})
                </button>

                {visibleCityOptions.map((c) => {
                  const active = activeCityKey === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => handleSelectCity(c.key, 'Pill')}
                      class={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? isWsdcOnly
                            ? 'bg-violet-600 text-white shadow-sm'
                            : isProOnly
                              ? 'bg-teal-600 text-white shadow-sm'
                              : 'bg-wcsPink-500 text-white shadow-sm'
                          : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                      }`}
                    >
                      {c.label} <span class="opacity-75">({c.count})</span>
                    </button>
                  );
                })}

                {isWsdcOnly && cityOptions.length > 12 && (
                  <button
                    type="button"
                    id="toggle-wsdc-cities-btn"
                    onClick={() => {
                      trackUmamiEvent('Filter: Weitere Orte', {
                        bereich: 'wsdc',
                        aktion: wsdcCitiesExpanded ? 'einklappen' : 'ausklappen',
                      });
                      setWsdcCitiesExpanded((e) => !e);
                    }}
                    class="px-3 py-1 rounded-full text-xs font-bold text-violet-700 dark:text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 cursor-pointer"
                  >
                    {wsdcCitiesExpanded
                      ? 'Weniger Orte anzeigen'
                      : `+ ${cityOptions.length - 12} weitere Orte`}
                  </button>
                )}

                {isProOnly && cityOptions.length > 12 && (
                  <button
                    type="button"
                    id="toggle-pro-cities-btn"
                    onClick={() => {
                      trackUmamiEvent('Filter: Weitere Orte', {
                        bereich: 'de-pro',
                        aktion: proCitiesExpanded ? 'einklappen' : 'ausklappen',
                      });
                      setProCitiesExpanded((e) => !e);
                    }}
                    class="px-3 py-1 rounded-full text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-500/10 hover:bg-teal-500/20 cursor-pointer"
                  >
                    {proCitiesExpanded
                      ? 'Weniger Orte anzeigen'
                      : `+ ${cityOptions.length - 12} weitere Orte`}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Zeile 3: Umkreis, Verein, Suche & Zurücksetzen (Mobil in „Mehr Filter“ einklappbar) */}
        <div
          class={`${mobileMoreOpen ? 'grid' : 'hidden sm:grid'} grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70`}
        >
          {/* Umkreis ab Hannover (auch in Nur WSDC und Nur DE voll aktiv!) */}
          <div class="sm:col-span-3">
            <select
              id="radius-filter"
              aria-label={ACTIVE_BRAND.id === 'sugarpush' ? 'Umkreis' : 'Umkreis ab Hannover'}
              value={state.maxRadius === null ? '' : String(state.maxRadius)}
              onChange={(e) => {
                const raw = (e.target as HTMLSelectElement).value;
                const nextRadius = raw === '' ? null : Number(raw);
                trackUmamiEvent('Filter: Umkreis', {
                  umkreis: nextRadius === null ? 'alle' : `${nextRadius} km`,
                  modus: isProOnly ? 'pro-only' : state.wsdcMode,
                });
                onUpdateState({
                  maxRadius: nextRadius,
                  ...(nextRadius !== null && !isSpecialOnly ? { city: 'all' } : {}),
                });
              }}
              class={`w-full px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border text-wcsNavy-900 dark:text-slate-100 focus:outline-none ${
                isWsdcOnly
                  ? 'border-violet-400/70 dark:border-violet-600 focus:border-violet-500'
                  : isProOnly
                    ? 'border-teal-500/70 dark:border-teal-600 focus:border-teal-500'
                    : 'border-wcsNavy-200 dark:border-slate-700 focus:border-wcsPink-500'
              }`}
            >
              <option value="">
                Alle Entfernungen ({getRadiusCount(events, state, null)})
              </option>
              {RADIUS_OPTIONS.map((km) => (
                <option key={km} value={String(km)}>
                  {km === 0
                    ? ACTIVE_BRAND.id === 'sugarpush'
                      ? 'Nur vor Ort (0 km)'
                      : 'Nur Hannover (0 km)'
                    : ACTIVE_BRAND.id === 'sugarpush'
                      ? `Bis ${formatRadiusKm(km)}`
                      : `Bis ${formatRadiusKm(km)} ab Hannover`} (
                  {getRadiusCount(events, state, km)})
                </option>
              ))}
            </select>
          </div>

          {/* Verein / Veranstalter */}
          <div class="sm:col-span-3">
            <select
              id="club-filter"
              aria-label="Verein oder Veranstalter"
              value={state.club}
              onChange={(e) => {
                const val = (e.target as HTMLSelectElement).value;
                trackUmamiEvent('Filter: Verein', { verein: val });
                onUpdateState({ club: val });
              }}
              class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
            >
              <option value="all">Alle Vereine &amp; Veranstalter</option>
              {clubOptions.map((club) => (
                <option key={club} value={club}>
                  {club}
                </option>
              ))}
            </select>
          </div>

          {/* Suche */}
          <div class="sm:col-span-4">
            <input
              type="search"
              id="search-filter"
              value={state.search}
              onInput={(e) => handleSearchInput((e.target as HTMLInputElement).value)}
              placeholder="Suchen nach Titel, Ort, Verein..."
              class="w-full px-3.5 py-2 rounded-xl text-xs font-medium bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 placeholder-wcsNavy-500/70 dark:placeholder-slate-400 focus:outline-none focus:border-wcsPink-500"
            />
          </div>

          {/* Filter zurücksetzen */}
          <div class="sm:col-span-2">
            <button
              type="button"
              onClick={() => {
                trackUmamiEvent('Filter: Zurücksetzen');
                onResetFilters();
              }}
              class="w-full px-3 py-2 rounded-xl text-xs font-bold bg-wcsNavy-150/80 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors cursor-pointer"
            >
              Zurücksetzen
            </button>
          </div>
        </div>
      </div>

      {!onOpenSubscribeModal && (
        <CalendarSubscribeModal
          open={subscribeModalOpen}
          onClose={() => setSubscribeModalOpen(false)}
          events={events}
        />
      )}
    </div>
  );
}
