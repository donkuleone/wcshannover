import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

test.describe('Sugar Push (VITE_BRAND=sugarpush) Phase 3 SEO & Smoke Tests', () => {
  test('renders English Sugar Push branding, Nordic Teal theme, and index, follow on /', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-brand', 'sugarpush');
    await expect(page).toHaveTitle(/sugarpush\.dance/);
    await expect(page.locator('[data-brand-logo="sugarpush"]').first()).toBeVisible();
    await expect(page.locator('h1')).toContainText('You are West Coast Swing');
    await expect(page.locator('[data-hero-section="true"]')).toContainText(
      'Every floor matters – from your hometown to global events.',
    );
    await expect(page.locator('header')).toContainText(
      'International West Coast Swing Events & Socials.',
    );

    // Verify Nordic Teal CSS custom property override is active
    const accentColor = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-wcsPink-500').trim(),
    );
    expect(accentColor.toLowerCase()).toBe('#0d9488');

    // Verify History and Hannover-only community elements are hidden
    await expect(page.locator('#geschichte')).toHaveCount(0);
    await expect(page.locator('#open-whatsapp-modal-hero')).toHaveCount(0);
    await expect(page.locator('a[data-umami-event="Facebook-Gruppe"]')).toHaveCount(0);
    await expect(page.locator('a[data-umami-event="Shop (Hero)"]')).toHaveCount(0);
    await expect(
      page.locator('#feature-showcase a[href="/bpm/"] p').first(),
    ).toHaveText('BPM Counter');

    // Verify canonical, hreflang x-default -> EN root, Phase 3 index, follow, and Sugar Push Umami script
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe('https://sugarpush.dance/');
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      'https://sugarpush.dance/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="de"]')).toHaveAttribute(
      'href',
      'https://sugarpush.dance/de/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
      'href',
      'https://sugarpush.dance/',
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    const umamiScript = page.locator('script[src*="cloud.umami.is"]');
    const isPreviewBuild =
      Boolean(process.env.CF_PAGES_BRANCH?.trim()) && process.env.CF_PAGES_BRANCH?.trim() !== 'main';
    if (isPreviewBuild) {
      await expect(umamiScript).toHaveCount(0);
    } else {
      await expect(umamiScript).toHaveCount(1);
      await expect(umamiScript).toHaveAttribute(
        'data-website-id',
        'f29703f1-a41b-40f1-88f1-f707d50a1d36',
      );
      await expect(umamiScript).toHaveAttribute(
        'data-domains',
        'sugarpush.dance,www.sugarpush.dance',
      );
      await expect(umamiScript).toHaveAttribute('data-exclude-hash', 'true');
      await expect(umamiScript).toHaveAttribute('data-performance', 'true');
    }

    // Verify Sugar Push imprint/privacy mentions Umami Analytics (not WhatsApp join)
    await expect(page.locator('#impressum')).toContainText('Umami Analytics');
    await expect(page.locator('#impressum')).not.toContainText('WhatsApp join');
    await expect(page.locator('#impressum')).toContainText('eepro.com and scoring.dance');

    // Verify Subscribe to Calendar modal shows Sugar Push international feeds (WSDC Europe recommended first)
    await page.locator('#open-calendar-subscribe-hero').click();
    const subscribeModal = page.locator('#calendar-subscribe-modal');
    await expect(subscribeModal).toBeVisible();
    await expect(subscribeModal.locator('[data-feed-id="dynamic"]')).toBeVisible();
    const staticFeeds = subscribeModal.locator('[data-feed-id]:not([data-feed-id="dynamic"])');
    await expect(staticFeeds).toHaveCount(6);
    await expect(staticFeeds.first()).toHaveAttribute('data-feed-id', 'wsdc-europa');
    await expect(subscribeModal.locator('[data-feed-id="wsdc-europa"]')).toContainText('Recommended');
    await expect(subscribeModal).not.toContainText('Region Hannover');
    await page.keyboard.press('Escape');
    await expect(subscribeModal).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('renders German Sugar Push homepage on /de/ with index, follow and Umami privacy copy', async ({
    page,
  }) => {
    await page.goto('/de/', { waitUntil: 'networkidle' });

    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('html')).toHaveAttribute('data-brand', 'sugarpush');
    await expect(page.locator('h1')).toContainText('You are West Coast Swing');
    await expect(page.locator('[data-hero-section="true"]')).toContainText(
      'Every floor matters – from your hometown to global events.',
    );
    await expect(page.locator('header')).toContainText(
      'West Coast Swing Events & Socials international.',
    );

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe('https://sugarpush.dance/de/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    await expect(page.locator('#impressum')).toContainText('Umami Analytics');
    await expect(page.locator('#impressum')).not.toContainText('WhatsApp-Beitritt');
    await expect(page.locator('#impressum')).toContainText('eepro.com und scoring.dance');
  });

  test('shows dismissible German language banner on / when browser prefers German', async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale: 'de-DE' });
    const page = await context.newPage();

    await page.goto('/', { waitUntil: 'networkidle' });
    const banner = page.locator('#language-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Diese Seite ist auch auf Deutsch verfügbar.');
    await expect(banner.locator('a[href="/de/"]')).toBeVisible();

    await page.locator('#language-banner-dismiss').click();
    await expect(banner).toHaveCount(0);

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#language-banner')).toHaveCount(0);
    await context.close();
  });

  test('loads planner, WSDC, and BPM subpages without errors, /veranstalter/ or /network/ links', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const route of ['/events/', '/de/events/', '/wsdc/', '/de/wsdc/', '/bpm/']) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-brand', 'sugarpush');
      await expect(page.locator('[data-brand-logo="sugarpush"]').first()).toBeVisible();
      await expect(page.locator('a[href^="/veranstalter/"]')).toHaveCount(0);
      await expect(page.locator('a[href="/network/"], a[href="/de/netzwerk/"]')).toHaveCount(0);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    }

    const distDir = path.resolve(process.cwd(), 'dist-sugarpush');
    expect(fs.existsSync(path.join(distDir, 'network', 'index.html'))).toBe(false);
    expect(fs.existsSync(path.join(distDir, 'de', 'netzwerk', 'index.html'))).toBe(false);

    // Internal stats page is now inside the protected Admin dashboard (/admin/?tab=stats)
    await page.goto('/admin/', { waitUntil: 'networkidle' });
    const adminRobots = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(adminRobots || '').toContain('noindex');

    expect(errors).toEqual([]);
  });

  test('enforces strict Cross-Domain-Canonical & sitemap invariants on dist-sugarpush/', () => {
    const distDir = path.resolve(process.cwd(), 'dist-sugarpush');
    const sitemapPath = path.join(distDir, 'sitemap.xml');
    const robotsPath = path.join(distDir, 'robots.txt');
    const headersPath = path.join(distDir, '_headers');

    // Pre-launch _headers noindex lock must be removed for Phase 3
    expect(fs.existsSync(headersPath)).toBe(false);

    // Unprotected standalone /stats/ page must not be built anymore; _redirects forwards to /admin/?tab=stats
    expect(fs.existsSync(path.join(distDir, 'stats', 'index.html'))).toBe(false);

    const robots = fs.readFileSync(robotsPath, 'utf8');
    expect(robots).toContain('Sitemap: https://sugarpush.dance/sitemap.xml');

    const sitemap = fs.readFileSync(sitemapPath, 'utf8');
    expect(sitemap).not.toContain('wcs-hannover.de');
    expect(sitemap).not.toContain('/veranstalter/');
    expect(sitemap).not.toContain('/stats/');
    expect(sitemap).not.toContain('/network/');
    expect(sitemap).not.toContain('/de/netzwerk/');

    // Ensure key subpages carry zero Hannover/Niedersachsen meta or noscript leaks
    for (const relPath of [
      'de/karte/index.html',
      'de/kalender/index.html',
      'de/events/index.html',
      'calendar/index.html',
      'map/index.html',
    ]) {
      const subHtml = fs.readFileSync(path.join(distDir, relPath), 'utf8');
      expect(subHtml, `Unexpected Hannover leak in ${relPath}`).not.toMatch(
        /hannover|niedersachsen/i,
      );
    }

    // Ensure homepage noscript snapshots do not leak Hannover local copy
    for (const homeRel of ['index.html', 'de/index.html']) {
      const homeHtml = fs.readFileSync(path.join(distDir, homeRel), 'utf8');
      expect(homeHtml).not.toContain('West Coast Swing Hannover &amp; Region');
      expect(homeHtml).not.toContain('Garbsen');
    }

    const eventsDir = path.join(distDir, 'events');
    const slugs = fs
      .readdirSync(eventsDir)
      .filter((name) => fs.existsSync(path.join(eventsDir, name, 'index.html')));

    let crossDomainCanonicalCount = 0;
    let selfCanonicalCount = 0;
    let selfCanonicalWithDeCount = 0;
    let selfCanonicalEnOnlyCount = 0;

    for (const slug of slugs) {
      const html = fs.readFileSync(path.join(eventsDir, slug, 'index.html'), 'utf8');
      const robotsMatch = html.match(/<meta name="robots" content="([^"]+)"/i);
      const canonicalMatch = html.match(/<link rel="canonical" href="([^"]+)"/i);
      const robotsMeta = robotsMatch?.[1] || '';
      const canonicalUrl = canonicalMatch?.[1] || '';

      // Critical SEO rule: NEVER combine noindex with Cross-Domain-Canonical
      expect(robotsMeta).toBe('index, follow');

      if (canonicalUrl.startsWith('https://www.wcs-hannover.de/en/events/')) {
        crossDomainCanonicalCount += 1;
        // Cross-Domain-Canonical URLs must NOT appear in sugarpush sitemap.xml
        expect(sitemap).not.toContain(`/events/${slug}/`);
      } else if (canonicalUrl.startsWith('https://sugarpush.dance/events/')) {
        selfCanonicalCount += 1;
        // Self-canonical EN URLs MUST appear in sugarpush sitemap.xml
        expect(sitemap).toContain(`https://sugarpush.dance/events/${slug}/`);
        const hasDePage = fs.existsSync(path.join(distDir, 'de', 'events', slug, 'index.html'));
        if (hasDePage) {
          selfCanonicalWithDeCount += 1;
          expect(sitemap).toContain(`https://sugarpush.dance/de/events/${slug}/`);
          expect(html).toContain('<link rel="alternate" hreflang="de"');
        } else {
          // Stufe 0: non-DACH local socials are EN-only (no dead /de/ sitemap entry or alternate tag)
          selfCanonicalEnOnlyCount += 1;
          expect(sitemap).not.toContain(`https://sugarpush.dance/de/events/${slug}/`);
          expect(html).not.toContain('<link rel="alternate" hreflang="de"');
        }
      } else {
        throw new Error(`Unexpected canonical on ${slug}: ${canonicalUrl}`);
      }
      // Sugar Push event detail pages must never carry Hannover JSON-LD branding
      expect(html).not.toContain('"West Coast Swing Hannover & Region"');
    }

    expect(crossDomainCanonicalCount).toBeGreaterThan(0);
    expect(selfCanonicalCount).toBeGreaterThan(0);
    expect(selfCanonicalWithDeCount).toBeGreaterThan(0);
    expect(selfCanonicalEnOnlyCount).toBeGreaterThan(0);
    expect(sitemap).not.toContain('https://sugarpush.dance/en/');

    // Verify all 7 OG images in dist-sugarpush/og/ match Sugar Push assets (no Hannover leak)
    const ogFiles = [
      'home.png',
      'planer.png',
      'events.png',
      'karte.png',
      'kalender.png',
      'bpm.png',
      'wsdc.png',
      'insights.png',
      'wsdc-progression.png',
      'swap-board.png',
      'ticket-swap.png',
      'partner-search.png',
    ];
    for (const file of ogFiles) {
      const builtOg = fs.readFileSync(path.join(distDir, 'og', file));
      const brandOg = fs.readFileSync(path.resolve(process.cwd(), 'public/brands/sugarpush/og', file));
      expect(builtOg.equals(brandOg)).toBe(true);
    }

    // Pinnwand-Landingpages: EN-Root + lokalisierte DE/FR/PL-Slugs, self-canonical, index,follow, in der Sitemap
    for (const pair of [
      { en: 'swap-board', de: 'pinnwand', fr: 'tableau', pl: 'tablica' },
      { en: 'ticket-swap', de: 'ticket-tausch', fr: 'revente-billets', pl: 'wymiana-biletow' },
      { en: 'partner-search', de: 'partnersuche', fr: 'recherche-partenaire', pl: 'szukaj-partnera' },
    ]) {
      const enHtml = fs.readFileSync(path.join(distDir, pair.en, 'index.html'), 'utf8');
      const deHtml = fs.readFileSync(path.join(distDir, 'de', pair.de, 'index.html'), 'utf8');
      const frHtml = fs.readFileSync(path.join(distDir, 'fr', pair.fr, 'index.html'), 'utf8');
      const plHtml = fs.readFileSync(path.join(distDir, 'pl', pair.pl, 'index.html'), 'utf8');
      expect(enHtml).toContain(`<link rel="canonical" href="https://sugarpush.dance/${pair.en}/"`);
      expect(deHtml).toContain(`<link rel="canonical" href="https://sugarpush.dance/de/${pair.de}/"`);
      expect(frHtml).toContain(`<link rel="canonical" href="https://sugarpush.dance/fr/${pair.fr}/"`);
      expect(plHtml).toContain(`<link rel="canonical" href="https://sugarpush.dance/pl/${pair.pl}/"`);
      expect(enHtml).toContain('content="index, follow"');
      expect(enHtml).not.toContain('noindex');
      expect(enHtml).not.toContain('Hannover');
      expect(sitemap).toContain(`<loc>https://sugarpush.dance/${pair.en}/</loc>`);
      expect(sitemap).toContain(`<loc>https://sugarpush.dance/de/${pair.de}/</loc>`);
      expect(sitemap).toContain(`<loc>https://sugarpush.dance/fr/${pair.fr}/</loc>`);
      expect(sitemap).toContain(`<loc>https://sugarpush.dance/pl/${pair.pl}/</loc>`);
    }

    // Verify Sugar Push 404.html has no Hannover branding leak
    const notFoundHtml = fs.readFileSync(path.join(distDir, '404.html'), 'utf8');
    expect(notFoundHtml).toContain('Sugar Push');
    expect(notFoundHtml).not.toContain('Hannover');

    // Verify redirects file is bundled for Cloudflare Pages (legacy /en/ + moved /stats/)
    const redirects = fs.readFileSync(path.join(distDir, '_redirects'), 'utf8');
    expect(redirects).toContain('/en/ / 301');
    expect(redirects).toContain('/en/* /:splat 301');
    expect(redirects).toContain('/stats/ /admin/?tab=stats 301');

    // Verify Sugar Push calendar feeds use international feeds (no Hannover region feeds or branding leak)
    const feedsDir = path.join(distDir, 'feeds');
    const expectedFeeds = [
      'wsdc-europa.ics',
      'wsdc-world.ics',
      'wsdc-dach.ics',
      'wsdc-de.ics',
      'pro-events-eu.ics',
      'socials-eu.ics',
    ];
    expect(fs.existsSync(path.join(feedsDir, 'region-termine.ics'))).toBe(false);
    expect(fs.existsSync(path.join(feedsDir, 'region-partys.ics'))).toBe(false);
    for (const file of expectedFeeds) {
      const ics = fs.readFileSync(path.join(feedsDir, file), 'utf8');
      expect(ics).toContain('PRODID:-//Sugar Push//West Coast Swing Event Calendar//EN');
      expect(ics).not.toContain('Details auf wcs-hannover.de');
      expect(ics).not.toContain('WCS Hannover – Termine (Region)');
    }
  });

  test('EventMap shows all active filtered bubbles (Regional, Pro, WSDC) inside viewport on / and /planner/', async ({
    page,
    isMobile,
  }) => {
    const assertAllPinsInsideMap = async (expectedColors: string[]) => {
      await page.waitForTimeout(300);
      const metrics = await page.evaluate(() => {
        const container = document.querySelector('#events-map-container');
        if (!container) return null;
        const box = container.getBoundingClientRect();
        const pins = [...container.querySelectorAll<HTMLElement>('.wcs-map-pin')];
        const colorCounts: Record<string, number> = {};
        let outsideCount = 0;
        const tol = 24;
        for (const pin of pins) {
          const c = pin.style.backgroundColor.toLowerCase();
          if (c) colorCounts[c] = (colorCounts[c] || 0) + 1;
          const r = pin.getBoundingClientRect();
          if (
            r.width === 0 ||
            r.left < box.left - tol ||
            r.right > box.right + tol ||
            r.top < box.top - tol ||
            r.bottom > box.bottom + tol
          ) {
            outsideCount += 1;
          }
        }
        return { total: pins.length, outsideCount, colorCounts };
      });

      expect(metrics).not.toBeNull();
      expect(metrics!.total).toBeGreaterThan(0);
      expect(metrics!.outsideCount).toBe(0);
      for (const rgb of expectedColors) {
        expect(metrics!.colorCounts[rgb] || 0).toBeGreaterThan(0);
      }
    };

    if (!isMobile) {
      await page.setViewportSize({ width: 1280, height: 800 });
    }
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    // Honest EN Global defaults: no guessed city, no DE/GB leak, neutral Area split-pill, World active
    await expect(page.locator('#planner-home-city')).toHaveAttribute('data-value', '');
    await expect(page.locator('[data-planner-pro="de"]')).toHaveCount(0);
    await expect(page.locator('[data-planner-pro="dach"]')).toHaveCount(0);
    await expect(page.locator('[data-planner-wsdc="de"]')).toHaveCount(0);
    await expect(page.locator('[data-planner-wsdc="dach"]')).toHaveCount(0);
    await expect(page.locator('[data-planner-regional="off"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-planner-pro="area"]')).toBeVisible();
    await expect(page.locator('[data-planner-wsdc="area"]')).toBeVisible();
    await expect(page.locator('[data-planner-pro="all"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-planner-wsdc="all"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-planner-regional="region"]')).toBeDisabled();

    // Open split-pill pickers to select Europe, then enable Regional = All so all 3 pin colors appear
    await page.locator('[data-planner-scope-picker="pro"]').click();
    await page.locator('[data-planner-scope-menu="pro"] [data-planner-picker-option="eu"]').click();
    await page.locator('[data-planner-scope-picker="wsdc"]').click();
    await page.locator('[data-planner-scope-menu="wsdc"] [data-planner-picker-option="eu"]').click();
    await page.locator('[data-planner-regional="all"]').click();

    if (isMobile) {
      await page.locator('#mobile-tab-map').click();
    } else {
      await page.locator('#sidebar-tab-map').click();
    }
    await expect(page.locator('#events-map-container .wcs-map-pin').first()).toBeVisible({
      timeout: 10_000,
    });
    // Pink (Party), Teal (Pro, unified across both brands), Violet (WSDC)
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    await page.locator('[data-planner-wsdc="all"]').click();
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    await page.goto('/events/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-planner-regional="all"]').click();
    await page.locator('[data-planner-scope-picker="pro"]').click();
    await page.locator('[data-planner-scope-menu="pro"] [data-planner-picker-option="eu"]').click();
    await page.locator('[data-planner-scope-picker="wsdc"]').click();
    await page.locator('[data-planner-scope-menu="wsdc"] [data-planner-picker-option="eu"]').click();
    await page.locator('#planner-tab-map').click();
    await expect(page.locator('#events-map-container .wcs-map-pin').first()).toBeVisible({
      timeout: 10_000,
    });
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    await page.locator('[data-planner-wsdc="all"]').click();
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    // Option B: Parties category must keep active Pro & WSDC (e.g. WSDC = Europe) bubbles visible
    await page.locator('[data-planner-wsdc="eu"]').click();
    await page.locator('[data-planner-category="party"]').click();
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    // Verify locale-tailored defaults & localStorage isolation across /de/, /fr/, /pl/, /
    await page.goto('/de/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#planner-pro-control [data-planner-pro="de"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#planner-wsdc-control [data-planner-wsdc="de"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-planner-scope-picker="wsdc"]').click();
    await expect(page.locator('[data-planner-scope-menu="wsdc"] [data-planner-picker-option="dach"]')).toBeVisible();
    await page.keyboard.press('Escape');

    // Picking a city on /de/ must NOT pollute /fr/, /pl/, or / EN
    await page.locator('#planner-home-city').click();
    await page.locator('#planner-home-city-search').fill('Berlin');
    await page.locator('#planner-home-city-listbox [data-option-value="berlin"]').click();
    await expect(page.locator('#planner-home-city')).toHaveAttribute('data-value', 'berlin');

    await page.goto('/fr/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#planner-home-city')).toHaveAttribute('data-value', '');
    await expect(page.locator('#planner-pro-control [data-planner-pro="country:FR"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#planner-wsdc-control [data-planner-wsdc="country:FR"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-planner-scope-picker="wsdc"]').click();
    await expect(page.locator('[data-planner-scope-menu="wsdc"] [data-planner-picker-option="fr-zone"]')).toBeVisible();

    await page.goto('/pl/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#planner-home-city')).toHaveAttribute('data-value', '');
    await expect(page.locator('#planner-pro-control [data-planner-pro="country:PL"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#planner-wsdc-control [data-planner-wsdc="country:PL"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-planner-scope-picker="wsdc"]').click();
    await expect(page.locator('[data-planner-scope-menu="wsdc"] [data-planner-picker-option="pl-neighbors"]')).toBeVisible();

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#planner-home-city')).toHaveAttribute('data-value', '');
  });

  test('keeps localized links and UI copy after Preact hydration on FR and PL routes', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const cases = [
      {
        locale: 'pl',
        home: '/pl/',
        pros: '/pl/pros/',
        prosHeading: 'Radar Pros i instruktorów',
        bpm: '/pl/bpm/',
        bpmHeading: 'Licznik BPM West Coast Swing',
        bpmReady: 'Gotowy do pomiaru',
        bpmReset: 'Resetuj',
        forOrgs: '/pl/dla-organizatorow/',
        mockupMidnight: 'Bilety i lista rezerwowa',
        mockupRiver: 'Zarezerwuj swój weekendowy pass',
        fullscreenLabel: 'Pełny ekran',
        mapFooter: 'Kliknij znacznik',
      },
      {
        locale: 'fr',
        home: '/fr/',
        pros: '/fr/pros/',
        prosHeading: 'Radar Pros & Enseignants',
        bpm: '/fr/bpm/',
        bpmHeading: 'Compteur BPM West Coast Swing',
        bpmReady: 'Prêt à mesurer',
        bpmReset: 'Réinitialiser',
        forOrgs: '/fr/pour-les-organisateurs/',
        mockupMidnight: 'Billets & liste d’attente',
        mockupRiver: 'Réservez votre pass week-end',
        fullscreenLabel: 'Plein écran',
        mapFooter: 'Cliquez sur un repère',
      },
    ] as const;

    for (const c of cases) {
      // 1. Homepage: post-hydration Pro links + Calendar & Map labels
      await page.goto(c.home, { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('lang', c.locale);

      const heroProHref = await page.locator('#open-pro-radar-hero').first().getAttribute('href');
      if (heroProHref) {
        expect(heroProHref, `Hero Pro link leaked on ${c.home}`).toMatch(
          new RegExp(`^/${c.locale}/pros/`),
        );
      }

      const cardProHrefs = await page
        .locator('[data-event-trainers="true"] a[href*="/pros/"], [data-hero-trainers-preview="true"] a[href*="/pros/"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''));
      for (const href of cardProHrefs) {
        expect(href, `Hydrated Pro link leaked on ${c.home}`).toMatch(
          new RegExp(`^/${c.locale}/pros/`),
        );
      }

      // Verify hydrated event detail links stay in the active language whenever a localized page exists
      const distDir = path.resolve(process.cwd(), 'dist-sugarpush');
      const cardEventHrefs = await page
        .locator('main a[href^="/events/"]')
        .evaluateAll((els) => els.slice(0, 40).map((el) => el.getAttribute('href') || ''));
      for (const href of cardEventHrefs) {
        const cleanSlug = href.replace(/^\/events\/|\/$/g, '');
        if (!cleanSlug || cleanSlug.includes('/')) continue;
        const localizedExists = fs.existsSync(
          path.join(distDir, c.locale, 'events', cleanSlug, 'index.html'),
        );
        expect(
          localizedExists,
          `Hydrated event link leaked to EN on ${c.home}: ${href} (/${c.locale}${href} exists!)`,
        ).toBe(false);
      }

      const homeText = await page.locator('main').innerText();
      expect(homeText).not.toContain('Click any day for details');
      expect(homeText).not.toContain('Click pins for details & directions');
      expect(homeText).not.toContain('locations in view');
      expect(homeText).not.toContain('events found');
      expect(homeText).not.toContain('Loading...');
      expect(homeText).not.toContain('Updated:');
      expect(homeText).not.toContain('♪ Open social');
      expect(homeText).not.toContain('♪ incl. social');

      // Check event-card category badges don't leak English "Class"
      const cardBadgeTexts = await page
        .locator('article span[style*="background-color"]')
        .evaluateAll((els) => els.slice(0, 30).map((el) => (el.textContent || '').trim()));
      expect(cardBadgeTexts).not.toContain('Class');

      // Check Timeline view month names & fullscreen Calendar stacking over .timeline-sticky-bar
      const timelineContainer = page.locator('#wsdc-pro-timeline');
      if (await timelineContainer.isVisible().catch(() => false)) {
        await expect(timelineContainer).toBeVisible({ timeout: 10_000 });
        const timelineHeadings = await page
          .locator('#wsdc-pro-timeline [id^="timeline-heading-"]')
          .allInnerTexts();
        const timelineHeadingText = timelineHeadings.join(' ');
        for (const enMonth of ['January', 'February', 'March', 'May', 'October', 'December']) {
          expect(timelineHeadingText, `English month "${enMonth}" leaked in timeline on ${c.home}`).not.toMatch(
            new RegExp(`\\b${enMonth}\\b`),
          );
        }

        const calExpandBtn = page.locator('#calendar-expand-btn').first();
        if (await calExpandBtn.isVisible().catch(() => false)) {
          await calExpandBtn.click();
          await expect(page.locator('#monatskalender.wcs-calendar-card-expanded')).toBeVisible({
            timeout: 5_000,
          });
          const stacking = await page.evaluate(() => {
            const cal = document.querySelector('#monatskalender.wcs-calendar-card-expanded');
            const sticky = cal?.closest('.lg\\:sticky');
            const timelineBar = document.querySelector('.timeline-sticky-bar');
            return {
              stickyZ: sticky ? Number(getComputedStyle(sticky).zIndex) || 0 : 0,
              timelineZ: timelineBar ? Number(getComputedStyle(timelineBar).zIndex) || 0 : 0,
            };
          });
          expect(stacking.stickyZ).toBeGreaterThan(stacking.timelineZ);
          await page.keyboard.press('Escape');
        }
      }

      const mapTab = page.locator('#mobile-tab-map, #sidebar-tab-map').first();
      if (await mapTab.isVisible().catch(() => false)) {
        await mapTab.click();
        await expect(page.locator('#events-map-wrapper')).toBeVisible({ timeout: 10_000 });
      }
      const mapFooterText = await page.locator('#events-map-wrapper ~ div').first().innerText();
      expect(mapFooterText).toContain(c.mapFooter);
      expect(await page.locator('#map-expand-btn').innerText()).toContain(c.fullscreenLabel);

      // 2. Pro Radar landing page
      await page.goto(c.pros, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toContainText(c.prosHeading);
      const prosText = await page.locator('main').innerText();
      expect(prosText).not.toContain('Pro & Teacher Radar');
      expect(prosText).not.toContain('Search by pro, couple, or city');
      expect(prosText).not.toContain('Most events');

      const proCardHrefs = await page
        .locator('main a[href*="/pros/"]')
        .evaluateAll((els) => els.slice(0, 15).map((el) => el.getAttribute('href') || ''));
      expect(proCardHrefs.length).toBeGreaterThan(0);
      for (const href of proCardHrefs) {
        expect(href, `Pro card link leaked on ${c.pros}`).toMatch(
          new RegExp(`^/${c.locale}/pros/`),
        );
      }

      // 3. BPM Counter page
      await page.goto(c.bpm, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toContainText(c.bpmHeading);
      await expect(page.locator('#bpm-groove-badge')).toContainText(c.bpmReady);
      await expect(page.locator('#bpm-reset-btn')).toContainText(c.bpmReset);
      const bpmText = await page.locator('main').innerText();
      expect(bpmText).not.toContain('Tap here to the beat');
      expect(bpmText).not.toContain('Ready to measure');

      // 4. For Organizers: EmbedBuilder + BoardEventCombobox + website mockups
      await page.goto(c.forOrgs, { waitUntil: 'networkidle' });
      const orgsText = await page.locator('main').innerText();
      expect(orgsText).toContain(c.mockupMidnight);
      expect(orgsText).toContain(c.mockupRiver);
      expect(orgsText).not.toContain('Tickets & Waitlist');
      expect(orgsText).not.toContain('Secure your weekend pass');
      expect(orgsText).not.toContain('Select your event');
      expect(orgsText).not.toContain('Build your integration');
      expect(orgsText).not.toContain('Choose a format');
      expect(orgsText).not.toContain('Search your event');

      // 5. Local event detail page: switcher only links to actually generated language files (no 404s)
      const distDir2 = path.resolve(process.cwd(), 'dist-sugarpush');
      const localEventsDir = path.join(distDir2, c.locale, 'events');
      const firstLocalSlug = fs
        .readdirSync(localEventsDir, { withFileTypes: true })
        .find((d) => d.isDirectory() && (d.name.startsWith('202') || d.name.startsWith('laufend-')))
        ?.name;
      if (firstLocalSlug) {
        await page.goto(`/${c.locale}/events/${firstLocalSlug}/`, { waitUntil: 'networkidle' });
        const switcherHrefs = await page
          .locator('#lang-switcher a[href]')
          .evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''));
        expect(switcherHrefs.length).toBeGreaterThan(0);
        for (const rawHref of switcherHrefs) {
          const pathname = new URL(rawHref, 'https://sugarpush.dance').pathname;
          const targetFile = path.join(distDir2, pathname.replace(/^\/+/, ''), 'index.html');
          expect(
            fs.existsSync(targetFile),
            `Broken lang-switcher link on /${c.locale}/events/${firstLocalSlug}/ → ${pathname}`,
          ).toBe(true);
        }
      }
    }

    // 6. Non-Hannover (Kraków) EN fallback event page: related cards must stay local, no ~ km, no //about/
    const enEventsDir = path.resolve(process.cwd(), 'dist-sugarpush', 'events');
    const krakowPartySlug = fs
      .readdirSync(enEventsDir, { withFileTypes: true })
      .find((d) => d.isDirectory() && d.name.includes('krakow') && d.name.includes('swing-sparkle'))
      ?.name;
    expect(krakowPartySlug, 'Expected a Kraków party detail page in dist-sugarpush/events/').toBeTruthy();
    if (krakowPartySlug) {
      const krakowHtml = fs.readFileSync(
        path.join(enEventsDir, krakowPartySlug, 'index.html'),
        'utf8',
      );
      expect(krakowHtml).not.toContain('href="//about/"');
      await page.goto(`/events/${krakowPartySlug}/`, { waitUntil: 'networkidle' });
      await expect(page.locator('#related-heading')).toContainText('Kraków');
      const relatedText = await page.locator('.related-grid').innerText();
      expect(relatedText).not.toContain('Braunschweig');
      expect(relatedText).not.toContain('Hannover');
      expect(relatedText).not.toContain('Paderborn');
      const regionPillText = await page.locator('.region-pill').first().innerText();
      expect(regionPillText).not.toContain('~');
    }

    // 7. Regression: DE homepage filtered to Kraków (remapped distanceKm=0!) must still link
    //    Polish non-WSDC events to EN fallback /events/<slug>/ (never broken /de/events/<slug>/ 404).
    const distDirSugarPush = path.resolve(process.cwd(), 'dist-sugarpush');
    await page.goto('/de/?cats=all&home=krakow&reg=local&q=Krak%C3%B3w', { waitUntil: 'networkidle' });
    const krakowCardHrefs = await page
      .locator('article a[href*="/events/"]')
      .evaluateAll((els) =>
        [...new Set(els.map((el) => el.getAttribute('href') || '').filter(Boolean))],
      );
    expect(krakowCardHrefs.length).toBeGreaterThan(0);
    for (const href of krakowCardHrefs) {
      if (/^https?:\/\//i.test(href)) continue;
      const pathname = href.split('#')[0].split('?')[0];
      const targetFile = path.join(distDirSugarPush, pathname.replace(/^\/+/, ''), 'index.html');
      expect(
        fs.existsSync(targetFile),
        `Broken event card link on DE Kraków filter: ${href}`,
      ).toBe(true);
    }
    const enFallbackHref = krakowCardHrefs.find(
      (h) => h.startsWith('/events/') && h.includes('krakow'),
    );
    expect(enFallbackHref, 'Expected at least one Kraków EN fallback link (/events/...krakow...) on DE filter').toBeTruthy();
    if (enFallbackHref) {
      const resp = await page.goto(enFallbackHref, { waitUntil: 'networkidle' });
      expect(resp?.status(), `Expected HTTP 200 for ${enFallbackHref}`).toBe(200);
    }

    expect(errors).toEqual([]);
  });

  test('renders unified 2x2 hero cards with category reach and 3 visible CTAs across EN, DE, FR, PL and mobile', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // 1. Global EN (`/`)
    await page.goto('/', { waitUntil: 'networkidle' });
    const enGrid = page.locator('[data-hero-ab-grid="true"]');
    await expect(enGrid).toBeVisible();
    await expect(enGrid.locator('[data-hero-ab-card]')).toHaveCount(4);

    for (const id of ['classes', 'socials', 'pro', 'wsdc']) {
      const card = enGrid.locator(`[data-hero-ab-card="${id}"]`);
      await expect(card).toBeVisible();
      await expect(card).toContainText(/in \d+ cit(y|ies) · \d+ countr(y|ies)/);
      await expect(card.locator(`[data-hero-ab-card-secondary="${id}"]`)).toBeVisible();
      await expect(card.locator(`[data-hero-ab-card-tertiary="${id}"]`)).toBeVisible();
    }
    await expect(enGrid).not.toContainText('DE, FR, US');
    await expect(enGrid.locator('[data-hero-ab-card="classes"]')).toContainText('Near me →');
    await expect(enGrid.locator('[data-hero-ab-card="classes"]')).toContainText('50 km');
    await expect(enGrid.locator('[data-hero-ab-card="classes"]')).toContainText('All');
    await expect(enGrid.locator('[data-hero-ab-card="socials"]')).toContainText('In my region');
    await expect(enGrid.locator('[data-hero-ab-card="pro"]')).toContainText('Explore →');
    await expect(enGrid.locator('[data-hero-ab-card="pro"]')).toContainText('In my country');
    await expect(enGrid.locator('[data-hero-ab-card="pro"]')).toContainText('My continent');
    await expect(enGrid.locator('[data-hero-ab-card="wsdc"]')).toContainText('In my country');
    await expect(enGrid.locator('[data-hero-ab-card="wsdc"]')).toContainText('My continent');

    // Clicking `All` on Socials filters to party + regionalScope=all
    await enGrid.locator('[data-hero-ab-card-tertiary="socials"]').click();
    await page.waitForFunction(() => {
      const params = new URLSearchParams(window.location.search);
      return params.get('cats') === 'party' && params.get('reg') === 'all';
    });

    // Regression: clicking continent pill (e.g. Asia) and then Socials -> "In my region"
    // must reset `country` (and stale `club`/`q`) instead of keeping `continent:as`
    await page.evaluate(() => {
      window.localStorage.setItem('wcs-home-city-v1:en', 'hannover');
    });
    const asiaPill = page.locator('[data-hero-pill="as"]');
    if ((await asiaPill.count()) > 0) {
      await asiaPill.click();
      await page.waitForFunction(() => {
        const params = new URLSearchParams(window.location.search);
        return params.get('country') === 'continent:as';
      });
      await enGrid.locator('[data-hero-ab-card-secondary="socials"]').click();
      await page.waitForFunction(() => {
        const params = new URLSearchParams(window.location.search);
        return (
          params.get('cats') === 'party' &&
          params.get('reg') === 'region' &&
          !params.get('country')
        );
      });
    }

    // Stale `club`, `q`, and `country` must also be cleared by hero card buttons
    await page.goto('/?country=continent%3Aas&club=StaleClub&q=StaleQuery', { waitUntil: 'networkidle' });
    await enGrid.locator('[data-hero-ab-card-secondary="socials"]').click();
    await page.waitForFunction(() => {
      const params = new URLSearchParams(window.location.search);
      return (
        params.get('cats') === 'party' &&
        params.get('reg') === 'region' &&
        !params.get('country') &&
        !params.get('club') &&
        !params.get('q')
      );
    });

    // 2. Mobile 390px: all 4 tertiary links remain visible with no horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const mobileGrid = page.locator('[data-hero-ab-grid="true"]');
    await expect(mobileGrid.locator('[data-hero-ab-card-tertiary]')).toHaveCount(4);
    for (const id of ['classes', 'socials', 'pro', 'wsdc']) {
      await expect(mobileGrid.locator(`[data-hero-ab-card-tertiary="${id}"]`)).toBeVisible();
    }
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(mobileOverflow).toBe(false);

    // 3. Desktop DE (`/de/`)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/de/', { waitUntil: 'networkidle' });
    const deGrid = page.locator('[data-hero-ab-grid="true"]');
    await expect(deGrid.locator('[data-hero-ab-card]')).toHaveCount(4);
    await expect(deGrid.locator('[data-hero-ab-card="classes"]')).toContainText('Reguläre Kurse');
    await expect(deGrid.locator('[data-hero-ab-card="classes"]')).toContainText(/in \d+ (Stadt|Städten)/);
    await expect(deGrid.locator('[data-hero-ab-card="socials"]')).toContainText('Socials & Partys');
    await expect(deGrid.locator('[data-hero-ab-card="socials"]')).toContainText(/in \d+ (Stadt|Städten)/);
    await expect(deGrid.locator('[data-hero-ab-card="pro"]')).toContainText('Pro-Events & Workshops');
    await expect(deGrid.locator('[data-hero-ab-card="pro"]')).toContainText(/\d+ weltweit/);
    await expect(deGrid.locator('[data-hero-ab-card="wsdc"]')).toContainText('WSDC Festivals');
    await expect(deGrid.locator('[data-hero-ab-card="wsdc"]')).not.toContainText('WSDC in DE ·');
    await expect(deGrid.locator('[data-hero-ab-card="wsdc"]')).toContainText(/\d+ weltweit/);
    await expect(deGrid.locator('[data-hero-ab-card-tertiary]')).toHaveCount(4);

    // 4. Desktop FR (`/fr/`)
    await page.goto('/fr/', { waitUntil: 'networkidle' });
    const frGrid = page.locator('[data-hero-ab-grid="true"]');
    await expect(frGrid.locator('[data-hero-ab-card]')).toHaveCount(4);
    await expect(frGrid.locator('[data-hero-ab-card="classes"]')).toContainText(/dans \d+ (ville|villes)/);
    await expect(frGrid.locator('[data-hero-ab-card="socials"]')).toContainText(/dans \d+ (ville|villes)/);
    await expect(frGrid.locator('[data-hero-ab-card="pro"]')).toContainText('Stages Pro & Workshops');
    await expect(frGrid.locator('[data-hero-ab-card="pro"]')).toContainText(/\d+ monde/);
    await expect(frGrid.locator('[data-hero-ab-card="wsdc"]')).toContainText('Festivals WSDC');
    await expect(frGrid.locator('[data-hero-ab-card="wsdc"]')).toContainText(/\d+ monde/);
    await expect(frGrid.locator('[data-hero-ab-card-tertiary]')).toHaveCount(4);

    // 5. Desktop PL (`/pl/`)
    await page.goto('/pl/', { waitUntil: 'networkidle' });
    const plGrid = page.locator('[data-hero-ab-grid="true"]');
    await expect(plGrid.locator('[data-hero-ab-card]')).toHaveCount(4);
    await expect(plGrid.locator('[data-hero-ab-card="classes"]')).toContainText('Kursy regularne');
    await expect(plGrid.locator('[data-hero-ab-card="classes"]')).toContainText(/w \d+ (mieście|miastach)/);
    await expect(plGrid.locator('[data-hero-ab-card="socials"]')).toContainText(/w \d+ (mieście|miastach)/);
    await expect(plGrid.locator('[data-hero-ab-card="workshops"]')).toContainText('Warsztaty i Pro');
    await expect(plGrid.locator('[data-hero-ab-card="workshops"]')).toContainText(/\d+ na świecie/);
    await expect(plGrid.locator('[data-hero-ab-card="wsdc"]')).toContainText('Festiwale WSDC');
    await expect(plGrid.locator('[data-hero-ab-card="wsdc"]')).toContainText(/\d+ na świecie/);
    await expect(plGrid.locator('[data-hero-ab-card-tertiary]')).toHaveCount(4);

    expect(errors).toEqual([]);
  });

  test('shows active role filter indicator and one-click reset in WSDC competition history', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/pros/igor-pitangui/', { waitUntil: 'networkidle' });
    const wsdcSection = page.locator('[data-pro-wsdc-section="true"]');
    await expect(wsdcSection).toBeVisible();

    const details = wsdcSection.locator('[data-wsdc-history-details="true"]');
    const summary = details.locator('summary');
    await expect(details).toBeVisible();

    // Initially unfiltered ("All")
    await expect(wsdcSection.locator('[data-wsdc-history-role-pill]')).toHaveCount(0);
    await expect(wsdcSection.locator('[data-wsdc-history-filter-bar]')).toHaveCount(0);
    const initialSummaryText = (await summary.innerText()).trim();
    const totalMatch = initialSummaryText.match(/(\d+)\s+results?/);
    expect(totalMatch, `Expected result count in summary: "${initialSummaryText}"`).toBeTruthy();
    const total = Number(totalMatch![1]);
    expect(total).toBeGreaterThan(10);

    // Filter to Follower
    await wsdcSection.locator('[data-wsdc-role-toggle="F"]').click();
    await expect(wsdcSection.locator('[data-wsdc-history-role-pill="F"]')).toBeVisible();
    await expect(wsdcSection.locator('[data-wsdc-history-role-pill="F"]')).toHaveText('Follower');
    await expect(summary).toContainText(new RegExp(`\\(\\d+ of ${total} results\\)`));

    // Expand details and verify filter bar + reset + expand button label
    await summary.click();
    const filterBar = wsdcSection.locator('[data-wsdc-history-filter-bar="true"]');
    await expect(filterBar).toBeVisible();
    await expect(filterBar).toContainText('Role filter active: Follower');
    const resetBtn = wsdcSection.locator('[data-wsdc-history-reset-role="true"]');
    await expect(resetBtn).toContainText(`Show all ${total}`);

    const expandBtn = details.getByRole('button', { name: /Follower results/ });
    if ((await expandBtn.count()) > 0) {
      await expect(expandBtn).toBeVisible();
    }

    // One-click reset restores full history view
    await resetBtn.click();
    await expect(wsdcSection.locator('[data-wsdc-history-role-pill]')).toHaveCount(0);
    await expect(wsdcSection.locator('[data-wsdc-history-filter-bar]')).toHaveCount(0);
    await expect(summary).toContainText(`(${total} results)`);

    // Verify DE locale phrasing
    await page.goto('/de/pros/igor-pitangui/', { waitUntil: 'networkidle' });
    const deSection = page.locator('[data-pro-wsdc-section="true"]');
    await expect(deSection).toBeVisible();
    await deSection.locator('[data-wsdc-role-toggle="F"]').click();
    await expect(deSection.locator('[data-wsdc-history-role-pill="F"]')).toBeVisible();
    await expect(
      deSection.locator('[data-wsdc-history-details="true"] summary'),
    ).toContainText(/\(\d+ von \d+ Ergebnissen\)/);

    expect(errors).toEqual([]);
  });

  test('renders Pro YouTube highlights with duration and zero external requests before click (YT-E2)', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const blockedExternalRequests: string[] = [];
    await page.route('**/*', async (route) => {
      const reqUrl = route.request().url();
      if (/^https?:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com|googleapis\.com|ytimg\.com)\//i.test(reqUrl)) {
        blockedExternalRequests.push(reqUrl);
        await route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>stub</body></html>' });
        return;
      }
      if (reqUrl.includes('/data/pro-profiles.json')) {
        const response = await route.fetch();
        const json = await response.json();
        const target = json.profiles?.['igor-pitangui'];
        if (target) {
          target.videoHighlights = [
            {
              title: 'Igor Pitangui - Test Showcase',
              url: 'https://www.youtube.com/watch?v=AEkfGi4Sevw',
              year: '2026',
              kind: 'recent',
              duration: '3:24',
            },
          ];
        }
        await route.fulfill({ response, json });
        return;
      }
      await route.continue();
    });

    await page.goto('/pros/igor-pitangui/', { waitUntil: 'networkidle' });
    const card = page.locator('[data-youtube-two-click]').first();
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('data-youtube-two-click', 'idle');
    await expect(card).toContainText('Recent · 2026 · 3:24');
    expect(blockedExternalRequests).toEqual([]);

    // Clicking loads youtube-nocookie iframe lazily
    await card.locator('button').click();
    await expect(card).toHaveAttribute('data-youtube-two-click', 'loaded');
    await expect(card.locator('iframe')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/AEkfGi4Sevw?autoplay=1&rel=0',
    );

    // Verify DE locale label
    blockedExternalRequests.length = 0;
    await page.goto('/de/pros/igor-pitangui/', { waitUntil: 'networkidle' });
    const deCard = page.locator('[data-youtube-two-click]').first();
    await expect(deCard).toBeVisible();
    await expect(deCard).toHaveAttribute('data-youtube-two-click', 'idle');
    await expect(deCard).toContainText('Neu · 2026 · 3:24');
    expect(blockedExternalRequests).toEqual([]);

    expect(errors).toEqual([]);
  });

  test('renders WCS Data Insights hub and Data Story #1 (/insights/wsdc-progression/) with charts, cross-links, and 4-locale sitemap', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Verify footer link on homepage
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('#footer-tools-links a[href="/insights/"]')).toBeVisible();

    // Verify contextual cross-links on /pros/ and /wsdc/
    await page.goto('/pros/', { waitUntil: 'networkidle' });
    await expect(page.locator('a[data-insights-link="pros"]')).toHaveAttribute(
      'href',
      '/insights/wsdc-progression/',
    );
    await page.goto('/wsdc/', { waitUntil: 'networkidle' });
    await expect(page.locator('a[data-insights-link="wsdc"]')).toHaveAttribute(
      'href',
      '/insights/wsdc-progression/',
    );

    // Hub pages (EN/DE)
    for (const [route, expectedLang, expectedCanonical] of [
      ['/insights/', 'en', 'https://sugarpush.dance/insights/'],
      ['/de/insights/', 'de', 'https://sugarpush.dance/de/insights/'],
    ] as const) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('lang', expectedLang);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', expectedCanonical);
      await expect(page.locator('h1')).toHaveCount(1);
    }

    // Data Story #1 (EN/DE/FR/PL)
    for (const [route, expectedLang, expectedCanonical] of [
      ['/insights/wsdc-progression/', 'en', 'https://sugarpush.dance/insights/wsdc-progression/'],
      ['/de/insights/wsdc-progression/', 'de', 'https://sugarpush.dance/de/insights/wsdc-progression/'],
      ['/fr/insights/wsdc-progression/', 'fr', 'https://sugarpush.dance/fr/insights/wsdc-progression/'],
      ['/pl/insights/wsdc-progression/', 'pl', 'https://sugarpush.dance/pl/insights/wsdc-progression/'],
    ] as const) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('lang', expectedLang);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', expectedCanonical);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('#milestones svg').first()).toBeVisible();
      await expect(page.locator('#covid-impact svg').first()).toBeVisible();
      await expect(page.locator('#methodology')).toBeVisible();
    }

    // Sitemap contains all 8 localized URLs
    const sitemap = fs.readFileSync(
      path.resolve(process.cwd(), 'dist-sugarpush', 'sitemap.xml'),
      'utf8',
    );
    for (const loc of [
      'https://sugarpush.dance/insights/',
      'https://sugarpush.dance/de/insights/',
      'https://sugarpush.dance/fr/insights/',
      'https://sugarpush.dance/pl/insights/',
      'https://sugarpush.dance/insights/wsdc-progression/',
      'https://sugarpush.dance/de/insights/wsdc-progression/',
      'https://sugarpush.dance/fr/insights/wsdc-progression/',
      'https://sugarpush.dance/pl/insights/wsdc-progression/',
    ]) {
      expect(sitemap).toContain(`<loc>${loc}</loc>`);
    }

    // Ensure Hannover build stays clean (no insights folder)
    const hannoverInsights = path.resolve(process.cwd(), 'dist', 'insights');
    expect(fs.existsSync(hannoverInsights)).toBe(false);

    expect(errors).toEqual([]);
  });

  test('Mobile header shows Globe language switcher instead of BPM counter', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const langTrigger = page.locator('#lang-switcher-trigger');
    const bpmHeaderBtn = page.locator('#open-bpm-modal-nav');

    await expect(langTrigger).toBeVisible();
    await expect(bpmHeaderBtn).toBeHidden();

    // No horizontal overflow caused by mobile header
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasOverflow).toBe(false);

    // Dropdown opens with all 4 languages
    await langTrigger.click();
    const langMenu = page.locator('#lang-switcher [role="menu"]');
    await expect(langMenu).toBeVisible();
    await expect(langMenu.locator('[role="menuitem"]')).toHaveCount(4);
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(langMenu).toHaveCount(0, { timeout: 500 });
    }).toPass({ timeout: 5000 });

    // BPM stays reachable via mobile menu (and no duplicate lang block inside drawer)
    await page.locator('#mobile-menu-btn').click();
    await expect(page.locator('#open-bpm-modal-mobile')).toBeVisible();
    await expect(page.locator('#mobile-menu a[hreflang]')).toHaveCount(0);

    // Desktop retains both BPM and Globe language switcher
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(bpmHeaderBtn).toBeVisible();
    await expect(langTrigger).toBeVisible();
  });
});
