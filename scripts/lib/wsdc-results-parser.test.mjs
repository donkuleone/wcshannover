import { describe, it, expect } from 'vitest';
import {
  createEphemeralHasher,
  parseScoringRound,
  parseEeproCallbackFile,
  parseEeproFinalsFile,
  buildEventLevelRecord,
  assertEventLevelAnonymous,
  extractPersonEventFeatures,
  extractJudgeRoundRecords,
  normalizeVote,
  classifyRound,
  classifyMainDivision,
  callbackTableMetrics,
} from './wsdc-results-parser.mjs';

// ---------------------------------------------------------------------------
// Synthetic fixtures: real HTML *structure* (scoring.dance / eepro.com),
// fully invented content (Dancer Lead Alpha, Judge Bravo …; letters only, because
// normalizeName() strips digits). No real names, bibs or votes.
// ---------------------------------------------------------------------------

const JUDGES = ['Judge Alpha', 'Judge Bravo', 'Judge Charlie', 'Judge Delta'];
const CHIEF = 'Judge Echo (Chiefjudge)';
const VOTE_LABEL = { Y: 'Yes', N: 'No', A1: 'Alt1', A2: 'Alt2', A3: 'Alt3' };

function scoringHead(judgeNames, chief) {
  const th = judgeNames.map((n) => `<th class="text-center" TITLE="${n}" data-tooltipenabled="true">${n.split(' ')[1].slice(0, 2).toUpperCase()}</th>`).join('');
  return `<thead class="thead-dark"><tr><th class="d-none d-md-table-cell text-center"><img src="x"></th><th></th><th></th>${th}<th class="text-center" TITLE="${chief}" data-tooltipenabled="true">EC<i class="far fa-crown"></i></th><th class="text-right">&#931;</th><th></th><th class="text-center;"><i class="fal fa-info"></i></th></tr></thead>`;
}

function scoringCallbackTable(role, rows) {
  const body = rows.map((r, i) => {
    const cls = r.state === 'CB' ? 'callback ' : r.state === 'ALT' ? ' alternate ' : '  ';
    const votes = r.votes.map((v, j) => `<td class="text-center" TITLE="${JUDGES[j]}" data-tooltipenabled="true">${v === 'Y' ? '<span>Yes</span>' : VOTE_LABEL[v]}</td>`).join('');
    const sum = r.votes.reduce((s, v) => s + ({ Y: 10, A1: 4.5, A2: 4.3, A3: 4.2, N: 0 })[v], 0);
    return `<tr class="${cls}" data-state="${r.state === 'CB' ? 'CB' : ''}" data-rownum="${i + 1}"><td class="text-center d-none d-md-table-cell">${900 + i}</td><td><a href="#">${r.name}</a></td><td class=""></td>${votes}<td class="text-center" TITLE="${CHIEF}" data-tooltipenabled="true"></td><td class="text-right pr-0"><b>${sum}</b></td><td class="pl-0"></td><td class="text-center"></td></tr>`;
  }).join('');
  return `<h4>${role === 'L' ? 'Leader' : 'Follower'}</h4><table class="table w-100 mb-4 border-no-print">${scoringHead(JUDGES, CHIEF)}<tbody>${body}</tbody></table>`;
}

function scoringFinalTable(rows) {
  const body = rows.map((r, i) => {
    const pl = r.placements.map((p, j) => `<td class="text-center" TITLE="${JUDGES[j]}" data-tooltipenabled="true">${p}</td>`).join('');
    return `<tr class=" " data-state="" data-rownum="${i + 1}"><td class="text-center d-none d-md-table-cell">${900 + i}</td><td><a href="#">${r.l}</a></td><td class=""><a href="#">${r.f}</a></td>${pl}<td class="text-center" TITLE="${CHIEF}" data-tooltipenabled="true"></td><td class="text-right"><b>${i + 1}.</b></td><td class="text-center"></td></tr>`;
  }).join('');
  return `<table class="table w-100 mb-4 border-no-print">${scoringHead(JUDGES, CHIEF)}<tbody>${body}</tbody></table>`;
}

// Novice: 6 leaders / 6 followers in prelim, 4 callbacks + 1 alternate each, final with 4 couples
const L_PRELIM = [
  { name: 'Dancer Lead Alpha', votes: ['Y', 'Y', 'Y', 'Y'], state: 'CB' },
  { name: 'Dancer Lead Bravo', votes: ['Y', 'Y', 'Y', 'N'], state: 'CB' },
  { name: 'Dancer Lead Charlie', votes: ['Y', 'Y', 'N', 'A1'], state: 'CB' },
  { name: 'Dancer Lead Delta', votes: ['Y', 'Y', 'N', 'N'], state: 'CB' },
  { name: 'Dancer Lead Echo', votes: ['Y', 'Y', 'N', 'N'], state: 'ALT' },
  { name: 'Dancer Lead Foxtrot', votes: ['N', 'N', 'N', 'N'], state: 'OUT' },
];
const F_PRELIM = [
  { name: 'Dancer Follow Alpha', votes: ['Y', 'Y', 'Y', 'Y'], state: 'CB' },
  { name: 'Dancer Follow Bravo', votes: ['Y', 'Y', 'Y', 'Y'], state: 'CB' },
  { name: 'Dancer Follow Charlie', votes: ['Y', 'Y', 'Y', 'N'], state: 'CB' },
  { name: 'Dancer Follow Delta', votes: ['Y', 'N', 'Y', 'N'], state: 'CB' },
  { name: 'Dancer Follow Echo', votes: ['N', 'Y', 'N', 'A2'], state: 'ALT' },
  { name: 'Dancer Follow Foxtrot', votes: ['N', 'N', 'N', 'Y'], state: 'OUT' },
];
const FINAL = [
  { l: 'Dancer Lead Delta', f: 'Dancer Follow Alpha', placements: [1, 1, 2, 1] },
  { l: 'Dancer Lead Alpha', f: 'Dancer Follow Charlie', placements: [2, 2, 1, 2] },
  { l: 'Dancer Lead Bravo', f: 'Dancer Follow Bravo', placements: [3, 4, 3, 4] },
  { l: 'Dancer Lead Echo', f: 'Dancer Follow Delta', placements: [4, 3, 4, 3] }, // alternate L05 called up
];

const scoringPrelimHtml = `<html><body>${scoringCallbackTable('L', L_PRELIM)}${scoringCallbackTable('F', F_PRELIM)}</body></html>`;
const scoringFinalHtml = `<html><body>${scoringFinalTable(FINAL)}</body></html>`;

// eepro: one prelim file with L + F tables, one finals file
function eeproCallbackTable(title, rows) {
  const head = `<tr bgcolor='#ffae5e'><td colspan = '13'>${title}</td></tr><tr><td><em><strong>Count</strong></em></td><td width="400"><em><strong>Competitor</strong></em></td>${JUDGES.map((j) => `<td><em><strong>${j}</strong></em></td>`).join('')}<td><em><strong>BIB</strong></em></td><td><em><strong>Counts (Y-A-N)</strong></em></td><td><em><strong>Sum</strong></em></td><td><em><strong>Promote</strong></em></td><td><em><strong>Alt</strong></em></td></tr>`;
  const body = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.name}</td>${r.votes.map((v) => `<td>${v}</td>`).join('')}<td>${700 + i}</td><td>x</td><td>0</td><td>${r.state === 'CB' ? 'X' : ''}</td><td>${r.state === 'ALT' ? 'ALT1' : ''}</td></tr>`).join('');
  return `<table border="1" cellspacing="1" cellpadding="2" align="center">${head}${body}</table>`;
}
const eeproPrelimHtml = `<html>${eeproCallbackTable('Novice Jack &amp; Jill Leaders Prelims', L_PRELIM)}${eeproCallbackTable('Novice Jack &amp; Jill Followers Prelims', F_PRELIM)}${eeproCallbackTable('Masters Jack &amp; Jill Leaders Prelims', L_PRELIM)}</html>`;
const eeproFinalHtml = `<html><table border="1"><tr bgcolor='#ffae5e'><td colspan = '15'>Novice Jack &amp; Jill Finals</td></tr><tr><td><em><strong>Place</strong></em></td><td><em><strong>Competitor</strong></em></td>${JUDGES.map((j) => `<td><em><strong>${j}</strong></em></td>`).join('')}<td><em><strong>BIB</strong></em></td></tr>${FINAL.map((r, i) => `<tr><td>${i + 1}</td><td width='400'>${r.l} and ${r.f}</td>${r.placements.map((p) => `<td>${p}</td>`).join('')}<td>1/2</td></tr>`).join('')}</table></html>`;

describe('wsdc-results-parser helpers', () => {
  it('normalizes votes and classifies labels', () => {
    expect(normalizeVote('Yes')).toBe('Y');
    expect(normalizeVote('Alt2')).toBe('A2');
    expect(normalizeVote('A3')).toBe('A3');
    expect(normalizeVote('')).toBeNull();
    expect(classifyRound('Novice Jack&Jill semi')).toBe('semi');
    expect(classifyMainDivision('Advanced /All Star Jack&Jill final')).toBe('ADV');
    expect(classifyMainDivision('Newcomer Jack&Jill prelim')).toBeNull();
  });
});

describe('scoring.dance parsing', () => {
  const hasher = createEphemeralHasher();
  const prelim = parseScoringRound(scoringPrelimHtml, { division: 'NOV', round: 'prelim' }, hasher);
  const final = parseScoringRound(scoringFinalHtml, { division: 'NOV', round: 'final' }, hasher);

  it('reads both role tables, judges, chief judge and states', () => {
    expect(prelim.tables.map((t) => t.role)).toEqual(['L', 'F']);
    expect(prelim.tables[0].judges).toHaveLength(5);
    expect(prelim.tables[0].judges.filter((j) => j.isChief)).toHaveLength(1);
    expect(prelim.tables[0].rows.map((r) => r.state)).toEqual(['CB', 'CB', 'CB', 'CB', 'ALT', 'OUT']);
    expect(prelim.tables[0].rows[2].sum).toBe(24.5);
  });

  it('reads final placements and places', () => {
    expect(final.tables[0].rows).toHaveLength(4);
    expect(final.tables[0].rows[0].place).toBe(1);
    expect(final.tables[0].rows[0].placements.slice(0, 4)).toEqual([1, 1, 2, 1]);
  });

  it('never exposes raw names', () => {
    const json = JSON.stringify([prelim, final]);
    expect(json).not.toMatch(/Dancer|Judge/);
  });

  it('builds an anonymous Dataset-A record with within-event paths', () => {
    const rec = buildEventLevelRecord([prelim, final], { labels: ['Novice Jack&Jill prelim', 'Masters Jack&Jill final'], fetchedAt: '2027-01-01T00:00:00Z' });
    expect(() => assertEventLevelAnonymous(rec)).not.toThrow();
    expect(rec.sideDivisions.masters).toBe(true);
    const nov = rec.divisions[0];
    const lp = nov.roles.L.rounds.prelim;
    expect(lp).toMatchObject({ n: 6, callbacks: 4, alternates: 1, votingJudges: 4, chiefJudgePresent: true, unanimousYes: 1, unanimousNo: 1 });
    expect(lp.yanHistogram['2-0-2']).toBe(2);
    expect(lp.nearCutIn).toBe(2); // L03 & L04 with 2 Yes
    expect(lp.decidedByAltVotes).toBe(2); // L05 also has 2 Yes but is out
    expect(nov.roles.L.paths.alternateCallups).toBe(1);
    expect(nov.roles.L.paths.finalistsByFirstRound).toMatchObject({ unanimous: 1, lastTicket: 1, alternate: 1, clear: 1 });
    expect(nov.roles.L.paths.warmStartersToPodium).toBe(1); // L04 won from last ticket
    expect(nov.final.couples).toBe(4);
    expect(nov.final.winnerMajorityFirsts).toBe(true);
    expect(nov.final.headToHead['3v4'].decidedByOneJudge).toBe(true);
    expect(rec.judgesTotal).toBe(5);
  });

  it('extracts RAM-only person features for Dataset B', () => {
    const people = extractPersonEventFeatures([prelim, final], {
      eventId: 'evt-330',
      eventDate: '2026-03-01',
      weekendKey: '2026-W09',
      seasonQuarter: 'Q1',
      daysCount: 3,
      weekday: 'Sat',
      edition: 10,
      countryCode: 'DE',
      region: 'EU',
      advAlsCount: 28,
      advAlsShare: 0.22,
      collisionEventsCount: 2,
    });
    const reachedFinal = [...people.values()].filter((p) => p.reached === 'final');
    expect(reachedFinal).toHaveLength(8);
    const winnerLeader = [...people.values()].find((p) => p.role === 'L' && p.finalPlace === 1);
    expect(winnerLeader.firstRoundYShare).toBe(0.5);
    expect(winnerLeader.partnerFirstRoundYShare).toBe(1);
    expect(winnerLeader.nameKey).toMatch(/^[0-9a-f]{64}$/);
    expect(winnerLeader.partnerKey).toMatch(/^[0-9a-f]{64}$/);
    expect(winnerLeader.roundStates).toEqual({ prelim: 'CB', final: 'FINAL' });
    expect(winnerLeader.roundYShares.prelim).toBe(0.5);
    expect(winnerLeader.roundsCount).toBe(2);
    expect(winnerLeader.fieldSize).toBe(6);
    expect(winnerLeader.finalCouples).toBe(4);
    expect(winnerLeader.estimatedTier).toBe(1);
    expect(winnerLeader.estimatedPoints).toBe(3);
    expect(typeof winnerLeader.finalVoteSpread).toBe('number');
    expect(winnerLeader.panelJudgeKeys.first).toHaveLength(4);
    expect(winnerLeader.panelJudgeKeys.final).toHaveLength(4);
    expect(winnerLeader.panelJudgeKeys.byRound.prelim).toHaveLength(4);
    expect(winnerLeader.panelJudgeKeys.byRound.final).toHaveLength(4);
    expect(Object.keys(winnerLeader.firstVotesByJudge)).toHaveLength(4);
    expect(Object.keys(winnerLeader.votesByJudgeByRound.prelim)).toHaveLength(4);
    expect(Object.keys(winnerLeader.finalMarksByJudge)).toHaveLength(4);
    expect(winnerLeader.chiefJudgeActiveByRound).toEqual({ prelim: false, final: false });
    expect(winnerLeader.eventMeta.eventId).toBe('evt-330');
    expect(winnerLeader.eventMeta.countryCode).toBe('DE');
    expect(winnerLeader.eventMeta.seasonQuarter).toBe('Q1');
    expect(winnerLeader.eventMeta.advAlsCount).toBe(28);
    expect(winnerLeader.eventMeta.advAlsShare).toBe(0.22);
    expect(winnerLeader.eventMeta.collisionEventsCount).toBe(2);
  });

  it('extracts deduplicated RAM-only judge round records excluding chief judge from panel math', () => {
    const judgeRecords = extractJudgeRoundRecords([prelim, final], {
      eventId: 'evt-330',
      eventDate: '2026-03-01',
      weekendKey: '2026-W09',
      seasonQuarter: 'Q1',
      countryCode: 'DE',
      region: 'EU',
    });
    expect(judgeRecords).toHaveLength(3); // L prelim, F prelim, couple final
    const lPrelim = judgeRecords.find((x) => x.kind === 'callback' && x.role === 'L');
    expect(lPrelim.votingJudgeKeys).toHaveLength(4);
    expect(lPrelim.chiefJudgePresent).toBe(true);
    expect(lPrelim.chiefJudgeActive).toBe(false);
    expect(lPrelim.fieldSize).toBe(6);
    expect(lPrelim.panelAgreement.total).toBeGreaterThan(0);
    expect(Object.keys(lPrelim.byJudge)).toHaveLength(4);
    const finRec = judgeRecords.find((x) => x.kind === 'final');
    expect(finRec.votingJudgeKeys).toHaveLength(4);
    expect(finRec.chiefJudgePresent).toBe(true);
    expect(finRec.chiefJudgeActive).toBe(false);
    expect(finRec.panelAgreement.rhoPairs).toBe(6); // C(4,2)
    expect(Object.keys(finRec.byJudge)).toHaveLength(4);
  });

  it('computes extended Dataset-A funnel metrics', () => {
    const rec = buildEventLevelRecord([prelim, final], {
      meta: { daysCount: 3, weekday: 'Sat', seasonQuarter: 'Q1', edition: 10, countryCode: 'DE', region: 'EU', advAlsCount: 28, advAlsShare: 0.22, collisionEventsCount: 2 },
    });
    expect(() => assertEventLevelAnonymous(rec)).not.toThrow();
    expect(rec.source).toBe('scoring.dance');
    expect(rec.eventFrame.daysCount).toBe(3);
    expect(rec.eventFrame.advAlsCount).toBe(28);
    expect(rec.eventFrame.advAlsShare).toBe(0.22);
    expect(rec.eventFrame.collisionEventsCount).toBe(2);
    expect(rec.unparsedPct).toBe(0);
    expect(rec.hasAnyVotes).toBe(true);
    expect(rec.hasAnyPlacements).toBe(true);
    expect(rec.roundsPerJudgeMax).toBeGreaterThanOrEqual(2);
    expect(rec.judgePanelCount).toBe(3); // L prelim, F prelim, final
    const div = rec.divisions[0];
    expect(div.directToFinal).toBe(true);
    expect(div.allSkateFinal).toBe(false);
    expect(div.finalSizeBucket).toBe('<=6');
    expect(div.panelDelta.prelim.callbackRateDiff).toBe(0);
    expect(typeof div.panelDelta.prelim.yesRateSpreadDiff).toBe('number');
    expect(typeof div.panelDelta.prelim.avgYesPerJudgeDiff).toBe('number');
    expect(div.followerSurplus).toBe(0);
    expect(div.followerToLeaderRatio).toBe(1);
    expect(div.roundPanels.prelim.samePanelBothRoles).toBe(true);
    expect(div.sharedPanelPrelimToFinal).toBe(5); // 4 voting + 1 chief judge
    expect(div.final.couplesWithMajorityFirst).toBeGreaterThanOrEqual(0);
    expect(typeof div.final.decidedByTieBreak).toBe('number');
    expect(typeof div.final.meanSpread).toBe('number');
    expect(div.final.chiefJudgeActiveInFinal).toBe(false);
    expect(div.final.winnerMajorityRank).toBe(1);
    const lp = div.roles.L.rounds.prelim;
    expect(lp.callbackRate).toBeCloseTo(4 / 6, 3);
    expect(lp.missingVotesCount).toBe(0);
    expect(lp.chiefJudgeActive).toBe(false);
    expect(lp.voteCounts.Y + lp.voteCounts.N + lp.voteCounts.A1 + lp.voteCounts.A2 + lp.voteCounts.A3).toBe(24);
    expect(lp.altVoteOutcomes.A1).toBeDefined();
    expect(typeof lp.inLotteryZone).toBe('number');
    expect(typeof lp.singleJudgeSwingCount).toBe('number');
    expect(div.roles.L.paths.altRankOutcomes['1']).toEqual({ seen: 0, nextRound: 0 });
    expect(typeof div.roles.L.paths.lastTicketToFinal).toBe('number');
    expect(div.roles.L.paths.prelimToSemiRho).toBeNull();
  });

  it('tracks chief judge tie-break entries without distorting voting panel math and counts missing votes', () => {
    const semi = {
      source: 'scoring.dance',
      division: 'NOV',
      round: 'semi',
      kind: 'callback',
      tables: [{
        role: 'L',
        judges: [
          { key: 'j1', isChief: false },
          { key: 'j2', isChief: false },
          { key: 'j3', isChief: false },
          { key: 'cj', isChief: true },
        ],
        rows: [
          { key: 'a', nameKey: 'na', votes: ['Y', 'Y', 'Y', null], sum: 30, state: 'CB' },
          { key: 'b', nameKey: 'nb', votes: ['Y', 'Y', null, 'Y'], sum: 20, state: 'CB' }, // 1 missing voting vote + 1 chief tie-break
          { key: 'c', nameKey: 'nc', votes: ['N', 'N', 'N', 'N'], sum: 0, state: 'OUT' },
        ],
      }],
      unparsedRows: 0,
    };
    const rec = buildEventLevelRecord([
      {
        source: 'scoring.dance',
        division: 'NOV',
        round: 'prelim',
        kind: 'callback',
        tables: [{
          role: 'L',
          judges: semi.tables[0].judges,
          rows: [
            { key: 'a', nameKey: 'na', votes: ['Y', 'Y', 'Y', null], sum: 30, state: 'CB' },
            { key: 'b', nameKey: 'nb', votes: ['Y', 'Y', 'N', null], sum: 20, state: 'CB' },
            { key: 'c', nameKey: 'nc', votes: ['N', 'N', 'N', null], sum: 0, state: 'CB' },
          ],
        }],
        unparsedRows: 0,
      },
      semi,
    ]);
    expect(() => assertEventLevelAnonymous(rec)).not.toThrow();
    const sm = rec.divisions[0].roles.L.rounds.semi;
    expect(sm.votingJudges).toBe(3);
    expect(sm.chiefJudgeActive).toBe(true);
    expect(sm.chiefJudgeActiveCount).toBe(2);
    expect(sm.missingVotesCount).toBe(1);
    expect(sm.voteCounts.Y + sm.voteCounts.N).toBe(8); // 3*3 - 1 missing; chief excluded
    expect(rec.divisions[0].roles.L.paths.prelimToSemiRho).toBeCloseTo(0.866, 3);
    expect(sm.judgeYesRateSpread.range).toBeGreaterThanOrEqual(0);
    expect(typeof sm.avgYesPerJudge).toBe('number');
    expect(rec.divisions[0].roles.L.paths.cbNoShows).toBe(0);
    expect(rec.divisions[0].roles.L.paths.bypassedPrelimCount).toBe(0);
  });
});

describe('eepro.com parsing', () => {
  const hasher = createEphemeralHasher();
  const cb = parseEeproCallbackFile(eeproPrelimHtml, hasher);
  const fin = parseEeproFinalsFile(eeproFinalHtml, hasher);

  it('merges leader/follower tables and skips side divisions', () => {
    expect(cb.rounds).toHaveLength(1);
    expect(cb.rounds[0].tables.map((t) => t.role)).toEqual(['L', 'F']);
    expect(cb.rounds[0].tables[0].rows.map((r) => r.state)).toEqual(['CB', 'CB', 'CB', 'CB', 'ALT', 'OUT']);
    expect(cb.labels.some((l) => /Masters/.test(l))).toBe(true);
    expect(cb.sideCounts.masters).toBe(6);
  });

  it('parses finals couples and builds the same aggregates as scoring.dance', () => {
    expect(fin.rounds[0].tables[0].rows).toHaveLength(4);
    const rec = buildEventLevelRecord([...cb.rounds, ...fin.rounds], {
      labels: [...cb.labels, ...fin.labels],
      sideDivisionCounts: cb.sideCounts,
    });
    expect(() => assertEventLevelAnonymous(rec)).not.toThrow();
    expect(rec.sideDivisionCounts.masters).toBe(6);
    expect(rec.divisions[0].roles.F.rounds.prelim.callbacks).toBe(4);
    expect(rec.divisions[0].roles.L.paths.alternateCallups).toBe(1);
    expect(typeof rec.divisions[0].final.winnerUnanimous).toBe('boolean');
    expect(rec.divisions[0].final.spreadByPlaceGroup).toHaveProperty('top3');
    expect(typeof rec.divisions[0].final.extremeOutlierMarks).toBe('number');
    expect(typeof rec.divisions[0].final.skatingVsMeanRankDiff).toBe('boolean');
    expect(typeof rec.divisions[0].final.winnerDiffersByMean).toBe('boolean');
    expect(rec.divisions[0].final.placementMatrix['1']).toBeDefined();
    expect(rec.crossDivOverlaps).toEqual({});
  });

  it('counts eepro alternates marked ALTn even when Promote is X', () => {
    const html = `<html>${eeproCallbackTable('Novice Jack &amp; Jill Leaders Prelims', L_PRELIM)}</html>`
      .replace(/<td><\/td><td>ALT1<\/td>/, '<td>X</td><td>ALT2</td>');
    const parsed = parseEeproCallbackFile(html, createEphemeralHasher());
    const rows = parsed.rounds[0].tables[0].rows;
    expect(rows.map((r) => r.altRank)).toEqual([null, null, null, null, 2, null]);
    const m = callbackTableMetrics(parsed.rounds[0].tables[0]);
    expect(m.callbacks).toBe(5); // Promote X stays the callback signal (baseline-compatible)
    expect(m.alternates).toBe(1);
    expect(m.alternatesMarkedPromoted).toBe(1);
  });
});

describe('Dataset-A guard', () => {
  it('rejects person-level rows, keys and hex tokens', () => {
    expect(() => assertEventLevelAnonymous({ divisions: [{ rows: [] }] })).toThrow(/forbidden field/);
    expect(() => assertEventLevelAnonymous({ x: { key: 'a' } })).toThrow(/forbidden field/);
    expect(() => assertEventLevelAnonymous({ x: 'deadbeefdeadbeefdeadbeef' })).toThrow(/hex-like/);
    expect(() => assertEventLevelAnonymous({ x: [1, 2] })).toThrow(/unexpected array/);
  });
});
