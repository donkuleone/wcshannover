import type { WcsEvent } from './types.ts';

/** Exakt die 18 Basisspalten A–R gemäß GEMINI.md */
export const CSV_HEADERS = [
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
] as const;

export function escapeCsvField(value: unknown): string {
  const str = String(value ?? '');
  if (/[;"\r\n,]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildEventsCsv(events: readonly WcsEvent[]): string {
  const lines: string[] = [CSV_HEADERS.join(';')];
  for (const ev of events) {
    const row = [
      ev.status,
      ev.datum,
      ev.endDatum,
      ev.uhrzeit,
      ev.titel,
      ev.kategorie,
      ev.region,
      ev.regionLabel,
      ev.ort,
      ev.veranstalter,
      ev.preis,
      ev.quelle,
      ev.beschreibung,
      ev.id,
      ev.hinzugefuegt_am,
      ev.wsdc ? 'ja' : '',
      ev.website,
      ev.anmeldung,
    ].map(escapeCsvField);
    lines.push(row.join(';'));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function downloadEventsCsv(events: readonly WcsEvent[]): void {
  const csv = buildEventsCsv(events);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'wcs-hannover-veranstaltungen.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
