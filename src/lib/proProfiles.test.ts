import { describe, expect, it } from 'vitest';
import proProfilesJson from '../../public/data/pro-profiles.json';
import {
  applyProfileProtection,
  buildProProfilesPayload,
  curatedProfileToRow,
  diffProProfileFields,
  fieldsToColumns,
  normalizeProProfileInput,
  proProfilesPayloadEqual,
} from './proProfiles.ts';
import type { ProProfilesPayload } from './pros.ts';

describe('proProfiles', () => {
  it('round-trips the committed pro-profiles.json through D1 rows without loss', () => {
    const source = proProfilesJson as unknown as ProProfilesPayload;
    const rows = Object.entries(source.profiles).map(([slug, p]) => curatedProfileToRow(slug, p));
    const exported = buildProProfilesPayload(rows);
    expect(Object.keys(exported.profiles).sort()).toEqual(Object.keys(source.profiles).sort());
    for (const [slug, p] of Object.entries(source.profiles)) {
      const out = exported.profiles[slug];
      expect(out.bioDe).toBe(p.bioDe);
      expect(out.wsdcDivision).toBe(p.wsdcDivision);
      expect(out.teachingFocus).toEqual(p.teachingFocus || []);
      expect(out.communityVoices).toEqual(p.communityVoices || []);
      expect(out.sources).toEqual(p.sources || []);
      expect(out.updatedAt).toBe(p.updatedAt);
    }
  });

  it('omits tombstoned profiles from the export', () => {
    const rows = [
      { ...curatedProfileToRow('a-b', { name: 'A B' }), removed: 0 },
      { ...curatedProfileToRow('c-d', { name: 'C D' }), removed: 1 },
    ];
    expect(Object.keys(buildProProfilesPayload(rows).profiles)).toEqual(['a-b']);
  });

  it('validates slug, division and URLs', () => {
    expect(normalizeProProfileInput({}).ok).toBe(false);
    expect(normalizeProProfileInput({ slug: 'Bad Slug' }).ok).toBe(false);
    expect(normalizeProProfileInput({ slug: 'ok-slug', wsdcDivision: 'Pro' }).ok).toBe(false);
    expect(normalizeProProfileInput({ slug: 'ok-slug', sources: ['javascript:1'] }).ok).toBe(false);
    const ok = normalizeProProfileInput({ slug: 'ok-slug', bioDe: ' Hallo ', lockedFields: ['bioDe', 'x'] });
    expect(ok.ok && ok.input.fields.bioDe).toBe('Hallo');
    expect(ok.ok && ok.input.lockedFields).toEqual(['bioDe']);
  });

  it('protects manual profiles and locked fields from automated runs only', () => {
    const fields = { bioDe: 'neu', taglineDe: 'neu' };
    const locked = { is_manual: 0, locked_fields: 'bioDe' };
    expect(applyProfileProtection(locked, fields, false)).toEqual({ fields: { taglineDe: 'neu' }, skipped: ['bioDe'] });
    expect(applyProfileProtection({ is_manual: 1, locked_fields: '' }, fields, false).skipped).toEqual(['bioDe', 'taglineDe']);
    expect(applyProfileProtection(locked, fields, true).skipped).toEqual([]);
    expect(applyProfileProtection(null, fields, false).fields).toEqual(fields);
  });

  it('detects changed fields and equal payloads', () => {
    const cols = fieldsToColumns({ bioDe: 'x', teachingFocus: ['a'] });
    expect(diffProProfileFields({ bio_de: 'x', teaching_focus: '["a"]' }, cols)).toEqual([]);
    expect(diffProProfileFields({ bio_de: 'y', teaching_focus: '["a"]' }, cols)).toEqual(['bioDe']);
    const a: ProProfilesPayload = { updatedAt: '2026-01-01', profiles: { x: { name: 'X' } } };
    expect(proProfilesPayloadEqual(a, { updatedAt: '2026-02-02', profiles: { x: { name: 'X' } } })).toBe(true);
    expect(proProfilesPayloadEqual(null, a)).toBe(false);
  });

  it('maps wsdcSummary only when wsdc_id > 0 and hide_wsdc_points is not set', () => {
    const summaryJson = JSON.stringify({
      wsdcId: 3125,
      registryName: 'Ben Morris',
      primaryRole: 'leader',
      primary: {
        role: 'leader',
        required: 'CHMP',
        allowed: 'CHMP',
        highestDivision: 'CHMP',
        highestDivisionName: 'Champion',
        highestPoints: 749,
        totalPoints: 749,
        totalComps: 1,
        divisions: [{ code: 'CHMP', name: 'Champions', points: 749, comps: 1 }],
      },
      recentYear: '2026',
      syncedAt: '2026-12-30T00:00:00Z',
    });

    const visible = buildProProfilesPayload([
      { ...curatedProfileToRow('ben-morris', { name: 'Ben Morris' }), wsdc_id: 3125, wsdc_summary_json: summaryJson, hide_wsdc_points: 0 },
    ]);
    expect(visible.profiles['ben-morris'].wsdcSummary?.wsdcId).toBe(3125);

    const hidden = buildProProfilesPayload([
      { ...curatedProfileToRow('ben-morris', { name: 'Ben Morris' }), wsdc_id: 3125, wsdc_summary_json: summaryJson, hide_wsdc_points: 1 },
    ]);
    expect(hidden.profiles['ben-morris'].wsdcSummary).toBeUndefined();
  });

  it('keeps valid videoHighlights duration strings and drops invalid ones', () => {
    const res = normalizeProProfileInput({
      slug: 'test-pro',
      videoHighlights: [
        { title: 'Show A', url: 'https://www.youtube.com/watch?v=AEkfGi4Sevw', year: '2026', kind: 'recent', duration: '3:24' },
        { title: 'Show B', url: 'https://www.youtube.com/watch?v=uRPQ3TLokqQ', year: '2020', kind: 'classic', duration: '1:02:05' },
        { title: 'Show C', url: 'https://www.youtube.com/watch?v=cIU4FJuQ9WE', duration: '204s' },
        { title: 'Show D', url: 'https://www.youtube.com/watch?v=ePd1VrQLBTA', duration: '3:2' },
      ],
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const vids = res.input.fields.videoHighlights as Array<{ title: string; duration?: string }>;
    expect(vids.map((v) => v.duration)).toEqual(['3:24', '1:02:05', undefined, undefined]);
  });
});
