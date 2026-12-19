/**
 * Hilfsfunktionen für die Rückwärts-Richtung (Cloudflare D1 → events.json & Google Sheet Mirror).
 *
 * Wiederverwendbar in scripts/export-d1.mjs, scripts/sync-d1-to-sheet.mjs und Unit-Tests.
 */
import type { D1ApiEvent } from './d1.ts';

/**
 * Verbindliche Spaltenreihenfolge A–AH im Google-Sheet-Tab "Events" (identisch zu EVENT_HEADERS in Code.gs).
 */
export const SHEET_EVENT_HEADERS = [
  'status',
  'datum',
  'enddatum',
  'uhrzeit',
  'titel',
  'kategorie',
  'region',
  'regionLabel',
  'ort',
  'veranstalter',
  'preis',
  'quelle',
  'beschreibung',
  'id',
  'hinzugefuegt_am',
  'wsdc',
  'website',
  'anmeldung',
  'land',
  'lat',
  'lng',
  'wiederholung',
  'pro',
  'inkl_party',
  'parent_id',
  'mitgliedschaft',
  'mitgliedschaft_quelle',
  'hotel_url',
  'trainer',
  'ticket_status',
  'video_url',
  'anmeldung_modus',
  'location_details',
  'highlight',
] as const;

export const WHATSAPP_SHEET_HEADERS = [
  'status',
  'eingegangen_am',
  'name',
  'mobilnummer',
  'verein_level',
  'nachricht',
] as const;

function text(value: unknown): string {
  return value == null ? '' : String(value).trim();
}

/**
 * Prüft, ob ein Event aus D1 gemäß GEMINI.md-Sichtbarkeitsregel im öffentlichen
 * Snapshot (public/data/events.json) erscheinen darf.
 */
export function isEventVisibleInExport(event: Pick<D1ApiEvent, 'status' | 'datum' | 'endDatum' | 'wiederholung'>, todayIso: string): boolean {
  const status = text(event.status).toLowerCase();
  if (status !== 'aktiv' && status !== 'manuell') {
    return false;
  }

  const datum = text(event.datum);
  const endDatum = text(event.endDatum);
  const wiederholung = text(event.wiederholung);

  if (wiederholung) {
    // Unbefristete wiederkehrende Angebote bleiben auch nach ihrem Startdatum sichtbar;
    // erst ein explizites Enddatum in der Vergangenheit blendet sie aus.
    return !endDatum || endDatum >= todayIso;
  }

  const effectiveEnd = endDatum || datum;
  if (!effectiveEnd) {
    return true;
  }
  return effectiveEnd >= todayIso;
}

/**
 * Sortiert Export-Events konsistent zur bisherigen Pipeline:
 * 1) Datierte Termine (inkl. künftig startender wiederkehrender Kurse) aufsteigend nach datum, dann titel (DE)
 * 2) Undatierte bzw. bereits laufende wiederkehrende Angebote alphabetisch nach titel (DE)
 */
export function sortExportEvents<T extends Pick<D1ApiEvent, 'datum' | 'wiederholung' | 'titel'>>(
  events: T[],
  todayIso: string,
): T[] {
  const isDatedBucket = (ev: T): boolean => {
    const datum = text(ev.datum);
    if (!datum) return false;
    if (text(ev.wiederholung) && datum < todayIso) return false;
    return true;
  };

  return [...events].sort((a, b) => {
    const aDated = isDatedBucket(a);
    const bDated = isDatedBucket(b);
    if (aDated && !bDated) return -1;
    if (!aDated && bDated) return 1;
    if (aDated && bDated) {
      const cmpDate = text(a.datum).localeCompare(text(b.datum));
      if (cmpDate !== 0) return cmpDate;
    }
    return text(a.titel).localeCompare(text(b.titel), 'de', { sensitivity: 'base' });
  });
}

/**
 * Bereitet ein D1-Event für public/data/events.json auf (leere optionale Felder werden
 * nur weggelassen, wenn sie in events.json üblicherweise optional sind, ansonsten
 * entspricht die Struktur mapD1RowToApiEvent).
 */
export function normalizeExportEvent(event: D1ApiEvent): Record<string, unknown> {
  const out: Record<string, unknown> = {
    status: text(event.status) || 'aktiv',
    id: text(event.id),
    datum: text(event.datum),
    endDatum: text(event.endDatum),
    uhrzeit: text(event.uhrzeit),
    titel: text(event.titel),
    kategorie: text(event.kategorie) || 'sonstiges',
    region: text(event.region),
    regionLabel: text(event.regionLabel),
    distanceKm: event.distanceKm,
    countryCode: text(event.countryCode).toUpperCase(),
    ort: text(event.ort),
    veranstalter: text(event.veranstalter),
    preis: text(event.preis),
    quelle: text(event.quelle),
    beschreibung: text(event.beschreibung),
    hinzugefuegt_am: text(event.hinzugefuegt_am),
    wsdc: Boolean(event.wsdc),
    pro: Boolean(event.pro) && !Boolean(event.wsdc),
  };

  // Optionale Anreicherungsfelder nur setzen, wenn befüllt (kompaktere events.json).
  const optionalStrings: Array<[string, string]> = [
    ['inklParty', text(event.inklParty)],
    ['parentId', text(event.parentId)],
    ['mitgliedschaft', text(event.mitgliedschaft)],
    ['mitgliedschaftQuelle', text(event.mitgliedschaftQuelle)],
    ['hotelUrl', text(event.hotelUrl)],
    ['trainer', text(event.trainer)],
    ['ticketStatus', text(event.ticketStatus)],
    ['videoUrl', text(event.videoUrl)],
    ['anmeldungModus', text(event.anmeldungModus)],
    ['locationDetails', text(event.locationDetails)],
    ['highlight', text(event.highlight)],
  ];
  for (const [key, value] of optionalStrings) {
    if (value) out[key] = value;
  }

  out.website = text(event.website);
  out.anmeldung = text(event.anmeldung);
  out.wiederholung = text(event.wiederholung);
  out.lat = event.lat;
  out.lng = event.lng;
  out.coordSource = text(event.coordSource);

  return out;
}

/**
 * Konvertiert ein Event aus D1 (API-/JSON-Format) in ein 34-spaltiges Array
 * exakt passend zu EVENT_HEADERS (A–AH) im Google-Sheet-Tab "Events".
 */
export function mapEventToSheetRow(event: Partial<D1ApiEvent> | Record<string, unknown>): string[] {
  const rec = event as Record<string, unknown>;
  const isWsdc = rec.wsdc === true || rec.wsdc === 1 || String(rec.wsdc).toLowerCase() === 'ja';
  const isProRaw = rec.pro === true || rec.pro === 1 || String(rec.pro).toLowerCase() === 'ja';
  // Laut GEMINI.md hat wsdc stets Vorrang: Spalte W (pro) bleibt bei wsdc = ja leer.
  const isPro = isProRaw && !isWsdc;

  const lat = rec.lat === null || rec.lat === undefined || rec.lat === '' ? '' : String(rec.lat);
  const lng = rec.lng === null || rec.lng === undefined || rec.lng === '' ? '' : String(rec.lng);

  return [
    text(rec.status) || 'aktiv',
    text(rec.datum),
    text(rec.endDatum ?? rec.end_datum),
    text(rec.uhrzeit),
    text(rec.titel),
    text(rec.kategorie) || 'sonstiges',
    text(rec.region),
    text(rec.regionLabel ?? rec.region_label),
    text(rec.ort),
    text(rec.veranstalter),
    text(rec.preis),
    text(rec.quelle),
    text(rec.beschreibung),
    text(rec.id),
    text(rec.hinzugefuegt_am),
    isWsdc ? 'ja' : '',
    text(rec.website),
    text(rec.anmeldung),
    text(rec.countryCode ?? rec.country_code).toUpperCase(),
    lat,
    lng,
    text(rec.wiederholung),
    isPro ? 'ja' : '',
    text(rec.inklParty ?? rec.inkl_party),
    text(rec.parentId ?? rec.parent_id),
    text(rec.mitgliedschaft),
    text(rec.mitgliedschaftQuelle ?? rec.mitgliedschaft_quelle),
    text(rec.hotelUrl ?? rec.hotel_url),
    text(rec.trainer),
    text(rec.ticketStatus ?? rec.ticket_status),
    text(rec.videoUrl ?? rec.video_url),
    text(rec.anmeldungModus ?? rec.anmeldung_modus),
    text(rec.locationDetails ?? rec.location_details),
    text(rec.highlight),
  ];
}

/**
 * Zerlegt ein Array in gleichmäßige Chunks für zuverlässige Apps-Script-POSTs.
 */
export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const size = Math.max(1, Math.floor(chunkSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
