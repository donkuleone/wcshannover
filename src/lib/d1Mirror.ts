/**
 * Hilfsfunktionen für die Rückwärts-Richtung (Cloudflare D1 → public/data/events.json).
 *
 * Wiederverwendbar in scripts/export-d1.mjs und Unit-Tests.
 */
import type { D1ApiEvent } from './d1.ts';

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
    ['courseWeekday', text(event.courseWeekday)],
    ['courseStartTime', text(event.courseStartTime)],
    ['courseEndTime', text(event.courseEndTime)],
    ['courseLevel', text(event.courseLevel)],
    ['courseFormat', text(event.courseFormat)],
    ['courseEntry', text(event.courseEntry)],
    ['coursePartner', text(event.coursePartner)],
    ['courseLanguage', text(event.courseLanguage)],
    ['lastVerifiedAt', text(event.lastVerifiedAt)],
    ['verifyStatus', text(event.verifyStatus)],
    ['sourceLang', text(event.sourceLang).toLowerCase()],
    ['slug', text(event.slug).toLowerCase()],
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
  if (event.hero) out.hero = true;

  return out;
}
