import { describe, expect, it } from 'vitest';
import {
  COURSE_LEVELS,
  COURSE_LEVEL_LABELS,
  COURSE_WEEKDAYS,
  COURSE_WEEKDAY_LABELS,
  formatCourseEnumList,
  normalizeCourseEnumList,
  normalizeCourseLanguages,
  normalizeCourseTime,
  normalizeVerifyDate,
} from './courseFields.ts';

describe('courseFields helpers', () => {
  it('normalizes comma-separated enums and deduplicates', () => {
    expect(
      normalizeCourseEnumList('Improver, beginner; invalid | improver', COURSE_LEVELS),
    ).toBe('improver,beginner');
    expect(normalizeCourseEnumList('WED, fri', COURSE_WEEKDAYS)).toBe('wed,fri');
    expect(normalizeCourseEnumList('', COURSE_LEVELS)).toBe('');
  });

  it('normalizes course times to HH:MM', () => {
    expect(normalizeCourseTime('9:30')).toBe('09:30');
    expect(normalizeCourseTime('19:10')).toBe('19:10');
    expect(normalizeCourseTime('24:00')).toBe('');
    expect(normalizeCourseTime('19:60')).toBe('');
    expect(normalizeCourseTime('abends')).toBe('');
  });

  it('normalizes language codes and verify dates', () => {
    expect(normalizeCourseLanguages('DE, en; fr-FR, 123, de')).toBe('de,en,fr-fr');
    expect(normalizeVerifyDate('2026-12-26')).toBe('2026-12-26');
    expect(normalizeVerifyDate('26.12.2026')).toBe('');
  });

  it('formats enum lists in DE and EN', () => {
    expect(formatCourseEnumList('mon,wed', COURSE_WEEKDAY_LABELS, 'de')).toBe('Montag · Mittwoch');
    expect(formatCourseEnumList('mon,wed', COURSE_WEEKDAY_LABELS, 'en')).toBe('Monday · Wednesday');
    expect(formatCourseEnumList('improver,intermediate', COURSE_LEVEL_LABELS, 'en')).toBe(
      'Improver / Level 2 · Intermediate / Level 3',
    );
  });
});
