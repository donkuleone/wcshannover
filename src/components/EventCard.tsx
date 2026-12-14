import { trackUmamiEvent } from '../lib/analytics.ts';
import { buildGoogleMapsDirectionsUrl, buildGoogleMapsPlaceUrl } from '../lib/calendar.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import { formatEventDateDisplay, getEventLinks } from '../lib/events.ts';
import { getCategoryLabel } from '../lib/filter.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

interface EventCardProps {
  event: WcsEvent;
  isHighlighted?: boolean;
  isOverlayWsdc?: boolean;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onFocusOnMap?: (ev: WcsEvent) => void;
  onHoverEvent?: (eventId: string | null) => void;
}

export function EventCard({
  event,
  isHighlighted = false,
  isOverlayWsdc = false,
  onOpenCalendarMenu,
  onFocusOnMap,
  onHoverEvent,
}: EventCardProps) {
  const links = getEventLinks(event);
  const wsdcFlag = event.wsdc ? 'ja' : 'nein';
  const badgeColor = event.wsdc ? CATEGORY_COLORS.wsdc : CATEGORY_COLORS[event.kategorie];
  const badgeLabel = event.wsdc ? '★ WSDC-Festival' : getCategoryLabel(event.kategorie);

  const mapsPlaceUrl = buildGoogleMapsPlaceUrl(event);
  const mapsDirUrl = buildGoogleMapsDirectionsUrl(event);

  return (
    <article
      id={`event-${event.id}`}
      onMouseEnter={() => onHoverEvent?.(event.id)}
      onMouseLeave={() => onHoverEvent?.(null)}
      class={`rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border p-4 sm:p-5 space-y-3 shadow-sm transition-all ${
        isHighlighted
          ? 'border-wcsPink-500 ring-2 ring-wcsPink-500/30'
          : 'border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsNavy-300 dark:hover:border-slate-600'
      } ${isOverlayWsdc ? 'border-l-4 border-l-violet-600 dark:border-l-violet-500' : ''}`}
    >
      {/* Kopfzeile: Kategorie / WSDC-Badge & Region */}
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span
          class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white"
          style={{ backgroundColor: badgeColor }}
        >
          {badgeLabel}
        </span>

        <span class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
          {event.regionLabel}
        </span>
      </div>

      {/* Titel, Datum & Uhrzeit */}
      <div class="space-y-1">
        <h3 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
          {event.titel}
        </h3>
        <p class="text-xs sm:text-sm font-semibold text-wcsPink-600 dark:text-wcsPink-400">
          {formatEventDateDisplay(event)}
          {event.uhrzeit ? ` · ${event.uhrzeit}` : ''}
        </p>
      </div>

      {/* Details: Ort, Veranstalter, Preis, Beschreibung */}
      <div class="space-y-1.5 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300">
        {event.ort && (
          <p class="flex items-start gap-1.5">
            <span class="text-wcsNavy-500 dark:text-slate-400 shrink-0" aria-hidden="true">
              📍
            </span>
            <span>{event.ort}</span>
          </p>
        )}

        {(event.veranstalter || event.preis) && (
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
            {event.veranstalter && (
              <span class="font-semibold text-wcsNavy-700 dark:text-slate-300">
                {event.veranstalter}
              </span>
            )}
            {event.veranstalter && event.preis ? ' · ' : ''}
            {event.preis && <span>{event.preis}</span>}
          </p>
        )}

        {event.beschreibung && (
          <p class="text-xs text-wcsNavy-700/90 dark:text-slate-300/90 leading-relaxed pt-0.5">
            {event.beschreibung}
          </p>
        )}
      </div>

      {/* Geo-Pills + Kalender + Feste Link-Hierarchie */}
      <div class="pt-3 border-t border-wcsNavy-200/75 dark:border-slate-700/75 flex flex-wrap items-center justify-between gap-2">
        {/* Linke Gruppe: Geo-Pills & Zum Kalender */}
        <div class="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          {onFocusOnMap && event.lat !== null && event.lng !== null && (
            <button
              type="button"
              onClick={() => {
                trackUmamiEvent('Karte: Event fokussieren', {
                  titel: event.titel,
                  wsdc: wsdcFlag,
                });
                onFocusOnMap(event);
              }}
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors cursor-pointer"
            >
              <span>Karte</span>
            </button>
          )}

          <a
            href={mapsPlaceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackUmamiEvent('Google Maps (Liste)', { wsdc: wsdcFlag })}
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors"
          >
            <span>Maps ↗</span>
          </a>

          <a
            href={mapsDirUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackUmamiEvent('Google Maps (Route)', { bereich: 'Liste', wsdc: wsdcFlag })
            }
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors"
          >
            <span>Route ↗</span>
          </a>

          <button
            type="button"
            onClick={(e) => onOpenCalendarMenu(event, 'Liste', e.currentTarget)}
            class="calendar-menu-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors cursor-pointer"
          >
            <span>Zum Kalender</span>
            <span class="wcs-cal-chevron text-[10px]">▾</span>
          </button>
        </div>

        {/* Rechte Gruppe: Feste Link-Hierarchie (Quelle ↗ / Website ↗ / Anmeldung ↗) */}
        {(links.quelle || links.website || links.anmeldung) && (
          <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
            {links.quelle && (
              <a
                href={links.quelle}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackUmamiEvent('Event-Link', {
                    typ: 'quelle',
                    bereich: 'Liste',
                    wsdc: wsdcFlag,
                  })
                }
                class="text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                Quelle ↗
              </a>
            )}
            {links.website && (
              <a
                href={links.website}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackUmamiEvent('Event-Link', {
                    typ: 'website',
                    bereich: 'Liste',
                    wsdc: wsdcFlag,
                  })
                }
                class="px-3 py-1.5 rounded-xl border border-wcsNavy-200 dark:border-slate-600 bg-wcsNavy-100/80 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors"
              >
                Website ↗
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
                    bereich: 'Liste',
                    wsdc: wsdcFlag,
                  })
                }
                class="px-3 py-1.5 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-colors"
              >
                Anmeldung ↗
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
