/**
 * Kuratierte Pro-/Trainer-Profile in Cloudflare D1 (Tabelle `pro_profiles`, Migration 017).
 * Gemeinsame, reine Logik für Admin-API, Export (`scripts/export-d1.mjs`) und Import-Skript.
 * Das öffentliche Export-Format (`public/data/pro-profiles.json`) bleibt unverändert.
 */
import type {
  ProCommunityVoice,
  ProCuratedProfile,
  ProProfilesPayload,
  ProVideoHighlight,
} from './pros.ts';
import { parseWsdcSummaryJson } from './wsdcPoints.ts';

/** Inhaltsfelder eines Profils (camelCase wie in `pro-profiles.json`). */
export const PRO_PROFILE_CONTENT_FIELDS = [
  'name',
  'homeBase',
  'wsdcDivision',
  'taglineDe',
  'taglineEn',
  'bioDe',
  'bioEn',
  'teachingFocus',
  'communityVoices',
  'videoHighlights',
  'sources',
] as const;

export type ProProfileField = (typeof PRO_PROFILE_CONTENT_FIELDS)[number];

const DIVISIONS = new Set(['Champion', 'All-Star', 'Advanced']);
const VIDEO_KINDS = new Set(['recent', 'classic']);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COLUMN: Record<ProProfileField, string> = {
  name: 'name',
  homeBase: 'home_base',
  wsdcDivision: 'wsdc_division',
  taglineDe: 'tagline_de',
  taglineEn: 'tagline_en',
  bioDe: 'bio_de',
  bioEn: 'bio_en',
  teachingFocus: 'teaching_focus',
  communityVoices: 'community_voices',
  videoHighlights: 'video_highlights',
  sources: 'sources',
};

export interface ProProfileRow {
  slug: string;
  name: string;
  home_base: string;
  wsdc_division: string;
  tagline_de: string;
  tagline_en: string;
  bio_de: string;
  bio_en: string;
  teaching_focus: string;
  community_voices: string;
  video_highlights?: string;
  sources: string;
  updated_at: string;
  is_manual: number;
  locked_fields: string;
  removed: number;
  wsdc_id?: number | null;
  wsdc_match_status?: string;
  wsdc_candidates_json?: string;
  wsdc_summary_json?: string;
  wsdc_synced_at?: string;
  hide_wsdc_points?: number;
  videos_synced_at?: string;
}

export interface ProProfileInput {
  slug: string;
  fields: Partial<Record<ProProfileField, unknown>>;
  /** Nur gesetzt, wenn im Body angegeben. */
  isManual?: boolean;
  lockedFields?: ProProfileField[];
  removed?: boolean;
}

export function isValidProSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function strList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map(str).filter(Boolean);
}

function voices(v: unknown): ProCommunityVoice[] {
  if (!Array.isArray(v)) return [];
  const out: ProCommunityVoice[] = [];
  for (const item of v) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const voice = {
      summaryDe: str(o.summaryDe),
      summaryEn: str(o.summaryEn),
      sourceLabel: str(o.sourceLabel),
      sourceUrl: str(o.sourceUrl),
    };
    if (voice.summaryDe || voice.summaryEn) out.push(voice);
  }
  return out;
}

const VIDEO_DURATION_RE = /^\d{1,2}:\d{2}(?::\d{2})?$/;

function videoHighlights(v: unknown): ProVideoHighlight[] {
  if (!Array.isArray(v)) return [];
  const out: ProVideoHighlight[] = [];
  for (const item of v) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const title = str(o.title);
    const url = str(o.url);
    if (!title || !url) continue;
    const year = str(o.year);
    const kindRaw = str(o.kind);
    const duration = str(o.duration);
    const entry: ProVideoHighlight = { title, url };
    if (year) entry.year = year;
    if (VIDEO_KINDS.has(kindRaw)) entry.kind = kindRaw as ProVideoHighlight['kind'];
    if (duration && VIDEO_DURATION_RE.test(duration)) entry.duration = duration;
    out.push(entry);
  }
  return out;
}

function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Normalisiert Inhaltsfelder; nur übergebene Felder werden zurückgegeben (Teil-Updates möglich). */
export function normalizeProProfileFields(
  raw: Record<string, unknown>,
): { ok: true; fields: Partial<Record<ProProfileField, unknown>> } | { ok: false; error: string } {
  const fields: Partial<Record<ProProfileField, unknown>> = {};
  for (const key of PRO_PROFILE_CONTENT_FIELDS) {
    if (!(key in raw)) continue;
    const v = raw[key];
    switch (key) {
      case 'wsdcDivision': {
        const d = str(v);
        if (d && !DIVISIONS.has(d)) return { ok: false, error: 'Ungültige wsdcDivision (Champion | All-Star | Advanced).' };
        fields[key] = d;
        break;
      }
      case 'teachingFocus':
        fields[key] = strList(v);
        break;
      case 'sources': {
        const list = strList(v);
        if (list.some((u) => !isHttpUrl(u))) return { ok: false, error: 'Quellen müssen gültige http(s)-URLs sein.' };
        fields[key] = list;
        break;
      }
      case 'communityVoices': {
        const list = voices(v);
        if (list.some((x) => x.sourceUrl && !isHttpUrl(x.sourceUrl))) {
          return { ok: false, error: 'Community-Voice-Quellen müssen gültige http(s)-URLs sein.' };
        }
        fields[key] = list;
        break;
      }
      case 'videoHighlights': {
        const list = videoHighlights(v);
        if (list.some((x) => !isHttpUrl(x.url))) {
          return { ok: false, error: 'Video-Highlights müssen gültige http(s)-URLs sein.' };
        }
        fields[key] = list;
        break;
      }
      default:
        fields[key] = str(v);
    }
  }
  return { ok: true, fields };
}

export function normalizeProProfileInput(
  body: Record<string, unknown> | null | undefined,
): { ok: true; input: ProProfileInput } | { ok: false; error: string } {
  const slug = str(body?.slug).toLowerCase();
  if (!slug) return { ok: false, error: 'Feld "slug" ist erforderlich.' };
  if (!isValidProSlug(slug)) return { ok: false, error: 'Ungültiger slug (nur a-z, 0-9 und Bindestriche).' };
  const norm = normalizeProProfileFields(body || {});
  if (!norm.ok) return norm;
  const input: ProProfileInput = { slug, fields: norm.fields };
  if (body && 'isManual' in body) input.isManual = Boolean(body.isManual);
  if (body && 'removed' in body) input.removed = Boolean(body.removed);
  if (body && 'lockedFields' in body) {
    const list = strList(body.lockedFields);
    const known = new Set<string>(PRO_PROFILE_CONTENT_FIELDS);
    input.lockedFields = [...new Set(list.filter((f) => known.has(f)))] as ProProfileField[];
  }
  return { ok: true, input };
}

export function parseLockedFields(raw: unknown): ProProfileField[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  const known = new Set<string>(PRO_PROFILE_CONTENT_FIELDS);
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => known.has(s)) as ProProfileField[];
}

function parseJsonArray(raw: unknown): unknown[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** D1-Zeile → kuratiertes Profil (Format von `pro-profiles.json`; leere Felder entfallen). */
export function mapRowToCuratedProfile(row: Record<string, unknown>): ProCuratedProfile {
  const p: ProCuratedProfile = {};
  const set = <K extends keyof ProCuratedProfile>(k: K, v: ProCuratedProfile[K] | '' | undefined) => {
    if (v === '' || v === undefined) return;
    p[k] = v as ProCuratedProfile[K];
  };
  set('name', str(row.name));
  set('homeBase', str(row.home_base));
  set('taglineDe', str(row.tagline_de));
  set('taglineEn', str(row.tagline_en));
  set('bioDe', str(row.bio_de));
  set('bioEn', str(row.bio_en));
  p.teachingFocus = strList(parseJsonArray(row.teaching_focus));
  p.communityVoices = voices(parseJsonArray(row.community_voices));
  const vids = videoHighlights(parseJsonArray(row.video_highlights));
  if (vids.length > 0) p.videoHighlights = vids;
  p.sources = strList(parseJsonArray(row.sources));
  p.updatedAt = str(row.updated_at).slice(0, 10);
  const div = str(row.wsdc_division);
  if (DIVISIONS.has(div)) p.wsdcDivision = div as ProCuratedProfile['wsdcDivision'];
  if (Number(row.hide_wsdc_points) !== 1 && Number(row.wsdc_id) > 0) {
    const wsdcSummary = parseWsdcSummaryJson(row.wsdc_summary_json);
    if (wsdcSummary) p.wsdcSummary = wsdcSummary;
  }
  return p;
}

/** Baut den öffentlichen Export; entfernte (Tombstone) Profile werden ausgelassen. Deterministisch sortiert. */
export function buildProProfilesPayload(rows: Record<string, unknown>[]): ProProfilesPayload {
  const profiles: Record<string, ProCuratedProfile> = {};
  let latest = '';
  const sorted = [...rows].sort((a, b) => str(a.slug).localeCompare(str(b.slug)));
  for (const row of sorted) {
    if (Number(row.removed) === 1) continue;
    const slug = str(row.slug);
    if (!slug) continue;
    const profile = mapRowToCuratedProfile(row);
    profiles[slug] = profile;
    if (profile.updatedAt && profile.updatedAt > latest) latest = profile.updatedAt;
  }
  return { updatedAt: latest, profiles };
}

/** Vergleich ohne Zeitstempel-Rauschen: nur der Inhalt entscheidet, ob neu committet wird. */
export function proProfilesPayloadEqual(a: ProProfilesPayload | null, b: ProProfilesPayload): boolean {
  return !!a && JSON.stringify(a.profiles) === JSON.stringify(b.profiles);
}

export interface ProtectionResult {
  /** Felder, die tatsächlich geschrieben werden dürfen. */
  fields: Partial<Record<ProProfileField, unknown>>;
  /** Durch Sperre übersprungene Felder. */
  skipped: ProProfileField[];
}

/**
 * Schutz kuratierter Texte: Automatisierte Läufe (Bearer-Token) dürfen weder `is_manual`-Profile
 * noch einzeln gesperrte Felder überschreiben. Manuelle Admin-Änderungen (Cloudflare Access) sind frei.
 */
export function applyProfileProtection(
  existing: Pick<ProProfileRow, 'is_manual' | 'locked_fields'> | null,
  fields: Partial<Record<ProProfileField, unknown>>,
  manualEdit: boolean,
): ProtectionResult {
  if (manualEdit || !existing) return { fields, skipped: [] };
  const wholeLocked = Number(existing.is_manual) === 1;
  const locked = new Set(parseLockedFields(existing.locked_fields));
  const out: Partial<Record<ProProfileField, unknown>> = {};
  const skipped: ProProfileField[] = [];
  for (const key of Object.keys(fields) as ProProfileField[]) {
    if (wholeLocked || locked.has(key)) skipped.push(key);
    else out[key] = fields[key];
  }
  return { fields: out, skipped };
}

export function fieldsToColumns(
  fields: Partial<Record<ProProfileField, unknown>>,
): Record<string, string> {
  const cols: Record<string, string> = {};
  for (const key of Object.keys(fields) as ProProfileField[]) {
    const v = fields[key];
    cols[COLUMN[key]] = Array.isArray(v) ? JSON.stringify(v) : String(v ?? '');
  }
  return cols;
}

/** Feldnamen, deren Wert sich zwischen alter Zeile und neuen Spalten unterscheidet (für das Änderungsprotokoll). */
export function diffProProfileFields(
  oldRow: Record<string, unknown> | null,
  cols: Record<string, string>,
): ProProfileField[] {
  const changed: ProProfileField[] = [];
  for (const key of PRO_PROFILE_CONTENT_FIELDS) {
    const col = COLUMN[key];
    if (!(col in cols)) continue;
    if (String(oldRow?.[col] ?? '') !== cols[col]) changed.push(key);
  }
  return changed;
}

export const PRO_PROFILE_COLUMNS = COLUMN;

/** Baut ein vollständiges Insert-Row aus einer JSON-Profil-Struktur (Import-Skript). */
export function curatedProfileToRow(slug: string, p: ProCuratedProfile): Record<string, string | number> {
  const cols = fieldsToColumns({
    name: p.name || '',
    homeBase: p.homeBase || '',
    wsdcDivision: p.wsdcDivision || '',
    taglineDe: p.taglineDe || '',
    taglineEn: p.taglineEn || '',
    bioDe: p.bioDe || '',
    bioEn: p.bioEn || '',
    teachingFocus: p.teachingFocus || [],
    communityVoices: p.communityVoices || [],
    videoHighlights: p.videoHighlights || [],
    sources: p.sources || [],
  });
  return {
    slug,
    ...cols,
    updated_at: p.updatedAt ? `${p.updatedAt}T00:00:00Z` : new Date().toISOString(),
    is_manual: 0,
    locked_fields: '',
    removed: 0,
  };
}
