import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { formatCityDisplayName } from '../lib/geo.ts';
import { getBcp47Locale, pickPublic, type PublicLocale } from '../lib/i18n.ts';
import type { WcsEvent } from '../lib/types.ts';

interface BoardEventComboboxProps {
  events: WcsEvent[];
  selectedEvent: WcsEvent | undefined;
  onSelect: (eventId: string) => void;
  postCounts: Map<string, number>;
  locale: PublicLocale;
  inputId?: string;
}

const DEFAULT_VISIBLE = 10;
const SEARCH_VISIBLE = 15;

function formatShortDate(iso: string, locale: PublicLocale): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(getBcp47Locale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatPickerLocation(ev: Pick<WcsEvent, 'region' | 'regionLabel' | 'countryCode'>): string {
  const city = formatCityDisplayName(ev.region, ev.regionLabel);
  return [city, ev.countryCode].filter(Boolean).join(', ');
}

function buildSearchHaystack(ev: WcsEvent, locale: PublicLocale): string {
  const shortDe = formatShortDate(ev.datum, 'de');
  const shortEn = formatShortDate(ev.datum, 'en');
  const longMonth = /^\d{4}-\d{2}-\d{2}$/.test(ev.datum)
    ? new Date(Date.UTC(+ev.datum.slice(0, 4), +ev.datum.slice(5, 7) - 1, +ev.datum.slice(8, 10))).toLocaleDateString(
        getBcp47Locale(locale),
        { month: 'long', timeZone: 'UTC' },
      )
    : '';
  return [
    ev.titel,
    formatCityDisplayName(ev.region, ev.regionLabel),
    ev.ort,
    ev.veranstalter,
    ev.countryCode,
    ev.datum,
    shortDe,
    shortEn,
    longMonth,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function BoardEventCombobox({
  events,
  selectedEvent,
  onSelect,
  postCounts,
  locale,
  inputId = 'board-event-search',
}: BoardEventComboboxProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = `${inputId}-listbox`;

  const indexedEvents = useMemo(
    () =>
      events.map((ev) => ({
        ev,
        haystack: buildSearchHaystack(ev, locale),
        dateLabel: formatShortDate(ev.datum, locale),
        locationLabel: formatPickerLocation(ev),
        count: postCounts.get(ev.id) ?? 0,
      })),
    [events, locale, postCounts],
  );

  const tokens = useMemo(() => query.trim().toLowerCase().split(/\s+/).filter(Boolean), [query]);

  const { visible, remaining } = useMemo(() => {
    if (tokens.length === 0) {
      return {
        visible: indexedEvents.slice(0, DEFAULT_VISIBLE),
        remaining: Math.max(0, indexedEvents.length - DEFAULT_VISIBLE),
      };
    }
    const matches = indexedEvents.filter((item) => tokens.every((t) => item.haystack.includes(t)));
    return {
      visible: matches.slice(0, SEARCH_VISIBLE),
      remaining: Math.max(0, matches.length - SEARCH_VISIBLE),
    };
  }, [indexedEvents, tokens]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [query, open]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const choose = (ev: WcsEvent) => {
    onSelect(ev.id);
    setQuery('');
    setOpen(false);
    setActiveIndex(-1);
  };

  const clear = () => {
    onSelect('');
    setQuery('');
    setOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(visible.length > 0 ? 0 : -1);
        return;
      }
      if (visible.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % visible.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open || visible.length === 0) return;
      setActiveIndex((prev) => (prev <= 0 ? visible.length - 1 : prev - 1));
      return;
    }
    if (e.key === 'Enter' && open && visible.length > 0) {
      e.preventDefault();
      const idx = activeIndex >= 0 && activeIndex < visible.length ? activeIndex : 0;
      choose(visible[idx].ev);
    }
  };

  const formatCountBadge = (count: number) =>
    count === 1
      ? pickPublic(
          { de: '1 Eintrag', en: '1 post', fr: '1 annonce', pl: '1 wpis' },
          locale,
        )
      : pickPublic(
          {
            de: `${count} Einträge`,
            en: `${count} posts`,
            fr: `${count} annonces`,
            pl: `Wpisy: ${count}`,
          },
          locale,
        );

  if (selectedEvent) {
    const count = postCounts.get(selectedEvent.id) ?? 0;
    const selectedLocation = formatPickerLocation(selectedEvent);
    return (
      <div
        ref={containerRef}
        class="flex-1 min-w-0 flex items-center justify-between gap-2 rounded-xl border border-wcsPink-500/60 bg-wcsPink-50/40 dark:bg-wcsNavy-900 px-3.5 py-2.5"
        data-board-picker-selected
      >
        <div class="min-w-0">
          <p class="text-sm font-semibold text-wcsNavy-900 dark:text-white truncate">{selectedEvent.titel}</p>
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400 truncate flex flex-wrap items-center gap-x-1.5">
            <span>{formatShortDate(selectedEvent.datum, locale)}</span>
            {selectedLocation && <span>· {selectedLocation}</span>}
            {count > 0 && (
              <span class="inline-flex items-center px-1.5 py-0.5 rounded-md bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 font-semibold text-[11px]">
                {formatCountBadge(count)}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={clear}
          aria-label={pickPublic(
            {
              de: 'Event-Auswahl ändern',
              en: 'Change selected event',
              fr: 'Changer l’événement sélectionné',
              pl: 'Zmień wybrane wydarzenie',
            },
            locale,
          )}
          data-board-picker-clear
          class="shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-lg text-wcsNavy-500 hover:text-wcsNavy-900 hover:bg-wcsNavy-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-wcsNavy-800 transition-colors cursor-pointer"
        >
          <span aria-hidden="true" class="text-lg leading-none">
            ×
          </span>
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} class="relative flex-1 min-w-0">
      <div class="relative">
        <svg
          class="pointer-events-none w-4 h-4 text-wcsNavy-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-4.35-4.35M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z" />
        </svg>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && activeIndex >= 0 ? `${inputId}-opt-${activeIndex}` : undefined}
          aria-label={pickPublic(
            {
              de: 'Event suchen und auswählen',
              en: 'Search and select event',
              fr: 'Rechercher et sélectionner un événement',
              pl: 'Wyszukaj i wybierz wydarzenie',
            },
            locale,
          )}
          placeholder={pickPublic(
            {
              de: 'Event, Stadt oder Monat suchen …',
              en: 'Search event, city or month …',
              fr: 'Rechercher un événement, une ville ou un mois …',
              pl: 'Szukaj wydarzenia, miasta lub miesiąca …',
            },
            locale,
          )}
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onInput={(e) => {
            setQuery((e.currentTarget as HTMLInputElement).value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          class="w-full rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 pl-9 pr-3 py-2.5 text-sm text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/40 focus:border-wcsPink-500"
        />
      </div>

      {open && (
        <div
          class="absolute z-30 left-0 right-0 mt-1.5 rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 shadow-lg max-h-72 overflow-y-auto"
          data-board-picker-dropdown
        >
          {visible.length === 0 ? (
            <p class="px-3.5 py-3 text-sm text-wcsNavy-500 dark:text-slate-400" data-board-picker-empty>
              {pickPublic(
                {
                  de: 'Kein passendes Event gefunden. Probiere einen anderen Begriff.',
                  en: 'No matching event found. Try another keyword.',
                  fr: 'Aucun événement correspondant trouvé. Essayez un autre mot-clé.',
                  pl: 'Nie znaleziono pasującego wydarzenia. Spróbuj innego słowa.',
                },
                locale,
              )}
            </p>
          ) : (
            <ul
              id={listId}
              role="listbox"
              aria-label={pickPublic(
                {
                  de: 'Passende Events',
                  en: 'Matching events',
                  fr: 'Événements correspondants',
                  pl: 'Pasujące wydarzenia',
                },
                locale,
              )}
            >
              {tokens.length === 0 && (
                <li
                  aria-hidden="true"
                  class="px-3.5 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-wcsNavy-400 dark:text-slate-500"
                >
                  {pickPublic(
                    {
                      de: 'Nächste Events',
                      en: 'Upcoming events',
                      fr: 'Prochains événements',
                      pl: 'Nadchodzące wydarzenia',
                    },
                    locale,
                  )}
                </li>
              )}
              {visible.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={item.ev.id}
                    id={`${inputId}-opt-${idx}`}
                    role="option"
                    aria-selected={isActive}
                    data-board-picker-option={item.ev.id}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(item.ev);
                    }}
                    class={`px-3.5 py-2.5 cursor-pointer flex items-center justify-between gap-3 border-b last:border-b-0 border-wcsNavy-100 dark:border-slate-800 transition-colors ${
                      isActive
                        ? 'bg-wcsPink-50 dark:bg-wcsNavy-800'
                        : 'hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-800/70'
                    }`}
                  >
                    <div class="min-w-0">
                      <p class="text-sm font-semibold text-wcsNavy-900 dark:text-white truncate">{item.ev.titel}</p>
                      <p class="text-xs text-wcsNavy-500 dark:text-slate-400 truncate">
                        {item.dateLabel}
                        {item.locationLabel ? ` · ${item.locationLabel}` : ''}
                      </p>
                    </div>
                    {item.count > 0 && (
                      <span class="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 text-[11px] font-semibold whitespace-nowrap">
                        {formatCountBadge(item.count)}
                      </span>
                    )}
                  </li>
                );
              })}
              {remaining > 0 && (
                <li
                  aria-hidden="true"
                  class="px-3.5 py-2 text-xs text-wcsNavy-500 dark:text-slate-400 bg-wcsNavy-50/70 dark:bg-wcsNavy-800/40"
                >
                  {pickPublic(
                    {
                      de: `+${remaining} weitere Treffer – suche genauer, um sie einzugrenzen.`,
                      en: `+${remaining} more matches – type more to narrow down.`,
                      fr: `+${remaining} autre(s) résultat(s) — affinez votre recherche.`,
                      pl: `+${remaining} więcej wyników — wpisz więcej, aby zawęzić.`,
                    },
                    locale,
                  )}
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
