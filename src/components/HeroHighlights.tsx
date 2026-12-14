import { useEffect, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import { formatEventDateDisplay, getEventLinks } from '../lib/events.ts';
import { getCategoryLabel } from '../lib/filter.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

export type HeroVariant = 'a' | 'b' | 'c' | 'd';

export const HERO_VARIANTS: { key: HeroVariant; label: string; hint: string }[] = [
  { key: 'a', label: 'A', hint: '3 kompakt + Ort/Veranstalter' },
  { key: 'b', label: 'B', hint: 'Featured + „Danach“ (empfohlen)' },
  { key: 'c', label: 'C', hint: 'Karussell (wie v1)' },
  { key: 'd', label: 'D', hint: '3 Detailkarten, blätterbar' },
];

export function readHeroVariant(): HeroVariant {
  try {
    const v = new URLSearchParams(window.location.search).get('hero');
    if (v === 'a' || v === 'b' || v === 'c' || v === 'd') return v;
  } catch {
    /* ignorieren */
  }
  return 'b';
}

interface Props {
  variant: HeroVariant;
  events: readonly WcsEvent[];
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

function Arrows({
  index,
  count,
  onChange,
  variant,
  label,
}: {
  index: number;
  count: number;
  onChange: (i: number) => void;
  variant: HeroVariant;
  label: string;
}) {
  const go = (dir: -1 | 1) => {
    onChange((index + dir + count) % count);
    trackUmamiEvent('Hero: Blättern', { richtung: dir === 1 ? 'weiter' : 'zurück', variante: variant });
  };
  const btn =
    'w-8 h-8 inline-flex items-center justify-center rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 cursor-pointer text-base font-bold';
  return (
    <div class="flex items-center justify-between gap-2">
      <button type="button" aria-label="Zurück" class={btn} onClick={() => go(-1)}>
        ‹
      </button>
      <div class="flex items-center gap-1.5" aria-label={label}>
        {Array.from({ length: count }).map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${label} ${i + 1}`}
            onClick={() => onChange(i)}
            class={`h-2 rounded-full transition-all cursor-pointer ${i === index ? 'w-5 bg-wcsPink-500' : 'w-2 bg-wcsNavy-300 dark:bg-slate-600'}`}
          />
        ))}
      </div>
      <button type="button" aria-label="Weiter" class={btn} onClick={() => go(1)}>
        ›
      </button>
    </div>
  );
}

export function HeroHighlights({ variant, events, onOpenCalendarMenu }: Props) {
  const [index, setIndex] = useState(0);

  // Bei Auswahl-/Variantenwechsel zurück zum Anfang
  const sig = `${variant}|${events[0]?.id ?? ''}|${events.length}`;
  useEffect(() => setIndex(0), [sig]);

  // ---- A: 3 kompakte Karten, jetzt mit Ort + Veranstalter ----
  if (variant === 'a') {
    return (
      <div class="space-y-2.5" data-hero-variant="a">
        {events.slice(0, 3).map((ev) => (
          <DetailCard key={ev.id} ev={ev} onOpenCalendarMenu={onOpenCalendarMenu} />
        ))}
      </div>
    );
  }

  // ---- D: 3 Detailkarten pro Seite, blätterbar ----
  if (variant === 'd') {
    const pages = Math.max(1, Math.ceil(events.length / 3));
    const page = Math.min(index, pages - 1);
    const slice = events.slice(page * 3, page * 3 + 3);
    return (
      <div class="space-y-2.5" data-hero-variant="d">
        {slice.map((ev) => (
          <DetailCard key={ev.id} ev={ev} onOpenCalendarMenu={onOpenCalendarMenu} />
        ))}
        {pages > 1 && (
          <Arrows index={page} count={pages} onChange={setIndex} variant="d" label="Seite" />
        )}
      </div>
    );
  }

  // ---- B & C: ein großes Highlight mit Pfeilen ----
  const pool = events.slice(0, 8);
  const current = Math.min(index, pool.length - 1);
  const ev = pool[current];
  if (!ev) return null;

  // Wisch-Geste (Touch)
  let startX = 0;
  const onTouchStart = (e: TouchEvent) => {
    startX = e.touches[0]?.clientX ?? 0;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const dx = (e.changedTouches[0]?.clientX ?? 0) - startX;
    if (Math.abs(dx) > 50 && pool.length > 1) {
      const dir = dx < 0 ? 1 : -1;
      setIndex((current + dir + pool.length) % pool.length);
      trackUmamiEvent('Hero: Blättern', { richtung: dir === 1 ? 'weiter' : 'zurück', variante: variant });
    }
  };

  const upcoming =
    variant === 'b' ? pool.filter((_, i) => i !== current).slice(0, 3) : [];

  return (
    <div class="space-y-2.5" data-hero-variant={variant}>
      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <DetailCard ev={ev} onOpenCalendarMenu={onOpenCalendarMenu} big />
      </div>
      {pool.length > 1 && (
        <Arrows index={current} count={pool.length} onChange={setIndex} variant={variant} label="Termin" />
      )}
      {variant === 'b' && upcoming.length > 0 && (
        <div class="pt-1 space-y-1">
          <p class="text-[10px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
            Danach
          </p>
          {upcoming.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                setIndex(pool.findIndex((p) => p.id === u.id));
                trackUmamiEvent('Hero: Blättern', { richtung: 'Auswahl', variante: 'b' });
              }}
              class="w-full text-left rounded-xl px-2.5 py-1.5 bg-wcsNavy-100/60 dark:bg-wcsNavy-900/60 border border-wcsNavy-200/70 dark:border-slate-700/60 hover:border-wcsPink-500 cursor-pointer"
            >
              <span class="flex items-center gap-2">
                <span
                  class="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: CATEGORY_COLORS[u.kategorie] }}
                />
                <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 shrink-0">
                  {formatEventDateDisplay(u)}
                </span>
                <span class="text-xs font-bold text-wcsNavy-900 dark:text-white truncate">
                  {u.titel}
                </span>
              </span>
              <span class="block pl-4 text-[11px] text-wcsNavy-700 dark:text-slate-300 truncate">
                📍 {[u.ort, u.veranstalter].filter(Boolean).join(' · ')}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
