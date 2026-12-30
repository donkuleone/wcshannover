#!/usr/bin/env node
/**
 * Initialisiert bzw. befüllt die entkoppelte Staging-D1-Datenbank (`sugarpush-events-preview`).
 *
 * - Wendet `db/schema.sql` und alle noch offenen Migrationen aus `db/migrations/*.sql` an
 *   und vermerkt sie in `_migrations`, sodass künftige CI-Läufe nur neue Migrationen fahren.
 * - Spiegelt ausschließlich öffentliche Events aus `public/data/events.json` (keine Meldungen,
 *   keine Tokens, keine E-Mail-Adressen, keine Pinnwand-Einträge).
 * - Sicherheitsnetz: verlangt explizit `CLOUDFLARE_D1_PREVIEW_DATABASE_ID` und bricht ab, falls
 *   sie mit `CLOUDFLARE_D1_DATABASE_ID` (Produktion) übereinstimmt.
 *
 * Aufruf:
 *   node scripts/seed-preview-d1.mjs [--dry-run] [--schema-only] [--reset-events] [--include-live-board]
 *
 * Env:
 *   CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN (D1 Edit), CLOUDFLARE_D1_PREVIEW_DATABASE_ID
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCHEMA_FILE = path.join(ROOT, 'db', 'schema.sql');
const MIGRATIONS_DIR = path.join(ROOT, 'db', 'migrations');
const EVENTS_FILE = path.join(ROOT, 'public', 'data', 'events.json');

const dryRun = process.argv.includes('--dry-run');
const schemaOnly = process.argv.includes('--schema-only');
const resetEvents = process.argv.includes('--reset-events');
const includeLiveBoard = process.argv.includes('--include-live-board');

const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
const previewDbId = String(process.env.CLOUDFLARE_D1_PREVIEW_DATABASE_ID || '').trim();
const prodDbId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();

const EVENT_COLUMNS = [
  'id',
  'status',
  'datum',
  'end_datum',
  'uhrzeit',
  'titel',
  'kategorie',
  'region',
  'region_label',
  'distance_km',
  'country_code',
  'ort',
  'veranstalter',
  'preis',
  'quelle',
  'beschreibung',
  'hinzugefuegt_am',
  'wsdc',
  'pro',
  'inkl_party',
  'parent_id',
  'mitgliedschaft',
  'mitgliedschaft_quelle',
  'hotel_url',
  'trainer',
  'ticket_status',
  'video_url',
  'anmeldung_modus',
  'location_details',
  'highlight',
  'website',
  'anmeldung',
  'wiederholung',
  'lat',
  'lng',
  'coord_source',
  'hero',
  'course_weekday',
  'course_start_time',
  'course_end_time',
  'course_level',
  'course_format',
  'course_entry',
  'course_partner',
  'course_language',
  'last_verified_at',
  'verify_status',
  'source_lang',
  'slug',
];

function splitStatements(sqlText) {
  const withoutComments = sqlText
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  return withoutComments
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function isIgnorableSchemaError(message) {
  const lower = String(message || '').toLowerCase();
  return lower.includes('duplicate column name') || lower.includes('already exists');
}

function text(value) {
  return value == null ? '' : String(value).trim();
}

function numOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function mapEventToParams(ev) {
  return [
    text(ev.id),
    text(ev.status) || 'aktiv',
    text(ev.datum),
    text(ev.endDatum),
    text(ev.uhrzeit),
    text(ev.titel),
    text(ev.kategorie) || 'sonstiges',
    text(ev.region),
    text(ev.regionLabel),
    numOrNull(ev.distanceKm),
    text(ev.countryCode).toUpperCase(),
    text(ev.ort),
    text(ev.veranstalter),
    text(ev.preis),
    text(ev.quelle),
    text(ev.beschreibung),
    text(ev.hinzugefuegt_am),
    ev.wsdc ? 1 : 0,
    ev.pro && !ev.wsdc ? 1 : 0,
    text(ev.inklParty),
    text(ev.parentId),
    text(ev.mitgliedschaft),
    text(ev.mitgliedschaftQuelle),
    text(ev.hotelUrl),
    text(ev.trainer),
    text(ev.ticketStatus),
    text(ev.videoUrl),
    text(ev.anmeldungModus),
    text(ev.locationDetails),
    text(ev.highlight),
    text(ev.website),
    text(ev.anmeldung),
    text(ev.wiederholung),
    numOrNull(ev.lat),
    numOrNull(ev.lng),
    text(ev.coordSource),
    ev.hero ? 1 : 0,
    text(ev.courseWeekday),
    text(ev.courseStartTime),
    text(ev.courseEndTime),
    text(ev.courseLevel),
    text(ev.courseFormat),
    text(ev.courseEntry),
    text(ev.coursePartner),
    text(ev.courseLanguage),
    text(ev.lastVerifiedAt),
    text(ev.verifyStatus),
    text(ev.sourceLang).toLowerCase(),
    text(ev.slug).toLowerCase(),
  ];
}

async function query(sql, params = []) {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${previewDbId}/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params }),
    },
  );
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const msg = payload?.errors?.map((e) => e.message).join('; ') || res.statusText;
    throw new Error(`D1 API Fehler (${res.status}): ${msg}`);
  }
  return payload.result?.[0]?.results || [];
}

async function applySchemaAndMigrations() {
  const schemaStatements = splitStatements(await fs.readFile(SCHEMA_FILE, 'utf8'));
  console.log(`→ Schema: ${schemaStatements.length} Statements${dryRun ? ' (Dry-Run)' : ''}`);
  if (!dryRun) {
    for (const stmt of schemaStatements) {
      await query(`${stmt};`);
    }
    const baselineRateLimit = splitStatements(
      await fs.readFile(path.join(MIGRATIONS_DIR, '002_extract_rate_limits.sql'), 'utf8'),
    );
    for (const stmt of baselineRateLimit) {
      await query(`${stmt};`);
    }
    await query(
      "CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')));",
    );
  }

  const migrationFiles = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  const done = dryRun
    ? new Set()
    : new Set((await query('SELECT name FROM _migrations;')).map((r) => r.name));

  let appliedCount = 0;
  for (const file of migrationFiles) {
    if (done.has(file)) continue;
    const statements = splitStatements(await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8'));
    console.log(`→ Migration ${file}: ${statements.length} Statements${dryRun ? ' (Dry-Run)' : ''}`);
    if (dryRun) {
      appliedCount++;
      continue;
    }
    for (const stmt of statements) {
      try {
        await query(`${stmt};`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (isIgnorableSchemaError(msg)) {
          console.log(`  • übersprungen (bereits vorhanden): ${msg}`);
          continue;
        }
        throw err;
      }
    }
    await query('INSERT OR IGNORE INTO _migrations (name) VALUES (?);', [file]);
    appliedCount++;
  }
  console.log(`✓ Schema & Migrationen bereit (${appliedCount} neu/geprüft).`);
}

async function seedPublicEvents() {
  const raw = JSON.parse(await fs.readFile(EVENTS_FILE, 'utf8'));
  const baseEvents = Array.isArray(raw) ? raw : Array.isArray(raw?.events) ? raw.events : [];
  const coursesFile = path.join(path.dirname(EVENTS_FILE), 'courses.json');
  let courseEvents = [];
  try {
    const rawCourses = JSON.parse(await fs.readFile(coursesFile, 'utf8'));
    courseEvents = Array.isArray(rawCourses)
      ? rawCourses
      : Array.isArray(rawCourses?.events)
        ? rawCourses.events
        : [];
  } catch {
    courseEvents = [];
  }
  const seenIds = new Set(baseEvents.map((ev) => text(ev?.id)));
  const events = [...baseEvents, ...courseEvents.filter((ev) => !seenIds.has(text(ev?.id)))];
  const validEvents = events.filter((ev) => text(ev?.id) && text(ev?.titel));
  console.log(
    `→ Events aus events.json + courses.json: ${validEvents.length}${dryRun ? ' (Dry-Run)' : ''}`,
  );
  if (dryRun) return;

  if (resetEvents) {
    console.log('→ --reset-events: Tabelle events wird geleert.');
    await query('DELETE FROM events;');
  }

  const placeholders = EVENT_COLUMNS.map(() => '?').join(', ');
  const sql = `INSERT OR REPLACE INTO events (${EVENT_COLUMNS.join(', ')}) VALUES (${placeholders});`;

  const CONCURRENCY = 6;
  let inserted = 0;
  for (let i = 0; i < validEvents.length; i += CONCURRENCY) {
    const chunk = validEvents.slice(i, i + CONCURRENCY);
    await Promise.all(chunk.map((ev) => query(sql, mapEventToParams(ev))));
    inserted += chunk.length;
    if (inserted % 150 === 0 || inserted === validEvents.length) {
      console.log(`  • ${inserted}/${validEvents.length} Events geschrieben`);
    }
  }

  const nowIso = new Date().toISOString();
  await query(
    `INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('last_preview_seed', ?, ?);`,
    [nowIso, nowIso],
  );
  await query(
    `INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('event_count', ?, ?);`,
    [String(validEvents.length), nowIso],
  );
  console.log(`✓ ${validEvents.length} öffentliche Events in Preview-D1 geseedet.`);
}

async function seedLiveBoardPosts() {
  const apiUrl = 'https://sugarpush.dance/api/board?all=1';
  console.log(`→ Lade öffentliche Live-Pinnwand-Einträge von ${apiUrl} ...`);
  const res = await fetch(apiUrl);
  if (!res.ok) {
    throw new Error(`Live-Board-API Fehler (${res.status}): ${res.statusText}`);
  }
  const payload = await res.json();
  const posts = Array.isArray(payload?.posts) ? payload.posts : [];
  console.log(`→ Gefundene aktive Live-Pinnwand-Einträge: ${posts.length}${dryRun ? ' (Dry-Run)' : ''}`);
  if (dryRun || posts.length === 0) return;

  const cols = [
    'id',
    'event_id',
    'board_type',
    'direction',
    'ticket_kind',
    'role',
    'level',
    'pairup_purposes',
    'price',
    'note',
    'display_name',
    'summary_variant',
    'email',
    'email_normalized',
    'locale',
    'status',
    'confirm_token_hash',
    'manage_token_hash',
    'event_end_date',
    'created_at',
    'updated_at',
    'confirmed_at',
  ];
  const placeholders = cols.map(() => '?').join(', ');
  const sql = `INSERT OR REPLACE INTO board_posts (${cols.join(', ')}) VALUES (${placeholders});`;

  const nowIso = new Date().toISOString();
  for (const p of posts) {
    const id = text(p.id);
    const eventId = text(p.eventId);
    const boardType = p.boardType === 'ticket' ? 'ticket' : 'pairup';
    const direction = p.direction === 'seek' ? 'seek' : 'offer';
    if (!id || !eventId) continue;

    const purposes = Array.isArray(p.pairupPurposes)
      ? p.pairupPurposes.filter(Boolean).join(',')
      : '';
    const summaryVariant =
      typeof p.summaryVariant === 'number' && Number.isFinite(p.summaryVariant)
        ? Math.trunc(p.summaryVariant)
        : null;
    const createdAt = text(p.createdAt) || nowIso;

    await query(sql, [
      id,
      eventId,
      boardType,
      direction,
      text(p.ticketKind),
      text(p.role),
      text(p.level),
      purposes,
      text(p.price),
      '',
      text(p.displayName) || 'Preview Test',
      summaryVariant,
      'preview-test@invalid.local',
      'preview-test@invalid.local',
      'en',
      'active',
      null,
      null,
      text(p.eventEndDate),
      createdAt,
      nowIso,
      createdAt,
    ]);
  }
  await query(
    `INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('last_preview_board_seed', ?, ?);`,
    [nowIso, nowIso],
  );
  console.log(`✓ ${posts.length} öffentliche Pinnwand-Einträge (ohne E-Mails/Tokens) in Preview-D1 geseedet.`);
}

async function main() {
  if (!accountId || !apiToken || !previewDbId) {
    throw new Error(
      'CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_PREVIEW_DATABASE_ID fehlen.',
    );
  }
  if (prodDbId && previewDbId === prodDbId) {
    throw new Error(
      'Abbruch: CLOUDFLARE_D1_PREVIEW_DATABASE_ID entspricht CLOUDFLARE_D1_DATABASE_ID (Produktion)!',
    );
  }

  await applySchemaAndMigrations();
  if (!schemaOnly) {
    await seedPublicEvents();
  }
  if (includeLiveBoard) {
    await seedLiveBoardPosts();
  }
  console.log('✓ Preview-D1 Seed abgeschlossen.');
}

main().catch((err) => {
  console.error('✗ Preview-D1 Seed fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
