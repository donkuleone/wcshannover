import { describe, expect, it } from 'vitest';
import {
  aggregatePros,
  buildProSlug,
  extractYouTubeVideoId,
  findProBySlug,
  getProInitials,
  getProRadarUrl,
  mergeCuratedPros,
  parseProEntries,
  parseProGroups,
} from './pros.ts';
import type { WcsEvent } from './types.ts';
import { BRAND_CONFIGS } from '../brands/index.ts';
import { getAlternatePublicLocalePath } from './i18n.ts';
import { buildSitemapXml } from './seo.ts';

function makeEvent(overrides: Partial<WcsEvent>): WcsEvent {
  return {
    id: overrides.id || 'ev-1',
    status: 'aktiv',
    datum: '2027-02-10',
    endDatum: '',
    uhrzeit: '19:00',
    titel: 'Test Workshop',
    kategorie: 'workshop',
    region: 'hannover',
    regionLabel: 'Hannover',
    ort: 'Hannover',
    veranstalter: 'Test Orga',
    preis: '',
    quelle: '',
    beschreibung: '',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    website: '',
    anmeldung: '',
    countryCode: 'DE',
    distanceKm: null,
    ...overrides,
  } as WcsEvent;
}

describe('src/lib/pros', () => {
  it('generates stable slugs with umlauts, accents, and ampersands', () => {
    expect(buildProSlug('Lea Hörner')).toBe('lea-hoerner');
    expect(buildProSlug('Jérôme Speck')).toBe('jerome-speck');
    expect(buildProSlug('Inga Kurciša')).toBe('inga-kurcisa');
    expect(buildProSlug('Sean & Alyssa McKeever')).toBe('sean-and-alyssa-mckeever');
    expect(buildProSlug('Maxence Martin (Champion)')).toBe('maxence-martin');
  });

  it('builds clean initials for single pros and couples', () => {
    expect(getProInitials('Lea Hörner')).toBe('LH');
    expect(getProInitials('Maxence Martin & Virginie Grondin')).toBe('MV');
    expect(getProInitials('Sean & Alyssa McKeever')).toBe('SA');
    expect(getProInitials('Hélène & Matt')).toBe('HM');
  });

  it('splits couples into individual pros with surname inheritance and alias overrides', () => {
    const parsed = parseProEntries(
      'Lea Hoerner, Sean & Alyssa McKeever, Maxime & Torri Zzaoui, Hélène & Matt, Jerome Speck, Lea Hörner',
    );
    expect(parsed).toEqual([
      'Lea Hörner',
      'Sean McKeever',
      'Alyssa McKeever',
      'Maxime Zzaoui',
      'Torri Zzaoui',
      'Hélène Mickle',
      'Matt Mickle',
      'Jérôme Speck',
    ]);
  });

  it('preserves teaching-team grouping via parseProGroups while resolving individual slugs', () => {
    const groups = parseProGroups(
      'Sean McKeever & Alyssa Glanville, Maxime & Torri Zzaoui, Ben Morris',
    );
    expect(groups).toEqual([
      {
        members: [
          { slug: 'sean-mckeever', name: 'Sean McKeever' },
          { slug: 'alyssa-mckeever', name: 'Alyssa McKeever' },
        ],
      },
      {
        members: [
          { slug: 'maxime-zzaoui', name: 'Maxime Zzaoui' },
          { slug: 'torri-zzaoui', name: 'Torri Zzaoui' },
        ],
      },
      {
        members: [{ slug: 'ben-morris', name: 'Ben Morris' }],
      },
    ]);
  });

  it('resolves verified first-name-only pairs and keeps unresolved ones safe', () => {
    expect(parseProEntries('Joel & Chantelle, Flo & Michelle, João & Nana')).toEqual([
      'Joel Torgeson',
      'Chantelle Pianetta',
      'Florian Gräbe',
      'Michelle Braun',
      'João Parada',
      'Savana Barreau',
    ]);
    expect(
      parseProEntries(
        'Wiltrud & Jason, Alexandre & Christelle, Ludovic & Karin, Zsolt & Timea, Jérôme & Aymie, Arnaud & Marina, Guillaume & Barbara, Olivier & Natasha',
      ),
    ).toEqual([
      'Wiltrud Schneider',
      'Jason Cheung',
      'Alexandre Peducasse',
      'Christelle Antenucci',
      'Ludovic Pelegrin',
      'Karin Kakun',
      'Zsolt Vajda',
      'Timea Gombos',
      'Jérôme Fernandez',
      'Aymeline Felmy',
      'Arnaud Perga',
      'Marina Motronenko',
      'Guillaume Perez',
      'Barbara Oliva Lanza',
      'Olivier Harouard',
      'Natasha Devyatkina',
    ]);
    // Unresolved first-name-only pair without surname must NOT create junk single-name profiles
    expect(parseProEntries('Veronika & Yuliy')).toEqual(['Veronika & Yuliy']);
    expect(parseProEntries('Chris & Alexis')).toEqual(['Christopher Dumond', 'Alexis Garrish']);
  });

  it('normalizes known aliases and maiden/nickname variants to canonical slugs', () => {
    const groups = parseProGroups(
      'Madeleine Platts, Zachary Skinner, Tschen & Luisa Wang, Ardena Gojani, Agnieszka Powell, Aggi Powell, Stella Noldin, Stella Maria Noldin, Chris Dumond',
    );
    const slugs = groups.flatMap((g) => g.members.map((m) => m.slug));
    expect(slugs).toEqual([
      'maddy-skinner',
      'zac-skinner',
      'tschen-fung-wang',
      'luisa-wang',
      'ardena-neumayr',
      'aggie-powell',
      'stella-schletterer',
      'christopher-dumond',
    ]);
  });

  it('aggregates upcoming visible events and computes co-teachers', () => {
    const events: WcsEvent[] = [
      makeEvent({
        id: 'e1',
        datum: '2027-01-16',
        titel: 'Dance Dates 1',
        trainer: 'Lea Hörner, Joscha Brick',
        countryCode: 'DE',
      }),
      makeEvent({
        id: 'e2',
        datum: '2027-02-06',
        titel: 'Dance Dates 2',
        trainer: 'Lea Hörner, Florian Simon',
        wsdc: true,
        kategorie: 'festival',
        countryCode: 'CH',
        region: 'schweiz',
        regionLabel: 'Zürich',
        ort: 'Zürich',
      }),
      makeEvent({
        id: 'e3',
        datum: '2020-01-01',
        titel: 'Past Event',
        trainer: 'Lea Hörner',
      }),
    ];

    const pros = aggregatePros(events, { todayIso: '2026-12-21' });
    const lea = findProBySlug(pros, 'lea-hoerner');

    expect(lea).toBeDefined();
    expect(lea?.eventCount).toBe(2);
    expect(lea?.wsdcCount).toBe(1);
    expect(lea?.hasDach).toBe(true);
    expect(lea?.countries).toEqual(['CH', 'DE']);
    expect(lea?.nextEvent?.id).toBe('e1');
    expect(lea?.coTeachers.map((c) => c.slug)).toEqual(['florian-simon', 'joscha-brick']);
  });

  it('respects brand split-indexing for Pro-Radar URLs', () => {
    expect(getProRadarUrl('lea-hoerner', 'en', BRAND_CONFIGS.sugarpush)).toBe('/pros/lea-hoerner/');
    expect(getProRadarUrl('lea-hoerner', 'de', BRAND_CONFIGS.sugarpush)).toBe(
      '/de/pros/lea-hoerner/',
    );
    expect(getProRadarUrl('lea-hoerner', 'fr', BRAND_CONFIGS.sugarpush)).toBe(
      '/fr/pros/lea-hoerner/',
    );
    expect(getProRadarUrl('lea-hoerner', 'pl', BRAND_CONFIGS.sugarpush)).toBe(
      '/pl/pros/lea-hoerner/',
    );
    expect(getProRadarUrl('lea-hoerner', 'de', BRAND_CONFIGS.hannover)).toBe(
      'https://sugarpush.dance/de/pros/lea-hoerner/',
    );
    expect(getProRadarUrl('lea-hoerner', 'en', BRAND_CONFIGS.hannover)).toBe(
      'https://sugarpush.dance/pros/lea-hoerner/',
    );
  });

  it('preserves Pro slug when switching languages on Sugar Push', () => {
    expect(getAlternatePublicLocalePath('/pl/pros/joao-parada/', 'fr', '', '', 'sugarpush')).toBe(
      '/fr/pros/joao-parada/',
    );
    expect(getAlternatePublicLocalePath('/pl/pros/joao-parada/', 'en', '', '', 'sugarpush')).toBe(
      '/pros/joao-parada/',
    );
    expect(getAlternatePublicLocalePath('/pros/joao-parada/', 'de', '', '', 'sugarpush')).toBe(
      '/de/pros/joao-parada/',
    );
    expect(getAlternatePublicLocalePath('/fr/pros/joao-parada/', 'pl', '?x=1', '#top', 'sugarpush')).toBe(
      '/pl/pros/joao-parada/?x=1#top',
    );
  });

  it('includes /pros/ in sitemap only for sugarpush (split-indexing)', () => {
    const hannoverSitemap = buildSitemapXml([], '2026-12-21', BRAND_CONFIGS.hannover);
    const sugarpushSitemap = buildSitemapXml([], '2026-12-21', BRAND_CONFIGS.sugarpush);

    expect(hannoverSitemap).not.toContain('/pros/');
    expect(sugarpushSitemap).toContain('https://sugarpush.dance/pros/');
    expect(sugarpushSitemap).toContain('https://sugarpush.dance/de/pros/');
  });

  it('keeps curated pros without upcoming events visible via mergeCuratedPros', () => {
    const merged = mergeCuratedPros([], {
      'lea-hoerner': {
        name: 'Lea Hörner',
        homeBase: 'Deutschland',
        taglineDe: 'WCS-Trainerin',
      },
    });
    expect(merged).toHaveLength(1);
    expect(merged[0].slug).toBe('lea-hoerner');
    expect(merged[0].name).toBe('Lea Hörner');
    expect(merged[0].eventCount).toBe(0);
    expect(merged[0].hasDach).toBe(true);
  });

  it('applies curated display name to active pros while keeping old name searchable', () => {
    const activePros = aggregatePros(
      [
        makeEvent({
          id: 'ev-stella',
          datum: '2027-05-14',
          trainer: 'Stella Schletterer',
          countryCode: 'AT',
        }),
      ],
      { todayIso: '2026-12-30' },
    );
    const merged = mergeCuratedPros(activePros, {
      'stella-schletterer': {
        name: 'Stella Maria Noldin (Schletterer)',
        homeBase: 'Österreich',
      },
    });
    const stella = findProBySlug(merged, 'stella-schletterer');
    expect(stella?.name).toBe('Stella Maria Noldin (Schletterer)');
    expect(stella?.initials).toBe('SN');
    expect(stella?.searchText).toContain('noldin');
    expect(stella?.searchText).toContain('schletterer');
  });

  it('extracts YouTube video IDs safely for 2-click embeds', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=AEkfGi4Sevw')).toBe('AEkfGi4Sevw');
    expect(extractYouTubeVideoId('https://m.youtube.com/watch?v=uRPQ3TLokqQ&t=12s')).toBe('uRPQ3TLokqQ');
    expect(extractYouTubeVideoId('https://youtu.be/cIU4FJuQ9WE')).toBe('cIU4FJuQ9WE');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/ePd1VrQLBTA')).toBe('ePd1VrQLBTA');
    expect(extractYouTubeVideoId('https://www.youtube-nocookie.com/embed/DkYyg9jcBZ8')).toBe('DkYyg9jcBZ8');
    expect(extractYouTubeVideoId('https://vimeo.com/123456')).toBeNull();
    expect(extractYouTubeVideoId('not-a-url')).toBeNull();
  });

  it('tracks explicit teachingPartners separately from same-lineup coTeachers', () => {
    const events = [
      makeEvent({
        id: 'ev-pair-1',
        datum: '2027-02-01',
        trainer: 'Igor Pitangui & Fernanda Dubiel, Maxence Martin',
      }),
      makeEvent({
        id: 'ev-pair-2',
        datum: '2027-03-01',
        trainer: 'Fernanda Dubiel & Igor Pitangui, Emeline Rochefeuille',
      }),
      makeEvent({
        id: 'ev-comma-3',
        datum: '2027-04-01',
        trainer: 'Igor Pitangui, Fernanda Dubiel, Maxence Martin',
      }),
    ];

    const pros = aggregatePros(events, { todayIso: '2027-01-01' });
    const fernanda = pros.find((p) => p.slug === 'fernanda-dubiel');
    const maxence = pros.find((p) => p.slug === 'maxence-martin');

    expect(fernanda?.teachingPartners).toEqual([
      { slug: 'igor-pitangui', name: 'Igor Pitangui', count: 2 },
    ]);
    expect(fernanda?.coTeachers.map((c) => [c.slug, c.count])).toEqual([
      ['igor-pitangui', 3],
      ['maxence-martin', 2],
      ['emeline-rochefeuille', 1],
    ]);
    expect(maxence?.teachingPartners).toEqual([]);
  });

  it('excludes recurring course events (kategorie: kurs) from Pro Radar aggregation', () => {
    const events = [
      makeEvent({
        id: 'course-mel',
        kategorie: 'kurs',
        datum: '',
        wiederholung: 'Dienstag',
        trainer: 'Mel',
      }),
      makeEvent({
        id: 'ws-mel',
        kategorie: 'workshop',
        datum: '2027-03-01',
        trainer: 'Lea Hörner',
      }),
    ];

    const pros = aggregatePros(events, { todayIso: '2027-01-01' });
    expect(pros.map((p) => p.slug)).toEqual(['lea-hoerner']);
  });
});
