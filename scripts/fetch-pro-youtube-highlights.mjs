#!/usr/bin/env node
/**
 * Audit, Dry-Run & D1-Sync für kuratierte YouTube-Video-Highlights
 * im Pro-Radar (`sugarpush.dance/pros/`) über die YouTube Data API v3.
 *
 * Standardmodus ist immer `--dry-run` (verändert niemals D1!).
 * Authentifizierung strikt über HTTP-Header `X-Goog-Api-Key` (kein `?key=` in URLs).
 *
 * Aufruf:
 *   node scripts/fetch-pro-youtube-highlights.mjs --audit-only --report-out /tmp/pro-videos-audit.json
 *   node scripts/fetch-pro-youtube-highlights.mjs --dry-run --limit=15 --max-quota=3500
 *   node scripts/fetch-pro-youtube-highlights.mjs --dry-run --slugs=abi-vogels,conny-ibrakovic
 *   node scripts/fetch-pro-youtube-highlights.mjs --apply --limit=45 --max-quota=8500
 *
 * Env:
 *   YOUTUBE_API_KEY
 * Env für --apply:
 *   CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLockedFields } from '../src/lib/proProfiles.ts';
import {
  aggregatePros,
  buildProSlugFallbackName,
  extractYouTubeVideoId,
} from '../src/lib/pros.ts';
import {
  auditExistingVideoHighlight,
  buildProYouTubeAliases,
  buildProYouTubeSearchQueries,
  decideVideoHighlightUpdate,
  evaluateYouTubeCandidate,
  isProEligibleForVideos,
  parseYouTubeVideoItem,
  selectBestVideoHighlights,
} from '../src/lib/proYoutube.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const EVENTS_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const PRO_PROFILES_PATH = path.join(ROOT_DIR, 'public', 'data', 'pro-profiles.json');

const YT_SEARCH_URL = 'https://www.googleapis.com/youtube/v3/search';
const YT_VIDEOS_URL = 'https://www.googleapis.com/youtube/v3/videos';
const REQUEST_TIMEOUT_MS = 15000;
const SEARCH_COST = 100;
const VIDEOS_COST = 1;
const MAX_CONSECUTIVE_ERRORS = 5;
const RUN_SOURCE = 'pro_videos';

function parseArgs(argv) {
  const raw = {
    auditOnly: false,
    apply: false,
    fresh: false,
    slugs: [],
    limit: null,
    maxQuota: null,
    refreshDays: 90,
    delayMs: 250,
    reportOut: '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--audit-only') {
      raw.auditOnly = true;
    } else if (token === '--apply') {
      raw.apply = true;
    } else if (token === '--dry-run') {
      raw.apply = false;
    } else if (token === '--fresh') {
      raw.fresh = true;
    } else if ((token === '--slug' || token === '--slugs') && argv[i + 1]) {
      raw.slugs.push(...argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    } else if (token.startsWith('--slug=')) {
      raw.slugs.push(...token.slice('--slug='.length).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    } else if (token.startsWith('--slugs=')) {
      raw.slugs.push(...token.slice('--slugs='.length).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    } else if (token === '--limit' && argv[i + 1]) {
      raw.limit = Math.max(1, Math.min(250, Number(argv[++i]) || 15));
    } else if (token.startsWith('--limit=')) {
      raw.limit = Math.max(1, Math.min(250, Number(token.slice('--limit='.length)) || 15));
    } else if (token === '--max-quota' && argv[i + 1]) {
      raw.maxQuota = Math.max(1, Math.min(9500, Number(argv[++i]) || 3500));
    } else if (token.startsWith('--max-quota=')) {
      raw.maxQuota = Math.max(1, Math.min(9500, Number(token.slice('--max-quota='.length)) || 3500));
    } else if (token === '--refresh-days' && argv[i + 1]) {
      raw.refreshDays = Math.max(1, Math.min(365, Number(argv[++i]) || 90));
    } else if (token.startsWith('--refresh-days=')) {
      raw.refreshDays = Math.max(1, Math.min(365, Number(token.slice('--refresh-days='.length)) || 90));
    } else if (token === '--delay' && argv[i + 1]) {
      raw.delayMs = Math.max(0, Math.min(5000, Number(argv[++i]) || 0));
    } else if (token.startsWith('--delay=')) {
      raw.delayMs = Math.max(0, Math.min(5000, Number(token.slice('--delay='.length)) || 0));
    } else if (token === '--report-out' && argv[i + 1]) {
      raw.reportOut = path.resolve(argv[++i]);
    } else if (token.startsWith('--report-out=')) {
      raw.reportOut = path.resolve(token.slice('--report-out='.length));
    }
  }

  return {
    ...raw,
    slugs: Array.from(new Set(raw.slugs)),
    limit: raw.limit ?? (raw.apply ? 45 : 15),
    maxQuota: raw.maxQuota ?? (raw.apply ? 8500 : 3500),
  };
}

function sleep(ms) {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

function getD1Config() {
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  return { accountId, apiToken, databaseId, configured: Boolean(accountId && apiToken && databaseId) };
}

async function d1Query(sql, params = []) {
  const cfg = getD1Config();
  if (!cfg.configured) {
    throw new Error('Cloudflare D1 Credentials fehlen (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID).');
  }
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${cfg.accountId}/d1/database/${cfg.databaseId}/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  );
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const msg = payload?.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
    throw new Error(`D1 API Fehler: ${msg}`);
  }
  return payload.result?.[0]?.results || [];
}

async function startSyncRun(runId, startedAt) {
  try {
    await d1Query(
      `INSERT INTO sync_runs (run_id, source, started_at, status) VALUES (?, ?, ?, 'running');`,
      [runId, RUN_SOURCE, startedAt],
    );
    return true;
  } catch (err) {
    console.warn(`⚠ Run-Log-Start übersprungen: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}

async function finishSyncRun(runId, fields) {
  try {
    await d1Query(
      `UPDATE sync_runs SET finished_at = ?, status = ?, enriched = ?, errors = ?, urls_checked = ?, duration_ms = ?, summary = ? WHERE run_id = ?;`,
      [
        fields.finishedAt,
        fields.status,
        fields.enriched,
        fields.errors,
        fields.urlsChecked,
        fields.durationMs,
        fields.summary.slice(0, 500),
        runId,
      ],
    );
  } catch (err) {
    console.warn(`⚠ Run-Log-Abschluss übersprungen: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function parseJsonArraySafe(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseWsdcSummarySafe(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : undefined;
  } catch {
    return undefined;
  }
}

async function loadD1ProfileRows() {
  try {
    const rows = await d1Query(
      'SELECT slug, name, wsdc_division, wsdc_summary_json, video_highlights, videos_synced_at, is_manual, locked_fields, removed FROM pro_profiles ORDER BY slug ASC;',
    );
    return { rows, hasVideosSyncedAt: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!/no such column.*videos_synced_at/i.test(msg)) throw err;
    console.warn('ℹ Spalte videos_synced_at fehlt noch in D1 (Migration 035 ausstehend) – laufe im kompatiblen Fallback-Modus.');
    const rows = await d1Query(
      'SELECT slug, name, wsdc_division, wsdc_summary_json, video_highlights, is_manual, locked_fields, removed FROM pro_profiles ORDER BY slug ASC;',
    );
    return { rows, hasVideosSyncedAt: false };
  }
}

function createYouTubeClient({ apiKey, maxQuota, delayMs }) {
  let quotaUsed = 0;
  let searchCalls = 0;
  let videoBatchCalls = 0;

  async function requestJson(url, cost) {
    if (quotaUsed + cost > maxQuota) {
      const err = new Error(`Quota-Guard erreicht (${quotaUsed} + ${cost} > ${maxQuota}).`);
      err.code = 'QUOTA_GUARD';
      throw err;
    }
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    quotaUsed += cost;
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let reason = '';
      try {
        const parsed = JSON.parse(text);
        reason = parsed?.error?.errors?.[0]?.reason || parsed?.error?.status || '';
      } catch {
        // Ignorieren
      }
      const err = new Error(
        `YouTube API HTTP ${res.status}${reason ? ` (${reason})` : ''}: ${text.slice(0, 260).replace(/\s+/g, ' ')}`,
      );
      err.httpStatus = res.status;
      if (
        (res.status === 429 || res.status === 403) &&
        /quotaExceeded|dailyLimitExceeded|Search Queries per day/i.test(`${reason} ${text}`)
      ) {
        err.code = 'DAILY_QUOTA_EXCEEDED';
      }
      throw err;
    }
    if (delayMs > 0) await sleep(delayMs);
    return res.json();
  }

  return {
    getStats: () => ({ quotaUsed, searchCalls, videoBatchCalls }),
    async fetchVideosByIds(ids) {
      const unique = Array.from(new Set(ids.filter((id) => /^[a-zA-Z0-9_-]{11}$/.test(id))));
      const byId = new Map();
      for (let i = 0; i < unique.length; i += 50) {
        const chunk = unique.slice(i, i + 50);
        const params = new URLSearchParams({
          part: 'snippet,contentDetails,statistics,status',
          id: chunk.join(','),
          maxResults: '50',
        });
        const data = await requestJson(`${YT_VIDEOS_URL}?${params.toString()}`, VIDEOS_COST);
        videoBatchCalls += 1;
        for (const item of data.items || []) {
          if (item?.id) byId.set(item.id, item);
        }
      }
      return byId;
    },
    async searchVideos({ q, order = 'relevance', publishedAfter = '', maxResults = 25 }) {
      const params = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        videoEmbeddable: 'true',
        maxResults: String(Math.max(1, Math.min(50, maxResults))),
        order,
        q,
      });
      if (publishedAfter) params.set('publishedAfter', publishedAfter);
      const data = await requestJson(`${YT_SEARCH_URL}?${params.toString()}`, SEARCH_COST);
      searchCalls += 1;
      const ids = [];
      for (const item of data.items || []) {
        const id = item?.id?.videoId;
        if (typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id)) ids.push(id);
      }
      return Array.from(new Set(ids));
    },
  };
}

async function loadDataset({ useD1 }) {
  const eventsPayload = JSON.parse(await fs.readFile(EVENTS_PATH, 'utf8'));
  const curatedPayload = JSON.parse(await fs.readFile(PRO_PROFILES_PATH, 'utf8'));
  const aggregated = aggregatePros(eventsPayload.events || [], { todayIso: eventsPayload.todayIso });
  const aggBySlug = new Map(aggregated.map((p) => [p.slug, p]));
  const profiles = { ...(curatedPayload.profiles || {}) };
  const d1RowsBySlug = new Map();
  let hasVideosSyncedAt = false;

  if (useD1) {
    const d1 = await loadD1ProfileRows();
    hasVideosSyncedAt = d1.hasVideosSyncedAt;
    for (const row of d1.rows) {
      const slug = String(row.slug || '').trim().toLowerCase();
      if (!slug) continue;
      d1RowsBySlug.set(slug, row);
      if (Number(row.removed) === 1) continue;
      const existingStatic = profiles[slug] || {};
      const wsdcSummary = parseWsdcSummarySafe(row.wsdc_summary_json) || existingStatic.wsdcSummary;
      profiles[slug] = {
        ...existingStatic,
        name: String(row.name || '').trim() || existingStatic.name,
        wsdcDivision: String(row.wsdc_division || '').trim() || existingStatic.wsdcDivision,
        wsdcSummary,
        videoHighlights: parseJsonArraySafe(row.video_highlights),
      };
    }
  }

  return { aggBySlug, profiles, d1RowsBySlug, hasVideosSyncedAt };
}

function resolveDisplayName(slug, aggBySlug, profiles) {
  const pro = aggBySlug.get(slug) || null;
  const curated = profiles[slug];
  return String(pro?.name || curated?.name || buildProSlugFallbackName(slug)).trim();
}

function inc(obj, key) {
  obj[key] = (obj[key] || 0) + 1;
}

function compactMetric(evOrParsed) {
  if (!evOrParsed) return null;
  const v = evOrParsed.video || evOrParsed;
  const out = {
    videoId: v.videoId,
    url: v.url,
    title: v.title,
    channelTitle: v.channelTitle,
    year: v.year,
    publishedAt: v.publishedAt,
    duration: v.durationLabel,
    durationSec: v.durationSec,
    isHd: v.isHd,
    views: v.viewCount,
    likes: v.likeCount,
    embeddable: v.embeddable,
    privacyStatus: v.privacyStatus,
  };
  if (evOrParsed.video) {
    out.formatKind = evOrParsed.formatKind;
    out.recentScore = evOrParsed.recentScore;
    out.classicScore = evOrParsed.classicScore;
    out.isTrustedChannel = evOrParsed.isTrustedChannel;
    out.eventSignature = evOrParsed.eventSignature;
    out.matchedName = evOrParsed.matchedName;
    out.inTitle = evOrParsed.inTitle;
  }
  return out;
}

async function auditProfilesVideos(client, dataset, slugs, now) {
  const { aggBySlug, profiles } = dataset;
  const items = [];
  const allIds = [];

  for (const slug of slugs) {
    const curated = profiles[slug];
    const vids = Array.isArray(curated?.videoHighlights) ? curated.videoHighlights : [];
    const displayName = resolveDisplayName(slug, aggBySlug, profiles);
    const aliases = buildProYouTubeAliases(slug, displayName, curated?.name);
    vids.forEach((vid, idx) => {
      const videoId = extractYouTubeVideoId(vid.url);
      if (videoId) allIds.push(videoId);
      items.push({ slug, displayName, aliases, idx, vid, videoId });
    });
  }

  const rawById = allIds.length > 0 ? await client.fetchVideosByIds(allIds) : new Map();
  const entries = items.map((it) =>
    auditExistingVideoHighlight(
      it.slug,
      it.displayName,
      it.idx,
      it.vid,
      it.videoId ? rawById.get(it.videoId) : undefined,
      it.aliases,
      now,
    ),
  );
  return { entries, rawById, uniqueIdsCount: new Set(allIds).size };
}

async function runAuditOnly(client, dataset, args, now) {
  const slugs = args.slugs.length > 0 ? args.slugs : Object.keys(dataset.profiles);
  const { entries, uniqueIdsCount } = await auditProfilesVideos(client, dataset, slugs, now);

  console.log(`Audit: ${entries.length} Bestands-Videos aus ${slugs.length} Profilen (${uniqueIdsCount} eindeutige Video-IDs).`);

  const byStatus = {};
  const byIssue = {};
  const byKindActualYear = { recent: {}, classic: {} };
  const viewsList = [];
  const likesList = [];
  let hiddenLikes = 0;

  for (const e of entries) {
    inc(byStatus, e.status);
    for (const issue of e.issues) inc(byIssue, issue);
    if (e.parsed) {
      viewsList.push(e.parsed.viewCount);
      if (e.parsed.likeCount === null) hiddenLikes += 1;
      else likesList.push(e.parsed.likeCount);
      if (e.kind === 'recent' || e.kind === 'classic') {
        inc(byKindActualYear[e.kind], e.parsed.year);
      }
    }
  }

  const median = (arr) => {
    if (arr.length === 0) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 === 0 ? Math.round((s[mid - 1] + s[mid]) / 2) : s[mid];
  };

  const broken = entries.filter((e) => e.status !== 'ok');
  const flaggedOk = entries.filter(
    (e) =>
      e.status === 'ok' &&
      e.issues.some((i) =>
        ['is_recap', 'pro_name_missing', 'missing_wcs_context', 'sd_quality', 'pro_name_not_in_title'].includes(i),
      ),
  );

  const stats = client.getStats();
  const report = {
    generatedAt: now.toISOString(),
    mode: 'audit-only',
    quota: stats,
    totals: {
      profiles: slugs.length,
      videos: entries.length,
      uniqueVideoIds: uniqueIdsCount,
      hiddenLikes,
      medianViews: median(viewsList),
      medianLikes: median(likesList),
    },
    byStatus,
    byIssue,
    byKindActualYear,
    brokenCount: broken.length,
    broken: broken.map((e) => ({
      slug: e.slug,
      name: e.name,
      kind: e.kind,
      storedYear: e.year,
      actualYear: e.parsed?.year || null,
      duration: e.parsed?.durationLabel || null,
      durationSec: e.parsed?.durationSec ?? null,
      views: e.parsed?.viewCount ?? null,
      likes: e.parsed?.likeCount ?? null,
      status: e.status,
      issues: e.issues,
      title: e.title,
      url: e.url,
    })),
    flaggedOk: flaggedOk.map((e) => ({
      slug: e.slug,
      name: e.name,
      kind: e.kind,
      actualYear: e.parsed?.year || null,
      duration: e.parsed?.durationLabel || null,
      views: e.parsed?.viewCount ?? null,
      likes: e.parsed?.likeCount ?? null,
      issues: e.issues,
      title: e.title,
      url: e.url,
    })),
  };

  console.log(`\nQuota verbraucht: ${stats.quotaUsed} Units (${stats.videoBatchCalls}× videos.list)`);
  console.log('Status:', byStatus);
  console.log('Hinweise/Issues:', byIssue);
  console.log(`Median Views: ${report.totals.medianViews} | Median Likes: ${report.totals.medianLikes} | Likes ausgeblendet: ${hiddenLikes}`);
  console.log(`Echte Fehler/Probleme (status != ok): ${broken.length}`);
  for (const b of broken.slice(0, 30)) {
    console.log(`  - [${b.status}] ${b.slug} (${b.kind}/${b.storedYear}): ${b.title} (${b.issues.join(', ')})`);
  }

  if (args.reportOut) {
    await fs.mkdir(path.dirname(args.reportOut), { recursive: true });
    await fs.writeFile(args.reportOut, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    console.log(`\nAudit-Report geschrieben: ${args.reportOut}`);
  }
}

function isProtectedRow(d1Row) {
  if (!d1Row) return { protected: false, reason: '' };
  if (Number(d1Row.removed) === 1) return { protected: true, reason: 'removed_tombstone' };
  if (Number(d1Row.is_manual) === 1) return { protected: true, reason: 'is_manual' };
  const locked = parseLockedFields(d1Row.locked_fields);
  if (locked.includes('videoHighlights')) return { protected: true, reason: 'locked_videoHighlights' };
  return { protected: false, reason: '' };
}

function selectPrioritizedTargets({ dataset, args, brokenSlugs, now }) {
  const { aggBySlug, profiles, d1RowsBySlug } = dataset;

  if (args.slugs.length > 0) {
    return args.slugs.map((slug) => ({ slug, priority: 'explicit' }));
  }

  const refreshCutoffMs = now.getTime() - args.refreshDays * 86_400_000;
  const candidates = [];

  const pool = args.apply ? Array.from(d1RowsBySlug.keys()) : Object.keys(profiles);

  for (const slug of pool) {
    const d1Row = d1RowsBySlug.get(slug) || null;
    if (args.apply && isProtectedRow(d1Row).protected) continue;

    const curated = profiles[slug];
    const pro = aggBySlug.get(slug) || null;
    const displayName = resolveDisplayName(slug, aggBySlug, profiles);
    if (!isProEligibleForVideos(displayName, pro, curated)) continue;

    const vidsCount = Array.isArray(curated?.videoHighlights) ? curated.videoHighlights.length : 0;
    const videosSyncedAt = d1Row ? String(d1Row.videos_synced_at || '').trim() : '';
    const eventCount = pro?.eventCount || 0;

    if (brokenSlugs.has(slug)) {
      candidates.push({ slug, prio: 0, priority: 'broken', vidsCount, videosSyncedAt, eventCount });
      continue;
    }

    if (args.apply) {
      if (!videosSyncedAt || args.fresh) {
        candidates.push({ slug, prio: 1, priority: 'rollout', vidsCount, videosSyncedAt, eventCount });
        continue;
      }
      const syncedMs = Date.parse(videosSyncedAt);
      if (Number.isNaN(syncedMs) || syncedMs <= refreshCutoffMs) {
        candidates.push({ slug, prio: 2, priority: 'rotation', vidsCount, videosSyncedAt, eventCount });
      }
    } else {
      candidates.push({ slug, prio: 1, priority: 'dry_run', vidsCount, videosSyncedAt, eventCount });
    }
  }

  candidates.sort((a, b) => {
    if (a.prio !== b.prio) return a.prio - b.prio;
    if (a.prio === 1) {
      if (a.vidsCount !== b.vidsCount) return a.vidsCount - b.vidsCount;
      return b.eventCount - a.eventCount || a.slug.localeCompare(b.slug);
    }
    if (a.prio === 2) {
      return a.videosSyncedAt.localeCompare(b.videosSyncedAt) || b.eventCount - a.eventCount;
    }
    return b.eventCount - a.eventCount || a.slug.localeCompare(b.slug);
  });

  return candidates.slice(0, args.limit).map((c) => ({ slug: c.slug, priority: c.priority }));
}

async function runDiscovery(client, dataset, args, now) {
  const { aggBySlug, profiles, d1RowsBySlug, hasVideosSyncedAt } = dataset;
  const recentCutoffIso = new Date(now.getTime() - 24 * 30.4375 * 86400 * 1000).toISOString();
  const syncedAtIso = now.toISOString();
  const startedMs = Date.now();
  const runId = `yt_${now.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)}_${crypto.randomBytes(3).toString('hex')}`;

  let runLogStarted = false;
  let preAuditRawById = new Map();
  let brokenSlugs = new Set();
  let brokenLockedWarnings = [];
  let auditSummary = '';

  if (args.apply) {
    runLogStarted = await startSyncRun(runId, syncedAtIso);
  }

  // Bei automatischem --apply zuerst das günstige ~5-Unit-Voll-Audit ziehen (Prio 0: defekte Videos)
  if (args.apply && args.slugs.length === 0) {
    const allD1Slugs = Array.from(d1RowsBySlug.keys()).filter((slug) => Number(d1RowsBySlug.get(slug)?.removed) !== 1);
    const audit = await auditProfilesVideos(client, dataset, allD1Slugs, now);
    preAuditRawById = audit.rawById;
    for (const entry of audit.entries) {
      if (entry.status === 'ok') continue;
      const prot = isProtectedRow(d1RowsBySlug.get(entry.slug));
      if (prot.protected) {
        brokenLockedWarnings.push(`${entry.slug} (${prot.reason}, ${entry.status})`);
      } else {
        brokenSlugs.add(entry.slug);
      }
    }
    auditSummary = `audit=${audit.entries.length}v/${brokenSlugs.size}broken`;
    if (brokenLockedWarnings.length > 0) {
      console.warn(`⚠ Defekte gesperrte/manuelle Videos (nicht automatisch überschrieben): ${brokenLockedWarnings.join(', ')}`);
    }
  }

  const targetEntries = selectPrioritizedTargets({ dataset, args, brokenSlugs, now });
  if (args.apply && targetEntries.length === 0) {
    const stats = client.getStats();
    const summary = `${auditSummary ? `${auditSummary}, ` : ''}0 fällige Profile, quota=${stats.quotaUsed}u`;
    console.log(`ℹ Keine fälligen Profile für diesen Lauf. (${summary})`);
    if (runLogStarted) {
      await finishSyncRun(runId, {
        finishedAt: new Date().toISOString(),
        status: 'keine_aenderungen',
        enriched: 0,
        errors: 0,
        urlsChecked: preAuditRawById.size,
        durationMs: Date.now() - startedMs,
        summary,
      });
    }
    return;
  }

  const results = [];
  let skippedIneligible = 0;
  let skippedProtected = 0;
  let enrichedCount = 0;
  let touchedNoChangeCount = 0;
  let errorCount = 0;
  let consecutiveErrors = 0;
  let stoppedEarlyReason = '';
  const checkedVideoIds = new Set(preAuditRawById.keys());

  for (const target of targetEntries) {
    const slug = target.slug;
    const d1Row = d1RowsBySlug.get(slug) || null;
    const pro = aggBySlug.get(slug) || null;
    const curated = profiles[slug];
    const displayName = resolveDisplayName(slug, aggBySlug, profiles);
    const aliases = buildProYouTubeAliases(slug, displayName, curated?.name);
    const existing = Array.isArray(curated?.videoHighlights) ? curated.videoHighlights : [];

    if (args.apply) {
      if (!d1Row) {
        skippedProtected += 1;
        console.log(`⏭  ${slug}: nicht in D1 pro_profiles vorhanden – übersprungen.`);
        continue;
      }
      const prot = isProtectedRow(d1Row);
      if (prot.protected) {
        skippedProtected += 1;
        console.log(`⏭  ${slug} (${displayName}): geschützt (${prot.reason}).`);
        results.push({ slug, name: displayName, skippedReason: prot.reason });
        continue;
      }
    }

    if (!isProEligibleForVideos(displayName, pro, curated)) {
      skippedIneligible += 1;
      console.log(`⏭  ${slug} (${displayName}): übersprungen gemäß YT-E1 (unterhalb Advanced / kein WSDC-/Pro-Event).`);
      results.push({ slug, name: displayName, eligible: false, existing, skippedReason: 'yt_e1_ineligible' });
      continue;
    }

    const beforeStats = client.getStats();
    const queries = buildProYouTubeSearchQueries(displayName, aliases);
    const knownRawById = new Map();
    for (const [id, item] of preAuditRawById.entries()) knownRawById.set(id, item);
    const candidateIds = new Set();
    const searchLog = [];

    try {
      // Call 1: Primäre Relevanz-Suche
      const ids1 = await client.searchVideos({ q: queries.primary, order: 'relevance', maxResults: 25 });
      searchLog.push({ step: 'primary', q: queries.primary, order: 'relevance', found: ids1.length });
      for (const id of ids1) candidateIds.add(id);

      const existingIds = existing.map((v) => extractYouTubeVideoId(v.url)).filter(Boolean);
      const batch1Ids = Array.from(new Set([...candidateIds, ...existingIds])).filter((id) => !knownRawById.has(id));
      if (batch1Ids.length > 0) {
        const raw1 = await client.fetchVideosByIds(batch1Ids);
        for (const [id, item] of raw1.entries()) {
          knownRawById.set(id, item);
          checkedVideoIds.add(id);
        }
      }

      let evals = Array.from(candidateIds)
        .map((id) => knownRawById.get(id))
        .filter(Boolean)
        .map((raw) => parseYouTubeVideoItem(raw, now))
        .filter(Boolean)
        .map((parsed) => evaluateYouTubeCandidate(parsed, aliases));

      let selection = selectBestVideoHighlights(evals);

      // Call 2 (adaptiv gemäß YT-E3 + FT-3): alias_fallback bereits bei eligibleCount <= 2
      if (selection.needsSecondSearch !== 'none') {
        const eligibleCount = evals.filter((e) => e.eligible).length;
        let step2 = null;
        if (queries.aliasFallback && eligibleCount <= 2) {
          step2 = { step: 'alias_fallback', q: queries.aliasFallback, order: 'relevance', publishedAfter: '' };
        } else if (selection.needsSecondSearch === 'recent') {
          step2 = { step: 'recent', q: queries.recent, order: 'relevance', publishedAfter: recentCutoffIso };
        } else if (selection.needsSecondSearch === 'classic') {
          step2 = { step: 'classic', q: queries.classic, order: 'viewCount', publishedAfter: '' };
        } else {
          step2 = { step: 'classic_viewcount', q: queries.classic, order: 'viewCount', publishedAfter: '' };
        }

        const ids2 = await client.searchVideos({
          q: step2.q,
          order: step2.order,
          publishedAfter: step2.publishedAfter,
          maxResults: 25,
        });
        searchLog.push({
          step: step2.step,
          q: step2.q,
          order: step2.order,
          publishedAfter: step2.publishedAfter || null,
          found: ids2.length,
        });

        const newIds = ids2.filter((id) => !knownRawById.has(id));
        for (const id of ids2) candidateIds.add(id);
        if (newIds.length > 0) {
          const raw2 = await client.fetchVideosByIds(newIds);
          for (const [id, item] of raw2.entries()) {
            knownRawById.set(id, item);
            checkedVideoIds.add(id);
          }
        }

        evals = Array.from(candidateIds)
          .map((id) => knownRawById.get(id))
          .filter(Boolean)
          .map((raw) => parseYouTubeVideoItem(raw, now))
          .filter(Boolean)
          .map((parsed) => evaluateYouTubeCandidate(parsed, aliases));

        selection = selectBestVideoHighlights(evals);
      }

      consecutiveErrors = 0;

      const existingEvaluationsById = new Map();
      const existingEnriched = existing.map((v, idx) => {
        const vidId = extractYouTubeVideoId(v.url);
        const raw = vidId ? knownRawById.get(vidId) : undefined;
        const audit = auditExistingVideoHighlight(slug, displayName, idx, v, raw, aliases, now);
        if (vidId && audit.evaluation) existingEvaluationsById.set(vidId, audit.evaluation);
        return {
          title: v.title,
          url: v.url,
          kind: v.kind || null,
          year: v.year || null,
          status: audit.status,
          issues: audit.issues,
          live: audit.parsed ? compactMetric(audit.parsed) : null,
        };
      });

      const decision = decideVideoHighlightUpdate({
        existingHighlights: existing,
        existingEvaluationsById,
        proposedSelection: selection,
        videosSyncedAt: d1Row ? String(d1Row.videos_synced_at || '') : '',
        forceFresh: args.fresh,
      });

      if (args.apply && d1Row) {
        if (decision.changed) {
          if (hasVideosSyncedAt) {
            await d1Query(
              'UPDATE pro_profiles SET video_highlights = ?, videos_synced_at = ? WHERE slug = ?;',
              [JSON.stringify(decision.highlights), syncedAtIso, slug],
            );
          } else {
            await d1Query(
              'UPDATE pro_profiles SET video_highlights = ? WHERE slug = ?;',
              [JSON.stringify(decision.highlights), slug],
            );
          }
          if (runLogStarted) {
            await d1Query(
              `INSERT INTO event_changes (run_id, source, event_id, action, fields, country, category, scope)
               VALUES (?, ?, ?, 'enrich', 'videoHighlights', '', 'pro_profile', 'pro');`,
              [runId, RUN_SOURCE, `pro:${slug}`],
            ).catch(() => {});
          }
          enrichedCount += 1;
        } else {
          if (hasVideosSyncedAt) {
            await d1Query('UPDATE pro_profiles SET videos_synced_at = ? WHERE slug = ?;', [syncedAtIso, slug]);
          }
          touchedNoChangeCount += 1;
        }
      }

      const afterStats = client.getStats();
      const quotaForPro = afterStats.quotaUsed - beforeStats.quotaUsed;
      const rejectCounts = {};
      for (const e of evals) {
        for (const r of e.rejectReasons) inc(rejectCounts, r);
      }

      const row = {
        slug,
        name: displayName,
        priority: target.priority,
        eligible: true,
        aliases,
        quotaUsed: quotaForPro,
        searchLog,
        candidatesTotal: evals.length,
        candidatesEligible: evals.filter((e) => e.eligible).length,
        rejectCounts,
        decision: { changed: decision.changed, reason: decision.reason, count: decision.highlights.length },
        existing: existingEnriched,
        selected: {
          recent: compactMetric(selection.recent),
          classic: compactMetric(selection.classic),
          highlights: decision.highlights,
        },
      };
      results.push(row);

      const rec = row.selected.recent;
      const cls = row.selected.classic;
      console.log(
        `\n[${quotaForPro}u] ${displayName} (${slug}) [${target.priority}/${decision.reason}] — ${row.candidatesEligible}/${row.candidatesTotal} eligible | Suchen: ${searchLog.length}${decision.changed ? ' | UPDATED' : ''}`,
      );
      console.log(
        `  ALT (${existingEnriched.length}): ${existingEnriched.map((x) => `${x.kind}:${x.year} ${x.live?.duration || '?'} (${x.live?.likes ?? '—'}L/${x.live?.views ?? '?'}V) [${x.status}] "${x.title}"`).join(' | ') || '—'}`,
      );
      console.log(
        `  NEU recent : ${rec ? `${rec.year} ${rec.duration} (${rec.likes ?? '—'}L/${rec.views}V) [${rec.formatKind}] score=${rec.recentScore} "${rec.title}"` : '—'}`,
      );
      console.log(
        `  NEU classic: ${cls ? `${cls.year} ${cls.duration} (${cls.likes ?? '—'}L/${cls.views}V) [${cls.formatKind}] score=${cls.classicScore} "${cls.title}"` : '—'}`,
      );
    } catch (err) {
      if (err?.code === 'QUOTA_GUARD') {
        console.warn(`\n⚠ Stopp wegen Quota-Guard bei ${slug}: ${err.message}`);
        stoppedEarlyReason = 'quota_guard';
        break;
      }
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') {
        console.warn(`\n⚠ Stopp wegen YouTube-Tageslimit bei ${slug}: ${err.message}`);
        stoppedEarlyReason = 'daily_quota_exceeded';
        break;
      }
      errorCount += 1;
      consecutiveErrors += 1;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`⚠ [${slug}] Fehler (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}): ${msg}`);
      results.push({ slug, name: displayName, status: 'error', error: msg });
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        console.error(`✗ Abbruch nach ${MAX_CONSECUTIVE_ERRORS} Fehlern in Folge.`);
        stoppedEarlyReason = 'consecutive_errors';
        break;
      }
    }
  }

  const finalStats = client.getStats();
  const processedEligible = results.filter((r) => r.eligible).length;
  const report = {
    generatedAt: now.toISOString(),
    mode: args.apply ? 'apply' : 'dry-run',
    fresh: args.fresh,
    quota: finalStats,
    maxQuota: args.maxQuota,
    requestedCount: targetEntries.length,
    processedEligible,
    enrichedCount,
    touchedNoChangeCount,
    skippedIneligible,
    skippedProtected,
    errorCount,
    stoppedEarlyReason: stoppedEarlyReason || null,
    brokenLockedWarnings,
    avgQuotaPerEligiblePro:
      processedEligible > 0 ? Math.round(finalStats.quotaUsed / processedEligible) : 0,
    results,
  };

  console.log(`\n=== ${args.apply ? 'APPLY' : 'DRY-RUN'} SUMMARY ===`);
  console.log(
    `Quota gesamt: ${finalStats.quotaUsed} Units (${finalStats.searchCalls}× search.list, ${finalStats.videoBatchCalls}× videos.list) | Ø ${report.avgQuotaPerEligiblePro} Units/Pro | Geändert: ${enrichedCount} | Unverändert: ${touchedNoChangeCount} | Übersprungen (YT-E1/Schutz): ${skippedIneligible}/${skippedProtected} | Fehler: ${errorCount}`,
  );

  if (args.apply && runLogStarted) {
    const status =
      stoppedEarlyReason === 'consecutive_errors' || (errorCount > 0 && enrichedCount === 0 && touchedNoChangeCount === 0)
        ? 'fehler'
        : enrichedCount > 0
          ? 'ok'
          : 'keine_aenderungen';
    const summaryParts = [
      auditSummary,
      `pros=${processedEligible}`,
      `enriched=${enrichedCount}`,
      `unchanged=${touchedNoChangeCount}`,
      `quota=${finalStats.quotaUsed}u`,
      errorCount > 0 ? `errors=${errorCount}` : '',
      stoppedEarlyReason ? `stop=${stoppedEarlyReason}` : '',
    ].filter(Boolean);
    await finishSyncRun(runId, {
      finishedAt: new Date().toISOString(),
      status,
      enriched: enrichedCount,
      errors: errorCount,
      urlsChecked: checkedVideoIds.size,
      durationMs: Date.now() - startedMs,
      summary: summaryParts.join(', '),
    });
  }

  if (args.reportOut) {
    await fs.mkdir(path.dirname(args.reportOut), { recursive: true });
    await fs.writeFile(args.reportOut, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    console.log(`Report geschrieben: ${args.reportOut}`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const apiKey = String(process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('Umgebungsvariable YOUTUBE_API_KEY fehlt.');
  }
  if (args.apply && !getD1Config().configured) {
    throw new Error('Cloudflare D1 Credentials fehlen für --apply.');
  }

  const now = new Date();
  const dataset = await loadDataset({ useD1: args.apply });
  const client = createYouTubeClient({
    apiKey,
    maxQuota: args.maxQuota,
    delayMs: args.delayMs,
  });

  if (args.auditOnly) {
    await runAuditOnly(client, dataset, args, now);
  } else {
    await runDiscovery(client, dataset, args, now);
  }
}

main().catch((err) => {
  console.error('Fehler:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
