import { describe, expect, it } from 'vitest';
import { filterComboboxOptions, type ComboboxOption } from './SearchableCityCombobox.tsx';
import { buildSubmitCityOptions } from './SubmitEventModal.tsx';

const SAMPLE: ComboboxOption[] = [
  { key: 'hannover', label: 'Hannover', count: 42 },
  { key: 'berlin', label: 'Berlin', count: 12 },
  { key: 'muenchen', label: 'München', count: 7 },
  { key: 'muenster', label: 'Münster', count: 4 },
  { key: 'koeln', label: 'Köln', count: 5 },
  { key: 'atlanta', label: 'Atlanta (US)', count: 1 },
  { key: 'bad-homburg', label: 'Bad Homburg', count: 2 },
];

describe('filterComboboxOptions', () => {
  it('returns all options unchanged when query is empty', () => {
    expect(filterComboboxOptions(SAMPLE, '')).toEqual(SAMPLE);
    expect(filterComboboxOptions(SAMPLE, '   ')).toEqual(SAMPLE);
  });

  it('matches umlauts both with umlaut and ASCII transcription (mün / muen)', () => {
    expect(filterComboboxOptions(SAMPLE, 'mün').map((o) => o.key)).toEqual([
      'muenchen',
      'muenster',
    ]);
    expect(filterComboboxOptions(SAMPLE, 'muen').map((o) => o.key)).toEqual([
      'muenchen',
      'muenster',
    ]);
    expect(filterComboboxOptions(SAMPLE, 'koel').map((o) => o.key)).toEqual(['koeln']);
  });

  it('ranks prefix matches before substring matches', () => {
    const res = filterComboboxOptions(SAMPLE, 'ber');
    expect(res.map((o) => o.key)).toEqual(['berlin']);

    const res2 = filterComboboxOptions(SAMPLE, 'hom');
    expect(res2.map((o) => o.key)).toEqual(['bad-homburg']);

    const res3 = filterComboboxOptions(SAMPLE, 'atla');
    expect(res3.map((o) => o.key)).toEqual(['atlanta']);
  });

  it('matches multi-word organizer names umlaut-tolerantly', () => {
    const clubs: ComboboxOption[] = [
      { key: 'Dance Dates', label: 'Dance Dates' },
      { key: 'TanzCentrum Kressler', label: 'TanzCentrum Kressler' },
      { key: 'TSV Krähenwinkel/Kaltenweide', label: 'TSV Krähenwinkel/Kaltenweide' },
    ];
    expect(filterComboboxOptions(clubs, 'kress').map((o) => o.key)).toEqual([
      'TanzCentrum Kressler',
    ]);
    expect(filterComboboxOptions(clubs, 'kraehen').map((o) => o.key)).toEqual([
      'TSV Krähenwinkel/Kaltenweide',
    ]);
    expect(filterComboboxOptions(clubs, 'dance').map((o) => o.key)).toEqual(['Dance Dates']);
  });
});

describe('buildSubmitCityOptions', () => {
  it('builds a deduplicated, sorted list of curated cities with trailing "sonstige"', () => {
    const options = buildSubmitCityOptions('Sonstige Stadt...');
    expect(options.length).toBeGreaterThan(90);
    expect(options[options.length - 1]).toEqual({
      key: 'sonstige',
      label: 'Sonstige Stadt...',
    });

    const labels = options.slice(0, -1).map((o) => o.label);
    const uniqueLabels = new Set(labels);
    expect(uniqueLabels.size).toBe(labels.length);
    expect(labels.filter((l) => l === 'Genf')).toEqual(['Genf']);
    expect(labels).toContain('Hannover');
    expect(labels).toContain('Berlin');
    expect(labels).toContain('Paris');
    expect(labels).toContain('London');
  });

  it('works cleanly with umlaut-tolerant combobox filtering', () => {
    const options = buildSubmitCityOptions('Other city...');
    expect(filterComboboxOptions(options, 'muen').map((o) => o.key)).toContain('muenchen');
    expect(filterComboboxOptions(options, 'zuer').map((o) => o.key)).toContain('zuerich');
    expect(filterComboboxOptions(options, 'sonstige').map((o) => o.key)).toContain('sonstige');
    expect(filterComboboxOptions(options, 'other').map((o) => o.key)).toEqual(['sonstige']);
  });
});

