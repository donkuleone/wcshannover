import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ARCHIVE_HEADER,
  QUICK_TODO_ARCHIVE_SECTION,
  archiveCompletedBacklog,
  extractEntryHeaderAndInlineBody,
  isBacklogEntryCompleted,
  normalizeArchiveSectionName,
} from './backlogArchive.ts';

describe('backlogArchive', () => {
  describe('normalizeArchiveSectionName', () => {
    it('strips leading ## and trailing parenthetical metadata', () => {
      expect(normalizeArchiveSectionName('## Betrieb & Skalierung *(aus Aktionsplan 21.12.2026)*')).toBe(
        'Betrieb & Skalierung',
      );
      expect(
        normalizeArchiveSectionName('## Wachstum, Viralität & Self-Service-Planung *(Konzepte aufgenommen am 21.12.2026)*'),
      ).toBe('Wachstum, Viralität & Self-Service-Planung');
      expect(normalizeArchiveSectionName('## Content & Datenqualität')).toBe('Content & Datenqualität');
    });
  });

  describe('extractEntryHeaderAndInlineBody', () => {
    it('splits on :** when present', () => {
      const parsed = extractEntryHeaderAndInlineBody(
        '* **Feature X *(✅ Umgesetzt am 28.12.2026)*:** Beschreibung hier.',
      );
      expect(parsed.header).toBe('* **Feature X *(✅ Umgesetzt am 28.12.2026)*');
      expect(parsed.inlineBody).toBe(' Beschreibung hier.');
    });

    it('falls back to closing ** for inline bold titles without colon inside bold', () => {
      const parsed = extractEntryHeaderAndInlineBody(
        '* **Umgesetzt (23.12.2026) – Embed-Baukasten** (`/for-organizers/`): Details hier.',
      );
      expect(parsed.header).toBe('* **Umgesetzt (23.12.2026) – Embed-Baukasten');
      expect(parsed.inlineBody).toBe(' (`/for-organizers/`): Details hier.');
    });
  });

  describe('isBacklogEntryCompleted', () => {
    it('detects completed entries across supported styles', () => {
      expect(isBacklogEntryCompleted('* **Feature A *(✅ Erledigt am 25.12.2026)*:**', [])).toBe(true);
      expect(isBacklogEntryCompleted('* **Feature B *(✅ Umgesetzt am 26.12.2026)*:**', ['  * Details'])).toBe(true);
      expect(isBacklogEntryCompleted('* **Feature C *(✅ Abgeschlossen am 29.12.2026)*:**', [])).toBe(true);
      expect(isBacklogEntryCompleted('* **Teaser-Video — *Umgesetzt (19.12.2026)*:**', ['  * Live'])).toBe(true);
      expect(isBacklogEntryCompleted('* **Umgesetzt (23.12.2026) – Baukasten** (Info): text', [])).toBe(true);
      expect(isBacklogEntryCompleted('* **GitHub Pages abschalten *(Erledigt 22.12.2026)*:** text', [])).toBe(true);
    });

    it('keeps open, partial, deferred, non-goal, invariant, and step-only entries', () => {
      expect(isBacklogEntryCompleted('* **Feature offen *(notiert 29.12.2026, offen)*:**', [])).toBe(false);
      expect(isBacklogEntryCompleted('* **Daten-Export – *Teilweise umgesetzt (20.12.2026)*:**', [])).toBe(false);
      expect(isBacklogEntryCompleted('* **Report Change *(In Arbeit auf Branch feat/x, 22.12.2026)*:**', [])).toBe(
        false,
      );
      expect(isBacklogEntryCompleted('* **SEO Check — *Wiedervorlage: 14.01.2027*:**', [])).toBe(false);
      expect(isBacklogEntryCompleted('* **Feature X *(zurückgestellt)*:**', [])).toBe(false);
      expect(isBacklogEntryCompleted('* **Kachel prüfen *(Notiz, beobachten)*:**', [])).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Spenden – *⛔ Explicit Non-Goal (22.12.2026)*:**', []),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Logo-Regel (verbindliche Invariante, 28.12.2026):**', []),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Rolle *(Idee, noch nicht umgesetzt)*:**', []),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Kursschema *(Schritt 1 & 2 umgesetzt am 26.12.2026)*:**', []),
      ).toBe(false);
    });

    it('vetoes completed headers when the body still contains open follow-ups', () => {
      expect(
        isBacklogEntryCompleted('* **Triage – *Umgesetzt (24.12.2026)*:**', [
          '  * **Backlog-Idee (29.12.2026, zurückgestellt):** später reaktivieren',
        ]),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Run-Analytics – *Umgesetzt (19.12.2026)*:**', [
          '  * **Weiterhin optional:** Token-Werte',
        ]),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Result Paging *(✅ Umgesetzt am 26.12.2026)*:**', [
          '  * **Beobachten (Mobil-Scrolling):** prüfen',
        ]),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Pro-Videos *(✅ Umgesetzt am 27.12.2026)*:**', [
          '  * **Optionale Ausbaustufe *(offen)*:** YouTube Data API',
        ]),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Admin-UI *(✅ Umgesetzt am 20.12.2026)*:**', [
          '  * **Bewusst noch deutsch / offen:** Info-Mails',
        ]),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Weltkarte *(✅ Umgesetzt am 24.12.2026)*:**', [
          '  * **Offen / später evaluieren:** CARTO',
        ]),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Feature *(✅ Umgesetzt am 29.12.2026)*:**', [
          '  * [ ] Restpunkt prüfen',
        ]),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Feature *(✅ Umgesetzt am 29.12.2026)*:**', [
          '  * **Noch offen:** Doku nachziehen',
        ]),
      ).toBe(false);
    });

    it('respects the <!-- keep-in-backlog --> escape hatch', () => {
      expect(
        isBacklogEntryCompleted('* **Feature *(✅ Erledigt am 29.12.2026)*:** <!-- keep-in-backlog -->', []),
      ).toBe(false);
      expect(
        isBacklogEntryCompleted('* **Feature *(✅ Erledigt am 29.12.2026)*:**', [
          '  * <!-- keep-in-backlog -->',
        ]),
      ).toBe(false);
    });
  });

  describe('archiveCompletedBacklog', () => {
    it('moves checked quick-todos and completed bullets with sub-lines to the archive', () => {
      const backlog = `# Backlog

## Nächste Schritte / Aktuelle To-Dos

- [x] Erledigtes Mini-To-Do
  - Detailzeile
- [x] Schon datiertes To-Do (28.12.2026)
- [ ] Offenes Mini-To-Do

## Content & Datenqualität

* **Erledigtes Feature *(✅ Umgesetzt am 28.12.2026)*:**
  * Unterpunkt A
  * Unterpunkt B

* **Offenes Feature *(offen)*:**
  * Noch zu tun
`;
      const result = archiveCompletedBacklog(backlog, '', { todayDe: '29.12.2026' });

      expect(result.changed).toBe(true);
      expect(result.archived).toHaveLength(3);

      expect(result.updatedBacklog).toContain('- [ ] Offenes Mini-To-Do');
      expect(result.updatedBacklog).not.toContain('Erledigtes Mini-To-Do');
      expect(result.updatedBacklog).not.toContain('Erledigtes Feature');
      expect(result.updatedBacklog).not.toContain('Unterpunkt A');
      expect(result.updatedBacklog).toContain('* **Offenes Feature *(offen)*:**');

      expect(result.updatedArchive).toContain(DEFAULT_ARCHIVE_HEADER.trim());
      expect(result.updatedArchive).toContain(`## ${QUICK_TODO_ARCHIVE_SECTION}`);
      expect(result.updatedArchive).toContain('- ☑ Erledigtes Mini-To-Do *(archiviert 29.12.2026)*');
      expect(result.updatedArchive).toContain('- ☑ Schon datiertes To-Do (28.12.2026)');
      expect(result.updatedArchive).not.toContain('Schon datiertes To-Do (28.12.2026) *(archiviert');
      expect(result.updatedArchive).toContain('## Content & Datenqualität');
      expect(result.updatedArchive).toContain('  * Unterpunkt B');
    });

    it('prepends newly archived entries into existing matching archive sections and is idempotent', () => {
      const initialArchive = `${DEFAULT_ARCHIVE_HEADER}
## Betrieb & Skalierung

* **Älterer Punkt *(✅ Erledigt am 20.12.2026)*:** Text alt.
`;
      const backlog = `# Backlog

## Betrieb & Skalierung *(aus Aktionsplan 21.12.2026)*

* **Neuer Punkt *(✅ Erledigt am 29.12.2026)*:** Text neu.

* **Offener Punkt *(offen)*:** Bleibt hier.
`;

      const first = archiveCompletedBacklog(backlog, initialArchive, { todayDe: '29.12.2026' });
      expect(first.changed).toBe(true);
      expect(first.archived).toHaveLength(1);
      const idxNew = first.updatedArchive.indexOf('Neuer Punkt');
      const idxOld = first.updatedArchive.indexOf('Älterer Punkt');
      expect(idxNew).toBeGreaterThan(-1);
      expect(idxOld).toBeGreaterThan(idxNew);

      // Idempotency check
      const second = archiveCompletedBacklog(first.updatedBacklog, first.updatedArchive, {
        todayDe: '29.12.2026',
      });
      expect(second.changed).toBe(false);
      expect(second.archived).toEqual([]);
      expect(second.updatedBacklog).toBe(first.updatedBacklog);
      expect(second.updatedArchive).toBe(first.updatedArchive);
    });
  });
});
