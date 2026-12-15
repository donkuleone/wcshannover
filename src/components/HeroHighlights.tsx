import { useRef } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import { formatEventDateDisplay, getEventLinks } from '../lib/events.ts';
import { getCategoryLabel } from '../lib/filter.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

export const HERO_PAGE_SIZE = 2;
export const HERO_MAX_EVENTS = 10;

interface Props {
  events: readonly WcsEvent[];
  page: number;
  pages: number;
  onPageChange: (p: number) => void;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
}

function CategoryBadge({ ev }: { ev: WcsEvent }) {
  return (
    <span
      class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0"
      style={{ backgroundColor: CATEGORY_COLORS[ev.kategorie] }}
    >
      {getCategoryLabel(ev.kategorie)}
    </span>
  );
}

function WhereWho({ ev, stacked = false }: { ev: WcsEvent; stacked?: boolean }) {
  const parts = [ev.ort, ev.veranstalter].filter(Boolean);
  if (parts.length === 0) return null;
  if (stacked) {
    return (
      <div class="text-[11px] text-wcsNavy-700 dark:text-slate-300 space-y-0.5">
        {ev.ort && <p>📍 {ev.ort}</p>}
        {ev.veranstalter && <p>👥 {ev.veranstalter}</p>}
      </div>
    );
  }
  return (
    <p class="text-[11px] text-wcsNavy-700 dark:text-slate-300 leading-snug">
      📍 {parts.join(' · ')}
    </p>
  );
}

function ActionRow({
  ev,
  onOpenCalendarMenu,
}: {
  ev: WcsEvent;
  onOpenCalendarMenu: Props['onOpenCalendarMenu'];
}) {
  const links = getEventLinks(ev);
  const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
  const track = (typ: 'quelle' | 'website' | 'anmeldung') =>
    trackUmamiEvent('Event-Link', { typ, bereich: 'Highlight', wsdc: wsdcFlag });
  return (
    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
      <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
        {links.quelle && (
          <a
            href={links.quelle}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('quelle')}
            class="text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500"
          >
            Quelle ↗
          </a>
        )}
        {links.website && (
          <a
            href={links.website}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('website')}
            class="px-2 py-0.5 rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500"
          >
            Website ↗
          </a>
        )}
        {links.anmeldung && (
          <a
            href={links.anmeldung}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('anmeldung')}
            class="px-2 py-0.5 rounded-lg bg-wcsPink-500 hover:bg-wcsPink-600 text-white"
          >
            Anmeldung ↗
          </a>
        )}
      </div>
      <button
        type="button"
        onClick={(e) => onOpenCalendarMenu(ev, 'Highlight', e.currentTarget)}
        class="calendar-menu-btn inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 cursor-pointer"
      >
        <span>Zum Kalender</span>
        <span class="wcs-cal-chevron text-[10px]">▾</span>
      </button>
    </div>
  );
}

/** Karte mit allen Details (Variante B/C/D). */
function DetailCard({
  ev,
  onOpenCalendarMenu,
  big = false,
}: {
  ev: WcsEvent;
  onOpenCalendarMenu: Props['onOpenCalendarMenu'];
  big?: boolean;
}) {
  return (
    <div class="rounded-2xl bg-wcsNavy-100/75 dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3.5 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <CategoryBadge ev={ev} />
        <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 text-right">
          {formatEventDateDisplay(ev)}
          {ev.uhrzeit ? ` · ${ev.uhrzeit}` : ''}
        </span>
      </div>
      <p
        class={`${big ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'} font-bold text-wcsNavy-900 dark:text-white leading-snug`}
      >
        {ev.titel}
      </p>
      <WhereWho ev={ev} stacked={big} />
      {big && ev.preis && (
        <p class="text-[11px] text-wcsNavy-700 dark:text-slate-300">💶 {ev.preis}</p>
      )}
      {big && ev.beschreibung && (
        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 line-clamp-3">
          {ev.beschreibung}
        </p>
      )}
      <ActionRow ev={ev} onOpenCalendarMenu={onOpenCalendarMenu} />
    </div>
  );
}

/** Kompakte Blätter-Pfeile (neben dem Städte-Filter). */
export function HeroArrows({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (p: number) => void;
}) {
  if (pages <= 1) return null;
  const go = (dir: -1 | 1) => {
    onChange((page + dir + pages) % pages);
    trackUmamiEvent('Hero: Blättern', { richtung: dir === 1 ? 'weiter' : 'zurück' });
  };
  const btn =
    'w-8 h-8 inline-flex items-center justify-center rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 cursor-pointer text-base font-bold';
  return (
    <div class="flex items-center gap-1" id="hero-arrows">
      <button type="button" aria-label="Vorherige Termine" class={btn} onClick={() => go(-1)}>
        ‹
      </button>
      <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 tabular-nums min-w-[2.2rem] text-center">
        {page + 1}/{pages}
      </span>
      <button type="button" aria-label="Nächste Termine" class={btn} onClick={() => go(1)}>
        ›
      </button>
    </div>
  );
}

export function HeroHighlights({
  events,
  page,
  pages,
  onPageChange,
  onOpenCalendarMenu,
}: Props) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const slice = events.slice(page * HERO_PAGE_SIZE, page * HERO_PAGE_SIZE + HERO_PAGE_SIZE);

  const handleTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t || pages <= 1) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      const dir = dx < 0 ? 1 : -1;
      onPageChange((page + dir + pages) % pages);
      trackUmamiEvent('Hero: Blättern', { richtung: dir === 1 ? 'weiter' : 'zurück' });
    }
  };

  return (
    <div
      class="space-y-2.5 touch-pan-y"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {slice.map((ev) => (
        <DetailCard key={ev.id} ev={ev} onOpenCalendarMenu={onOpenCalendarMenu} big />
      ))}
    </div>
  );
}
