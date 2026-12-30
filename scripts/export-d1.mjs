#!/usr/bin/env node
/**
 * WCS Hannover & Sugar Push – Export von Cloudflare D1 → public/data/events.json
 *
 * Ziel-Architektur (D1 als Single Source of Truth):
 *   Cloudflare D1 → scripts/export-d1.mjs → public/data/events.json, sitemap.xml, stats-history.json
 *
 * Aufruf:
 *   node scripts/export-d1.mjs --dry-run
 *   node scripts/export-d1.mjs --input public/data/events.json --dry-run
 *   node scripts/export-d1.mjs --archive-past
 *   node scripts/export-d1.mjs --report-out /tmp/sync-report.json --commit-msg-out /tmp/sync-commit-msg.txt
 *
 * Benötigte Env-Vars für den Live-Export aus D1:
 *   CLOUDFLARE_ACCOUNT_ID
 *   CLOUDFLARE_API_TOKEN (Berechtigung: D1 → Edit für --archive-past, sonst Read)
 *   CLOUDFLARE_D1_DATABASE_ID
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapD1RowToApiEvent } from '../src/lib/d1.ts';
import {
  isEventVisibleInExport,
  normalizeExportEvent,
  sortExportEvents,
} from '../src/lib/d1Mirror.ts';
import { getTodayIso } from '../src/lib/events.ts';
import {
  diffEvents,
  formatCommitMessage,
  formatMarkdownSummary,
  formatOneLineSummary,
  formatPlainTextReport,
} from '../src/lib/diff.ts';
import { buildEventSlug, buildSitemapXml, computeEventSlug } from '../src/lib/seo.ts';
import { HANNOVER_BRAND_CONFIG, SUGARPUSH_BRAND_CONFIG } from '../src/brands/index.ts';
import { updateCityLandingRegistry } from '../src/lib/landingPages.ts';
import { resolveEventSlugRedirects } from '../src/lib/eventSlugRedirects.ts';
import { computeDatasetStats } from '../src/lib/stats.ts';
import {
  buildStatsHistorySnapshot,
  upsertStatsHistorySnapshot,
} from '../src/lib/statsHistory.ts';
import { buildProProfilesPayload, proProfilesPayloadEqual } from '../src/lib/proProfiles.ts';
import { cleanTranslationFields } from '../src/lib/translations.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const DEFAULT_COURSES_PATH = path.join(ROOT_DIR, 'public', 'data', 'courses.json');
const DEFAULT_HISTORY_PATH = path.join(ROOT_DIR, 'public', 'data', 'stats-history.json');
const DEFAULT_PRO_PROFILES_PATH = path.join(ROOT_DIR, 'public', 'data', 'pro-profiles.json');
const DEFAULT_SLUG_REDIRECTS_PATH = path.join(ROOT_DIR, 'public', 'data', 'event-slug-redirects.json');
const DEFAULT_CITY_REGISTRY_PATH = path.join(ROOT_DIR, 'public', 'data', 'city-landing-registry.json');
const DEFAULT_TRANSLATIONS_EN_PATH = path.join(ROOT_DIR, 'public', 'data', 'translations-en.json');
const DEFAULT_COURSES_TRANSLATIONS_EN_PATH = path.join(
  ROOT_DIR,
  'public',
  'data',
  'courses-translations-en.json',
);

function resolveSyncSource() {
  const eventName = String(process.env.GITHUB_EVENT_NAME || '').trim();
  if (eventName === 'schedule') return 'D1-Export (4h-Cron)';
  if (eventName === 'repository_dispatch') return 'D1-Export (Admin/Dispatch)';
  if (eventName === 'workflow_dispatch') return 'D1-Export (Manuell)';
  if (eventName) return `D1-Export (${eventName})`;
  return 'D1-Export (Lokal)';
}

function resolveRunUrl() {
  const server = String(process.env.GITHUB_SERVER_URL || '').trim();
  const repo = String(process.env.GITHUB_REPOSITORY || '').trim();
  const runId = String(process.env.GITHUB_RUN_ID || '').trim();
  if (server && repo && runId) {
    return `${server}/${repo}/actions/runs/${runId}`;
  }
  return '';
}

function parseArgs(argv) {
  const args = {
    input: null,
    outputPath: DEFAULT_OUTPUT_PATH,
    historyPath: DEFAULT_HISTORY_PATH,
    reportOut: process.env.SYNC_REPORT_PATH || null,
    commitMsgOut: process.env.SYNC_COMMIT_MSG_PATH || null,
    archivePast: false,
    dryRun: false,
    allRowsOut: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--input' && argv[i + 1]) {
      args.input = path.resolve(argv[++i]);
    } else if (token === '--output' && argv[i + 1]) {
      args.outputPath = path.resolve(argv[++i]);
    } else if (token === '--history' && argv[i + 1]) {
      args.historyPath = path.resolve(argv[++i]);
    } else if (token === '--report-out' && argv[i + 1]) {
      args.reportOut = path.resolve(argv[++i]);
    } else if (token === '--commit-msg-out' && argv[i + 1]) {
      args.commitMsgOut = path.resolve(argv[++i]);
    } else if (token === '--all-rows-out' && argv[i + 1]) {
      args.allRowsOut = path.resolve(argv[++i]);
    } else if (token === '--archive-past') {
      args.archivePast = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    }
  }
  return args;
}

async function readJsonIfExists(filePath, fallback) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

async function executeD1Query({ accountId, databaseId, apiToken, sql, params = [] }) {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const message = payload?.errors?.map((e) => e.message).join('; ') || response.statusText;
    throw new Error(`Cloudflare D1 API Fehler (${response.status}): ${message}`);
  }
  return payload.result;
}

function findExpiredEventIds(events, todayIso) {
  const ids = [];
  for (const ev of events) {
    const status = String(ev.status || '').trim().toLowerCase();
    if (status !== 'aktiv' && status !== 'manuell') continue;
    const wiederholung = String(ev.wiederholung || '').trim();
    const endDatum = String(ev.endDatum || '').trim();
    const datum = String(ev.datum || '').trim();
    const effectiveEnd = endDatum || datum;
    const isExpired =
      (!wiederholung && effectiveEnd !== '' && effectiveEnd < todayIso) ||
      (wiederholung !== '' && endDatum !== '' && endDatum < todayIso);
    if (isExpired && ev.id) {
      ids.push(String(ev.id));
    }
  }
  return ids;
}

async function archiveEventIdsInD1({ accountId, databaseId, apiToken, ids, dryRun }) {
  if (ids.length === 0 || dryRun) {
    return ids.length;
  }

  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const placeholders = chunk.map(() => '?').join(', ');
    await executeD1Query({
      accountId,
      databaseId,
      apiToken,
      sql: `UPDATE events SET status = 'archiv', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id IN (${placeholders});`,
      params: chunk,
    });
  }
  return ids.length;
}

async function fetchAllEventsFromD1({ accountId, databaseId, apiToken, includeArchived = false }) {
  const sql = includeArchived
    ? 'SELECT * FROM events ORDER BY datum ASC, titel ASC;'
    : "SELECT * FROM events WHERE lower(status) IN ('aktiv', 'manuell') ORDER BY datum ASC, titel ASC;";
  const res = await executeD1Query({
    accountId,
    databaseId,
    apiToken,
    sql,
  });
  const rows = res?.[0]?.results || [];
  return rows.map((row) => mapD1RowToApiEvent(row));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const now = new Date();
  const timestampIso = now.toISOString();
  const todayIso = getTodayIso(now);

  let allEvents;
  let archivedCount = 0;

  if (args.input) {
    const raw = JSON.parse(await fs.readFile(args.input, 'utf8'));
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.events) ? raw.events : null;
    if (!list) {
      throw new Error(`Ungültiges Eingabeformat in ${args.input}: Erwartet Array oder { events: [...] }.`);
    }
    allEvents = list;
    console.log(`ℹ Lade ${allEvents.length} Events aus lokaler Datei: ${args.input}`);
  } else {
    const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
    const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();

    if (!accountId || !apiToken || !databaseId) {
      throw new Error(
        'Cloudflare D1 Credentials fehlen (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID). Für lokalen Test --input <datei> verwenden.',
      );
    }

    const includeArchived = Boolean(args.allRowsOut);
    allEvents = await fetchAllEventsFromD1({ accountId, databaseId, apiToken, includeArchived });
    console.log(
      includeArchived
        ? `✓ ${allEvents.length} Gesamtzeilen aus Cloudflare D1 geladen.`
        : `✓ ${allEvents.length} aktive/manuelle Events aus Cloudflare D1 geladen.`,
    );

    if (args.archivePast) {
      const expiredIds = findExpiredEventIds(allEvents, todayIso);
      archivedCount = await archiveEventIdsInD1({
        accountId,
        databaseId,
        apiToken,
        ids: expiredIds,
        dryRun: args.dryRun,
      });
      if (expiredIds.length > 0 && !args.dryRun) {
        const expiredSet = new Set(expiredIds);
        for (const ev of allEvents) {
          if (expiredSet.has(String(ev.id))) {
            ev.status = 'archiv';
          }
        }
      }
      console.log(
        args.dryRun
          ? `ℹ Dry-Run: ${archivedCount} abgelaufene Events würden auf status='archiv' gesetzt.`
          : `✓ ${archivedCount} abgelaufene Events in D1 auf status='archiv' gesetzt.`,
      );
    }
  }

  if (args.allRowsOut && !args.dryRun) {
    await fs.mkdir(path.dirname(args.allRowsOut), { recursive: true });
    await fs.writeFile(
      args.allRowsOut,
      JSON.stringify({ generatedAt: timestampIso, todayIso, count: allEvents.length, events: allEvents }, null, 2) + '\n',
      'utf8',
    );
  }

  // Einmaliger Backfill persistenter Event-Slugs (D1 Migration 036): nur für aktive Zeilen mit leerem slug
  const missingSlugEvents = allEvents.filter(
    (ev) => isEventVisibleInExport(ev, todayIso) && ev.id && !String(ev.slug || '').trim(),
  );
  if (missingSlugEvents.length > 0 && !args.input && !args.dryRun) {
    const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
    const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
    const updates = missingSlugEvents.map((ev) => ({
      id: String(ev.id),
      slug: computeEventSlug(ev),
    }));
    try {
      for (let i = 0; i < updates.length; i += 50) {
        const chunk = updates.slice(i, i + 50);
        const caseParts = chunk.map(() => 'WHEN ? THEN ?').join(' ');
        const inPlaceholders = chunk.map(() => '?').join(', ');
        const params = [
          ...chunk.flatMap((u) => [u.id, u.slug]),
          ...chunk.map((u) => u.id),
        ];
        await executeD1Query({
          accountId,
          databaseId,
          apiToken,
          sql: `UPDATE events SET slug = CASE id ${caseParts} ELSE slug END WHERE id IN (${inPlaceholders}) AND slug = '';`,
          params,
        });
      }
      const slugMap = new Map(updates.map((u) => [u.id, u.slug]));
      for (const ev of missingSlugEvents) {
        ev.slug = slugMap.get(String(ev.id)) || '';
      }
      console.log(`✓ ${updates.length} fehlende Event-Slugs einmalig in D1 festgeschrieben (Migration 036).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('no such column')) {
        console.log('ℹ Spalte events.slug existiert noch nicht in D1 – Slug-Backfill übersprungen.');
      } else {
        console.warn('⚠ Event-Slug-Backfill fehlgeschlagen:', msg);
      }
    }
  }

  const visibleEvents = sortExportEvents(
    allEvents.filter((ev) => isEventVisibleInExport(ev, todayIso)),
    todayIso,
  ).map((ev) => normalizeExportEvent(ev));

  const previousPayload = await readJsonIfExists(args.outputPath, null);
  const previousCoursesPayload = await readJsonIfExists(DEFAULT_COURSES_PATH, null);
  const previousNonCourseEvents = Array.isArray(previousPayload?.events)
    ? previousPayload.events
    : [];
  const previousCourses = Array.isArray(previousCoursesPayload?.events)
    ? previousCoursesPayload.events
    : [];
  const previousEvents = sortExportEvents(
    [...previousNonCourseEvents, ...previousCourses],
    todayIso,
  );

  const nonCourseEvents = visibleEvents.filter((ev) => ev.kategorie !== 'kurs');
  const courseEvents = visibleEvents.filter((ev) => ev.kategorie === 'kurs');

  const regionalCount = visibleEvents.filter((ev) => !ev.wsdc).length;
  const wsdcCount = visibleEvents.filter((ev) => ev.wsdc).length;
  const proCount = visibleEvents.filter((ev) => !ev.wsdc && ev.pro).length;

  const diff = diffEvents(previousEvents, visibleEvents, todayIso);
  const eventsSerializedChanged =
    !previousPayload ||
    !previousCoursesPayload ||
    previousPayload.schemaVersion !== 2 ||
    JSON.stringify(previousNonCourseEvents) !== JSON.stringify(nonCourseEvents) ||
    JSON.stringify(previousCourses) !== JSON.stringify(courseEvents);

  const meta = {
    timestampIso,
    todayIso,
    source: resolveSyncSource(),
    totalCount: visibleEvents.length,
    regionalCount,
    wsdcCount,
    nominatimCalls: 0,
    runUrl: resolveRunUrl(),
  };

  const oneLineSummary = formatOneLineSummary(diff, meta);
  const commitMessage = formatCommitMessage(diff, meta);
  const markdownSummary = formatMarkdownSummary(diff, meta);
  const plainTextReport = formatPlainTextReport(diff, meta);

  const report = {
    status: diff.hasChanges ? 'ok' : 'keine_aenderungen',
    hasChanges: diff.hasChanges,
    eventsSerializedChanged,
    archivedInD1: archivedCount,
    source: meta.source,
    timestampIso,
    todayIso,
    runUrl: meta.runUrl,
    counts: {
      total: visibleEvents.length,
      allInD1: allEvents.length,
      regional: regionalCount,
      wsdc: wsdcCount,
      pro: proCount,
      added: diff.added.length,
      updated: diff.updated.length,
      removed: diff.removed.length,
      removedExpired: diff.removedExpired.length,
      removedOther: diff.removedOther.length,
      nominatimCalls: 0,
    },
    oneLineSummary,
    commitMessage,
    markdownSummary,
    plainTextReport,
  };

  console.log(
    `✓ Export bereit: ${visibleEvents.length} sichtbare Termine (${regionalCount} regional, ${wsdcCount} WSDC, ${proCount} Pro-Events) aus ${allEvents.length} D1-Zeilen.`,
  );
  console.log(`→ Diff: ${oneLineSummary}`);

  if (args.reportOut) {
    await fs.mkdir(path.dirname(args.reportOut), { recursive: true });
    await fs.writeFile(args.reportOut, JSON.stringify(report, null, 2) + '\n', 'utf8');
  }
  if (args.commitMsgOut) {
    await fs.mkdir(path.dirname(args.commitMsgOut), { recursive: true });
    await fs.writeFile(args.commitMsgOut, commitMessage, 'utf8');
  }

  if (args.dryRun) {
    console.log('ℹ Dry-Run aktiv – keine Dateien geschrieben.');
    return;
  }

  if (eventsSerializedChanged) {
    const payload = {
      schemaVersion: 2,
      generatedAt: timestampIso,
      todayIso,
      count: nonCourseEvents.length,
      regionalCount: nonCourseEvents.filter((ev) => !ev.wsdc).length,
      wsdcCount: nonCourseEvents.filter((ev) => ev.wsdc).length,
      proCount: nonCourseEvents.filter((ev) => !ev.wsdc && ev.pro).length,
      events: nonCourseEvents,
    };
    const coursesPayload = {
      schemaVersion: 2,
      generatedAt: timestampIso,
      todayIso,
      count: courseEvents.length,
      regionalCount: courseEvents.filter((ev) => !ev.wsdc).length,
      wsdcCount: 0,
      proCount: 0,
      events: courseEvents,
    };
    await fs.mkdir(path.dirname(args.outputPath), { recursive: true });
    await fs.writeFile(args.outputPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    await fs.writeFile(DEFAULT_COURSES_PATH, JSON.stringify(coursesPayload, null, 2) + '\n', 'utf8');
    console.log(
      `→ Geschrieben: ${path.relative(ROOT_DIR, args.outputPath)} (${nonCourseEvents.length}) & ${path.relative(ROOT_DIR, DEFAULT_COURSES_PATH)} (${courseEvents.length})`,
    );

    const sitemapPath = path.join(ROOT_DIR, 'public', 'sitemap.xml');
    try {
      const sitemapPrev = await fs.readFile(sitemapPath, 'utf8').catch(() => '');
      const updatedSitemap = buildSitemapXml(visibleEvents, todayIso);
      if (updatedSitemap !== sitemapPrev) {
        await fs.writeFile(sitemapPath, updatedSitemap, 'utf8');
        console.log(`→ Sitemap aktualisiert: public/sitemap.xml (lastmod=${todayIso})`);
      }
    } catch (err) {
      console.warn('⚠ Sitemap konnte nicht aktualisiert werden:', err instanceof Error ? err.message : err);
    }

    try {
      const historyPrev = await readJsonIfExists(args.historyPath, null);
      const stats = computeDatasetStats(visibleEvents, { generatedAt: timestampIso, todayIso });
      const snapshot = buildStatsHistorySnapshot(stats, { date: todayIso });
      const updatedHistory = upsertStatsHistorySnapshot(historyPrev, snapshot);
      if (updatedHistory.changed) {
        await fs.mkdir(path.dirname(args.historyPath), { recursive: true });
        await fs.writeFile(args.historyPath, JSON.stringify(updatedHistory.payload, null, 2) + '\n', 'utf8');
        console.log(`→ Statistik-Historie aktualisiert: ${path.relative(ROOT_DIR, args.historyPath)}`);
      }
    } catch (err) {
      console.warn('⚠ Statistik-Historie konnte nicht aktualisiert werden:', err instanceof Error ? err.message : err);
    }
  } else {
    console.log('ℹ Keine inhaltlichen Änderungen gegenüber dem bestehenden events.json / courses.json.');
  }

  // Hysterese-Registry für Stadt-Landingpages aktualisieren (0 D1-Queries)
  try {
    const prevCityRegistry = await readJsonIfExists(DEFAULT_CITY_REGISTRY_PATH, null);
    const nextCityRegistry = updateCityLandingRegistry(prevCityRegistry, visibleEvents, {
      hannover: HANNOVER_BRAND_CONFIG,
      sugarpush: SUGARPUSH_BRAND_CONFIG,
    });
    if (JSON.stringify(prevCityRegistry) !== JSON.stringify(nextCityRegistry)) {
      await fs.mkdir(path.dirname(DEFAULT_CITY_REGISTRY_PATH), { recursive: true });
      await fs.writeFile(
        DEFAULT_CITY_REGISTRY_PATH,
        JSON.stringify(nextCityRegistry, null, 2) + '\n',
        'utf8',
      );
      console.log(
        `→ Stadt-Landingpage-Registry aktualisiert: ${path.relative(ROOT_DIR, DEFAULT_CITY_REGISTRY_PATH)} (hannover=${nextCityRegistry.hannover.length}, sugarpush=${nextCityRegistry.sugarpush.length})`,
      );
    }
  } catch (err) {
    console.warn(
      '⚠ Stadt-Landingpage-Registry konnte nicht aktualisiert werden:',
      err instanceof Error ? err.message : err,
    );
  }

  // Optionaler Export der Übersetzungen aus event_translations (en, fr, pl – getrennt für Events & Kurse)
  if (!args.input) {
    const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
    const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
    try {
      const nonCourseIds = new Set(nonCourseEvents.map((ev) => String(ev.id)));
      const courseIds = new Set(courseEvents.map((ev) => String(ev.id)));
      const trRes = await executeD1Query({
        accountId,
        databaseId,
        apiToken,
        sql: `SELECT event_id, lang, beschreibung, highlight, mitgliedschaft, preis
              FROM event_translations
              WHERE lang IN ('de', 'en', 'fr', 'pl')
              ORDER BY lang ASC, event_id ASC;`,
      });
      const trRows = trRes?.[0]?.results || [];
      const byLang = {
        de: { events: {}, courses: {} },
        en: { events: {}, courses: {} },
        fr: { events: {}, courses: {} },
        pl: { events: {}, courses: {} },
      };
      for (const row of trRows) {
        const eventId = String(row.event_id || '').trim();
        const lang = String(row.lang || '').trim().toLowerCase();
        if (!eventId || !byLang[lang]) continue;
        const cleaned = cleanTranslationFields(row);
        if (Object.keys(cleaned).length === 0) continue;
        if (courseIds.has(eventId)) {
          byLang[lang].courses[eventId] = cleaned;
        } else if (nonCourseIds.has(eventId)) {
          byLang[lang].events[eventId] = cleaned;
        }
      }

      for (const lang of ['de', 'en', 'fr', 'pl']) {
        const upper = lang.toUpperCase();
        const trPath =
          lang === 'en'
            ? DEFAULT_TRANSLATIONS_EN_PATH
            : path.join(ROOT_DIR, 'public', 'data', `translations-${lang}.json`);
        const courseTrPath =
          lang === 'en'
            ? DEFAULT_COURSES_TRANSLATIONS_EN_PATH
            : path.join(ROOT_DIR, 'public', 'data', `courses-translations-${lang}.json`);

        const translations = byLang[lang].events;
        const courseTranslations = byLang[lang].courses;
        const eventCount = Object.keys(translations).length;
        const courseCount = Object.keys(courseTranslations).length;

        const prevTr = await readJsonIfExists(trPath, null);
        if (lang === 'en' || eventCount > 0 || prevTr) {
          const prevMap = prevTr && typeof prevTr.translations === 'object' ? prevTr.translations : {};
          if (!prevTr || JSON.stringify(prevMap) !== JSON.stringify(translations)) {
            const trPayload = {
              schemaVersion: 1,
              lang,
              generatedAt: timestampIso,
              count: eventCount,
              translations,
            };
            await fs.mkdir(path.dirname(trPath), { recursive: true });
            await fs.writeFile(trPath, JSON.stringify(trPayload, null, 2) + '\n', 'utf8');
            console.log(
              `→ ${upper}-Übersetzungen aktualisiert: ${path.relative(ROOT_DIR, trPath)} (${eventCount} Einträge)`,
            );
          } else {
            console.log(`ℹ Keine Änderungen bei ${upper}-Übersetzungen (${eventCount} Einträge).`);
          }
        }

        const prevCourseTr = await readJsonIfExists(courseTrPath, null);
        if (lang === 'en' || courseCount > 0 || prevCourseTr) {
          const prevCourseMap =
            prevCourseTr && typeof prevCourseTr.translations === 'object'
              ? prevCourseTr.translations
              : {};
          if (!prevCourseTr || JSON.stringify(prevCourseMap) !== JSON.stringify(courseTranslations)) {
            const courseTrPayload = {
              schemaVersion: 1,
              lang,
              generatedAt: timestampIso,
              count: courseCount,
              translations: courseTranslations,
            };
            await fs.writeFile(
              courseTrPath,
              JSON.stringify(courseTrPayload, null, 2) + '\n',
              'utf8',
            );
            console.log(
              `→ Kurs-${upper}-Übersetzungen aktualisiert: ${path.relative(ROOT_DIR, courseTrPath)} (${courseCount} Einträge)`,
            );
          } else {
            console.log(
              `ℹ Keine Änderungen bei Kurs-${upper}-Übersetzungen (${courseCount} Einträge).`,
            );
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('no such table')) {
        console.log('ℹ Tabelle event_translations existiert noch nicht in D1 – Übersetzungs-Export übersprungen.');
      } else {
        console.warn('⚠ Übersetzungen konnten nicht exportiert werden:', msg);
      }
    }
  }

  // Export der kuratierten Pro-Profile aus pro_profiles (Migration 017) – Format von pro-profiles.json bleibt unverändert
  if (!args.input) {
    try {
      const prRes = await executeD1Query({
        accountId: String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim(),
        databaseId: String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim(),
        apiToken: String(process.env.CLOUDFLARE_API_TOKEN || '').trim(),
        sql: 'SELECT * FROM pro_profiles ORDER BY slug ASC;',
      });
      const prRows = prRes?.[0]?.results || [];
      if (prRows.length === 0) {
        console.log('ℹ pro_profiles ist leer – Export der Pro-Profile übersprungen (bestehende Datei bleibt).');
      } else {
        const payload = buildProProfilesPayload(prRows);
        const prevPr = await readJsonIfExists(DEFAULT_PRO_PROFILES_PATH, null);
        if (proProfilesPayloadEqual(prevPr, payload)) {
          console.log(`ℹ Keine Änderungen bei Pro-Profilen (${Object.keys(payload.profiles).length} Profile).`);
        } else {
          await fs.mkdir(path.dirname(DEFAULT_PRO_PROFILES_PATH), { recursive: true });
          await fs.writeFile(DEFAULT_PRO_PROFILES_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
          console.log(
            `→ Pro-Profile aktualisiert: ${path.relative(ROOT_DIR, DEFAULT_PRO_PROFILES_PATH)} (${Object.keys(payload.profiles).length} Profile)`,
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('no such table')) {
        console.log('ℹ Tabelle pro_profiles existiert noch nicht in D1 – Pro-Profil-Export übersprungen.');
      } else {
        console.warn('⚠ Pro-Profile konnten nicht exportiert werden:', msg);
      }
    }
  }

  // Export der automatischen Event-Slug-Redirects (Migration 036)
  if (!args.input) {
    try {
      const redRes = await executeD1Query({
        accountId: String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim(),
        databaseId: String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim(),
        apiToken: String(process.env.CLOUDFLARE_API_TOKEN || '').trim(),
        sql: 'SELECT old_slug, new_slug, event_id FROM event_slug_redirects ORDER BY created_at DESC LIMIT 500;',
      });
      const rawRows = (redRes?.[0]?.results || []).map((r) => ({
        oldSlug: String(r.old_slug || ''),
        newSlug: String(r.new_slug || ''),
        eventId: String(r.event_id || ''),
      }));
      const activeSlugs = new Set(visibleEvents.map((ev) => buildEventSlug(ev)));
      const resolvedRedirects = resolveEventSlugRedirects(rawRows, activeSlugs);
      const prevRed = await readJsonIfExists(DEFAULT_SLUG_REDIRECTS_PATH, null);
      const prevList = Array.isArray(prevRed?.redirects) ? prevRed.redirects : [];
      if (JSON.stringify(prevList) !== JSON.stringify(resolvedRedirects)) {
        const payload = {
          schemaVersion: 1,
          generatedAt: timestampIso,
          count: resolvedRedirects.length,
          redirects: resolvedRedirects,
        };
        await fs.mkdir(path.dirname(DEFAULT_SLUG_REDIRECTS_PATH), { recursive: true });
        await fs.writeFile(
          DEFAULT_SLUG_REDIRECTS_PATH,
          JSON.stringify(payload, null, 2) + '\n',
          'utf8',
        );
        console.log(
          `→ Event-Slug-Redirects aktualisiert: ${path.relative(ROOT_DIR, DEFAULT_SLUG_REDIRECTS_PATH)} (${resolvedRedirects.length} Regeln)`,
        );
      } else {
        console.log(`ℹ Keine Änderungen bei Event-Slug-Redirects (${resolvedRedirects.length} Regeln).`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('no such table')) {
        console.log('ℹ Tabelle event_slug_redirects existiert noch nicht in D1 – Redirect-Export übersprungen.');
      } else {
        console.warn('⚠ Event-Slug-Redirects konnten nicht exportiert werden:', msg);
      }
    }
  }
}

main().catch((err) => {
  console.error('✗ D1-Export fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
