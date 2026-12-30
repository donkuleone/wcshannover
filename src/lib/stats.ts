import { getEventLinks } from './events.ts';
import { isProEvent, isRegionalEvent, REGIONAL_RADIUS_KM } from './filter.ts';
import {
  formatCityDisplayName,
  getContinentLabel,
  isDachCountryCode,
  isEuropeanCountryCode,
  normalizeKey,
  resolveContinentCode,
  resolveEventCountryCode,
  type ContinentCode,
} from './geo.ts';
import { getCountryFlag, getCountryNameDe } from './timeline.ts';
import {
  formatDeltaSummaryLine,
  formatSignedDelta,
  type StatsDeltaSummary,
} from './statsHistory.ts';
import { shouldTranslateEventToTargetLang, type TargetLocaleCode } from './localeScope.ts';
import type { EventTranslationFields } from './translations.ts';
import type { WcsEvent } from './types.ts';

export type StatsRegionScope = 'dach' | 'eu' | 'global';

export type SeedingHint = 'wsdc-no-socials' | 'low-socials' | 'well-covered';

export interface CategoryBreakdown {
  total: number;
  /** Reine Party-/Social-Zeilen (kategorie === 'party', nicht WSDC). */
  socials: number;
  /** Non-Party-Events mit explizit offener Party (inklParty === 'offen'). */
  openWorkshopParties: number;
  /** Gesamtzahl der Social-Gelegenheiten (socials + openWorkshopParties). */
  socialsTotal: number;
  kurse: number;
  /** Non-WSDC-Workshops (inkl. regionaler & überregionaler Pro-Workshops). */
  workshops: number;
  /** Non-WSDC-Festivals (z. B. Weekender ohne WSDC-Akkreditierung). */
  festivals: number;
  sonstiges: number;
  /** Redaktionell verifizierte Pro-Events (pro = ja, nicht WSDC). */
  proEvents: number;
  /** Offizielle WSDC-Events (wsdc = ja). */
  wsdcEvents: number;
  /** Wiederkehrende Angebote (wiederholung gesetzt). */
  recurring: number;
}

export interface CityStats extends CategoryBreakdown {
  cityKey: string;
  cityName: string;
  countryCode: string;
  distanceKm: number | null;
}

export type SeedingActionKind = 'seed' | 'cluster' | 'orgs' | 'check';

export interface SeedingAction {
  /** Stabile, sprechende Maßnahmen-ID, z. B. "AT-SEED", "AT-CLUSTER", "AT-ORGS", "DK-CHECK". */
  id: string;
  kind: SeedingActionKind;
  /** Menschenlesbare Beschreibung der Maßnahme. */
  label: string;
  /** Selbsttragender Ausführungs-Prompt für Antigravity (Zwischenablage & Deep-Link). */
  prompt: string;
  /** Offizieller Antigravity-Desktop-Deep-Link (`antigravity://open?prompt=...`). */
  deepLink: string;
}

export interface SeedingRecommendation {
  /** Datenbasierte Begründung, warum das Land als Seeding-Kandidat eingestuft wurde. */
  reason: string;
  /** Maximal 3 konkrete, umsetzbare Maßnahmenoptionen passend zum Projekt-Workflow. */
  actions: SeedingAction[];
  /** Zugehöriger wöchentlicher Europa-Social-Cluster-Prompt (falls vorhanden). */
  clusterPrompt: string | null;
  /** Bereits erfasste Städte im Land, die Events haben, aber noch 0 Socials. */
  citiesWithoutSocials: string[];
}

export interface CountryStats extends CategoryBreakdown {
  countryCode: string;
  countryName: string;
  flag: string;
  scope: StatsRegionScope;
  citiesCount: number;
  cities: CityStats[];
  seedingHint: SeedingHint;
  seedingRecommendation: SeedingRecommendation | null;
}

export interface MissingEuCountry {
  countryCode: string;
  countryName: string;
  flag: string;
  seedingRecommendation: SeedingRecommendation;
}

export interface DataQualityStats {
  missingCoords: number;
  cityFallbackCoords: number;
  missingDescription: number;
  missingLinks: number;
  manualStatus: number;
}

export interface ScopeCounts {
  /** Regionale Angebote (<= 175 km, nicht WSDC) */
  regionalHannover: number;
  /** Überregionale DE-Angebote (> 175 km, nicht WSDC) */
  overregionalDe: number;
  /** DACH gesamt (DE + AT + CH, inkl. WSDC) */
  dach: number;
  /** Europa gesamt (inkl. DACH & WSDC) */
  europe: number;
  /** Außerhalb Europas (Global) */
  globalNonEurope: number;
}

export const ALL_CONTINENT_CODES: readonly ContinentCode[] = ['eu', 'na', 'as', 'oc', 'sa', 'af'];

export interface ContinentStats extends CategoryBreakdown {
  continentCode: ContinentCode;
  countriesCount: number;
  citiesCount: number;
}

export interface DatasetStats {
  generatedAt: string;
  todayIso: string;
  totals: CategoryBreakdown;
  continentCount: number;
  continents: ContinentStats[];
  countryCount: number;
  cityCount: number;
  scopes: ScopeCounts;
  countries: CountryStats[];
  /** Europäische Länder mit Events (v. a. WSDC/Pro), aber noch 0 Socials. */
  euCountriesWithoutSocials: CountryStats[];
  /** Europäische Länder mit genau 1–2 Socials (Ausbau-Kandidaten). */
  euCountriesLowSocials: CountryStats[];
  /** Relevante europäische Länder ohne jeden Event-Eintrag. */
  missingEuCountries: MissingEuCountry[];
  quality: DataQualityStats;
}

/**
 * Kuratierte Liste europäischer Länder mit aktiver oder potenzieller WCS-Szene
 * für den Seeding-Radar ("weiße Flecken" mit 0 Events).
 */
export const TRACKED_EUROPEAN_COUNTRIES: readonly string[] = [
  'DE', 'AT', 'CH', 'NL', 'BE', 'LU', 'FR', 'GB', 'IE',
  'PL', 'CZ', 'SK', 'HU', 'SE', 'NO', 'FI', 'DK',
  'ES', 'PT', 'IT', 'SI', 'HR', 'BG', 'RO', 'EE', 'LV', 'LT', 'GR',
];

function createEmptyBreakdown(): CategoryBreakdown {
  return {
    total: 0,
    socials: 0,
    openWorkshopParties: 0,
    socialsTotal: 0,
    kurse: 0,
    workshops: 0,
    festivals: 0,
    sonstiges: 0,
    proEvents: 0,
    wsdcEvents: 0,
    recurring: 0,
  };
}

function addEventToBreakdown(target: CategoryBreakdown, ev: WcsEvent): void {
  target.total += 1;

  if (ev.wiederholung && ev.wiederholung.trim()) {
    target.recurring += 1;
  }

  if (ev.wsdc) {
    target.wsdcEvents += 1;
    if (ev.inklParty === 'offen') {
      target.openWorkshopParties += 1;
      target.socialsTotal += 1;
    }
    return;
  }

  if (isProEvent(ev)) {
    target.proEvents += 1;
  }

  if (ev.kategorie === 'party') {
    target.socials += 1;
    target.socialsTotal += 1;
  } else {
    if (ev.kategorie === 'kurs') target.kurse += 1;
    else if (ev.kategorie === 'workshop') target.workshops += 1;
    else if (ev.kategorie === 'festival') target.festivals += 1;
    else target.sonstiges += 1;

    if (ev.inklParty === 'offen') {
      target.openWorkshopParties += 1;
      target.socialsTotal += 1;
    }
  }
}

export function normalizeStatsCountryCode(rawCode: string): string {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return 'DE';
  if (code === 'UK') return 'GB';
  return code;
}

function classifyCountryScope(countryCode: string): StatsRegionScope {
  if (isDachCountryCode(countryCode)) return 'dach';
  if (isEuropeanCountryCode(countryCode)) return 'eu';
  return 'global';
}

function classifySeedingHint(
  scope: StatsRegionScope,
  socialsTotal: number,
  wsdcOrProCount: number,
): SeedingHint {
  if (scope === 'global') return 'well-covered';
  if (socialsTotal === 0 && wsdcOrProCount > 0) return 'wsdc-no-socials';
  if (socialsTotal < 3) return 'low-socials';
  return 'well-covered';
}

const EU_CLUSTER_PROMPTS: Record<string, { file: string; schedule: string }> = {
  AT: { file: 'prompts/update_socials_at_ch.txt', schedule: 'Mi 06:00' },
  CH: { file: 'prompts/update_socials_at_ch.txt', schedule: 'Mi 06:00' },
  NL: { file: 'prompts/update_socials_nl.txt', schedule: 'Do 04:00' },
  FR: { file: 'prompts/update_socials_eu_west_fr_be.txt', schedule: 'Fr 04:00' },
  BE: { file: 'prompts/update_socials_eu_west_fr_be.txt', schedule: 'Fr 04:00' },
  LU: { file: 'prompts/update_socials_eu_west_fr_be.txt', schedule: 'Fr 04:00' },
  GB: { file: 'prompts/update_socials_eu_west_uk_es.txt', schedule: 'Fr 06:00' },
  IE: { file: 'prompts/update_socials_eu_west_uk_es.txt', schedule: 'Fr 06:00' },
  ES: { file: 'prompts/update_socials_eu_west_uk_es.txt', schedule: 'Fr 06:00' },
  PT: { file: 'prompts/update_socials_eu_west_uk_es.txt', schedule: 'Fr 06:00' },
  SE: { file: 'prompts/update_socials_eu_nord.txt', schedule: 'Sa 04:00' },
  NO: { file: 'prompts/update_socials_eu_nord.txt', schedule: 'Sa 04:00' },
  FI: { file: 'prompts/update_socials_eu_nord.txt', schedule: 'Sa 04:00' },
  DK: { file: 'prompts/update_socials_eu_nord.txt', schedule: 'Sa 04:00' },
  IS: { file: 'prompts/update_socials_eu_nord.txt', schedule: 'Sa 04:00' },
  PL: { file: 'prompts/update_socials_eu_ost.txt', schedule: 'Sa 06:00' },
  CZ: { file: 'prompts/update_socials_eu_ost.txt', schedule: 'Sa 06:00' },
  HU: { file: 'prompts/update_socials_eu_ost.txt', schedule: 'Sa 06:00' },
  SK: { file: 'prompts/update_socials_eu_ost.txt', schedule: 'Sa 06:00' },
  EE: { file: 'prompts/update_socials_eu_ost.txt', schedule: 'Sa 06:00' },
  LV: { file: 'prompts/update_socials_eu_ost.txt', schedule: 'Sa 06:00' },
  LT: { file: 'prompts/update_socials_eu_ost.txt', schedule: 'Sa 06:00' },
  IT: { file: 'prompts/update_socials_eu_sued.txt', schedule: 'So 06:00' },
  SI: { file: 'prompts/update_socials_eu_sued.txt', schedule: 'So 06:00' },
  HR: { file: 'prompts/update_socials_eu_sued.txt', schedule: 'So 06:00' },
  RO: { file: 'prompts/update_socials_eu_sued.txt', schedule: 'So 06:00' },
  BG: { file: 'prompts/update_socials_eu_sued.txt', schedule: 'So 06:00' },
  GR: { file: 'prompts/update_socials_eu_sued.txt', schedule: 'So 06:00' },
};

const EU_COUNTRY_HUBS: Record<string, string> = {
  LU: 'Luxemburg-Stadt',
  SK: 'Bratislava',
  DK: 'Kopenhagen & Aarhus',
  HR: 'Zagreb & Split',
  RO: 'Bukarest & Cluj-Napoca',
  EE: 'Tallinn',
  LV: 'Riga',
  LT: 'Vilnius',
  GR: 'Athen & Thessaloniki',
  IE: 'Dublin & Dundalk',
  SI: 'Ljubljana',
  BG: 'Sofia',
};

function formatCityList(cities: readonly string[], limit = 4): string {
  if (cities.length === 0) return '';
  const shown = cities.slice(0, limit).join(', ');
  return cities.length > limit ? `${shown} (+${cities.length - limit} weitere)` : shown;
}

export function buildAntigravityDeepLink(prompt: string): string {
  return `antigravity://open?prompt=${encodeURIComponent(prompt)}`;
}

function createSeedingAction(
  id: string,
  kind: SeedingActionKind,
  label: string,
  prompt: string,
): SeedingAction {
  return {
    id,
    kind,
    label,
    prompt,
    deepLink: buildAntigravityDeepLink(prompt),
  };
}

export function buildBatchSeedingPrompt(actions: readonly SeedingAction[]): string {
  if (actions.length === 0) return '';
  if (actions.length === 1) return actions[0].prompt;

  const lines: string[] = [
    `Führe im Repo donkuleone/wcshannover (Event-Daten in Cloudflare D1 über die Admin-API, siehe prompts/sheet_rules.md) folgende ${actions.length} Seeding-Maßnahmen nacheinander aus. Lies zuerst prompts/sheet_rules.md und schließe jeden Lauf gemäß der dortigen Lauf-Protokollierung ab:`,
    '',
  ];
  actions.forEach((action, index) => {
    lines.push(`${index + 1}. [${action.id}] ${action.label}`);
  });
  return lines.join('\n');
}

export function formatSeedingActionIdsPrompt(actions: readonly SeedingAction[]): string {
  if (actions.length === 0) return '';
  return `Führe bitte folgende Seeding-Maßnahmen aus: ${actions.map((a) => a.id).join(', ')}`;
}

export function findSeedingActionById(
  stats: DatasetStats,
  rawId: string,
): { countryCode: string; countryName: string; action: SeedingAction } | null {
  const targetId = String(rawId || '').trim().toUpperCase();
  if (!targetId) return null;

  for (const country of stats.countries) {
    const found = country.seedingRecommendation?.actions.find((a) => a.id === targetId);
    if (found) {
      return { countryCode: country.countryCode, countryName: country.countryName, action: found };
    }
  }
  for (const missing of stats.missingEuCountries) {
    const found = missing.seedingRecommendation.actions.find((a) => a.id === targetId);
    if (found) {
      return { countryCode: missing.countryCode, countryName: missing.countryName, action: found };
    }
  }
  return null;
}

export function buildCountrySeedingRecommendation(params: {
  countryCode: string;
  countryName: string;
  scope: StatsRegionScope;
  seedingHint: SeedingHint;
  breakdown: CategoryBreakdown;
  cities: readonly CityStats[];
}): SeedingRecommendation | null {
  const { countryCode, countryName, seedingHint, breakdown, cities } = params;
  if (seedingHint === 'well-covered') return null;

  const cluster = EU_CLUSTER_PROMPTS[countryCode] ?? null;
  const citiesWithoutSocials = cities
    .filter((c) => c.socialsTotal === 0)
    .map((c) => c.cityName);
  const focusCities = formatCityList(
    citiesWithoutSocials.length > 0 ? citiesWithoutSocials : cities.map((c) => c.cityName),
    3,
  );

  const eventParts: string[] = [];
  if (breakdown.wsdcEvents > 0) {
    eventParts.push(`${breakdown.wsdcEvents} WSDC-Festival${breakdown.wsdcEvents === 1 ? '' : 's'}`);
  }
  if (breakdown.proEvents > 0) {
    eventParts.push(`${breakdown.proEvents} Pro-Event${breakdown.proEvents === 1 ? '' : 's'}`);
  }
  if (eventParts.length === 0) {
    eventParts.push(`${breakdown.total} Event${breakdown.total === 1 ? '' : 's'}`);
  }

  let reason: string;
  if (seedingHint === 'wsdc-no-socials') {
    reason = `In ${countryName} sind ${eventParts.join(' und ')} in ${cities.length} ${cities.length === 1 ? 'Stadt' : 'Städten'} erfasst, aber bisher 0 offene Socials. Die lokale WCS-Szene ist über die Großevents bereits nachgewiesen – regelmäßige Partys für Reisende fehlen noch komplett.`;
  } else {
    const cityGapNote =
      citiesWithoutSocials.length > 0
        ? ` In ${formatCityList(citiesWithoutSocials, 3)} sind zwar Events erfasst, aber noch keine Socials.`
        : '';
    reason = `In ${countryName} gibt es ${eventParts.join(' und ')} in ${cities.length} ${cities.length === 1 ? 'Stadt' : 'Städten'}, aber erst ${breakdown.socialsTotal} Social${breakdown.socialsTotal === 1 ? '' : 's'} (Richtwert: ≥ 3 für verlässliche Länder-Abdeckung).${cityGapNote}`;
  }

  const actions: SeedingAction[] = [];

  const seedId = `${countryCode}-SEED`;
  const seedLabel = focusCities
    ? `On-Demand-Seeding gezielt für ${countryName} (${focusCities}): Einmaligen Suchlauf mit prompts/update_socials_bundesland.txt direkt im Chat starten.`
    : `On-Demand-Seeding für ${countryName}: Einmaligen Suchlauf mit prompts/update_socials_bundesland.txt direkt im Chat starten.`;
  const seedPrompt = `[${seedId}] Führe im Repo donkuleone/wcshannover ein einmaliges On-Demand-Seeding für ${countryName}${
    focusCities ? ` (Fokus-Städte: ${focusCities})` : ''
  } durch. Lies prompts/sheet_rules.md und prompts/update_socials_bundesland.txt, recherchiere offene WCS-Socials, trage verifizierte Treffer direkt über die D1-Admin-API ein (Lauf-Protokollierung gemäß prompts/sheet_rules.md §1/§5).`;
  actions.push(createSeedingAction(seedId, 'seed', seedLabel, seedPrompt));

  if (cluster) {
    const clusterId = `${countryCode}-CLUSTER`;
    const clusterLabel = `Wöchentlichen Cluster-Prompt schärfen: ${cluster.file} (läuft ${cluster.schedule}) um gezielte lokale WCS-Communities, Tanzschulen oder Facebook-Gruppen in ${countryName} ergänzen.`;
    const clusterPromptText = `[${clusterId}] Schärfe im Repo donkuleone/wcshannover den wöchentlichen Cluster-Prompt ${cluster.file} (läuft ${cluster.schedule}): Recherchiere aktive lokale WCS-Communities, Tanzschulen und Facebook-/Instagram-Gruppen in ${countryName}${
      focusCities ? ` (${focusCities})` : ''
    }, ergänze sie gezielt als Suchziele in ${cluster.file} und erstelle einen sauberen Commit/PR.`;
    actions.push(createSeedingAction(clusterId, 'cluster', clusterLabel, clusterPromptText));
  } else if (countryCode === 'DE') {
    const clusterId = 'DE-CLUSTER';
    const clusterLabel =
      'DE-Social-Cluster prüfen: prompts/update_socials_nord_ost.txt, _west.txt und _sued.txt auf regionale Lücken prüfen.';
    const clusterPromptText = `[${clusterId}] Prüfe im Repo donkuleone/wcshannover die DE-Social-Cluster-Prompts (prompts/update_socials_nord_ost.txt, prompts/update_socials_west.txt, prompts/update_socials_sued.txt) auf regionale Lücken in Deutschland${
      focusCities ? ` (u. a. ${focusCities})` : ''
    } und ergänze fehlende lokale WCS-Communities als Suchziele.`;
    actions.push(createSeedingAction(clusterId, 'cluster', clusterLabel, clusterPromptText));
  }

  if (breakdown.wsdcEvents > 0 || breakdown.proEvents > 0) {
    const orgsId = `${countryCode}-ORGS`;
    const orgsLabel = `Veranstalter der bestehenden WSDC-/Pro-Events in ${countryName} abklopfen: Deren Websites und Social-Media-Kanäle verweisen fast immer auf lokale wöchentliche oder monatliche Socials.`;
    const orgsPrompt = `[${orgsId}] Prüfe im Repo donkuleone/wcshannover die Veranstalter der bereits erfassten WSDC-/Pro-Events in ${countryName} (aus public/data/events.json) auf regelmäßige lokale WCS-Socials (Websites, Social Media). Lies prompts/sheet_rules.md, trage verifizierte offene Socials direkt über die D1-Admin-API ein (Lauf-Protokollierung gemäß prompts/sheet_rules.md §1/§5).`;
    actions.push(createSeedingAction(orgsId, 'orgs', orgsLabel, orgsPrompt));
  }

  return {
    reason,
    actions: actions.slice(0, 3),
    clusterPrompt: cluster?.file ?? null,
    citiesWithoutSocials,
  };
}

export function buildMissingCountrySeedingRecommendation(
  countryCode: string,
  countryName: string,
): SeedingRecommendation {
  const cluster = EU_CLUSTER_PROMPTS[countryCode] ?? null;
  const hubs = EU_COUNTRY_HUBS[countryCode] || `die Hauptstadt von ${countryName}`;

  const checkId = `${countryCode}-CHECK`;
  const checkLabel = `Kurz-Check auf aktive WCS-Szene: Gezielt nach „West Coast Swing ${hubs}“ (Websites, Facebook-Gruppen, Instagram) suchen.`;
  const checkPrompt = `[${checkId}] Prüfe im Repo donkuleone/wcshannover per Web-Recherche, ob es in ${countryName} (insbesondere ${hubs}) eine aktive West-Coast-Swing-Szene (Websites, Facebook-Gruppen, Instagram, Tanzschulen) gibt. Fasse das Ergebnis kurz zusammen und trage verifizierte offene Socials gemäß prompts/sheet_rules.md direkt über die D1-Admin-API ein.`;

  const seedId = `${countryCode}-SEED`;
  const seedLabel = `Bei Treffern Erstbefüllung über prompts/update_socials_bundesland.txt für ${countryName} (${hubs}) durchführen.`;
  const seedPrompt = `[${seedId}] Führe im Repo donkuleone/wcshannover eine Erstbefüllung für ${countryName} (${hubs}) durch. Lies prompts/sheet_rules.md und prompts/update_socials_bundesland.txt, recherchiere offene WCS-Socials, trage verifizierte Treffer direkt über die D1-Admin-API ein (Lauf-Protokollierung gemäß prompts/sheet_rules.md §1/§5).`;

  const actions: SeedingAction[] = [
    createSeedingAction(checkId, 'check', checkLabel, checkPrompt),
    createSeedingAction(seedId, 'seed', seedLabel, seedPrompt),
  ];

  if (cluster) {
    const clusterId = `${countryCode}-CLUSTER`;
    const clusterLabel = `Dauerhafte Pflege absichern: Prüfen, ob ${countryName} im wöchentlichen Cluster-Prompt ${cluster.file} (${cluster.schedule}) bereits als Suchziel enthalten ist.`;
    const clusterPromptText = `[${clusterId}] Prüfe im Repo donkuleone/wcshannover, ob ${countryName} (${hubs}) im wöchentlichen Cluster-Prompt ${cluster.file} (${cluster.schedule}) bereits als Suchziel enthalten ist, und ergänze fehlende lokale WCS-Communities oder Städte dort sauber.`;
    actions.push(createSeedingAction(clusterId, 'cluster', clusterLabel, clusterPromptText));
  }

  return {
    reason: `Für ${countryName} ist bislang kein einziges Event (weder WSDC noch Social) erfasst – potenzieller weißer Fleck auf der Europa-Karte für WCS-Reisende.`,
    actions: actions.slice(0, 3),
    clusterPrompt: cluster?.file ?? null,
    citiesWithoutSocials: [],
  };
}

/**
 * Berechnet vollständige Abdeckungs-, Länder-, Städte- und Qualitätsstatistiken
 * direkt aus den aktiven Events (public/data/events.json).
 */
export function computeDatasetStats(
  events: readonly WcsEvent[],
  meta: { generatedAt?: string; todayIso?: string } = {},
): DatasetStats {
  const totals = createEmptyBreakdown();
  const scopes: ScopeCounts = {
    regionalHannover: 0,
    overregionalDe: 0,
    dach: 0,
    europe: 0,
    globalNonEurope: 0,
  };
  const quality: DataQualityStats = {
    missingCoords: 0,
    cityFallbackCoords: 0,
    missingDescription: 0,
    missingLinks: 0,
    manualStatus: 0,
  };

  interface CountryAccumulator {
    countryCode: string;
    breakdown: CategoryBreakdown;
    cities: Map<string, { cityKey: string; cityName: string; distanceKm: number | null; breakdown: CategoryBreakdown }>;
  }

  const countryMap = new Map<string, CountryAccumulator>();
  const globalCityKeys = new Set<string>();

  for (const ev of events) {
    addEventToBreakdown(totals, ev);

    const countryCode = normalizeStatsCountryCode(resolveEventCountryCode(ev));
    const scope = classifyCountryScope(countryCode);

    if (scope === 'dach') {
      scopes.dach += 1;
      scopes.europe += 1;
    } else if (scope === 'eu') {
      scopes.europe += 1;
    } else {
      scopes.globalNonEurope += 1;
    }

    if (isRegionalEvent(ev)) {
      scopes.regionalHannover += 1;
    } else if (
      countryCode === 'DE' &&
      !ev.wsdc &&
      ev.distanceKm !== null &&
      ev.distanceKm > REGIONAL_RADIUS_KM
    ) {
      scopes.overregionalDe += 1;
    }

    // Datenqualität
    if (ev.lat === null || ev.lng === null || !Number.isFinite(ev.lat) || !Number.isFinite(ev.lng)) {
      quality.missingCoords += 1;
    } else if (ev.coordSource === 'city-fallback') {
      quality.cityFallbackCoords += 1;
    }
    if (!String(ev.beschreibung || '').trim()) {
      quality.missingDescription += 1;
    }
    const links = getEventLinks(ev);
    if (!links.website && !links.anmeldung && !links.quelle) {
      quality.missingLinks += 1;
    }
    if (ev.status === 'manuell') {
      quality.manualStatus += 1;
    }

    // Land & Stadt aggregieren
    let countryAcc = countryMap.get(countryCode);
    if (!countryAcc) {
      countryAcc = {
        countryCode,
        breakdown: createEmptyBreakdown(),
        cities: new Map(),
      };
      countryMap.set(countryCode, countryAcc);
    }
    addEventToBreakdown(countryAcc.breakdown, ev);

    const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
    const cityKey = normalizeKey(ev.region || cityName) || 'unbekannt';
    globalCityKeys.add(`${countryCode}:${cityKey}`);

    let cityAcc = countryAcc.cities.get(cityKey);
    if (!cityAcc) {
      cityAcc = {
        cityKey,
        cityName,
        distanceKm: ev.distanceKm ?? null,
        breakdown: createEmptyBreakdown(),
      };
      countryAcc.cities.set(cityKey, cityAcc);
    } else if (
      ev.distanceKm !== null &&
      ev.distanceKm !== undefined &&
      (cityAcc.distanceKm === null || ev.distanceKm < cityAcc.distanceKm)
    ) {
      cityAcc.distanceKm = ev.distanceKm;
    }
    addEventToBreakdown(cityAcc.breakdown, ev);
  }

  const countries: CountryStats[] = Array.from(countryMap.values())
    .map((acc) => {
      const scope = classifyCountryScope(acc.countryCode);
      const cities: CityStats[] = Array.from(acc.cities.values())
        .map((c) => ({
          cityKey: c.cityKey,
          cityName: c.cityName,
          countryCode: acc.countryCode,
          distanceKm: c.distanceKm,
          ...c.breakdown,
        }))
        .sort((a, b) => b.total - a.total || a.cityName.localeCompare(b.cityName, 'de'));

      const countryName = getCountryNameDe(acc.countryCode);
      const seedingHint = classifySeedingHint(
        scope,
        acc.breakdown.socialsTotal,
        acc.breakdown.wsdcEvents + acc.breakdown.proEvents,
      );

      return {
        countryCode: acc.countryCode,
        countryName,
        flag: getCountryFlag(acc.countryCode),
        scope,
        citiesCount: cities.length,
        cities,
        seedingHint,
        seedingRecommendation: buildCountrySeedingRecommendation({
          countryCode: acc.countryCode,
          countryName,
          scope,
          seedingHint,
          breakdown: acc.breakdown,
          cities,
        }),
        ...acc.breakdown,
      };
    })
    .sort((a, b) => b.total - a.total || a.countryName.localeCompare(b.countryName, 'de'));

  const presentCodes = new Set(countries.map((c) => c.countryCode));

  const euCountriesWithoutSocials = countries
    .filter((c) => c.scope !== 'global' && c.socialsTotal === 0)
    .sort((a, b) => b.total - a.total || a.countryName.localeCompare(b.countryName, 'de'));

  const euCountriesLowSocials = countries
    .filter((c) => c.scope !== 'global' && c.socialsTotal > 0 && c.socialsTotal < 3)
    .sort((a, b) => a.socialsTotal - b.socialsTotal || b.total - a.total);

  const missingEuCountries: MissingEuCountry[] = TRACKED_EUROPEAN_COUNTRIES
    .filter((code) => !presentCodes.has(code))
    .map((code) => {
      const countryName = getCountryNameDe(code);
      return {
        countryCode: code,
        countryName,
        flag: getCountryFlag(code),
        seedingRecommendation: buildMissingCountrySeedingRecommendation(code, countryName),
      };
    });

  const continentMap = new Map<ContinentCode, ContinentStats>();
  for (const code of ALL_CONTINENT_CODES) {
    continentMap.set(code, {
      continentCode: code,
      countriesCount: 0,
      citiesCount: 0,
      ...createEmptyBreakdown(),
    });
  }
  for (const country of countries) {
    const contCode = resolveContinentCode(country.countryCode);
    if (!contCode) continue;
    const target = continentMap.get(contCode)!;
    target.countriesCount += 1;
    target.citiesCount += country.citiesCount;
    target.total += country.total;
    target.socials += country.socials;
    target.openWorkshopParties += country.openWorkshopParties;
    target.socialsTotal += country.socialsTotal;
    target.kurse += country.kurse;
    target.workshops += country.workshops;
    target.festivals += country.festivals;
    target.sonstiges += country.sonstiges;
    target.proEvents += country.proEvents;
    target.wsdcEvents += country.wsdcEvents;
    target.recurring += country.recurring;
  }
  const continents = Array.from(continentMap.values()).sort(
    (a, b) =>
      b.total - a.total ||
      ALL_CONTINENT_CODES.indexOf(a.continentCode) - ALL_CONTINENT_CODES.indexOf(b.continentCode),
  );
  const continentCount = continents.filter((c) => c.total > 0).length;

  return {
    generatedAt: meta.generatedAt || '',
    todayIso: meta.todayIso || new Date().toISOString().slice(0, 10),
    totals,
    continentCount,
    continents,
    countryCount: countries.length,
    cityCount: globalCityKeys.size,
    scopes,
    countries,
    euCountriesWithoutSocials,
    euCountriesLowSocials,
    missingEuCountries,
    quality,
  };
}

/**
 * Kurze Einzeiler-Zusammenfassung für E-Mail-Betreff.
 */
export function formatStatsOneLineSummary(
  stats: DatasetStats,
  delta?: StatsDeltaSummary | null,
): string {
  const deltaSuffix = delta
    ? ` [${formatSignedDelta(delta.total)} aktiv, ${formatSignedDelta(delta.socialsTotal)} Socials vs. ${delta.daysSpan}T]`
    : '';
  return `Wochen-Statistik: ${stats.totals.total} Events · ${stats.countryCount} Länder · ${stats.cityCount} Städte (${stats.totals.socialsTotal} Socials, ${stats.totals.proEvents} Pro, ${stats.totals.wsdcEvents} WSDC, ${stats.totals.kurse} Kurse)${deltaSuffix}`;
}

function padRight(text: string, width: number): string {
  const str = String(text);
  return str.length >= width ? str.slice(0, width) : str + ' '.repeat(width - str.length);
}

function padLeft(value: number | string, width: number): string {
  const str = String(value);
  return str.length >= width ? str : ' '.repeat(width - str.length) + str;
}

/**
 * Erzeugt einen kompakten, gut lesbaren Klartext-Wochenbericht für E-Mail & Zwischenablage.
 */
export function formatStatsPlainTextReport(
  stats: DatasetStats,
  options: { statsUrl?: string; delta?: StatsDeltaSummary | null } = {},
): string {
  const statsUrl = options.statsUrl || 'https://www.wcs-hannover.de/admin/?tab=stats';
  const lines: string[] = [];

  lines.push(`WCS HANNOVER – DATENSTATISTIK & SEEDING-REPORT (${stats.todayIso})`);
  lines.push(`Interaktive Live-Ansicht: ${statsUrl}`);
  lines.push('');

  lines.push('ÜBERBLICK:');
  lines.push(`• Aktive Angebote gesamt: ${stats.totals.total} in ${stats.countryCount} Ländern und ${stats.cityCount} Städten`);
  const continentSummary = stats.continents
    .map((c) => `${getContinentLabel(c.continentCode, 'de')} ${c.total}`)
    .join(' · ');
  lines.push(`• Kontinente (${stats.continentCount}/6):       ${continentSummary}`);
  if (options.delta) {
    lines.push(`• ${formatDeltaSummaryLine(options.delta)}`);
  }
  lines.push('');

  lines.push('NACH KATEGORIE / EVENT-TYP:');
  const openPartyNote =
    stats.totals.openWorkshopParties > 0
      ? ` (${stats.totals.socials} reine Partys + ${stats.totals.openWorkshopParties} offene Workshop-Partys)`
      : '';
  lines.push(`• Socials / Partys:       ${stats.totals.socialsTotal}${openPartyNote}`);
  lines.push(`• Kurse:                  ${stats.totals.kurse} (${stats.totals.recurring} wiederkehrende Angebote gesamt)`);
  lines.push(`• Workshops (Non-WSDC):   ${stats.totals.workshops}`);
  lines.push(`• Pro-Events (Non-WSDC):  ${stats.totals.proEvents}`);
  lines.push(`• WSDC-Festivals:         ${stats.totals.wsdcEvents}`);
  lines.push(`• Sonstige Festivals:     ${stats.totals.festivals}`);
  lines.push(`• Sonstiges:              ${stats.totals.sonstiges}`);
  lines.push('');

  lines.push('LÄNDER-ÜBERSICHT (TOP 20 NACH EVENTS):');
  lines.push('Land                      Städte  Socials  Kurse  Pro  WSDC  Gesamt');
  lines.push('-------------------------------------------------------------------');
  for (const c of stats.countries.slice(0, 20)) {
    const label = `${c.countryCode} ${c.countryName}`;
    lines.push(
      `${padRight(label, 25)} ${padLeft(c.citiesCount, 6)}  ${padLeft(c.socialsTotal, 7)}  ${padLeft(c.kurse, 5)}  ${padLeft(c.proEvents, 3)}  ${padLeft(c.wsdcEvents, 4)}  ${padLeft(c.total, 6)}`,
    );
  }
  if (stats.countries.length > 20) {
    lines.push(`... sowie ${stats.countries.length - 20} weitere Länder (alle Details unter ${statsUrl})`);
  }
  lines.push('');

  lines.push('SEEDING-RADAR (EUROPA):');
  if (stats.euCountriesWithoutSocials.length > 0) {
    const list = stats.euCountriesWithoutSocials
      .map((c) => {
        const primaryId = c.seedingRecommendation?.actions[0]?.id;
        return `${c.countryName} (${c.wsdcEvents} WSDC, ${c.proEvents} Pro, ${c.total} ges.)${primaryId ? ` [${primaryId}]` : ''}`;
      })
      .join(' · ');
    lines.push(`• Mit Events, aber 0 Socials (${stats.euCountriesWithoutSocials.length}): ${list}`);
  } else {
    lines.push('• Mit Events, aber 0 Socials: Keine – alle abgedeckten EU-Länder haben mindestens 1 Social.');
  }

  if (stats.euCountriesLowSocials.length > 0) {
    const list = stats.euCountriesLowSocials
      .map((c) => {
        const primaryId = c.seedingRecommendation?.actions[0]?.id;
        return `${c.countryName} (${c.socialsTotal} Social${c.socialsTotal === 1 ? '' : 's'})${primaryId ? ` [${primaryId}]` : ''}`;
      })
      .join(' · ');
    lines.push(`• Wenige Socials (1–2) (${stats.euCountriesLowSocials.length}): ${list}`);
  }

  if (stats.missingEuCountries.length > 0) {
    const list = stats.missingEuCountries
      .map((c) => {
        const primaryId = c.seedingRecommendation.actions[0]?.id;
        return `${c.countryName}${primaryId ? ` [${primaryId}]` : ''}`;
      })
      .join(', ');
    lines.push(`• Noch 0 Events in Europa (${stats.missingEuCountries.length}): ${list}`);
  }
  const topIds = [
    ...stats.euCountriesWithoutSocials.slice(0, 3).map((c) => c.seedingRecommendation?.actions[0]?.id),
    ...stats.euCountriesLowSocials.slice(0, 2).map((c) => c.seedingRecommendation?.actions[0]?.id),
  ].filter(Boolean);
  if (topIds.length > 0) {
    lines.push(`• Schnellstart im Antigravity-Chat: „Führe ${topIds.slice(0, 3).join(', ')} aus“ (alle Details & Copy-Buttons unter ${statsUrl})`);
  }
  lines.push('');

  lines.push('DATENQUALITÄT:');
  lines.push(
    `• Ohne Koordinaten: ${stats.quality.missingCoords} · City-Fallback-Koordinaten: ${stats.quality.cityFallbackCoords} · Ohne Beschreibung: ${stats.quality.missingDescription} · Ohne Link: ${stats.quality.missingLinks} · Status "manuell": ${stats.quality.manualStatus}`,
  );

  return lines.join('\n');
}

export const TARGET_TRANSLATION_LOCALES: readonly TargetLocaleCode[] = ['en', 'de', 'fr', 'pl'];

export interface LanguageCoverageStats {
  lang: TargetLocaleCode;
  nativeCount: number;
  eligibleCount: number;
  translatedCount: number;
  missingCount: number;
  availableCount: number;
  scopeTotal: number;
}

export interface ContinentQualityStats {
  continentCode: ContinentCode;
  total: number;
  exactCoordsCount: number;
  cityFallbackCoordsCount: number;
  missingCoordsCount: number;
  coursesTotal: number;
  coursesWithStructuredFields: number;
  wsdcTotal: number;
  wsdcWithTrainer: number;
  proTotal: number;
  proWithTrainer: number;
  verifiedCount: number;
}

export interface EnrichmentSummary {
  totalActive: number;
  sourceLangCounts: Record<TargetLocaleCode, number>;
  languages: LanguageCoverageStats[];
  wsdcTotal: number;
  wsdcWithTrainer: number;
  proTotal: number;
  proWithTrainer: number;
  allWithTrainer: number;
  coursesTotal: number;
  coursesWithStructuredFields: number;
  exactCoordsCount: number;
  cityFallbackCoordsCount: number;
  missingCoordsCount: number;
  missingDescriptionCount: number;
  missingLinksCount: number;
  hygieneClean: boolean;
  verifiedCount: number;
  byContinent: ContinentQualityStats[];
}

function normalizeSourceLang(raw?: string): TargetLocaleCode {
  const code = String(raw || '').trim().toLowerCase();
  if (code === 'en' || code === 'de' || code === 'fr' || code === 'pl') return code;
  return 'de';
}

function hasAnySourceText(ev: WcsEvent): boolean {
  return Boolean(
    String(ev.beschreibung || '').trim() ||
      String(ev.highlight || '').trim() ||
      String(ev.mitgliedschaft || '').trim() ||
      String(ev.preis || '').trim(),
  );
}

function hasAnyTranslationEntry(tr?: EventTranslationFields): boolean {
  if (!tr) return false;
  return Boolean(tr.beschreibung || tr.highlight || tr.preis || tr.mitgliedschaft);
}

/**
 * Berechnet globale Anreicherungs-, Koordinaten-, Kurs- und Sprachabdeckungs-Kennzahlen
 * gemäß Ziel-Scope („Global × Alle Sprachen, Lokal × 2“).
 */
export function computeEnrichmentSummary(
  events: readonly WcsEvent[],
  translationsByLang: Partial<Record<TargetLocaleCode, Record<string, EventTranslationFields>>> = {},
): EnrichmentSummary {
  const activeEvents = events.filter((ev) => {
    const st = String(ev.status || '').toLowerCase();
    return st === 'aktiv' || st === 'manuell';
  });

  const sourceLangCounts: Record<TargetLocaleCode, number> = {
    en: 0,
    de: 0,
    fr: 0,
    pl: 0,
  };

  let wsdcTotal = 0;
  let wsdcWithTrainer = 0;
  let proTotal = 0;
  let proWithTrainer = 0;
  let allWithTrainer = 0;
  let coursesTotal = 0;
  let coursesWithStructuredFields = 0;
  let exactCoordsCount = 0;
  let cityFallbackCoordsCount = 0;
  let missingCoordsCount = 0;
  let missingDescriptionCount = 0;
  let missingLinksCount = 0;
  let verifiedCount = 0;

  const continentQualityMap = new Map<ContinentCode, ContinentQualityStats>();
  for (const code of ALL_CONTINENT_CODES) {
    continentQualityMap.set(code, {
      continentCode: code,
      total: 0,
      exactCoordsCount: 0,
      cityFallbackCoordsCount: 0,
      missingCoordsCount: 0,
      coursesTotal: 0,
      coursesWithStructuredFields: 0,
      wsdcTotal: 0,
      wsdcWithTrainer: 0,
      proTotal: 0,
      proWithTrainer: 0,
      verifiedCount: 0,
    });
  }

  for (const ev of activeEvents) {
    sourceLangCounts[normalizeSourceLang(ev.sourceLang)] += 1;

    const countryCode = normalizeStatsCountryCode(resolveEventCountryCode(ev));
    const continentCode = resolveContinentCode(countryCode);
    const contBucket = continentCode ? continentQualityMap.get(continentCode) ?? null : null;
    if (contBucket) {
      contBucket.total += 1;
    }

    const hasTrainer = Boolean(ev.trainer && String(ev.trainer).trim().length > 0);
    if (hasTrainer) allWithTrainer += 1;

    if (ev.wsdc) {
      wsdcTotal += 1;
      if (hasTrainer) wsdcWithTrainer += 1;
      if (contBucket) {
        contBucket.wsdcTotal += 1;
        if (hasTrainer) contBucket.wsdcWithTrainer += 1;
      }
    } else if (isProEvent(ev)) {
      proTotal += 1;
      if (hasTrainer) proWithTrainer += 1;
      if (contBucket) {
        contBucket.proTotal += 1;
        if (hasTrainer) contBucket.proWithTrainer += 1;
      }
    }

    if (ev.kategorie === 'kurs') {
      coursesTotal += 1;
      const hasStructured = Boolean(
        String(ev.courseWeekday || '').trim() ||
          String(ev.courseLevel || '').trim() ||
          String(ev.courseFormat || '').trim() ||
          String(ev.courseStartTime || '').trim() ||
          String(ev.courseEntry || '').trim(),
      );
      if (hasStructured) {
        coursesWithStructuredFields += 1;
      }
      if (contBucket) {
        contBucket.coursesTotal += 1;
        if (hasStructured) contBucket.coursesWithStructuredFields += 1;
      }
    }

    if (ev.lat === null || ev.lng === null || !Number.isFinite(ev.lat) || !Number.isFinite(ev.lng)) {
      missingCoordsCount += 1;
      if (contBucket) contBucket.missingCoordsCount += 1;
    } else if (ev.coordSource === 'city-fallback') {
      cityFallbackCoordsCount += 1;
      if (contBucket) contBucket.cityFallbackCoordsCount += 1;
    } else {
      exactCoordsCount += 1;
      if (contBucket) contBucket.exactCoordsCount += 1;
    }

    if (!String(ev.beschreibung || '').trim()) {
      missingDescriptionCount += 1;
    }
    const links = getEventLinks(ev);
    if (!links.website && !links.anmeldung && !links.quelle) {
      missingLinksCount += 1;
    }

    if (String(ev.lastVerifiedAt || '').trim().length > 0) {
      verifiedCount += 1;
      if (contBucket) contBucket.verifiedCount += 1;
    }
  }

  const byContinent = Array.from(continentQualityMap.values()).sort(
    (a, b) =>
      b.total - a.total ||
      ALL_CONTINENT_CODES.indexOf(a.continentCode) - ALL_CONTINENT_CODES.indexOf(b.continentCode),
  );

  const languages: LanguageCoverageStats[] = TARGET_TRANSLATION_LOCALES.map((lang) => {
    const trMap = translationsByLang[lang] || {};
    let nativeCount = 0;
    let eligibleCount = 0;
    let translatedCount = 0;

    for (const ev of activeEvents) {
      if (!hasAnySourceText(ev)) continue;
      const src = normalizeSourceLang(ev.sourceLang);
      if (src === lang) {
        nativeCount += 1;
        continue;
      }
      if (!shouldTranslateEventToTargetLang(ev, lang)) continue;
      eligibleCount += 1;
      if (hasAnyTranslationEntry(trMap[ev.id])) {
        translatedCount += 1;
      }
    }

    return {
      lang,
      nativeCount,
      eligibleCount,
      translatedCount,
      missingCount: Math.max(0, eligibleCount - translatedCount),
      availableCount: nativeCount + translatedCount,
      scopeTotal: nativeCount + eligibleCount,
    };
  });

  return {
    totalActive: activeEvents.length,
    sourceLangCounts,
    languages,
    wsdcTotal,
    wsdcWithTrainer,
    proTotal,
    proWithTrainer,
    allWithTrainer,
    coursesTotal,
    coursesWithStructuredFields,
    exactCoordsCount,
    cityFallbackCoordsCount,
    missingCoordsCount,
    missingDescriptionCount,
    missingLinksCount,
    hygieneClean:
      missingCoordsCount === 0 && missingDescriptionCount === 0 && missingLinksCount === 0,
    verifiedCount,
    byContinent,
  };
}

export type EnrichmentLeverId =
  | 'wsdc-lineups'
  | 'verified'
  | 'pro-profiles'
  | 'pro-lineups'
  | 'course-fields'
  | 'exact-coords';

export interface EnrichmentLeverPromptOptions {
  missing: number;
  continentCode?: ContinentCode | 'all';
  hotspots?: readonly { code: ContinentCode; missing: number }[];
}

export function buildEnrichmentLeverPrompt(
  leverId: EnrichmentLeverId,
  options: EnrichmentLeverPromptOptions,
): string {
  const focusContinent =
    options.continentCode && options.continentCode !== 'all'
      ? options.continentCode.toUpperCase()
      : options.hotspots && options.hotspots.length > 0
        ? options.hotspots[0].code.toUpperCase()
        : '';

  const focusHint = focusContinent ? ` (Schwerpunkt: ${focusContinent})` : '';

  const footer =
    'Halte dich strikt an prompts/sheet_rules.md (Live-Verifikation statt Raten, bestehende Felder 1:1 erhalten, status="manuell" nicht anfassen), starte einen Lauf via POST /api/admin/runs (source="qa_enrichment"), sende bei jedem PUT/POST den Header X-Run-Id mit, schließe den Lauf ab und stoße bei Änderungen `gh workflow run sync-events.yml --repo donkuleone/wcshannover` an.';

  switch (leverId) {
    case 'wsdc-lineups':
      return `Schließe offene WSDC Trainer-Lineups${focusHint} – aktuell ${options.missing} aktive Events ohne trainer-Feld. Lade sie über GET https://sugarpush.dance/api/admin/events?limit=500&offset=0&skipCount=1&wsdc=ja&missing=trainer (bei hasMore paginieren), prüfe die offiziellen Event-/Staff-Seiten live und trage nur bestätigte Pros (volle Vor- und Nachnamen, Paare mit "&") sowie lastVerifiedAt/verifyStatus="ok" ein. ${footer}`;
    case 'pro-lineups':
      return `Schließe offene Pro-Event Lineups${focusHint} – aktuell ${options.missing} aktive Non-WSDC Pro-Events ohne trainer-Feld. Lade sie über GET https://sugarpush.dance/api/admin/events?limit=500&offset=0&skipCount=1&pro=ja&wsdc=0&missing=trainer (bei hasMore paginieren), prüfe die offiziellen Event-Seiten live und ergänze bestätigte Trainer:innen (volle Vor- und Nachnamen, Paare mit "&") sowie lastVerifiedAt/verifyStatus="ok". ${footer}`;
    case 'verified':
      return `Verifiziere Events ohne Prüfdatum (last_verified_at)${focusHint} – aktuell ${options.missing} offene aktive Events. Lade einen Batch über GET https://sugarpush.dance/api/admin/events?limit=500&offset=0&skipCount=1&missing=verified (bei hasMore paginieren), prüfe die offiziellen URLs live und setze bei bestätigten aktiven Einträgen lastVerifiedAt auf das heutige Datum (YYYY-MM-DD) und verifyStatus="ok". ${footer}`;
    case 'course-fields':
      return `Ergänze fehlende strukturierte Kursfelder (§2b)${focusHint} – aktuell ${options.missing} offene Kurse. Lade sie über GET https://sugarpush.dance/api/admin/events?limit=500&offset=0&skipCount=1&kategorie=kurs&missing=course_fields (bei hasMore paginieren) und befülle belegte Felder (courseWeekday, courseStartTime, courseEndTime, courseLevel, courseFormat, courseEntry, coursePartner, courseLanguage). ${footer}`;
    case 'exact-coords':
      return `Verbessere ungenaue oder fehlende Geokoordinaten${focusHint} – aktuell ${options.missing} offene aktive Events (city-fallback oder ohne Koordinaten). Lade sie über GET https://sugarpush.dance/api/admin/events?limit=500&offset=0&skipCount=1&missing=exact_coords (bei hasMore paginieren) und prüfe exakte Venue-Koordinaten via Nominatim (max. 1 Request/s). ${footer}`;
    case 'pro-profiles':
      return `Kuratierte Pro-Profile weiter anreichern – aktuell ${options.missing} offene Profile. Lies prompts/update_pro_profiles.txt und arbeite den nächsten Batch über https://sugarpush.dance/api/admin/pro-profiles ab (Bios, Taglines, teachingFocus, communityVoices, sources; source="pro_profiles"). ${footer}`;
  }
}

