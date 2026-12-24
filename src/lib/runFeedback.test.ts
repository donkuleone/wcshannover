import { describe, expect, it } from 'vitest';
import {
  normalizeFeedbackCategory,
  normalizeFeedbackSeverity,
  normalizeFeedbackStatus,
  normalizeTargetFile,
  validateFeedbackInput,
} from './runFeedback.ts';

describe('runFeedback helpers', () => {
  it('validates categories, severities, and statuses', () => {
    expect(normalizeFeedbackCategory('prompt_gap')).toBe('prompt_gap');
    expect(normalizeFeedbackCategory('SOURCE_DISCOVERY')).toBe('source_discovery');
    expect(normalizeFeedbackCategory('invalid')).toBeNull();

    expect(normalizeFeedbackSeverity('wichtig')).toBe('wichtig');
    expect(normalizeFeedbackSeverity('unknown')).toBe('hinweis');

    expect(normalizeFeedbackStatus('open')).toBe('open');
    expect(normalizeFeedbackStatus('applied')).toBe('applied');
    expect(normalizeFeedbackStatus('dismissed')).toBe('dismissed');
    expect(normalizeFeedbackStatus('foo')).toBeNull();
  });

  it('sanitizes target_file paths', () => {
    expect(normalizeTargetFile('prompts/update_regional.txt')).toBe('prompts/update_regional.txt');
    expect(normalizeTargetFile('/prompts/sheet_rules.md')).toBe('prompts/sheet_rules.md');
    expect(normalizeTargetFile('../secrets.env')).toBe('');
    expect(normalizeTargetFile('bad path with spaces.txt')).toBe('');
  });

  it('validates complete feedback payloads and uses fallbacks', () => {
    const res = validateFeedbackInput(
      {
        category: 'source_broken',
        severity: 'wichtig',
        title: 'Veranstalter-URL liefert dauerhaft 404',
        detail: 'Bei 3 Läufen in Folge HTTP 404 auf example.org/wcs.',
        target_file: 'prompts/update_regional.txt',
        suggested_change: 'Durch neue Domain example.de ersetzen.',
      },
      '12345678-abcd-1234-abcd-1234567890ab',
      'regional',
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.run_id).toBe('12345678-abcd-1234-abcd-1234567890ab');
      expect(res.value.source).toBe('regional');
      expect(res.value.category).toBe('source_broken');
      expect(res.value.severity).toBe('wichtig');
    }
  });

  it('rejects invalid category or too-short title', () => {
    expect(validateFeedbackInput({ category: 'nope', title: 'Valid title' }).ok).toBe(false);
    expect(validateFeedbackInput({ category: 'tool_hint', title: 'abc' }).ok).toBe(false);
  });
});
