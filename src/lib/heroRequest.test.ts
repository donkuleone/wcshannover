import { describe, expect, it } from 'vitest';
import { analyzeHeroWebsite, evaluateHeroEligibility, validateHeroRequest } from './heroRequest.ts';

describe('heroRequest', () => {
  it('validates the request form: name and consent are required, the rest is optional and trimmed', () => {
    expect(validateHeroRequest({ name: 'A', consent: true }).ok).toBe(false);
    expect(validateHeroRequest({ name: 'Lisa', consent: false }).ok).toBe(false);
    const ok = validateHeroRequest({
      name: '  Lisa Muster  ',
      organisation: ' Swing Club ',
      website: ' https://example.org ',
      message: 'Ich mache Flyer und Thekendienst.',
      consent: true,
    });
    expect(ok).toEqual({
      ok: true,
      data: {
        name: 'Lisa Muster',
        organisation: 'Swing Club',
        website: 'https://example.org',
        message: 'Ich mache Flyer und Thekendienst.',
      },
    });
    const long = validateHeroRequest({ name: 'x'.repeat(200), message: 'm'.repeat(2000), consent: true });
    expect(long.ok && long.data.name.length).toBe(80);
    expect(long.ok && long.data.message.length).toBe(600);
  });

  it('decides who may apply (approved submission, not hero/blocked, no pending, cooldown after rejection)', () => {
    const base = { hasApprovedSubmission: true, isHero: false, isBlocked: false, hasPending: false };
    const now = new Date('2026-12-20T12:00:00Z');
    expect(evaluateHeroEligibility({ ...base, now })).toEqual({ ok: true });
    expect(evaluateHeroEligibility({ ...base, hasApprovedSubmission: false, now })).toMatchObject({ reason: 'not_eligible' });
    expect(evaluateHeroEligibility({ ...base, isHero: true, now })).toMatchObject({ reason: 'already_hero' });
    expect(evaluateHeroEligibility({ ...base, isBlocked: true, now })).toMatchObject({ reason: 'blocked' });
    expect(evaluateHeroEligibility({ ...base, hasPending: true, now })).toMatchObject({ reason: 'pending' });
    expect(evaluateHeroEligibility({ ...base, lastRejectedAt: '2026-12-10T12:00:00Z', now })).toEqual({
      ok: false,
      reason: 'cooldown',
      retryAfterDays: 20,
    });
    expect(evaluateHeroEligibility({ ...base, lastRejectedAt: '2026-11-01T12:00:00Z', now })).toEqual({ ok: true });
  });

  it('flags suspicious websites in the request for the admin view', () => {
    expect(analyzeHeroWebsite('')).toBeNull();
    expect(analyzeHeroWebsite('https://www.facebook.com/groups/swing')).toBeNull();
    const risk = analyzeHeroWebsite('http://192.168.0.1/login');
    expect(risk?.level).toBe('suspicious');
    expect(risk?.findings[0].field).toBe('website');
  });
});
