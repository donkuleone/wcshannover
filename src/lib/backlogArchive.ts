/**
 * Backlog-Archivierung: reine, zustandsfreie Helfer für `scripts/archive-backlog.mjs`
 * und Unit-Tests. Strikte erasable TypeScript-Syntax (kompatibel mit nativem Node 22).
 */

export interface ArchivedBacklogEntry {
  section: string;
  title: string;
  rawBlock: string;
  kind: 'bullet' | 'todo';
}

export interface ArchiveBacklogOptions {
  todayDe?: string;
}

export interface ArchiveBacklogResult {
  updatedBacklog: string;
  updatedArchive: string;
  archived: ArchivedBacklogEntry[];
  changed: boolean;
}

export const QUICK_TODO_ARCHIVE_SECTION = 'Erledigte Kurz-To-Dos';

export const DEFAULT_ARCHIVE_HEADER = `# Backlog-Archiv – WCS Hannover & Sugar Push

Vollständig erledigte Einträge aus [\`docs/backlog.md\`](./backlog.md) (nach Bereich archiviert, damit \`docs/backlog.md\` kompakt und scanbar bleibt).

> **Automatische Pflege:** Erledigte Einträge in \`docs/backlog.md\` (\`- [x]\` im Abschnitt \`## Nächste Schritte / Aktuelle To-Dos\` sowie abgeschlossene Detail-Einträge mit \`*(✅ Erledigt …)*\` / \`*(✅ Umgesetzt …)*\` / \`*(✅ Abgeschlossen …)*\` ohne offene Unterpunkte) wandern automatisch hierher über \`npm run backlog:archive\` (\`scripts/archive-backlog.mjs\`) sowie die GitHub Action \`.github/workflows/archive-backlog.yml\` bei jedem Push auf \`main\`.
`;

const COMPLETION_POSITIVE_RE =
  /(?:^|[\s(*–—·,;])(?:erledigt|umgesetzt|abgeschlossen|archiviert)(?:\b|[\s)*:,.;–—])/i;

const HEADER_VETO_PATTERNS: readonly RegExp[] = [
  /⛔|explicit\s+non-goal|\bnon-goal\b/i,
  /invariante/i,
  /\b(?:noch\s+)?nicht\s+(?:umgesetzt|erledigt|abgeschlossen)\b/i,
  /\bteilweise\b/i,
  /\boffen(?:e[rnms]?)?\b/i,
  /\bzurückgestellt\b|\baufgeschoben\b|\bparkplatz\b/i,
  /\bin\s+arbeit\b|\bwip\b/i,
  /\bwiedervorlage\b/i,
  /\bbeobachten\b/i,
  /\bspäter\s+(?:prüfen|neu\s+bewerten)\b|\bdiskussion\b/i,
  /\bschritt\s+\d+(?:\s*(?:&|und|-|–)\s*\d+)?\s+umgesetzt\b/i,
];

const BODY_VETO_PATTERNS: readonly RegExp[] = [
  /\*\*(?:noch\s+|bewusst\s+noch\s+[^*]*\/\s*)?offen(?:e[rnms]?)?(?:\b|[^*\n]*:)/i,
  /\*\*weiterhin\s+optional\b/i,
  /\*\*nächste\s+optionale\s+schritte\b/i,
  /\*\*optionale\s+ausbaustufe\b/i,
  /\*\*backlog-idee\b/i,
  /\*\*beobachten\b/i,
  /^\s*[-*]\s+\[\s\]\s+/m,
];

const QUICK_TODO_SECTION_RE = /^##\s+Nächste Schritte\b/i;
const CHECKED_TODO_RE = /^- \[[xX]\]\s+(.+)$/;
const TOP_LEVEL_BULLET_RE = /^\*\s+/;
const INDENTED_LINE_RE = /^(?:  +|\t)/;

function formatTodayDe(): string {
  const parts = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${day}.${month}.${year}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, '\n');
}

function ensureSingleTrailingNewline(text: string): string {
  const trimmedEnd = text.replace(/\s+$/, '');
  return trimmedEnd ? `${trimmedEnd}\n` : '';
}

function collapseExcessBlankLines(lines: readonly string[]): string {
  const result: string[] = [];
  let blankCount = 0;
  for (const line of lines) {
    if (line.trim() === '') {
      blankCount += 1;
      if (blankCount <= 1) result.push('');
    } else {
      blankCount = 0;
      result.push(line);
    }
  }
  return ensureSingleTrailingNewline(result.join('\n'));
}

function cleanEntryTitle(header: string): string {
  return header
    .replace(/^\*\s+/, '')
    .replace(/^- \[[xX]\]\s+/, '')
    .replace(/^\*\*/, '')
    .replace(/\*\*$/, '')
    .trim();
}

export function normalizeArchiveSectionName(headingLine: string): string {
  return headingLine
    .replace(/^##\s+/, '')
    .replace(/\s*\*?\([^)]*\)\*?\s*$/, '')
    .trim();
}

export function extractEntryHeaderAndInlineBody(firstLine: string): {
  header: string;
  inlineBody: string;
} {
  const colonIdx = firstLine.indexOf(':**');
  if (colonIdx !== -1) {
    return {
      header: firstLine.slice(0, colonIdx),
      inlineBody: firstLine.slice(colonIdx + 3),
    };
  }
  if (firstLine.startsWith('* **') || firstLine.startsWith('- **')) {
    const closeIdx = firstLine.indexOf('**', 4);
    if (closeIdx !== -1) {
      return {
        header: firstLine.slice(0, closeIdx),
        inlineBody: firstLine.slice(closeIdx + 2),
      };
    }
  }
  return {
    header: firstLine,
    inlineBody: '',
  };
}

export function isBacklogEntryCompleted(
  firstLine: string,
  subLines: readonly string[],
): boolean {
  const { header, inlineBody } = extractEntryHeaderAndInlineBody(firstLine);
  const bodyText = [inlineBody, ...subLines].join('\n');

  if (
    firstLine.includes('<!-- keep-in-backlog -->') ||
    bodyText.includes('<!-- keep-in-backlog -->')
  ) {
    return false;
  }

  const hasPositiveMarker = header.includes('✅') || COMPLETION_POSITIVE_RE.test(header);
  if (!hasPositiveMarker) {
    return false;
  }

  for (const pattern of HEADER_VETO_PATTERNS) {
    if (pattern.test(header)) {
      return false;
    }
  }

  for (const pattern of BODY_VETO_PATTERNS) {
    if (pattern.test(bodyText)) {
      return false;
    }
  }

  return true;
}

function collectIndentedBlock(
  lines: readonly string[],
  startIndex: number,
): { subLines: string[]; endIndex: number } {
  const subLines: string[] = [];
  let i = startIndex + 1;
  while (i < lines.length) {
    const line = lines[i];
    if (INDENTED_LINE_RE.test(line)) {
      subLines.push(line);
      i += 1;
      continue;
    }
    if (line.trim() === '' && i + 1 < lines.length && INDENTED_LINE_RE.test(lines[i + 1])) {
      subLines.push(line);
      i += 1;
      continue;
    }
    break;
  }
  return { subLines, endIndex: i };
}

function insertIntoArchive(
  initialArchive: string,
  archived: readonly ArchivedBacklogEntry[],
): string {
  let updatedArchive = initialArchive.trim()
    ? ensureSingleTrailingNewline(normalizeNewlines(initialArchive))
    : ensureSingleTrailingNewline(DEFAULT_ARCHIVE_HEADER);

  const grouped = new Map<string, ArchivedBacklogEntry[]>();
  for (const entry of archived) {
    const existing = grouped.get(entry.section);
    if (existing) {
      existing.push(entry);
    } else {
      grouped.set(entry.section, [entry]);
    }
  }

  for (const [section, entries] of grouped.entries()) {
    const newBlocks: string[] = [];
    for (const entry of entries) {
      const trimmedBlock = entry.rawBlock.trim();
      if (!trimmedBlock || updatedArchive.includes(trimmedBlock)) continue;
      newBlocks.push(trimmedBlock);
    }
    if (newBlocks.length === 0) continue;

    const headingRe = new RegExp(`^## ${escapeRegExp(section)}$`, 'm');
    const match = headingRe.exec(updatedArchive);
    if (match && match.index !== undefined) {
      const insertPos = match.index + match[0].length;
      const before = updatedArchive.slice(0, insertPos);
      const after = updatedArchive.slice(insertPos).replace(/^\n+/, '');
      const joined = newBlocks.join('\n\n');
      updatedArchive = after
        ? `${before}\n\n${joined}\n\n${after}`
        : `${before}\n\n${joined}\n`;
    } else {
      const joined = newBlocks.join('\n\n');
      updatedArchive = `${updatedArchive.replace(/\s+$/, '')}\n\n## ${section}\n\n${joined}\n`;
    }
  }

  return ensureSingleTrailingNewline(updatedArchive);
}

export function archiveCompletedBacklog(
  backlogMd: string,
  archiveMd: string,
  options: ArchiveBacklogOptions = {},
): ArchiveBacklogResult {
  const normalizedBacklog = normalizeNewlines(backlogMd);
  const normalizedArchive = normalizeNewlines(archiveMd);
  const todayDe = options.todayDe ?? formatTodayDe();

  const lines = normalizedBacklog.split('\n');
  const keptLines: string[] = [];
  const archived: ArchivedBacklogEntry[] = [];

  let currentSection = '';
  let inQuickTodoSection = false;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (/^##\s+/.test(line)) {
      currentSection = normalizeArchiveSectionName(line);
      inQuickTodoSection = QUICK_TODO_SECTION_RE.test(line);
      keptLines.push(line);
      i += 1;
      continue;
    }

    if (inQuickTodoSection && CHECKED_TODO_RE.test(line)) {
      const { subLines, endIndex } = collectIndentedBlock(lines, i);
      const hasDate = /\d{2}\.\d{2}\.\d{4}/.test(line);
      const archivedFirstLine = line.replace(/^- \[[xX]\]/, '- ☑') +
        (hasDate ? '' : ` *(archiviert ${todayDe})*`);
      const rawBlock = [archivedFirstLine, ...subLines].join('\n').replace(/\s+$/, '');
      archived.push({
        section: QUICK_TODO_ARCHIVE_SECTION,
        title: cleanEntryTitle(line),
        rawBlock,
        kind: 'todo',
      });
      i = endIndex;
      continue;
    }

    if (!inQuickTodoSection && TOP_LEVEL_BULLET_RE.test(line)) {
      const { subLines, endIndex } = collectIndentedBlock(lines, i);
      if (isBacklogEntryCompleted(line, subLines)) {
        const { header } = extractEntryHeaderAndInlineBody(line);
        const rawBlock = [line, ...subLines].join('\n').replace(/\s+$/, '');
        archived.push({
          section: currentSection || 'Sonstiges',
          title: cleanEntryTitle(header),
          rawBlock,
          kind: 'bullet',
        });
        i = endIndex;
        continue;
      }
      keptLines.push(line, ...subLines);
      i = endIndex;
      continue;
    }

    keptLines.push(line);
    i += 1;
  }

  if (archived.length === 0) {
    return {
      updatedBacklog: backlogMd,
      updatedArchive: archiveMd,
      archived: [],
      changed: false,
    };
  }

  const updatedBacklog = collapseExcessBlankLines(keptLines);
  const updatedArchive = insertIntoArchive(normalizedArchive, archived);

  return {
    updatedBacklog,
    updatedArchive,
    archived,
    changed: updatedBacklog !== normalizedBacklog || updatedArchive !== normalizedArchive,
  };
}
