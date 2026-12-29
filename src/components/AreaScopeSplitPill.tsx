import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PublicLocale } from '../lib/i18n.ts';
import { pickPublic } from '../lib/i18n.ts';
import { normalizeKey } from '../lib/geo.ts';
import type { AreaPickerGroups, AreaScopeKey } from '../lib/plannerFilter.ts';

export type ScopePickerKind = 'regional' | 'pro' | 'wsdc';

export interface AreaScopeSplitPillProps {
  kind: ScopePickerKind;
  /** Canonical scope activated by clicking the left label half, or null on neutral EN Global ("Area ▾"). */
  value: AreaScopeKey | null;
  label: string;
  active: boolean;
  activeClass: string;
  groups: AreaPickerGroups;
  pubLocale: PublicLocale;
  isOpen: boolean;
  title?: string;
  onToggleOpen: () => void;
  onClose: () => void;
  onActivate: (scope: AreaScopeKey) => void;
  onSelect: (scope: AreaScopeKey) => void;
}

function filterGroup<T extends { label: string; shortLabel: string; value: string }>(
  items: readonly T[],
  rawQuery: string,
): T[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [...items];
  const normQ = normalizeKey(q);
  return items.filter((item) => {
    const labelLower = item.label.toLowerCase();
    const shortLower = item.shortLabel.toLowerCase();
    return (
      labelLower.includes(q) ||
      shortLower.includes(q) ||
      (normQ && (normalizeKey(item.label).includes(normQ) || normalizeKey(item.value).includes(normQ)))
    );
  });
}

export function AreaScopeSplitPill({
  kind,
  value,
  label,
  active,
  activeClass,
  groups,
  pubLocale,
  isOpen,
  title,
  onToggleOpen,
  onClose,
  onActivate,
  onSelect,
}: AreaScopeSplitPillProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const chevronRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [alignRight, setAlignRight] = useState(false);

  const totalOptions = groups.quick.length + groups.continents.length + groups.countries.length;
  const showSearch = totalOptions > 10;

  const filteredQuick = useMemo(() => filterGroup(groups.quick, query), [groups.quick, query]);
  const filteredContinents = useMemo(
    () => filterGroup(groups.continents, query),
    [groups.continents, query],
  );
  const filteredCountries = useMemo(
    () => filterGroup(groups.countries, query),
    [groups.countries, query],
  );
  const hasAnyMatches =
    filteredQuick.length > 0 || filteredContinents.length > 0 || filteredCountries.length > 0;

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }

    // Keep popover inside horizontal viewport on narrow screens (e.g. 390px mobile)
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect && typeof window !== 'undefined') {
      const popoverWidth = Math.min(256, window.innerWidth - 24);
      setAlignRight(rect.left + popoverWidth > window.innerWidth - 12);
    }

    const focusTimer = showSearch
      ? window.setTimeout(() => {
          searchRef.current?.focus();
        }, 10)
      : null;

    const handlePointerDown = (ev: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        onClose();
        chevronRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      if (focusTimer !== null) window.clearTimeout(focusTimer);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, showSearch]);

  const dataAttr = value ?? 'area';
  const mainDataProps: Record<string, string> =
    kind === 'regional'
      ? { 'data-planner-regional': dataAttr }
      : kind === 'pro'
        ? { 'data-planner-pro': dataAttr }
        : { 'data-planner-wsdc': dataAttr };

  const groupLabels = {
    quick: pickPublic(
      {
        de: 'Schnellwahl',
        en: 'Quick picks',
        fr: 'Accès rapide',
        pl: 'Szybki wybór',
      },
      pubLocale,
    ),
    continents: pickPublic(
      {
        de: 'Kontinente',
        en: 'Continents',
        fr: 'Continents',
        pl: 'Kontynenty',
      },
      pubLocale,
    ),
    countries: pickPublic(
      {
        de: 'Länder',
        en: 'Countries',
        fr: 'Pays',
        pl: 'Kraje',
      },
      pubLocale,
    ),
  };

  const chevronTitle = pickPublic(
    {
      de: 'Land, Sprachraum oder Kontinent wählen',
      en: 'Choose country, area, or continent',
      fr: 'Choisir un pays, une zone ou un continent',
      pl: 'Wybierz kraj, obszar lub kontynent',
    },
    pubLocale,
  );

  const searchPlaceholder = pickPublic(
    {
      de: 'Gebiet suchen …',
      en: 'Filter area …',
      fr: 'Filtrer une zone …',
      pl: 'Szukaj obszaru …',
    },
    pubLocale,
  );

  const emptyText = pickPublic(
    {
      de: 'Kein passendes Gebiet gefunden.',
      en: 'No matching area found.',
      fr: 'Aucune zone correspondante.',
      pl: 'Nie znaleziono pasującego obszaru.',
    },
    pubLocale,
  );

  const renderItem = (item: { value: AreaScopeKey; label: string; count: number }) => {
    const selected = active && value === item.value;
    return (
      <button
        key={item.value}
        type="button"
        role="menuitemradio"
        aria-checked={selected}
        data-planner-picker-option={item.value}
        onClick={() => {
          onSelect(item.value);
          onClose();
        }}
        class={`w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
          selected
            ? 'bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 font-bold'
            : 'text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
        }`}
      >
        <span class="truncate">{item.label}</span>
        <span class="shrink-0 tabular-nums text-[11px] opacity-75">{item.count}</span>
      </button>
    );
  };

  return (
    <div ref={rootRef} class="relative inline-flex items-center">
      <div
        class={`inline-flex items-center rounded-lg overflow-hidden transition-colors ${
          active
            ? activeClass
            : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
        }`}
      >
        <button
          type="button"
          {...mainDataProps}
          aria-pressed={active}
          title={title ?? (value ? undefined : chevronTitle)}
          onClick={() => {
            if (value) {
              onActivate(value);
              onClose();
            } else {
              onToggleOpen();
            }
          }}
          class="px-2.5 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer"
        >
          {label}
        </button>
        <button
          ref={chevronRef}
          type="button"
          data-planner-scope-picker={kind}
          aria-label={chevronTitle}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          title={chevronTitle}
          onClick={(e) => {
            e.stopPropagation();
            onToggleOpen();
          }}
          class={`px-1.5 py-1 text-[11px] font-bold cursor-pointer border-l transition-colors flex items-center ${
            active
              ? 'border-current/25 hover:bg-black/15'
              : 'border-wcsNavy-200/80 dark:border-slate-700 hover:bg-wcsNavy-200/60 dark:hover:bg-wcsNavy-700'
          }`}
        >
          <svg
            aria-hidden="true"
            class={`w-3 h-3 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>

      {isOpen && (
        <div
          role="menu"
          data-planner-scope-menu={kind}
          class={`absolute ${alignRight ? 'right-0' : 'left-0'} top-full mt-1.5 z-50 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 shadow-xl p-2 space-y-2`}
        >
          {showSearch && (
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              onInput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
              class="w-full rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-950 border border-wcsNavy-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-wcsPink-500"
            />
          )}

          <div class="max-h-72 overflow-y-auto space-y-2 pr-0.5">
            {!hasAnyMatches ? (
              <div class="px-2.5 py-3 text-center text-xs text-wcsNavy-500 dark:text-slate-400">
                {emptyText}
              </div>
            ) : (
              <>
                {filteredQuick.length > 0 && (
                  <div class="space-y-0.5">
                    <div class="px-2.5 pt-0.5 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                      {groupLabels.quick}
                    </div>
                    {filteredQuick.map(renderItem)}
                  </div>
                )}

                {filteredContinents.length > 0 && (
                  <div
                    class={`space-y-0.5 ${
                      filteredQuick.length > 0
                        ? 'pt-1.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70'
                        : ''
                    }`}
                  >
                    <div class="px-2.5 pt-0.5 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                      {groupLabels.continents}
                    </div>
                    {filteredContinents.map(renderItem)}
                  </div>
                )}

                {filteredCountries.length > 0 && (
                  <div
                    class={`space-y-0.5 ${
                      filteredQuick.length > 0 || filteredContinents.length > 0
                        ? 'pt-1.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70'
                        : ''
                    }`}
                  >
                    <div class="px-2.5 pt-0.5 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                      {groupLabels.countries}
                    </div>
                    {filteredCountries.map(renderItem)}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
