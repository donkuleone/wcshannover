import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { buildGoogleMapsDirectionsUrl, buildGoogleMapsPlaceUrl } from '../lib/calendar.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import { formatEventDateDisplay, getEventLinks, getRegistrationLinkLabel } from '../lib/events.ts';
import {
  REGIONAL_RADIUS_KM,
  getCategoryLabel,
  getInklPartyLabel,
  isProEvent,
  type FilterState,
} from '../lib/filter.ts';
import {
  HANNOVER_COORDS,
  calculateHaversineKm,
  formatCityDisplayName,
  formatRadiusKm,
} from '../lib/geo.ts';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  pickPublic,
  t,
  type Locale,
} from '../lib/i18n.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';

interface EventMapProps {
  filteredEvents: readonly WcsEvent[];
  filterState: FilterState;
  loading: boolean;
  isVisible: boolean;
  hoveredEventId: string | null;
  focusRequest: { event: WcsEvent; nonce: number } | null;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onCloseCalendarMenu: () => void;
  standalone?: boolean;
  radiusCenter?: readonly [number, number];
  fullPageHref?: string;
}

interface PinGroup {
  key: string;
  lat: number;
  lng: number;
  label: string;
  distanceKm: number;
  distanceFromCenterKm: number;
  events: WcsEvent[];
}

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPopupEventRowHtml(
  ev: WcsEvent,
  isMulti: boolean,
  locale: Locale,
): string {
  const links = getEventLinks(ev);
  const wsdcFlag = ev.wsdc ? 'ja' : 'nein';
  const isProWorkshop = isProEvent(ev);
  const proFlag = isProWorkshop ? 'ja' : 'nein';
  const badgeColor = ev.wsdc
    ? CATEGORY_COLORS.wsdc
    : isProWorkshop
      ? CATEGORY_COLORS.proWorkshop
      : CATEGORY_COLORS[ev.kategorie];
  const badgeText = ev.wsdc
    ? t('card.badge.wsdc', locale)
    : isProWorkshop
      ? t('card.badge.pro', locale)
      : getCategoryLabel(ev.kategorie, getCurrentPublicLocale());
  const inklPartyLabel = getInklPartyLabel(ev.inklParty, getCurrentPublicLocale());
  const inklPartyBadgeHtml = inklPartyLabel
    ? `<span style="display:inline-block;padding:0.1rem 0.4rem;border-radius:9999px;font-size:10px;font-weight:700;${
        ev.inklParty === 'offen'
          ? 'background:rgba(232,62,140,0.14);color:#be185d;border:1px solid rgba(232,62,140,0.3);'
          : 'background:rgba(99,102,241,0.12);color:#4338ca;border:1px solid rgba(99,102,241,0.28);'
      }">${escapeHtml(inklPartyLabel)}</span>`
    : '';
  const mapsUrl = buildGoogleMapsPlaceUrl(ev);
  const routeUrl = buildGoogleMapsDirectionsUrl(ev);

  const linkHtmlParts: string[] = [];
  if (links.quelle) {
    linkHtmlParts.push(
      `<a href="${escapeHtml(links.quelle)}" target="_blank" rel="noopener noreferrer" data-popup-link="quelle" data-popup-wsdc="${wsdcFlag}" data-popup-pro="${proFlag}" style="font-size:11px;font-weight:600;color:#64748b;text-decoration:none;">${escapeHtml(t('common.source', locale))} ↗</a>`,
    );
  }
  if (links.website) {
    linkHtmlParts.push(
      `<a href="${escapeHtml(links.website)}" target="_blank" rel="noopener noreferrer" data-popup-link="website" data-popup-wsdc="${wsdcFlag}" data-popup-pro="${proFlag}" class="wcs-popup-geo-btn">${escapeHtml(t('common.website', locale))} ↗</a>`,
    );
  }
  if (links.anmeldung) {
    linkHtmlParts.push(
      `<a href="${escapeHtml(links.anmeldung)}" target="_blank" rel="noopener noreferrer" data-popup-link="anmeldung" data-popup-wsdc="${wsdcFlag}" data-popup-pro="${proFlag}" style="display:inline-flex;align-items:center;padding:0.25rem 0.55rem;border-radius:0.5rem;font-size:11px;font-weight:700;background:#E83E8C;color:#ffffff;text-decoration:none;">${escapeHtml(getRegistrationLinkLabel(links.anmeldung, locale))} ↗</a>`,
    );
  }

  return `
    <div style="padding:0.55rem 0;border-top:1px solid rgba(148,163,184,0.28);">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.35rem;margin-bottom:0.25rem;">
        <span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:0.25rem;">
          <span style="display:inline-block;padding:0.12rem 0.45rem;border-radius:9999px;font-size:10px;font-weight:700;color:#ffffff;background:${badgeColor};">${escapeHtml(badgeText)}</span>
          ${inklPartyBadgeHtml}
        </span>
        <span style="font-size:10px;font-weight:600;color:#E83E8C;">${escapeHtml(formatEventDateDisplay(ev, locale))}</span>
      </div>
      <div style="font-size:12px;font-weight:800;line-height:1.3;margin-bottom:0.2rem;">${escapeHtml(ev.titel)}</div>
      ${isMulti && ev.ort ? `<div style="font-size:11px;opacity:0.8;margin-bottom:0.25rem;">${escapeHtml(ev.ort)}</div>` : ''}
      <div style="display:flex;flex-wrap:wrap;gap:0.3rem;margin-top:0.35rem;">
        <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" data-popup-maps="place" data-popup-wsdc="${wsdcFlag}" data-popup-pro="${proFlag}" class="wcs-popup-geo-btn">Google Maps ↗</a>
        <a href="${escapeHtml(routeUrl)}" target="_blank" rel="noopener noreferrer" data-popup-maps="route" data-popup-wsdc="${wsdcFlag}" data-popup-pro="${proFlag}" class="wcs-popup-geo-btn">${escapeHtml(t('common.route', locale))} ↗</a>
        <button type="button" data-popup-cal-id="${escapeHtml(ev.id)}" class="wcs-popup-geo-btn calendar-menu-btn">${escapeHtml(t('common.addToCalendar', locale))} <span class="wcs-cal-chevron">▾</span></button>
      </div>
      ${linkHtmlParts.length > 0 ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.35rem;margin-top:0.35rem;">${linkHtmlParts.join('')}</div>` : ''}
    </div>
  `;
}

function buildPopupHtml(group: PinGroup, locale: Locale = getCurrentLocale()): string {
  const isMulti = group.events.length > 1;
  const distLine =
    ACTIVE_BRAND.id !== 'sugarpush' && group.distanceKm >= 10
      ? ` · ${escapeHtml(t('map.popupFromHannover', locale, { km: formatRadiusKm(group.distanceKm) }))}`
      : '';

  const rowsHtml = group.events.map((ev) => buildPopupEventRowHtml(ev, isMulti, locale)).join('');

  return `
    <div class="wcs-popup-body">
      <div style="margin-bottom:0.45rem;">
        <div style="font-size:12px;font-weight:800;line-height:1.25;">${escapeHtml(group.label)}</div>
        <div style="font-size:10.5px;opacity:0.75;margin-top:0.15rem;">${group.events.length} ${group.events.length === 1 ? t('map.popupEventSingle', locale) : t('map.popupEventPlural', locale)}${distLine}</div>
      </div>
      <div class="wcs-popup-events-scroll">
        ${rowsHtml}
      </div>
    </div>
  `;
}

export function EventMap({
  filteredEvents,
  filterState,
  loading,
  isVisible,
  hoveredEventId,
  focusRequest,
  onOpenCalendarMenu,
  onCloseCalendarMenu,
  standalone = false,
  radiusCenter = HANNOVER_COORDS,
  fullPageHref,
}: EventMapProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const markerByEventIdRef = useRef<Map<string, L.Marker>>(new Map());
  const eventsByIdRef = useRef<Map<string, WcsEvent>>(new Map());
  const matchedCoordsRef = useRef<L.LatLngTuple[]>([]);
  const needsFitRef = useRef(true);
  const [expanded, setExpanded] = useState(false);

  const openCalRef = useRef(onOpenCalendarMenu);
  openCalRef.current = onOpenCalendarMenu;
  const closeCalRef = useRef(onCloseCalendarMenu);
  closeCalRef.current = onCloseCalendarMenu;

  useEffect(() => {
    const map = new Map<string, WcsEvent>();
    for (const ev of filteredEvents) map.set(ev.id, ev);
    eventsByIdRef.current = map;
  }, [filteredEvents]);

  // Events nach Standort gruppieren (ausschließlich aktiv gefilterte Events mit Koordinaten)
  const pinGroups = useMemo<PinGroup[]>(() => {
    const seen = new Set<string>();
    const map = new Map<string, PinGroup>();
    for (const ev of filteredEvents) {
      if (ev.lat === null || ev.lng === null || seen.has(ev.id)) continue;
      seen.add(ev.id);
      const key = `${ev.lat.toFixed(4)},${ev.lng.toFixed(4)}`;
      let group = map.get(key);
      if (!group) {
        const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
        const dist = calculateHaversineKm(HANNOVER_COORDS, [ev.lat, ev.lng]);
        const distFromCenter = calculateHaversineKm(radiusCenter, [ev.lat, ev.lng]);
        group = {
          key,
          lat: ev.lat,
          lng: ev.lng,
          label: ev.ort || cityName,
          distanceKm: dist,
          distanceFromCenterKm: distFromCenter,
          events: [],
        };
        map.set(key, group);
      }
      group.events.push(ev);
    }
    return [...map.values()];
  }, [filteredEvents, radiusCenter]);

  // Leaflet-Karte einmalig erst bei erster Sichtbarkeit initialisieren (ausschließlich OpenStreetMap Kacheln)
  useEffect(() => {
    const container = mapElRef.current;
    if (!isVisible || !container || mapInstanceRef.current) return;

    const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
    const map = L.map(container, {
      center: isSugarPush ? [50.5, 10.5] : [HANNOVER_COORDS[0], HANNOVER_COORDS[1]],
      zoom: isSugarPush ? 4 : 11,
      minZoom: 1,
      worldCopyJump: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    map.on('popupopen', (e) => {
      container.classList.add('wcs-map-popup-open');
      const popupEl = e.popup.getElement();
      if (!popupEl) return;

      popupEl.querySelectorAll<HTMLButtonElement>('[data-popup-cal-id]').forEach((btn) => {
        btn.addEventListener('click', (evClick) => {
          evClick.stopPropagation();
          const id = btn.getAttribute('data-popup-cal-id');
          if (!id) return;
          const evObj = eventsByIdRef.current.get(id);
          if (evObj) openCalRef.current(evObj, 'Karte', btn);
        });
      });

      popupEl.querySelectorAll<HTMLAnchorElement>('[data-popup-maps]').forEach((link) => {
        link.addEventListener('click', () => {
          const type = link.getAttribute('data-popup-maps');
          const wsdc = link.getAttribute('data-popup-wsdc') || 'nein';
          const pro = link.getAttribute('data-popup-pro') || 'nein';
          if (type === 'route') {
            trackUmamiEvent('Google Maps (Route)', { bereich: 'Karte', wsdc, pro });
          } else {
            trackUmamiEvent('Google Maps (Pin)', { wsdc, pro });
          }
        });
      });

      popupEl.querySelectorAll<HTMLAnchorElement>('[data-popup-link]').forEach((link) => {
        link.addEventListener('click', () => {
          const typ = link.getAttribute('data-popup-link') || 'website';
          const wsdc = link.getAttribute('data-popup-wsdc') || 'nein';
          const pro = link.getAttribute('data-popup-pro') || 'nein';
          trackUmamiEvent('Event-Link', { typ, bereich: 'Karte', wsdc, pro });
        });
      });
    });

    map.on('popupclose', () => {
      container.classList.remove('wcs-map-popup-open');
      closeCalRef.current();
    });

    map.on('movestart', () => {
      closeCalRef.current();
    });

    mapInstanceRef.current = map;
    markersLayerRef.current = markersLayer;
  }, [isVisible]);

  // Leaflet-Instanz erst beim Unmount der Komponente aufräumen (Tab-Wechsel behält die Instanz)
  useEffect(() => {
    return () => {
      const map = mapInstanceRef.current;
      if (!map) return;
      try {
        map.stop();
      } catch {
        /* ignore */
      }
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      radiusCircleRef.current = null;
    };
  }, []);

  const fitToCurrentView = (map: L.Map) => {
    const size = map.getSize();
    if (size.x === 0 || size.y === 0) {
      needsFitRef.current = true;
      return;
    }
    needsFitRef.current = false;
    map.setMinZoom(
      expanded
        ? Math.max(1, Math.ceil(Math.log2(Math.max(size.y, 1) / 256)))
        : size.x < 520
          ? 0
          : 1,
    );
    const fitPadding: L.PointTuple = size.x < 450 ? [18, 18] : [28, 28];
    const coords = matchedCoordsRef.current;
    const includeCircle = Boolean(radiusCircleRef.current) && filterState.city === 'all';

    if (coords.length > 0) {
      if (coords.length === 1 && !includeCircle) {
        map.setView(coords[0], 13, { animate: false });
        return;
      }
      const bounds = L.latLngBounds(coords);
      if (includeCircle && radiusCircleRef.current) {
        bounds.extend(radiusCircleRef.current.getBounds());
      }
      map.fitBounds(bounds, {
        padding: fitPadding,
        maxZoom: includeCircle ? 12 : 13,
        animate: false,
      });
    } else if (radiusCircleRef.current) {
      map.fitBounds(radiusCircleRef.current.getBounds(), {
        padding: size.x < 450 ? [16, 16] : [24, 24],
        maxZoom: 12,
        animate: false,
      });
    } else {
      map.setView([radiusCenter[0], radiusCenter[1]], 11, { animate: false });
    }
  };

  const fitToCurrentViewRef = useRef(fitToCurrentView);
  fitToCurrentViewRef.current = fitToCurrentView;
  const prevExpandedRef = useRef(expanded);

  // Karte bei Sichtbarkeitswechsel (Mobil-/Seitenleisten-Tab) oder Vollbild neu vermessen
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (prevExpandedRef.current !== expanded) {
      prevExpandedRef.current = expanded;
      needsFitRef.current = true;
    }
    if (!map || !isVisible) return;
    const syncSizeAndFit = () => {
      if (mapInstanceRef.current !== map) return;
      map.invalidateSize({ animate: false });
      if (needsFitRef.current) {
        fitToCurrentViewRef.current(map);
      }
    };
    const rafId = window.requestAnimationFrame(syncSizeAndFit);
    const timer = window.setTimeout(syncSizeAndFit, 140);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [isVisible, expanded]);

  // Escape schließt Vollbild-Ansicht (Capture-Phase, damit Leaflet Escape nicht abfängt) + Scroll-Lock
  useEffect(() => {
    if (!expanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        trackUmamiEvent('Karte: Vollbild', { status: 'schließen' });
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey, true);
    };
  }, [expanded]);

  // Marker + Umkreis-Kreis synchronisieren & Zoom anpassen (pausiert, solange Karte versteckt ist)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!isVisible || !map || !layer) {
      return;
    }

    layer.clearLayers();
    markerByEventIdRef.current.clear();

    const matchedCoords: L.LatLngTuple[] = [];

    for (const group of pinGroups) {
      const activeEvents = group.events;
      const primary = activeEvents[0];
      const primaryIsPro = isProEvent(primary);
      const allStarred = activeEvents.every((e) => e.wsdc || isProEvent(e));
      const pinColor = primary.wsdc
        ? CATEGORY_COLORS.wsdc
        : primaryIsPro
          ? CATEGORY_COLORS.proWorkshop
          : CATEGORY_COLORS[primary.kategorie];
      const count = activeEvents.length;
      const pinLabel = allStarred ? (count > 1 ? `★${count}` : '★') : String(count);

      const icon = L.divIcon({
        className: '',
        html: `<div class="wcs-map-pin" style="background-color:${pinColor};">${escapeHtml(pinLabel)}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -14],
      });

      const marker = L.marker([group.lat, group.lng], {
        icon,
        zIndexOffset: primary.wsdc || primaryIsPro ? 450 : 600,
      });

      marker.bindPopup(() => buildPopupHtml(group, getCurrentLocale()), { maxWidth: 290 });
      marker.addTo(layer);

      for (const ev of group.events) {
        markerByEventIdRef.current.set(ev.id, marker);
      }
      matchedCoords.push([group.lat, group.lng]);
    }

    matchedCoordsRef.current = matchedCoords;

    // Umkreis-Kreis ab Hannover synchronisieren
    if (radiusCircleRef.current) {
      radiusCircleRef.current.remove();
      radiusCircleRef.current = null;
    }
    if (filterState.maxRadius !== null && filterState.maxRadius > 0) {
      const circleColor =
        filterState.wsdcMode === 'only'
          ? CATEGORY_COLORS.wsdc
          : filterState.proWorkshopMode === 'only'
            ? CATEGORY_COLORS.proWorkshop
            : CATEGORY_COLORS.party;
      radiusCircleRef.current = L.circle([radiusCenter[0], radiusCenter[1]], {
        radius: filterState.maxRadius * 1000,
        color: circleColor,
        weight: 2,
        dashArray: '6 6',
        fillColor: circleColor,
        fillOpacity: 0.06,
        interactive: false,
      }).addTo(map);
    }

    // Smart-Fit: erst bei sichtbarer Container-Größe anwenden, sonst für nächsten Tab-Wechsel merken
    map.invalidateSize({ animate: false });
    fitToCurrentView(map);
  }, [
    isVisible,
    pinGroups,
    filterState.city,
    filterState.maxRadius,
    filterState.wsdcMode,
    filterState.proWorkshopMode,
    radiusCenter,
  ]);

  // Desktop-Hover-Highlight aus Event-Liste
  useEffect(() => {
    markerByEventIdRef.current.forEach((marker) => {
      const el = marker.getElement()?.querySelector('.wcs-map-pin');
      el?.classList.remove('wcs-map-pin-hover');
    });
    if (!hoveredEventId) return;
    const marker = markerByEventIdRef.current.get(hoveredEventId);
    const el = marker?.getElement()?.querySelector('.wcs-map-pin');
    el?.classList.add('wcs-map-pin-hover');
  }, [hoveredEventId]);

  // Event gezielt auf Karte fokussieren („Karte“-Button auf EventCard)
  useEffect(() => {
    if (!focusRequest) return;
    const map = mapInstanceRef.current;
    const marker = markerByEventIdRef.current.get(focusRequest.event.id);
    if (!map || !marker) return;

    needsFitRef.current = false;
    const ll = marker.getLatLng();
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      map.setView(ll, Math.max(map.getZoom(), 13), { animate: true });
      map.closePopup();
      const pinEl = marker.getElement()?.querySelector('.wcs-map-pin');
      if (pinEl) {
        pinEl.classList.remove('wcs-map-pin-pulse');
        void (pinEl as HTMLElement).offsetWidth;
        pinEl.classList.add('wcs-map-pin-pulse');
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [focusRequest]);

  const handleQuickZoom = (scope: 'Hannover' | 'Region' | 'Europe' | 'World' | 'WSDC' | 'Pro') => {
    const map = mapInstanceRef.current;
    if (!map) return;
    trackUmamiEvent('Karte: Ansicht', { aktion: scope });

    if (scope === 'Hannover') {
      map.setView([HANNOVER_COORDS[0], HANNOVER_COORDS[1]], 12, { animate: true });
      return;
    }

    if (scope === 'Europe') {
      map.setView([50.5, 10.5], 4, { animate: true });
      return;
    }

    if (scope === 'World') {
      const size = map.getSize();
      const minZoom = expanded
        ? Math.max(1, Math.ceil(Math.log2(Math.max(size.y, 1) / 256)))
        : size.x < 520
          ? 0
          : 1;
      map.setMinZoom(minZoom);
      map.setView([25, 0], Math.max(minZoom, size.x < 520 ? 1 : 2), { animate: true });
      return;
    }

    const targets =
      scope === 'WSDC'
        ? pinGroups.filter((g) => g.events.some((e) => e.wsdc))
        : scope === 'Pro'
          ? pinGroups.filter((g) => g.events.some((e) => isProEvent(e)))
          : pinGroups.filter((g) => g.distanceFromCenterKm <= REGIONAL_RADIUS_KM);

    if (targets.length > 0) {
      const size = map.getSize();
      map.setMinZoom(
        expanded
          ? Math.max(1, Math.ceil(Math.log2(Math.max(size.y, 1) / 256)))
          : size.x < 520
            ? 0
            : 1,
      );
      map.fitBounds(
        L.latLngBounds(targets.map((g) => [g.lat, g.lng] as L.LatLngTuple)),
        { padding: size.x < 450 ? [18, 18] : [26, 26], maxZoom: 12 },
      );
    }
  };

  const toggleExpanded = () => {
    setExpanded((prev) => {
      const next = !prev;
      trackUmamiEvent('Karte: Vollbild', { status: next ? 'öffnen' : 'schließen' });
      return next;
    });
  };

  const matchedSpotCount = pinGroups.length;

  return (
    <>
      {expanded && (
        <div
          id="map-expand-backdrop"
          onClick={toggleExpanded}
          aria-hidden="true"
        />
      )}

      <div
        id="event-karte"
        class={`rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-4 space-y-3 ${
          expanded ? 'wcs-map-card-expanded' : ''
        } ${standalone ? 'wcs-map-card-standalone' : ''}`}
      >
        {/* Kopfzeile mit Schnell-Zoom & Vollbild (stabiler Wrapper verhindert Preact-Remount des Karten-Containers) */}
        <div class={expanded ? 'shrink-0 space-y-3' : 'shrink-0'}>
          {expanded ? (
            <>
              {/* Vollbild Zeile 1: Titel & isolierter Schließen-Button oben rechts */}
              <div class="flex items-start justify-between gap-3 pb-2.5 border-b border-wcsNavy-200/80 dark:border-slate-700/80">
                <div class="min-w-0">
                  <h3 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-tight">
                    {t('map.title', locale)}
                  </h3>
                  <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                    {loading
                      ? pickPublic(
                          { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Ładowanie…' },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: `${matchedSpotCount} ${matchedSpotCount === 1 ? 'Standort' : 'Standorte'} im Fokus`,
                            en: `${matchedSpotCount} ${matchedSpotCount === 1 ? 'location' : 'locations'} in view`,
                            fr: `${matchedSpotCount} ${matchedSpotCount === 1 ? 'lieu affiché' : 'lieux affichés'}`,
                            pl: `${matchedSpotCount} ${matchedSpotCount === 1 ? 'lokalizacja w widoku' : 'lokalizacji w widoku'}`,
                          },
                          pubLocale,
                        )}
                  </p>
                </div>

                <button
                  type="button"
                  id="map-expand-btn"
                  onClick={toggleExpanded}
                  title={t('map.fullscreenClose', locale)}
                  aria-label={t('map.fullscreenClose', locale)}
                  class="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white border border-wcsPink-500 shadow-sm cursor-pointer font-bold text-xs"
                >
                  <span aria-hidden="true">✕</span>
                  <span>{t('common.close', locale)}</span>
                </button>
              </div>

              {/* Vollbild Zeile 2: Schnell-Zoom-Buttons links (diagonal getrennt von Schließen) */}
              <div
                id="map-fullscreen-controls"
                class="flex flex-wrap items-center gap-1.5 text-xs font-bold"
              >
                {ACTIVE_BRAND.id === 'sugarpush' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleQuickZoom('Europe')}
                      class="min-h-[36px] px-3 py-1.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                    >
                      {pickPublic(
                        { de: 'Europa', en: 'Europe', fr: 'Europe', pl: 'Europa' },
                        pubLocale,
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickZoom('World')}
                      class="min-h-[36px] px-3 py-1.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                    >
                      {pickPublic(
                        { de: 'Welt', en: 'World', fr: 'Monde', pl: 'Świat' },
                        pubLocale,
                      )}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleQuickZoom('Hannover')}
                      class="min-h-[36px] px-3 py-1.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                    >
                      Hannover
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickZoom('Region')}
                      class="min-h-[36px] px-3 py-1.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                    >
                      Region
                    </button>
                  </>
                )}
                {filterState.wsdcMode !== 'off' && (
                  <button
                    type="button"
                    onClick={() => handleQuickZoom('WSDC')}
                    class="min-h-[36px] px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-400/50 text-violet-700 dark:text-violet-300 hover:bg-violet-500/25 cursor-pointer"
                  >
                    ★ WSDC
                  </button>
                )}
                {filterState.proWorkshopMode !== 'off' && (
                  <button
                    type="button"
                    onClick={() => handleQuickZoom('Pro')}
                    class="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-500/15 border border-teal-500/50 text-teal-700 dark:text-teal-300 hover:bg-teal-500/25 cursor-pointer"
                  >
                    ★ Pro
                  </button>
                )}
              </div>
            </>
          ) : (
            <div class="space-y-2.5">
              {/* Zeile 1: Titel & klar erkennbarer Vollbild-Button oben rechts */}
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <h3 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white leading-tight">
                    {t('map.title', locale)}
                  </h3>
                  <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                    {loading
                      ? pickPublic(
                          { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Ładowanie…' },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: `${matchedSpotCount} ${matchedSpotCount === 1 ? 'Standort' : 'Standorte'} im Fokus`,
                            en: `${matchedSpotCount} ${matchedSpotCount === 1 ? 'location' : 'locations'} in view`,
                            fr: `${matchedSpotCount} ${matchedSpotCount === 1 ? 'lieu affiché' : 'lieux affichés'}`,
                            pl: `${matchedSpotCount} ${matchedSpotCount === 1 ? 'lokalizacja w widoku' : 'lokalizacji w widoku'}`,
                          },
                          pubLocale,
                        )}
                  </p>
                </div>

                <button
                  type="button"
                  id="map-expand-btn"
                  onClick={toggleExpanded}
                  title={t('map.fullscreenOpen', locale)}
                  aria-label={t('map.fullscreenOpen', locale)}
                  class="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-wcsPink-500/12 dark:bg-wcsPink-500/20 text-wcsPink-700 dark:text-wcsPink-300 border border-wcsPink-500/40 dark:border-wcsPink-400/45 hover:bg-wcsPink-500 hover:text-white hover:border-wcsPink-500 dark:hover:bg-wcsPink-500 dark:hover:text-white dark:hover:border-wcsPink-500 shadow-xs transition-colors cursor-pointer"
                >
                  <svg
                    class="w-3.5 h-3.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M3.75 9V5.25A1.5 1.5 0 0 1 5.25 3.75H9M15 3.75h3.75a1.5 1.5 0 0 1 1.5 1.5V9M20.25 15v3.75a1.5 1.5 0 0 1-1.5 1.5H15M9 20.25H5.25a1.5 1.5 0 0 1-1.5-1.5V15"
                    />
                  </svg>
                  <span>
                    {pickPublic(
                      { de: 'Vollbild', en: 'Fullscreen', fr: 'Plein écran', pl: 'Pełny ekran' },
                      pubLocale,
                    )}
                  </span>
                </button>
              </div>

              {/* Zeile 2: Schnell-Zoom-Buttons */}
              <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                {ACTIVE_BRAND.id === 'sugarpush' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleQuickZoom('Europe')}
                      class="px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                    >
                      {pickPublic(
                        { de: 'Europa', en: 'Europe', fr: 'Europe', pl: 'Europa' },
                        pubLocale,
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickZoom('World')}
                      class="px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                    >
                      {pickPublic(
                        { de: 'Welt', en: 'World', fr: 'Monde', pl: 'Świat' },
                        pubLocale,
                      )}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleQuickZoom('Hannover')}
                      class="px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                    >
                      Hannover
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickZoom('Region')}
                      class="px-2.5 py-1 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 cursor-pointer"
                    >
                      Region
                    </button>
                  </>
                )}
                {filterState.wsdcMode !== 'off' && (
                  <button
                    type="button"
                    onClick={() => handleQuickZoom('WSDC')}
                    class="px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-400/50 text-violet-700 dark:text-violet-300 hover:bg-violet-500/25 cursor-pointer"
                  >
                    ★ WSDC
                  </button>
                )}
                {filterState.proWorkshopMode !== 'off' && (
                  <button
                    type="button"
                    onClick={() => handleQuickZoom('Pro')}
                    class="px-2.5 py-1 rounded-lg bg-teal-500/15 border border-teal-500/50 text-teal-700 dark:text-teal-300 hover:bg-teal-500/25 cursor-pointer"
                  >
                    ★ Pro
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Karten-Container (kein class-Prop auf #events-map-container, damit Leaflet-Klassen erhalten bleiben) */}
        <div
          id="events-map-wrapper"
          class="relative isolate rounded-2xl overflow-hidden border border-wcsNavy-200 dark:border-slate-700"
        >
          <div ref={mapElRef} id="events-map-container" />

          {loading && (
            <div
              id="map-loading-overlay"
              class="absolute inset-0 z-30 flex items-center justify-center bg-wcsNavy-50/80 dark:bg-wcsNavy-900/80 text-xs font-bold text-wcsNavy-700 dark:text-slate-300"
            >
              {pickPublic(
                { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Ładowanie…' },
                pubLocale,
              )}
            </div>
          )}
        </div>

        {/* Fußzeile: Hinweis & Große Karte */}
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-wcsNavy-500 dark:text-slate-400">
          <span>
            {pickPublic(
              {
                de: 'Pins anklicken für Details & Route',
                en: 'Click pins for details & directions',
                fr: 'Cliquez sur un repère pour les détails et l’itinéraire',
                pl: 'Kliknij znacznik, aby zobaczyć szczegóły i trasę',
              },
              pubLocale,
            )}
          </span>
          {!expanded && fullPageHref && (
            <a
              id="map-fullpage-link"
              href={fullPageHref}
              rel={fullPageHref.includes('?') ? 'nofollow' : undefined}
              onClick={() => trackUmamiEvent('Kontext-Link: Planer', { ziel: 'karte' })}
              class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
            >
              {t('map.openFullPage', locale)}
            </a>
          )}
        </div>
      </div>
    </>
  );
}
