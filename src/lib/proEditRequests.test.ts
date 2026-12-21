import { describe, expect, it } from 'vitest';
import {
  buildProEditAdminEmail,
  buildProRemovalConfirmEmail,
  buildProRemovalConfirmUrl,
  DEFAULT_PRO_EDIT_GLOBAL_DAILY_LIMIT,
  DEFAULT_PRO_EDIT_IP_DAILY_LIMIT,
  DEFAULT_PRO_REMOVAL_EMAIL_DAILY_LIMIT,
  DEFAULT_PRO_REMOVAL_TOKEN_TTL_HOURS,
  getProEditRateLimitConfig,
  hashProConfirmToken,
  isValidProEditCategory,
  normalizeProEditEmail,
} from './proEditRequests.ts';

describe('proEditRequests helpers', () => {
  it('validates allowed categories including remove', () => {
    expect(isValidProEditCategory('division')).toBe(true);
    expect(isValidProEditCategory('remove')).toBe(true);
    expect(isValidProEditCategory('unknown')).toBe(false);
  });

  it('normalizes email addresses', () => {
    expect(normalizeProEditEmail('  Test.User@Example.COM ')).toBe('test.user@example.com');
  });

  it('uses default rate limits and overrides with positive env values', () => {
    expect(getProEditRateLimitConfig({})).toEqual({
      ipDailyLimit: DEFAULT_PRO_EDIT_IP_DAILY_LIMIT,
      globalDailyLimit: DEFAULT_PRO_EDIT_GLOBAL_DAILY_LIMIT,
      emailDailyLimit: DEFAULT_PRO_REMOVAL_EMAIL_DAILY_LIMIT,
      tokenTtlHours: DEFAULT_PRO_REMOVAL_TOKEN_TTL_HOURS,
    });
    expect(
      getProEditRateLimitConfig({
        PRO_EDIT_IP_DAILY_LIMIT: '8',
        PRO_EDIT_GLOBAL_DAILY_LIMIT: '0',
        PRO_REMOVAL_EMAIL_DAILY_LIMIT: '2',
        PRO_REMOVAL_TOKEN_TTL_HOURS: '24',
      }),
    ).toEqual({
      ipDailyLimit: 8,
      globalDailyLimit: DEFAULT_PRO_EDIT_GLOBAL_DAILY_LIMIT,
      emailDailyLimit: 2,
      tokenTtlHours: 24,
    });
  });

  it('hashes confirm tokens deterministically', async () => {
    const a = await hashProConfirmToken('abc123');
    const b = await hashProConfirmToken(' abc123 ');
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('builds localized confirmation URL using hash fragment', () => {
    expect(buildProRemovalConfirmUrl('lea-hoerner', 'tok_123', 'de')).toBe(
      'https://sugarpush.dance/de/pros/lea-hoerner/#confirm-removal=tok_123',
    );
    expect(buildProRemovalConfirmUrl('lea-hoerner', 'tok_123', 'en')).toBe(
      'https://sugarpush.dance/pros/lea-hoerner/#confirm-removal=tok_123',
    );
  });

  it('builds DE and EN confirmation emails', () => {
    const de = buildProRemovalConfirmEmail({
      proName: 'Lea Hörner',
      confirmUrl: 'https://sugarpush.dance/de/pros/lea-hoerner/#confirm-removal=abc',
      locale: 'de',
      ttlHours: 48,
    });
    expect(de.subject).toContain('Löschantrag');
    expect(de.text).toContain('48 Stunden');

    const en = buildProRemovalConfirmEmail({
      proName: 'Lea Hörner',
      confirmUrl: 'https://sugarpush.dance/pros/lea-hoerner/#confirm-removal=abc',
      locale: 'en',
      ttlHours: 48,
    });
    expect(en.subject).toContain('confirm');
    expect(en.text).toContain('48 hours');
  });

  it('highlights confirmed removal requests in admin mail subject', () => {
    const mail = buildProEditAdminEmail({
      id: 'pro-1',
      proSlug: 'lea-hoerner',
      proName: 'Lea Hörner',
      category: 'remove',
      message: 'Bitte entfernen.',
      confirmedAt: '2026-12-21T16:00:00Z',
    });
    expect(mail.subject).toContain('LÖSCHANTRAG');
    expect(mail.text).toContain('https://sugarpush.dance/admin/?tab=pros');
  });
});
