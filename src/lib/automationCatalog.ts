/**
 * Single Source of Truth für den Automations-Überblick im Admin-Tab (`/admin/?tab=automations`).
 *
 * Alle Zeitpläne in Klartext (Europe/Berlin), bewusst ohne Cron-Ausdrücke.
 * Bei Änderungen an Triggern (`docs/automations.md`) bitte synchron aktualisieren.
 */

export type AutomationPillar = 'maintain' | 'radar' | 'specialist';
export type AutomationStatus = 'active' | 'paused' | 'temporary';

export interface RadarClusterSpec {
  id: 0 | 1 | 2 | 3;
  name: string;
  regions: string;
  /** Erwartete Maximalpause je Cluster in Stunden (4-Tage-Rotation + Puffer). */
  expectedHours: number;
}

export const RADAR_CLUSTERS: readonly RadarClusterSpec[] = [
  { id: 0, name: 'Cluster 0 · DACH', regions: 'DE > 175 km, AT, CH, LI', expectedHours: 24 * 6 },
  { id: 1, name: 'Cluster 1 · Übriges Europa', regions: 'FR, Benelux, UK/IE, PL, Nord, Ost, Süd', expectedHours: 24 * 6 },
  { id: 2, name: 'Cluster 2 · Nordamerika', regions: 'US, CA', expectedHours: 24 * 6 },
  { id: 3, name: 'Cluster 3 · APAC & Levante', regions: 'AU, NZ, JP, KR, SEA, TR, IL, AE, AM', expectedHours: 24 * 6 },
];

/** Referenz-Budget (nur als ruhige Info-Marke): ab so vielen URLs pro Lauf lohnt sich ein Blick auf Laufzeit & Status. */
export const MAINTAIN_URLS_WARN_THRESHOLD = 100;

/** Ab dieser Laufzeit (Minuten) meldet die Bestandspflege eine echte Laufzeit-Warnung. */
export const MAINTAIN_DURATION_WARN_MINUTES = 5;

export function isMaintainUrlWarning(pillar: AutomationPillar, urlsChecked: number | null | undefined): boolean {
  return pillar === 'maintain' && typeof urlsChecked === 'number' && urlsChecked >= MAINTAIN_URLS_WARN_THRESHOLD;
}

export interface MaintainHealthSignal {
  status?: string | null;
  durationMs?: number | null;
}

export function isMaintainHealthWarning(pillar: AutomationPillar, signal: MaintainHealthSignal): boolean {
  if (pillar !== 'maintain') return false;
  if (signal.status === 'error' || signal.status === 'stale') return true;
  return (
    typeof signal.durationMs === 'number' &&
    signal.durationMs >= MAINTAIN_DURATION_WARN_MINUTES * 60_000
  );
}

/** Ordnet eine `radar_non_wsdc`-Lauf-Summary dem jeweiligen Rotations-Cluster (0–3) zu. */
export function matchRadarCluster(summary: string | null | undefined): 0 | 1 | 2 | 3 | null {
  const s = (summary ?? '').trim();
  if (!s) return null;
  const numMatch = s.match(/(?:cluster|rotation|tag)\s*([0-3])\b/i);
  if (numMatch) return Number(numMatch[1]) as 0 | 1 | 2 | 3;
  if (/\bDACH\b/i.test(s)) return 0;
  if (/übriges\s+europa/i.test(s)) return 1;
  if (/nordamerika/i.test(s)) return 2;
  if (/ozeanien|apac|levante/i.test(s)) return 3;
  return null;
}

export interface AutomationCatalogEntry {
  /** Primärer `source`-Schlüssel in `sync_runs` (bei Dispatchern ein Array von Cluster-Sources). */
  source: string;
  /** Zusätzliche `source`-Schlüssel, die zu diesem Trigger gehören (z. B. Rotationen). */
  memberSources?: readonly string[];
  pillar: AutomationPillar;
  name: string;
  schedule: string;
  description: string;
  promptFile: string;
  status: AutomationStatus;
  /** Hinweis bei pausierten oder temporären Triggern. */
  statusNote?: string;
}

export const AUTOMATION_PILLAR_META: Record<
  AutomationPillar,
  { title: string; subtitle: string }
> = {
  maintain: {
    title: 'Bestandspflege',
    subtitle: 'Alle 2 Tage, Events & Kurse zusammen auf bekannten Veranstalter-URLs (0 Websuchen)',
  },
  radar: {
    title: 'Discovery-Radar',
    subtitle: 'Täglich rotierend (alle 4 Tage pro Region) nach neuen Veranstaltern & Tanzschulen außerhalb WSDC',
  },
  specialist: {
    title: 'Spezial-Jobs',
    subtitle: 'Regionaler Fokus, WSDC, Datenqualität, Pro-Profile & ergänzende Routinen',
  },
};

export const AUTOMATION_CATALOG: readonly AutomationCatalogEntry[] = [
  // --- Säule 1: Bestandspflege (18x alle 2 Tage, 0 Websuchen) ---
  {
    source: 'maintain_de_nord_ost',
    pillar: 'maintain',
    name: 'Bestandspflege DE-Nord-Ost',
    schedule: 'Alle 2 Tage (ungerade Tage), 04:00 Uhr',
    description: 'BE, BB, MV, SN, ST-Ost, SH-Nord, TH (> 175 km um Hannover)',
    promptFile: 'prompts/maintain_de_nord_ost.txt',
    status: 'active',
  },
  {
    source: 'maintain_de_west',
    pillar: 'maintain',
    name: 'Bestandspflege DE-West',
    schedule: 'Alle 2 Tage (ungerade Tage), 04:30 Uhr',
    description: 'NRW (ohne ≤ 175 km), HE, RP, SL',
    promptFile: 'prompts/maintain_de_west.txt',
    status: 'active',
  },
  {
    source: 'maintain_de_sued',
    pillar: 'maintain',
    name: 'Bestandspflege DE-Süd',
    schedule: 'Alle 2 Tage (ungerade Tage), 05:00 Uhr',
    description: 'Bayern & Baden-Württemberg',
    promptFile: 'prompts/maintain_de_sued.txt',
    status: 'active',
  },
  {
    source: 'maintain_at_ch_li',
    pillar: 'maintain',
    name: 'Bestandspflege AT / CH / LI',
    schedule: 'Alle 2 Tage (ungerade Tage), 05:30 Uhr',
    description: 'Österreich, Schweiz (komplett) & Liechtenstein',
    promptFile: 'prompts/maintain_at_ch_li.txt',
    status: 'active',
  },
  {
    source: 'maintain_benelux',
    pillar: 'maintain',
    name: 'Bestandspflege Benelux',
    schedule: 'Alle 2 Tage (ungerade Tage), 06:00 Uhr',
    description: 'Niederlande, Belgien & Luxemburg',
    promptFile: 'prompts/maintain_benelux.txt',
    status: 'active',
  },
  {
    source: 'maintain_fr',
    pillar: 'maintain',
    name: 'Bestandspflege Frankreich',
    schedule: 'Alle 2 Tage (ungerade Tage), 06:30 Uhr',
    description: 'Frankreich (Paris, Lyon, Toulouse, Bordeaux u. a.)',
    promptFile: 'prompts/maintain_fr.txt',
    status: 'active',
  },
  {
    source: 'maintain_gb_ie',
    pillar: 'maintain',
    name: 'Bestandspflege UK & Irland',
    schedule: 'Alle 2 Tage (gerade Tage), 04:00 Uhr',
    description: 'Vereinigtes Königreich & Irland',
    promptFile: 'prompts/maintain_gb_ie.txt',
    status: 'active',
  },
  {
    source: 'maintain_pl',
    pillar: 'maintain',
    name: 'Bestandspflege Polen',
    schedule: 'Alle 2 Tage (gerade Tage), 04:30 Uhr',
    description: 'Polen (Warschau, Krakau, Breslau, Danzig u. a.)',
    promptFile: 'prompts/maintain_pl.txt',
    status: 'active',
  },
  {
    source: 'maintain_eu_nord',
    pillar: 'maintain',
    name: 'Bestandspflege Nordeuropa',
    schedule: 'Alle 2 Tage (gerade Tage), 05:00 Uhr',
    description: 'Schweden, Norwegen, Finnland, Dänemark & Island',
    promptFile: 'prompts/maintain_eu_nord.txt',
    status: 'active',
  },
  {
    source: 'maintain_eu_ost',
    pillar: 'maintain',
    name: 'Bestandspflege Osteuropa',
    schedule: 'Alle 2 Tage (gerade Tage), 05:30 Uhr',
    description: 'CZ, HU, SK, Baltikum, UA, BY & MD',
    promptFile: 'prompts/maintain_eu_ost.txt',
    status: 'active',
  },
  {
    source: 'maintain_eu_sued',
    pillar: 'maintain',
    name: 'Bestandspflege Südeuropa',
    schedule: 'Alle 2 Tage (gerade Tage), 06:00 Uhr',
    description: 'IT, ES, PT, SI, HR, RO, BG, GR & Balkan',
    promptFile: 'prompts/maintain_eu_sued.txt',
    status: 'active',
  },
  {
    source: 'maintain_ca',
    pillar: 'maintain',
    name: 'Bestandspflege Kanada',
    schedule: 'Alle 2 Tage (ungerade Tage), 12:00 Uhr',
    description: 'Toronto, Montreal, Vancouver, Calgary u. a.',
    promptFile: 'prompts/maintain_ca.txt',
    status: 'active',
  },
  {
    source: 'maintain_au_nz',
    pillar: 'maintain',
    name: 'Bestandspflege AU & NZ',
    schedule: 'Alle 2 Tage (gerade Tage), 12:00 Uhr',
    description: 'Australien & Neuseeland',
    promptFile: 'prompts/maintain_au_nz.txt',
    status: 'active',
  },
  {
    source: 'maintain_asia_east_sea_levant',
    pillar: 'maintain',
    name: 'Bestandspflege Asien & Levante',
    schedule: 'Alle 2 Tage (gerade Tage), 06:30 Uhr',
    description: 'Ost-/Südostasien, TR, IL, AE, CY, GE & AM',
    promptFile: 'prompts/maintain_asia_east_sea_levant.txt',
    status: 'active',
  },
  {
    source: 'maintain_us_west',
    pillar: 'maintain',
    name: 'Bestandspflege USA West',
    schedule: 'Alle 2 Tage (ungerade Tage), 11:00 Uhr',
    description: 'Westküste & Mountain West (CA, OR, WA, CO u. a.)',
    promptFile: 'prompts/maintain_us_west.txt',
    status: 'active',
  },
  {
    source: 'maintain_us_northeast',
    pillar: 'maintain',
    name: 'Bestandspflege USA Northeast',
    schedule: 'Alle 2 Tage (ungerade Tage), 11:30 Uhr',
    description: 'NYC, Boston, Philadelphia, D.C. & Umgebung',
    promptFile: 'prompts/maintain_us_northeast.txt',
    status: 'active',
  },
  {
    source: 'maintain_us_midwest',
    pillar: 'maintain',
    name: 'Bestandspflege USA Midwest',
    schedule: 'Alle 2 Tage (gerade Tage), 11:00 Uhr',
    description: 'Chicago, Minneapolis, Detroit, Ohio u. a.',
    promptFile: 'prompts/maintain_us_midwest.txt',
    status: 'active',
  },
  {
    source: 'maintain_us_south',
    pillar: 'maintain',
    name: 'Bestandspflege USA South',
    schedule: 'Alle 2 Tage (gerade Tage), 11:30 Uhr',
    description: 'Texas, Florida, Georgia, Carolinas u. a.',
    promptFile: 'prompts/maintain_us_south.txt',
    status: 'active',
  },

  // --- Säule 2: Discovery-Radar ---
  {
    source: 'radar_non_wsdc',
    pillar: 'radar',
    name: 'Non-WSDC Discovery-Radar',
    schedule: 'Täglich, 08:00 Uhr (4-Tage-Rotation)',
    description: 'Sucht nur nach neuen Veranstaltern & Schulen (Tag 0: DACH, 1: übriges EU, 2: Nordamerika, 3: AU/NZ + Asien + Levante)',
    promptFile: 'prompts/radar_non_wsdc.txt',
    status: 'active',
  },

  // --- Säule 3: Spezial-Jobs ---
  {
    source: 'regional',
    pillar: 'specialist',
    name: 'Regional-Radar Hannover',
    schedule: 'Täglich, 02:00 Uhr',
    description: 'Kurse, Partys, Workshops & Festivals ≤ 175 km um Hannover inkl. Nutzer-Meldungen',
    promptFile: 'prompts/update_regional.txt',
    status: 'active',
  },
  {
    source: 'wsdc_pro',
    pillar: 'specialist',
    name: 'WSDC & Pro-Events (Europa)',
    schedule: 'Montags & Donnerstags, 03:00 Uhr',
    description: 'Offizielle WSDC-Events in Europa sowie DE-weite Pro-Events (> 175 km)',
    promptFile: 'prompts/update_wsdc_pro.txt',
    status: 'active',
  },
  {
    source: 'wsdc_global',
    pillar: 'specialist',
    name: 'WSDC Global',
    schedule: 'Sonntags, 05:00 Uhr',
    description: 'Offizielle WSDC-Events außerhalb Europas inkl. Trainer-Lineups',
    promptFile: 'prompts/update_wsdc_global.txt',
    status: 'active',
  },
  {
    source: 'qa_enrichment',
    pillar: 'specialist',
    name: 'Datenqualität & Anreicherung',
    schedule: 'Dienstags & Freitags, 03:00 Uhr',
    description: 'URL-Hygiene, Enddaten, Mitgliedschaft, Hotel, Lineups & offene Verifizierungen',
    promptFile: 'prompts/update_qa_enrichment.txt',
    status: 'active',
  },
  {
    source: 'pro_profiles',
    pillar: 'specialist',
    name: 'Pro-Radar Profile & Anreicherung',
    schedule: 'Mittwochs, 08:00 Uhr',
    description: 'Kuratierte Trainer-Vollprofile (Bio, Links, Video-Highlights)',
    promptFile: 'prompts/update_pro_profiles.txt',
    status: 'active',
  },
  {
    source: 'pro_eu_rotation',
    memberSources: ['pro_dach_benelux', 'pro_eu_west', 'pro_eu_nord', 'pro_eu_ost_sued'],
    pillar: 'specialist',
    name: 'Pro-Events Europa (Rotation)',
    schedule: 'Donnerstags, 07:00 Uhr',
    description: 'Non-WSDC Pro-Events in Europa (4 rotierende Cluster)',
    promptFile: 'prompts/update_pro_eu_rotation.txt',
    status: 'active',
  },
  {
    source: 'pro_global_rotation',
    memberSources: ['pro_oceania', 'pro_asia', 'pro_na', 'pro_latam_other'],
    pillar: 'specialist',
    name: 'Pro-Events Weltweit (Rotation)',
    schedule: 'Sonntags, 09:00 Uhr',
    description: 'Non-WSDC Pro-Events außerhalb Europas (4 rotierende Cluster)',
    promptFile: 'prompts/update_pro_global_rotation.txt',
    status: 'active',
  },
  {
    source: 'seeding_weekly',
    pillar: 'specialist',
    name: 'Weekly Top-1 Seeding-Worker',
    schedule: 'Montags, 09:00 Uhr',
    description: 'Gezielte Erstbefüllung eines priorisierten EU-Lands pro Woche',
    promptFile: 'prompts/update_seeding_weekly.txt',
    status: 'active',
  },
  {
    source: 'pro_videos',
    pillar: 'specialist',
    name: 'Pro-YouTube-Highlights (Rollout)',
    schedule: 'Täglich, 09:30 Uhr (bis 06.01.) · danach Do, 09:15 Uhr',
    description: 'YouTube-Videos der Pro-Profile per API v3 ergänzen & prüfen',
    promptFile: '.github/workflows/sync-pro-videos.yml',
    status: 'temporary',
    statusNote: 'Erst-Rollout bis 06.01.2027',
  },
  {
    source: 'feedback_triage',
    pillar: 'specialist',
    name: 'Prompt-Feedback & Triage',
    schedule: 'Pausiert (läuft bei Bedarf im Chat)',
    description: 'Sichtet offenes Run-Feedback und pflegt daraus Prompt-Verbesserungen',
    promptFile: 'prompts/update_feedback_triage.txt',
    status: 'paused',
  },
];
