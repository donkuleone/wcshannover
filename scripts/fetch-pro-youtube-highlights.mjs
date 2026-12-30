#!/usr/bin/env node
/**
 * Audit & adaptive Dry-Run-Auswahl für kuratierte YouTube-Video-Highlights
 * im Pro-Radar (`sugarpush.dance/pros/`) über die YouTube Data API v3.
 *
 * Phase 1: Schreibt niemals in Cloudflare D1 (`--audit-only` oder `--dry-run`).
 * Authentifizierung strikt über HTTP-Header `X-Goog-Api-Key` (kein `?key=` in URLs).
 *
 * Aufruf:
 *   node scripts/fetch-pro-youtube-highlights.mjs --audit-only --report-out /tmp/pro-videos-audit.json
 *   node scripts/fetch-pro-youtube-highlights.mjs --dry-run --limit=15 --max-quota=3500
 *   node scripts/fetch-pro-youtube-highlights.mjs --dry-run --slugs=alyssa-mckeever,thibault-ramirez --report-out /tmp/pro-videos-dry-run.json
 *
 * Env:
 *   YOUTUBE_API_KEY
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  aggregatePros,
  buildProSlugFallbackName,
  extractYouTubeVideoId,
  getProWsdcSearchAliases,
} from '../src/lib/pros.ts';
import {
  auditExistingVideoHighlight,
  buildProYouTubeSearchQueries,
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

function parseArgs(argv) {
  const args = {
    auditOnly: false,
    dryRun: true,
    slugs: [],
    limit: 15,
    maxQuota: 3500,
    delayMs: 150,
    reportOut: '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--audit-only') {
      args.auditOnly = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--slug' && argv[i + 1]) {
      args.slugs.push(...argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    } else if (token.startsWith('--slug=')) {
      args.slugs.push(...token.slice('--slug='.length).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    } else if (token === '--slugs' && argv[i + 1]) {
      args.slugs.push(...argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    } else if (token.startsWith('--slugs=')) {
      args.slugs.push(...token.slice('--slugs='.length).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
    } else if (token === '--limit' && argv[i + 1]) {
      args.limit = Math.max(1, Math.min(200, Number(argv[++i]) || 15));
    } else if (token.startsWith('--limit=')) {
      args.limit = Math.max(1, Math.min(200, Number(token.slice('--limit='.length)) || 15));
    } else if (token === '--max-quota' && argv[i + 1]) {
      args.maxQuota = Math.max(1, Math.min(9500, Number(argv[++i]) || 3500));
    } else if (token.startsWith('--max-quota=')) {
      args.maxQuota = Math.max(1, Math.min(9500, Number(token.slice('--max-quota='.length)) || 3500));
    } else if (token === '--delay' && argv[i + 1]) {
      args.delayMs = Math.max(0, Math.min(5000, Number(argv[++i]) || 0));
    } else if (token.startsWith('--delay=')) {
      args.delayMs = Math.max(0, Math.min(5000, Number(token.slice('--delay='.length)) || 0));
    } else if (token === '--report-out' && argv[i + 1]) {
      args.reportOut = path.resolve(argv[++i]);
    } else if (token.startsWith('--report-out=')) {
      args.reportOut = path.resolve(token.slice('--report-out='.length));
    } else if (token === '--apply') {
      throw new Error('Phase 1 unterstützt nur --audit-only und --dry-run (D1-Write folgt in Phase 2).');
    }
  }

  args.slugs = Array.from(new Set(args.slugs));
  return args;
}

function sleep(ms) {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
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

async function loadDataset() {
  const eventsPayload = JSON.parse(await fs.readFile(EVENTS_PATH, 'utf8'));
  const curatedPayload = JSON.parse(await fs.readFile(PRO_PROFILES_PATH, 'utf8'));
  const aggregated = aggregatePros(eventsPayload.events || [], { todayIso: eventsPayload.todayIso });
  const aggBySlug = new Map(aggregated.map((p) => [p.slug, p]));
  const profiles = curatedPayload.profiles || {};
  return { aggBySlug, profiles };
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

async function runAuditOnly(client, dataset, args, now) {
  const { aggBySlug, profiles } = dataset;
  const items = [];
  const allIds = [];

  for (const [slug, curated] of Object.entries(profiles)) {
    const vids = Array.isArray(curated?.videoHighlights) ? curated.videoHighlights : [];
    const displayName = resolveDisplayName(slug, aggBySlug, profiles);
    const aliases = getProWsdcSearchAliases(slug, displayName);
    vids.forEach((vid, idx) => {
      const videoId = extractYouTubeVideoId(vid.url);
      if (videoId) allIds.push(videoId);
      items.push({ slug, displayName, aliases, idx, vid, videoId });
    });
  }

  console.log(`Audit: ${items.length} Bestands-Videos aus ${Object.keys(profiles).length} Profilen (${new Set(allIds).size} eindeutige Video-IDs).`);
  const rawById = await client.fetchVideosByIds(allIds);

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
      profiles: Object.keys(profiles).length,
      videos: entries.length,
      uniqueVideoIds: new Set(allIds).size,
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

async function runDryRunDiscovery(client, dataset, args, now) {
  const { aggBySlug, profiles } = dataset;
  const recentCutoffIso = new Date(now.getTime() - 24 * 30.4375 * 86400 * 1000).toISOString();

  let targetSlugs = [];
  if (args.slugs.length > 0) {
    targetSlugs = args.slugs;
  } else {
    targetSlugs = Object.keys(profiles)
      .filter((slug) => {
        const name = resolveDisplayName(slug, aggBySlug, profiles);
        return isProEligibleForVideos(name, aggBySlug.get(slug) || null, profiles[slug]);
      })
      .sort((a, b) => (aggBySlug.get(b)?.eventCount || 0) - (aggBySlug.get(a)?.eventCount || 0))
      .slice(0, args.limit);
  }

  const results = [];
  let skippedIneligible = 0;

  for (const slug of targetSlugs) {
    const pro = aggBySlug.get(slug) || null;
    const curated = profiles[slug];
    const displayName = resolveDisplayName(slug, aggBySlug, profiles);
    const eligiblePro = isProEligibleForVideos(displayName, pro, curated);
    const aliases = getProWsdcSearchAliases(slug, displayName);
    const existing = Array.isArray(curated?.videoHighlights) ? curated.videoHighlights : [];

    if (!eligiblePro) {
      skippedIneligible += 1;
      console.log(`⏭  ${slug} (${displayName}): übersprungen gemäß YT-E1 (unterhalb Advanced / kein WSDC-/Pro-Event).`);
      results.push({ slug, name: displayName, eligible: false, existing, skippedReason: 'yt_e1_ineligible' });
      continue;
    }

    const beforeStats = client.getStats();
    const queries = buildProYouTubeSearchQueries(displayName, aliases);
    const knownRawById = new Map();
    const candidateIds = new Set();

    let stoppedByQuota = false;
    let searchLog = [];

    try {
      // Call 1: Primäre Relevanz-Suche
      const ids1 = await client.searchVideos({ q: queries.primary, order: 'relevance', maxResults: 25 });
      searchLog.push({ step: 'primary', q: queries.primary, order: 'relevance', found: ids1.length });
      for (const id of ids1) candidateIds.add(id);

      // Bestehende Video-IDs direkt im selben videos.list-Batch mitprüfen (Alt-vs.-Neu!)
      const existingIds = existing.map((v) => extractYouTubeVideoId(v.url)).filter(Boolean);
      const batch1Ids = Array.from(new Set([...candidateIds, ...existingIds]));
      const raw1 = await client.fetchVideosByIds(batch1Ids);
      for (const [id, item] of raw1.entries()) knownRawById.set(id, item);

      let evals = Array.from(candidateIds)
        .map((id) => knownRawById.get(id))
        .filter(Boolean)
        .map((raw) => parseYouTubeVideoItem(raw, now))
        .filter(Boolean)
        .map((parsed) => evaluateYouTubeCandidate(parsed, aliases));

      let selection = selectBestVideoHighlights(evals);

      // Call 2 (adaptiv gemäß YT-E3): nur wenn ein Slot leer oder schwach ist
      if (selection.needsSecondSearch !== 'none') {
        const eligibleCount = evals.filter((e) => e.eligible).length;
        let step2 = null;
        if (selection.needsSecondSearch === 'recent') {
          step2 = { step: 'recent', q: queries.recent, order: 'relevance', publishedAfter: recentCutoffIso };
        } else if (selection.needsSecondSearch === 'classic') {
          step2 = { step: 'classic', q: queries.classic, order: 'viewCount', publishedAfter: '' };
        } else if (queries.aliasFallback && eligibleCount === 0) {
          step2 = { step: 'alias_fallback', q: queries.aliasFallback, order: 'relevance', publishedAfter: '' };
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
          for (const [id, item] of raw2.entries()) knownRawById.set(id, item);
        }

        evals = Array.from(candidateIds)
          .map((id) => knownRawById.get(id))
          .filter(Boolean)
          .map((raw) => parseYouTubeVideoItem(raw, now))
          .filter(Boolean)
          .map((parsed) => evaluateYouTubeCandidate(parsed, aliases));

        selection = selectBestVideoHighlights(evals);
      }

      const afterStats = client.getStats();
      const quotaForPro = afterStats.quotaUsed - beforeStats.quotaUsed;

      const existingEnriched = existing.map((v, idx) => {
        const vidId = extractYouTubeVideoId(v.url);
        const raw = vidId ? knownRawById.get(vidId) : undefined;
        const audit = auditExistingVideoHighlight(slug, displayName, idx, v, raw, aliases, now);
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

      const rejectCounts = {};
      for (const e of evals) {
        for (const r of e.rejectReasons) inc(rejectCounts, r);
      }

      const row = {
        slug,
        name: displayName,
        eligible: true,
        wsdcDivision: curated?.wsdcDivision || curated?.wsdcSummary?.primary?.highestDivisionName || null,
        aliases,
        quotaUsed: quotaForPro,
        searchLog,
        candidatesTotal: evals.length,
        candidatesEligible: evals.filter((e) => e.eligible).length,
        rejectCounts,
        needsSecondSearchAfter: selection.needsSecondSearch,
        existing: existingEnriched,
        selected: {
          recent: compactMetric(selection.recent),
          classic: compactMetric(selection.classic),
          highlights: selection.highlights,
        },
      };
      results.push(row);

      const rec = row.selected.recent;
      const cls = row.selected.classic;
      console.log(
        `\n[${quotaForPro}u] ${displayName} (${slug}) — ${row.candidatesEligible}/${row.candidatesTotal} eligible | Suchen: ${searchLog.length}`,
      );
      console.log(`  ALT (${existingEnriched.length}): ${existingEnriched.map((x) => `${x.kind}:${x.year} ${x.live?.duration || '?'} (${x.live?.likes ?? '—'}L/${x.live?.views ?? '?'}V) [${x.status}] "${x.title}"`).join(' | ') || '—'}`);
      console.log(
        `  NEU recent : ${rec ? `${rec.year} ${rec.duration} (${rec.likes ?? '—'}L/${rec.views}V) [${rec.formatKind}] score=${rec.recentScore} "${rec.title}"` : '—'}`,
      );
      console.log(
        `  NEU classic: ${cls ? `${cls.year} ${cls.duration} (${cls.likes ?? '—'}L/${cls.views}V) [${cls.formatKind}] score=${cls.classicScore} "${cls.title}"` : '—'}`,
      );
    } catch (err) {
      if (err?.code === 'QUOTA_GUARD') {
        console.warn(`\n⚠ Stopp wegen Quota-Guard bei ${slug}: ${err.message}`);
        stoppedByQuota = true;
      } else {
        throw err;
      }
    }

    if (stoppedByQuota) break;
  }

  const finalStats = client.getStats();
  const report = {
    generatedAt: now.toISOString(),
    mode: 'dry-run',
    quota: finalStats,
    maxQuota: args.maxQuota,
    requestedCount: targetSlugs.length,
    processedEligible: results.filter((r) => r.eligible).length,
    skippedIneligible,
    avgQuotaPerEligiblePro:
      results.filter((r) => r.eligible).length > 0
        ? Math.round(finalStats.quotaUsed / results.filter((r) => r.eligible).length)
        : 0,
    results,
  };

  console.log(`\n=== DRY-RUN SUMMARY ===`);
  console.log(
    `Quota gesamt: ${finalStats.quotaUsed} Units (${finalStats.searchCalls}× search.list, ${finalStats.videoBatchCalls}× videos.list) | Ø ${report.avgQuotaPerEligiblePro} Units/Pro | Übersprungen (YT-E1): ${skippedIneligible}`,
  );

  if (args.reportOut) {
    await fs.mkdir(path.dirname(args.reportOut), { recursive: true });
    await fs.writeFile(args.reportOut, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    console.log(`Dry-Run-Report geschrieben: ${args.reportOut}`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const apiKey = String(process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('Umgebungsvariable YOUTUBE_API_KEY fehlt.');
  }

  const now = new Date();
  const dataset = await loadDataset();
  const client = createYouTubeClient({
    apiKey,
    maxQuota: args.maxQuota,
    delayMs: args.delayMs,
  });

  if (args.auditOnly) {
    await runAuditOnly(client, dataset, args, now);
  } else {
    await runDryRunDiscovery(client, dataset, args, now);
  }
}

main().catch((err) => {
  console.error('Fehler:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
