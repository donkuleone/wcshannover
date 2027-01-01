#!/usr/bin/env node
/**
 * Builds the compact, mobile-friendly frontend summary JSON from
 * `public/data/wsdc-round-funnels-v2.json` (Zero-PII archive).
 *
 * Strips heavy per-event histograms/matrices (`yanHistogram`, `sumHistogram`,
 * `placementMatrix`, `partnerMatrix`, `headToHead`) so live report pages load
 * a small JSON instead of the full 8.4 MB archive.
 *
 * Usage:
 *   node scripts/build-round-funnel-summary.mjs          # generate summary JSON
 *   node scripts/build-round-funnel-summary.mjs --check  # verify freshness
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const INPUT_PATH = path.resolve('public/data/wsdc-round-funnels-v2.json');
const OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels-summary.json');

function inferWsdcTier(entrants) {
  if (!entrants || entrants < 5) return null;
  if (entrants < 15) return 1;
  if (entrants < 30) return 2;
  if (entrants < 60) return 3;
  if (entrants < 100) return 4;
  if (entrants < 150) return 5;
  return 6;
}

function compactRole(roleObj, finalCouples) {
  const rounds = roleObj?.rounds || {};
  const prelim = rounds.prelim || null;
  const semi = rounds.semi || null;
  const baseCount = prelim?.n ?? semi?.n ?? finalCouples ?? null;
  return {
    prelim: prelim?.n ?? null,
    prelimCallbacks: prelim?.callbacks ?? null,
    prelimAlternates: prelim?.alternates ?? null,
    semi: semi?.n ?? null,
    semiCallbacks: semi?.callbacks ?? null,
    semiAlternates: semi?.alternates ?? null,
    final: finalCouples ?? null,
    tier: inferWsdcTier(baseCount),
  };
}

export async function buildRoundFunnelSummary({ checkOnly = false } = {}) {
  const raw = await fs.readFile(INPUT_PATH, 'utf8');
  const sourceHash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
  const src = JSON.parse(raw);
  const srcEvents = Array.isArray(src.events) ? src.events : [];

  if (checkOnly) {
    let existing;
    try {
      existing = JSON.parse(await fs.readFile(OUTPUT_PATH, 'utf8'));
    } catch {
      throw new Error(`Summary missing at ${OUTPUT_PATH}`);
    }
    if (existing.sourceHash !== sourceHash || existing.sourceEventsCount !== srcEvents.length) {
      throw new Error(
        `Summary out of sync: expected hash=${sourceHash} events=${srcEvents.length}, got hash=${existing.sourceHash} events=${existing.sourceEventsCount}`,
      );
    }
    console.log(`Summary freshness check PASSED (events=${srcEvents.length}, hash=${sourceHash})`);
    return existing;
  }

  const events = srcEvents.map((ev) => {
    const ef = ev.eventFrame || {};
    const finalDivs = (ev.divisions || []).map((d) => {
      const finalCouples = d.final?.couples ?? null;
      return {
        division: d.division,
        finalSizeBucket: d.finalSizeBucket ?? null,
        directToFinal: Boolean(d.directToFinal),
        allSkateFinal: Boolean(d.allSkateFinal),
        followerSurplus: d.followerSurplus ?? null,
        panelDelta: d.panelDelta?.prelim ?? null,
        roles: {
          L: compactRole(d.roles?.L, finalCouples),
          F: compactRole(d.roles?.F, finalCouples),
        },
      };
    });

    const source = ev.source || 'unknown';
    const sourceId = String(ev.sourceId);
    const sourceUrl = source === 'scoring.dance'
      ? `https://scoring.dance/events/${sourceId}/results/`
      : source === 'eepro.com'
        ? `https://eepro.com/results/${sourceId}/`
        : null;

    return {
      source,
      sourceId,
      sourceUrl,
      name: ev.name ?? null,
      date: ev.date ?? null,
      countryCode: ef.countryCode ?? null,
      region: ef.region ?? null,
      usSubRegion: ef.usSubRegion ?? null,
      sizeBucket: ev.sizeBucket ?? 'unknown',
      eventFrame: ef,
      sideDivisions: ev.sideDivisions ?? null,
      divisions: finalDivs,
    };
  });

  const payload = {
    version: 1,
    sourceSchemaVersion: src.version ?? 2,
    sourceParserVersion: src.parserVersion ?? null,
    sourceEventsCount: srcEvents.length,
    sourceHash,
    generatedAt: new Date().toISOString(),
    events,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  const serialized = JSON.stringify(payload) + '\n';
  await fs.writeFile(OUTPUT_PATH, serialized, 'utf8');
  console.log(`Saved compact summary (${events.length} events, ${(Buffer.byteLength(serialized) / 1024).toFixed(1)} KB) to ${OUTPUT_PATH}`);
  return payload;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isCli) {
  buildRoundFunnelSummary({ checkOnly: process.argv.includes('--check') }).catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
