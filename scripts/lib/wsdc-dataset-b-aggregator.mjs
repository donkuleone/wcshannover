/**
 * Pure RAM-only Dataset-B aggregator for `wsdc-prelim-starts.json`.
 *
 * Implements ALL derivable Dataset-B insight sections from
 * `docs/data-insights-prelim-starts-konzept.md` (§ 7, § 8b, § 8d):
 *   - Percentiles (P25/Median/P75), start-frequency buckets, calendar months
 *   - Event-size splits & fast/slow size-mix factor
 *   - Home vs. away incl. avg field size, EU->NA / NA->EU direction, home vs. neighbor
 *   - Switchers (L<->F), dual-role same weekend, cross-role higher division (neutral)
 *   - Retention curve ("Wer bleibt dran?"), 1st event size, event loyalty
 *   - Pause effect (<=2m / 3-6m / >6m) & back-to-back weekends (<=14d)
 *   - EU & NA subregions, travel diversity (countries visited)
 *   - Hardest jump (NOV->INT / INT->ADV / ADV->ALS), fast vs. slow graduates
 *   - After 1st final, max dry streaks, near-graduation effect, 1st final placement
 *   - Alternates next event, field hardness by quarter, approval curve
 *   - Estimated points strategy (1-pt steady vs. podium hits, early vs. late move-up)
 *   - 2 vs. 3 rounds, Event pyramid (ADV/ALS share), same dance dialect in finals
 *   - Second chance & reproducibility ("Momentaufnahme", large vs. small fields)
 *   - Anonymous judge dynamics (experience, learning curve, mixed panels, frequent
 *     pairs, workload, concentration, drift — deduplicated, Chief Judge excluded)
 *
 * Privacy contract:
 *   - Strictly RAM-only ephemeral keys; ZERO names, initials, IDs or hashes in output.
 *   - Strict k-anonymity: every reported metric cell requires `n >= minN` (default 10).
 */

const DEFAULT_MIN_N = 10;
const DAY_MS = 24 * 60 * 60 * 1000;
const NORDICS = new Set(['SE', 'NO', 'FI', 'DK']);
const UK_IE = new Set(['GB', 'IE']);
const SOUTH_SE = new Set(['ES', 'PT', 'IT', 'SI', 'BG', 'RO', 'GR', 'HR', 'RS']);
const DIV_ORDER = ['NOV', 'INT', 'ADV', 'ALS', 'CHMP'];

function euSubregionOf(cc) {
  if (!cc) return 'Other';
  if (NORDICS.has(cc)) return 'Nordics';
  if (UK_IE.has(cc)) return 'UK & Ireland';
  if (SOUTH_SE.has(cc)) return 'South & SE EU';
  return 'Central EU';
}

function parseDateMs(dateStr) {
  const s = String(dateStr || '');
  const full = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (full) return { year: Number(full[1]), dateMs: Date.UTC(Number(full[1]), Number(full[2]) - 1, Number(full[3])), isYearOnly: false };
  const yr = s.match(/^(\d{4})/);
  const year = yr ? Number(yr[1]) : 0;
  return { year, dateMs: year ? Date.UTC(year, 5, 15) : 0, isYearOnly: true };
}

function quantile(arr, q) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return Number(s[lo].toFixed(1));
  return Number((s[lo] + (s[hi] - s[lo]) * (pos - lo)).toFixed(1));
}

function mean(arr) {
  if (!arr.length) return null;
  return Number((arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(2));
}

function pct(num, den) {
  if (!den) return null;
  return Number(((num / den) * 100).toFixed(1));
}

function fieldSizeBucket(n) {
  if (typeof n !== 'number' || n <= 0) return 'unknown';
  if (n < 40) return 'small';
  if (n < 80) return 'medium';
  return 'large';
}

function pyramidBucket(share) {
  if (typeof share !== 'number') return null;
  if (share < 0.15) return 'low';
  if (share < 0.25) return 'mid';
  return 'high';
}

function summaryStats(arr, minN) {
  if (arr.length < minN) return { n: arr.length < minN ? null : arr.length, p25: null, median: null, p75: null };
  return {
    n: arr.length,
    p25: quantile(arr, 0.25),
    median: quantile(arr, 0.5),
    p75: quantile(arr, 0.75),
  };
}

function rateStat(hits, total, minN) {
  if (total < minN) return { n: null, pct: null };
  return { n: total, pct: pct(hits, total) };
}

function bumpRate(acc, key, madeFinal) {
  if (!acc[key]) acc[key] = { hits: 0, total: 0 };
  acc[key].total++;
  if (madeFinal) acc[key].hits++;
}

function finalizeRateMap(acc, minN) {
  const out = {};
  for (const [k, v] of Object.entries(acc)) {
    out[k] = rateStat(v.hits, v.total, minN);
  }
  return out;
}

export function createDatasetBAggregator({ minN = DEFAULT_MIN_N } = {}) {
  // RAM-only stores — destroyed when aggregator finishes / process exits
  const byPersonDiv = new Map(); // `${personKey}|${division}` -> entry[]
  const byNameRole = new Map();  // `${nameKey}` -> entry[]
  const judgePanels = [];        // deduplicated panel records from extractJudgeRoundRecords

  function ingestEvent(personFeaturesMap, judgeRoundRecords = []) {
    if (personFeaturesMap) {
      for (const [personKey, f] of personFeaturesMap.entries()) {
        if (!f || !f.division || !f.role) continue;
        const em = f.eventMeta || {};
        const dMeta = parseDateMs(em.eventDate);
        const rec = {
          personKey,
          nameKey: f.nameKey || null,
          role: f.role,
          division: f.division,
          eventId: em.eventId || null,
          weekendKey: em.weekendKey || null,
          year: dMeta.year,
          dateMs: dMeta.dateMs,
          isYearOnly: dMeta.isYearOnly,
          seasonQuarter: em.seasonQuarter || null,
          countryCode: em.countryCode || null,
          region: em.region || 'EU',
          subRegion: em.subRegion || null,
          eventSize: em.eventSize || 'unknown',
          fieldSize: f.fieldSize ?? null,
          roundsCount: f.roundsCount ?? null,
          advAlsShare: em.advAlsShare ?? null,
          firstRoundYShare: f.firstRoundYShare ?? null,
          firstRoundState: f.firstRoundState ?? null,
          firstRoundAltRank: f.firstRoundAltRank ?? null,
          reached: f.reached || 'prelim',
          madeFinal: f.reached === 'final',
          finalPlace: f.finalPlace ?? null,
          finalCouples: f.finalCouples ?? null,
          estimatedPoints: f.estimatedPoints ?? 0,
          partnerKey: f.partnerKey || null,
          partnerFirstRoundYShare: f.partnerFirstRoundYShare ?? null,
          alsoStartedDivisions: f.alsoStartedDivisions || [],
        };
        const pdKey = `${personKey}|${f.division}`;
        if (!byPersonDiv.has(pdKey)) byPersonDiv.set(pdKey, []);
        byPersonDiv.get(pdKey).push(rec);

        if (f.nameKey) {
          if (!byNameRole.has(f.nameKey)) byNameRole.set(f.nameKey, []);
          byNameRole.get(f.nameKey).push(rec);
        }
      }
    }

    if (Array.isArray(judgeRoundRecords)) {
      for (const jr of judgeRoundRecords) {
        if (!jr) continue;
        const em = jr.eventMeta || {};
        const dMeta = parseDateMs(em.eventDate);
        judgePanels.push({
          division: jr.division,
          round: jr.round,
          role: jr.role,
          kind: jr.kind,
          fieldSize: jr.fieldSize ?? null,
          votingJudgeKeys: jr.votingJudgeKeys || [],
          panelAgreement: jr.panelAgreement || null,
          byJudge: jr.byJudge || {},
          eventId: em.eventId || null,
          weekendKey: em.weekendKey || null,
          year: dMeta.year,
          dateMs: dMeta.dateMs,
          region: em.region || 'EU',
        });
      }
    }
  }

  function finalize() {
    // Deduplicate & sort each person+division timeline
    const timelinesByPersonDiv = new Map();
    const firstStartByPerson = new Map();
    const homeCountryByPerson = new Map();

    for (const [pdKey, list] of byPersonDiv.entries()) {
      list.sort((a, b) => a.dateMs - b.dateMs || String(a.eventId).localeCompare(String(b.eventId)));
      const seenEv = new Set();
      const dedup = [];
      for (const item of list) {
        const ek = `${item.eventId}|${item.division}|${item.role}`;
        if (seenEv.has(ek)) continue;
        seenEv.add(ek);
        dedup.push(item);
      }
      timelinesByPersonDiv.set(pdKey, dedup);

      const personKey = dedup[0].personKey;
      if (!firstStartByPerson.has(personKey) || dedup[0].dateMs < firstStartByPerson.get(personKey)) {
        firstStartByPerson.set(personKey, dedup[0].dateMs);
      }
      // Estimate home country from frequency (>= 50% across events)
      const ccCounts = {};
      for (const e of dedup) if (e.countryCode) ccCounts[e.countryCode] = (ccCounts[e.countryCode] || 0) + 1;
      const topCc = Object.entries(ccCounts).sort((a, b) => b[1] - a[1])[0];
      if (topCc && topCc[1] / dedup.length >= 0.5) homeCountryByPerson.set(personKey, topCc[0]);
    }

    // Track switchers & cross-role info per nameKey
    const switcherNameKeys = new Set();
    const switcherHasHigherOtherRoleKeys = new Set();
    const switchDirectionCounts = { LtoF: 0, FtoL: 0 };
    const dualRoleWeekend = { dual: { hits: 0, total: 0 }, single: { hits: 0, total: 0 } };
    const dualWeekendYShare = {
      nov: { dual: [], single: [] },
      higher: { dual: [], single: [] },
    };
    let novWithHigherOtherRoleCount = 0;

    for (const [nameKey, entries] of byNameRole.entries()) {
      entries.sort((a, b) => a.dateMs - b.dateMs);
      const roles = new Set(entries.map((e) => e.role));
      if (roles.has('L') && roles.has('F')) {
        switcherNameKeys.add(nameKey);
        const firstL = entries.find((e) => e.role === 'L');
        const firstF = entries.find((e) => e.role === 'F');
        if (firstL && firstF && firstL.dateMs !== firstF.dateMs) {
          if (firstL.dateMs < firstF.dateMs) switchDirectionCounts.LtoF++;
          else switchDirectionCounts.FtoL++;
        }
        // Dual-role at same weekend
        const byWeekend = new Map();
        for (const e of entries) {
          if (!e.weekendKey) continue;
          if (!byWeekend.has(e.weekendKey)) byWeekend.set(e.weekendKey, []);
          byWeekend.get(e.weekendKey).push(e);
        }
        const mainRole = entries.filter((e) => e.role === 'L').length >= entries.filter((e) => e.role === 'F').length ? 'L' : 'F';
        for (const list of byWeekend.values()) {
          const hasBoth = list.some((e) => e.role === 'L') && list.some((e) => e.role === 'F');
          for (const e of list) {
            if (e.role !== mainRole) continue;
            bumpRate(dualRoleWeekend, hasBoth ? 'dual' : 'single', e.madeFinal);
          }
          const isNovAndHigherWeekend = list.some((e) => e.division === 'NOV') && list.some((e) => e.division !== 'NOV');
          for (const e of list) {
            if (typeof e.firstRoundYShare !== 'number') continue;
            const slot = e.division === 'NOV' ? 'nov' : 'higher';
            const mode = hasBoth && isNovAndHigherWeekend ? 'dual' : (!hasBoth ? 'single' : null);
            if (mode) dualWeekendYShare[slot][mode].push(e.firstRoundYShare);
          }
        }
      }
      const hasNov = entries.some((e) => e.division === 'NOV');
      const hasHigherOther = entries.some((e) => e.division !== 'NOV' && entries.some((n) => n.division === 'NOV' && n.role !== e.role));
      if (hasNov && hasHigherOther) {
        novWithHigherOtherRoleCount++;
        switcherHasHigherOtherRoleKeys.add(nameKey);
      }
    }

    // Collect NOV cohort trajectories (2023-2025 starters, excluding 2022 lead-in)
    const novStartsToFirst = [];
    const novStartsToFive = [];
    const novMonthsToFirst = [];
    const novMonthsToFive = [];
    const sizeTypeFirst = { small: [], mixed: [], large: [] };
    const sizeTypeFive = { small: [], mixed: [], large: [] };
    const sizeMixFast = { small: 0, medium: 0, large: 0, total: 0 };
    const sizeMixSlow = { small: 0, medium: 0, large: 0, total: 0 };
    const sizeMixFast1 = { small: 0, medium: 0, large: 0, total: 0 };
    const sizeMixSlow7 = { small: 0, medium: 0, large: 0, total: 0 };
    const freqToFive = { '1to2': [], '3to4': [], '5plus': [] };
    const travelToFive = { '1': [], '2to3': [], '4plus': [] };
    const switcherToFirst = { switcher: [], single: [] };
    const switcherToFive = { switcher: [], single: [] };
    const switcherNovFirstByOtherRole = { otherRoleHigher: [], otherRoleNovOnly: [] };
    const switcherNovByDir = {
      fToLHigher: { starts: [], hit: 0, total: 0 },
      lToFHigher: { starts: [], hit: 0, total: 0 },
      singleRoleL: { starts: [], hit: 0, total: 0 },
      singleRoleF: { starts: [], hit: 0, total: 0 },
    };
    const firstFinalPredToFive = { podium: [], place10plus: [], mid: [] };
    const earlyYSharePredToFive = { lt30: [], '30to50': [], gt50: [] };
    const fastClimber12mToIntFinal = { le12m: { hits: 0, total: 0 }, gt12m: { hits: 0, total: 0 } };
    const longTenureAcc = {
      NOV: { totalDancers: 0, tenPlus: 0, yDelta: [] },
      INT: { totalDancers: 0, tenPlus: 0, yDelta: [] },
      ADV: { totalDancers: 0, tenPlus: 0, yDelta: [] },
      ALS: { totalDancers: 0, tenPlus: 0, yDelta: [] },
    };
    const pointsStrategy = { steady1pt: [], podiumHit: [] };
    const maxDryStreaks = [];
    const afterFirstFinal = { hits: 0, total: 0 };
    const afterFirstFinalByDiv = {
      NOV: { hits: 0, total: 0 },
      INT: { hits: 0, total: 0 },
      ADV: { hits: 0, total: 0 },
      ALS: { hits: 0, total: 0 },
      CHMP: { hits: 0, total: 0 },
    };
    const nearGraduation = { hits: 0, total: 0 };
    const approvalByStartIdx = {}; // idx (1..6) -> yShare[]
    const retention2324 = {
      all: { total: 0, start2: 0, start3: 0, final1: 0, final5: 0 },
      byFirstOutcome: {
        madeFinal: { total: 0, start2: 0, start3: 0 },
        prelimOut: { total: 0, start2: 0, start3: 0 },
      },
      byFirstSize: {
        small: { total: 0, start2: 0, final1: 0 },
        medium: { total: 0, start2: 0, final1: 0 },
        large: { total: 0, start2: 0, final1: 0 },
      },
    };
    const eventLoyalty = {
      madeFinal: { hits: 0, total: 0 },
      prelimOut: { hits: 0, total: 0 },
    };
    const pauseEffect = {};
    const backToBack = {};
    const altNextEvent = { ALT: { hits: 0, total: 0 }, OUT: { hits: 0, total: 0 } };
    const euSubStartsToFive = {};
    const naSubStartsToFive = {};
    const formatCompare = {};
    const pyramidHardness = {};
    const seasonHardness = {};
    const secondChance = { small: { hits: 0, total: 0 }, large: { hits: 0, total: 0 } };
    const reproducibility = { small: [], large: [] };
    const homeVsAwayFieldSize = {};
    const homeVsAwayDirection = { EUtoNA: { home: { hits: 0, total: 0 }, away: { hits: 0, total: 0 } }, NAtoEU: { home: { hits: 0, total: 0 }, away: { hits: 0, total: 0 } } };
    const homeVsNeighbor = { home: { hits: 0, total: 0 }, neighbor: { hits: 0, total: 0 } };
    const homeVsNeighborBySize = {
      small: { home: { hits: 0, total: 0 }, neighbor: { hits: 0, total: 0 } },
      medium: { home: { hits: 0, total: 0 }, neighbor: { hits: 0, total: 0 } },
      large: { home: { hits: 0, total: 0 }, neighbor: { hits: 0, total: 0 } },
    };
    const dialectFinals = { same: { placeSum: 0, n: 0 }, diff: { placeSum: 0, n: 0 } };
    const dialectFinalsByStrength = {
      high: { same: { placeSum: 0, n: 0 }, diff: { placeSum: 0, n: 0 } },
      mid: { same: { placeSum: 0, n: 0 }, diff: { placeSum: 0, n: 0 } },
      low: { same: { placeSum: 0, n: 0 }, diff: { placeSum: 0, n: 0 } },
    };

    // Index event-level years for event loyalty lookup
    const eventsByPerson = new Map();
    for (const entries of timelinesByPersonDiv.values()) {
      const pk = entries[0].personKey;
      if (!eventsByPerson.has(pk)) eventsByPerson.set(pk, []);
      for (const e of entries) eventsByPerson.get(pk).push(e);
    }

    // Track division jumps & early/late move-ups
    const jumpFirstFinal = { 'NOV->INT': { hits: 0, total: 0 }, 'INT->ADV': { hits: 0, total: 0 }, 'ADV->ALS': { hits: 0, total: 0 } };
    const novToIntGapEvents = [];
    const gradSpeedToInt = { fast5to7: { hits: 0, total: 0 }, slow12plus: { hits: 0, total: 0 } };
    const moveUpTiming = { early16to20: { hits: 0, total: 0 }, late25plus: { hits: 0, total: 0 } };
    const intEntryByQuarter = { Q1: { hits: 0, total: 0 }, Q2: { hits: 0, total: 0 }, Q3: { hits: 0, total: 0 }, Q4: { hits: 0, total: 0 } };
    const cohortByStartYear = {
      '2023': { first: [], five: [] },
      '2024': { first: [], five: [] },
      '2025': { first: [], five: [] },
    };
    const firstAbroad = {
      startsBefore: [],
      finalsBefore: [],
      before: { hits: 0, total: 0 },
      after: { hits: 0, total: 0 },
    };
    const comeback12m = {
      yBefore: [],
      yAfter: [],
      yDelta: [],
      finalBefore: { hits: 0, total: 0 },
      finalAfter: { hits: 0, total: 0 },
    };

    for (const [, entries] of timelinesByPersonDiv.entries()) {
      const div = entries[0].division;
      const pk = entries[0].personKey;

      // Cross-division global stats (pause, back-to-back, alt next event, format, pyramid, season, second chance, reproducibility)
      for (let i = 0; i < entries.length; i++) {
        const cur = entries[i];
        const fsBucket = fieldSizeBucket(cur.fieldSize);

        // 2 vs 3 rounds
        if (cur.roundsCount === 2 || cur.roundsCount === 3) {
          bumpRate(formatCompare, `${div}_r${cur.roundsCount}_${fsBucket}`, cur.madeFinal);
        }

        // Event pyramid & season quarter hardness (for NOV)
        if (div === 'NOV') {
          const isExp = i >= 2;
          const pb = pyramidBucket(cur.advAlsShare);
          if (pb) bumpRate(pyramidHardness, pb, isExp);
          if (cur.seasonQuarter) bumpRate(seasonHardness, cur.seasonQuarter, isExp);
        }

        // Dialect in finals (same inferred home country as partner, overall & by avg prelim Y-share)
        if (cur.madeFinal && cur.partnerKey && typeof cur.finalPlace === 'number') {
          const myHome = homeCountryByPerson.get(pk);
          const pHome = homeCountryByPerson.get(cur.partnerKey);
          if (myHome && pHome) {
            const side = myHome === pHome ? 'same' : 'diff';
            dialectFinals[side].placeSum += cur.finalPlace;
            dialectFinals[side].n++;
            if (typeof cur.firstRoundYShare === 'number' && typeof cur.partnerFirstRoundYShare === 'number') {
              const avgY = (cur.firstRoundYShare + cur.partnerFirstRoundYShare) / 2;
              const strKey = avgY >= 0.75 ? 'high' : avgY >= 0.5 ? 'mid' : 'low';
              dialectFinalsByStrength[strKey][side].placeSum += cur.finalPlace;
              dialectFinalsByStrength[strKey][side].n++;
            }
          }
        }

        // Pairwise sequential transitions
        if (i + 1 < entries.length) {
          const next = entries[i + 1];
          if (!cur.isYearOnly && !next.isYearOnly && next.dateMs > cur.dateMs) {
            const gapDays = Math.round((next.dateMs - cur.dateMs) / DAY_MS);
            if (gapDays <= 60) bumpRate(pauseEffect, 'le2m', next.madeFinal);
            else if (gapDays <= 180) bumpRate(pauseEffect, '3to6m', next.madeFinal);
            else bumpRate(pauseEffect, 'gt6m', next.madeFinal);

            if (gapDays <= 14) bumpRate(backToBack, 'le14d', next.madeFinal);
            else if (gapDays <= 60) bumpRate(backToBack, '15to60d', next.madeFinal);

            // Comeback check after >= 12 months pause (365+ days)
            if (gapDays >= 365) {
              bumpRate({ x: comeback12m.finalBefore }, 'x', cur.madeFinal);
              bumpRate({ x: comeback12m.finalAfter }, 'x', next.madeFinal);
              if (typeof cur.firstRoundYShare === 'number' && typeof next.firstRoundYShare === 'number') {
                comeback12m.yBefore.push(cur.firstRoundYShare);
                comeback12m.yAfter.push(next.firstRoundYShare);
                comeback12m.yDelta.push(Number((next.firstRoundYShare - cur.firstRoundYShare).toFixed(4)));
              }
            }

            // Reproducibility (close events <= 90d, same field-size bucket)
            if (gapDays <= 90 && typeof cur.firstRoundYShare === 'number' && typeof next.firstRoundYShare === 'number') {
              const diff = Math.abs(next.firstRoundYShare - cur.firstRoundYShare);
              if (fsBucket === 'small' && fieldSizeBucket(next.fieldSize) === 'small') reproducibility.small.push(diff);
              if (fsBucket === 'large' && fieldSizeBucket(next.fieldSize) === 'large') reproducibility.large.push(diff);
            }
          }
          // Alternate next event
          if (cur.firstRoundState === 'ALT') bumpRate(altNextEvent, 'ALT', next.madeFinal);
          else if (cur.firstRoundState === 'OUT') bumpRate(altNextEvent, 'OUT', next.madeFinal);

          // Second chance (prelim out in small vs large field)
          if (!cur.madeFinal && (fsBucket === 'small' || fsBucket === 'large')) {
            bumpRate(secondChance, fsBucket, next.madeFinal);
          }
        }

        // Event loyalty (did this dancer appear at the same event in year+1?)
        if (cur.eventId && cur.year >= 2022 && cur.year <= 2025) {
          const baseId = String(cur.eventId).replace(/20\d{2}/g, '');
          const nextYearHit = (eventsByPerson.get(pk) || []).some((o) => o.year === cur.year + 1 && String(o.eventId || '').replace(/20\d{2}/g, '') === baseId);
          bumpRate(eventLoyalty, cur.madeFinal ? 'madeFinal' : 'prelimOut', nextYearHit);
        }
      }

      // Home vs Away field size, EU->NA / NA->EU direction, Home vs Neighbor (INT/ADV/ALS/CHMP)
      if (div !== 'NOV' && entries.length >= 2) {
        const regCounts = {};
        for (const e of entries) regCounts[e.region] = (regCounts[e.region] || 0) + 1;
        const [homeReg, homeN] = Object.entries(regCounts).sort((a, b) => b[1] - a[1])[0];
        if (homeN / entries.length >= 0.6 && homeN < entries.length) {
          if (!homeVsAwayFieldSize[div]) homeVsAwayFieldSize[div] = { homeSizes: [], awaySizes: [] };
          for (const e of entries) {
            if (typeof e.fieldSize === 'number') {
              if (e.region === homeReg) homeVsAwayFieldSize[div].homeSizes.push(e.fieldSize);
              else homeVsAwayFieldSize[div].awaySizes.push(e.fieldSize);
            }
            if (homeReg === 'EU' && (e.region === 'EU' || e.region === 'NA')) {
              bumpRate(homeVsAwayDirection.EUtoNA, e.region === 'EU' ? 'home' : 'away', e.madeFinal);
            } else if (homeReg === 'NA' && (e.region === 'NA' || e.region === 'EU')) {
              bumpRate(homeVsAwayDirection.NAtoEU, e.region === 'NA' ? 'home' : 'away', e.madeFinal);
            }
          }
        }
        // Intra-EU home country vs neighbor country
        if (homeReg === 'EU') {
          const myHomeCc = homeCountryByPerson.get(pk);
          if (myHomeCc) {
            const euEntries = entries.filter((e) => e.region === 'EU' && e.countryCode);
            if (euEntries.some((e) => e.countryCode === myHomeCc) && euEntries.some((e) => e.countryCode !== myHomeCc)) {
              for (const e of euEntries) {
                const side = e.countryCode === myHomeCc ? 'home' : 'neighbor';
                bumpRate(homeVsNeighbor, side, e.madeFinal);
                if (homeVsNeighborBySize[e.eventSize]) {
                  bumpRate(homeVsNeighborBySize[e.eventSize], side, e.madeFinal);
                }
              }
            }
          }
        }
      }

      // Long-tenure tracking (>= 10 starts in the same division)
      if (longTenureAcc[div]) {
        longTenureAcc[div].totalDancers++;
        if (entries.length >= 10) {
          longTenureAcc[div].tenPlus++;
          const first3Y = entries.slice(0, 3).map((e) => e.firstRoundYShare).filter((x) => typeof x === 'number');
          const last3Y = entries.slice(-3).map((e) => e.firstRoundYShare).filter((x) => typeof x === 'number');
          if (first3Y.length && last3Y.length) {
            const delta = Number((mean(last3Y) - mean(first3Y)).toFixed(4));
            longTenureAcc[div].yDelta.push(delta);
          }
        }
      }

      // Back-to-back final rate after 1st final per division (NOV, INT, ADV, ALS, CHMP)
      if (afterFirstFinalByDiv[div]) {
        const firstFinIdx = entries.findIndex((e) => e.madeFinal);
        if (firstFinIdx !== -1 && firstFinIdx + 1 < entries.length) {
          bumpRate(afterFirstFinalByDiv, div, entries[firstFinIdx + 1].madeFinal);
        }
      }

      // Division jumps (NOV->INT, INT->ADV, ADV->ALS)
      const divIdx = DIV_ORDER.indexOf(div);
      if (divIdx >= 1 && divIdx <= 3) {
        const prevDiv = DIV_ORDER[divIdx - 1];
        const prevEntries = timelinesByPersonDiv.get(`${pk}|${prevDiv}`);
        if (prevEntries && prevEntries.length) {
          const jumpKey = `${prevDiv}->${div}`;
          if (jumpFirstFinal[jumpKey]) bumpRate(jumpFirstFinal, jumpKey, entries[0].madeFinal);

          if (jumpKey === 'NOV->INT') {
            if (entries[0].seasonQuarter && intEntryByQuarter[entries[0].seasonQuarter]) {
              bumpRate(intEntryByQuarter, entries[0].seasonQuarter, entries[0].madeFinal);
            }
            if (!prevEntries[0].isYearOnly && !entries[0].isYearOnly && entries[0].dateMs >= prevEntries[0].dateMs) {
              const novSpanDays = Math.round((entries[0].dateMs - prevEntries[0].dateMs) / DAY_MS);
              const firstIntFinal = entries.find((e) => e.madeFinal && !e.isYearOnly);
              const intFinalWithin12m = Boolean(firstIntFinal && (firstIntFinal.dateMs - entries[0].dateMs) <= 365 * DAY_MS);
              bumpRate(fastClimber12mToIntFinal, novSpanDays <= 365 ? 'le12m' : 'gt12m', intFinalWithin12m);
            }
            const prevFinals = prevEntries.filter((e) => e.madeFinal);
            if (prevFinals.length >= 5) {
              const fifthDate = prevFinals[4].dateMs;
              const between = prevEntries.filter((e) => e.dateMs > fifthDate && e.dateMs < entries[0].dateMs).length;
              novToIntGapEvents.push(between);
              const startsAt5 = prevEntries.findIndex((e) => e === prevFinals[4]) + 1;
              const first3Int = entries.slice(0, 3);
              if (startsAt5 >= 5 && startsAt5 <= 7) {
                for (const x of first3Int) bumpRate(gradSpeedToInt, 'fast5to7', x.madeFinal);
              } else if (startsAt5 >= 12) {
                for (const x of first3Int) bumpRate(gradSpeedToInt, 'slow12plus', x.madeFinal);
              }
            }
            const estPts = prevEntries.reduce((s, e) => s + (e.estimatedPoints || 0), 0);
            if (estPts >= 16 && estPts <= 20) bumpRate(moveUpTiming, 'early16to20', entries[0].madeFinal);
            else if (estPts >= 25) bumpRate(moveUpTiming, 'late25plus', entries[0].madeFinal);
          }
        }
      }

      // NOV-specific trajectory cohorts (2023-2025 starters, 2022 lead-in excluded)
      if (div !== 'NOV') continue;
      const firstYear = entries[0].year;
      if (firstYear === 2022 || firstYear < 2023 || firstYear > 2025) continue;

      // Approval curve before 1st final
      let finalsCount = 0;
      let firstFinalIdx = -1;
      let fiveFinalsIdx = -1;
      let curDry = 0;
      let maxDry = 0;
      let estPtsSum = 0;
      let est15Idx = -1;
      let podiumHitInNov = false;

      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (firstFinalIdx === -1 && i < 6 && typeof e.firstRoundYShare === 'number') {
          (approvalByStartIdx[String(i + 1)] ||= []).push(e.firstRoundYShare);
        }
        if (e.madeFinal) {
          if (finalsCount === 0 && i + 1 < entries.length) {
            bumpRate({ x: afterFirstFinal }, 'x', entries[i + 1].madeFinal);
          }
          finalsCount++;
          if (finalsCount === 1) firstFinalIdx = i;
          if (finalsCount === 5) fiveFinalsIdx = i;
          if (finalsCount === 4 && i + 1 < entries.length) {
            bumpRate({ x: nearGraduation }, 'x', entries[i + 1].madeFinal);
          }
          if (typeof e.finalPlace === 'number' && e.finalPlace <= 3) podiumHitInNov = true;
          estPtsSum += e.estimatedPoints || 0;
          if (est15Idx === -1 && estPtsSum >= 15) est15Idx = i;
          curDry = 0;
        } else {
          curDry++;
          if (curDry > maxDry) maxDry = curDry;
        }
      }

      // Retention 2023-2024 cohort
      if (firstYear === 2023 || firstYear === 2024) {
        retention2324.all.total++;
        if (entries.length >= 2) retention2324.all.start2++;
        if (entries.length >= 3) retention2324.all.start3++;
        if (firstFinalIdx !== -1) retention2324.all.final1++;
        if (fiveFinalsIdx !== -1) retention2324.all.final5++;

        const fo = entries[0].madeFinal ? 'madeFinal' : 'prelimOut';
        retention2324.byFirstOutcome[fo].total++;
        if (entries.length >= 2) retention2324.byFirstOutcome[fo].start2++;
        if (entries.length >= 3) retention2324.byFirstOutcome[fo].start3++;

        const fs = entries[0].eventSize;
        if (fs === 'small' || fs === 'medium' || fs === 'large') {
          retention2324.byFirstSize[fs].total++;
          if (entries.length >= 2) retention2324.byFirstSize[fs].start2++;
          if (firstFinalIdx !== -1) retention2324.byFirstSize[fs].final1++;
        }
      }

      const isSwitcher = Boolean(entries[0].nameKey && switcherNameKeys.has(entries[0].nameKey));
      const entryRole = entries[0].role;
      const isHigherOtherForDir = isSwitcher && switcherHasHigherOtherRoleKeys.has(entries[0].nameKey);
      const dirSlot = !isSwitcher
        ? (entryRole === 'L' ? switcherNovByDir.singleRoleL : entryRole === 'F' ? switcherNovByDir.singleRoleF : null)
        : (isHigherOtherForDir
          ? (entryRole === 'L' ? switcherNovByDir.fToLHigher : entryRole === 'F' ? switcherNovByDir.lToFHigher : null)
          : null);
      if (dirSlot) {
        for (const e of entries) {
          dirSlot.total++;
          if (e.madeFinal) dirSlot.hit++;
        }
      }
      const yrKey = String(firstYear);
      // First abroad event in NOV (relative to inferred home country)
      const myHomeCountry = homeCountryByPerson.get(pk);
      if (myHomeCountry) {
        const abroadIdx = entries.findIndex((e) => e.countryCode && e.countryCode !== myHomeCountry);
        if (abroadIdx >= 1) {
          firstAbroad.startsBefore.push(abroadIdx + 1);
          firstAbroad.finalsBefore.push(entries.slice(0, abroadIdx).filter((e) => e.madeFinal).length);
          for (const e of entries.slice(0, abroadIdx)) bumpRate({ x: firstAbroad.before }, 'x', e.madeFinal);
          for (const e of entries.slice(abroadIdx)) bumpRate({ x: firstAbroad.after }, 'x', e.madeFinal);
        }
      }
      if (firstFinalIdx !== -1) {
        const starts = firstFinalIdx + 1;
        novStartsToFirst.push(starts);
        if (cohortByStartYear[yrKey]) cohortByStartYear[yrKey].first.push(starts);
        switcherToFirst[isSwitcher ? 'switcher' : 'single'].push(starts);
        if (isSwitcher) {
          const isHigherOther = switcherHasHigherOtherRoleKeys.has(entries[0].nameKey);
          switcherNovFirstByOtherRole[isHigherOther ? 'otherRoleHigher' : 'otherRoleNovOnly'].push(starts);
        }
        if (dirSlot) {
          dirSlot.starts.push(starts);
        }
        if (!entries[0].isYearOnly && !entries[firstFinalIdx].isYearOnly) {
          novMonthsToFirst.push((entries[firstFinalIdx].dateMs - entries[0].dateMs) / (30.44 * DAY_MS));
        }
        const slice = entries.slice(0, starts);
        const sm = slice.filter((e) => e.eventSize === 'small').length;
        const md = slice.filter((e) => e.eventSize === 'medium').length;
        const lg = slice.filter((e) => e.eventSize === 'large').length;
        if (sm / slice.length >= 0.6) sizeTypeFirst.small.push(starts);
        else if (lg / slice.length >= 0.6) sizeTypeFirst.large.push(starts);
        else sizeTypeFirst.mixed.push(starts);
        if (starts === 1) {
          sizeMixFast1.small += sm; sizeMixFast1.medium += md; sizeMixFast1.large += lg; sizeMixFast1.total += slice.length;
        } else if (starts >= 7) {
          sizeMixSlow7.small += sm; sizeMixSlow7.medium += md; sizeMixSlow7.large += lg; sizeMixSlow7.total += slice.length;
        }
      }

      if (fiveFinalsIdx !== -1) {
        const starts = fiveFinalsIdx + 1;
        novStartsToFive.push(starts);
        if (cohortByStartYear[yrKey]) cohortByStartYear[yrKey].five.push(starts);
        maxDryStreaks.push(maxDry);
        switcherToFive[isSwitcher ? 'switcher' : 'single'].push(starts);
        if (!entries[0].isYearOnly && !entries[fiveFinalsIdx].isYearOnly) {
          const months = (entries[fiveFinalsIdx].dateMs - entries[0].dateMs) / (30.44 * DAY_MS);
          novMonthsToFive.push(months);
          const perYear = months >= 6 ? starts / (months / 12) : starts;
          if (perYear < 2.5) freqToFive['1to2'].push(starts);
          else if (perYear < 4.5) freqToFive['3to4'].push(starts);
          else freqToFive['5plus'].push(starts);
        }

        const slice = entries.slice(0, starts);
        const sm = slice.filter((e) => e.eventSize === 'small').length;
        const md = slice.filter((e) => e.eventSize === 'medium').length;
        const lg = slice.filter((e) => e.eventSize === 'large').length;
        if (sm / slice.length >= 0.6) sizeTypeFive.small.push(starts);
        else if (lg / slice.length >= 0.6) sizeTypeFive.large.push(starts);
        else sizeTypeFive.mixed.push(starts);

        if (starts <= 8) {
          sizeMixFast.small += sm; sizeMixFast.medium += md; sizeMixFast.large += lg; sizeMixFast.total += slice.length;
        } else if (starts >= 13) {
          sizeMixSlow.small += sm; sizeMixSlow.medium += md; sizeMixSlow.large += lg; sizeMixSlow.total += slice.length;
        }

        const countries = new Set(slice.map((e) => e.countryCode).filter(Boolean)).size;
        if (countries === 1) travelToFive['1'].push(starts);
        else if (countries <= 3) travelToFive['2to3'].push(starts);
        else if (countries >= 4) travelToFive['4plus'].push(starts);

        const firstFinalPlace = entries[firstFinalIdx]?.finalPlace;
        if (typeof firstFinalPlace === 'number') {
          if (firstFinalPlace <= 3) firstFinalPredToFive.podium.push(starts);
          else if (firstFinalPlace >= 10) firstFinalPredToFive.place10plus.push(starts);
          else firstFinalPredToFive.mid.push(starts);
        }

        const first3Y = entries.slice(0, 3).map((e) => e.firstRoundYShare).filter((x) => typeof x === 'number');
        if (first3Y.length >= 2) {
          const avg3Y = first3Y.reduce((s, x) => s + x, 0) / first3Y.length;
          const bucket = avg3Y < 0.3 ? 'lt30' : avg3Y < 0.5 ? '30to50' : 'gt50';
          earlyYSharePredToFive[bucket].push(starts);
        }

        // Subregions
        if (entries[0].region === 'EU' && entries[0].countryCode) {
          const sr = euSubregionOf(entries[0].countryCode);
          (euSubStartsToFive[sr] ||= []).push(starts);
        } else if (entries[0].region === 'NA' && entries[0].subRegion) {
          (naSubStartsToFive[entries[0].subRegion] ||= []).push(starts);
        }
      }

      if (est15Idx !== -1) {
        pointsStrategy[podiumHitInNov ? 'podiumHit' : 'steady1pt'].push(est15Idx + 1);
      }
    }

    // Anonymous judge dynamics (strictly deduplicated panel records, Chief Judge excluded)
    const sortedPanels = [...judgePanels].sort((a, b) => a.dateMs - b.dateMs);
    const judgeAppearances = new Map();
    const judgeWeekendRounds = new Map();
    const judgeYearYesRates = new Map();
    const pairStats = new Map();
    const expCallbacks = { '1to4': [], '5to19': [], '20plus': [] };
    const expFinals = { '1to4': [], '5to19': [], '20plus': [] };
    const learningCurve = {};
    const panelMix = { mixed: { agree: 0, total: 0 }, allRookie: { agree: 0, total: 0 }, allVeteran: { agree: 0, total: 0 } };
    const workload = { '1': [], '2to3': [], '4to5': [], '6plus': [] };

    let totalJudgeSlots = 0;
    for (const p of sortedPanels) {
      const priorCounts = p.votingJudgeKeys.map((k) => judgeAppearances.get(k) || 0);
      const hasRookie = priorCounts.some((c) => c < 4);
      const hasVet = priorCounts.some((c) => c >= 19);
      if (p.kind === 'callback' && p.panelAgreement?.total > 0) {
        const key = hasRookie && hasVet ? 'mixed' : (!hasVet ? 'allRookie' : 'allVeteran');
        panelMix[key].agree += p.panelAgreement.agree;
        panelMix[key].total += p.panelAgreement.total;
      }

      // Frequent judge pairs
      for (let i = 0; i < p.votingJudgeKeys.length; i++) {
        for (let j = i + 1; j < p.votingJudgeKeys.length; j++) {
          const a = p.votingJudgeKeys[i];
          const b = p.votingJudgeKeys[j];
          const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
          if (!pairStats.has(pairKey)) pairStats.set(pairKey, { rounds: 0, agreeSum: 0, agreeN: 0 });
          const ps = pairStats.get(pairKey);
          ps.rounds++;
          const ra = p.byJudge[a]?.agreeWithRestRate;
          const rb = p.byJudge[b]?.agreeWithRestRate;
          if (typeof ra === 'number' && typeof rb === 'number') {
            ps.agreeSum += 1 - Math.abs(ra - rb);
            ps.agreeN++;
          }
        }
      }

      for (const jKey of p.votingJudgeKeys) {
        totalJudgeSlots++;
        const appNum = (judgeAppearances.get(jKey) || 0) + 1;
        judgeAppearances.set(jKey, appNum);
        const tier = appNum <= 4 ? '1to4' : appNum <= 19 ? '5to19' : '20plus';
        const stats = p.byJudge[jKey] || {};

        if (p.kind === 'callback' && typeof stats.agreeWithRestRate === 'number') {
          expCallbacks[tier].push(stats.agreeWithRestRate);
          if (appNum <= 10) (learningCurve[String(appNum)] ||= []).push(stats.agreeWithRestRate);

          if (p.weekendKey) {
            const wkKey = `${jKey}|${p.weekendKey}`;
            const wkN = (judgeWeekendRounds.get(wkKey) || 0) + 1;
            judgeWeekendRounds.set(wkKey, wkN);
            const wkBucket = wkN === 1 ? '1' : wkN <= 3 ? '2to3' : wkN <= 5 ? '4to5' : '6plus';
            workload[wkBucket].push(stats.agreeWithRestRate);
          }
        } else if (p.kind === 'final' && typeof stats.spearmanWithRest === 'number') {
          expFinals[tier].push(stats.spearmanWithRest);
        }

        if (p.year && typeof stats.yesRate === 'number') {
          if (!judgeYearYesRates.has(jKey)) judgeYearYesRates.set(jKey, {});
          const yMap = judgeYearYesRates.get(jKey);
          (yMap[p.year] ||= []).push(stats.yesRate);
        }
      }
    }

    // Concentration: top 10% busiest judges share of all judge-round slots
    const sortedCounts = [...judgeAppearances.values()].sort((a, b) => b - a);
    const top10Count = Math.max(1, Math.ceil(sortedCounts.length * 0.1));
    const top10Slots = sortedCounts.slice(0, top10Count).reduce((s, x) => s + x, 0);
    const concentrationPct = sortedCounts.length >= minN ? pct(top10Slots, totalJudgeSlots) : null;

    // Frequent vs rare judge pairs
    const freqPairs = [];
    const rarePairs = [];
    for (const ps of pairStats.values()) {
      if (!ps.agreeN) continue;
      const val = ps.agreeSum / ps.agreeN;
      if (ps.rounds >= 5) freqPairs.push(val);
      else if (ps.rounds <= 2) rarePairs.push(val);
    }

    // Year-over-year yesRate drift
    const drifts = [];
    for (const yMap of judgeYearYesRates.values()) {
      const yrs = Object.keys(yMap).map(Number).sort((a, b) => a - b);
      if (yrs.length >= 2) {
        const firstMean = mean(yMap[yrs[0]]);
        const lastMean = mean(yMap[yrs[yrs.length - 1]]);
        if (firstMean !== null && lastMean !== null) drifts.push(lastMean - firstMean);
      }
    }

    const approvalCurve = {};
    for (const [k, arr] of Object.entries(approvalByStartIdx)) {
      approvalCurve[k] = arr.length >= minN ? { n: arr.length, median: quantile(arr, 0.5) } : { n: null, median: null };
    }

    const fieldSizeOut = {};
    for (const [div, v] of Object.entries(homeVsAwayFieldSize)) {
      fieldSizeOut[div] = {
        homeAvg: v.homeSizes.length >= minN ? mean(v.homeSizes) : null,
        awayAvg: v.awaySizes.length >= minN ? mean(v.awaySizes) : null,
      };
    }

    const sizeMixPct = (m) => (m.total >= minN
      ? { smallPct: pct(m.small, m.total), mediumPct: pct(m.medium, m.total), largePct: pct(m.large, m.total) }
      : { smallPct: null, mediumPct: null, largePct: null });

    return {
      percentiles: {
        startsToFirstFinal: summaryStats(novStartsToFirst, minN),
        startsToFiveFinals: summaryStats(novStartsToFive, minN),
        monthsToFirstFinal: summaryStats(novMonthsToFirst, minN),
        monthsToFiveFinals: summaryStats(novMonthsToFive, minN),
      },
      eventSizeSplits: {
        startsToFirstFinal: {
          small: summaryStats(sizeTypeFirst.small, minN),
          mixed: summaryStats(sizeTypeFirst.mixed, minN),
          large: summaryStats(sizeTypeFirst.large, minN),
        },
        startsToFiveFinals: {
          small: summaryStats(sizeTypeFive.small, minN),
          mixed: summaryStats(sizeTypeFive.mixed, minN),
          large: summaryStats(sizeTypeFive.large, minN),
        },
        sizeMixBySpeed: {
          fast1: sizeMixPct(sizeMixFast1),
          slow7plus: sizeMixPct(sizeMixSlow7),
          fast5to8: sizeMixPct(sizeMixFast),
          slow13plus: sizeMixPct(sizeMixSlow),
        },
      },
      startFrequencyToFive: {
        '1to2': summaryStats(freqToFive['1to2'], minN),
        '3to4': summaryStats(freqToFive['3to4'], minN),
        '5plus': summaryStats(freqToFive['5plus'], minN),
      },
      travelDiversityToFive: {
        '1': summaryStats(travelToFive['1'], minN),
        '2to3': summaryStats(travelToFive['2to3'], minN),
        '4plus': summaryStats(travelToFive['4plus'], minN),
      },
      subregionsToFive: {
        EU: Object.fromEntries(Object.entries(euSubStartsToFive).map(([k, v]) => [k, summaryStats(v, minN)])),
        NA: Object.fromEntries(Object.entries(naSubStartsToFive).map(([k, v]) => [k, summaryStats(v, minN)])),
      },
      homeVsAwayExtended: {
        fieldSizeByDiv: fieldSizeOut,
        direction: {
          EUtoNA: finalizeRateMap(homeVsAwayDirection.EUtoNA, minN),
          NAtoEU: finalizeRateMap(homeVsAwayDirection.NAtoEU, minN),
        },
        euHomeVsNeighbor: finalizeRateMap(homeVsNeighbor, minN),
        euHomeVsNeighborBySize: {
          small: finalizeRateMap(homeVsNeighborBySize.small, minN),
          medium: finalizeRateMap(homeVsNeighborBySize.medium, minN),
          large: finalizeRateMap(homeVsNeighborBySize.large, minN),
        },
      },
      switchers: {
        startsToFirstFinal: {
          switcher: summaryStats(switcherToFirst.switcher, minN),
          singleRole: summaryStats(switcherToFirst.single, minN),
        },
        startsToFiveFinals: {
          switcher: summaryStats(switcherToFive.switcher, minN),
          singleRole: summaryStats(switcherToFive.single, minN),
        },
        directionCounts: {
          LtoF: switchDirectionCounts.LtoF >= minN ? switchDirectionCounts.LtoF : null,
          FtoL: switchDirectionCounts.FtoL >= minN ? switchDirectionCounts.FtoL : null,
        },
        dualRoleSameWeekend: finalizeRateMap(dualRoleWeekend, minN),
        dualWeekendNovVsHigherYShare: {
          nov: {
            dual: summaryStats(dualWeekendYShare.nov.dual, minN),
            single: summaryStats(dualWeekendYShare.nov.single, minN),
          },
          higher: {
            dual: summaryStats(dualWeekendYShare.higher.dual, minN),
            single: summaryStats(dualWeekendYShare.higher.single, minN),
          },
        },
        novWithHigherOtherRole: novWithHigherOtherRoleCount >= minN ? novWithHigherOtherRoleCount : null,
        novStartsToFirstByOtherRole: {
          otherRoleHigher: summaryStats(switcherNovFirstByOtherRole.otherRoleHigher, minN),
          otherRoleNovOnly: summaryStats(switcherNovFirstByOtherRole.otherRoleNovOnly, minN),
        },
        novByDirectionAndRole: {
          fToLHigher: {
            startsToFirstFinal: summaryStats(switcherNovByDir.fToLHigher.starts, minN),
            prelimHitRate: switcherNovByDir.fToLHigher.total >= minN
              ? { n: switcherNovByDir.fToLHigher.total, pct: pct(switcherNovByDir.fToLHigher.hit, switcherNovByDir.fToLHigher.total) }
              : null,
          },
          lToFHigher: {
            startsToFirstFinal: summaryStats(switcherNovByDir.lToFHigher.starts, minN),
            prelimHitRate: switcherNovByDir.lToFHigher.total >= minN
              ? { n: switcherNovByDir.lToFHigher.total, pct: pct(switcherNovByDir.lToFHigher.hit, switcherNovByDir.lToFHigher.total) }
              : null,
          },
          singleRoleL: {
            startsToFirstFinal: summaryStats(switcherNovByDir.singleRoleL.starts, minN),
            prelimHitRate: switcherNovByDir.singleRoleL.total >= minN
              ? { n: switcherNovByDir.singleRoleL.total, pct: pct(switcherNovByDir.singleRoleL.hit, switcherNovByDir.singleRoleL.total) }
              : null,
          },
          singleRoleF: {
            startsToFirstFinal: summaryStats(switcherNovByDir.singleRoleF.starts, minN),
            prelimHitRate: switcherNovByDir.singleRoleF.total >= minN
              ? { n: switcherNovByDir.singleRoleF.total, pct: pct(switcherNovByDir.singleRoleF.hit, switcherNovByDir.singleRoleF.total) }
              : null,
          },
        },
      },
      retention2023to2024: {
        all: retention2324.all.total >= minN ? {
          n: retention2324.all.total,
          start2Pct: pct(retention2324.all.start2, retention2324.all.total),
          start3Pct: pct(retention2324.all.start3, retention2324.all.total),
          final1Pct: pct(retention2324.all.final1, retention2324.all.total),
          final5Pct: pct(retention2324.all.final5, retention2324.all.total),
        } : null,
        byFirstOutcome: {
          madeFinal: retention2324.byFirstOutcome.madeFinal.total >= minN ? {
            n: retention2324.byFirstOutcome.madeFinal.total,
            start2Pct: pct(retention2324.byFirstOutcome.madeFinal.start2, retention2324.byFirstOutcome.madeFinal.total),
            start3Pct: pct(retention2324.byFirstOutcome.madeFinal.start3, retention2324.byFirstOutcome.madeFinal.total),
          } : null,
          prelimOut: retention2324.byFirstOutcome.prelimOut.total >= minN ? {
            n: retention2324.byFirstOutcome.prelimOut.total,
            start2Pct: pct(retention2324.byFirstOutcome.prelimOut.start2, retention2324.byFirstOutcome.prelimOut.total),
            start3Pct: pct(retention2324.byFirstOutcome.prelimOut.start3, retention2324.byFirstOutcome.prelimOut.total),
          } : null,
        },
        byFirstSize: Object.fromEntries(Object.entries(retention2324.byFirstSize).map(([k, v]) => [k, v.total >= minN ? {
          n: v.total,
          start2Pct: pct(v.start2, v.total),
          final1Pct: pct(v.final1, v.total),
        } : null])),
      },
      eventLoyalty: finalizeRateMap(eventLoyalty, minN),
      timingEffects: {
        pauseEffect: finalizeRateMap(pauseEffect, minN),
        backToBack: finalizeRateMap(backToBack, minN),
        comebackAfter12m: {
          yShareBefore: summaryStats(comeback12m.yBefore, minN),
          yShareAfter: summaryStats(comeback12m.yAfter, minN),
          yShareDelta: summaryStats(comeback12m.yDelta, minN),
          finalRateBefore: rateStat(comeback12m.finalBefore.hits, comeback12m.finalBefore.total, minN),
          finalRateAfter: rateStat(comeback12m.finalAfter.hits, comeback12m.finalAfter.total, minN),
        },
      },
      cohortByStartYear: Object.fromEntries(Object.entries(cohortByStartYear).map(([yr, v]) => [yr, {
        startsToFirstFinal: summaryStats(v.first, minN),
        startsToFiveFinals: summaryStats(v.five, minN),
      }])),
      firstAbroadEvent: {
        startsBeforeFirstAbroad: summaryStats(firstAbroad.startsBefore, minN),
        finalsBeforeFirstAbroad: summaryStats(firstAbroad.finalsBefore, minN),
        finalRateBefore: rateStat(firstAbroad.before.hits, firstAbroad.before.total, minN),
        finalRateAfter: rateStat(firstAbroad.after.hits, firstAbroad.after.total, minN),
      },
      progressionJumps: {
        firstStartFinalRate: finalizeRateMap(jumpFirstFinal, minN),
        novToIntGapEvents: summaryStats(novToIntGapEvents, minN),
        gradSpeedToInt: finalizeRateMap(gradSpeedToInt, minN),
        moveUpTiming: finalizeRateMap(moveUpTiming, minN),
        fastClimber12mToIntFinal: finalizeRateMap(fastClimber12mToIntFinal, minN),
        intEntryByQuarter: (() => {
          const total = Object.values(intEntryByQuarter).reduce((s, v) => s + v.total, 0);
          return Object.fromEntries(Object.entries(intEntryByQuarter).map(([q, v]) => [q, {
            ...rateStat(v.hits, v.total, minN),
            sharePct: total >= minN && v.total >= minN ? pct(v.total, total) : null,
          }]));
        })(),
      },
      momentumAndStrategy: {
        afterFirstFinal: rateStat(afterFirstFinal.hits, afterFirstFinal.total, minN),
        afterFirstFinalByDiv: finalizeRateMap(afterFirstFinalByDiv, minN),
        nearGraduation: rateStat(nearGraduation.hits, nearGraduation.total, minN),
        maxDryStreaks: summaryStats(maxDryStreaks, minN),
        firstFinalPredToFive: {
          podium: summaryStats(firstFinalPredToFive.podium, minN),
          mid: summaryStats(firstFinalPredToFive.mid, minN),
          place10plus: summaryStats(firstFinalPredToFive.place10plus, minN),
        },
        earlyYSharePredictorToFive: {
          lt30: summaryStats(earlyYSharePredToFive.lt30, minN),
          '30to50': summaryStats(earlyYSharePredToFive['30to50'], minN),
          gt50: summaryStats(earlyYSharePredToFive.gt50, minN),
        },
        pointsStrategyTo15: {
          steady1pt: summaryStats(pointsStrategy.steady1pt, minN),
          podiumHit: summaryStats(pointsStrategy.podiumHit, minN),
        },
        approvalCurve,
        alternatesNextEvent: finalizeRateMap(altNextEvent, minN),
      },
      fieldContext: {
        formatCompare: finalizeRateMap(formatCompare, minN),
        pyramidExperiencedShare: finalizeRateMap(pyramidHardness, minN),
        seasonExperiencedShare: finalizeRateMap(seasonHardness, minN),
        longTenureInDiv: Object.fromEntries(Object.entries(longTenureAcc).map(([d, v]) => [d, {
          count: v.tenPlus >= minN ? v.tenPlus : null,
          sharePct: v.totalDancers >= minN ? pct(v.tenPlus, v.totalDancers) : null,
          yShareDelta: summaryStats(v.yDelta, minN),
        }])),
        sameDanceDialectFinals: {
          sameCountryAvgPlace: dialectFinals.same.n >= minN ? Number((dialectFinals.same.placeSum / dialectFinals.same.n).toFixed(2)) : null,
          diffCountryAvgPlace: dialectFinals.diff.n >= minN ? Number((dialectFinals.diff.placeSum / dialectFinals.diff.n).toFixed(2)) : null,
          byStrength: Object.fromEntries(Object.entries(dialectFinalsByStrength).map(([k, v]) => [k, {
            sameCountryAvgPlace: v.same.n >= minN ? Number((v.same.placeSum / v.same.n).toFixed(2)) : null,
            diffCountryAvgPlace: v.diff.n >= minN ? Number((v.diff.placeSum / v.diff.n).toFixed(2)) : null,
          }])),
        },
      },
      snapshotEffects: {
        secondChance: finalizeRateMap(secondChance, minN),
        reproducibilityYShareDiff: {
          small: summaryStats(reproducibility.small, minN),
          large: summaryStats(reproducibility.large, minN),
        },
      },
      judgeDynamics: {
        uniqueJudges: judgeAppearances.size >= minN ? judgeAppearances.size : null,
        top10ConcentrationPct: concentrationPct,
        experienceCallbacks: Object.fromEntries(Object.entries(expCallbacks).map(([k, arr]) => [k, arr.length >= minN ? { n: arr.length, meanAgree: mean(arr) } : { n: null, meanAgree: null }])),
        experienceFinals: Object.fromEntries(Object.entries(expFinals).map(([k, arr]) => [k, arr.length >= minN ? { n: arr.length, meanSpearman: mean(arr) } : { n: null, meanSpearman: null }])),
        learningCurve: Object.fromEntries(Object.entries(learningCurve).map(([k, arr]) => [k, arr.length >= minN ? { n: arr.length, meanAgree: mean(arr) } : { n: null, meanAgree: null }])),
        panelMix: Object.fromEntries(Object.entries(panelMix).map(([k, v]) => [k, rateStat(v.agree, v.total, minN)])),
        frequentVsRarePairs: {
          frequent5plus: freqPairs.length >= minN ? { n: freqPairs.length, meanSimilarity: mean(freqPairs) } : { n: null, meanSimilarity: null },
          rare1to2: rarePairs.length >= minN ? { n: rarePairs.length, meanSimilarity: mean(rarePairs) } : { n: null, meanSimilarity: null },
        },
        workload: Object.fromEntries(Object.entries(workload).map(([k, arr]) => [k, arr.length >= minN ? { n: arr.length, meanAgree: mean(arr) } : { n: null, meanAgree: null }])),
        yesRateDrift: summaryStats(drifts, minN),
      },
    };
  }

  return { ingestEvent, finalize };
}
