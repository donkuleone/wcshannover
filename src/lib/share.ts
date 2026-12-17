import { SITE_CONFIG } from './config.ts';
import { formatEventDateDisplay } from './events.ts';
import { isOverregionalProEvent } from './filter.ts';
import { formatCityDisplayName, isEuropeanCountryCode, resolveEventCountryCode } from './geo.ts';
import { getEventDetailPath } from './seo.ts';
import type { WcsEvent, WsdcRegion } from './types.ts';

export type ShareOutcome = 'share' | 'clipboard' | 'aborted' | 'failed';

export interface EventSharePayload {
  title: string;
  text: string;
  url: string;
}

/**
 * Bestimmt den kleinsten passenden WSDC-Raum (de / dach / eu / all) für ein Event.
 */
export function getWsdcRegionForEvent(
  ev: Pick<WcsEvent, 'countryCode'> & Partial<Pick<WcsEvent, 'region' | 'regionLabel' | 'ort'>>,
): WsdcRegion {
  const cc = resolveEventCountryCode(ev);
  if (!cc || cc === 'DE') return 'de';
  if (cc === 'AT' || cc === 'CH') return 'dach';
  if (isEuropeanCountryCode(cc)) return 'eu';
  return 'all';
}

/**
 * Erzeugt den stabilen Permalink für eine Veranstaltung:
 * - Alle aktiven Angebote (regional, Pro-Events & WSDC): kanonische Detailseite /events/<slug>/
 * - Fallback (ohne Detailseite): Deep-Link auf / inkl. #event-<id>
 */
export function buildEventPermalink(
  ev: Pick<
    WcsEvent,
    'id' | 'wsdc' | 'datum' | 'titel' | 'region' | 'regionLabel' | 'kategorie' | 'countryCode'
  > &
    Partial<Pick<WcsEvent, 'distanceKm' | 'pro'>>,
  baseUrl: string = SITE_CONFIG.canonicalUrl,
): string {
  const origin = String(baseUrl || SITE_CONFIG.canonicalUrl).replace(/\/+$/, '');
  const detailPath = getEventDetailPath(ev);
  if (detailPath) {
    return `${origin}${detailPath}`;
  }

  const params = new URLSearchParams();
  if (ev.wsdc) {
    params.set('wsdc', 'only');
    const wsdcRegion = getWsdcRegionForEvent(ev);
    if (wsdcRegion !== 'de') {
      params.set('region', wsdcRegion);
    }
  } else if (
    isOverregionalProEvent({
      wsdc: ev.wsdc,
      pro: Boolean(ev.pro),
      distanceKm: ev.distanceKm ?? null,
    })
  ) {
    params.set('pro', 'only');
    if (ev.region) {
      params.set('city', ev.region);
    }
  } else if (ev.region) {
    params.set('city', ev.region);
  }

  const qs = params.toString();
  const hash = `#event-${encodeURIComponent(ev.id)}`;
  return `${origin}/${qs ? `?${qs}` : ''}${hash}`;
}

/**
 * Formatiert Titel, kompakten Begleittext und Permalink für Web Share API & Zwischenablage.
 */
export function buildEventSharePayload(
  ev: Pick<
    WcsEvent,
    | 'id'
    | 'wsdc'
    | 'datum'
    | 'endDatum'
    | 'uhrzeit'
    | 'titel'
    | 'region'
    | 'regionLabel'
    | 'kategorie'
    | 'countryCode'
  >,
  baseUrl: string = SITE_CONFIG.canonicalUrl,
): EventSharePayload {
  const url = buildEventPermalink(ev, baseUrl);
  const dateDisplay = formatEventDateDisplay(ev);
  const city = formatCityDisplayName(ev.region, ev.regionLabel);
  const metaParts = [dateDisplay, city].filter(Boolean);
  const text = metaParts.length > 0 ? `${ev.titel} · ${metaParts.join(' · ')}` : ev.titel;

  return {
    title: `${ev.titel} – ${SITE_CONFIG.title}`,
    text,
    url,
  };
}

/**
 * Prüft, ob das native Teilen-Menü (Web Share API) genutzt werden soll:
 * bewusst nur auf Touch-/Mobilgeräten (pointer: coarse), damit Desktop-Browser
 * (z. B. Safari/Edge mit navigator.share) stattdessen sofort in die Zwischenablage kopieren.
 */
export function shouldUseNativeShare(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  if (typeof window.matchMedia === 'function') {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(hover: none)').matches
    );
  }
  return (navigator.maxTouchPoints ?? 0) > 0 && window.innerWidth < 1024;
}

/**
 * Kopiert Text zuverlässig in die Zwischenablage (Clipboard API + execCommand-Fallback).
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback über temporäres textarea versuchen
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const copied = typeof document.execCommand === 'function' && document.execCommand('copy');
    document.body.removeChild(textarea);
    return Boolean(copied);
  } catch {
    return false;
  }
}

/**
 * Variante B (Hybrid):
 * - Mobil (pointer: coarse + navigator.share): natives Teilen-Menü (mit Fallback auf Clipboard bei Fehlern, aber nicht bei Nutzerabbruch)
 * - Desktop: direkt Permalink in die Zwischenablage kopieren
 */
export async function shareEvent(
  ev: Pick<
    WcsEvent,
    | 'id'
    | 'wsdc'
    | 'datum'
    | 'endDatum'
    | 'uhrzeit'
    | 'titel'
    | 'region'
    | 'regionLabel'
    | 'kategorie'
    | 'countryCode'
  >,
  options: { preferNativeShare?: boolean; baseUrl?: string } = {},
): Promise<ShareOutcome> {
  const payload = buildEventSharePayload(ev, options.baseUrl);
  const useNative = options.preferNativeShare ?? shouldUseNativeShare();

  if (useNative && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(payload);
      return 'share';
    } catch (err) {
      const errName = (err as { name?: string } | null)?.name;
      if (errName === 'AbortError') {
        return 'aborted';
      }
      // Technischer Fehler beim nativen Teilen -> sauber auf Clipboard zurückfallen
    }
  }

  const copied = await copyTextToClipboard(payload.url);
  return copied ? 'clipboard' : 'failed';
}
