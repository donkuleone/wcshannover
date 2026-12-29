import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { formatBoardCountChipText, type BoardEventCounts } from '../lib/board.ts';
import { fetchBoardCountsOnce, getCachedBoardCounts } from '../lib/boardClient.ts';
import { CATEGORY_COLORS } from '../lib/config.ts';
import { loadCoursesWithTranslations, loadEventsPayloadWithFallback } from '../lib/d1Client.ts';
import { formatEventDateDisplay, getEventLinks, getTodayIso } from '../lib/events.ts';
import { isProEvent } from '../lib/filter.ts';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  getLocalizedRoute,
  pickPublic,
  t,
  type PublicLocale,
} from '../lib/i18n.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import {
  computeCountryEventStats,
  escapeTooltipHtml,
  formatCountryEventSummary,
  type CountryCoverageStats,
} from '../lib/coverageScope.ts';
import { classifyTicketStatus } from '../lib/travel.ts';
import type { WcsEvent } from '../lib/types.ts';
import {
  ALL_WORLD_EVENT_TYPES,
  buildLocationClusters,
  type WorldEventType,
} from '../lib/worldMapClusters.ts';

export type { WorldEventType };
type TimeframeOption = '3m' | '6m' | '12m' | 'all';
type MapViewMode = 'clusters' | 'pins';

const ALL_TYPES = ALL_WORLD_EVENT_TYPES;

const TYPE_COLORS: Record<WorldEventType, string> = {
  wsdc: CATEGORY_COLORS.wsdc, // Violet (#7c3aed)
  pro: CATEGORY_COLORS.proWorkshop, // Teal (#0d9488)
  social: CATEGORY_COLORS.party, // Pink (#E83E8C)
  workshop: CATEGORY_COLORS.workshop, // Amber (#f59e0b)
  course: CATEGORY_COLORS.kurs, // Sky (#0ea5e9)
};

const TYPE_CLUSTER_BG: Record<WorldEventType, string> = {
  wsdc: 'rgba(124, 58, 237, 0.88)',
  pro: 'rgba(13, 148, 136, 0.88)',
  social: 'rgba(232, 62, 140, 0.86)',
  workshop: 'rgba(245, 158, 11, 0.88)',
  course: 'rgba(14, 165, 233, 0.86)',
};

function classifyWorldEventType(ev: WcsEvent): WorldEventType | null {
  if (ev.wsdc) return 'wsdc';
  if (isProEvent(ev)) return 'pro';
  if (ev.kategorie === 'party') return 'social';
  if (ev.kategorie === 'kurs') return 'course';
  if (ev.kategorie === 'workshop' || ev.kategorie === 'festival') return 'workshop';
  return null;
}

function getTypeLabel(type: WorldEventType, publicLocale: PublicLocale): string {
  switch (type) {
    case 'wsdc':
      return 'WSDC';
    case 'pro':
      return 'Pro';
    case 'social':
      return 'Socials';
    case 'workshop':
      return 'Workshops';
    case 'course':
      return pickPublic({ de: 'Kurse', en: 'Classes', fr: 'Cours', pl: 'Kursy' }, publicLocale);
  }
}

function getBadgeLabel(type: WorldEventType, publicLocale: PublicLocale): string {
  switch (type) {
    case 'wsdc':
      return 'WSDC Registry';
    case 'pro':
      return pickPublic({ de: 'Pro-Event', en: 'Pro Event', fr: 'Événement Pro', pl: 'Wydarzenie Pro' }, publicLocale);
    case 'social':
      return 'Social / Party';
    case 'workshop':
      return 'Workshop';
    case 'course':
      return pickPublic({ de: 'Kurs', en: 'Class', fr: 'Cours', pl: 'Kurs' }, publicLocale);
  }
}

function hasValidCoords(ev: WcsEvent): ev is WcsEvent & { lat: number; lng: number } {
  return (
    typeof ev.lat === 'number' &&
    typeof ev.lng === 'number' &&
    Number.isFinite(ev.lat) &&
    Number.isFinite(ev.lng) &&
    Math.abs(ev.lat) <= 90 &&
    Math.abs(ev.lng) <= 180
  );
}

function isWithinTimeframe(ev: WcsEvent, timeframe: TimeframeOption, todayIso: string): boolean {
  if (timeframe === 'all') return true;
  const target = ev.endDatum || ev.datum;
  if (!target) return true;
  if (target < todayIso) return false;
  const months = timeframe === '3m' ? 3 : timeframe === '6m' ? 6 : 12;
  const cutoff = new Date(`${todayIso}T00:00:00Z`);
  cutoff.setUTCMonth(cutoff.getUTCMonth() + months);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  return ev.datum <= cutoffIso;
}

function readInitialUrlState(): {
  types: Set<WorldEventType>;
  timeframe: TimeframeOption;
  viewMode: MapViewMode;
  query: string;
} {
  const defaults = {
    types: new Set<WorldEventType>(['wsdc']),
    timeframe: '12m' as TimeframeOption,
    viewMode: 'clusters' as MapViewMode,
    query: '',
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTypes = params.get('types');
    if (rawTypes) {
      if (rawTypes === 'all') {
        defaults.types = new Set<WorldEventType>(ALL_TYPES);
      } else if (rawTypes === 'none') {
        defaults.types = new Set<WorldEventType>();
      } else {
        const parsed = rawTypes
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter((s): s is WorldEventType =>
            ALL_TYPES.includes(s as WorldEventType),
          );
        if (parsed.length > 0) {
          defaults.types = new Set(parsed);
        }
      }
    }
    const rawT = params.get('t');
    if (rawT === '3m' || rawT === '6m' || rawT === '12m' || rawT === 'all') {
      defaults.timeframe = rawT;
    }
    const rawView = params.get('view');
    if (rawView === 'clusters' || rawView === 'pins') {
      defaults.viewMode = rawView;
    }
    const rawQ = params.get('q');
    if (rawQ) defaults.query = rawQ;
  } catch {
    // ignore malformed query string
  }
  return defaults;
}

interface MarkerCluster {
  key: string;
  lat: number;
  lng: number;
  events: Array<{ ev: WcsEvent & { lat: number; lng: number }; type: WorldEventType }>;
  dominantType: WorldEventType;
}

function buildPixelClusters(
  items: readonly { ev: WcsEvent & { lat: number; lng: number }; type: WorldEventType }[],
  map: L.Map,
  cellSizePx: number,
): MarkerCluster[] {
  const buckets = new Map<
    string,
    {
      sumLat: number;
      sumLng: number;
      events: Array<{ ev: WcsEvent & { lat: number; lng: number }; type: WorldEventType }>;
      counts: Record<WorldEventType, number>;
    }
  >();

  for (const item of items) {
    const pt = map.project([item.ev.lat, item.ev.lng], map.getZoom());
    const gx = Math.floor(pt.x / cellSizePx);
    const gy = Math.floor(pt.y / cellSizePx);
    const key = `${gx}:${gy}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        sumLat: 0,
        sumLng: 0,
        events: [],
        counts: { wsdc: 0, pro: 0, social: 0, workshop: 0, course: 0 },
      };
      buckets.set(key, bucket);
    }
    bucket.sumLat += item.ev.lat;
    bucket.sumLng += item.ev.lng;
    bucket.events.push(item);
    bucket.counts[item.type] += 1;
  }

  const clusters: MarkerCluster[] = [];
  for (const [key, bucket] of buckets.entries()) {
    const count = bucket.events.length;
    let dominantType: WorldEventType = 'wsdc';
    let best = -1;
    for (const candidate of ALL_TYPES) {
      if (bucket.counts[candidate] > best) {
        best = bucket.counts[candidate];
        dominantType = candidate;
      }
    }
    clusters.push({
      key,
      lat: bucket.sumLat / count,
      lng: bucket.sumLng / count,
      events: bucket.events,
      dominantType,
    });
  }
  return clusters;
}

function getCoverageStyle(stats: CountryCoverageStats | undefined): L.PathOptions {
  if (!stats) {
    return { stroke: false, fillOpacity: 0, interactive: false };
  }
  const hasWsdc = stats.wsdc > 0;
  const hasPro = stats.pro > 0;
  const hasSocial = stats.social > 0 || stats.workshop > 0;

  if (hasWsdc && hasSocial) {
    return {
      color: '#0F766E',
      weight: 1,
      opacity: 0.55,
      fillColor: '#0D9488',
      fillOpacity: 0.24,
      interactive: true,
    };
  }
  if (hasWsdc && hasPro) {
    return {
      color: '#0369A1',
      weight: 1,
      opacity: 0.5,
      fillColor: '#0284C7',
      fillOpacity: 0.18,
      interactive: true,
    };
  }
  if (!hasWsdc && hasPro) {
    return {
      color: '#B45309',
      weight: 1,
      opacity: 0.5,
      fillColor: '#F59E0B',
      fillOpacity: 0.2,
      interactive: true,
    };
  }
  if (!hasWsdc && hasSocial) {
    return {
      color: '#475569',
      weight: 1,
      opacity: 0.45,
      fillColor: '#64748B',
      fillOpacity: 0.16,
      interactive: true,
    };
  }
  // WSDC only (no Pro, no Socials)
  return {
    color: '#0D9488',
    weight: 1,
    opacity: 0.4,
    fillColor: '#14B8A6',
    fillOpacity: 0.12,
    interactive: true,
  };
}


export function WorldMapPage() {
  const locale = getCurrentLocale();
  const publicLocale = getCurrentPublicLocale();
  const isDe = locale === 'de';
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const [events, setEvents] = useState<WcsEvent[]>([]);
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [countriesGeo, setCountriesGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [showCountries, setShowCountries] = useState(true);

  const initialState = useMemo(() => readInitialUrlState(), []);
  const [activeTypes, setActiveTypes] = useState<Set<WorldEventType>>(initialState.types);
  const [timeframe, setTimeframe] = useState<TimeframeOption>(initialState.timeframe);
  const [viewMode, setViewMode] = useState<MapViewMode>(initialState.viewMode);
  const [searchQuery, setSearchQuery] = useState(initialState.query);
  const [searchInput, setSearchInput] = useState(initialState.query);
  const searchTimerRef = useRef<number | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<WcsEvent | null>(null);
  const [selectedLocationKey, setSelectedLocationKey] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(3);

  const selectedEventRef = useRef<WcsEvent | null>(selectedEvent);
  selectedEventRef.current = selectedEvent;
  const selectedLocationKeyRef = useRef<string | null>(selectedLocationKey);
  selectedLocationKeyRef.current = selectedLocationKey;
  const markerUpdatersRef = useRef<Map<string, (selected: boolean) => void>>(new Map());
  const eventToClusterKeyRef = useRef<Map<string, string>>(new Map());
  const prevSelectedMarkerKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    setSearchInput(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current);
        searchTimerRef.current = null;
      }
    };
  }, []);

  const [boardCountsMap, setBoardCountsMap] = useState<Record<string, BoardEventCounts>>(
    () => getCachedBoardCounts() ?? {},
  );

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const coverageLayerRef = useRef<L.GeoJSON | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/data/countries-110m.geojson')
      .then((res) => (res.ok ? (res.json() as Promise<GeoJSON.FeatureCollection>) : null))
      .then((geo) => {
        if (!cancelled && geo) setCountriesGeo(geo);
      })
      .catch(() => {
        // optional enhancement; map works without shading
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    loadEventsPayloadWithFallback(typeof window !== 'undefined' ? window.location.search : '')
      .then(({ payload }) => {
        if (cancelled) return;
        const rows = Array.isArray(payload.events) ? payload.events : [];
        const activeRows = rows.filter((ev) => !ev.status || ev.status === 'aktiv');
        if (activeRows.some((ev) => ev.kategorie === 'kurs')) {
          setCoursesLoaded(true);
        }
        setEvents((prev) => {
          if (prev.length === 0) return activeRows;
          const byId = new Map<string, WcsEvent>();
          for (const ev of prev) byId.set(ev.id, ev);
          for (const ev of activeRows) byId.set(ev.id, ev);
          return [...byId.values()];
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeTypes.has('course') || coursesLoaded || coursesLoading) return;
    let cancelled = false;
    setCoursesLoading(true);
    loadCoursesWithTranslations()
      .then((payload) => {
        if (cancelled || !payload) return;
        const rows = (Array.isArray(payload.events) ? payload.events : []).filter(
          (ev) => !ev.status || ev.status === 'aktiv',
        );
        setEvents((prev) => {
          const byId = new Map<string, WcsEvent>();
          for (const ev of prev) byId.set(ev.id, ev);
          for (const ev of rows) byId.set(ev.id, ev);
          return [...byId.values()];
        });
        setCoursesLoaded(true);
      })
      .catch(() => {
        // non-fatal: map stays usable without courses
      })
      .finally(() => {
        if (!cancelled) setCoursesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTypes, coursesLoaded, coursesLoading]);

  useEffect(() => {
    let cancelled = false;
    fetchBoardCountsOnce().then((map) => {
      if (!cancelled) setBoardCountsMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync filter state to URL for shareable views
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams();
      if (activeTypes.size === ALL_TYPES.length) {
        params.set('types', 'all');
      } else if (activeTypes.size === 0) {
        params.set('types', 'none');
      } else if (!(activeTypes.size === 1 && activeTypes.has('wsdc'))) {
        params.set('types', [...activeTypes].join(','));
      }
      if (timeframe !== '12m') params.set('t', timeframe);
      if (viewMode !== 'clusters') params.set('view', viewMode);
      const q = searchQuery.trim();
      if (q) params.set('q', q);
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // ignore
    }
  }, [activeTypes, timeframe, viewMode, searchQuery]);

  const todayIso = useMemo(() => getTodayIso(), []);

  // Classify & apply timeframe + search first so chip counts stay accurate
  const baseGeoItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const out: Array<{ ev: WcsEvent & { lat: number; lng: number }; type: WorldEventType }> = [];
    for (const ev of events) {
      if (!hasValidCoords(ev)) continue;
      if (!isWithinTimeframe(ev, timeframe, todayIso)) continue;
      if (q) {
        const hay = `${ev.titel} ${ev.ort} ${ev.regionLabel ?? ''} ${ev.countryCode ?? ''} ${ev.veranstalter ?? ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const type = classifyWorldEventType(ev);
      if (!type) continue;
      out.push({ ev, type });
    }
    return out;
  }, [events, timeframe, todayIso, searchQuery]);

  const typeCounts = useMemo(() => {
    const counts: Record<WorldEventType, number> = { wsdc: 0, pro: 0, social: 0, workshop: 0, course: 0 };
    for (const item of baseGeoItems) {
      counts[item.type] += 1;
    }
    return counts;
  }, [baseGeoItems]);

  // Multi-select OR logic across active types
  const visibleItems = useMemo(() => {
    return baseGeoItems.filter((item) => activeTypes.has(item.type));
  }, [baseGeoItems, activeTypes]);

  const locationClusters = useMemo(() => buildLocationClusters(visibleItems), [visibleItems]);

  const selectedLocationCluster = useMemo(() => {
    if (!selectedLocationKey) return null;
    return locationClusters.find((cluster) => cluster.key === selectedLocationKey) ?? null;
  }, [locationClusters, selectedLocationKey]);

  const uniqueCountries = useMemo(() => {
    const set = new Set<string>();
    for (const item of visibleItems) {
      if (item.ev.countryCode) set.add(item.ev.countryCode.toUpperCase());
    }
    return set.size;
  }, [visibleItems]);

  const coverageByCountry = useMemo(
    () => computeCountryEventStats(baseGeoItems.map((item) => item.ev)),
    [baseGeoItems],
  );

  // Initialize Leaflet map once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [34, 8],
      zoom: 3,
      minZoom: 2,
      maxZoom: 18,
      worldCopyJump: true,
      zoomControl: false,
    });

    // Dedicated pane above tiles (200) and below markers/overlays (400/600)
    const coveragePane = map.createPane('coveragePane');
    coveragePane.style.zIndex = '250';

    const tileUrl = isDe
      ? 'https://tile.openstreetmap.de/{z}/{x}/{y}.png'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    L.tileLayer(tileUrl, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'topleft' }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const onZoomEnd = () => {
      setZoomLevel(map.getZoom());
    };
    map.on('zoomend', onZoomEnd);

    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize();
    });
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      if (coverageLayerRef.current) {
        coverageLayerRef.current.remove();
        coverageLayerRef.current = null;
      }
      map.off('zoomend', onZoomEnd);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [isDe]);

  const showCoverageLayer = showCountries && zoomLevel <= 5;

  // Render subtle country coverage shading (world/continent zoom only)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (coverageLayerRef.current) {
      coverageLayerRef.current.remove();
      coverageLayerRef.current = null;
    }

    if (!showCoverageLayer || !countriesGeo) return;

    const layer = L.geoJSON(countriesGeo, {
      pane: 'coveragePane',
      style: (feature) => {
        const iso = String((feature?.properties as { iso?: string } | null)?.iso ?? '').toUpperCase();
        return getCoverageStyle(coverageByCountry.get(iso));
      },
      onEachFeature: (feature, featureLayer) => {
        const props = (feature?.properties ?? {}) as { iso?: string; nameDe?: string; nameEn?: string };
        const iso = String(props.iso ?? '').toUpperCase();
        const stats = coverageByCountry.get(iso);
        if (!stats) return;
        const name = (isDe ? props.nameDe : props.nameEn) || iso;
        featureLayer.bindTooltip(
          `<strong>${escapeTooltipHtml(name)}</strong><br/><span>${escapeTooltipHtml(formatCountryEventSummary(stats))}</span>`,
          {
          sticky: true,
          direction: 'top',
          opacity: 0.96,
        });
      },
    }).addTo(map);

    coverageLayerRef.current = layer;
  }, [countriesGeo, coverageByCountry, showCoverageLayer, isDe]);

  // Re-render clusters / pins whenever filters, zoom, or viewMode change (NOT on pin selection)
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const updaters = new Map<string, (selected: boolean) => void>();
    const evToCluster = new Map<string, string>();
    const initialSelectedKeys = new Set<string>();
    const curSelectedEventId = selectedEventRef.current?.id ?? null;
    const curSelectedLocKey = selectedLocationKeyRef.current;

    const makeSinglePinIcon = (color: string, isSelected: boolean, sizeBase: number, borderBase: number, shadow: string) => {
      const size = isSelected ? 22 : sizeBase;
      const border = isSelected ? 3 : borderBase;
      return L.divIcon({
        className: 'wcs-world-pin-wrapper',
        html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${border}px solid #ffffff;box-shadow:${shadow};transition:transform .15s;"></span>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
    };

    const makeLocClusterIcon = (count: number, bg: string, isSelected: boolean) => {
      const size = count >= 30 ? 36 : count >= 10 ? 32 : 28;
      const border = isSelected
        ? '3px solid #0F172A'
        : '2.5px solid rgba(255,255,255,0.92)';
      const ring = isSelected
        ? '0 0 0 3px rgba(255,255,255,0.95), 0 4px 14px rgba(15,26,32,0.38)'
        : '0 3px 10px rgba(15,26,32,0.32)';
      return L.divIcon({
        className: 'wcs-world-cluster-wrapper',
        html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#ffffff;font-weight:800;font-size:${count >= 10 ? 12 : 11}px;border:${border};box-shadow:${ring};cursor:pointer;">${escapeTooltipHtml(String(count))}</span>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
    };

    const useClusters = viewMode === 'clusters' && zoomLevel < 9;

    if (useClusters) {
      const clusters = buildPixelClusters(visibleItems, map, 58);
      for (const cluster of clusters) {
        if (cluster.events.length === 1) {
          const single = cluster.events[0];
          const color = TYPE_COLORS[single.type];
          const isSelected = curSelectedEventId === single.ev.id;
          const icon = makeSinglePinIcon(color, isSelected, 16, 2.5, '0 2px 8px rgba(15,26,32,0.35)');
          const marker = L.marker([single.ev.lat, single.ev.lng], {
            icon,
            title: single.ev.titel,
          });
          const key = `event:${single.ev.id}`;
          updaters.set(key, (sel) => {
            marker.setIcon(makeSinglePinIcon(color, sel, 16, 2.5, '0 2px 8px rgba(15,26,32,0.35)'));
          });
          if (isSelected) initialSelectedKeys.add(key);
          marker.on('click', () => {
            setSelectedLocationKey(null);
            setSelectedEvent(single.ev);
            trackUmamiEvent('Weltkarte: Pin geklickt', { typ: single.type });
          });
          marker.addTo(group);
        } else {
          const count = cluster.events.length;
          const size = count >= 30 ? 48 : count >= 10 ? 40 : 34;
          const bg = TYPE_CLUSTER_BG[cluster.dominantType];
          const icon = L.divIcon({
            className: 'wcs-world-cluster-wrapper',
            html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#ffffff;font-weight:800;font-size:${count >= 30 ? 14 : 12}px;border:3px solid rgba(255,255,255,0.85);box-shadow:0 4px 14px rgba(15,26,32,0.28);cursor:pointer;">${escapeTooltipHtml(String(count))}</span>`,
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
          });
          const marker = L.marker([cluster.lat, cluster.lng], { icon });
          marker.on('click', () => {
            const bounds = L.latLngBounds(
              cluster.events.map((item) => [item.ev.lat, item.ev.lng] as [number, number]),
            );
            map.fitBounds(bounds.pad(0.25), { maxZoom: 11 });
          });
          marker.addTo(group);
        }
      }
    } else {
      for (const locCluster of locationClusters) {
        if (locCluster.events.length === 1) {
          const item = locCluster.events[0];
          const color = TYPE_COLORS[item.type];
          const isSelected = curSelectedEventId === item.ev.id;
          const icon = makeSinglePinIcon(color, isSelected, 15, 2, '0 2px 8px rgba(15,26,32,0.32)');
          const marker = L.marker([item.ev.lat, item.ev.lng], {
            icon,
            title: item.ev.titel,
          });
          const key = `event:${item.ev.id}`;
          updaters.set(key, (sel) => {
            marker.setIcon(makeSinglePinIcon(color, sel, 15, 2, '0 2px 8px rgba(15,26,32,0.32)'));
          });
          if (isSelected) initialSelectedKeys.add(key);
          marker.on('click', () => {
            setSelectedLocationKey(null);
            setSelectedEvent(item.ev);
            trackUmamiEvent('Weltkarte: Pin geklickt', { typ: item.type });
          });
          marker.addTo(group);
        } else {
          const count = locCluster.events.length;
          const locKey = `loc:${locCluster.key}`;
          const isSelected =
            curSelectedLocKey === locCluster.key ||
            locCluster.events.some((item) => item.ev.id === curSelectedEventId);
          const bg = TYPE_CLUSTER_BG[locCluster.dominantType];
          const icon = makeLocClusterIcon(count, bg, isSelected);
          const first = locCluster.events[0].ev;
          const marker = L.marker([locCluster.lat, locCluster.lng], {
            icon,
            title: `${first.ort || first.regionLabel || ''} (${count})`,
          });
          updaters.set(locKey, (sel) => {
            marker.setIcon(makeLocClusterIcon(count, bg, sel));
          });
          for (const item of locCluster.events) {
            evToCluster.set(item.ev.id, locKey);
          }
          if (isSelected) initialSelectedKeys.add(locKey);
          marker.on('click', () => {
            setSelectedLocationKey(locCluster.key);
            setSelectedEvent(null);
            trackUmamiEvent('Weltkarte: Location-Cluster geklickt', {
              typ: locCluster.dominantType,
              anzahl: String(count),
            });
          });
          marker.addTo(group);
        }
      }
    }

    markerUpdatersRef.current = updaters;
    eventToClusterKeyRef.current = evToCluster;
    prevSelectedMarkerKeysRef.current = initialSelectedKeys;
  }, [visibleItems, locationClusters, viewMode, zoomLevel]);

  // Targeted marker icon update when selection changes (no full layer rebuild)
  useEffect(() => {
    const nextKeys = new Set<string>();
    if (selectedLocationKey) {
      nextKeys.add(`loc:${selectedLocationKey}`);
    }
    if (selectedEvent) {
      nextKeys.add(`event:${selectedEvent.id}`);
      const clusterKey = eventToClusterKeyRef.current.get(selectedEvent.id);
      if (clusterKey) nextKeys.add(clusterKey);
    }

    const prevKeys = prevSelectedMarkerKeysRef.current;
    const updaters = markerUpdatersRef.current;
    for (const key of prevKeys) {
      if (!nextKeys.has(key)) updaters.get(key)?.(false);
    }
    for (const key of nextKeys) {
      if (!prevKeys.has(key)) updaters.get(key)?.(true);
    }
    prevSelectedMarkerKeysRef.current = nextKeys;
  }, [selectedEvent, selectedLocationKey]);

  const toggleType = (type: WorldEventType) => {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
    trackUmamiEvent('Weltkarte: Filter', { typ: type });
  };

  const selectAllTypes = () => {
    setActiveTypes(new Set(ALL_TYPES));
    trackUmamiEvent('Weltkarte: Filter', { typ: 'all' });
  };

  const allActive = activeTypes.size === ALL_TYPES.length;
  const selectedType = selectedEvent ? classifyWorldEventType(selectedEvent) ?? 'wsdc' : null;
  const selectedBoardCounts = selectedEvent ? boardCountsMap[selectedEvent.id] ?? null : null;
  const hasBoardEntries = Boolean(
    selectedBoardCounts && (selectedBoardCounts.tickets > 0 || selectedBoardCounts.pairup > 0),
  );
  const selectedDetailPath = selectedEvent ? getEventDetailPath(selectedEvent, getCurrentPublicLocale()) : null;
  const selectedLinks = selectedEvent ? getEventLinks(selectedEvent) : null;
  const selectedTicketBadge = selectedEvent
    ? classifyTicketStatus(selectedEvent.ticketStatus, undefined, locale)
    : null;

  return (
    <div class="min-h-screen flex flex-col bg-wcsNavy-50 dark:bg-wcsNavy-950">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => {
          window.location.href = getLocalizedRoute('bpm', locale);
        }}
        isSubpage
      />

      <main class="flex-1 flex flex-col">
        {/* Compact Filter Toolbar */}
        <section
          aria-label={pickPublic({ de: 'Weltkarten-Filter', en: 'World Map Filters', fr: 'Filtres de la carte du monde', pl: 'Filtry mapy świata' }, publicLocale)}
          class="bg-white dark:bg-wcsNavy-900 border-b border-wcsNavy-200 dark:border-slate-800 px-3 sm:px-6 lg:px-8 py-3 z-20"
        >
          <div class="max-w-[1600px] mx-auto flex flex-col gap-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <svg
                  class="w-5 h-5 text-wcsPink-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M2 12h20" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <h1 class="text-base sm:text-lg font-extrabold tracking-tight text-wcsNavy-900 dark:text-white truncate">
                  {pickPublic({ de: 'WCS-Weltkarte', en: 'WCS World Map', fr: 'Carte du monde WCS', pl: 'Mapa świata WCS' }, publicLocale)}
                </h1>
                <span class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-100 dark:bg-slate-800 text-wcsNavy-700 dark:text-slate-300">
                  {loading
                    ? '…'
                    : pickPublic(
                        {
                          de: `${visibleItems.length} Events · ${uniqueCountries} Länder`,
                          en: `${visibleItems.length} events · ${uniqueCountries} countries`,
                          fr: `${visibleItems.length} événements · ${uniqueCountries} pays`,
                          pl: `${visibleItems.length} wydarzeń · ${uniqueCountries} krajów`,
                        },
                        publicLocale,
                      )}
                </span>
              </div>

              <div class="flex items-center gap-3">
                <a
                  href={getLocalizedRoute('events', locale)}
                  class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-300 hover:text-wcsPink-500 transition-colors"
                >
                  {pickPublic({ de: 'Liste →', en: 'List →', fr: 'Liste →', pl: 'Lista →' }, publicLocale)}
                </a>
                <a
                  href={`${getLocalizedRoute('wsdc', locale)}?wsdc=all`}
                  class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-300 hover:text-wcsPink-500 transition-colors"
                >
                  {pickPublic({ de: 'Timeline →', en: 'Timeline →', fr: 'Chronologie →', pl: 'Oś czasu →' }, publicLocale)}
                </a>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
              {/* Multi-select OR type chips */}
              <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label={pickPublic({ de: 'Event-Typen', en: 'Event types', fr: 'Types d’événements', pl: 'Typy wydarzeń' }, publicLocale)}>
                <button
                  type="button"
                  onClick={selectAllTypes}
                  aria-pressed={allActive}
                  class={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    allActive
                      ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 border-wcsNavy-900 dark:border-white'
                      : 'bg-white dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                  }`}
                >
                  {pickPublic({ de: 'Alle', en: 'All', fr: 'Tous', pl: 'Wszystkie' }, publicLocale)} ({baseGeoItems.length})
                </button>

                {ALL_TYPES.map((type) => {
                  const isActive = activeTypes.has(type);
                  const count = typeCounts[type];
                  const color = TYPE_COLORS[type];
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => toggleType(type)}
                      aria-pressed={isActive}
                      class={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        isActive
                          ? 'text-white shadow-sm'
                          : 'bg-white dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                      style={
                        isActive
                          ? { backgroundColor: color, borderColor: color }
                          : undefined
                      }
                    >
                      <span
                        class="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: isActive ? '#FFFFFF' : color }}
                        aria-hidden="true"
                      />
                      <span>{getTypeLabel(type, publicLocale)}</span>
                      {(type !== 'course' || coursesLoaded || coursesLoading) && (
                        <span class={isActive ? 'opacity-90' : 'text-wcsNavy-500 dark:text-slate-400'}>
                          ({type === 'course' && coursesLoading ? '…' : count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right controls: timeframe, search, Clusters|Pins */}
              <div class="flex flex-wrap items-center gap-2">
                <select
                  value={timeframe}
                  onChange={(e) => setTimeframe((e.target as HTMLSelectElement).value as TimeframeOption)}
                  aria-label={pickPublic({ de: 'Zeitraum', en: 'Timeframe', fr: 'Période', pl: 'Zakres czasu' }, publicLocale)}
                  class="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-100 border border-wcsNavy-200 dark:border-slate-700 cursor-pointer"
                >
                  <option value="3m">{pickPublic({ de: 'Nächste 3 Monate', en: 'Next 3 months', fr: '3 prochains mois', pl: 'Najbliższe 3 miesiące' }, publicLocale)}</option>
                  <option value="6m">{pickPublic({ de: 'Nächste 6 Monate', en: 'Next 6 months', fr: '6 prochains mois', pl: 'Najbliższe 6 miesięcy' }, publicLocale)}</option>
                  <option value="12m">{pickPublic({ de: 'Nächste 12 Monate', en: 'Next 12 months', fr: '12 prochains mois', pl: 'Najbliższe 12 miesięcy' }, publicLocale)}</option>
                  <option value="all">{pickPublic({ de: 'Alle Termine', en: 'All upcoming', fr: 'Tous les événements', pl: 'Wszystkie nadchodzące' }, publicLocale)}</option>
                </select>

                <input
                  type="search"
                  value={searchInput}
                  onInput={(e) => {
                    const nextVal = (e.target as HTMLInputElement).value;
                    setSearchInput(nextVal);
                    if (searchTimerRef.current !== null) {
                      window.clearTimeout(searchTimerRef.current);
                      searchTimerRef.current = null;
                    }
                    if (nextVal === '') {
                      setSearchQuery('');
                    } else {
                      searchTimerRef.current = window.setTimeout(() => {
                        searchTimerRef.current = null;
                        setSearchQuery(nextVal);
                      }, 150);
                    }
                  }}
                  placeholder={pickPublic({ de: 'Stadt oder Event suchen…', en: 'Search city or event…', fr: 'Rechercher une ville ou un événement…', pl: 'Szukaj miasta lub wydarzenia…' }, publicLocale)}
                  aria-label={pickPublic({ de: 'Stadt oder Event suchen', en: 'Search city or event', fr: 'Rechercher une ville ou un événement', pl: 'Szukaj miasta lub wydarzenia' }, publicLocale)}
                  class="w-44 sm:w-52 px-3 py-1.5 rounded-xl text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-900 dark:text-white border border-wcsNavy-200 dark:border-slate-700 placeholder:text-wcsNavy-400 dark:placeholder:text-slate-500"
                />

                <div
                  class="inline-flex items-center p-0.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-xs font-bold"
                  role="group"
                  aria-label={pickPublic({ de: 'Karten-Ansicht', en: 'Map view', fr: 'Vue de la carte', pl: 'Widok mapy' }, publicLocale)}
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('clusters')}
                    aria-pressed={viewMode === 'clusters'}
                    class={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      viewMode === 'clusters'
                        ? 'bg-white dark:bg-wcsNavy-900 text-wcsNavy-900 dark:text-white shadow-sm'
                        : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500'
                    }`}
                  >
                    {pickPublic({ de: 'Bubbles', en: 'Clusters', fr: 'Groupes', pl: 'Grupy' }, publicLocale)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('pins')}
                    aria-pressed={viewMode === 'pins'}
                    class={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      viewMode === 'pins'
                        ? 'bg-white dark:bg-wcsNavy-900 text-wcsNavy-900 dark:text-white shadow-sm'
                        : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500'
                    }`}
                  >
                    {pickPublic({ de: 'Pins', en: 'Pins', fr: 'Repères', pl: 'Pinezki' }, publicLocale)}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowCountries((prev) => !prev);
                    trackUmamiEvent('Weltkarte: Länder-Flächen', { aktiv: showCountries ? 'nein' : 'ja' });
                  }}
                  aria-pressed={showCountries}
                  title={pickPublic(
                    {
                      de: 'Länder farblich nach Event-Abdeckung hervorheben (Welt-Zoom)',
                      en: 'Shade countries by event coverage (world zoom)',
                      fr: 'Colorer les pays selon la couverture (zoom mondial)',
                      pl: 'Wyróżnij kraje według liczby wydarzeń (widok świata)',
                    },
                    publicLocale,
                  )}
                  class={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    showCountries
                      ? 'bg-wcsPink-500/12 text-wcsPink-700 dark:text-wcsPink-300 border-wcsPink-500/40'
                      : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-600 dark:text-slate-400 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                  }`}
                >
                  {pickPublic({ de: 'Länder', en: 'Countries', fr: 'Pays', pl: 'Kraje' }, publicLocale)}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Map Canvas + Floating Drawer + Legend */}
        <div class="relative w-full h-[calc(100vh-195px)] min-h-[540px] bg-slate-100 dark:bg-wcsNavy-950 overflow-hidden">
          <div
            ref={mapContainerRef}
            id="world-map-container"
            class="z-0"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
          />

          {loadError && (
            <div class="absolute top-4 left-1/2 -translate-x-1/2 z-[500] px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold shadow-lg">
              {t('common.loadError', locale)}: {loadError}
            </div>
          )}

          {/* Bottom-left Legend Pill */}
          <div class="absolute left-4 bottom-6 z-[400] hidden sm:flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-wcsNavy-900/95 border border-wcsNavy-200 dark:border-slate-700 shadow-md text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-200">
            {ALL_TYPES.map((type) => (
              <span key={type} class="inline-flex items-center gap-1.5">
                <span
                  class="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: TYPE_COLORS[type] }}
                  aria-hidden="true"
                />
                {getTypeLabel(type, publicLocale)}
              </span>
            ))}
            {showCountries && zoomLevel <= 5 && (
              <>
                <span class="h-3 w-px bg-wcsNavy-200 dark:bg-slate-700" aria-hidden="true" />
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-sm bg-[#0D9488]/30 border border-[#0F766E]/60" aria-hidden="true" />
                  WSDC + Socials
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-sm bg-[#0284C7]/25 border border-[#0369A1]/60" aria-hidden="true" />
                  WSDC + Pro
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]/25 border border-[#B45309]/60" aria-hidden="true" />
                  {pickPublic({ de: 'Pro (ohne WSDC)', en: 'Pro (no WSDC)', fr: 'Pro (sans WSDC)', pl: 'Pro (bez WSDC)' }, publicLocale)}
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-sm bg-[#14B8A6]/15 border border-[#0D9488]/50" aria-hidden="true" />
                  {pickPublic({ de: 'Nur WSDC', en: 'WSDC only', fr: 'WSDC uniquement', pl: 'Tylko WSDC' }, publicLocale)}
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-sm bg-[#64748B]/20 border border-[#475569]/50" aria-hidden="true" />
                  Socials/Workshops
                </span>
              </>
            )}
          </div>

          {/* Floating Event Preview Card (right on desktop, bottom sheet on mobile) */}
          {selectedEvent && selectedType ? (
            <aside
              aria-label={pickPublic({ de: 'Ausgewähltes Event', en: 'Selected event', fr: 'Événement sélectionné', pl: 'Wybrane wydarzenie' }, publicLocale)}
              class="absolute z-[500] right-3 left-3 bottom-3 sm:left-auto sm:right-5 sm:top-5 sm:bottom-auto sm:w-80 rounded-2xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-4 space-y-3"
            >
              {selectedLocationCluster && selectedLocationCluster.events.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  class="inline-flex items-center gap-1 text-[11px] font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                >
                  <span aria-hidden="true">←</span>
                  <span>
                    {pickPublic(
                      {
                        de: `Alle ${selectedLocationCluster.events.length} Events an diesem Ort`,
                        en: `All ${selectedLocationCluster.events.length} events at this location`,
                        fr: `Les ${selectedLocationCluster.events.length} événements à ce lieu`,
                        pl: `Wszystkie ${selectedLocationCluster.events.length} wydarzenia w tym miejscu`,
                      },
                      publicLocale,
                    )}
                  </span>
                </button>
              )}
              <div class="flex items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-white"
                    style={{ backgroundColor: TYPE_COLORS[selectedType] }}
                  >
                    {getBadgeLabel(selectedType, publicLocale)}
                  </span>
                  {selectedTicketBadge && (
                    <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-wcsNavy-100 dark:bg-slate-800 text-wcsNavy-700 dark:text-slate-300">
                      {selectedTicketBadge.label}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEvent(null);
                    setSelectedLocationKey(null);
                  }}
                  aria-label={pickPublic({ de: 'Schließen', en: 'Close', fr: 'Fermer', pl: 'Zamknij' }, publicLocale)}
                  class="p-1 -m-1 rounded-lg text-wcsNavy-400 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
                >
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div class="space-y-1">
                <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                  {selectedEvent.titel}
                </h2>
                <p class="text-xs font-medium text-wcsNavy-600 dark:text-slate-300">
                  {selectedEvent.ort || selectedEvent.regionLabel}
                  {selectedEvent.countryCode ? ` (${selectedEvent.countryCode})` : ''}
                </p>
                <p class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400">
                  {formatEventDateDisplay(selectedEvent, publicLocale)}
                </p>
              </div>

              {/* Pinnwand / Swap Board Chip — ONLY shown when > 0 open entries */}
              {hasBoardEntries && selectedBoardCounts && selectedDetailPath && (
                <a
                  href={`${selectedDetailPath}#board`}
                  onClick={() =>
                    trackUmamiEvent('Weltkarte: Pinnwand geklickt', {
                      eventId: selectedEvent.id,
                    })
                  }
                  class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-wcsPink-50 dark:bg-wcsPink-500/15 border border-wcsPink-200 dark:border-wcsPink-500/35 text-xs font-bold text-wcsPink-700 dark:text-wcsPink-300 hover:bg-wcsPink-100 dark:hover:bg-wcsPink-500/25 transition-colors"
                >
                  <span>{formatBoardCountChipText(selectedBoardCounts, locale)}</span>
                  <span aria-hidden="true">→</span>
                </a>
              )}

              <div class="flex flex-col gap-2 pt-1">
                {selectedDetailPath && (
                  <a
                    href={selectedDetailPath}
                    class="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white text-xs font-extrabold transition-colors shadow-sm"
                  >
                    {pickPublic({ de: 'Event-Details ansehen', en: 'View event details', fr: 'Voir les détails', pl: 'Zobacz szczegóły' }, publicLocale)} →
                  </a>
                )}
                {selectedLinks?.website && (
                  <a
                    href={selectedLinks.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 hover:bg-wcsNavy-200 dark:hover:bg-slate-700 text-wcsNavy-800 dark:text-slate-100 text-xs font-bold transition-colors"
                  >
                    {t('common.website', locale)} ↗
                  </a>
                )}
              </div>

              <div class="pt-2 border-t border-wcsNavy-100 dark:border-slate-800 text-center">
                <button
                  type="button"
                  onClick={() => setSubmitModalOpen(true)}
                  class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500 transition-colors cursor-pointer"
                >
                  {pickPublic({ de: 'Fehlt ein Event? Jetzt melden +', en: 'Missing an event? Submit it +', fr: 'Un événement manque ? Le proposer +', pl: 'Brakuje wydarzenia? Zgłoś je +' }, publicLocale)}
                </button>
              </div>
            </aside>
          ) : selectedLocationCluster && selectedLocationCluster.events.length > 1 ? (
            <aside
              aria-label={pickPublic({ de: 'Events an diesem Ort', en: 'Events at this location', fr: 'Événements à ce lieu', pl: 'Wydarzenia w tym miejscu' }, publicLocale)}
              class="absolute z-[500] right-3 left-3 bottom-3 sm:left-auto sm:right-5 sm:top-5 sm:bottom-auto sm:w-80 rounded-2xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-4 space-y-3"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-white mb-1"
                    style={{ backgroundColor: TYPE_COLORS[selectedLocationCluster.dominantType] }}
                  >
                    {pickPublic(
                      {
                        de: `${selectedLocationCluster.events.length} Events`,
                        en: `${selectedLocationCluster.events.length} events`,
                        fr: `${selectedLocationCluster.events.length} événements`,
                        pl: `${selectedLocationCluster.events.length} wydarzeń`,
                      },
                      publicLocale,
                    )}
                  </span>
                  <h2 class="text-sm font-extrabold text-wcsNavy-900 dark:text-white leading-snug truncate">
                    {selectedLocationCluster.events[0].ev.ort ||
                      selectedLocationCluster.events[0].ev.regionLabel}
                    {selectedLocationCluster.events[0].ev.countryCode
                      ? ` (${selectedLocationCluster.events[0].ev.countryCode})`
                      : ''}
                  </h2>
                  <p class="text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
                    {pickPublic({ de: 'Mehrere Termine an diesem Ort', en: 'Multiple dates at this location', fr: 'Plusieurs dates à ce lieu', pl: 'Wiele terminów w tym miejscu' }, publicLocale)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLocationKey(null)}
                  aria-label={pickPublic({ de: 'Schließen', en: 'Close', fr: 'Fermer', pl: 'Zamknij' }, publicLocale)}
                  class="p-1 -m-1 rounded-lg text-wcsNavy-400 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer shrink-0"
                >
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <ul class="max-h-60 sm:max-h-[55vh] overflow-y-auto divide-y divide-wcsNavy-100 dark:divide-slate-800 -mx-1 px-1">
                {selectedLocationCluster.events.map(({ ev, type }) => (
                  <li key={ev.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEvent(ev);
                        trackUmamiEvent('Weltkarte: Pin geklickt', { typ: type, quelle: 'cluster' });
                      }}
                      class="w-full text-left py-2.5 px-2 rounded-xl hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-800/80 transition-colors cursor-pointer flex items-start gap-2.5"
                    >
                      <span
                        class="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                        style={{ backgroundColor: TYPE_COLORS[type] }}
                        aria-hidden="true"
                      />
                      <span class="min-w-0 flex-1">
                        <span class="block text-xs font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                          {ev.titel}
                        </span>
                        <span class="block text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 mt-0.5">
                          {formatEventDateDisplay(ev, publicLocale)}
                        </span>
                      </span>
                      <span class="text-wcsNavy-400 dark:text-slate-500 text-xs shrink-0 mt-0.5" aria-hidden="true">
                        →
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>
          ) : null}
        </div>
      </main>

      <Footer isSubpage />

      <SubmitEventModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
      />
    </div>
  );
}
