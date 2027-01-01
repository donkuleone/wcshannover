#!/usr/bin/env node
/**
 * Gentle, zero-PII round-funnel sampler for scoring.dance.
 *
 * Strictly obeys:
 *  - robots.txt check before any event request
 *  - Sequential fetching with >= 3.5s delay between requests (default 4000ms)
 *  - Honest User-Agent pointing to sugarpush.dance
 *  - Immediate abort on HTTP 403 / 429 (no retry storms)
 *  - Zero PII: ONLY numeric counts per division/role/round are kept;
 *    competitor names are never printed, logged, or written to disk.
 *
 * Usage:
 *   node scripts/fetch-scoring-funnels.mjs            # all 12 curated EU events
 *   node scripts/fetch-scoring-funnels.mjs --limit=1  # single-event dry test
 *   node scripts/fetch-scoring-funnels.mjs --delay-ms=4500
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
  parseScoringRound,
  buildEventLevelRecord,
  assertEventLevelAnonymous,
} from './lib/wsdc-results-parser.mjs';

const V2_OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels-v2.json');

const USER_AGENT = 'SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)';
const BASE_URL = 'https://scoring.dance';
const OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels.json');
const HISTORICAL_OUTPUT_PATH = path.resolve('public/data/wsdc-round-funnels-historical.json');

const CURATED_EVENTS = [
  // Europe – Small (< 260 total dancers)
  { sourceId: '441', region: 'EU', name: 'WCSParty 2026', countryCode: 'AT', date: '2026-09-17', sizeBucket: 'small', totalEventDancers: 223 },
  { sourceId: '436', region: 'EU', name: 'Swing Creation Hamburg 2026', countryCode: 'DE', date: '2026', sizeBucket: 'small', totalEventDancers: 227 },
  { sourceId: '336', region: 'EU', name: 'Swing Resolution 2026', countryCode: 'GB', date: '2026-01-23', sizeBucket: 'small', totalEventDancers: 227 },
  { sourceId: '409', region: 'EU', name: 'Swing of Music 2026', countryCode: 'AT', date: '2026-05-07', sizeBucket: 'small', totalEventDancers: 249 },
  // Europe – Medium (260–400 total dancers)
  { sourceId: '270', region: 'EU', name: 'Neverland Swing 2025', countryCode: 'NL', date: '2025-06-26', sizeBucket: 'medium', totalEventDancers: 266 },
  { sourceId: '428', region: 'EU', name: 'Global Grand Prix WCS 2026', countryCode: 'FR', date: '2026-09-18', sizeBucket: 'medium', totalEventDancers: 330 },
  { sourceId: '328', region: 'EU', name: 'Santa Swing 2025', countryCode: 'PL', date: '2025-12-11', sizeBucket: 'medium', totalEventDancers: 348 },
  { sourceId: '383', region: 'EU', name: 'Spring Time Swing 2026', countryCode: 'DE', date: '2026-04-30', sizeBucket: 'medium', totalEventDancers: 390 },
  // Europe – Large (> 450 total dancers)
  { sourceId: '391', region: 'EU', name: 'French Open 2026', countryCode: 'FR', date: '2026-05-13', sizeBucket: 'large', totalEventDancers: 467 },
  { sourceId: '201', region: 'EU', name: 'UK WCS Championships 2025', countryCode: 'GB', date: '2025-03-27', sizeBucket: 'large', totalEventDancers: 468 },
  { sourceId: '349', region: 'EU', name: 'SwingVester 2025/26', countryCode: 'AT', date: '2025-12-31', sizeBucket: 'large', totalEventDancers: 649 },
  { sourceId: '354', region: 'EU', name: 'Budafest 2026', countryCode: 'HU', date: '2026-01-06', sizeBucket: 'large', totalEventDancers: null },
  // North America & APAC (8-event non-EU comparison sample)
  { sourceId: '380', region: 'NA', name: '5280 Westival 2026', countryCode: 'US', date: '2026-03-26', sizeBucket: 'small', totalEventDancers: 176 },
  { sourceId: '228', region: 'NA', name: 'Dance N Play 2025', countryCode: 'US', date: '2025-06-26', sizeBucket: 'small', totalEventDancers: 137 },
  { sourceId: '321', region: 'NA', name: 'All Star SwingJam 2026', countryCode: 'US', date: '2026', sizeBucket: 'medium', totalEventDancers: 298 },
  { sourceId: '315', region: 'NA', name: 'City Of Angels 2026', countryCode: 'US', date: '2026-04-09', sizeBucket: 'medium', totalEventDancers: 347 },
  { sourceId: '190', region: 'NA', name: 'SwingCouver 2025', countryCode: 'US', date: '2025-01-02', sizeBucket: 'large', totalEventDancers: 405 },
  { sourceId: '408', region: 'NA', name: 'Boogie By the Bay 2026', countryCode: 'US', date: '2026-10-08', sizeBucket: 'large', totalEventDancers: 577 },
  { sourceId: '405', region: 'NA', name: 'Nanaimo Dance Fusion 2026', countryCode: 'CA', date: '2026-05-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '333', region: 'APAC', name: 'Asia WCS Open 2026', countryCode: 'SG', date: '2026-04-16', sizeBucket: 'medium', totalEventDancers: null },
  // Additional North America (5 US + 1 CA) & APAC (2) events (2026)
  { sourceId: '272', region: 'NA', name: 'Monterey Swingfest 2026', countryCode: 'US', date: '2026-01-15', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '297', region: 'NA', name: 'Rose City Swing 2026', countryCode: 'US', date: '2026-02-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '327', region: 'NA', name: 'Easter Swing 2026', countryCode: 'US', date: '2026-04-02', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '332', region: 'NA', name: 'SOswing Convention 2026', countryCode: 'US', date: '2026-05-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '406', region: 'NA', name: 'Sea to Sky 2026', countryCode: 'US', date: '2026-11-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '414', region: 'NA', name: 'Calgary Town Open 2026', countryCode: 'CA', date: '2026-09-24', sizeBucket: 'small', totalEventDancers: 149 },
  { sourceId: '340', region: 'APAC', name: 'Korean Open 2026', countryCode: 'KR', date: '2026-04-09', sizeBucket: 'medium', totalEventDancers: 332 },
  { sourceId: '410', region: 'APAC', name: 'My Swing 2026', countryCode: 'MY', date: '2026-07-09', sizeBucket: 'small', totalEventDancers: null },
  // 25-event expansion: full European country coverage (24 EU) + 1 APAC (SG)
  // APAC (+1)
  { sourceId: '429', region: 'APAC', name: 'Spooky Westie Weekend 2026', countryCode: 'SG', date: '2026-10-29', sizeBucket: 'small', totalEventDancers: null },
  // Nordics (+6)
  { sourceId: '433', region: 'EU', name: 'Scandinavian Open 2026 [SNOW]', countryCode: 'SE', date: '2026-10-28', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '447', region: 'EU', name: 'Mooseland Swing 2026', countryCode: 'SE', date: '2026-09-24', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '443', region: 'EU', name: 'Norwegian Open 2026', countryCode: 'NO', date: '2026-10-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '467', region: 'EU', name: 'Winter White 2026', countryCode: 'NO', date: '2026-12-03', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '445', region: 'EU', name: 'Finnfest 2026', countryCode: 'FI', date: '2026-09-17', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '422', region: 'EU', name: 'SaunaSwing 2026', countryCode: 'FI', date: '2026-07-02', sizeBucket: 'small', totalEventDancers: null },
  // Missing EU countries: South / West / Central / East (+12)
  { sourceId: '372', region: 'EU', name: 'BeeMAD 2026', countryCode: 'ES', date: '2026-05-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '361', region: 'EU', name: 'Arousa Westie Fest 2026', countryCode: 'ES', date: '2026-02-19', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '453', region: 'EU', name: 'Milan Modern Swing 2026', countryCode: 'IT', date: '2026-10-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '291', region: 'EU', name: 'Swing In Capital 2026', countryCode: 'IT', date: '2026-04-09', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '476', region: 'EU', name: 'Swiss Open WCS 2026', countryCode: 'CH', date: '2026-12-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '393', region: 'EU', name: 'Manneken Swing 2026', countryCode: 'BE', date: '2026-08-21', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '357', region: 'EU', name: 'Prague Alchemy Swing 2026', countryCode: 'CZ', date: '2026-02-13', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '360', region: 'EU', name: 'Lisbon Westie Fest 2026', countryCode: 'PT', date: '2026-08-01', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '362', region: 'EU', name: 'Trinity Swing 2026', countryCode: 'IE', date: '2026-02-06', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '404', region: 'EU', name: 'Slovenian Open 2026', countryCode: 'SI', date: '2026-04-23', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '370', region: 'EU', name: 'Grand Party Sofia 2026', countryCode: 'BG', date: '2026-08-13', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '396', region: 'EU', name: 'Westie Joy 2026', countryCode: 'RO', date: '2026-08-21', sizeBucket: 'small', totalEventDancers: null },
  // Core EU country reinforcements (+6)
  { sourceId: '425', region: 'EU', name: 'German Open 2026', countryCode: 'DE', date: '2026-08-05', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '454', region: 'EU', name: 'Westie Pink City 2026', countryCode: 'FR', date: '2026-11-06', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '444', region: 'EU', name: 'Midland Swing Open 2026', countryCode: 'GB', date: '2026-09-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '435', region: 'EU', name: 'Warsaw Halloween Swing 2026', countryCode: 'PL', date: '2026-10-29', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '415', region: 'EU', name: 'Hungarian Open 2026', countryCode: 'HU', date: '2026-05-22', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '369', region: 'EU', name: 'Dutch Open 2026', countryCode: 'NL', date: '2026-03-12', sizeBucket: 'medium', totalEventDancers: null },
  // Wave 2 (Canada East) + Wave 3 (EU Core Powerhouses: DE, FR, SE)
  { sourceId: '181', region: 'NA', name: 'BTO Open 2025', countryCode: 'CA', date: '2025-03-27', sizeBucket: 'medium', totalEventDancers: 238 },
  { sourceId: '335', region: 'EU', name: 'Euro Dance Festival 2026', countryCode: 'DE', date: '2026-02-17', sizeBucket: 'medium', totalEventDancers: 286 },
  { sourceId: '379', region: 'EU', name: 'WCS Festival Düsseldorf 2026', countryCode: 'DE', date: '2026-10-15', sizeBucket: 'medium', totalEventDancers: 259 },
  { sourceId: '337', region: 'EU', name: 'West in Lyon 2026', countryCode: 'FR', date: '2026-03-12', sizeBucket: 'large', totalEventDancers: 454 },
  { sourceId: '387', region: 'EU', name: 'French Connection 2026', countryCode: 'FR', date: '2026-07-03', sizeBucket: 'medium', totalEventDancers: 313 },
  { sourceId: '392', region: 'EU', name: 'Rolling Swing 2026', countryCode: 'FR', date: '2026-08-27', sizeBucket: 'medium', totalEventDancers: 389 },
  { sourceId: '407', region: 'EU', name: 'Nordic WCS Championships 2026', countryCode: 'SE', date: '2026-04-30', sizeBucket: 'large', totalEventDancers: 531 },
  { sourceId: '368', region: 'EU', name: 'Valentine Swing 2026', countryCode: 'SE', date: '2026-02-13', sizeBucket: 'small', totalEventDancers: 220 },
  // Wave 4 (50-event expansion): EU counterparts & 1-event countries + NA scoring.dance
  { sourceId: '438', region: 'EU', name: 'Bavarian Open 2026', countryCode: 'DE', date: '2026-09-10', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '280', region: 'EU', name: 'German Open 2025', countryCode: 'DE', date: '2025-08-07', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '474', region: 'EU', name: 'Berlin Swing Revolution 2026', countryCode: 'DE', date: '2026-12-10', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '412', region: 'EU', name: 'Baltic Swing 2026', countryCode: 'PL', date: '2026-06-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '324', region: 'EU', name: 'Warsaw Halloween Swing 2025', countryCode: 'PL', date: '2025-10-30', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '364', region: 'EU', name: 'Neverland Swing 2026', countryCode: 'NL', date: '2026-06-25', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '225', region: 'EU', name: 'Dutch Open 2025', countryCode: 'NL', date: '2025-03-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '268', region: 'EU', name: 'Hungarian Open 2025', countryCode: 'HU', date: '2025-05-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '381', region: 'EU', name: 'Westie Spring Thing 2026', countryCode: 'HU', date: '2026-03-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '389', region: 'EU', name: 'Detonation Dance 2026', countryCode: 'GB', date: '2026-04-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '382', region: 'EU', name: 'UK WCS Championships 2026', countryCode: 'GB', date: '2026-03-26', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '363', region: 'EU', name: 'Swingtzerland 2026', countryCode: 'CH', date: '2026-02-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '440', region: 'EU', name: 'Swingside Invitational 2026', countryCode: 'BE', date: '2026-10-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '267', region: 'EU', name: 'Lisbon Westie Fest 2025', countryCode: 'PT', date: '2025-08-01', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '233', region: 'EU', name: 'Slovenian Open 2025', countryCode: 'SI', date: '2025-04-10', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '276', region: 'EU', name: 'Grand Party Sofia 2025', countryCode: 'BG', date: '2025-08-15', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '376', region: 'EU', name: 'Mediterranean Open 2026', countryCode: 'ES', date: '2026-07-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '248', region: 'NA', name: 'Nanaimo Dance Fusion 2025', countryCode: 'CA', date: '2025-05-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '463', region: 'NA', name: 'Mountain Magic Dance Convention 2026', countryCode: 'US', date: '2026-11-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '375', region: 'NA', name: 'Aloha Open 2026', countryCode: 'US', date: '2026-09-23', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '384', region: 'NA', name: 'The Bend Connection 2026', countryCode: 'US', date: '2026-08-21', sizeBucket: 'small', totalEventDancers: null },
  { sourceId: '293', region: 'NA', name: 'SwingTime Denver 2025', countryCode: 'US', date: '2025-08-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '285', region: 'NA', name: 'Retaliation Swing 2025', countryCode: 'US', date: '2025-09-18', sizeBucket: 'small', totalEventDancers: null },
  // Wave 5 (next 50 newest unscraped 2025-2026 scoring.dance WSDC events)
  { sourceId: '439', region: 'EU', name: 'Santa Swing 2026', countryCode: 'PL', date: '2026-12-10', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '455', region: 'EU', name: 'Autumn Swing Challenge 2026', countryCode: 'HU', date: '2026-11-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '457', region: 'EU', name: 'Flowstate 2026', countryCode: 'GB', date: '2026-11-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '456', region: 'EU', name: 'Westie\'s Angels 2026', countryCode: 'FR', date: '2026-11-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '450', region: 'EU', name: 'Augsburg Westie Station 2026', countryCode: 'DE', date: '2026-10-22', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '423', region: 'EU', name: 'Westie Harbor 2026', countryCode: 'SE', date: '2026-10-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '452', region: 'EU', name: 'River Swing Nights - 2026 - WSDC Trial Event', countryCode: 'DE', date: '2026-10-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '303', region: 'EU', name: 'WCS Magyar Kupa 2026', countryCode: 'HU', date: '2026-08-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '418', region: 'EU', name: 'Bristol Swing Fiesta 2026', countryCode: 'GB', date: '2026-08-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '437', region: 'EU', name: 'UpTown Swing 2026', countryCode: 'SE', date: '2026-08-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '399', region: 'EU', name: 'Warsaw Summer Nights Westival 2026', countryCode: 'PL', date: '2026-07-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '394', region: 'EU', name: 'Sea Sun & Swing Camp 2026', countryCode: 'FR', date: '2026-07-25', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '420', region: 'EU', name: 'Infinite Swing Munich 2026', countryCode: 'DE', date: '2026-07-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '424', region: 'EU', name: 'Rock The Barn 2026', countryCode: 'SE', date: '2026-07-16', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '403', region: 'EU', name: 'SwingLab Berlin', countryCode: 'DE', date: '2026-07-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '419', region: 'EU', name: 'BaroqueSwing Ludwigsburg 2026', countryCode: 'DE', date: '2026-06-25', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '365', region: 'EU', name: 'Milan Swing Vibes 2026', countryCode: 'IT', date: '2026-06-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '378', region: 'EU', name: 'D-Town Swing 2026', countryCode: 'DE', date: '2026-06-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '398', region: 'EU', name: 'Festival City Swing Edinburgh 2026', countryCode: 'GB', date: '2026-05-29', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '395', region: 'EU', name: 'Med In Swing 2026', countryCode: 'FR', date: '2026-05-07', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '356', region: 'EU', name: 'SwingIn Festival 2026', countryCode: 'DE', date: '2026-04-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '338', region: 'EU', name: 'Westy Nantes 2026', countryCode: 'FR', date: '2026-04-10', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '388', region: 'EU', name: 'Arctic Westie Fest 2026', countryCode: 'NO', date: '2026-04-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '373', region: 'EU', name: 'King Swing 2026', countryCode: 'PL', date: '2026-03-19', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '366', region: 'EU', name: 'Winter Coast Swing 2026', countryCode: 'FI', date: '2026-02-19', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '334', region: 'EU', name: 'Avignon City Swing 2026', countryCode: 'FR', date: '2026-01-16', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '339', region: 'EU', name: 'New Year\'s Swing Fling', countryCode: 'GB', date: '2025-12-31', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '352', region: 'EU', name: 'Westie Gala 2025/2026', countryCode: 'SE', date: '2025-12-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '323', region: 'EU', name: 'Global Grand Prix WCS 2025', countryCode: 'FR', date: '2025-12-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '347', region: 'EU', name: 'Berlin Swing Revolution 2025', countryCode: 'DE', date: '2025-12-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '342', region: 'EU', name: 'Winter White 2025', countryCode: 'NO', date: '2025-12-04', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '330', region: 'EU', name: 'Flowstate 2025', countryCode: 'GB', date: '2025-11-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '316', region: 'EU', name: 'Westie Pink City 2025', countryCode: 'FR', date: '2025-11-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '325', region: 'EU', name: 'Autumn Swing Challenge 2025', countryCode: 'HU', date: '2025-11-06', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '314', region: 'EU', name: 'Westie\'s Angels 2025', countryCode: 'FR', date: '2025-11-06', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '312', region: 'EU', name: 'Scandinavian Open 2025 [SNOW]', countryCode: 'SE', date: '2025-10-29', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '313', region: 'EU', name: 'Swingside Invitational 2025', countryCode: 'BE', date: '2025-10-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '310', region: 'EU', name: 'Augsburg Westie Station 2025', countryCode: 'DE', date: '2025-10-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '320', region: 'EU', name: 'WCS Festival Düsseldorf 2025', countryCode: 'DE', date: '2025-10-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '274', region: 'NA', name: 'Boogie By the Bay', countryCode: 'US', date: '2025-10-16', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '238', region: 'NA', name: 'Aloha Open 2025', countryCode: 'US', date: '2025-10-10', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '318', region: 'EU', name: 'Milan Modern Swing 2025', countryCode: 'IT', date: '2025-10-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '317', region: 'EU', name: 'Norwegian Open 2025', countryCode: 'NO', date: '2025-10-02', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '296', region: 'EU', name: 'Mooseland Swing 2025', countryCode: 'SE', date: '2025-09-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '295', region: 'EU', name: 'Midland Swing Open 2025', countryCode: 'GB', date: '2025-09-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '309', region: 'EU', name: 'Finnfest 2025', countryCode: 'FI', date: '2025-09-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '306', region: 'EU', name: 'WCSParty 2025', countryCode: 'AT', date: '2025-09-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '304', region: 'EU', name: 'Bavarian Open 2025', countryCode: 'DE', date: '2025-09-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '260', region: 'EU', name: 'WCS Magyar Kupa 2025', countryCode: 'HU', date: '2025-08-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '286', region: 'EU', name: 'Rolling Swing 2025', countryCode: 'FR', date: '2025-08-28', sizeBucket: 'medium', totalEventDancers: null },
  // Wave 6 (remaining 2025 scoring.dance WSDC events -> 100% 2025-2026 coverage)
  { sourceId: '200', region: 'NA', name: 'The Bend Connection 2025', countryCode: 'US', date: '2025-08-21', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '292', region: 'EU', name: 'UpTown Swing 2025', countryCode: 'SE', date: '2025-08-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '262', region: 'EU', name: 'Bristol Swing Fiesta 2025', countryCode: 'GB', date: '2025-08-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '246', region: 'EU', name: 'Warsaw Summer Nights Westival 2025', countryCode: 'PL', date: '2025-07-31', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '287', region: 'EU', name: 'Rock The Barn 2025', countryCode: 'SE', date: '2025-07-17', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '254', region: 'EU', name: 'Mediterranean Open 2025', countryCode: 'ES', date: '2025-07-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '278', region: 'EU', name: 'SaunaSwing 2025', countryCode: 'FI', date: '2025-07-03', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '251', region: 'EU', name: 'French Connection 2025', countryCode: 'FR', date: '2025-06-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '247', region: 'EU', name: 'Barock Swing Ludwigsburg 2025', countryCode: 'DE', date: '2025-06-19', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '252', region: 'EU', name: 'D-Town Swing 2025', countryCode: 'DE', date: '2025-06-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '277', region: 'EU', name: 'Baltic Swing 2025', countryCode: 'PL', date: '2025-06-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '263', region: 'EU', name: 'Festival City Swing Edinburgh 2025', countryCode: 'GB', date: '2025-05-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '261', region: 'EU', name: 'N:XT LEVEL SWING 2025', countryCode: 'SE', date: '2025-05-29', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '242', region: 'EU', name: 'French Open 2025', countryCode: 'FR', date: '2025-05-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '192', region: 'NA', name: 'SOswing Convention 2025', countryCode: 'US', date: '2025-05-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '245', region: 'EU', name: 'Swing of Music 2025', countryCode: 'AT', date: '2025-05-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '229', region: 'EU', name: 'Med In Swing 2025', countryCode: 'FR', date: '2025-05-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '253', region: 'EU', name: 'BeeMAD 2025', countryCode: 'ES', date: '2025-05-02', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '249', region: 'EU', name: 'Nordic WCS Championships 2025', countryCode: 'SE', date: '2025-05-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '250', region: 'EU', name: 'Spring Time Swing 2025', countryCode: 'DE', date: '2025-04-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '244', region: 'EU', name: 'Detonation Dance 2025', countryCode: 'GB', date: '2025-04-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '241', region: 'EU', name: 'SwingIn-Festival 2025', countryCode: 'DE', date: '2025-04-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '207', region: 'EU', name: 'Westy Nantes 2025', countryCode: 'FR', date: '2025-04-04', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '236', region: 'NA', name: '5280 Westival 2025', countryCode: 'US', date: '2025-03-20', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '211', region: 'EU', name: 'West in Lyon 2025', countryCode: 'FR', date: '2025-03-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '230', region: 'EU', name: 'Westie Spring Thing 2025', countryCode: 'HU', date: '2025-03-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '158', region: 'EU', name: 'Euro Dance Festival 2025', countryCode: 'DE', date: '2025-03-04', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '182', region: 'NA', name: 'Rose City Swing 2025', countryCode: 'US', date: '2025-02-20', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '223', region: 'EU', name: 'Valentine Swing 2025', countryCode: 'SE', date: '2025-02-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '206', region: 'EU', name: 'Paris Swing Classic 2025', countryCode: 'FR', date: '2025-01-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '195', region: 'EU', name: 'Swing Resolution 2025', countryCode: 'GB', date: '2025-01-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '199', region: 'EU', name: 'Avignon City Swing 2025', countryCode: 'FR', date: '2025-01-17', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '193', region: 'NA', name: 'MontereySwingfest 2025', countryCode: 'US', date: '2025-01-16', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '189', region: 'EU', name: 'Budafest 2025', countryCode: 'HU', date: '2025-01-07', sizeBucket: 'medium', totalEventDancers: null },
];

// Wave 1 & Wave 4 Historical Pre-COVID 2019/2020 pairs (saved to wsdc-round-funnels-historical.json)
const HISTORICAL_EVENTS = [
  { sourceId: '25', region: 'EU', name: 'Budafest 2020', countryCode: 'HU', date: '2020-01-02', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '23', region: 'EU', name: 'Bavarian Open 2019', countryCode: 'DE', date: '2019-09-12', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '7', region: 'EU', name: 'West in Lyon 2019', countryCode: 'FR', date: '2019-03-15', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '40', region: 'EU', name: 'German Open 2020', countryCode: 'DE', date: '2020-08-06', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '19', region: 'EU', name: 'German Open 2019', countryCode: 'DE', date: '2019-08-08', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '36', region: 'EU', name: 'NeverlandSwing 2020', countryCode: 'NL', date: '2020-06-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '10', region: 'EU', name: 'NeverlandSwing 2019', countryCode: 'NL', date: '2019-06-27', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '37', region: 'EU', name: 'Baltic Swing 2020', countryCode: 'PL', date: '2020-06-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '33', region: 'EU', name: 'Hungarian Open 2020', countryCode: 'HU', date: '2020-05-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '30', region: 'EU', name: 'Westie Spring Thing 2020', countryCode: 'HU', date: '2020-03-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '39', region: 'EU', name: 'Detonation Dance 2020', countryCode: 'GB', date: '2020-04-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '20', region: 'EU', name: 'SwingVester 2019/20', countryCode: 'AT', date: '2019-12-27', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '27', region: 'EU', name: 'Berlin Swing Revolution 2019', countryCode: 'DE', date: '2019-12-12', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '22', region: 'EU', name: 'Warsaw Halloween Swing 2019', countryCode: 'PL', date: '2019-10-31', sizeBucket: 'large', totalEventDancers: null },
  { sourceId: '28', region: 'NA', name: 'SwingCouver 2020', countryCode: 'CA', date: '2020-01-09', sizeBucket: 'large', totalEventDancers: null },
  // Wave 6 (remaining 2018-2024 scoring.dance WSDC events -> full multi-year time series)
  { sourceId: '196', region: 'EU', name: 'Westie Gala 2024/2025', countryCode: 'SE', date: '2024-12-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '188', region: 'EU', name: 'SwingVester 2024/25', countryCode: 'AT', date: '2024-12-27', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '186', region: 'EU', name: 'Global Grand Prix Swing Dance Championships 2024', countryCode: 'FR', date: '2024-12-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '187', region: 'EU', name: 'Berlin Swing Revolution 2024', countryCode: 'DE', date: '2024-12-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '185', region: 'EU', name: 'Winter White 2024', countryCode: 'NO', date: '2024-12-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '164', region: 'EU', name: 'Westie Pink City 2024', countryCode: 'FR', date: '2024-11-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '157', region: 'EU', name: 'Westie\'s Angels 2024', countryCode: 'FR', date: '2024-10-31', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '173', region: 'EU', name: 'Scandinavian Open WCS 2024 [SNOW 2024]', countryCode: 'SE', date: '2024-10-31', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '165', region: 'EU', name: 'Swingside Invitational 2024', countryCode: 'BE', date: '2024-10-25', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '177', region: 'EU', name: 'Warsaw Halloween Swing 2024', countryCode: 'PL', date: '2024-10-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '172', region: 'EU', name: 'Milan Modern Swing 2024', countryCode: 'IT', date: '2024-10-17', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '163', region: 'EU', name: 'Augsburg Westie Station 2024', countryCode: 'DE', date: '2024-10-17', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '160', region: 'EU', name: 'WCS Festival Düsseldorf 2024', countryCode: 'DE', date: '2024-10-10', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '156', region: 'NA', name: 'Boogie by the Bay 2024', countryCode: 'US', date: '2024-10-10', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '152', region: 'EU', name: 'Mooseland Swing 2024', countryCode: 'SE', date: '2024-09-27', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '150', region: 'EU', name: 'Midland Swing Open 2024', countryCode: 'GB', date: '2024-09-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '151', region: 'EU', name: 'WCSParty 2024', countryCode: 'AT', date: '2024-09-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '155', region: 'NA', name: 'Aloha Open 2024', countryCode: 'US', date: '2024-09-25', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '159', region: 'EU', name: 'Finnfest 2024', countryCode: 'FI', date: '2024-09-19', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '154', region: 'NA', name: 'Retaliation Swing 2024', countryCode: 'US', date: '2024-09-19', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '149', region: 'EU', name: 'Bavarian Open 2024', countryCode: 'DE', date: '2024-09-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '146', region: 'EU', name: 'Rolling Swing 2024', countryCode: 'FR', date: '2024-08-29', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '148', region: 'EU', name: 'WCS Magyar Kupa', countryCode: 'HU', date: '2024-08-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '141', region: 'NA', name: 'SwingTime Denver 2024', countryCode: 'US', date: '2024-08-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '140', region: 'EU', name: 'UpTown Swing 2024', countryCode: 'SE', date: '2024-08-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '147', region: 'EU', name: 'Bristol Swing Fiesta', countryCode: 'GB', date: '2024-08-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '139', region: 'EU', name: 'German Open 2024', countryCode: 'DE', date: '2024-08-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '144', region: 'EU', name: 'Sea Sun & Swing Camp 2024', countryCode: 'FR', date: '2024-07-27', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '145', region: 'NA', name: 'Bend Connection 2024', countryCode: 'US', date: '2024-07-25', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '138', region: 'EU', name: 'Rock The Barn 2024', countryCode: 'SE', date: '2024-07-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '137', region: 'EU', name: 'SaunaSwing 2024', countryCode: 'FI', date: '2024-07-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '136', region: 'EU', name: 'NeverlandSwing 2024', countryCode: 'NL', date: '2024-06-27', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '135', region: 'EU', name: 'D-Town Swing 2024', countryCode: 'DE', date: '2024-06-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '142', region: 'NA', name: 'Dance N Play 2024', countryCode: 'US', date: '2024-06-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '134', region: 'EU', name: 'Baltic Swing 2024', countryCode: 'PL', date: '2024-06-06', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '133', region: 'EU', name: 'Hungarian Open 2024', countryCode: 'HU', date: '2024-05-31', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '130', region: 'NA', name: 'SOswing Convention 2024', countryCode: 'US', date: '2024-05-16', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '121', region: 'EU', name: 'French Open 2024', countryCode: 'FR', date: '2024-05-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '127', region: 'EU', name: 'Spring Time Swing 2024', countryCode: 'DE', date: '2024-05-02', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '128', region: 'EU', name: 'SOM - Swing Of Music 2024', countryCode: 'AT', date: '2024-04-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '131', region: 'EU', name: 'Nordic WCS Championships 2024', countryCode: 'SE', date: '2024-04-25', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '125', region: 'EU', name: 'Slovenian Open 2024', countryCode: 'SI', date: '2024-04-19', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '129', region: 'EU', name: 'Detonation Dance 2024', countryCode: 'GB', date: '2024-04-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '120', region: 'EU', name: 'Westy Nantes 2024', countryCode: 'FR', date: '2024-04-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '126', region: 'NA', name: 'City of Angels Swing 2024', countryCode: 'US', date: '2024-04-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '124', region: 'EU', name: 'SwingIn - Festival 2024', countryCode: 'DE', date: '2024-04-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '119', region: 'EU', name: 'Dutch Open 2024', countryCode: 'NL', date: '2024-04-04', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '122', region: 'NA', name: '5280 Westival 2024', countryCode: 'US', date: '2024-03-21', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '115', region: 'EU', name: 'Westie Spring Thing 2024', countryCode: 'HU', date: '2024-03-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '123', region: 'NA', name: 'All-Star Swing Jam 2024', countryCode: 'US', date: '2024-03-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '116', region: 'EU', name: 'West in Lyon 2024', countryCode: 'FR', date: '2024-03-07', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '114', region: 'EU', name: 'Valentine Swing 2024', countryCode: 'SE', date: '2024-02-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '104', region: 'EU', name: 'Euro Dance Festival 2024', countryCode: 'DE', date: '2024-02-13', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '113', region: 'EU', name: 'Paris Swing Classic 2024', countryCode: 'FR', date: '2024-02-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '112', region: 'EU', name: 'Swing Resolution 2024', countryCode: 'GB', date: '2024-01-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '111', region: 'NA', name: 'Monterey Swing Fest 2024', countryCode: 'US', date: '2024-01-10', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '108', region: 'EU', name: 'Budafest 2024', countryCode: 'HU', date: '2024-01-03', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '106', region: 'NA', name: 'SwingCouver 2023/24', countryCode: 'US', date: '2023-12-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '110', region: 'EU', name: 'Westie Gala 2023/2024', countryCode: 'SE', date: '2023-12-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '109', region: 'EU', name: 'SwingVester 2023/24', countryCode: 'AT', date: '2023-12-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '100', region: 'EU', name: 'Global Grand Prix Swing Dance Championships 2023', countryCode: 'FR', date: '2023-12-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '98', region: 'EU', name: 'Berlin Swing Revolution 2023', countryCode: 'DE', date: '2023-12-07', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '105', region: 'EU', name: 'Winter White 2023', countryCode: 'NO', date: '2023-11-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '103', region: 'EU', name: 'Scandinavian Open WCS 2023 [SNOW 2023]', countryCode: 'SE', date: '2023-11-02', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '96', region: 'EU', name: 'Warsaw Halloween Swing 2023', countryCode: 'PL', date: '2023-10-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '95', region: 'EU', name: 'Milan Modern Swing 2023', countryCode: 'IT', date: '2023-10-20', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '101', region: 'EU', name: 'Augsburg Westie Station 2023', countryCode: 'DE', date: '2023-10-20', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '94', region: 'EU', name: 'WCS Festival Düsseldorf 2023', countryCode: 'DE', date: '2023-10-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '97', region: 'EU', name: 'Cologne Swing Weekend 2023', countryCode: 'DE', date: '2023-09-22', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '93', region: 'EU', name: 'Finnfest 2023', countryCode: 'FI', date: '2023-09-22', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '92', region: 'EU', name: 'Midland Swing Open 2023', countryCode: 'GB', date: '2023-09-21', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '91', region: 'EU', name: 'Bavarian Open 2023', countryCode: 'DE', date: '2023-08-31', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '90', region: 'EU', name: 'UpTown Swing 2023', countryCode: 'SE', date: '2023-08-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '88', region: 'EU', name: 'German Open 2023', countryCode: 'DE', date: '2023-08-03', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '89', region: 'EU', name: 'Rock The Barn 2023', countryCode: 'SE', date: '2023-07-21', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '85', region: 'EU', name: 'NeverlandSwing 2023', countryCode: 'NL', date: '2023-06-29', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '84', region: 'EU', name: 'D-Town Swing 2023', countryCode: 'DE', date: '2023-06-22', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '83', region: 'EU', name: 'Baltic Swing 2023', countryCode: 'PL', date: '2023-06-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '87', region: 'NA', name: 'Jack&Jill O\'Rama', countryCode: 'US', date: '2023-06-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '86', region: 'EU', name: 'Hungarian Open 2023', countryCode: 'HU', date: '2023-06-02', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '82', region: 'EU', name: 'TLV Swingfest 2023', countryCode: 'IL', date: '2023-05-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '80', region: 'EU', name: 'Nordic WCS Championships 2023', countryCode: 'SE', date: '2023-04-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '81', region: 'EU', name: 'SwingIn - Festival 2023', countryCode: 'DE', date: '2023-04-21', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '79', region: 'EU', name: 'Detonation Dance 2023', countryCode: 'GB', date: '2023-04-20', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '78', region: 'EU', name: 'Dutch Open 2023', countryCode: 'NL', date: '2023-03-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '74', region: 'NA', name: '5280 Westival 2023', countryCode: 'US', date: '2023-03-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '76', region: 'EU', name: 'Westie Spring Thing 2023', countryCode: 'HU', date: '2023-03-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '75', region: 'EU', name: 'Valentine Swing 2023', countryCode: 'SE', date: '2023-02-17', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '77', region: 'EU', name: 'Carnival Swing Cologne 2023', countryCode: 'DE', date: '2023-02-10', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '58', region: 'EU', name: 'Budafest 2023', countryCode: 'HU', date: '2023-01-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '57', region: 'EU', name: 'Westie Gala 2023', countryCode: 'SE', date: '2023-01-06', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '72', region: 'EU', name: 'SwingVester 2022/23', countryCode: 'AT', date: '2022-12-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '73', region: 'EU', name: 'Global Grand Prix Swing Dance Championships 2022', countryCode: 'FR', date: '2022-12-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '56', region: 'EU', name: 'Berlin Swing Revolution 2022', countryCode: 'DE', date: '2022-12-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '55', region: 'EU', name: 'Scandinavian Open WCS 2022 [SNOW 2022]', countryCode: 'SE', date: '2022-11-03', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '71', region: 'EU', name: 'Warsaw Halloween Swing 2022', countryCode: 'PL', date: '2022-10-27', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '54', region: 'EU', name: 'WCS Festival Düsseldorf 2022', countryCode: 'DE', date: '2022-10-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '70', region: 'EU', name: 'Midland Swing Open 2022', countryCode: 'GB', date: '2022-09-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '69', region: 'EU', name: 'Cologne Swing Weekend 2022', countryCode: 'DE', date: '2022-09-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '68', region: 'EU', name: 'Finnfest 2022', countryCode: 'FI', date: '2022-09-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '46', region: 'EU', name: 'Bavarian Open 2022', countryCode: 'DE', date: '2022-09-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '67', region: 'EU', name: 'UpTown Swing 2022', countryCode: 'SE', date: '2022-08-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '53', region: 'EU', name: 'German Open 2022', countryCode: 'DE', date: '2022-08-04', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '64', region: 'NA', name: 'SwingTime 2022', countryCode: 'US', date: '2022-07-22', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '66', region: 'EU', name: 'NeverlandSwing 2022', countryCode: 'NL', date: '2022-06-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '65', region: 'EU', name: 'Baltic Swing 2022', countryCode: 'PL', date: '2022-06-24', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '51', region: 'EU', name: 'D-Town Swing 2022', countryCode: 'DE', date: '2022-06-16', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '62', region: 'EU', name: 'Nordic WCS Championships 2022', countryCode: 'SE', date: '2022-05-06', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '63', region: 'EU', name: 'SwingIn - Festival 2022', countryCode: 'DE', date: '2022-04-22', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '61', region: 'EU', name: 'Detonation Dance 2022', countryCode: 'GB', date: '2022-04-21', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '60', region: 'EU', name: 'South Westie Swing 2022', countryCode: 'FR', date: '2022-04-15', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '59', region: 'EU', name: 'Normandie On West', countryCode: 'FR', date: '2022-03-26', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '52', region: 'EU', name: 'Westie Spring Thing 2022', countryCode: 'HU', date: '2022-03-10', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '44', region: 'EU', name: 'Budafest 2022', countryCode: 'HU', date: '2022-01-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '48', region: 'EU', name: 'Berlin Swing Revolution 2021', countryCode: 'DE', date: '2021-12-09', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '49', region: 'NA', name: 'The After Party 2021 [TAP2021]', countryCode: 'US', date: '2021-12-02', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '47', region: 'EU', name: 'Scandinavian Open WCS 2021 [SNOW 2021]', countryCode: 'SE', date: '2021-11-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '50', region: 'EU', name: 'Warsaw Halloween Swing 2021', countryCode: 'PL', date: '2021-10-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '45', region: 'EU', name: 'Midland Swing Open 2021', countryCode: 'GB', date: '2021-09-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '42', region: 'EU', name: 'German Open 2021', countryCode: 'DE', date: '2021-08-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '41', region: 'EU', name: 'Swing Generations 2020', countryCode: 'DE', date: '2020-07-31', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '31', region: 'EU', name: 'Carnival Swing Cologne 2020', countryCode: 'DE', date: '2020-02-14', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '38', region: 'NA', name: 'Seattle Ticket Kickoff', countryCode: 'US', date: '2020-02-01', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '29', region: 'EU', name: 'Municorn Swing 2020', countryCode: 'DE', date: '2020-01-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '35', region: 'EU', name: 'Workshop Weekend Heidelberg Januar 2020', countryCode: 'DE', date: '2020-01-18', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '21', region: 'EU', name: 'CozySwing 2019', countryCode: 'DE', date: '2019-12-05', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '24', region: 'EU', name: 'Bull swinging Bear Festival 2019', countryCode: 'DE', date: '2019-11-08', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '12', region: 'EU', name: 'Workshop Weekend Weinstadt Mai 2019', countryCode: 'DE', date: '2019-05-11', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '11', region: 'EU', name: 'Workshop Weekend Heidelberg April 2019', countryCode: 'DE', date: '2019-04-06', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '9', region: 'EU', name: 'Carnival Swing Cologne 2019', countryCode: 'DE', date: '2019-02-23', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '8', region: 'EU', name: 'Workshopweekend Heidelberg Jan2019', countryCode: 'DE', date: '2019-01-19', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '6', region: 'EU', name: 'SwingVester 2018', countryCode: 'AT', date: '2018-12-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '5', region: 'EU', name: 'CozySwing 2018', countryCode: 'DE', date: '2018-11-30', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '4', region: 'EU', name: 'Pure Bachata Summer Festival Cologne', countryCode: 'DE', date: '2018-07-28', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '3', region: 'EU', name: 'Cologne Zouk Festival', countryCode: 'DE', date: '2018-05-12', sizeBucket: 'medium', totalEventDancers: null },
  { sourceId: '2', region: 'EU', name: 'Carnival Swing 2018', countryCode: 'DE', date: '2018-02-03', sizeBucket: 'medium', totalEventDancers: null },
];

const MAIN_DIVISIONS = ['NOV', 'INT', 'ADV', 'ALS', 'CHMP'];

function parseArgs(argv) {
  let limit = 100;
  let delayMs = 4000;
  let onlyMissing = false;
  let historical = false;
  let writeV2 = false;
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--limit=')) {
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
  return { limit, delayMs, onlyMissing, historical, writeV2 };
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
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

async function checkRobotsAllowed(delayMs) {
  const txt = await politeFetch(`${BASE_URL}/robots.txt`, delayMs, true);
  const lines = txt.split(/\r?\n/).map((l) => l.trim());
  let inStar = false;
  for (const line of lines) {
    if (/^user-agent:\s*\*/i.test(line)) {
      inStar = true;
    } else if (/^user-agent:/i.test(line)) {
      inStar = false;
    } else if (inStar && /^disallow:\s*\/events/i.test(line)) {
      throw new Error('robots.txt disallows /events — aborting.');
    } else if (inStar && /^disallow:\s*\/\s*$/i.test(line)) {
      throw new Error('robots.txt disallows all — aborting.');
    }
  }
}

function inferWsdcTier(entrants) {
  if (!Number.isFinite(entrants) || entrants < 5) return null;
  if (entrants <= 10) return 1;
  if (entrants <= 19) return 2;
  if (entrants <= 39) return 3;
  if (entrants <= 79) return 4;
  return 5;
}

function classifyCompLabel(rawLabel) {
  const label = rawLabel.toLowerCase();
  // Keep only main WSDC Jack & Jill divisions (exclude Strictly, Pro-Am, Switch, Sophisticated, Masters, Juniors, Fun, etc.)
  const isJnJ = /jack\s*&?\s*jill|\bj&j\b|\bjnj\b/i.test(label);
  if (!isJnJ) return null;
  if (
    /strictly|pro[\s-]?am|switch|sophisticated|masters|juniors?|youth|fun|all[\s-]?american|genre|rumble|mixer|showcase|classic|newcomer/i.test(
      label,
    )
  ) {
    return null;
  }

  let division = null;
  if (/\bnovice\b/i.test(label)) division = 'NOV';
  else if (/\bintermediate\b/i.test(label)) division = 'INT';
  else if (/\badvanced\b/i.test(label)) division = 'ADV';
  else if (/\ball[\s-]?stars?\b/i.test(label)) division = 'ALS';
  else if (/\bchampions?\b/i.test(label)) division = 'CHMP';
  if (!division) return null;

  let round = null;
  if (/\bprelims?\b|\bpreliminar/i.test(label)) round = 'prelim';
  else if (/\bsemi[\s-]?finals?\b|\bsemi\b/i.test(label)) round = 'semi';
  else if (/\bfinals?\b/i.test(label)) round = 'final';
  if (!round) return null;

  return { division, round };
}

function extractTotalEventDancers(html) {
  const m = html.match(/\b(\d{2,5})\s+dancers\s+started\b/i);
  return m ? Number(m[1]) : null;
}

function parseRoleTableStats(tableHtml) {
  const rows = [...tableHtml.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/gi)];
  let entrants = 0;
  let callbacks = 0;
  let alternates = 0;
  for (let i = 0; i < rows.length; i++) {
    const attrs = rows[i][1] ?? '';
    const inner = rows[i][2] ?? '';
    // Skip header rows containing <th>
    if (/<th\b/i.test(inner)) continue;
    // Count only non-empty data rows (rows with <td>)
    if (!/<td\b/i.test(inner)) continue;
    const cls = ((attrs.match(/class="([^"]+)"/i) || [])[1] ?? '').toLowerCase();
    entrants++;
    if (/\bcallback\b/.test(cls)) callbacks++;
    if (/\balternate\b/.test(cls)) alternates++;
  }
  return { entrants, callbacks, alternates };
}

function detectRoleFromContext(contextText) {
  const snippet = contextText.slice(-300).toLowerCase();
  const lIdx = Math.max(snippet.lastIndexOf('leader'), snippet.lastIndexOf('lead'));
  const fIdx = Math.max(snippet.lastIndexOf('follower'), snippet.lastIndexOf('follow'));
  if (lIdx === -1 && fIdx === -1) return null;
  return lIdx > fIdx ? 'L' : 'F';
}

function parseRoundPage(html, round) {
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  if (tables.length === 0) return null;

  if (round === 'final') {
    const stats = parseRoleTableStats(tables[0][1]);
    return {
      L: { final: stats.entrants },
      F: { final: stats.entrants },
    };
  }

  // Prelim / semi pages normally have 2 tables: table 0 = Leaders, table 1 = Followers.
  // Check preceding context when labels are present, otherwise default to L then F.
  const out = {};
  if (tables.length >= 2) {
    const ctx0 = html.slice(Math.max(0, tables[0].index - 400), tables[0].index).replace(/<[^>]+>/g, ' ');
    const ctx1 = html.slice(Math.max(0, tables[1].index - 400), tables[1].index).replace(/<[^>]+>/g, ' ');
    const r0 = detectRoleFromContext(ctx0);
    const r1 = detectRoleFromContext(ctx1);
    const role0 = r0 && r1 && r0 !== r1 ? r0 : 'L';
    const role1 = role0 === 'L' ? 'F' : 'L';
    out[role0] = parseRoleTableStats(tables[0][1]);
    out[role1] = parseRoleTableStats(tables[1][1]);
    return out;
  }

  // Single table fallback (rare: direct-to-semi or combined display)
  const single = parseRoleTableStats(tables[0][1]);
  out.L = single;
  out.F = single;
  return out;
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

async function run() {
  const { limit, delayMs, onlyMissing, historical, writeV2 } = parseArgs(process.argv);
  const v2Hasher = writeV2 ? createEphemeralHasher() : null;
  const v2Records = [];
  const targetList = historical ? HISTORICAL_EVENTS : CURATED_EVENTS;
  const outputPath = historical ? HISTORICAL_OUTPUT_PATH : OUTPUT_PATH;
  const regionById = new Map(targetList.map((e) => [e.sourceId, e.region]));
  let existingEvents = [];
  let prevRequests = 0;

  if (onlyMissing || historical) {
    try {
      const prev = JSON.parse(await fs.readFile(outputPath, 'utf8'));
      existingEvents = (prev.events ?? []).map((ev) => ({
        ...ev,
        region: ev.region ?? regionById.get(ev.sourceId) ?? 'EU',
      }));
      prevRequests = prev.sampleScope?.requestsSent ?? 0;
    } catch {
      existingEvents = [];
    }
  }

  const existingIds = new Set(
    existingEvents
      .filter((e) => (e.source ?? 'scoring.dance') === 'scoring.dance')
      .map((e) => e.sourceId),
  );
  const pool = onlyMissing
    ? targetList.filter((e) => !existingIds.has(e.sourceId))
    : targetList;
  const targets = pool.slice(0, limit);
  let requestCount = 0;

  if (targets.length === 0) {
    console.log('No missing events to fetch — dataset is already up to date.');
    return;
  }

  console.log(`Checking robots.txt at ${BASE_URL}/robots.txt ...`);
  await checkRobotsAllowed(delayMs);
  requestCount++;
  console.log(`robots.txt OK. Sampling ${targets.length} event(s) with ${delayMs}ms delay between requests (skipping ${existingEvents.length} already saved).`);

  const events = [...existingEvents];

  for (const meta of targets) {
    const sourceUrl = `${BASE_URL}/enUS/events/${meta.sourceId}/results/`;
    console.log(`\n[Event ${meta.sourceId}] ${meta.name} (${meta.countryCode}, ${meta.sizeBucket})`);
    const indexHtml = await politeFetch(sourceUrl, delayMs);
    requestCount++;

    const detectedTotal = extractTotalEventDancers(indexHtml);
    const linkMatches = [...indexHtml.matchAll(/<a[^>]+href="([^"]*\/results\/(\d+)\.html)"[^>]*>([\s\S]*?)<\/a>/gi)];

    // Deduplicate round IDs while preserving clean labels
    const seenRoundIds = new Set();
    const roundsToFetch = [];
    for (const m of linkMatches) {
      const href = m[1];
      const roundId = m[2];
      if (seenRoundIds.has(roundId)) continue;
      const label = m[3].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const cls = classifyCompLabel(label);
      if (!cls) continue;
      seenRoundIds.add(roundId);
      const url = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      roundsToFetch.push({ roundId, url, ...cls });
    }

    const divMap = new Map();
    const v2Rounds = [];
    const v2Labels = [];
    for (const r of roundsToFetch) {
      const html = await politeFetch(r.url, delayMs);
      requestCount++;
      if (writeV2 && v2Hasher) {
        v2Rounds.push(parseScoringRound(html, { division: r.division, round: r.round }, v2Hasher));
        v2Labels.push(`${r.division} ${r.round}`);
      }
      const parsed = parseRoundPage(html, r.round);
      if (!parsed) continue;

      if (!divMap.has(r.division)) {
        divMap.set(r.division, { L: emptyRoleData(), F: emptyRoleData() });
      }
      const entry = divMap.get(r.division);
      for (const role of ['L', 'F']) {
        const s = parsed[role];
        if (!s) continue;
        if (r.round === 'prelim') {
          entry[role].prelim = s.entrants;
          entry[role].prelimCallbacks = s.callbacks;
          entry[role].prelimAlternates = s.alternates;
        } else if (r.round === 'semi') {
          entry[role].semi = s.entrants;
          entry[role].semiCallbacks = s.callbacks;
          entry[role].semiAlternates = s.alternates;
        } else if (r.round === 'final') {
          entry[role].final = s.final;
        }
      }
      console.log(`  - ${r.division} ${r.round}: OK`);
    }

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

    events.push({
      source: 'scoring.dance',
      sourceId: meta.sourceId,
      region: meta.region,
      sourceUrl: `${BASE_URL}/events/${meta.sourceId}/results/`,
      name: meta.name,
      countryCode: meta.countryCode,
      date: meta.date,
      sizeBucket: meta.sizeBucket,
      totalEventDancers: detectedTotal ?? meta.totalEventDancers,
      divisions,
    });

    if (writeV2) {
      const { advAlsCount, advAlsShare } = computeAdvAlsPyramid(v2Rounds);
      const evMeta = buildEventMeta(
        { source: 'scoring.dance', ...meta },
        { editions: computeEventEditions(events), collisions: computeCollisionCounts(events), advAlsCount, advAlsShare },
      );
      const recV2 = buildEventLevelRecord(v2Rounds, { labels: v2Labels, meta: evMeta });
      assertEventLevelAnonymous(recV2);
      v2Records.push({ source: 'scoring.dance', sourceId: meta.sourceId, name: meta.name, date: meta.date, sizeBucket: meta.sizeBucket, ...recV2 });
    }

    const editions = computeEventEditions(events);
    const collisions = computeCollisionCounts(events);
    const enrichedEvents = events.map((ev) => {
      const { advAlsCount, advAlsShare } = computeAdvAlsPyramid(ev.divisions);
      const m = buildEventMeta(ev, { editions, collisions, advAlsCount, advAlsShare });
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

    if (onlyMissing) {
      const yearsCp = enrichedEvents
        .map((e) => Number(String(e.date).slice(0, 4)))
        .filter((y) => Number.isFinite(y) && y > 2000);
      const regionsCp = [...new Set(enrichedEvents.map((e) => e.region ?? 'EU'))];
      const sourcesCp = [...new Set(enrichedEvents.map((e) => e.source ?? 'scoring.dance'))];
      const cpPayload = {
        version: 1,
        generatedAt: new Date().toISOString(),
        source: sourcesCp.join('+'),
        collectionMode: sourcesCp.length > 1 ? 'gentle-sample-v2' : 'gentle-sample-v1',
        sampleScope: {
          eventsCount: enrichedEvents.length,
          regions: regionsCp,
          sources: sourcesCp,
          yearRange: yearsCp.length ? [Math.min(...yearsCp), Math.max(...yearsCp)] : [2025, 2026],
          requestsSent: prevRequests + requestCount,
          lastRunRequests: requestCount,
          delayMs,
        },
        events: enrichedEvents,
      };
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(outputPath, JSON.stringify(cpPayload, null, 2) + '\n', 'utf8');
      console.log(`  ↳ checkpoint saved (${enrichedEvents.length} total events, ${requestCount} new requests)`);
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
    collectionMode: sources.length > 1 ? 'gentle-sample-v2' : 'gentle-sample-v1',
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
    for (const r of v2Records) mergedMap.set(`${r.source}:${r.sourceId}`, r);
    const merged = [...mergedMap.values()];
    await fs.mkdir(path.dirname(V2_OUTPUT_PATH), { recursive: true });
    await fs.writeFile(V2_OUTPUT_PATH, JSON.stringify({
      version: EVENT_SCHEMA_VERSION,
      parserVersion: PARSER_VERSION,
      generatedAt: new Date().toISOString(),
      source: 'scoring.dance+eepro.com',
      eventsCount: merged.length,
      events: merged,
    }, null, 2) + '\n', 'utf8');
    console.log(`Merged ${v2Records.length} Dataset-A v2 event(s) into ${V2_OUTPUT_PATH} (${merged.length} total).`);
  }

  if (onlyMissing || historical || limit >= targetList.length) {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    console.log(`\nSaved ${events.length} events (${requestCount} new requests, ${prevRequests + requestCount} total) to ${outputPath}`);
  } else {
    console.log('\nDry test result (not overwriting production file):');
    console.log(JSON.stringify(payload, null, 2));
  }
}

run().catch((err) => {
  console.error('\nERROR:', err.message);
  process.exit(1);
});
