import type { WcsEvent } from './types.ts';

export interface EventFieldChange {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface UpdatedEventDiff {
  id: string;
  before: WcsEvent;
  after: WcsEvent;
  changedFields: string[];
  changes: EventFieldChange[];
}

export interface EventsDiff {
  added: WcsEvent[];
  updated: UpdatedEventDiff[];
  removed: WcsEvent[];
  removedExpired: WcsEvent[];
  removedOther: WcsEvent[];
  hasChanges: boolean;
  totalChanges: number;
}

export interface SyncReportMeta {
  timestampIso: string;
  todayIso: string;
  source: string;
  totalCount: number;
  regionalCount: number;
  wsdcCount: number;
  nominatimCalls: number;
  runUrl?: string;
  playlistChanged?: boolean;
  playlistCount?: number;
}

const TRACKED_FIELDS: ReadonlyArray<{
  field: keyof WcsEvent;
  label: string;
}> = [
  { field: 'datum', label: 'Datum' },
  { field: 'endDatum', label: 'Enddatum' },
  { field: 'uhrzeit', label: 'Uhrzeit' },
  { field: 'titel', label: 'Titel' },
  { field: 'kategorie', label: 'Kategorie' },
  { field: 'regionLabel', label: 'Region' },
  { field: 'ort', label: 'Ort' },
  { field: 'veranstalter', label: 'Veranstalter' },
  { field: 'preis', label: 'Preis' },
  { field: 'website', label: 'Website' },
  { field: 'anmeldung', label: 'Anmeldung' },
  { field: 'quelle', label: 'Quelle' },
  { field: 'beschreibung', label: 'Beschreibung' },
  { field: 'wsdc', label: 'WSDC' },
  { field: 'pro', label: 'Pro-Event' },
  { field: 'inklParty', label: 'Inkl. Party' },
  { field: 'parentId', label: 'Verknüpftes Event' },
  { field: 'mitgliedschaft', label: 'Mitgliedschaft' },
  { field: 'mitgliedschaftQuelle', label: 'Mitgliedschafts-Quelle' },
  { field: 'hotelUrl', label: 'Event-Hotel' },
  { field: 'trainer', label: 'Trainer / Pros' },
  { field: 'ticketStatus', label: 'Ticket-Status' },
  { field: 'videoUrl', label: 'Video / Aftermovie' },
  { field: 'anmeldungModus', label: 'Anmeldung (Solo/Paar)' },
  { field: 'locationDetails', label: 'Location-Details' },
  { field: 'highlight', label: 'Besonderheit / Highlight' },
  { field: 'wiederholung', label: 'Wiederholung' },
];

function normalizeFieldValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'ja' : 'nein';
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export function getEventMatchKey(ev: WcsEvent): string {
  const id = String(ev.id || '').trim();
  if (id) return id;
  return `${String(ev.datum || '').trim()}|${String(ev.titel || '').trim().toLowerCase()}`;
}

function isExpiredEvent(ev: WcsEvent, todayIso?: string): boolean {
  if (!todayIso) return false;
  const effectiveEnd = String(ev.endDatum || ev.datum || '').trim();
  return Boolean(effectiveEnd) && effectiveEnd < todayIso;
}

/**
 * Vergleicht zwei Event-Listen (alt vs. neu) und liefert hinzugefügte, geänderte
 * (inkl. Feld-Diff) sowie entfernte bzw. abgelaufene Veranstaltungen.
 */
export function diffEvents(
  previousEvents: WcsEvent[],
  nextEvents: WcsEvent[],
  todayIso?: string,
): EventsDiff {
  const prevByKey = new Map<string, WcsEvent>();
  for (const ev of previousEvents) {
    prevByKey.set(getEventMatchKey(ev), ev);
  }

  const nextByKey = new Map<string, WcsEvent>();
  for (const ev of nextEvents) {
    nextByKey.set(getEventMatchKey(ev), ev);
  }

  const added: WcsEvent[] = [];
  const updated: UpdatedEventDiff[] = [];
  const removed: WcsEvent[] = [];
  const removedExpired: WcsEvent[] = [];
  const removedOther: WcsEvent[] = [];

  for (const [key, nextEv] of nextByKey.entries()) {
    const prevEv = prevByKey.get(key);
    if (!prevEv) {
      added.push(nextEv);
      continue;
    }

    const changes: EventFieldChange[] = [];
    for (const { field, label } of TRACKED_FIELDS) {
      const before = normalizeFieldValue(prevEv[field]);
      const after = normalizeFieldValue(nextEv[field]);
      if (before !== after) {
        changes.push({ field, label, before, after });
      }
    }

    if (changes.length > 0) {
      updated.push({
        id: key,
        before: prevEv,
        after: nextEv,
        changedFields: changes.map((c) => c.label),
        changes,
      });
    }
  }

  for (const [key, prevEv] of prevByKey.entries()) {
    if (!nextByKey.has(key)) {
      removed.push(prevEv);
      if (isExpiredEvent(prevEv, todayIso)) {
        removedExpired.push(prevEv);
      } else {
        removedOther.push(prevEv);
      }
    }
  }

  const totalChanges = added.length + updated.length + removed.length;
  return {
    added,
    updated,
    removed,
    removedExpired,
    removedOther,
    hasChanges: totalChanges > 0,
    totalChanges,
  };
}

function truncateText(text: string, maxLen = 70): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}

export function formatEventShortLabel(ev: WcsEvent): string {
  const datePart = ev.datum
    ? ev.endDatum && ev.endDatum > ev.datum
      ? `${ev.datum}–${ev.endDatum}`
      : ev.datum
    : 'Laufend';
  const cityPart = (ev.regionLabel || ev.region || '').split('·')[0].trim();
  const wsdcPrefix = ev.wsdc ? '[WSDC] ' : '';
  const suffix = cityPart ? ` (${cityPart})` : '';
  return `${wsdcPrefix}${datePart} – ${ev.titel}${suffix}`;
}

export function formatDeltaBadges(diff: EventsDiff): string {
  const parts: string[] = [];
  if (diff.added.length > 0) parts.push(`+${diff.added.length} neu`);
  if (diff.updated.length > 0) parts.push(`~${diff.updated.length} geändert`);
  if (diff.removed.length > 0) parts.push(`-${diff.removed.length} entfernt`);
  return parts.join(', ');
}

/**
 * Kompakte einzeilige Zusammenfassung für Google-Sheet-SyncLog-Zellen.
 */
export function formatOneLineSummary(
  diff: EventsDiff,
  meta?: Partial<SyncReportMeta>,
  maxExamples = 3,
): string {
  const segments: string[] = [];

  if (diff.added.length > 0) {
    const names = diff.added.slice(0, maxExamples).map((ev) => ev.titel);
    const rest = diff.added.length > maxExamples ? `, +${diff.added.length - maxExamples} weitere` : '';
    segments.push(`+${diff.added.length} neu (${names.join(', ')}${rest})`);
  }

  if (diff.updated.length > 0) {
    const items = diff.updated.slice(0, maxExamples).map(
      (u) => `${u.after.titel}: ${u.changedFields.join('/')}`,
    );
    const rest = diff.updated.length > maxExamples ? `, +${diff.updated.length - maxExamples} weitere` : '';
    segments.push(`~${diff.updated.length} geändert (${items.join('; ')}${rest})`);
  }

  if (diff.removedExpired.length > 0) {
    segments.push(`-${diff.removedExpired.length} abgelaufen`);
  }

  if (diff.removedOther.length > 0) {
    const names = diff.removedOther.slice(0, maxExamples).map((ev) => ev.titel);
    const rest =
      diff.removedOther.length > maxExamples
        ? `, +${diff.removedOther.length - maxExamples} weitere`
        : '';
    segments.push(`-${diff.removedOther.length} deaktiviert/entfernt (${names.join(', ')}${rest})`);
  }

  if (meta?.playlistChanged) {
    const trackInfo =
      typeof meta.playlistCount === 'number' ? ` (${meta.playlistCount} Tracks)` : '';
    segments.push(`Playlist aktualisiert${trackInfo}`);
  }

  if (segments.length === 0) {
    return 'Keine Änderungen';
  }

  return segments.join(' | ');
}

function appendLimitedList(
  lines: string[],
  items: string[],
  maxItems = 25,
): void {
  for (const item of items.slice(0, maxItems)) {
    lines.push(item);
  }
  if (items.length > maxItems) {
    lines.push(`- … und ${items.length - maxItems} weitere`);
  }
}

/**
 * Erzeugt eine sprechende Git-Commit-Message (Betreff + Body) für sync-events.yml.
 */
export function formatCommitMessage(
  diff: EventsDiff,
  meta: SyncReportMeta,
): string {
  let subject: string;
  if (diff.hasChanges) {
    const delta = formatDeltaBadges(diff);
    subject = `chore(data): ${delta} (${meta.totalCount} aktiv)`;
  } else if (meta.playlistChanged) {
    const suffix =
      typeof meta.playlistCount === 'number' ? ` (${meta.playlistCount} Tracks)` : '';
    subject = `chore(data): sync community playlist${suffix}`;
  } else {
    subject = 'chore(data): sync events, playlist, sitemap & geocode cache';
  }

  const body: string[] = [
    `Quelle: ${meta.source}`,
    `Aktive Termine: ${meta.totalCount} (${meta.regionalCount} regional, ${meta.wsdcCount} WSDC)`,
  ];
  if (meta.nominatimCalls > 0) {
    body.push(`Neue Nominatim-Geocodes: ${meta.nominatimCalls}`);
  }
  if (meta.playlistChanged) {
    body.push(
      `Spotify-Playlist aktualisiert${typeof meta.playlistCount === 'number' ? ` (${meta.playlistCount} Tracks)` : ''}`,
    );
  }

  if (diff.added.length > 0) {
    body.push('', `Neu (${diff.added.length}):`);
    appendLimitedList(
      body,
      diff.added.map((ev) => `- ${formatEventShortLabel(ev)}`),
    );
  }

  if (diff.updated.length > 0) {
    body.push('', `Geändert (${diff.updated.length}):`);
    appendLimitedList(
      body,
      diff.updated.map(
        (u) => `- ${formatEventShortLabel(u.after)} [${u.changedFields.join(', ')}]`,
      ),
    );
  }

  if (diff.removedOther.length > 0) {
    body.push('', `Deaktiviert / Entfernt (${diff.removedOther.length}):`);
    appendLimitedList(
      body,
      diff.removedOther.map((ev) => `- ${formatEventShortLabel(ev)}`),
    );
  }

  if (diff.removedExpired.length > 0) {
    body.push('', `Abgelaufen (${diff.removedExpired.length}):`);
    appendLimitedList(
      body,
      diff.removedExpired.map((ev) => `- ${formatEventShortLabel(ev)}`),
    );
  }

  return `${subject}\n\n${body.join('\n')}\n`;
}

/**
 * Erzeugt eine Markdown-Zusammenfassung für die GitHub Actions Job Summary ($GITHUB_STEP_SUMMARY).
 */
export function formatMarkdownSummary(
  diff: EventsDiff,
  meta: SyncReportMeta,
): string {
  const lines: string[] = [
    '## WCS Hannover Event-Sync',
    '',
    '| Kennzahl | Wert |',
    '| --- | --- |',
    `| Auslöser | ${meta.source} |`,
    `| Stand (UTC) | \`${meta.timestampIso}\` |`,
    `| Aktive Termine | **${meta.totalCount}** (${meta.regionalCount} regional, ${meta.wsdcCount} WSDC) |`,
    `| Neu | **+${diff.added.length}** |`,
    `| Geändert | **~${diff.updated.length}** |`,
    `| Entfernt / Abgelaufen | **-${diff.removed.length}** (${diff.removedExpired.length} abgelaufen, ${diff.removedOther.length} sonst) |`,
    `| Neue Geocodes (Nominatim) | ${meta.nominatimCalls} |`,
  ];

  if (meta.playlistChanged) {
    lines.push(
      `| Spotify-Playlist | Aktualisiert${typeof meta.playlistCount === 'number' ? ` (${meta.playlistCount} Tracks)` : ''} |`,
    );
  }

  if (!diff.hasChanges && !meta.playlistChanged) {
    lines.push('', '_Keine inhaltlichen Änderungen gegenüber dem letzten Sync._');
    return `${lines.join('\n')}\n`;
  }

  if (diff.added.length > 0) {
    lines.push('', `### Neu (${diff.added.length})`, '');
    appendLimitedList(
      lines,
      diff.added.map((ev) => `- **${formatEventShortLabel(ev)}** · ${ev.veranstalter || '—'}`),
      40,
    );
  }

  if (diff.updated.length > 0) {
    lines.push('', `### Geändert (${diff.updated.length})`, '');
    appendLimitedList(
      lines,
      diff.updated.map((u) => {
        const detail = u.changes
          .map(
            (c) =>
              `${c.label}: \`${truncateText(c.before || '—', 40)}\` → \`${truncateText(c.after || '—', 40)}\``,
          )
          .join('; ');
        return `- **${formatEventShortLabel(u.after)}** — ${detail}`;
      }),
      40,
    );
  }

  if (diff.removedOther.length > 0) {
    lines.push('', `### Deaktiviert / Entfernt (${diff.removedOther.length})`, '');
    appendLimitedList(
      lines,
      diff.removedOther.map((ev) => `- ${formatEventShortLabel(ev)}`),
      40,
    );
  }

  if (diff.removedExpired.length > 0) {
    lines.push('', `### Abgelaufen (${diff.removedExpired.length})`, '');
    appendLimitedList(
      lines,
      diff.removedExpired.map((ev) => `- ${formatEventShortLabel(ev)}`),
      40,
    );
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Erzeugt eine gut lesbare Klartext-Zusammenfassung für die E-Mail-Benachrichtigung.
 */
export function formatPlainTextReport(
  diff: EventsDiff,
  meta: SyncReportMeta,
): string {
  const lines: string[] = [];

  if (diff.added.length > 0) {
    lines.push(`NEU (${diff.added.length}):`);
    appendLimitedList(
      lines,
      diff.added.map(
        (ev) => `• ${formatEventShortLabel(ev)}${ev.veranstalter ? ` · ${ev.veranstalter}` : ''}`,
      ),
      30,
    );
    lines.push('');
  }

  if (diff.updated.length > 0) {
    lines.push(`GEÄNDERT (${diff.updated.length}):`);
    appendLimitedList(
      lines,
      diff.updated.map((u) => {
        const detail = u.changes
          .map(
            (c) =>
              `${c.label}: "${truncateText(c.before || '—', 45)}" → "${truncateText(c.after || '—', 45)}"`,
          )
          .join(' | ');
        return `• ${formatEventShortLabel(u.after)}\n  ${detail}`;
      }),
      30,
    );
    lines.push('');
  }

  if (diff.removedOther.length > 0) {
    lines.push(`DEAKTIVIERT / ENTFERNT (${diff.removedOther.length}):`);
    appendLimitedList(
      lines,
      diff.removedOther.map((ev) => `• ${formatEventShortLabel(ev)}`),
      30,
    );
    lines.push('');
  }

  if (diff.removedExpired.length > 0) {
    lines.push(`ABGELAUFEN (${diff.removedExpired.length}):`);
    appendLimitedList(
      lines,
      diff.removedExpired.map((ev) => `• ${formatEventShortLabel(ev)}`),
      30,
    );
    lines.push('');
  }

  if (meta.playlistChanged) {
    lines.push(
      `SPOTIFY-PLAYLIST: Aktualisiert${typeof meta.playlistCount === 'number' ? ` (${meta.playlistCount} Tracks)` : ''}`,
    );
    lines.push('');
  }

  if (lines.length === 0) {
    lines.push('Keine inhaltlichen Änderungen gegenüber dem letzten Sync.');
  }

  return lines.join('\n').trim();
}
