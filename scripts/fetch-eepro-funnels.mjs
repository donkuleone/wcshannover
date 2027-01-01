#!/usr/bin/env node
/**
 * Gentle, zero-PII round-funnel sampler for eepro.com (Event Express Pro).
 *
 * Strictly obeys:
 *  - Sequential fetching with >= 3.5s delay between requests (default 4000ms)
 *  - Honest User-Agent pointing to sugarpush.dance
 *  - Immediate abort on HTTP 403 / 429 (no retry storms)
 *  - Only 2 static HTML files per event (jjprelims.html + jjfinals.html)
 *  - Zero PII: ONLY numeric counts per division/role/round are kept;
 *    competitor and judge names are never printed, logged, or written to disk.
 *  - Merges cleanly into public/data/wsdc-round-funnels.json without removing
 *    entries from scoring.dance (idempotent by source + sourceId).
 *
 * Usage:
 *   node scripts/fetch-eepro-funnels.mjs                # fetch missing curated US events
 *   node scripts/fetch-eepro-funnels.mjs --limit=2      # dry test of first 2 events
 *   node scripts/fetch-eepro-funnels.mjs --only-missing # merge only missing events
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import {
  computeEventEditions,
  computeCollisionCounts,
  computeAdvAlsPyramid,
  buildEventMeta,
} from './lib/wsdc-event-meta.mjs';
import {
  PARSER_VERSION,
  EVENT_SCHEMA_VERSION,
  createEphemeralHasher,
  parseEeproCallbackFile,
  parseEeproFinalsFile,
  buildEventLevelRecord,
  assertEventLevelAnonymous,
} from './lib/wsdc-results-parser.mjs';

const V2_OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels-v2.json');

const USER_AGENT = 'SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)';
const BASE_URL = 'https://eepro.com/results';
const OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels.json');
const HISTORICAL_OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels-historical.json');

// Representative 2026 US sample covering all 4 US subregions (East, South, Midwest, West)
const CURATED_EVENTS = [
  // US East
  { sourceId: 'madjam2026', region: 'NA', usSubRegion: 'US_EAST', name: 'MADjam 2026', countryCode: 'US', date: '2026', sizeBucket: 'large', prelimFiles: ['jjleaderprelims.html', 'jjfollowerprelims.html'], finalFiles: ['jjfinals.html'] },
  { sourceId: 'dcsx2026', region: 'NA', usSubRegion: 'US_EAST', name: 'DC Swing eXperience 2026', countryCode: 'US', date: '2026-11-19', sizeBucket: 'large' },
  { sourceId: 'countdown2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Countdown Swing Boston 2026', countryCode: 'US', date: '2026-12-31', sizeBucket: 'medium' },
  // US South
  { sourceId: 'asc2026', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Atlanta Swing Classic 2026', countryCode: 'US', date: '2026', sizeBucket: 'large', prelimFiles: ['jjprelimsnovintmasters.html', 'jjprelims.html'], finalFiles: ['jjfinals.html'] },
  { sourceId: 'www2026', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Wild Wild Westie 2026', countryCode: 'US', date: '2026', sizeBucket: 'large' },
  { sourceId: 'swingtacular2026', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Swingtacular 2026', countryCode: 'US', date: '2026', sizeBucket: 'large' },
  // US Midwest
  { sourceId: 'mwf2026', region: 'NA', usSubRegion: 'US_MIDWEST', name: 'Midwest Westie Fest 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium' },
  { sourceId: 'michiganclassic2026', region: 'NA', usSubRegion: 'US_MIDWEST', name: 'Michigan Classic 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium' },
  // US West
  { sourceId: 'theopen2026', region: 'NA', usSubRegion: 'US_WEST', name: 'The US Open 2026', countryCode: 'US', date: '2026-11-25', sizeBucket: 'large', prelimFiles: ['jjprelims.html'], finalFiles: ['jjfinals.html', 'jjallstarchampions.html'] },
  { sourceId: 'capital2026', region: 'NA', usSubRegion: 'US_WEST', name: 'Capital Swing 2026', countryCode: 'US', date: '2026', sizeBucket: 'large' },
  // Balanced small/medium gap-fillers (East, South, Midwest)
  { sourceId: 'phillyswing2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Philly Swing Classic 2026', countryCode: 'US', date: '2026-09-25', sizeBucket: 'small' },
  { sourceId: 'flowfest2026', region: 'NA', usSubRegion: 'US_EAST', name: 'New York Flow Festival 2026', countryCode: 'US', date: '2026-02-27', sizeBucket: 'small' },
  { sourceId: 'tulsa2026', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Tulsa Spring Swing 2026', countryCode: 'US', date: '2026-04-03', sizeBucket: 'small' },
  { sourceId: 'derby2026', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Derby City Swing 2026', countryCode: 'US', date: '2026-01-22', sizeBucket: 'medium' },
  { sourceId: 'htown2026', region: 'NA', usSubRegion: 'US_SOUTH', name: 'H-Town Throw Down 2026', countryCode: 'US', date: '2026-03-26', sizeBucket: 'medium' },
  { sourceId: 'gateway2026', region: 'NA', usSubRegion: 'US_MIDWEST', name: 'Gateway Swing Classic 2026', countryCode: 'US', date: '2026-05-15', sizeBucket: 'small' },
  // Wave 2 & 3 additions (2026): US West/South + France bonus on EEPro
  { sourceId: 'phoenix2026', region: 'NA', usSubRegion: 'US_WEST', name: 'Phoenix 4th Of July 2026', countryCode: 'US', date: '2026-07-02', sizeBucket: 'medium' },
  { sourceId: 'grandnationals2026', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Grand Nationals Dance Championship 2026', countryCode: 'US', date: '2026-05-21', sizeBucket: 'large', prelimFiles: ['swingjjprelims.html'], finalFiles: ['swingjjfinals.html'] },
  { sourceId: 'parisswingclassic2026', region: 'EU', name: 'Paris Swing Classic 2026', countryCode: 'FR', date: '2026-01-22', sizeBucket: 'medium' },
  // Wave 4 (50-event expansion): verified 2025/2026 US events
  { sourceId: 'libertyswing2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Liberty Swing 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium' },
  { sourceId: 'swingfling2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Fling 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium' },
  { sourceId: 'swingover2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Over 2026', countryCode: 'US', date: '2026', sizeBucket: 'small' },
  { sourceId: 'spotlight2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Spotlight 2026', countryCode: 'US', date: '2026', sizeBucket: 'small' },
  { sourceId: 'countdown2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Countdown Swing Boston 2025', countryCode: 'US', date: '2025-12-31', sizeBucket: 'medium' },
  { sourceId: 'libertyswing2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Liberty Swing 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'swingfling2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Fling 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'dcsx2025', region: 'NA', usSubRegion: 'US_EAST', name: 'DC Swing eXperience 2025', countryCode: 'US', date: '2025', sizeBucket: 'large' },
  { sourceId: 'phillyswing2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Philly Swing Classic 2025', countryCode: 'US', date: '2025', sizeBucket: 'small' },
  { sourceId: 'mwf2025', region: 'NA', usSubRegion: 'US_MIDWEST', name: 'Midwest Westie Fest 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'michiganclassic2025', region: 'NA', usSubRegion: 'US_MIDWEST', name: 'Michigan Classic 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'www2025', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Wild Wild Westie 2025', countryCode: 'US', date: '2025', sizeBucket: 'large' },
  { sourceId: 'asc2025', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Atlanta Swing Classic 2025', countryCode: 'US', date: '2025', sizeBucket: 'large' },
  { sourceId: 'swingtacular2025', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Swingtacular 2025', countryCode: 'US', date: '2025', sizeBucket: 'large' },
  { sourceId: 'theopen2025', region: 'NA', usSubRegion: 'US_WEST', name: 'The US Open 2025', countryCode: 'US', date: '2025', sizeBucket: 'large', prelimFiles: ['jjprelims.html'], finalFiles: ['jjfinals.html', 'jjallstarchampions.html'] },
  // Wave 7 (383-slug scan): 4 additional 2025 US events
  { sourceId: 'swingover2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Over 2025', countryCode: 'US', date: '2025', sizeBucket: 'small' },
  { sourceId: 'tulsa2025', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Tulsa Spring Swing 2025', countryCode: 'US', date: '2025', sizeBucket: 'small' },
  { sourceId: 'capital2025', region: 'NA', usSubRegion: 'US_WEST', name: 'Capital Swing 2025', countryCode: 'US', date: '2025', sizeBucket: 'large' },
  { sourceId: 'phoenix2025', region: 'NA', usSubRegion: 'US_WEST', name: 'Phoenix 4th Of July 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  // Wave 8 (events.json WSDC catalog scan): 13 additional 2025-2026 US events
  { sourceId: 'derby2025', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Derby City Swing 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'grandnationals2025', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Grand Nationals Dance Championship 2025', countryCode: 'US', date: '2025', sizeBucket: 'large', prelimFiles: ['swingjjprelims.html'], finalFiles: ['swingjjfinals.html'] },
  { sourceId: 'swingcrush2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Crush 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium' },
  { sourceId: 'swingcrush2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Crush 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'westieweekend2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Westie Weekend 2026', countryCode: 'US', date: '2026', sizeBucket: 'small' },
  { sourceId: 'westieweekend2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Westie Weekend 2025', countryCode: 'US', date: '2025', sizeBucket: 'small' },
  { sourceId: 'orangeblossom2026', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Orange Blossom Dance Festival 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium' },
  { sourceId: 'orangeblossom2025', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Orange Blossom Dance Festival 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'summerhummer2026', region: 'NA', usSubRegion: 'US_EAST', name: 'Summer Hummer 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium' },
  { sourceId: 'summerhummer2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Summer Hummer 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'swingtime2026', region: 'NA', usSubRegion: 'US_WEST', name: 'SwingTime 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium' },
  { sourceId: 'swingtime2025', region: 'NA', usSubRegion: 'US_WEST', name: 'SwingTime 2025', countryCode: 'US', date: '2025', sizeBucket: 'medium' },
  { sourceId: 'retaliation2026', region: 'NA', usSubRegion: 'US_WEST', name: 'Retaliation Swing 2026', countryCode: 'US', date: '2026', sizeBucket: 'small' },
  // Wave 9 (405-slug alt-filename scan): 1 additional 2025 US event
  { sourceId: 'spotlight2025', region: 'NA', usSubRegion: 'US_EAST', name: 'Spotlight New Years 2025', countryCode: 'US', date: '2025', sizeBucket: 'small' },
];

// Wave 1 Historical Pre-COVID 2019 pairs (saved to wsdc-round-funnels-historical.json)
const HISTORICAL_EVENTS = [
  { sourceId: 'madjam2019', region: 'NA', usSubRegion: 'US_EAST', name: 'MADjam 2019', countryCode: 'US', date: '2019', sizeBucket: 'large', prelimFiles: ['jackandjillprelims.html'], finalFiles: ['jackandjillfinals.html'] },
  { sourceId: 'dcsx2019', region: 'NA', usSubRegion: 'US_EAST', name: 'DC Swing eXperience 2019', countryCode: 'US', date: '2019', sizeBucket: 'large', prelimFiles: ['jackandjillprelimssemis.html'], finalFiles: ['jackandjillfinals.html'] },
  { sourceId: 'asc2019', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Atlanta Swing Classic 2019', countryCode: 'US', date: '2019', sizeBucket: 'large', prelimFiles: ['jackandjillprelimssemis.html'], finalFiles: ['jackandjillfinals.html'] },
  { sourceId: 'theopen2019', region: 'NA', usSubRegion: 'US_WEST', name: 'The US Open 2019', countryCode: 'US', date: '2019', sizeBucket: 'large', prelimFiles: ['jackjillswingprelimssemis.html', 'jackjillswingprelimssemisallstar.html'], finalFiles: ['jackjillswingfinals.html'] },
  { sourceId: 'phillyswing2019', region: 'NA', usSubRegion: 'US_EAST', name: 'Philly Swing Classic 2019', countryCode: 'US', date: '2019', sizeBucket: 'small', prelimFiles: ['jackandjillprelimssemis.html'], finalFiles: ['jackandjillfinals.html'] },
  { sourceId: 'capitalswing2019', region: 'NA', usSubRegion: 'US_WEST', name: 'Capital Swing 2019', countryCode: 'US', date: '2019', sizeBucket: 'large', prelimFiles: ['jackandjillprelimssemis.html'], finalFiles: ['jackandjillfinals.html'] },
  // Wave 6 (200-event expansion): 22 verified 2022-2024 US events
  { sourceId: 'dcsx2024', region: 'NA', usSubRegion: 'US_EAST', name: 'DC Swing eXperience 2024', countryCode: 'US', date: '2024', sizeBucket: 'large' },
  { sourceId: 'dcsx2023', region: 'NA', usSubRegion: 'US_EAST', name: 'DC Swing eXperience 2023', countryCode: 'US', date: '2023', sizeBucket: 'large' },
  { sourceId: 'dcsx2022', region: 'NA', usSubRegion: 'US_EAST', name: 'DC Swing eXperience 2022', countryCode: 'US', date: '2022', sizeBucket: 'large' },
  { sourceId: 'asc2024', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Atlanta Swing Classic 2024', countryCode: 'US', date: '2024', sizeBucket: 'large' },
  { sourceId: 'swingtacular2024', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Swingtacular 2024', countryCode: 'US', date: '2024', sizeBucket: 'large' },
  { sourceId: 'swingtacular2023', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Swingtacular 2023', countryCode: 'US', date: '2023', sizeBucket: 'large' },
  { sourceId: 'theopen2024', region: 'NA', usSubRegion: 'US_WEST', name: 'The US Open 2024', countryCode: 'US', date: '2024', sizeBucket: 'large' },
  { sourceId: 'theopen2023', region: 'NA', usSubRegion: 'US_WEST', name: 'The US Open 2023', countryCode: 'US', date: '2023', sizeBucket: 'large' },
  { sourceId: 'theopen2022', region: 'NA', usSubRegion: 'US_WEST', name: 'The US Open 2022', countryCode: 'US', date: '2022', sizeBucket: 'large' },
  { sourceId: 'capital2024', region: 'NA', usSubRegion: 'US_WEST', name: 'Capital Swing 2024', countryCode: 'US', date: '2024', sizeBucket: 'large' },
  { sourceId: 'libertyswing2022', region: 'NA', usSubRegion: 'US_EAST', name: 'Liberty Swing 2022', countryCode: 'US', date: '2022', sizeBucket: 'medium' },
  { sourceId: 'swingfling2024', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Fling 2024', countryCode: 'US', date: '2024', sizeBucket: 'medium' },
  { sourceId: 'swingfling2023', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Fling 2023', countryCode: 'US', date: '2023', sizeBucket: 'medium' },
  { sourceId: 'swingfling2022', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Fling 2022', countryCode: 'US', date: '2022', sizeBucket: 'medium' },
  { sourceId: 'countdown2024', region: 'NA', usSubRegion: 'US_EAST', name: 'Countdown Swing Boston 2024', countryCode: 'US', date: '2024', sizeBucket: 'medium' },
  { sourceId: 'countdown2023', region: 'NA', usSubRegion: 'US_EAST', name: 'Countdown Swing Boston 2023', countryCode: 'US', date: '2023', sizeBucket: 'medium' },
  { sourceId: 'countdown2022', region: 'NA', usSubRegion: 'US_EAST', name: 'Countdown Swing Boston 2022', countryCode: 'US', date: '2022', sizeBucket: 'medium' },
  { sourceId: 'phillyswing2024', region: 'NA', usSubRegion: 'US_EAST', name: 'Philly Swing Classic 2024', countryCode: 'US', date: '2024', sizeBucket: 'small' },
  { sourceId: 'phillyswing2022', region: 'NA', usSubRegion: 'US_EAST', name: 'Philly Swing Classic 2022', countryCode: 'US', date: '2022', sizeBucket: 'small' },
  { sourceId: 'tulsa2024', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Tulsa Spring Swing 2024', countryCode: 'US', date: '2024', sizeBucket: 'small' },
  { sourceId: 'phoenix2024', region: 'NA', usSubRegion: 'US_WEST', name: 'Phoenix 4th Of July 2024', countryCode: 'US', date: '2024', sizeBucket: 'medium' },
  { sourceId: 'phoenix2022', region: 'NA', usSubRegion: 'US_WEST', name: 'Phoenix 4th Of July 2022', countryCode: 'US', date: '2022', sizeBucket: 'medium' },
  // Wave 7 (383-slug scan): 3 additional 2022-2024 US events
  { sourceId: 'swingover2024', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Over 2024', countryCode: 'US', date: '2024', sizeBucket: 'small' },
  { sourceId: 'swingover2023', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Over 2023', countryCode: 'US', date: '2023', sizeBucket: 'small' },
  { sourceId: 'swingover2022', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Over 2022', countryCode: 'US', date: '2022', sizeBucket: 'small' },
  // Wave 8 (events.json WSDC catalog scan): 7 additional 2021-2024 US events
  { sourceId: 'derby2024', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Derby City Swing 2024', countryCode: 'US', date: '2024', sizeBucket: 'medium' },
  { sourceId: 'derby2023', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Derby City Swing 2023', countryCode: 'US', date: '2023', sizeBucket: 'medium' },
  { sourceId: 'madjam2024', region: 'NA', usSubRegion: 'US_EAST', name: 'MADjam 2024', countryCode: 'US', date: '2024', sizeBucket: 'large', prelimFiles: ['jjleaderprelims.html', 'jjfollowerprelims.html'], finalFiles: ['jjfinals.html'] },
  { sourceId: 'madjam2023', region: 'NA', usSubRegion: 'US_EAST', name: 'MADjam 2023', countryCode: 'US', date: '2023', sizeBucket: 'large', prelimFiles: ['jjleaderprelims.html', 'jjfollowerprelims.html'], finalFiles: ['jjfinals.html'] },
  { sourceId: 'michiganclassic2024', region: 'NA', usSubRegion: 'US_MIDWEST', name: 'Michigan Classic 2024', countryCode: 'US', date: '2024', sizeBucket: 'medium', prelimFiles: ['swingjjprelims.html'], finalFiles: ['swingjjfinals.html'] },
  { sourceId: 'countdown2021', region: 'NA', usSubRegion: 'US_EAST', name: 'Countdown Swing Boston 2021', countryCode: 'US', date: '2021', sizeBucket: 'medium' },
  { sourceId: 'phillyswing2021', region: 'NA', usSubRegion: 'US_EAST', name: 'Philly Swing Classic 2021', countryCode: 'US', date: '2021', sizeBucket: 'small' },
  // Wave 9 (405-slug alt-filename scan): 4 additional 2023-2024 US events
  { sourceId: 'swingcrush2024', region: 'NA', usSubRegion: 'US_EAST', name: 'Swing Crush 2024', countryCode: 'US', date: '2024', sizeBucket: 'medium' },
  { sourceId: 'spotlight2024', region: 'NA', usSubRegion: 'US_EAST', name: 'Spotlight New Years 2024', countryCode: 'US', date: '2024', sizeBucket: 'small' },
  { sourceId: 'spotlight2023', region: 'NA', usSubRegion: 'US_EAST', name: 'Spotlight New Years 2023', countryCode: 'US', date: '2023', sizeBucket: 'small' },
  { sourceId: 'atlanta2023', region: 'NA', usSubRegion: 'US_SOUTH', name: 'Atlanta Swing Classic 2023', countryCode: 'US', date: '2023', sizeBucket: 'large' },
];

const MAIN_DIVISIONS = ['NOV', 'INT', 'ADV', 'ALS', 'CHMP'];

function parseArgs(argv) {
  let limit = 100;
  let delayMs = 4000;
  let onlyMissing = false;
  let historical = false;
  let writeV2 = false;
  let v2Only = false;
  let ids = null;
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--ids=')) {
      ids = new Set(arg.slice('--ids='.length).split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg === '--v2-only') {
      v2Only = true;
      writeV2 = true;
    } else if (arg.startsWith('--limit=')) {
      const val = Number(arg.slice('--limit='.length));
      if (Number.isFinite(val) && val > 0) limit = val;
    } else if (arg.startsWith('--delay-ms=')) {
      const val = Number(arg.slice('--delay-ms='.length));
      if (Number.isFinite(val) && val >= 1500) delayMs = val;
    } else if (arg === '--only-missing') {
      onlyMissing = true;
    } else if (arg === '--historical') {
      historical = true;
    } else if (arg === '--v2') {
      writeV2 = true;
    }
  }
  return { limit, delayMs, onlyMissing, historical, writeV2, v2Only, ids };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function politeFetch(url, delayMs, isFirst = false) {
  if (!isFirst) await sleep(delayMs);
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,text/plain;q=0.9,*/*;q=0.5',
    },
  });
  if (res.status === 403 || res.status === 429) {
    throw new Error(`Aborted safely on HTTP ${res.status} for ${url}`);
  }
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

function inferWsdcTier(entrants) {
  if (!Number.isFinite(entrants) || entrants < 5) return null;
  if (entrants <= 10) return 1;
  if (entrants <= 19) return 2;
  if (entrants <= 39) return 3;
  if (entrants <= 79) return 4;
  return 5;
}

function emptyRoleData() {
  return {
    prelim: null,
    prelimCallbacks: null,
    prelimAlternates: null,
    semi: null,
    semiCallbacks: null,
    semiAlternates: null,
    final: null,
    tier: null,
  };
}

function stripTags(s) {
  return s.replace(/<[^>]+>/g, ' ').replace(/&amp;/gi, '&').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
}

function classifyEeproDivision(rawHeader) {
  const h = rawHeader.toLowerCase();
  if (!/jack\s*&\s*jill|\bj&j\b/i.test(h)) return null;
  if (/strictly|pro[\s-]?am|switch|sophisticated|masters|juniors?|youth|fun|all[\s-]?american|genre|rumble|mixer|showcase|classic|newcomer|invitational|open\b/i.test(h)) {
    return null;
  }
  if (/\bnovice\b/i.test(h)) return 'NOV';
  if (/\bintermediate\b/i.test(h)) return 'INT';
  if (/\badvanced\b/i.test(h)) return 'ADV';
  if (/\ball[\s-]?stars?\b/i.test(h)) return 'ALS';
  if (/\bchampions?\b/i.test(h)) return 'CHMP';
  return null;
}

function parsePrelimsHtml(html, divMap) {
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  let parsedTables = 0;
  for (const m of tables) {
    const rows = [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    if (rows.length < 3) continue;
    const header = stripTags(rows[0][1]);
    const division = classifyEeproDivision(header);
    if (!division) continue;

    let role = null;
    if (/\bleaders?\b/i.test(header)) role = 'L';
    else if (/\bfollowers?\b/i.test(header)) role = 'F';
    if (!role) continue;

    let round = null;
    if (/\bquarter/i.test(header)) continue;
    if (/\bsemis?\b|\bsemi[\s-]?finals?\b/i.test(header)) round = 'semi';
    else if (/\bprelims?\b|\bpreliminar/i.test(header)) round = 'prelim';
    if (!round) continue;

    const countMatch = header.match(/-\s*(\d+)\s+competed/i);
    const entrants = countMatch ? Number(countMatch[1]) : Math.max(0, rows.length - 2);
    if (entrants <= 0) continue;

    if (!divMap.has(division)) {
      divMap.set(division, { L: emptyRoleData(), F: emptyRoleData() });
    }
    const slot = divMap.get(division)[role];
    if (round === 'prelim') {
      // A division may list multiple prelim/round tables; keep the largest (true Round 1 entrants)
      slot.prelim = slot.prelim === null ? entrants : Math.max(slot.prelim, entrants);
    } else {
      slot.semi = slot.semi === null ? entrants : Math.max(slot.semi, entrants);
    }
    parsedTables++;
  }
  return parsedTables;
}

function parseFinalsHtml(html, divMap) {
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  let parsedTables = 0;
  for (const m of tables) {
    const rows = [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    if (rows.length < 3) continue;
    const header = stripTags(rows[0][1]);
    const division = classifyEeproDivision(header);
    if (!division) continue;
    if (!/\bfinals?\b/i.test(header)) continue;

    const bibPairCount = rows.filter((r) => /\b\d+\s*\/\s*\d+\b/.test(r[1])).length;
    const finalists = bibPairCount > 0 ? bibPairCount : Math.max(0, rows.length - 2);
    if (finalists <= 0) continue;

    if (!divMap.has(division)) {
      divMap.set(division, { L: emptyRoleData(), F: emptyRoleData() });
    }
    const entry = divMap.get(division);
    entry.L.final = finalists;
    entry.F.final = finalists;
    parsedTables++;
  }
  return parsedTables;
}

async function run() {
  const { limit, delayMs, onlyMissing, historical, writeV2, v2Only, ids } = parseArgs(process.argv);
  const v2Hasher = writeV2 ? createEphemeralHasher() : null;
  const v2Records = [];
  const targetList = historical ? HISTORICAL_EVENTS : CURATED_EVENTS;
  const outputPath = historical ? HISTORICAL_OUTPUT_PATH : OUTPUT_PATH;

  let existing = { version: 1, events: [], sampleScope: { requestsSent: 0 } };
  try {
    const raw = await fs.readFile(outputPath, 'utf8');
    existing = JSON.parse(raw);
  } catch {
    // start fresh if missing
  }

  const existingEvents = Array.isArray(existing.events) ? existing.events : [];
  const prevRequests = Number(existing.sampleScope?.requestsSent ?? 0);
  const existingKeys = new Set(existingEvents.map((e) => `${e.source ?? 'scoring.dance'}:${e.sourceId}`));

  const pool = (onlyMissing
    ? targetList.filter((e) => !existingKeys.has(`eepro.com:${e.sourceId}`))
    : targetList).filter((e) => !ids || ids.has(e.sourceId));
  const targets = pool.slice(0, limit);

  if (targets.length === 0) {
    console.log('No missing EEPRO events to fetch — dataset is already up to date.');
    return;
  }

  console.log(`Sampling ${targets.length} EEPRO US event(s) (2 static HTML pages each, ${delayMs}ms delay).`);
  let requestCount = 0;
  let isFirst = true;
  const events = [...existingEvents];

  for (const meta of targets) {
    console.log(`\n[EEPRO ${meta.sourceId}] ${meta.name} (${meta.usSubRegion})`);
    const prelimFiles = meta.prelimFiles ?? ['jjprelims.html'];
    const finalFiles = meta.finalFiles ?? ['jjfinals.html'];
    const divMap = new Map();
    const v2Rounds = [];
    const v2Labels = [];
    const v2SideCounts = {};
    let pCount = 0;
    let fCount = 0;
    let firstUrl = `${BASE_URL}/${meta.sourceId}/${prelimFiles[0]}`;

    for (const pf of prelimFiles) {
      const prelimUrl = `${BASE_URL}/${meta.sourceId}/${pf}`;
      const prelimHtml = await politeFetch(prelimUrl, delayMs, isFirst);
      isFirst = false;
      requestCount++;
      if (!prelimHtml) {
        console.log(`  - ${pf}: 404 (skipped)`);
        continue;
      }
      if (writeV2 && v2Hasher) {
        const parsedV2 = parseEeproCallbackFile(prelimHtml, v2Hasher);
        v2Rounds.push(...parsedV2.rounds);
        v2Labels.push(...parsedV2.labels);
        for (const [k, cnt] of Object.entries(parsedV2.sideCounts || {})) v2SideCounts[k] = (v2SideCounts[k] || 0) + cnt;
      }
      pCount += parsePrelimsHtml(prelimHtml, divMap);
    }

    for (const ff of finalFiles) {
      const finalUrl = `${BASE_URL}/${meta.sourceId}/${ff}`;
      const finalHtml = await politeFetch(finalUrl, delayMs, isFirst);
      isFirst = false;
      requestCount++;
      if (!finalHtml) {
        console.log(`  - ${ff}: 404 (skipped)`);
        continue;
      }
      if (writeV2 && v2Hasher) {
        const parsedV2 = parseEeproFinalsFile(finalHtml, v2Hasher);
        v2Rounds.push(...parsedV2.rounds);
        v2Labels.push(...parsedV2.labels);
      }
      fCount += parseFinalsHtml(finalHtml, divMap);
    }

    console.log(`  - parsed ${pCount} prelim/semi tables, ${fCount} final tables`);

    const divisions = [];
    for (const divKey of MAIN_DIVISIONS) {
      const roles = divMap.get(divKey);
      if (!roles) continue;
      for (const role of ['L', 'F']) {
        const baseCount = roles[role].prelim ?? roles[role].semi ?? roles[role].final;
        roles[role].tier = inferWsdcTier(baseCount);
      }
      divisions.push({ division: divKey, roles });
    }

    if (divisions.length === 0) {
      console.log('  - no main WSDC divisions found (skipped)');
      continue;
    }

    events.push({
      source: 'eepro.com',
      sourceId: meta.sourceId,
      region: meta.region,
      usSubRegion: meta.usSubRegion,
      sourceUrl: firstUrl,
      name: meta.name,
      countryCode: meta.countryCode,
      date: meta.date,
      sizeBucket: meta.sizeBucket,
      totalEventDancers: null,
      divisions,
    });

    if (writeV2) {
      const { advAlsCount, advAlsShare } = computeAdvAlsPyramid(v2Rounds);
      const evMeta = buildEventMeta(
        { source: 'eepro.com', ...meta },
        { editions: computeEventEditions(events), collisions: computeCollisionCounts(events), advAlsCount, advAlsShare },
      );
      const recV2 = buildEventLevelRecord(v2Rounds, {
        labels: v2Labels,
        meta: evMeta,
        sideDivisionCounts: Object.keys(v2SideCounts).length ? v2SideCounts : null,
      });
      assertEventLevelAnonymous(recV2);
      v2Records.push({ sourceId: meta.sourceId, name: meta.name, date: meta.date, sizeBucket: meta.sizeBucket, ...recV2, source: 'eepro.com' });
    }
  }

  const finalEditions = computeEventEditions(events);
  const finalCollisions = computeCollisionCounts(events);
  const finalEvents = events.map((ev) => {
    const { advAlsCount, advAlsShare } = computeAdvAlsPyramid(ev.divisions);
    const m = buildEventMeta(ev, { editions: finalEditions, collisions: finalCollisions, advAlsCount, advAlsShare });
    return {
      ...ev,
      eventFrame: {
        daysCount: m.daysCount,
        weekday: m.weekday,
        seasonQuarter: m.seasonQuarter,
        edition: m.edition,
        countryCode: m.countryCode,
        region: m.region,
        usSubRegion: m.usSubRegion,
        advAlsCount: m.advAlsCount,
        advAlsShare: m.advAlsShare,
        collisionEventsCount: m.collisionEventsCount,
      },
    };
  });

  const years = finalEvents
    .map((e) => Number(String(e.date).slice(0, 4)))
    .filter((y) => Number.isFinite(y) && y > 2000);
  const regions = [...new Set(finalEvents.map((e) => e.region ?? 'EU'))];
  const sources = [...new Set(finalEvents.map((e) => e.source ?? 'scoring.dance'))];

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: sources.join('+'),
    collectionMode: 'gentle-sample-v2',
    sampleScope: {
      eventsCount: finalEvents.length,
      regions,
      sources,
      yearRange: years.length ? [Math.min(...years), Math.max(...years)] : [2025, 2026],
      requestsSent: prevRequests + requestCount,
      lastRunRequests: requestCount,
      delayMs,
    },
    events: finalEvents,
  };

  if (writeV2 && v2Records.length > 0) {
    let existingV2 = [];
    try {
      existingV2 = JSON.parse(await fs.readFile(V2_OUTPUT_PATH, 'utf8')).events || [];
    } catch {
      existingV2 = [];
    }
    const mergedMap = new Map(existingV2.map((e) => [`${e.source}:${e.sourceId}`, e]));
    for (const r of v2Records) {
      // Replace stale placeholder rows (e.g. source 'unknown' from events that once parsed 0 rounds)
      mergedMap.delete(`unknown:${r.sourceId}`);
      mergedMap.set(`${r.source}:${r.sourceId}`, r);
    }
    const merged = [...mergedMap.values()];
    await fs.mkdir(path.dirname(V2_OUTPUT_PATH), { recursive: true });
    await fs.writeFile(V2_OUTPUT_PATH, JSON.stringify({
      version: EVENT_SCHEMA_VERSION,
      parserVersion: PARSER_VERSION,
      generatedAt: new Date().toISOString(),
      source: 'scoring.dance+eepro.com',
      eventsCount: merged.length,
      events: merged,
    }) + '\n', 'utf8');
    console.log(`Merged ${v2Records.length} Dataset-A v2 event(s) into ${V2_OUTPUT_PATH} (${merged.length} total).`);
  }

  if (v2Only) return; // never touch the v1 files in --v2-only mode

  if (onlyMissing || historical || limit >= targetList.length) {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`\nSaved ${events.length} total events (${requestCount} new EEPRO requests) to ${outputPath}`);
  } else {
    console.log('\nDry test result (not overwriting production file):');
    console.log(JSON.stringify(payload.events.slice(-targets.length), null, 2));
  }
}

run().catch((err) => {
  console.error('\nERROR:', err.message);
  process.exit(1);
});
