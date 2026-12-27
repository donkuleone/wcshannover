import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { normalizeKey } from '../lib/geo.ts';
import { getCurrentLocale, t } from '../lib/i18n.ts';

export interface ComboboxOption {
  key: string;
  label: string;
  count?: number;
  group?: string;
}

export interface SearchableCityComboboxProps {
  id: string;
  ariaLabel: string;
  title?: string;
  value: string;
  options: readonly ComboboxOption[];
  allOption?: { key: string; label: string };
  quickPickKeys?: readonly string[];
  searchPlaceholder?: string;
  emptyText?: string;
  dimmed?: boolean;
  fullWidth?: boolean;
  onChange: (nextKey: string) => void;
}

/**
 * Filtert und rankt Städte-Optionen umlaut-tolerant (z. B. "mün" und "muen" -> München & Münster):
 * Exakte Präfix-Treffer zuerst, danach Teilstring-Treffer in bestehender Reihenfolge.
 */
export function filterComboboxOptions(
  options: readonly ComboboxOption[],
  query: string,
): ComboboxOption[] {
  const raw = query.trim().toLowerCase();
  if (!raw) return [...options];
  const normQuery = normalizeKey(raw);

  const prefixMatches: ComboboxOption[] = [];
  const substringMatches: ComboboxOption[] = [];

  for (const opt of options) {
    const labelLower = opt.label.toLowerCase();
    const labelNorm = normalizeKey(opt.label);
    const keyNorm = normalizeKey(opt.key);

    if (
      labelLower.startsWith(raw) ||
      (normQuery && (labelNorm.startsWith(normQuery) || keyNorm.startsWith(normQuery)))
    ) {
      prefixMatches.push(opt);
    } else if (
      labelLower.includes(raw) ||
      (normQuery && (labelNorm.includes(normQuery) || keyNorm.includes(normQuery)))
    ) {
      substringMatches.push(opt);
    }
  }

  return [...prefixMatches, ...substringMatches];
}

export function SearchableCityCombobox({
  id,
  ariaLabel,
  title,
  value,
  options,
  allOption,
  quickPickKeys,
  searchPlaceholder,
  emptyText,
  dimmed = false,
  fullWidth = false,
  onChange,
}: SearchableCityComboboxProps) {
  const locale = getCurrentLocale();
  const effectivePlaceholder = searchPlaceholder ?? t('combobox.searchPlaceholder', locale);
  const effectiveEmptyText = emptyText ?? t('combobox.emptyText', locale);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedLabel = useMemo(() => {
    if (allOption && value === allOption.key) return allOption.label;
    const found = options.find((o) => o.key === value);
    if (found) {
      return typeof found.count === 'number' ? `${found.label} (${found.count})` : found.label;
    }
    return allOption ? allOption.label : value;
  }, [allOption, options, value]);

  const filteredOptions = useMemo(() => {
    const matches = filterComboboxOptions(options, query);
    if (allOption && !query.trim()) {
      return [{ key: allOption.key, label: allOption.label }, ...matches];
    }
    return matches;
  }, [allOption, options, query]);

  const quickPicks = useMemo(() => {
    if (!quickPickKeys || quickPickKeys.length === 0 || query.trim()) return [];
    const byKey = new Map(options.map((o) => [o.key, o]));
    const picks: ComboboxOption[] = [];
    for (const k of quickPickKeys) {
      const match = byKey.get(k);
      if (match) picks.push(match);
    }
    return picks.length >= 2 ? picks : [];
  }, [options, quickPickKeys, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    // Focus search input cleanly after opening
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    const handleClickOutside = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        setOpen(false);
        setQuery('');
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const selectOption = (nextKey: string) => {
    onChange(nextKey);
    setOpen(false);
    setQuery('');
    triggerRef.current?.focus();
  };

  const handleInputKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length,
      );
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length === 0
          ? 0
          : (prev - 1 + filteredOptions.length) % filteredOptions.length,
      );
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      const target = filteredOptions[activeIndex];
      if (target) {
        selectOption(target.key);
      }
    }
  };

  const listboxId = `${id}-listbox`;

  return (
    <div ref={rootRef} class={`relative ${fullWidth ? 'w-full' : 'inline-block'}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        data-value={value}
        title={title}
        onClick={() => {
          setOpen((prev) => {
            if (prev) setQuery('');
            return !prev;
          });
        }}
        class={`${
          fullWidth ? 'w-full' : 'min-w-[130px] max-w-[210px]'
        } inline-flex items-center justify-between gap-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500/70 focus:outline-none focus:border-wcsPink-500 transition-colors cursor-pointer ${
          dimmed ? 'opacity-65' : ''
        }`}
      >
        <span class="truncate text-left">{selectedLabel}</span>
        <svg
          aria-hidden="true"
          class={`w-3.5 h-3.5 shrink-0 text-wcsNavy-500 dark:text-slate-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fill-rule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clip-rule="evenodd"
          />
        </svg>
      </button>

      {open && (
        <div
          class={`absolute left-0 top-full mt-1.5 z-50 ${
            fullWidth ? 'w-full min-w-[240px]' : 'w-[260px] max-w-[85vw]'
          } rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 shadow-xl p-2 space-y-2`}
        >
          {/* Suchfeld */}
          <div class="relative">
            <input
              ref={inputRef}
              id={`${id}-search`}
              type="search"
              value={query}
              placeholder={effectivePlaceholder}
              aria-label={effectivePlaceholder}
              onInput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
              onKeyDown={handleInputKeyDown}
              class="w-full rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-950 border border-wcsNavy-200 dark:border-slate-700 px-3 py-1.5 text-xs text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-wcsPink-500"
            />
          </div>

          {/* Schnellauswahl (Quick-Picks bei leerer Suche) */}
          {quickPicks.length > 0 && (
            <div class="flex flex-wrap gap-1 px-0.5">
              {quickPicks.map((pick) => {
                const isSelected = pick.key === value;
                return (
                  <button
                    key={pick.key}
                    type="button"
                    onClick={() => selectOption(pick.key)}
                    class={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-wcsPink-500 text-white'
                        : 'bg-wcsNavy-150 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-200 hover:bg-wcsNavy-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {pick.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Scrollbare Ergebnisliste */}
          <div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            class="max-h-56 overflow-y-auto space-y-0.5 pr-0.5"
          >
            {filteredOptions.length === 0 ? (
              <div class="px-2.5 py-3 text-center text-xs text-wcsNavy-500 dark:text-slate-400">
                {effectiveEmptyText}
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.key === value;
                const isActive = idx === activeIndex;
                const prevGroup = idx > 0 ? filteredOptions[idx - 1]?.group : undefined;
                const showGroupHeader = Boolean(opt.group && opt.group !== prevGroup);
                return (
                  <div key={opt.key}>
                    {showGroupHeader && (
                      <div
                        class={`px-2.5 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400 ${
                          idx > 0 ? 'mt-1 border-t border-wcsNavy-200/70 dark:border-slate-700/70' : ''
                        }`}
                      >
                        {opt.group}
                      </div>
                    )}
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-option-value={opt.key}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => selectOption(opt.key)}
                      class={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 font-bold'
                          : isActive
                            ? 'bg-wcsNavy-150 dark:bg-wcsNavy-800 text-wcsNavy-900 dark:text-white font-semibold'
                            : 'text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800/70'
                      }`}
                    >
                      <span class="truncate">{opt.label}</span>
                      <span class="shrink-0 inline-flex items-center gap-1.5 text-[11px] opacity-75">
                        {typeof opt.count === 'number' && <span>({opt.count})</span>}
                        {isSelected && <span aria-hidden="true">✓</span>}
                      </span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
