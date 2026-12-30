export type EventCategory = 'party' | 'kurs' | 'workshop' | 'festival' | 'sonstiges';

export type InklPartyValue = 'offen' | 'teilnehmer' | '';

export type WsdcRegion = 'de' | 'dach' | 'eu' | 'all';

export type CoordSource = 'sheet' | 'nominatim' | 'city-fallback';

export interface GeoCoords {
  lat: number;
  lng: number;
}

export interface GeocodeCacheEntry {
  lat: number;
  lng: number;
  query: string;
  updatedAt: string;
}

export type GeocodeCache = Record<string, GeocodeCacheEntry>;

export interface EventLinks {
  quelle: string;
  website: string;
  anmeldung: string;
  infoUrl: string;
}

export interface MembershipSourceLink {
  url: string;
  label: string;
}

export type VisibleEventStatus = 'aktiv' | 'manuell';

export interface WcsEvent {
  id: string;
  status: VisibleEventStatus;
  datum: string;
  endDatum: string;
  uhrzeit: string;
  titel: string;
  kategorie: EventCategory;
  region: string;
  regionLabel: string;
  distanceKm: number | null;
  countryCode: string;
  ort: string;
  veranstalter: string;
  preis: string;
  quelle: string;
  beschreibung: string;
  hinzugefuegt_am: string;
  wsdc: boolean;
  pro: boolean;
  inklParty?: InklPartyValue;
  parentId?: string;
  mitgliedschaft?: string;
  mitgliedschaftQuelle?: string;
  hotelUrl?: string;
  trainer?: string;
  ticketStatus?: string;
  videoUrl?: string;
  anmeldungModus?: string;
  locationDetails?: string;
  highlight?: string;
  /** Von einem Community Hero betreut (anonymes Badge "Hero", Flag `events.hero` in D1). */
  hero?: boolean;
  website: string;
  anmeldung: string;
  wiederholung: string;
  lat: number | null;
  lng: number | null;
  coordSource?: CoordSource;
  /** Strukturierte Kursfelder (Migration 027, optional, kommagetrennte Enums bei Kombi-Kursen). */
  courseWeekday?: string;
  courseStartTime?: string;
  courseEndTime?: string;
  courseLevel?: string;
  courseFormat?: string;
  courseEntry?: string;
  coursePartner?: string;
  courseLanguage?: string;
  lastVerifiedAt?: string;
  verifyStatus?: string;
  /** Originalsprache der Event-Beschreibung (ISO-Code, z. B. 'de', 'en', 'pl', Migration 029). */
  sourceLang?: string;
  /** Persistenter stabiler URL-Slug (D1 Migration 036, optional; Fallback: computeEventSlug). */
  slug?: string;
  /** Nur zur Laufzeit gesetzt, wenn eine EN-Übersetzung der Beschreibung angewendet wurde. */
  beschreibungTranslated?: boolean;
}

export interface EventsPayload {
  schemaVersion: number;
  generatedAt: string;
  todayIso: string;
  count: number;
  regionalCount: number;
  wsdcCount: number;
  proCount?: number;
  events: WcsEvent[];
}
