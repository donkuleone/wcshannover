/**
 * Single Source of Truth für strukturierte Kursfelder (Migration 027).
 *
 * Alle Enum-Felder erlauben kommagetrennte Mehrfachwerte (z. B.
 * `course_level = "improver,intermediate"`), sodass bestehende Kombi-Kurse
 * ohne Auftrennen abgebildet werden können.
 */

export const COURSE_WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type CourseWeekday = (typeof COURSE_WEEKDAYS)[number];

export const COURSE_LEVELS = [
  'beginner',
  'improver',
  'intermediate',
  'advanced',
  'all_levels',
  'practice',
] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];

export const COURSE_FORMATS = [
  'laufend',
  'kursreihe',
  'schnupperkurs',
  'probestunde',
] as const;
export type CourseFormat = (typeof COURSE_FORMATS)[number];

export const COURSE_ENTRIES = [
  'jederzeit',
  'fester_start',
  'probestunde',
  'auf_anfrage',
] as const;
export type CourseEntry = (typeof COURSE_ENTRIES)[number];

export const COURSE_PARTNERS = [
  'rotation',
  'egal',
  'fester_partner',
  'unbekannt',
] as const;
export type CoursePartner = (typeof COURSE_PARTNERS)[number];

export const COURSE_VERIFY_STATUSES = ['ok', 'stale', 'archived'] as const;
export type CourseVerifyStatus = (typeof COURSE_VERIFY_STATUSES)[number];

export const COURSE_WEEKDAY_LABELS: Record<CourseWeekday, { de: string; en: string }> = {
  mon: { de: 'Montag', en: 'Monday' },
  tue: { de: 'Dienstag', en: 'Tuesday' },
  wed: { de: 'Mittwoch', en: 'Wednesday' },
  thu: { de: 'Donnerstag', en: 'Thursday' },
  fri: { de: 'Freitag', en: 'Friday' },
  sat: { de: 'Samstag', en: 'Saturday' },
  sun: { de: 'Sonntag', en: 'Sunday' },
};

export const COURSE_LEVEL_LABELS: Record<CourseLevel, { de: string; en: string }> = {
  beginner: { de: 'Anfänger / Level 1', en: 'Beginner / Level 1' },
  improver: { de: 'Aufbau / Level 2', en: 'Improver / Level 2' },
  intermediate: { de: 'Mittelstufe / Level 3', en: 'Intermediate / Level 3' },
  advanced: { de: 'Fortgeschritten / Level 4+', en: 'Advanced / Level 4+' },
  all_levels: { de: 'Alle Level', en: 'All levels' },
  practice: { de: 'Practice / Technik', en: 'Practice / Technique' },
};

export const COURSE_FORMAT_LABELS: Record<CourseFormat, { de: string; en: string }> = {
  laufend: { de: 'Laufender Kurs', en: 'Ongoing class' },
  kursreihe: { de: 'Kursreihe', en: 'Course series' },
  schnupperkurs: { de: 'Schnupperkurs', en: 'Taster class' },
  probestunde: { de: 'Probestunde', en: 'Trial class' },
};

export const COURSE_ENTRY_LABELS: Record<CourseEntry, { de: string; en: string }> = {
  jederzeit: { de: 'Einstieg jederzeit', en: 'Join anytime' },
  fester_start: { de: 'Fester Starttermin', en: 'Fixed start date' },
  probestunde: { de: 'Probestunde möglich', en: 'Trial class available' },
  auf_anfrage: { de: 'Auf Anfrage', en: 'On request' },
};

export const COURSE_PARTNER_LABELS: Record<CoursePartner, { de: string; en: string }> = {
  rotation: { de: 'Partnerwechsel (Rotation)', en: 'Partner rotation' },
  egal: { de: 'Mit oder ohne Partner', en: 'With or without partner' },
  fester_partner: { de: 'Fester Partner nötig', en: 'Fixed partner required' },
  unbekannt: { de: 'Nicht angegeben', en: 'Not specified' },
};

export const COURSE_VERIFY_STATUS_LABELS: Record<CourseVerifyStatus, { de: string; en: string }> = {
  ok: { de: 'Aktuell', en: 'Verified' },
  stale: { de: 'Prüfen', en: 'Needs check' },
  archived: { de: 'Archiviert', en: 'Archived' },
};

/**
 * Normalisiert kommagetrennte Enum-Werte auf eine kanonische, deduplizierte Liste
 * bekannter Schlüssel (z. B. `"Intermediate, beginner, invalid"` → `"intermediate,beginner"`).
 */
export function normalizeCourseEnumList<T extends string>(
  raw: unknown,
  allowed: readonly T[],
): string {
  const input = String(raw ?? '').trim().toLowerCase();
  if (!input) return '';
  const allowedSet = new Set<string>(allowed);
  const out: string[] = [];
  for (const part of input.split(/[,;|]+/)) {
    const token = part.trim();
    if (token && allowedSet.has(token) && !out.includes(token)) {
      out.push(token);
    }
  }
  return out.join(',');
}

/**
 * Normalisiert eine Uhrzeit im Format `HH:MM` (z. B. `"9:30"` → `"09:30"`).
 * Ungültige Werte liefern `""`.
 */
export function normalizeCourseTime(raw: unknown): string {
  const input = String(raw ?? '').trim();
  const match = input.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return '';
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return '';
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Normalisiert ISO-Sprachcodes (kommagetrennt, z. B. `"DE, en"` → `"de,en"`).
 */
export function normalizeCourseLanguages(raw: unknown): string {
  const input = String(raw ?? '').trim().toLowerCase();
  if (!input) return '';
  const out: string[] = [];
  for (const part of input.split(/[,;|]+/)) {
    const token = part.trim();
    if (/^[a-z]{2}(?:-[a-z]{2})?$/.test(token) && !out.includes(token)) {
      out.push(token);
    }
  }
  return out.join(',');
}

/**
 * Normalisiert ein Prüfdatum auf `YYYY-MM-DD`. Ungültige Werte liefern `""`.
 */
export function normalizeVerifyDate(raw: unknown): string {
  const input = String(raw ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(input) ? input : '';
}

/**
 * Formatiert eine kommagetrennte Enum-Liste lokalisiert für DE/EN.
 */
export function formatCourseEnumList<T extends string>(
  raw: string | undefined,
  labels: Record<T, { de: string; en: string }>,
  locale: 'de' | 'en' = 'de',
): string {
  if (!raw) return '';
  return raw
    .split(',')
    .map((part) => part.trim() as T)
    .filter((token) => token in labels)
    .map((token) => labels[token][locale])
    .join(' · ');
}
