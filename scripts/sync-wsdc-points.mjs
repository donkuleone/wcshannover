#!/usr/bin/env node
/**
 * Synchronisiert verifizierte WSDC-IDs, Punktestände und Turnierhistorien
 * für alle aktiven Pros & Trainer im Pro-Radar (`sugarpush.dance/pros/`)
 * gegen die öffentliche WSDC Points Registry (`points.worldsdc.com/lookup2020/*`).
 *
 * Standardmodus ist immer `--dry-run` (verändert niemals D1!).
 *
 * Aufruf:
 *   node scripts/sync-wsdc-points.mjs --dry-run
 *   node scripts/sync-wsdc-points.mjs --dry-run --limit=20 --delay=200
 *   node scripts/sync-wsdc-points.mjs --dry-run --report-out /tmp/wsdc-dry-run.json --history-out /tmp/wsdc-history.json
 *   node scripts/sync-wsdc-points.mjs --apply
 *
 * Env für --apply (optional auch für D1-Ist-Abgleich):
 *   CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  aggregatePros,
  getProWsdcSearchAliases,
  PRO_VERIFIED_WSDC_IDS,
} from '../src/lib/pros.ts';
import { parseLockedFields } from '../src/lib/proProfiles.ts';
import {
  buildWsdcAutocompleteQueries,
  deriveCuratedWsdcDivision,
  evaluateWsdcAutoMatch,
  findExactWsdcSuggestions,
  normalizeWsdcSearchName,
  parseWsdcLookupResponse,
  wsdcHistoryPayloadEqual,
} from '../src/lib/wsdcPoints.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const EVENTS_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const PRO_PROFILES_PATH = path.join(ROOT_DIR, 'public', 'data', 'pro-profiles.json');
const DEFAULT_HISTORY_OUT = path.join(ROOT_DIR, 'public', 'data', 'pro-wsdc-history.json');

const WSDC_AUTOCOMPLETE_URL = 'https://points.worldsdc.com/lookup2020/autocomplete';
const WSDC_FIND_URL = 'https://points.worldsdc.com/lookup2020/find';
const USER_AGENT = 'SugarPushDance-ProSync/1.0 (+https://sugarpush.dance/pros/)';
const REQUEST_TIMEOUT_MS = 10000;
const MAX_CONSECUTIVE_ERRORS = 5;

function parseArgs(argv) {
  let apply = false;
  let limit = Infinity;
  let delayMs = 350;
  let reportOut = '';
  let historyOut = '';
  let historyOutExplicit = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--apply') apply = true;
    else if (arg === '--dry-run') apply = false;
    else if (arg.startsWith('--limit=')) limit = Math.max(1, Number(arg.slice('--limit='.length)) || Infinity);
    else if (arg.startsWith('--delay=')) delayMs = Math.max(0, Number(arg.slice('--delay='.length)) || 0);
    else if (arg === '--report-out' && argv[i + 1]) reportOut = argv[++i];
    else if (arg.startsWith('--report-out=')) reportOut = arg.slice('--report-out='.length);
    else if (arg === '--history-out' && argv[i + 1]) {
      historyOut = argv[++i];
      historyOutExplicit = true;
    } else if (arg.startsWith('--history-out=')) {
      historyOut = arg.slice('--history-out='.length);
      historyOutExplicit = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/sync-wsdc-points.mjs [--dry-run|--apply] [--limit=N] [--delay=350] [--report-out PATH] [--history-out PATH]',
      );
      process.exit(0);
    }
  }

  if (!historyOut && apply) {
    historyOut = DEFAULT_HISTORY_OUT;
  }

  return { apply, limit, delayMs, reportOut, historyOut, historyOutExplicit };
}

function sleep(ms) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readJsonIfExists(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function d1Query(sql, params = []) {
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  if (!accountId || !apiToken || !databaseId) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID fehlen für --apply.');
  }
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params }),
      signal: AbortSignal.timeout(15000),
    },
  );
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const msg = payload?.errors?.map((e) => e.message).join('; ') || res.statusText;
    throw new Error(`D1 API Fehler (${res.status}): ${msg}`);
  }
  return payload.result?.[0]?.results || [];
}

async function fetchAutocomplete(queryName) {
  const q = normalizeWsdcSearchName(queryName);
  if (q.length < 2) return [];
  const res = await fetch(`${WSDC_AUTOCOMPLETE_URL}?q=${encodeURIComponent(q)}`, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.status === 429 || res.status >= 500) {
    throw new Error(`WSDC Autocomplete HTTP ${res.status}`);
  }
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

async function fetchLookupById(wscid) {
  const res = await fetch(WSDC_FIND_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': USER_AGENT,
    },
    body: `num=${encodeURIComponent(String(wscid))}`,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.status === 429 || res.status >= 500) {
    throw new Error(`WSDC Find HTTP ${res.status}`);
  }
  if (!res.ok) return null;
  return res.json();
}

function isSingleWordName(name) {
  const folded = normalizeWsdcSearchName(name);
  return folded.split(' ').filter(Boolean).length < 2;
}

async function loadTargetPros(apply) {
  const eventsPayload = await readJsonIfExists(EVENTS_PATH, { events: [], todayIso: new Date().toISOString().slice(0, 10) });
  const curatedPayload = await readJsonIfExists(PRO_PROFILES_PATH, { profiles: {} });
  const aggregated = aggregatePros(eventsPayload.events || [], { todayIso: eventsPayload.todayIso });

  const d1RowsBySlug = new Map();
  if (apply) {
    const rows = await d1Query(
      'SELECT slug, name, wsdc_division, wsdc_id, wsdc_match_status, wsdc_candidates_json, wsdc_summary_json, wsdc_synced_at, hide_wsdc_points, is_manual, locked_fields, removed FROM pro_profiles ORDER BY slug ASC;',
    );
    for (const r of rows) d1RowsBySlug.set(String(r.slug), r);
  }

  const targetsBySlug = new Map();

  for (const [slug, prof] of Object.entries(curatedPayload.profiles || {})) {
    targetsBySlug.set(slug, {
      slug,
      name: String(prof?.name || slug).trim(),
      curatedDivision: String(prof?.wsdcDivision || '').trim(),
      d1Row: d1RowsBySlug.get(slug) || null,
    });
  }

  for (const pro of aggregated) {
    if (targetsBySlug.has(pro.slug)) {
      const existing = targetsBySlug.get(pro.slug);
      if (!existing.name && pro.name) existing.name = pro.name;
    } else {
      targetsBySlug.set(pro.slug, {
        slug: pro.slug,
        name: String(pro.name || pro.slug).trim(),
        curatedDivision: '',
        d1Row: d1RowsBySlug.get(pro.slug) || null,
      });
    }
  }

  if (apply) {
    for (const [slug, row] of d1RowsBySlug.entries()) {
      if (!targetsBySlug.has(slug)) {
        targetsBySlug.set(slug, {
          slug,
          name: String(row.name || slug).trim(),
          curatedDivision: String(row.wsdc_division || '').trim(),
          d1Row: row,
        });
      }
    }
  }

  return [...targetsBySlug.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const syncedAt = new Date().toISOString();
  const modeLabel = args.apply ? 'APPLY (D1 + History JSON)' : 'DRY-RUN (unverbindlich)';
  console.log(`▶ WSDC-Punkte-Sync gestartet — Modus: ${modeLabel}, Pause: ${args.delayMs} ms`);

  const allTargets = await loadTargetPros(args.apply);
  const targets = Number.isFinite(args.limit) ? allTargets.slice(0, args.limit) : allTargets;

  const stats = {
    total: targets.length,
    autoVerified: 0,
    manualRefreshed: 0,
    ambiguous: 0,
    ambiguousByReason: {
      partial_name_match: 0,
      below_auto_match_threshold: 0,
      multiple_exact_matches: 0,
    },
    notFound: 0,
    skippedSingleName: 0,
    skippedTombstone: 0,
    skippedNoWsdcFlag: 0,
    errors: 0,
    d1Updates: 0,
    d1Inserts: 0,
  };

  const reportItems = [];
  const mergedEvents = {};
  const mergedPros = {};
  let consecutiveErrors = 0;

  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    const row = t.d1Row;

    if (row && Number(row.removed) === 1) {
      stats.skippedTombstone++;
      continue;
    }

    if (row && row.wsdc_id === 0) {
      stats.skippedNoWsdcFlag++;
      continue;
    }

    const d1Id = row && Number(row.wsdc_id) > 0 ? Math.trunc(Number(row.wsdc_id)) : null;
    const overrideId = !d1Id && PRO_VERIFIED_WSDC_IDS[t.slug] > 0 ? PRO_VERIFIED_WSDC_IDS[t.slug] : null;
    const existingId = d1Id || overrideId;

    if (!existingId && isSingleWordName(t.name)) {
      stats.skippedSingleName++;
      reportItems.push({ slug: t.slug, name: t.name, status: 'skipped_single_name' });
      continue;
    }

    try {
      if (existingId) {
        const rawFind = await fetchLookupById(existingId);
        const parsed = parseWsdcLookupResponse(rawFind, syncedAt);
        consecutiveErrors = 0;
        if (!parsed) {
          stats.errors++;
          reportItems.push({ slug: t.slug, name: t.name, wscid: existingId, status: 'parse_error' });
        } else {
          if (row?.wsdc_match_status === 'manual') stats.manualRefreshed++;
          else stats.autoVerified++;

          const hide = row && Number(row.hide_wsdc_points) === 1;
          if (!hide) {
            Object.assign(mergedEvents, parsed.events);
            mergedPros[t.slug] = { id: parsed.summary.wsdcId, rows: parsed.rows };
          }

          reportItems.push({
            slug: t.slug,
            name: t.name,
            wscid: parsed.summary.wsdcId,
            status: row?.wsdc_match_status === 'manual' ? 'manual_refreshed' : 'auto_verified',
            primary: `${parsed.summary.primaryRole}:${parsed.summary.primary.highestDivision || parsed.summary.primary.required}:${parsed.summary.primary.highestPoints}`,
            secondary: parsed.summary.secondary
              ? `${parsed.summary.secondary.role}:${parsed.summary.secondary.highestDivision || parsed.summary.secondary.required}:${parsed.summary.secondary.highestPoints}`
              : null,
            rows: parsed.rows.length,
          });

          if (args.apply) {
            await persistVerified(t, parsed.summary, syncedAt, row?.wsdc_match_status === 'manual' ? 'manual' : 'auto_verified', stats);
          }
        }
      } else {
        const aliases = getProWsdcSearchAliases(t.slug, t.name);
        const queries = buildWsdcAutocompleteQueries(aliases).slice(0, 6);
        const suggestionMap = new Map();
        for (const queryVariant of queries) {
          const list = await fetchAutocomplete(queryVariant);
          for (const item of list) {
            const id = Number(item?.wscid);
            if (Number.isFinite(id) && id > 0 && !suggestionMap.has(Math.trunc(id))) {
              suggestionMap.set(Math.trunc(id), { wscid: Math.trunc(id), name: String(item?.name || '').trim() });
            }
          }
          const exactNow = findExactWsdcSuggestions([...suggestionMap.values()], t.name, aliases);
          if (exactNow.length >= 1) break;
          if (args.delayMs > 0 && queries.length > 1) await sleep(Math.min(120, args.delayMs));
        }

        const suggestions = [...suggestionMap.values()];
        const exactMatches = findExactWsdcSuggestions(suggestions, t.name, aliases);

        const fetchedById = {};
        let parsedSingle = null;
        if (exactMatches.length === 1) {
          const candidateId = exactMatches[0].wscid;
          const rawFind = await fetchLookupById(candidateId);
          parsedSingle = parseWsdcLookupResponse(rawFind, syncedAt);
          if (parsedSingle) fetchedById[candidateId] = parsedSingle.summary;
        }

        consecutiveErrors = 0;

        const decision = evaluateWsdcAutoMatch({
          queryName: t.name,
          aliasNames: aliases,
          curatedDivision: t.curatedDivision,
          suggestions,
          fetchedById,
        });

        if (decision.status === 'auto_verified' && parsedSingle) {
          stats.autoVerified++;
          Object.assign(mergedEvents, parsedSingle.events);
          mergedPros[t.slug] = { id: parsedSingle.summary.wsdcId, rows: parsedSingle.rows };
          reportItems.push({
            slug: t.slug,
            name: t.name,
            wscid: decision.wscid,
            status: 'auto_verified',
            primary: `${decision.summary.primaryRole}:${decision.summary.primary.highestDivision || decision.summary.primary.required}:${decision.summary.primary.highestPoints}`,
            secondary: decision.summary.secondary
              ? `${decision.summary.secondary.role}:${decision.summary.secondary.highestDivision || decision.summary.secondary.required}:${decision.summary.secondary.highestPoints}`
              : null,
            rows: parsedSingle.rows.length,
          });
          if (args.apply) {
            await persistVerified(t, decision.summary, syncedAt, 'auto_verified', stats);
          }
        } else if (decision.status === 'ambiguous') {
          stats.ambiguous++;
          stats.ambiguousByReason[decision.reason] = (stats.ambiguousByReason[decision.reason] || 0) + 1;
          reportItems.push({
            slug: t.slug,
            name: t.name,
            status: 'ambiguous',
            reason: decision.reason,
            candidates: decision.candidates,
          });
          if (args.apply) {
            await persistStatus(t, 'ambiguous', decision.candidates, syncedAt, stats);
          }
        } else {
          stats.notFound++;
          reportItems.push({ slug: t.slug, name: t.name, status: 'not_found' });
          if (args.apply) {
            await persistStatus(t, 'not_found', [], syncedAt, stats);
          }
        }
      }
    } catch (err) {
      stats.errors++;
      consecutiveErrors++;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`⚠ [${t.slug}] Fehler (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}): ${msg}`);
      reportItems.push({ slug: t.slug, name: t.name, status: 'error', error: msg });
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        console.error(`✗ Abbruch nach ${MAX_CONSECUTIVE_ERRORS} aufeinanderfolgenden Fehlern — bestehende Daten bleiben unberührt.`);
        break;
      }
    }

    if ((i + 1) % 25 === 0 || i + 1 === targets.length) {
      console.log(`  … ${i + 1}/${targets.length} verarbeitet (verified=${stats.autoVerified + stats.manualRefreshed}, ambiguous=${stats.ambiguous}, notFound=${stats.notFound})`);
    }
    if (args.delayMs > 0 && i + 1 < targets.length) {
      await sleep(args.delayMs);
    }
  }

  // Deterministisch sortiertes History-Payload bauen
  const sortedEvents = {};
  for (const key of Object.keys(mergedEvents).sort((a, b) => Number(a) - Number(b))) {
    sortedEvents[key] = mergedEvents[key];
  }
  const sortedPros = {};
  for (const key of Object.keys(mergedPros).sort((a, b) => a.localeCompare(b))) {
    sortedPros[key] = mergedPros[key];
  }
  const historyPayload = {
    generatedAt: syncedAt,
    events: sortedEvents,
    pros: sortedPros,
  };

  if (args.historyOut && (args.apply || args.historyOutExplicit)) {
    const prev = await readJsonIfExists(args.historyOut, null);
    if (wsdcHistoryPayloadEqual(prev, historyPayload)) {
      console.log(`ℹ Keine Änderungen in ${path.relative(ROOT_DIR, args.historyOut)}.`);
    } else {
      await fs.mkdir(path.dirname(args.historyOut), { recursive: true });
      await fs.writeFile(args.historyOut, JSON.stringify(historyPayload) + '\n', 'utf8');
      const rawBytes = Buffer.byteLength(JSON.stringify(historyPayload) + '\n', 'utf8');
      console.log(`→ History JSON geschrieben: ${args.historyOut} (${(rawBytes / 1024).toFixed(1)} KB, ${Object.keys(sortedPros).length} Pros, ${Object.keys(sortedEvents).length} Events)`);
    }
  }

  const summary = {
    generatedAt: syncedAt,
    mode: args.apply ? 'apply' : 'dry-run',
    stats,
    historyStats: {
      prosCount: Object.keys(sortedPros).length,
      eventsCount: Object.keys(sortedEvents).length,
    },
    items: reportItems,
  };

  if (args.reportOut) {
    await fs.mkdir(path.dirname(args.reportOut), { recursive: true });
    await fs.writeFile(args.reportOut, JSON.stringify(summary, null, 2) + '\n', 'utf8');
    console.log(`→ Report geschrieben: ${args.reportOut}`);
  }

  console.log('\n✓ Zusammenfassung:', JSON.stringify(stats, null, 2));
}

function summaryComparable(rawJson) {
  if (!rawJson) return '';
  try {
    const obj = JSON.parse(rawJson);
    delete obj.syncedAt;
    return JSON.stringify(obj);
  } catch {
    return String(rawJson);
  }
}

async function persistVerified(target, summary, syncedAt, status, stats) {
  const row = target.d1Row;
  const summaryJson = JSON.stringify(summary);
  const derivedDiv = deriveCuratedWsdcDivision(summary);

  if (row) {
    const locked = new Set(parseLockedFields(row.locked_fields));
    const canUpdateDiv = Number(row.is_manual) !== 1 && !locked.has('wsdcDivision') && derivedDiv && derivedDiv !== String(row.wsdc_division || '');
    const unchanged =
      Number(row.wsdc_id) === summary.wsdcId &&
      String(row.wsdc_match_status || '') === status &&
      summaryComparable(row.wsdc_summary_json) === summaryComparable(summaryJson) &&
      !canUpdateDiv;

    if (unchanged) return;

    if (canUpdateDiv) {
      await d1Query(
        'UPDATE pro_profiles SET wsdc_id = ?, wsdc_match_status = ?, wsdc_candidates_json = ?, wsdc_summary_json = ?, wsdc_synced_at = ?, wsdc_division = ? WHERE slug = ?;',
        [summary.wsdcId, status, '[]', summaryJson, syncedAt, derivedDiv, target.slug],
      );
    } else {
      await d1Query(
        'UPDATE pro_profiles SET wsdc_id = ?, wsdc_match_status = ?, wsdc_candidates_json = ?, wsdc_summary_json = ?, wsdc_synced_at = ? WHERE slug = ?;',
        [summary.wsdcId, status, '[]', summaryJson, syncedAt, target.slug],
      );
    }
    stats.d1Updates++;
  } else {
    // Minimales Stub-Profil ohne kuratierte Bio (gemäß WSDC-E7)
    await d1Query(
      `INSERT INTO pro_profiles (slug, name, wsdc_division, wsdc_id, wsdc_match_status, wsdc_candidates_json, wsdc_summary_json, wsdc_synced_at, is_manual, locked_fields, removed)
       VALUES (?, ?, ?, ?, ?, '[]', ?, ?, 0, '', 0);`,
      [target.slug, target.name, derivedDiv, summary.wsdcId, status, summaryJson, syncedAt],
    );
    stats.d1Inserts++;
  }
}

async function persistStatus(target, status, candidates, syncedAt, stats) {
  const row = target.d1Row;
  const candJson = JSON.stringify(candidates || []);
  if (row) {
    if (String(row.wsdc_match_status || '') === status && String(row.wsdc_candidates_json || '[]') === candJson) {
      return;
    }
    await d1Query(
      'UPDATE pro_profiles SET wsdc_match_status = ?, wsdc_candidates_json = ?, wsdc_synced_at = ? WHERE slug = ?;',
      [status, candJson, syncedAt, target.slug],
    );
    stats.d1Updates++;
  } else {
    await d1Query(
      `INSERT INTO pro_profiles (slug, name, wsdc_match_status, wsdc_candidates_json, wsdc_synced_at, is_manual, locked_fields, removed)
       VALUES (?, ?, ?, ?, ?, 0, '', 0);`,
      [target.slug, target.name, status, candJson, syncedAt],
    );
    stats.d1Inserts++;
  }
}

main().catch((err) => {
  console.error('✗ WSDC-Punkte-Sync fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
