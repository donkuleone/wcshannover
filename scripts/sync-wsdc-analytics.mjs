#!/usr/bin/env node
/**
 * Synchronisiert den 100 % anonymen WSDC-Community-Analytics-Snapshot
 * (`wcs-private/wsdc-analytics/snapshot.json.gz` + `state.json`) über die
 * Cloudflare REST API (0 neue GitHub Secrets, 0 extra npm-Pakete, 0 D1-Reads/Writes).
 *
 * Wichtige Invarianten:
 * - Null-Namen-Regel: `dancer_first`, `dancer_last`, `registryName` verlassen nie den RAM.
 * - `assertSnapshotHasNoNames()` läuft zwingend vor jedem Speichern.
 * - Checkpoints alle `--checkpoint-every` IDs (Snapshot ZUERST, State ZULETZT).
 * - Harter Stopp bei HTTP 429 / 403 oder >= 10 konsekutiven Fehlern.
 *
 * Beispiele:
 *   node scripts/sync-wsdc-analytics.mjs --dry-run --batch=20
 *   node scripts/sync-wsdc-analytics.mjs --check-r2
 *   node scripts/sync-wsdc-analytics.mjs --apply --local-dir /tmp/wsdc --mode=backfill --batch=20
 *   node scripts/sync-wsdc-analytics.mjs --apply --mode=auto --batch=2500 --concurrency=3 --delay-ms=200
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  assertSnapshotHasNoNames,
  computeSafeContiguousCursor,
  createEmptySnapshot,
  createInitialState,
  extractAnonymousDancerRecord,
  planRollingIds,
} from '../src/lib/wsdcAnalytics.ts';

const WSDC_FIND_URL = 'https://points.worldsdc.com/lookup2020/find';
const USER_AGENT = 'SugarPush-Community-Analytics/1.0 (+https://sugarpush.dance)';
const DEFAULT_BUCKET = process.env.WSDC_ANALYTICS_R2_BUCKET || 'wcs-private';
const SNAPSHOT_KEY = 'wsdc-analytics/snapshot.json.gz';
const STATE_KEY = 'wsdc-analytics/state.json';
const REQUEST_TIMEOUT_MS = 10000;
const R2_TIMEOUT_MS = 30000;
const BACKFILL_TAIL_STOP_MIN_ID = 28500;
const BACKFILL_TAIL_CONSECUTIVE_MISSING = 80;
const NEW_IDS_CONSECUTIVE_MISSING = 25;
const MAX_CONSECUTIVE_ERRORS = 10;

function parseArgs(argv) {
  let apply = false;
  let checkR2 = false;
  let localDir = '';
  let mode = 'auto';
  let batch = 2500;
  let concurrency = 3;
  let delayMs = 200;
  let checkpointEvery = 1000;
  let maxMinutes = 45;
  let bucket = DEFAULT_BUCKET;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--apply') apply = true;
    else if (arg === '--dry-run') apply = false;
    else if (arg === '--check-r2') checkR2 = true;
    else if (arg === '--local-dir' && argv[i + 1]) localDir = argv[++i];
    else if (arg.startsWith('--local-dir=')) localDir = arg.slice('--local-dir='.length);
    else if (arg.startsWith('--mode=')) mode = arg.slice('--mode='.length).trim().toLowerCase();
    else if (arg === '--mode' && argv[i + 1]) mode = argv[++i].trim().toLowerCase();
    else if (arg.startsWith('--batch=')) batch = Math.max(1, Number(arg.slice('--batch='.length)) || 2500);
    else if (arg.startsWith('--concurrency=')) {
      concurrency = Math.min(6, Math.max(1, Number(arg.slice('--concurrency='.length)) || 3));
    } else if (arg.startsWith('--delay-ms=')) {
      delayMs = Math.max(50, Number(arg.slice('--delay-ms='.length)) || 200);
    } else if (arg.startsWith('--checkpoint-every=')) {
      checkpointEvery = Math.max(50, Number(arg.slice('--checkpoint-every='.length)) || 1000);
    } else if (arg.startsWith('--max-minutes=')) {
      maxMinutes = Math.max(1, Number(arg.slice('--max-minutes='.length)) || 45);
    } else if (arg.startsWith('--bucket=')) {
      bucket = arg.slice('--bucket='.length).trim() || DEFAULT_BUCKET;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        [
          'Usage: node scripts/sync-wsdc-analytics.mjs [options]',
          '  --dry-run | --apply        (default: --dry-run)',
          '  --check-r2                 Verify/auto-create private R2 bucket & print state',
          '  --local-dir <path>         Use local directory instead of Cloudflare R2',
          '  --mode=auto|backfill|rolling|new-ids',
          '  --batch=2500               Max IDs to check in this run',
          '  --concurrency=3            Parallel workers (clamped 1..6)',
          '  --delay-ms=200             Per-worker polite delay in ms (min 50)',
          '  --checkpoint-every=1000    Flush snapshot + state every N IDs',
          '  --max-minutes=45           Clean time budget before timeout',
          '  --bucket=wcs-private       Target private R2 bucket name',
        ].join('\n'),
      );
      process.exit(0);
    }
  }

  return { apply, checkR2, localDir, mode, batch, concurrency, delayMs, checkpointEvery, maxMinutes, bucket };
}

function sleep(ms) {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

function encodeR2Key(key) {
  return String(key)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function getCloudflareCredentials() {
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
  if (!accountId || !apiToken) {
    throw new Error(
      'CLOUDFLARE_ACCOUNT_ID oder CLOUDFLARE_API_TOKEN fehlen. Für lokale Tests `--local-dir <pfad>` nutzen.',
    );
  }
  return { accountId, apiToken };
}

async function ensureR2Bucket(accountId, apiToken, bucket) {
  const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets`;
  const getRes = await fetch(`${baseUrl}/${encodeURIComponent(bucket)}`, {
    headers: { Authorization: `Bearer ${apiToken}` },
    signal: AbortSignal.timeout(R2_TIMEOUT_MS),
  });

  if (getRes.ok) {
    return { created: false };
  }
  if (getRes.status === 401 || getRes.status === 403) {
    const body = await getRes.text().catch(() => '');
    throw new Error(
      `R2 API Zugriff verweigert (HTTP ${getRes.status}). Bitte im Cloudflare Dashboard beim bestehenden CLOUDFLARE_API_TOKEN prüfen, ob "Account -> Workers R2 Storage: Edit" aktiv ist. Details: ${body.slice(0, 300)}`,
    );
  }
  if (getRes.status !== 404) {
    const body = await getRes.text().catch(() => '');
    throw new Error(`R2 Bucket-Prüfung fehlgeschlagen (HTTP ${getRes.status}): ${body.slice(0, 300)}`);
  }

  console.log(`Bucket "${bucket}" existiert noch nicht — lege ihn privat in WEUR an...`);
  const createRes = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: bucket, locationHint: 'weur' }),
    signal: AbortSignal.timeout(R2_TIMEOUT_MS),
  });
  if (createRes.ok || createRes.status === 409) {
    console.log(`✓ Privater R2-Bucket "${bucket}" (WEUR) ist bereit.`);
    return { created: createRes.ok };
  }
  const body = await createRes.text().catch(() => '');
  throw new Error(
    `R2 Bucket-Erstellung fehlgeschlagen (HTTP ${createRes.status}). Bitte Token-Recht "Account -> Workers R2 Storage: Edit" prüfen. Details: ${body.slice(0, 300)}`,
  );
}

async function r2GetBuffer(accountId, apiToken, bucket, key) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${encodeURIComponent(bucket)}/objects/${encodeR2Key(key)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiToken}` },
    signal: AbortSignal.timeout(R2_TIMEOUT_MS),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`R2 GET "${key}" fehlgeschlagen (HTTP ${res.status}): ${body.slice(0, 300)}`);
  }
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}

async function r2PutBuffer(accountId, apiToken, bucket, key, buffer, contentType) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${encodeURIComponent(bucket)}/objects/${encodeR2Key(key)}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': contentType,
    },
    body: buffer,
    signal: AbortSignal.timeout(R2_TIMEOUT_MS),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`R2 PUT "${key}" fehlgeschlagen (HTTP ${res.status}): ${body.slice(0, 300)}`);
  }
}

function createStorage(opts) {
  if (opts.localDir) {
    const resolved = path.resolve(opts.localDir);
    return {
      label: `local:${resolved}`,
      async init() {
        await fs.mkdir(resolved, { recursive: true });
      },
      async getBuffer(key) {
        const filePath = path.join(resolved, path.basename(key));
        try {
          return await fs.readFile(filePath);
        } catch (err) {
          if (err && err.code === 'ENOENT') return null;
          throw err;
        }
      },
      async putBuffer(key, buffer) {
        const filePath = path.join(resolved, path.basename(key));
        await fs.mkdir(resolved, { recursive: true });
        await fs.writeFile(filePath, buffer);
      },
    };
  }

  const { accountId, apiToken } = getCloudflareCredentials();
  return {
    label: `r2:${opts.bucket}`,
    async init() {
      await ensureR2Bucket(accountId, apiToken, opts.bucket);
    },
    async getBuffer(key) {
      return r2GetBuffer(accountId, apiToken, opts.bucket, key);
    },
    async putBuffer(key, buffer, contentType) {
      return r2PutBuffer(accountId, apiToken, opts.bucket, key, buffer, contentType);
    },
  };
}

async function loadSnapshotAndState(storage) {
  const [snapBuf, stateBuf] = await Promise.all([
    storage.getBuffer(SNAPSHOT_KEY),
    storage.getBuffer(STATE_KEY),
  ]);

  let snapshot = createEmptySnapshot();
  if (snapBuf) {
    try {
      const jsonStr = gunzipSync(snapBuf).toString('utf8');
      const parsed = JSON.parse(jsonStr);
      if (parsed && typeof parsed === 'object' && parsed.dancers && parsed.events) {
        snapshot = parsed;
      }
    } catch (err) {
      throw new Error(`Snapshot konnte nicht entpackt/geparst werden: ${err.message}`);
    }
  }

  let state = createInitialState();
  if (stateBuf) {
    try {
      const parsed = JSON.parse(stateBuf.toString('utf8'));
      if (parsed && typeof parsed === 'object') {
        state = { ...createInitialState(), ...parsed };
      }
    } catch (err) {
      throw new Error(`State-JSON konnte nicht geparst werden: ${err.message}`);
    }
  }

  return { snapshot, state, snapshotBytes: snapBuf ? snapBuf.length : 0 };
}

async function persistCheckpoint(storage, snapshot, state) {
  // Harter Datenschutz-Gate vor JEDEM Schreibvorgang
  assertSnapshotHasNoNames(snapshot);

  const dancerCount = Object.keys(snapshot.dancers).length;
  snapshot.generatedAt = new Date().toISOString();
  snapshot.maxId = state.maxKnownId;
  snapshot.dancerCount = dancerCount;

  const snapGz = gzipSync(Buffer.from(JSON.stringify(snapshot), 'utf8'), { level: 9 });
  const stateBuf = Buffer.from(JSON.stringify(state, null, 2), 'utf8');

  // Reihenfolge ist verbindlich: Snapshot ZUERST, State ZULETZT.
  await storage.putBuffer(SNAPSHOT_KEY, snapGz, 'application/gzip');
  await storage.putBuffer(STATE_KEY, stateBuf, 'application/json; charset=utf-8');
  return snapGz.length;
}

async function fetchWsdcById(wsdcId) {
  try {
    const res = await fetch(WSDC_FIND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': USER_AGENT,
      },
      body: `num=${encodeURIComponent(String(wsdcId))}`,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (res.status === 429 || res.status === 403) {
      return { status: 'rate_limit', httpStatus: res.status };
    }
    if (res.status >= 500) {
      return { status: 'error', httpStatus: res.status };
    }
    if (!res.ok) {
      return { status: 'missing', httpStatus: res.status };
    }
    const json = await res.json().catch(() => null);
    const extracted = extractAnonymousDancerRecord(json);
    if (!extracted) {
      return { status: 'missing', httpStatus: res.status };
    }
    return { status: 'found', extracted };
  } catch {
    return { status: 'error', httpStatus: 0 };
  }
}

async function runWorkerPool(ids, { concurrency, delayMs, deadlineMs, onResult }) {
  let nextIdx = 0;
  let stop = false;
  let rateLimited = false;
  let consecutiveErrors = 0;
  let timedOut = false;

  async function worker() {
    while (!stop) {
      if (Date.now() >= deadlineMs) {
        timedOut = true;
        stop = true;
        break;
      }
      const idx = nextIdx++;
      if (idx >= ids.length) break;

      const id = ids[idx];
      const result = await fetchWsdcById(id);

      if (result.status === 'rate_limit') {
        rateLimited = true;
        stop = true;
        onResult(id, result);
        break;
      }
      if (result.status === 'error') {
        consecutiveErrors++;
        onResult(id, result);
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          stop = true;
          break;
        }
      } else {
        consecutiveErrors = 0;
        onResult(id, result);
      }

      if (!stop && nextIdx < ids.length) {
        await sleep(delayMs);
      }
    }
  }

  const workers = [];
  const count = Math.min(concurrency, Math.max(1, ids.length));
  for (let i = 0; i < count; i++) {
    workers.push(worker());
  }
  await Promise.all(workers);
  return { rateLimited, consecutiveErrors, timedOut };
}

function mergeDancer(snapshot, state, extracted) {
  const key = String(extracted.wsdcId);
  snapshot.dancers[key] = extracted.dancer;
  for (const [evId, entry] of Object.entries(extracted.events)) {
    snapshot.events[evId] = entry;
  }
  if (extracted.wsdcId > state.maxKnownId) {
    state.maxKnownId = extracted.wsdcId;
  }
}

async function writeStepSummary(markdown) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  try {
    await fs.appendFile(summaryPath, `${markdown}\n`, 'utf8');
  } catch {
    // non-fatal outside GitHub Actions
  }
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const startedAt = Date.now();
  const deadlineMs = startedAt + opts.maxMinutes * 60 * 1000;
  const storage = createStorage(opts);

  console.log(`=== WSDC Community Analytics Sync (${storage.label}) ===`);
  console.log(
    `Modus: ${opts.mode} | Apply: ${opts.apply} | Batch: ${opts.batch} | Concurrency: ${opts.concurrency} | Delay: ${opts.delayMs} ms`,
  );

  if (opts.apply || opts.checkR2) {
    await storage.init();
  }

  let loaded = { snapshot: createEmptySnapshot(), state: createInitialState(), snapshotBytes: 0 };
  if (opts.apply || opts.checkR2 || opts.localDir) {
    loaded = await loadSnapshotAndState(storage);
  }
  const { snapshot, state } = loaded;
  let lastBytes = loaded.snapshotBytes;

  if (opts.checkR2) {
    const count = Object.keys(snapshot.dancers).length;
    console.log(
      `✓ R2 Check OK | phase=${state.phase} | backfillNextId=${state.backfillNextId} | backfillDone=${state.backfillDone} | dancers=${count} | maxKnownId=${state.maxKnownId} | snapshot=${formatBytes(lastBytes)}`,
    );
    await writeStepSummary(
      `### WSDC Analytics R2 Check (${storage.label})\n- **Status:** OK\n- **Phase:** \`${state.phase}\`\n- **Tänzer:innen:** ${count}\n- **Max WSDC ID:** ${state.maxKnownId}\n- **Backfill Cursor:** ${state.backfillNextId}\n- **Snapshot:** ${formatBytes(lastBytes)}\n`,
    );
    return;
  }

  // Effektiven Modus bestimmen
  let effectiveMode = opts.mode;
  if (effectiveMode === 'auto') {
    if (!state.backfillDone) {
      effectiveMode = 'backfill';
    } else {
      const lastNewMs = state.lastNewIdsCheckAt ? Date.parse(state.lastNewIdsCheckAt) : 0;
      const daysSinceNewCheck = (Date.now() - lastNewMs) / (1000 * 60 * 60 * 24);
      effectiveMode = daysSinceNewCheck >= 7 ? 'new-ids' : 'rolling';
    }
  }

  let checked = 0;
  let updated = 0;
  let missing = 0;
  let errors = 0;
  let rateLimited = false;
  let abortedByErrors = false;
  let timedOut = false;

  if (effectiveMode === 'backfill' || effectiveMode === 'new-ids') {
    const isNewIds = effectiveMode === 'new-ids';
    const tailLimit = isNewIds ? NEW_IDS_CONSECUTIVE_MISSING : BACKFILL_TAIL_CONSECUTIVE_MISSING;
    const minStopId = isNewIds ? 0 : BACKFILL_TAIL_STOP_MIN_ID;
    let remaining = opts.batch;
    let cursor = isNewIds ? Math.max(1, state.maxKnownId + 1) : Math.max(1, state.backfillNextId);

    while (remaining > 0 && Date.now() < deadlineMs && !rateLimited && !abortedByErrors) {
      const chunkSize = Math.min(opts.checkpointEvery, remaining);
      const ids = [];
      for (let i = 0; i < chunkSize; i++) ids.push(cursor + i);

      const completed = new Set();
      const foundIds = new Set();
      let chunkChecked = 0;
      let chunkUpdated = 0;
      let chunkMissing = 0;
      let chunkErrors = 0;

      console.log(
        `→ Chunk ${effectiveMode}: IDs ${ids[0]}..${ids[ids.length - 1]} (${ids.length} IDs)`,
      );

      const outcome = await runWorkerPool(ids, {
        concurrency: opts.concurrency,
        delayMs: opts.delayMs,
        deadlineMs,
        onResult(id, res) {
          chunkChecked++;
          if (res.status === 'found') {
            chunkUpdated++;
            completed.add(id);
            foundIds.add(id);
            mergeDancer(snapshot, state, res.extracted);
          } else if (res.status === 'missing') {
            chunkMissing++;
            completed.add(id);
          } else if (res.status === 'error') {
            chunkErrors++;
          }
        },
      });

      checked += chunkChecked;
      updated += chunkUpdated;
      missing += chunkMissing;
      errors += chunkErrors;
      remaining -= chunkChecked;

      if (outcome.rateLimited) rateLimited = true;
      if (outcome.consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) abortedByErrors = true;
      if (outcome.timedOut) timedOut = true;

      const safeNext = computeSafeContiguousCursor(cursor, completed, ids[ids.length - 1]);
      for (let id = cursor; id < safeNext; id++) {
        if (foundIds.has(id)) {
          state.consecutiveMissingTail = 0;
        } else {
          state.consecutiveMissingTail++;
        }
      }

      if (isNewIds) {
        state.lastNewIdsCheckAt = new Date().toISOString();
      } else {
        state.backfillNextId = safeNext;
      }

      cursor = safeNext;

      const reachedTail =
        state.consecutiveMissingTail >= tailLimit && (isNewIds || cursor >= minStopId);

      if (reachedTail) {
        if (!isNewIds) {
          state.backfillDone = true;
          state.phase = 'rolling';
          state.consecutiveMissingTail = 0;
          console.log(
            `✓ Backfill abgeschlossen bei ID ${cursor - 1} (maxKnownId=${state.maxKnownId}). Wechsle auf Phase "rolling".`,
          );
        } else {
          state.consecutiveMissingTail = 0;
          console.log(`✓ Neue-ID-Prüfung abgeschlossen (maxKnownId=${state.maxKnownId}).`);
        }
      }

      state.lastRunAt = new Date().toISOString();
      state.lastStatus = rateLimited
        ? 'paused_rate_limit'
        : abortedByErrors
          ? 'paused_error'
          : 'ok';
      state.lastRunSummary = {
        mode: effectiveMode,
        checked,
        updated,
        missing,
        errors,
        rateLimited,
        durationSec: Math.round((Date.now() - startedAt) / 1000),
      };

      if (opts.apply) {
        lastBytes = await persistCheckpoint(storage, snapshot, state);
        console.log(
          `  Checkpoint gespeichert: dancers=${Object.keys(snapshot.dancers).length} | nextId=${state.backfillNextId} | size=${formatBytes(lastBytes)}`,
        );
      }

      if (reachedTail || timedOut || rateLimited || abortedByErrors) break;
    }
  } else if (effectiveMode === 'rolling') {
    const currentYear = new Date().getUTCFullYear();
    const activeQuota = Math.round(opts.batch * 0.8);
    const inactiveQuota = Math.max(0, opts.batch - activeQuota);
    const plan = planRollingIds(snapshot, state, { currentYear, activeQuota, inactiveQuota });

    console.log(
      `→ Rolling slice: ${plan.ids.length} IDs (aktiv=${plan.activeTotal}, inaktiv=${plan.inactiveTotal})`,
    );

    if (plan.ids.length > 0) {
      const outcome = await runWorkerPool(plan.ids, {
        concurrency: opts.concurrency,
        delayMs: opts.delayMs,
        deadlineMs,
        onResult(_id, res) {
          checked++;
          if (res.status === 'found') {
            updated++;
            mergeDancer(snapshot, state, res.extracted);
          } else if (res.status === 'missing') {
            missing++;
          } else if (res.status === 'error') {
            errors++;
          }
        },
      });

      if (outcome.rateLimited) rateLimited = true;
      if (outcome.consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) abortedByErrors = true;
      if (outcome.timedOut) timedOut = true;

      if (!rateLimited && !abortedByErrors && !timedOut) {
        state.rollingActiveCursorIdx = plan.nextActiveCursorIdx;
        state.rollingInactiveCursorIdx = plan.nextInactiveCursorIdx;
      }
    }

    state.lastRunAt = new Date().toISOString();
    state.lastStatus = rateLimited
      ? 'paused_rate_limit'
      : abortedByErrors
        ? 'paused_error'
        : 'ok';
    state.lastRunSummary = {
      mode: effectiveMode,
      checked,
      updated,
      missing,
      errors,
      rateLimited,
      durationSec: Math.round((Date.now() - startedAt) / 1000),
    };

    if (opts.apply) {
      lastBytes = await persistCheckpoint(storage, snapshot, state);
      console.log(
        `✓ Rolling Checkpoint gespeichert: dancers=${Object.keys(snapshot.dancers).length} | size=${formatBytes(lastBytes)}`,
      );
    }
  } else {
    throw new Error(`Unbekannter Modus: "${effectiveMode}"`);
  }

  const durationSec = Math.round((Date.now() - startedAt) / 1000);
  const totalDancers = Object.keys(snapshot.dancers).length;
  const totalEvents = Object.keys(snapshot.events).length;
  const estRemaining = state.backfillDone
    ? 0
    : Math.max(0, 29400 - state.backfillNextId);

  console.log(
    `=== Fertig (${durationSec}s) | status=${state.lastStatus} | checked=${checked} updated=${updated} missing=${missing} errors=${errors} | totalDancers=${totalDancers} totalEvents=${totalEvents} | snapshot=${formatBytes(lastBytes)} ===`,
  );

  await writeStepSummary(
    [
      `### WSDC Community Analytics Sync (\`${effectiveMode}\`)`,
      `- **Speicher:** \`${storage.label}\` (${opts.apply ? 'apply' : 'dry-run'})`,
      `- **Status:** \`${state.lastStatus}\`${timedOut ? ' (Zeitbudget erreicht, sauber gestoppt)' : ''}`,
      `- **Geprüft:** ${checked} · **Aktualisiert:** ${updated} · **Leer:** ${missing} · **Fehler:** ${errors}`,
      `- **Gesamtbestand:** ${totalDancers} Tänzer:innen · ${totalEvents} Events · maxId=${state.maxKnownId}`,
      `- **Backfill:** ${state.backfillDone ? 'abgeschlossen (Phase rolling)' : `Cursor bei ID ${state.backfillNextId} (~${estRemaining} verbleibend)`}`,
      `- **Snapshot-Größe:** ${formatBytes(lastBytes)} · **Dauer:** ${durationSec}s`,
    ].join('\n'),
  );
}

main().catch((err) => {
  console.error('✗ Sync fehlgeschlagen:', err);
  process.exit(1);
});
