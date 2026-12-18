import { describe, expect, it } from 'vitest';
import { filterComboboxOptions, type ComboboxOption } from './SearchableCityCombobox.tsx';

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
