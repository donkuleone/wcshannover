import { describe, expect, it } from 'vitest';
import { SUGARPUSH_BRAND_CONFIG } from '../brands/sugarpush/config.ts';
import {
  buildProFallbackDescription,
  buildProIndexJsonLd,
  buildProIndexStaticHtml,
  buildProProfileJsonLd,
  buildProProfileStaticHtml,
  countVisibleHtmlWords,
  hasFullProName,
  isProProfileIndexable,
} from './proSsg.ts';
import type { ProCuratedProfile, ProSummary } from './pros.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'ev-german-open-2027',
    titel: 'German Open 2027',
    datum: '2027-08-04',
    uhrzeit: '18:00',
    ort: 'Freiburg',
    region: 'freiburg',
    regionLabel: 'Freiburg · ~460 km',
    countryCode: 'DE',
    kategorie: 'wsdc',
    wsdc: true,
    pro: false,
    trainer: 'Joshua Schubert & Maïna Vila Cobarsi',
    veranstalter: 'German Open',
    beschreibung: 'International WSDC festival',
    preis: '',
    anmeldung: '',
    website: 'https://example.org/go',
    quelle: '',
    wiederholung: '',
    highlight: '',
    mitgliedschaft: '',
    lat: 47.99,
    lng: 7.84,
    distanceKm: 460,
    ...overrides,
  } as WcsEvent;
}

const SAMPLE_PRO: ProSummary = {
  slug: 'joshua-schubert',
  name: 'Joshua Schubert',
  initials: 'JS',
  searchText: 'joshua schubert',
  eventCount: 2,
  wsdcCount: 1,
  proEventCount: 1,
  workshopCount: 0,
  countries: ['DE', 'FR'],
  hasDach: true,
  upcomingEvents: [
    makeEvent(),
    makeEvent({
      id: 'ev-paris-2027',
      titel: 'Paris Swing <Classic>',
      datum: '2027-10-12',
      region: 'paris',
      regionLabel: 'Paris · ~750 km',
      countryCode: 'FR',
      wsdc: false,
      pro: true,
    }),
  ],
  nextEvent: makeEvent(),
  teachingPartners: [{ slug: 'maina-vila-cobarsi', name: 'Maïna Vila Cobarsi', count: 3 }],
  coTeachers: [
    { slug: 'maina-vila-cobarsi', name: 'Maïna Vila Cobarsi', count: 3 },
    { slug: 'attila-kobori', name: 'Attila Kobori', count: 2 },
  ],
};

const SAMPLE_CURATED: ProCuratedProfile = {
  homeBase: 'Freiburg, Deutschland',
  wsdcDivision: 'All-Star',
  taglineDe: 'Freiburger WCS-Trainer & Pro',
  taglineEn: 'Freiburg-based WCS teacher & pro',
  bioDe: 'Vollständige deutsche Bio mit <script>alert(1)</script> Schutz.',
  bioEn: 'Full English biography for Joshua Schubert.',
  teachingFocus: ['Connection', 'Musicality'],
  communityVoices: [
    {
      summaryDe: 'Super Workshop!',
      summaryEn: 'Great workshop!',
      sourceLabel: 'Reddit',
      sourceUrl: 'https://www.reddit.com/r/westcoastswing/',
    },
    {
      summaryDe: 'Unsafe Link',
      summaryEn: 'Unsafe link',
      sourceLabel: 'Bad',
      sourceUrl: 'javascript:alert(1)',
    },
  ],
};

describe('proSsg', () => {
  it('renders full static HTML for EN with bio, focus, deduplicated partners, event links, voices, and no hardcoded km', () => {
    const html = buildProProfileStaticHtml({
      pro: SAMPLE_PRO,
      locale: 'en',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/pros/joshua-schubert/',
      description: 'Freiburg-based WCS teacher & pro',
      curated: SAMPLE_CURATED,
      backLabel: '← Back to all pros',
      backHref: '/pros/',
    });

    expect(html).toContain('<h1>Joshua Schubert</h1>');
    expect(html).toContain('Full English biography for Joshua Schubert.');
    expect(html).toContain('Based in: Freiburg, Deutschland');
    expect(html).toContain('WSDC Division: All-Star');
    expect(html).toContain('<li>Connection</li><li>Musicality</li>');
    expect(html).toContain('<h2>Teaching together with</h2>');
    expect(html).toContain('href="/pros/maina-vila-cobarsi/"');
    expect(html).toContain('<h2>Often on the same lineup</h2>');
    expect(html).toContain('href="/pros/attila-kobori/"');
    // Teaching partner must not be repeated inside "Often on the same lineup"
    expect(html.match(/href="\/pros\/maina-vila-cobarsi\/"/g)?.length).toBe(1);
    expect(html).toContain('Next stop: Freiburg, 2027-08-04 – German Open 2027.');
    expect(html).toContain('<h2>Upcoming West Coast Swing events with Joshua Schubert</h2>');
    expect(html).toContain('Paris Swing &lt;Classic&gt;');
    expect(html).not.toContain('~460 km');
    expect(html).not.toContain('~750 km');
    expect(html).toContain('Great workshop!');
    expect(html).toContain('https://www.reddit.com/r/westcoastswing/');
    expect(html).not.toContain('javascript:');
  });

  it('escapes HTML in German bio and links to localized /de/ pro & event paths', () => {
    const html = buildProProfileStaticHtml({
      pro: SAMPLE_PRO,
      locale: 'de',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/de/pros/joshua-schubert/',
      description: 'Freiburger WCS-Trainer & Pro',
      curated: SAMPLE_CURATED,
      backLabel: '← Zurück zu allen Pros',
      backHref: '/de/pros/',
    });

    expect(html).toContain('Über Joshua Schubert');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('href="/de/pros/maina-vila-cobarsi/"');
    expect(html).toContain('href="/de/events/');
    expect(html).toContain('Super Workshop!');
  });

  it('uses translated FR/PL fields, localizes partner links, and omits DE/EN-only community voices', () => {
    const frHtml = buildProProfileStaticHtml({
      pro: SAMPLE_PRO,
      locale: 'fr',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/fr/pros/joshua-schubert/',
      description: 'Professeur WCS',
      curated: SAMPLE_CURATED,
      translation: {
        tagline: 'Professeur et pro WCS à Fribourg',
        bio: 'Biographie française complète.',
        teachingFocus: ['Connexion', 'Musicalité'],
      },
      backLabel: '← Retour à tous les Pros',
      backHref: '/fr/pros/',
    });

    expect(frHtml).toContain('À propos de Joshua Schubert');
    expect(frHtml).toContain('Biographie française complète.');
    expect(frHtml).toContain('<li>Connexion</li><li>Musicalité</li>');
    expect(frHtml).toContain('href="/fr/pros/attila-kobori/"');
    expect(frHtml).toContain('href="/fr/events/');
    expect(frHtml).not.toContain('Great workshop!');
    expect(frHtml).not.toContain('Super Workshop!');

    const frVowelHtml = buildProProfileStaticHtml({
      pro: { ...SAMPLE_PRO, name: 'Attila Kobori' },
      locale: 'fr',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/fr/pros/attila-kobori/',
      description: 'Champion WSDC',
      curated: SAMPLE_CURATED,
      translation: { bio: 'Biographie.' },
      backLabel: '← Retour à tous les Pros',
      backHref: '/fr/pros/',
    });
    expect(frVowelHtml).toContain('À propos d’Attila Kobori');

    const plHtml = buildProProfileStaticHtml({
      pro: { ...SAMPLE_PRO, upcomingEvents: [], eventCount: 0, countries: [], wsdcCount: 0 },
      locale: 'pl',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/pl/pros/joshua-schubert/',
      description: 'Instruktor WCS',
      curated: SAMPLE_CURATED,
      translation: {
        tagline: 'Instruktor i pro WCS',
        bio: 'Pełna polska biografia.',
        teachingFocus: ['Muzykalność'],
      },
      backLabel: '← Powrót do wszystkich Pros',
      backHref: '/pl/pros/',
    });

    expect(plHtml).toContain('Profil: Joshua Schubert');
    expect(plHtml).toContain('Pełna polska biografia.');
    expect(plHtml).toContain('<li>Muzykalność</li>');
    expect(plHtml).toContain('Aktualnie brak zaplanowanych wydarzeń');
    expect(plHtml).not.toContain('Great workshop!');
  });

  it('builds valid Person + BreadcrumbList JSON-LD with script-safe escaping and no brand sameAs', () => {
    const raw = buildProProfileJsonLd({
      pro: SAMPLE_PRO,
      locale: 'de',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/de/pros/joshua-schubert/',
      description: 'Freiburger WCS-Trainer & Pro',
      curated: SAMPLE_CURATED,
      backLabel: '← Zurück zu allen Pros',
      backHref: '/de/pros/',
    });

    expect(raw).not.toContain('<script>');
    expect(raw).not.toContain('sameAs');
    expect(raw).not.toContain('wcs-hannover.de');

    const parsed = JSON.parse(raw) as { '@graph': Array<Record<string, unknown>> };
    const person = parsed['@graph'].find((n) => n['@type'] === 'Person');
    const breadcrumb = parsed['@graph'].find((n) => n['@type'] === 'BreadcrumbList');

    expect(person).toMatchObject({
      '@type': 'Person',
      name: 'Joshua Schubert',
      jobTitle: 'WSDC All-Star – West Coast Swing Instructor & Pro',
      url: 'https://sugarpush.dance/de/pros/joshua-schubert/',
      knowsAbout: ['Connection', 'Musicality'],
      homeLocation: { '@type': 'Place', name: 'Freiburg, Deutschland' },
    });
    expect(breadcrumb).toBeDefined();
  });

  it('supports custom resolveEventPath callback and caps upcoming event list cleanly', () => {
    const manyEvents = Array.from({ length: 30 }, (_, i) =>
      makeEvent({ id: `ev-${i}`, titel: `Event ${i}`, datum: `2027-01-${String((i % 28) + 1).padStart(2, '0')}` }),
    );
    const html = buildProProfileStaticHtml({
      pro: { ...SAMPLE_PRO, upcomingEvents: manyEvents, eventCount: 30 },
      locale: 'en',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/pros/joshua-schubert/',
      description: 'Desc',
      backLabel: '← Back to all pros',
      backHref: '/pros/',
      maxUpcomingEvents: 25,
      resolveEventPath: () => null,
    });

    expect(html).toContain('+ 5 more events');
    expect(html).toContain('<li><time datetime="2027-01-01">2027-01-01</time> – Event 0');
    expect(html).not.toContain('Event 25');
  });

  it('evaluates full name, word count, and automatic Pro indexability across EN/DE/FR/PL', () => {
    expect(hasFullProName('Johannes')).toBe(false);
    expect(hasFullProName('Joshua Schubert')).toBe(true);
    expect(hasFullProName('A B')).toBe(false);
    expect(countVisibleHtmlWords('<main><h1>Hi</h1><script>ignore me</script><p>one two &amp; three</p></main>')).toBe(4);

    // First-name-only without bio -> noindex
    const thinHtml = '<main><h1>Johannes</h1><p>One event only.</p></main>';
    expect(
      isProProfileIndexable({
        pro: { ...SAMPLE_PRO, name: 'Johannes' },
        locale: 'en',
        staticHtml: thinHtml,
      }),
    ).toBe(false);

    // Full name + >= 60 words without bio -> indexable on EN/DE
    const richWords = Array.from({ length: 65 }, (_, i) => `word${i}`).join(' ');
    expect(
      isProProfileIndexable({
        pro: { ...SAMPLE_PRO, name: 'Max Mustermann' },
        locale: 'en',
        staticHtml: `<main><p>${richWords}</p></main>`,
      }),
    ).toBe(true);

    // FR/PL require a real translated bio regardless of word count
    expect(
      isProProfileIndexable({
        pro: SAMPLE_PRO,
        locale: 'fr',
        curated: SAMPLE_CURATED,
        staticHtml: `<main><p>${richWords}</p></main>`,
      }),
    ).toBe(false);
    expect(
      isProProfileIndexable({
        pro: SAMPLE_PRO,
        locale: 'fr',
        curated: SAMPLE_CURATED,
        translation: { bio: 'Biographie française traduite.' },
        staticHtml: thinHtml,
      }),
    ).toBe(true);
  });

  it('uses singular fallback wording when a Pro has exactly 1 event', () => {
    expect(buildProFallbackDescription({ name: 'Johannes', eventCount: 1 }, 'en')).toContain('(1 event)');
    expect(buildProFallbackDescription({ name: 'Johannes', eventCount: 1 }, 'de')).toContain('(1 Termin)');
    expect(buildProFallbackDescription({ name: 'Johannes', eventCount: 1 }, 'fr')).toContain('(1 événement)');
    expect(buildProFallbackDescription({ name: 'Johannes', eventCount: 1 }, 'pl')).toContain('(1 wydarzenie)');
    const longBio =
      'This West Coast Swing instructor teaches musicality, connection, improvisation, partner work, and dynamic rhythms at international festivals across Europe every single weekend.';
    const truncated = buildProFallbackDescription({ name: 'Alex Test', eventCount: 2 }, 'en', {
      bioEn: longBio,
    });
    expect(truncated.endsWith('…')).toBe(true);
    expect(truncated.length).toBeLessThanOrEqual(156);
    expect(truncated).not.toMatch(/ \S{1,2}…$/);
    // Must not cut inside a word (character right after the cut before … in original must be space/punctuation)
    const prefix = truncated.slice(0, -1);
    expect(longBio.startsWith(prefix)).toBe(true);
    expect(longBio[prefix.length]).toMatch(/[\s,]/);
  });

  it('builds /pros/ hub static directory HTML and CollectionPage/ItemList JSON-LD', () => {
    const pros = [
      SAMPLE_PRO,
      { ...SAMPLE_PRO, slug: 'attila-kobori', name: 'Attila Kobori', eventCount: 4 },
    ];
    const html = buildProIndexStaticHtml({
      pros,
      locale: 'fr',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/fr/pros/',
      curatedProfiles: { 'joshua-schubert': SAMPLE_CURATED },
    });

    expect(html).toContain('<h1>Pros &amp; Enseignants West Coast Swing</h1>');
    expect(html).not.toContain('en français');
    expect(html.indexOf('Attila Kobori')).toBeLessThan(html.indexOf('Joshua Schubert'));
    expect(html).toContain('href="/fr/pros/attila-kobori/"');
    expect(html).toContain('href="/fr/pros/joshua-schubert/"');
    expect(html).toContain('Freiburg, Deutschland');

    const jsonLd = buildProIndexJsonLd({
      pros,
      locale: 'en',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/pros/',
      curatedProfiles: {},
    });
    expect(jsonLd).not.toContain('sameAs');
    expect(jsonLd).not.toContain('wcs-hannover.de');
    const parsed = JSON.parse(jsonLd) as { '@graph': Array<Record<string, unknown>> };
    expect(parsed['@graph'].some((n) => n['@type'] === 'CollectionPage')).toBe(true);
    expect(parsed['@graph'].some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);
  });

  it('orders static SSG sections in Editorial Flow (About -> Partners -> WSDC Summary -> Upcoming Events) and excludes WSDC summary from thin-content word counts', () => {
    const wsdcCurated: ProCuratedProfile = {
      ...SAMPLE_CURATED,
      wsdcSummary: {
        wsdcId: 11629,
        registryName: 'Joshua Schubert',
        primaryRole: 'leader',
        primary: {
          role: 'leader',
          required: 'ALS',
          allowed: 'ALS',
          highestDivision: 'ALS',
          highestDivisionName: 'All-Star',
          highestPoints: 42,
          totalPoints: 120,
          totalComps: 18,
          divisions: [
            { code: 'ALS', name: 'All-Stars', points: 42, comps: 6 },
            { code: 'ADV', name: 'Advanced', points: 78, comps: 12 },
          ],
        },
        recentYear: '2026',
        syncedAt: '2026-12-30T00:00:00.000Z',
      },
    };
    const html = buildProProfileStaticHtml({
      pro: SAMPLE_PRO,
      locale: 'en',
      brand: SUGARPUSH_BRAND_CONFIG,
      canonicalUrl: 'https://sugarpush.dance/pros/joshua-schubert/',
      description: 'Freiburg-based WCS teacher & pro',
      curated: wsdcCurated,
      backLabel: '← Back to all pros',
      backHref: '/pros/',
    });

    const aboutIdx = html.indexOf('<h2>About Joshua Schubert</h2>');
    const partnersIdx = html.indexOf('<h2>Teaching together with</h2>');
    const wsdcIdx = html.indexOf('<section data-wsdc-summary="true">');
    const eventsIdx = html.indexOf('<h2>Upcoming West Coast Swing events with Joshua Schubert</h2>');

    expect(aboutIdx).toBeGreaterThan(-1);
    expect(partnersIdx).toBeGreaterThan(aboutIdx);
    expect(wsdcIdx).toBeGreaterThan(partnersIdx);
    expect(eventsIdx).toBeGreaterThan(wsdcIdx);

    const manyWsdcWords = Array.from({ length: 80 }, (_, i) => `wsdc${i}`).join(' ');
    expect(
      isProProfileIndexable({
        pro: { ...SAMPLE_PRO, name: 'Max Mustermann' },
        locale: 'en',
        staticHtml: `<main><h1>Max Mustermann</h1><p>Short intro.</p><section data-wsdc-summary="true"><p>${manyWsdcWords}</p></section></main>`,
      }),
    ).toBe(false);
  });
});
