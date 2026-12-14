import { useMemo, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { SITE_CONFIG } from '../lib/config.ts';
import { formatCityDisplayName } from '../lib/geo.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';
import { HERO_VARIANTS, HeroHighlights, readHeroVariant, type HeroVariant } from './HeroHighlights.tsx';
import { WcsLogo } from './WcsLogo.tsx';

interface HeroSectionProps {
  events: readonly WcsEvent[];
  loading: boolean;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onOpenWhatsAppModal?: () => void;
  onOpenBpmModal?: () => void;
}

export function HeroSection({
  events,
  loading,
  onOpenCalendarMenu,
  onOpenWhatsAppModal,
  onOpenBpmModal,
}: HeroSectionProps) {
  const [heroCity, setHeroCity] = useState<string>('hannover');
  const [variant, setVariant] = useState<HeroVariant>(readHeroVariant);

  const changeVariant = (v: HeroVariant) => {
    setVariant(v);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('hero', v);
      window.history.replaceState(null, '', url);
    } catch {
      /* ignorieren */
    }
  };

  const regionalDatedEvents = useMemo(
    () => events.filter((ev) => !ev.wsdc && Boolean(ev.datum)),
    [events],
  );

  const heroCities = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number; dist: number }>();
    for (const ev of regionalDatedEvents) {
      const existing = map.get(ev.region);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(ev.region, {
          key: ev.region,
          label: formatCityDisplayName(ev.region, ev.regionLabel),
          count: 1,
          dist: ev.region === 'hannover' ? 0 : (ev.distanceKm ?? 9999),
        });
      }
    }
    return [...map.values()].sort((a, b) => {
      if (a.key === 'hannover') return -1;
      if (b.key === 'hannover') return 1;
      if (a.dist !== b.dist) return a.dist - b.dist;
      return a.label.localeCompare(b.label, 'de');
    });
  }, [regionalDatedEvents]);

  const effectiveCity =
    heroCity === 'all' || heroCities.some((c) => c.key === heroCity)
      ? heroCity
      : heroCities.some((c) => c.key === 'hannover')
        ? 'hannover'
        : 'all';

  const highlights = useMemo(() => {
    const matching =
      effectiveCity === 'all'
        ? regionalDatedEvents
        : regionalDatedEvents.filter((ev) => ev.region === effectiveCity);
    return matching.slice(0, 9);
  }, [regionalDatedEvents, effectiveCity]);

  return (
    <section class="relative overflow-hidden bg-gradient-to-br from-wcsNavy-150 via-wcsNavy-100 to-wcsNavy-150 text-wcsNavy-900 border-b border-wcsNavy-200 dark:from-wcsNavy-900 dark:via-wcsNavy-800 dark:to-wcsNavy-950 dark:text-white dark:border-slate-800 transition-colors">
      <div class="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-wcsPink-500/25 dark:bg-wcsPink-500/20 blur-3xl" />
      <div class="pointer-events-none absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-wcsNavy-300/35 dark:bg-wcsNavy-500/25 blur-3xl" />

      <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Linke Spalte: Logo, Titel & Community-Buttons */}
          <div class="lg:col-span-7 space-y-6">
            <div class="flex flex-col sm:flex-row sm:items-center gap-6">
              <WcsLogo variant="hero" />

              <div class="text-center sm:text-left space-y-3">
                <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-wcsNavy-900 dark:text-white">
                  West Coast Swing{' '}
                  <span class="text-wcsPink-600 dark:text-wcsPink-400">Hannover &amp; Region</span>
                </h1>
                <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 max-w-xl leading-relaxed">
                  Alle Partys, Kurse, Workshops und Vereine rund um West Coast Swing in Hannover
                  und Umgebung – immer aktuell im Kalender und auf der Event-Karte.
                </p>
                <p class="text-xs font-bold uppercase tracking-widest text-wcsPink-600 dark:text-wcsPink-400">
                  {SITE_CONFIG.claim}
                </p>
              </div>
            </div>

            {/* Community- & Schnellzugriff-Leiste */}
            <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <a
                href="#veranstaltungen"
                class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-colors"
              >
                <span>Zu den Terminen</span>
                <span aria-hidden="true">↓</span>
              </a>

              <button
                type="button"
                id="open-whatsapp-modal-hero"
                onClick={() => {
                  trackUmamiEvent('WhatsApp-Beitritt öffnen');
                  onOpenWhatsAppModal?.();
                }}
                class="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer"
              >
                <span>WhatsApp-Community</span>
              </button>

              <a
                href={SITE_CONFIG.facebookGroupUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="Facebook-Gruppe"
                class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                <span>Facebook ↗</span>
              </a>

              <a
                href={SITE_CONFIG.spotifyPlaylistUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="Spotify-Playlist"
                class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                <span>Spotify ↗</span>
              </a>

              <a
                href={SITE_CONFIG.spreadshopUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="Shop (Hero)"
                class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                <span>Shop ↗</span>
              </a>

              <button
                type="button"
                id="open-bpm-modal-hero"
                onClick={() => {
                  trackUmamiEvent('BPM-Zähler öffnen', { position: 'Hero' });
                  onOpenBpmModal?.();
                }}
                class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
              >
                <svg
                  class="w-4 h-4 text-wcsPink-500 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M3 12h3.5l2.2-6.5 3.6 13 2.5-8.5L16.8 12H21"
                  />
                </svg>
                <span>BPM-Zähler</span>
              </button>
            </div>
          </div>

          {/* Rechte Spalte: Regionale Highlights */}
          <div class="lg:col-span-5">
            <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-5 space-y-4">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
                    Nächste Termine
                  </span>
                  <h2 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                    Regionale Highlights
                  </h2>
                </div>

                <select
                  aria-label="Stadt für Highlights wählen"
                  value={effectiveCity}
                  onChange={(e) => {
                    const val = (e.target as HTMLSelectElement).value;
                    setHeroCity(val);
                    trackUmamiEvent('Hero-Filter: Stadt', { stadt: val });
                  }}
                  class="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500 cursor-pointer max-w-[165px]"
                >
                  <option value="all">Alle Städte ({regionalDatedEvents.length})</option>
                  {heroCities.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label} ({c.count})
                    </option>
                  ))}
                </select>
              </div>

              {/* TEMPORÄR: Varianten-Umschalter zum Testen (vor Go-Live entfernen) */}
              <div
                id="hero-variant-switch"
                class="flex flex-wrap items-center gap-1.5 rounded-xl border border-dashed border-wcsPink-500/60 px-2 py-1.5 text-[11px]"
              >
                <span class="font-bold text-wcsPink-600 dark:text-wcsPink-400">Test-Variante:</span>
                {HERO_VARIANTS.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    title={v.hint}
                    onClick={() => changeVariant(v.key)}
                    class={`px-2 py-0.5 rounded-lg font-bold cursor-pointer border ${variant === v.key ? 'bg-wcsPink-500 text-white border-wcsPink-500' : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100'}`}
                  >
                    {v.label}
                  </button>
                ))}
                <span class="text-wcsNavy-500 dark:text-slate-400 w-full sm:w-auto">
                  {HERO_VARIANTS.find((v) => v.key === variant)?.hint}
                </span>
              </div>

              {loading ? (
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400 py-4 text-center">Lade...</p>
              ) : highlights.length === 0 ? (
                <div class="rounded-2xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/70 p-4 text-xs text-wcsNavy-700 dark:text-slate-300 space-y-2">
                  <p>Aktuell keine datierten Termine für diese Auswahl.</p>
                  {effectiveCity !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setHeroCity('all')}
                      class="font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                    >
                      Alle Städte anzeigen →
                    </button>
                  )}
                </div>
              ) : (
                <HeroHighlights
                  variant={variant}
                  events={highlights}
                  onOpenCalendarMenu={onOpenCalendarMenu}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
