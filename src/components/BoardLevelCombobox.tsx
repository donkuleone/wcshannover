import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { WSDC_LEVELS } from '../lib/board.ts';
import type { Locale } from '../lib/i18n.ts';

interface BoardLevelComboboxProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  locale: Locale;
  inputClassName: string;
}

/**
 * Custom-Combobox für das WSDC-Level im Pinnwand-Composer-Modal.
 * Nutzt `WSDC_LEVELS` aus `src/lib/board.ts` und verhält sich identisch zur
 * Combobox auf den statischen Event-Detailseiten (`src/lib/boardEmbed.ts`).
 */
export function BoardLevelCombobox({ id, value, onChange, locale, inputClassName }: BoardLevelComboboxProps) {
  const isDe = locale === 'de';
  const [open, setOpen] = useState(false);
  const [filterByQuery, setFilterByQuery] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = `${id}-listbox`;

  const visibleOptions = useMemo(() => {
    const q = value.trim().toLowerCase();
    const isExact = WSDC_LEVELS.some((l) => l.toLowerCase() === q);
    if (!filterByQuery || !q || isExact) return [...WSDC_LEVELS];
    return WSDC_LEVELS.filter((l) => l.toLowerCase().includes(q));
  }, [filterByQuery, value]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const showMenu = (withFilter: boolean) => {
    setFilterByQuery(withFilter);
    setActiveIndex(-1);
    setOpen(true);
  };

  const closeMenu = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  const selectOption = (level: string) => {
    onChange(level);
    closeMenu();
  };

  const isMenuVisible = open && visibleOptions.length > 0;
  const activeOptionId = isMenuVisible && activeIndex >= 0 ? `${id}-opt-${activeIndex}` : undefined;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isMenuVisible) {
        showMenu(false);
        setActiveIndex(0);
      } else {
        setActiveIndex((prev) => (prev + 1) % visibleOptions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isMenuVisible) {
        showMenu(false);
        setActiveIndex(visibleOptions.length - 1);
      } else {
        setActiveIndex((prev) => (prev <= 0 ? visibleOptions.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter' && isMenuVisible && activeIndex >= 0 && visibleOptions[activeIndex]) {
      e.preventDefault();
      selectOption(visibleOptions[activeIndex]);
    } else if (e.key === 'Escape' && isMenuVisible) {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
    }
  };

  return (
    <div ref={containerRef} class="relative" data-board-level-combo>
      <input
        ref={inputRef}
        id={id}
        name="level"
        type="text"
        maxLength={48}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isMenuVisible}
        aria-controls={listId}
        aria-activedescendant={activeOptionId}
        value={value}
        onFocus={() => showMenu(false)}
        onInput={(e) => {
          onChange((e.currentTarget as HTMLInputElement).value);
          showMenu(true);
        }}
        onKeyDown={onKeyDown}
        placeholder={isDe ? 'Auswählen oder eintippen…' : 'Select or type…'}
        class={`${inputClassName} pr-9`}
      />
      <button
        type="button"
        id={`${id}-toggle`}
        tabIndex={-1}
        aria-label={isDe ? 'WSDC-Level anzeigen' : 'Show WSDC levels'}
        aria-expanded={isMenuVisible}
        aria-controls={listId}
        onMouseDown={(e) => {
          e.preventDefault();
          if (isMenuVisible) {
            closeMenu();
          } else {
            showMenu(false);
            inputRef.current?.focus();
          }
        }}
        class="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center rounded-lg text-wcsNavy-500 hover:text-wcsNavy-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class={`transition-transform duration-150 ${isMenuVisible ? 'rotate-180' : ''}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {isMenuVisible && (
        <ul
          id={listId}
          role="listbox"
          data-board-level-listbox
          class="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-56 overflow-y-auto rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 shadow-xl p-1"
        >
          {visibleOptions.map((level, idx) => {
            const isActive = idx === activeIndex;
            const isSelected = value.trim().toLowerCase() === level.toLowerCase();
            return (
              <li
                key={level}
                role="option"
                id={`${id}-opt-${idx}`}
                data-value={level}
                aria-selected={isActive || isSelected}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectOption(level);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                class={`px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 font-semibold'
                    : isSelected
                      ? 'text-wcsPink-700 dark:text-wcsPink-300 font-semibold hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800'
                      : 'text-wcsNavy-900 dark:text-slate-100 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800'
                }`}
              >
                {level}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
