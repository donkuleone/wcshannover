import { describe, expect, it } from 'vitest';
import {
  EXAMPLE_EVENTS,
  buildBadgeImageUrl,
  buildBadgeMarkdown,
  buildLinkText,
  buildPreviewDocument,
  buildSnippet,
  exampleEventUrl,
  samplePosts,
  type EmbedConfig,
} from './organizerEmbed.ts';

const base: EmbedConfig = {
  format: 'nudge',
  variant: 'webcomponent',
  eventId: 'ev-midnight-swing',
  eventUrl: 'https://sugarpush.dance/events/midnight-swing/#board',
  lang: 'en',
  theme: 'auto',
  limit: '3',
  showDisclaimer: true,
  nudgeShow: 'all',
  nudgeMin: '1',
};

describe('organizerEmbed', () => {
  it('erzeugt das Nudge-Snippet als Web Component', () => {
    const s = buildSnippet(base);
    expect(s).toContain('<script src="https://sugarpush.dance/embed/board.js" async></script>');
    expect(s).toContain('<sugarpush-board');
    expect(s).toContain('mode="nudge"');
    expect(s).toContain('show="all"');
    expect(s).toContain('min="1"');
    expect(s).not.toContain('limit=');
    expect(s).not.toContain('preview');
  });

  it('erzeugt den JS-Loader mit data-Attributen und Script danach', () => {
    const s = buildSnippet({ ...base, format: 'board', variant: 'loader', limit: '5', showDisclaimer: false });
    expect(s.startsWith('<div\n  data-sugarpush-board')).toBe(true);
    expect(s).toContain('data-limit="5"');
    expect(s).toContain('data-show-disclaimer="false"');
    expect(s).not.toContain('data-show=');
    expect(s).not.toContain('data-show-filters=');
    expect(s.trim().endsWith('</script>')).toBe(true);

    const filtered = buildSnippet({
      ...base,
      format: 'board',
      nudgeShow: 'tickets',
      showFilters: false,
    });
    expect(filtered).toContain('show="tickets"');
    expect(filtered).toContain('show-filters="false"');
  });

  it('begrenzt min und limit auf gültige Werte', () => {
    expect(buildSnippet({ ...base, nudgeMin: 'abc' })).toContain('min="1"');
    expect(buildSnippet({ ...base, format: 'board', limit: '99' })).toContain('limit="20"');
  });

  it('Link-Format liefert HTML-Link und Textbaustein in beiden Sprachen', () => {
    const link = buildSnippet({ ...base, format: 'link' });
    expect(link).toContain('<a href="https://sugarpush.dance/events/midnight-swing/#board"');
    expect(buildLinkText({ ...base, lang: 'de' })).toContain('Community-Pinnwand');
    expect(buildLinkText({ ...base, lang: 'en' })).toContain('community board');
  });

  it('Vorschau nutzt Preview-Attribut, Beispieldaten und fiktives Event', () => {
    const doc = buildPreviewDocument(base, EXAMPLE_EVENTS.midnight, { dark: true, data: 'sample' });
    expect(doc).toContain('Midnight Swing');
    expect(doc).toContain('window.__SPB_PREVIEW_POSTS=');
    expect(doc).toMatch(/\n {2}preview\n/);
    expect(doc).toContain('sp-frame');
    expect(doc).toContain('Registration / Join waitlist');

    const emptyNudge = buildPreviewDocument(base, EXAMPLE_EVENTS.midnight, { dark: true, data: 'empty' });
    expect(emptyNudge).toContain('window.__SPB_PREVIEW_POSTS=[];');
    expect(emptyNudge).toContain('sp-hidden-hint');

    const belowMin = buildPreviewDocument({ ...base, nudgeMin: '10' }, EXAMPLE_EVENTS.midnight, { dark: true, data: 'sample' });
    expect(belowMin).toContain('sp-hidden-hint');

    const live = buildPreviewDocument(base, EXAMPLE_EVENTS.rivercity, { dark: false, data: 'live', interactive: true });
    expect(live).not.toContain('__SPB_PREVIEW_POSTS');
    expect(live).toContain('preview="interactive"');
    expect(live).toContain('River City WCS');

    const interactiveLink = buildPreviewDocument({ ...base, format: 'link' }, EXAMPLE_EVENTS.rivercity, {
      dark: false,
      data: 'live',
      interactive: true,
    });
    expect(interactiveLink).toContain(`href="${base.eventUrl}"`);
    expect(interactiveLink).toContain('target="_blank"');

    const loader = buildPreviewDocument({ ...base, variant: 'loader' }, EXAMPLE_EVENTS.midnight, { dark: true, data: 'sample' });
    expect(loader).toContain('data-preview');
  });

  it('Beispieldaten lassen den Nudge etwas zeigen (Tickets & Partner)', () => {
    const posts = samplePosts('de');
    expect(posts.filter((p) => p.boardType === 'ticket' && p.direction === 'offer').length).toBe(2);
    expect(posts.filter((p) => p.boardType === 'pairup').length).toBe(3);
    for (const post of posts) {
      expect(post.summaryDe.trim().length).toBeGreaterThan(0);
      expect(post.summaryEn.trim().length).toBeGreaterThan(0);
    }
  });

  it('Beispiel-URLs sind fiktiv und sprachabhängig', () => {
    expect(exampleEventUrl(EXAMPLE_EVENTS.rivercity, 'de')).toBe('https://sugarpush.dance/de/events/river-city-wcs/#board');
    expect(exampleEventUrl(EXAMPLE_EVENTS.midnight, 'en')).toBe('https://sugarpush.dance/events/midnight-swing/#board');
  });

  it('E-Mail-Badge erzeugt PNG-URL, HTML, Markdown und Vorschau für 1 & 2 Zeilen', () => {
    const cfg1: EmbedConfig = { ...base, format: 'badge', theme: 'light', badgeLayout: '1', badgeEmpty: 'hint' };
    const url1 = buildBadgeImageUrl(cfg1);
    expect(url1).toContain('/api/board-badge.png?');
    expect(url1).toContain('layout=1');
    expect(url1).toContain('theme=light');
    expect(url1).not.toContain('empty=hide');

    const html1 = buildSnippet(cfg1);
    expect(html1).toContain('<a href="https://sugarpush.dance/events/midnight-swing/#board"');
    expect(html1).toContain('height="40"');

    const cfg2: EmbedConfig = {
      ...base,
      format: 'badge',
      lang: 'de',
      theme: 'dark',
      nudgeShow: 'tickets',
      badgeLayout: '2',
      badgeEmpty: 'hide',
    };
    const url2 = buildBadgeImageUrl(cfg2);
    expect(url2).toContain('layout=2');
    expect(url2).toContain('theme=dark');
    expect(url2).toContain('show=tickets');
    expect(url2).toContain('empty=hide');
    expect(buildSnippet(cfg2)).toContain('height="68"');
    expect(buildBadgeMarkdown(cfg2)).toContain('[![Community-Pinnwand:');

    const previewSample = buildPreviewDocument(cfg2, EXAMPLE_EVENTS.midnight, { dark: true, data: 'sample' });
    expect(previewSample).toContain('<svg');
    expect(previewSample).toContain('height="68"');

    const previewEmptyHide = buildPreviewDocument(cfg2, EXAMPLE_EVENTS.midnight, { dark: true, data: 'empty' });
    expect(previewEmptyHide).toContain('1×1');
  });
});
