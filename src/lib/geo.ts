import type { GeoCoords } from './types.ts';

export const HANNOVER_COORDS: readonly [number, number] = [52.3759, 9.732];

export const CITY_DISPLAY_NAMES: Record<string, string> = {
  hannover: 'Hannover',
  garbsen: 'Garbsen',
  gehrden: 'Gehrden',
  burgdorf: 'Burgdorf',
  neustadt: 'Neustadt a. Rbge.',
  hildesheim: 'Hildesheim',
  celle: 'Celle',
  peine: 'Peine',
  hameln: 'Hameln',
  braunschweig: 'Braunschweig',
  wolfenbuettel: 'Wolfenbüttel',
  wolfsburg: 'Wolfsburg',
  bielefeld: 'Bielefeld',
  goettingen: 'Göttingen',
  bremen: 'Bremen',
  osnabrueck: 'Osnabrück',
  hamburg: 'Hamburg',
  langenhagen: 'Langenhagen',
  laatzen: 'Laatzen',
  lehrte: 'Lehrte',
  seelze: 'Seelze',
  barsinghausen: 'Barsinghausen',
  springe: 'Springe',
  ronnenberg: 'Ronnenberg',
  hemmingen: 'Hemmingen',
  isernhagen: 'Isernhagen',
  wedemark: 'Wedemark',
  wunstorf: 'Wunstorf',
  minden: 'Minden',
  nienburg: 'Nienburg',
  stadthagen: 'Stadthagen',
  salzgitter: 'Salzgitter',
  herford: 'Herford',
  badoeynhausen: 'Bad Oeynhausen',
  lueneburg: 'Lüneburg',
  magdeburg: 'Magdeburg',
  kassel: 'Kassel',
  paderborn: 'Paderborn',
  oldenburg: 'Oldenburg',
  baddriburg: 'Bad Driburg',
  stade: 'Stade',
  berlin: 'Berlin',
  koeln: 'Köln',
  bonn: 'Bonn',
  duesseldorf: 'Düsseldorf',
  nuernberg: 'Nürnberg',
  ludwigsburg: 'Ludwigsburg',
  rust: 'Rust',
  freiburg: 'Freiburg',
  muenchen: 'München',
  augsburg: 'Augsburg',
  frankfurt: 'Frankfurt',
  stuttgart: 'Stuttgart',
  leipzig: 'Leipzig',
  dresden: 'Dresden',
  karlsruhe: 'Karlsruhe',
  mannheim: 'Mannheim',
  dortmund: 'Dortmund',
  essen: 'Essen',
  wien: 'Wien',
  zuerich: 'Zürich',
  basel: 'Basel',
  bern: 'Bern',
  genf: 'Genf',
  geneva: 'Genf',
  graz: 'Graz',
  salzburg: 'Salzburg',
  innsbruck: 'Innsbruck',
  wels: 'Wels',
  badhofgastein: 'Bad Hofgastein',
  amsterdam: 'Amsterdam',
  venray: 'Venray',
  liege: 'Liège',
  paris: 'Paris',
  lyon: 'Lyon',
  nimes: 'Nîmes',
  nantes: 'Nantes',
  toulon: 'Toulon',
  annecy: 'Annecy',
  montpellier: 'Montpellier',
  toulouse: 'Toulouse',
  bordeaux: 'Bordeaux',
  london: 'London',
  edinburgh: 'Edinburgh',
  newcastle: 'Newcastle',
  krakow: 'Kraków',
  warsaw: 'Warschau',
  gdansk: 'Danzig',
  prague: 'Prag',
  brno: 'Brno',
  budapest: 'Budapest',
  stockholm: 'Stockholm',
  umea: 'Umeå',
  ostersund: 'Östersund',
  oslo: 'Oslo',
  trondheim: 'Trondheim',
  hamar: 'Hamar',
  helsinki: 'Helsinki',
  madrid: 'Madrid',
  sanxenxo: 'Sanxenxo',
  lisbon: 'Lissabon',
  rome: 'Rom',
  milano: 'Mailand',
  ljubljana: 'Ljubljana',
  sofia: 'Sofia',
};

/** 104 kuratierte Sofort-Städte (Region Hannover + DACH + europäische WSDC-Hubs) */
export const CITY_COORDS: Record<string, readonly [number, number]> = {
  hannover: [52.3759, 9.732],
  garbsen: [52.4183, 9.5981],
  gehrden: [52.3133, 9.6003],
  burgdorf: [52.4446, 10.008],
  neustadt: [52.5056, 9.4636],
  hildesheim: [52.1508, 9.9511],
  celle: [52.6226, 10.0805],
  peine: [52.3204, 10.2336],
  hameln: [52.1031, 9.3578],
  braunschweig: [52.2689, 10.5268],
  wolfenbuettel: [52.1622, 10.5369],
  wolfsburg: [52.4227, 10.7865],
  bielefeld: [52.0302, 8.5325],
  goettingen: [51.5413, 9.9158],
  bremen: [53.0793, 8.8017],
  osnabrueck: [52.2799, 8.0472],
  hamburg: [53.5511, 9.9937],
  langenhagen: [52.4446, 9.7403],
  laatzen: [52.3114, 9.8017],
  lehrte: [52.3725, 9.9769],
  seelze: [52.3961, 9.5983],
  barsinghausen: [52.3033, 9.4611],
  springe: [52.2089, 9.5553],
  ronnenberg: [52.3186, 9.6542],
  hemmingen: [52.3239, 9.7267],
  isernhagen: [52.4339, 9.8553],
  wedemark: [52.5333, 9.7167],
  wunstorf: [52.4264, 9.4356],
  minden: [52.2881, 8.9167],
  nienburg: [52.6414, 9.2081],
  stadthagen: [52.3247, 9.2067],
  salzgitter: [52.1504, 10.3593],
  herford: [52.1146, 8.6714],
  badoeynhausen: [52.2036, 8.795],
  lueneburg: [53.2464, 10.4115],
  magdeburg: [52.1205, 11.6276],
  kassel: [51.3127, 9.4797],
  paderborn: [51.7189, 8.7575],
  oldenburg: [53.1435, 8.2146],
  baddriburg: [51.7376, 9.0176],
  stade: [53.6009, 9.4763],
  berlin: [52.52, 13.405],
  koeln: [50.9375, 6.9603],
  bonn: [50.7374, 7.0982],
  duesseldorf: [51.2277, 6.7735],
  nuernberg: [49.4521, 11.0767],
  ludwigsburg: [48.8973, 9.1916],
  rust: [48.2683, 7.7274],
  freiburg: [47.999, 7.8421],
  muenchen: [48.1351, 11.582],
  augsburg: [48.3705, 10.8978],
  frankfurt: [50.1109, 8.6821],
  stuttgart: [48.7758, 9.1829],
  leipzig: [51.3397, 12.3731],
  dresden: [51.0504, 13.7373],
  karlsruhe: [49.0069, 8.4037],
  mannheim: [49.4875, 8.466],
  dortmund: [51.5136, 7.4653],
  essen: [51.4556, 7.0116],
  wien: [48.2082, 16.3738],
  zuerich: [47.3769, 8.5417],
  basel: [47.5596, 7.5886],
  bern: [46.948, 7.4474],
  genf: [46.2044, 6.1432],
  geneva: [46.2044, 6.1432],
  graz: [47.0707, 15.4395],
  salzburg: [47.8095, 13.055],
  innsbruck: [47.2692, 11.4041],
  wels: [48.1575, 14.0289],
  badhofgastein: [47.1711, 13.1069],
  amsterdam: [52.3676, 4.9041],
  venray: [51.5258, 5.9747],
  liege: [50.6326, 5.5797],
  paris: [48.8566, 2.3522],
  lyon: [45.764, 4.8357],
  nimes: [43.8367, 4.3601],
  nantes: [47.2184, -1.5536],
  toulon: [43.1242, 5.928],
  annecy: [45.8992, 6.1294],
  montpellier: [43.6108, 3.8767],
  toulouse: [43.6047, 1.4442],
  bordeaux: [44.8378, -0.5792],
  london: [51.5072, -0.1276],
  edinburgh: [55.9533, -3.1883],
  newcastle: [54.9783, -1.6178],
  krakow: [50.0647, 19.945],
  warsaw: [52.2297, 21.0122],
  warschau: [52.2297, 21.0122],
  gdansk: [54.352, 18.6466],
  prague: [50.0755, 14.4378],
  brno: [49.1951, 16.6068],
  budapest: [47.4979, 19.0402],
  stockholm: [59.3293, 18.0686],
  umea: [63.8258, 20.263],
  ostersund: [63.1767, 14.6361],
  oslo: [59.9139, 10.7522],
  trondheim: [63.4305, 10.3951],
  hamar: [60.7945, 11.068],
  helsinki: [60.1699, 24.9384],
  madrid: [40.4168, -3.7038],
  sanxenxo: [42.4, -8.8067],
  lisbon: [38.7223, -9.1393],
  rome: [41.9028, 12.4964],
  milano: [45.4642, 9.19],
  ljubljana: [46.0569, 14.5058],
  sofia: [42.6977, 23.3219],
};

export function normalizeKey(str: unknown): string {
  return String(str ?? '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function calculateHaversineKm(a: readonly [number, number], b: readonly [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

export function formatRadiusKm(km: number): string {
  return `${Math.round(km).toLocaleString('de-DE')} km`;
}

/**
 * Bereinigt ein `region_label` auf den reinen Ortsnamen: entfernt historische
 * Entfernungs-Suffixe (`· ~400 km`, `(~400 km)`) sowie nachgestellte ISO-2-Länderkürzel (`(HU)`).
 */
export function cleanRegionLabel(raw: string | null | undefined): string {
  return String(raw ?? '')
    .replace(/\s*[·•]\s*~?\s*[\d.,]+\s*km\b.*$/i, '')
    .replace(/\s*\(\s*~?\s*[\d.,]+\s*km\s*\)\s*$/i, '')
    .replace(/\s*\(\s*[A-Z]{2}\s*\)\s*$/, '')
    .trim();
}

export function formatCityDisplayName(regionKey: string, regionLabel: string): string {
  const key = normalizeKey(regionKey);
  if (CITY_DISPLAY_NAMES[key]) return CITY_DISPLAY_NAMES[key];
  const rawLabel = String(regionLabel || '').split('·')[0].trim();
  if (rawLabel) return rawLabel;
  if (regionKey) return regionKey.charAt(0).toUpperCase() + regionKey.slice(1);
  return 'Region';
}

export function extractDistanceKm(
  regionKey: string,
  _regionLabel?: string,
  coords?: GeoCoords | null,
): number | null {
  const key = normalizeKey(regionKey);
  if (key === 'hannover') return 0;

  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    return calculateHaversineKm(HANNOVER_COORDS, [coords.lat, coords.lng]);
  }

  const cityCoords = CITY_COORDS[key];
  if (cityCoords) {
    return calculateHaversineKm(HANNOVER_COORDS, cityCoords);
  }

  return null;
}

export const MAX_REGION_COORD_DEVIATION_KM = 50;

/**
 * Prüft, ob gegebene Koordinaten plausibel zur angegebenen Stadt (regionKey) passen.
 * Schützt vor verschobenen Import-Spalten oder falschen Nominatim-Treffern in anderen Städten.
 * Für Städte außerhalb von CITY_COORDS wird true zurückgegeben.
 */
export function isCoordPlausibleForRegion(
  coords: readonly [number, number],
  regionKey: string,
  maxDeviationKm = MAX_REGION_COORD_DEVIATION_KM,
): boolean {
  if (!Number.isFinite(coords[0]) || !Number.isFinite(coords[1])) return false;
  const cityCoords = CITY_COORDS[normalizeKey(regionKey)];
  if (!cityCoords) return true;
  return calculateHaversineKm(coords, cityCoords) <= maxDeviationKm;
}

const AT_CITIES = new Set(['wien', 'vienna', 'graz', 'salzburg', 'innsbruck', 'wels', 'linz', 'badhofgastein']);
const CH_CITIES = new Set(['zuerich', 'zurich', 'basel', 'bern', 'genf', 'geneva', 'lausanne', 'luzern', 'winterthur']);
const NON_DACH_CITIES = new Set([
  'amsterdam', 'venray', 'liege', 'brussels', 'bruessel', 'paris', 'lyon', 'nimes', 'nantes', 'toulon',
  'annecy', 'montpellier', 'toulouse', 'bordeaux', 'london', 'edinburgh', 'newcastle', 'manchester', 'dundalk',
  'krakow', 'warsaw', 'gdansk', 'prague', 'brno', 'budapest', 'stockholm', 'gothenburg', 'goeteborg',
  'umea', 'ostersund', 'oslo', 'trondheim', 'hamar', 'helsinki', 'leppavirta', 'madrid',
  'sanxenxo', 'lisbon', 'rome', 'milano', 'ljubljana', 'sofia',
]);

const EUROPEAN_COUNTRY_CODES = new Set([
  'DE', 'AT', 'CH', 'FR', 'GB', 'UK', 'NL', 'BE', 'LU', 'PL', 'CZ', 'SK', 'HU',
  'SE', 'NO', 'FI', 'DK', 'IS', 'IE', 'ES', 'PT', 'IT', 'SI', 'HR', 'BA', 'RS',
  'ME', 'MK', 'AL', 'BG', 'RO', 'GR', 'CY', 'MT', 'EE', 'LV', 'LT', 'UA', 'BY',
  'MD', 'LI', 'MC', 'AD', 'SM', 'VA', 'EU',
]);

const PL_NEIGHBOR_COUNTRY_CODES = new Set(['PL', 'DE', 'CZ', 'SK', 'HU', 'LT']);

export function isDachCountryCode(countryCode: string): boolean {
  const cc = String(countryCode || '').trim().toUpperCase();
  return cc === 'DE' || cc === 'AT' || cc === 'CH';
}

export function isPlNeighborCountryCode(countryCode: string): boolean {
  const cc = String(countryCode || '').trim().toUpperCase();
  return PL_NEIGHBOR_COUNTRY_CODES.has(cc);
}

export function isEuropeanCountryCode(countryCode: string): boolean {
  const cc = String(countryCode || '').trim().toUpperCase();
  return EUROPEAN_COUNTRY_CODES.has(cc);
}

export type ContinentCode = 'eu' | 'na' | 'sa' | 'oc' | 'as' | 'af';

const NORTH_AMERICA_COUNTRY_CODES = new Set([
  'US', 'CA', 'MX', 'CR', 'PA', 'GT', 'BZ', 'SV', 'HN', 'NI', 'CU', 'DO', 'HT', 'JM', 'PR', 'BS', 'BB', 'TT',
]);

const SOUTH_AMERICA_COUNTRY_CODES = new Set([
  'BR', 'AR', 'CL', 'CO', 'PE', 'UY', 'PY', 'BO', 'EC', 'VE', 'GY', 'SR',
]);

const OCEANIA_COUNTRY_CODES = new Set([
  'AU', 'NZ', 'FJ', 'PG', 'WS', 'TO', 'VU',
]);

const ASIA_COUNTRY_CODES = new Set([
  'JP', 'KR', 'CN', 'TW', 'HK', 'MO', 'SG', 'TH', 'VN', 'MY', 'ID', 'PH', 'IN', 'PK', 'BD', 'LK',
  'IL', 'AE', 'SA', 'QA', 'KW', 'BH', 'OM', 'JO', 'LB', 'TR', 'KZ', 'UZ', 'GE', 'AM', 'AZ', 'RU',
]);

const AFRICA_COUNTRY_CODES = new Set([
  'ZA', 'EG', 'MA', 'TN', 'DZ', 'KE', 'NG', 'GH', 'ET', 'TZ', 'UG', 'SN', 'CI', 'CM', 'AO', 'MZ', 'NA', 'BW', 'MU', 'RE',
]);

export function resolveContinentCode(countryCode: string | null | undefined): ContinentCode | null {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (!cc) return null;
  if (EUROPEAN_COUNTRY_CODES.has(cc)) return 'eu';
  if (NORTH_AMERICA_COUNTRY_CODES.has(cc)) return 'na';
  if (SOUTH_AMERICA_COUNTRY_CODES.has(cc)) return 'sa';
  if (OCEANIA_COUNTRY_CODES.has(cc)) return 'oc';
  if (ASIA_COUNTRY_CODES.has(cc)) return 'as';
  if (AFRICA_COUNTRY_CODES.has(cc)) return 'af';
  return null;
}

type ContinentLocale = 'de' | 'en' | 'fr' | 'pl';

const CONTINENT_LABELS: Record<ContinentCode, Record<ContinentLocale, string>> = {
  eu: { de: 'Europa', en: 'Europe', fr: 'Europe', pl: 'Europa' },
  na: { de: 'Nordamerika', en: 'North America', fr: 'Amérique du Nord', pl: 'Ameryka Północna' },
  sa: { de: 'Südamerika', en: 'South America', fr: 'Amérique du Sud', pl: 'Ameryka Południowa' },
  oc: { de: 'Ozeanien', en: 'Oceania', fr: 'Océanie', pl: 'Oceania' },
  as: { de: 'Asien', en: 'Asia', fr: 'Asie', pl: 'Azja' },
  af: { de: 'Afrika', en: 'Africa', fr: 'Afrique', pl: 'Afryka' },
};

const CONTINENT_SHORT_LABELS: Record<ContinentCode, Record<ContinentLocale, string>> = {
  eu: CONTINENT_LABELS.eu,
  na: { de: 'Nordamerika', en: 'N. America', fr: 'Amér. du Nord', pl: 'Am. Półn.' },
  sa: { de: 'Südamerika', en: 'S. America', fr: 'Amér. du Sud', pl: 'Am. Płd.' },
  oc: CONTINENT_LABELS.oc,
  as: CONTINENT_LABELS.as,
  af: CONTINENT_LABELS.af,
};

export function getContinentLabel(continent: ContinentCode, locale: ContinentLocale = 'de'): string {
  return CONTINENT_LABELS[continent][locale];
}

export function getContinentShortLabel(continent: ContinentCode, locale: ContinentLocale = 'de'): string {
  return CONTINENT_SHORT_LABELS[continent][locale];
}

export function detectEventCountryCode(
  regionKey: string,
  regionLabel: string,
  ort: string,
  explicitCountry?: string,
): string {
  const explicit = String(explicitCountry || '').trim().toUpperCase();
  // Ein expliziter ausländischer ISO-2-Code hat Vorrang; ein pauschales/Standard-'DE'
  // darf aber eindeutige Auslandshinweise wie "(CH)" oder "(US)" in regionLabel/ort nicht überschreiben.
  if (/^[A-Z]{2}$/.test(explicit) && explicit !== 'DE') return explicit;

  const label = String(regionLabel || '');
  const codeMatch = label.match(/\(([A-Z]{2})\)/);
  if (codeMatch) return codeMatch[1];

  const combined = `${label} ${ort || ''}`.toLowerCase();
  if (/(österreich|oesterreich|austria)/i.test(combined)) return 'AT';
  if (/(schweiz|switzerland|suisse)/i.test(combined)) return 'CH';
  if (/(frankreich|france)/i.test(combined)) return 'FR';
  if (/(polen|poland)/i.test(combined)) return 'PL';
  if (/(niederlande|netherlands|holland)/i.test(combined)) return 'NL';
  if (/(belgien|belgium|belgique)/i.test(combined)) return 'BE';
  if (/(tschechien|czech)/i.test(combined)) return 'CZ';
  if (/(ungarn|hungary)/i.test(combined)) return 'HU';
  if (/(schweden|sweden)/i.test(combined)) return 'SE';
  if (/(norwegen|norway)/i.test(combined)) return 'NO';
  if (/(finnland|finland)/i.test(combined)) return 'FI';
  if (/(dänemark|daenemark|denmark)/i.test(combined)) return 'DK';
  if (/(irland|ireland)/i.test(combined)) return 'IE';
  if (/(spanien|spain)/i.test(combined)) return 'ES';
  if (/(portugal)/i.test(combined)) return 'PT';
  if (/(italien|italy)/i.test(combined)) return 'IT';
  if (/(slowenien|slovenia)/i.test(combined)) return 'SI';
  if (/(bulgarien|bulgaria)/i.test(combined)) return 'BG';
  if (/(großbritannien|grossbritannien|vereinigtes königreich|vereinigtes koenigreich|united kingdom|\buk\b|england|schottland|scotland)/i.test(combined)) return 'UK';
  if (/(vereinigte staaten|united states|\busa\b)/i.test(combined)) return 'US';
  if (/(kanada|canada)/i.test(combined)) return 'CA';
  if (/(australien|australia)/i.test(combined)) return 'AU';
  if (/(neuseeland|new zealand)/i.test(combined)) return 'NZ';
  if (/(brasilien|brazil)/i.test(combined)) return 'BR';
  if (/(japan)/i.test(combined)) return 'JP';
  if (/(südkorea|suedkorea|south korea|korea)/i.test(combined)) return 'KR';
  if (/(singapur|singapore)/i.test(combined)) return 'SG';
  if (/(taiwan)/i.test(combined)) return 'TW';
  if (/(israel)/i.test(combined)) return 'IL';
  if (/(russland|russia)/i.test(combined)) return 'RU';
  if (/(mexiko|mexico)/i.test(combined)) return 'MX';
  if (/(südafrika|suedafrika|south africa)/i.test(combined)) return 'ZA';
  if (/(argentinien|argentina)/i.test(combined)) return 'AR';
  if (/(malaysia)/i.test(combined)) return 'MY';
  if (/(thailand)/i.test(combined)) return 'TH';
  if (/(indien|india)/i.test(combined)) return 'IN';
  if (/(china)/i.test(combined)) return 'CN';

  const key = normalizeKey(regionKey);
  if (AT_CITIES.has(key)) return 'AT';
  if (CH_CITIES.has(key)) return 'CH';
  if (NON_DACH_CITIES.has(key)) return 'EU';

  return 'DE';
}

export function resolveEventCountryCode(ev: {
  countryCode?: string;
  region?: string;
  regionLabel?: string;
  ort?: string;
}): string {
  return detectEventCountryCode(ev.region || '', ev.regionLabel || '', ev.ort || '', ev.countryCode);
}

/**
 * Erzeugt einen stabilen Cache-Schlüssel für das Geocoding einer Adresse.
 * Gibt null zurück, wenn der Ort nur ein allgemeiner Stadtname ohne Straßenangabe ist.
 */
export function getAddressLookupKey(ort: string, region: string): string | null {
  const cleanOrt = String(ort || '').trim();
  if (!cleanOrt || cleanOrt.length < 6) return null;

  const normalizedOrt = normalizeKey(cleanOrt);
  const normalizedRegion = normalizeKey(region);
  if (normalizedOrt === normalizedRegion) return null;

  // Nur echte Adressen / Veranstaltungsorte mit Komma, Hausnummer oder PLZ nachschlagen
  if (!/,|\d/.test(cleanOrt)) return null;

  return `${normalizedRegion}|${cleanOrt.toLowerCase().replace(/\s+/g, ' ')}`;
}

/**
 * Liefert das naheliegende Standardland einer UI-Sprache (Option A für Länder-Badges).
 * Bei Englisch (`en`) gibt es kein einzelnes Standardland → `null`.
 */
export function getLocaleHomeCountryCode(locale: string | null | undefined): string | null {
  const norm = String(locale || '').trim().toLowerCase();
  if (norm === 'de') return 'DE';
  if (norm === 'fr') return 'FR';
  if (norm === 'pl') return 'PL';
  return null;
}

/**
 * Entscheidet nach Option A, ob ein ISO-Länderbadge (`DE`, `FR`, `PL`, …) angezeigt wird:
 * - Auf `sugarpush.dance`: bei gemischten Listen (> 1 Land) ODER sobald das Event nicht zur
 *   Seitensprache passt (`de → DE`, `fr → FR`, `pl → PL`).
 * - Auf `wcs-hannover.de`: nur wenn mindestens ein Event `!== 'DE'` in der Liste vorkommt.
 */
export function shouldShowCountryBadge(options: {
  countryCode: string | null | undefined;
  locale: string | null | undefined;
  isSugarPush: boolean;
  hasMultipleCountries?: boolean;
  hasNonDeEvent?: boolean;
}): boolean {
  const cc = String(options.countryCode || '').trim().toUpperCase();
  if (!cc) return false;
  if (!options.isSugarPush) {
    return options.hasNonDeEvent ?? cc !== 'DE';
  }
  if (options.hasMultipleCountries) return true;
  const home = getLocaleHomeCountryCode(options.locale);
  if (home !== null) return cc !== home;
  return false;
}

