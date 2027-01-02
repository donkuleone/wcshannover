import { expect, test } from '@playwright/test';

test.describe('WCS Hannover v2 – Automatisierte Regressionsprüfung (GEMINI.md)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://cloud.umami.is/**', (route) => route.abort());
  });

  test('lädt fehlerfrei, Soft-Navy-Hellmodus aktiv, kein horizontaler Überlauf', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen')).toBeVisible();
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10_000 });

    // Kein horizontaler Überlauf (kritisch besonders auf 375px Smartphones)
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // Soft-Navy-Hellmodus (kein grelles #ffffff auf dem Body!)
    const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bodyBg).not.toBe('rgb(255, 255, 255)');
    expect(bodyBg).toBe('rgb(226, 232, 243)'); // #e2e8f3 = wcsNavy-100

    expect(pageErrors).toEqual([]);
  });

  test('Dark-Mode-Umschalter speichert wcs-theme in localStorage', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('#theme-toggle-btn').click();

    await expect(page.locator('html')).toHaveClass(/dark/);
    const stored = await page.evaluate(() => localStorage.getItem('wcs-theme'));
    expect(stored).toBe('dark');

    // Nach Reload bleibt Dark Mode aktiv
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('Navigation, Impressum (§ 5 DDG) und Tabu-Liste (GEMINI.md) stimmen exakt', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Exakte Reihenfolge der Navigation im Footer (immer sichtbar auf Mobil & Desktop)
    const footerNavLabels = await page.locator('footer nav a').allTextContents();
    expect(footerNavLabels.map((t) => t.trim())).toEqual([
      'Veranstaltungen',
      'Geschichte',
      'Impressum & Kontakt',
      'Shop',
    ]);

    // Exaktes Impressum (ohne „h“ in Kulemann!)
    const impressumText = await page.locator('#impressum').innerText();
    expect(impressumText).toContain('Rolf Kulemann');
    expect(impressumText).toContain('Passweg 3');
    expect(impressumText).toContain('30659 Hannover');
    expect(impressumText).not.toContain('Kuhlemann');
    expect(impressumText).not.toContain('scoring.dance');

    // Tabu-Prüfungen
    const bodyHtml = await page.content();
    expect(bodyHtml).not.toContain('chat.whatsapp.com'); // Tabu #8: kein öffentlicher WhatsApp-Link
    expect(bodyHtml).not.toContain('FAQPage'); // Tabu #1: kein Einsteiger-FAQ
    await expect(page.locator('#hannover')).toHaveCount(0); // Tabu #2: kein #hannover Bereich
    expect(bodyHtml).not.toContain('Tanzlevel'); // Tabu #4: kein Tanzlevel-Filter

    // 2-Klick-Spotify: initial KEIN Spotify-Iframe geladen
    await expect(page.locator('#spotify-consent-box')).toBeVisible();
    await expect(page.locator('#spotify-embed-iframe')).toHaveCount(0);
  });

  test('WSDC-Modus, URL-State Deep-Link & Filter funktionieren', async ({ page }) => {
    await page.goto('/?wsdc=only&region=dach&radius=500', { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('#planner-regional-control [data-planner-regional="off"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.locator('#planner-wsdc-control [data-planner-wsdc="dach"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible();

    // WSDC-Events zeigen einzelnes violettes ★ WSDC Badge
    await expect(page.locator('#veranstaltungen article').first()).toContainText('★ WSDC');

    // Umschalten auf Aus aktualisiert die URL
    await page.locator('#planner-wsdc-control [data-planner-wsdc="off"]').click();
    await expect(
      page.locator('#planner-wsdc-control [data-planner-wsdc="off"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/wsdc=off/);
  });

  test('Event-Karte rendert Pins & Vollbild-Modus schließt mit Escape', async ({ page, isMobile }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    if (isMobile) {
      await page.locator('#mobile-tab-map').click();
    }

    await expect(page.locator('#events-map-container.leaflet-container')).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.locator('#events-map-container .wcs-map-pin').first()).toBeVisible({
      timeout: 10_000,
    });

    // Vollbild-Button klar erkennbar beschriftet (Icon + "Vollbild"), Vollbild öffnen & räumliche Trennung prüfen
    const mapExpandBtn = page.locator('#map-expand-btn');
    await expect(mapExpandBtn).toContainText('Vollbild');
    await expect(mapExpandBtn.locator('svg')).toBeVisible();
    await mapExpandBtn.click();
    await expect(page.locator('#event-karte')).toHaveClass(/wcs-map-card-expanded/);
    const mapCloseBox = await mapExpandBtn.boundingBox();
    const mapControlsBox = await page.locator('#map-fullscreen-controls').boundingBox();
    expect(mapCloseBox).not.toBeNull();
    expect(mapControlsBox).not.toBeNull();
    expect(mapControlsBox!.y).toBeGreaterThanOrEqual(mapCloseBox!.y + mapCloseBox!.height);

    // Schließen per Button: Leaflet-Container & Clipping müssen intakt bleiben (keine ausbrechenden Pins)
    await page.locator('#map-expand-btn').click();
    await expect(page.locator('#event-karte')).not.toHaveClass(/wcs-map-card-expanded/);
    await expect(page.locator('#events-map-container')).toHaveClass(/leaflet-container/);
    const mapContainerStyle = await page.locator('#events-map-container').evaluate((el) => {
      const s = getComputedStyle(el);
      return { overflow: s.overflow, position: s.position };
    });
    expect(mapContainerStyle).toEqual({ overflow: 'hidden', position: 'relative' });

    // Vollbild erneut öffnen & mit Escape schließen
    await page.locator('#map-expand-btn').click();
    await expect(page.locator('#event-karte')).toHaveClass(/wcs-map-card-expanded/);
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(page.locator('#event-karte')).not.toHaveClass(/wcs-map-card-expanded/, {
        timeout: 500,
      });
    }).toPass({ timeout: 5000 });
    await expect(page.locator('#events-map-container')).toHaveClass(/leaflet-container/);
  });

  test('Kalender-Menü, BPM-Zähler & Event-Meldeformular (ohne WSDC-Auswahl) funktionieren', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible();

    // HannoverHeroNextUp (Option 1): 2×2 Live-Karten links + entschlackte Regionale Highlights (Top 3 mit Tabs) rechts
    await expect(page.locator('[data-hero-door="party"]')).toBeVisible();
    await expect(page.locator('[data-hero-door="kurs"]')).toBeVisible();
    await expect(page.locator('[data-hero-door="workshop"]')).toBeVisible();
    await expect(page.locator('[data-hero-door="wsdc"]')).toBeVisible();

    const highlightsCard = page.locator('[data-hero-highlights-card="true"]');
    await expect(highlightsCard).toBeVisible();
    const firstRow = highlightsCard.locator('[data-hero-highlight-row="true"]').first();
    await expect(firstRow).toBeVisible();
    await expect(firstRow.locator('a').first()).toHaveAttribute('href', /^(\/events\/.+\/|#veranstaltungen)$/);

    // Tabs in den Regionalen Highlights lassen sich umschalten
    const wsdcTab = highlightsCard.locator('[data-hero-highlight-tab="wsdc"]');
    await wsdcTab.click();
    await expect(wsdcTab).toHaveAttribute('aria-selected', 'true');
    await expect(highlightsCard.locator('[data-hero-highlight-row="true"]').first()).toBeVisible();
    await highlightsCard.locator('[data-hero-highlight-tab="party"]').click();

    // Zum Kalender Menü öffnen, per zweitem Klick wieder schließen & per Escape schließen
    const firstCalBtn = page.locator('#veranstaltungen .calendar-menu-btn').first();
    await firstCalBtn.click();
    await expect(page.locator('#calendar-export-menu')).toBeVisible();
    await expect(page.locator('#calendar-export-menu')).toContainText('Apple Kalender (.ics)');
    await expect(page.locator('#calendar-export-menu')).toContainText('Google Kalender ↗');
    await firstCalBtn.click();
    await expect(page.locator('#calendar-export-menu')).toHaveCount(0);
    await firstCalBtn.click();
    await expect(page.locator('#calendar-export-menu')).toBeVisible();
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(page.locator('#calendar-export-menu')).toHaveCount(0, { timeout: 500 });
    }).toPass({ timeout: 5000 });

    // BPM-Zähler: öffnen, 4x tippen, BPM wird berechnet
    await page.locator('#open-bpm-modal-nav').click();
    await expect(page.locator('#bpm-modal')).toBeVisible();
    const pad = page.locator('#bpm-tap-pad');
    for (let i = 0; i < 4; i++) {
      await pad.dispatchEvent('pointerdown');
      if (i < 3) await page.waitForTimeout(300);
    }
    const bpmText = await page.locator('#bpm-value-display').innerText();
    expect(Number(bpmText)).toBeGreaterThan(60);
    await page.keyboard.press('Escape');
    await expect(page.locator('#bpm-modal')).toHaveCount(0);

    // Event-Meldeformular: öffnen (Desktop Nav oder Hinweisbox) -> KEINE WSDC-Checkbox (Tabu #11)
    const navSubmit = page.locator('#open-submit-modal-nav');
    if (await navSubmit.isVisible()) {
      await navSubmit.click();
    } else {
      await page.locator('#mobile-menu-btn').click();
      await page.locator('#open-submit-modal-mobile').click();
    }
    await expect(page.locator('#submit-event-modal')).toBeVisible();
    const modalText = await page.locator('#submit-event-modal').innerText();
    expect(modalText).not.toMatch(/wsdc/i);
  });

  test('Mehr anzeigen erscheint nur bei tatsächlich gekürzten Beschreibungen und vergrößert beim Klick', async ({
    page,
  }) => {
    await page.goto('/?city=all', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10_000 });

    // Kurz auf Layout & Schrift-Messung warten
    await page.waitForTimeout(200);

    const toggleInfo = await page.evaluate(() => {
      const buttons = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#veranstaltungen .event-desc-toggle-btn'),
      );
      return buttons.map((btn) => {
        const container = (btn.closest('[data-event-desc-container="true"]') ??
          btn.parentElement) as HTMLElement | null;
        const p = container?.querySelector('p') as HTMLElement | null;
        return {
          label: btn.textContent?.trim() ?? '',
          hasRelations: btn.dataset.hasRelations === 'true',
          scrollHeight: p ? p.scrollHeight : 0,
          clientHeight: p ? p.clientHeight : 0,
          containerHeight: container ? container.clientHeight : 0,
        };
      });
    });

    // Jeder angezeigte „Mehr anzeigen“-Button muss abgeschnittenen Text oder verknüpfte Events haben
    for (const item of toggleInfo) {
      expect(item.label).toBe('Mehr anzeigen');
      expect(item.hasRelations || item.scrollHeight > item.clientHeight + 1).toBe(true);
    }

    // „Details →“-Link neben „Mehr anzeigen“ verlinkt auf Detailseite (und Überschrift ebenfalls)
    const firstListDetailsLink = page
      .locator('#veranstaltungen [data-event-details-link="true"]')
      .first();
    await expect(firstListDetailsLink).toBeVisible();
    await expect(firstListDetailsLink).toHaveAttribute('href', /^\/events\/.+\/$/);
    await expect(firstListDetailsLink).toContainText('Details');
    await expect(
      page.locator('#veranstaltungen article h3 a[href^="/events/"]').first(),
    ).toBeVisible();

    // Falls mindestens ein Button vorhanden ist, steht „Details →“ rechts daneben und ein Klick vergrößert die Höhe
    if (toggleInfo.length > 0) {
      const firstBtn = page.locator('#veranstaltungen .event-desc-toggle-btn').first();
      const firstBtnCardDetails = firstBtn
        .locator('xpath=ancestor::div[@data-event-desc-container="true"]//a[@data-event-details-link="true"]')
        .first();
      const btnBox = await firstBtn.boundingBox();
      const detailsBox = await firstBtnCardDetails.boundingBox();
      expect(btnBox && detailsBox && btnBox.x < detailsBox.x).toBe(true);
      const beforeHeight = toggleInfo[0].containerHeight;
      await firstBtn.click();
      await expect(firstBtn).toContainText('Weniger anzeigen');
      const afterHeight = await firstBtn.evaluate((btn) => {
        const container = (btn.closest('[data-event-desc-container="true"]') ??
          btn.parentElement) as HTMLElement | null;
        return container ? container.clientHeight : 0;
      });
      expect(afterHeight).toBeGreaterThan(beforeHeight);
    }
  });

  test('Formulare sichern Eingabelängen per maxLength ab (mehrzeilige Textfelder max. 500 Zeichen)', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const overlongText = 'A'.repeat(600);

    // 1. Kontaktformular im Impressum
    const contactMessage = page.locator('#contact-message');
    await expect(contactMessage).toHaveAttribute('maxlength', '500');
    await expect(page.locator('#contact-name')).toHaveAttribute('maxlength', '80');
    await expect(page.locator('#contact-email')).toHaveAttribute('maxlength', '160');
    await expect(page.locator('#contact-subject')).toHaveAttribute('maxlength', '120');
    await contactMessage.fill(overlongText);
    expect((await contactMessage.inputValue()).length).toBe(500);
    await expect(page.locator('#contact-form')).toContainText('500 / 500');

    // 2. WhatsApp-Beitrittsformular
    await page.locator('#open-whatsapp-modal-hero').click();
    await expect(page.locator('#whatsapp-modal')).toBeVisible();
    await expect(page.locator('#wa-name')).toHaveAttribute('maxlength', '80');
    await expect(page.locator('#wa-phone')).toHaveAttribute('maxlength', '30');
    await expect(page.locator('#wa-club')).toHaveAttribute('maxlength', '120');
    const waNote = page.locator('#wa-note');
    await expect(waNote).toHaveAttribute('maxlength', '500');
    await waNote.fill(overlongText);
    expect((await waNote.inputValue()).length).toBe(500);
    await expect(page.locator('#whatsapp-join-form')).toContainText('500 / 500');
    await page.keyboard.press('Escape');
    await expect(page.locator('#whatsapp-modal')).toHaveCount(0);

    // 3. Veranstaltung melden
    const navSubmit = page.locator('#open-submit-modal-nav');
    if (await navSubmit.isVisible()) {
      await navSubmit.click();
    } else {
      await page.locator('#mobile-menu-btn').click();
      await page.locator('#open-submit-modal-mobile').click();
    }
    await expect(page.locator('#submit-event-modal')).toBeVisible();
    await expect(page.locator('[data-submit-mode="social"]')).toBeVisible();
    await expect(page.locator('[data-submit-mode="kurs"]')).toBeVisible();
    await expect(page.locator('[data-submit-mode="workshop"]')).toBeVisible();
    await expect(page.locator('[data-submit-mode="detailed"]')).toBeVisible();
    await expect(page.locator('[data-submit-mode="link"]')).toBeVisible();
    await page.locator('[data-submit-mode="detailed"]').click();
    await expect(page.locator('#ev-title')).toHaveAttribute('maxlength', '120');
    await expect(page.locator('#ev-club')).toHaveAttribute('maxlength', '100');
    await expect(page.locator('#ev-schedule')).toHaveAttribute('maxlength', '80');
    await expect(page.locator('#ev-location')).toHaveAttribute('maxlength', '180');
    await expect(page.locator('#ev-price')).toHaveAttribute('maxlength', '80');
    await expect(page.locator('#ev-trainers')).toHaveAttribute('maxlength', '120');
    await expect(page.locator('#ev-website')).toHaveAttribute('maxlength', '500');
    await expect(page.locator('#ev-registration')).toHaveAttribute('maxlength', '500');
    await expect(page.locator('#ev-url')).toHaveAttribute('maxlength', '500');
    const evDesc = page.locator('#ev-description');
    await expect(evDesc).toHaveAttribute('maxlength', '500');
    await evDesc.fill(overlongText);
    expect((await evDesc.inputValue()).length).toBe(500);
    await expect(page.locator('#submit-event-form')).toContainText('500 / 500');
  });

  test('Hero-Städte-Pills: Kern-Orte sichtbar, Rest hinter Toggle, Filterleiste unverändert', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const pills = page.locator('#hero-city-pills');
    await expect(pills).toBeVisible({ timeout: 10_000 });
    await expect(pills.getByRole('button', { name: /^Region \(/ })).toBeVisible();
    await expect(pills.getByRole('button', { name: /^Hannover \(/ })).toBeVisible();
    await expect(page.locator('[data-planner-category="kurs"]')).toContainText(/\(\d+\)/, {
      timeout: 10_000,
    });

    const toggle = page.locator('#toggle-hero-cities-btn');
    if (await toggle.count()) {
      const before = await pills.getByRole('button').count();
      await toggle.click();
      expect(await pills.getByRole('button').count()).toBeGreaterThan(before);
      await expect(toggle).toHaveText(/Weniger Orte/);
    }

    await expect(pills.getByRole('button', { name: /^Garbsen \(/ })).toBeVisible();
    await expect(pills.getByRole('button', { name: /^Gehrden \(/ })).toBeVisible();

    // Klick auf Hannover-Pill filtert die Highlights-Box auf Hannover (ohne 15-km-Radius)
    await pills.getByRole('button', { name: /^Hannover \(/ }).click();
    await expect(page.locator('[data-hero-highlights-card="true"]')).toContainText('Hannover');
    await pills.getByRole('button', { name: /^Region \(/ }).click();
  });

  test('Regionale Highlights erscheinen ab lg/xl rechts neben den 2×2 Live-Karten mit 4 Tabs', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Nur auf breiten Desktop-Viewports relevant');

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-planner-category="kurs"]')).toContainText(/\(\d+\)/, {
      timeout: 10_000,
    });

    const partyDoor = page.locator('[data-hero-door="party"]');
    const highlightsCard = page.locator('[data-hero-highlights-card="true"]');
    const doorBox = await partyDoor.boundingBox();
    const cardBox = await highlightsCard.boundingBox();

    expect(doorBox && cardBox).toBeTruthy();
    if (doorBox && cardBox) {
      expect(doorBox.x).toBeLessThan(cardBox.x);
    }

    // Tab-Wechsel zwischen Partys, Kurse, WS & Pro und WSDC zeigt jeweils Einträge
    for (const tabId of ['kurs', 'workshop', 'wsdc', 'party'] as const) {
      const tab = highlightsCard.locator(`[data-hero-highlight-tab="${tabId}"]`);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(highlightsCard.locator('[data-hero-highlight-row="true"]').first()).toBeVisible();
    }
  });

  test('Monatskalender lässt sich vergrößern, zeigt Tagesdetails und schließt mit Escape', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/?city=all', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10_000 });

    if (isMobile) {
      await page.locator('#mobile-tab-calendar').click();
    }

    await expect(page.locator('#monatskalender')).toBeVisible();
    const calExpandBtn = page.locator('#calendar-expand-btn');
    await expect(calExpandBtn).toContainText('Vollbild');
    await expect(calExpandBtn.locator('svg')).toBeVisible();
    await calExpandBtn.click();
    await expect(page.locator('#monatskalender')).toHaveClass(/wcs-calendar-card-expanded/);

    // Schließen-Button oben rechts und Monatsnavigation in Zeile 2 klar voneinander getrennt
    const calCloseBox = await calExpandBtn.boundingBox();
    const calNavBox = await page.locator('#calendar-fullscreen-nav').boundingBox();
    expect(calCloseBox).not.toBeNull();
    expect(calNavBox).not.toBeNull();
    expect(calNavBox!.y).toBeGreaterThanOrEqual(calCloseBox!.y + calCloseBox!.height);

    // Tastatur-Blättern mit Pfeiltasten (→ vor, ← zurück)
    const monthHeading = page.locator('#monatskalender h3');
    const initialMonth = (await monthHeading.innerText()).trim();
    await page.keyboard.press('ArrowRight');
    await expect(monthHeading).not.toHaveText(initialMonth);
    await page.keyboard.press('ArrowLeft');
    await expect(monthHeading).toHaveText(initialMonth);

    // Ersten Tag mit Terminen anklicken -> Tagesdetails erscheinen
    const activeDay = page.locator('#monatskalender button[data-calendar-day]:not([disabled])').first();
    await expect(activeDay).toBeVisible();
    await activeDay.click();
    await expect(page.locator('#calendar-day-details')).toBeVisible();
    await expect(page.locator('#calendar-apply-day-filter-btn')).toBeVisible();

    // Kein horizontaler Überlauf im Vollbild
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // Escape schließt Vollbild-Kalender
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(page.locator('#monatskalender')).not.toHaveClass(/wcs-calendar-card-expanded/, {
        timeout: 500,
      });
    }).toPass({ timeout: 5000 });
  });

  test('Feature-Showcase auf / und Standalone-Seiten /planer/, /events/, /kalender/, /karte/, /wsdc/, /bpm/ funktionieren fehlerfrei', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Feature-Showcase, Kontext-Links, Header-Dropdown & Footer-Tool-Links auf der Startseite
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#open-organizers-link')).toHaveAttribute('href', '/veranstalter/');
    await expect(page.locator('#feature-showcase a[href="/events/"]')).toBeVisible();
    await expect(page.locator('#feature-showcase a[href="/events/"]')).toContainText('Event-Planer');
    await expect(page.locator('#feature-showcase a[href="/karte/"]')).toHaveCount(0);
    await expect(page.locator('#feature-showcase a[href="/wsdc/"]')).toHaveCount(0);
    await expect(page.locator('#feature-showcase a[href="/veranstalter/"]')).toBeVisible();
    await expect(page.locator('#feature-showcase a[href="/bpm/"]')).toBeVisible();

    // Kontext-Links direkt an den Startseiten-Widgets
    await expect(page.locator('#calendar-fullpage-link')).toHaveAttribute('href', /^\/kalender\//);
    await expect(page.locator('#map-fullpage-link')).toHaveAttribute('href', /^\/karte\//);
    await expect(page.locator('#timeline-fullpage-link')).toHaveAttribute('href', /^\/events\//);

    // Header Event-Planer Dropdown & exakte Reihenfolge (Desktop >= xl)
    if (await page.locator('#nav-planner-dropdown-btn').isVisible()) {
      const headerNavLabels = await page
        .locator('header nav[aria-label="Hauptnavigation"] > :is(div, a)')
        .allInnerTexts();
      expect(headerNavLabels.map((t) => t.trim())).toEqual([
        'Event-Planer',
        'Veranstaltungen',
        'Geschichte',
        'Impressum & Kontakt',
        'Shop',
      ]);

      await page.locator('#nav-planner-dropdown-btn').click();
      const dropdown = page.locator('#nav-planner-dropdown-menu');
      await expect(dropdown).toBeVisible();
      await expect(dropdown.locator('a[href="/planer/"]')).toHaveCount(0);
      for (const href of ['/events/', '/kalender/', '/karte/', '/wsdc/']) {
        await expect(dropdown.locator(`a[href="${href}"]`)).toBeVisible();
      }
      // Der Escape-Listener wird in Preact per useEffect erst nach dem Rendern registriert
      // -> Taste ggf. wiederholen, bis der Listener aktiv ist.
      await expect(async () => {
        await page.keyboard.press('Escape');
        await expect(dropdown).toBeHidden({ timeout: 500 });
      }).toPass({ timeout: 5000 });
    }

    // Vollständige Footer-Tool-Zeile
    await expect(page.locator('#footer-tools-links a[href="/planer/"]')).toHaveCount(0);
    await expect(page.locator('#footer-tools-links a[href="/events/"]')).toContainText('Alle Events');
    await expect(page.locator('#footer-tools-links a[href="/kalender/"]')).toContainText('Monatskalender');
    await expect(page.locator('#footer-tools-links a[href="/karte/"]')).toContainText('Event-Karte');
    await expect(page.locator('#footer-tools-links a[href="/wsdc/"]')).toContainText('WSDC-Übersicht');
    await expect(page.locator('#footer-tools-links a[href="/veranstalter/"]')).toBeVisible();
    await expect(page.locator('#footer-tools-links a[href="/bpm/"]')).toBeVisible();

    // 2. Standalone BPM-Zähler (/bpm/)
    await page.goto('/bpm/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/bpm/',
    );
    await expect(page.locator('h1')).toContainText('BPM-Zähler');
    const pad = page.locator('#bpm-tap-pad');
    const counterCard = page.locator('#bpm-counter-card');
    await expect(pad).toBeVisible();
    await expect(page.locator('#bpm-reset-btn')).toBeVisible();

    // Above-the-fold-Check: Zähler-Karte inkl. Tap-Pad & Reset muss ohne Scrollen komplett sichtbar sein
    const initialViewport = page.viewportSize();
    for (const vp of [
      { width: 1280, height: 720 },
      { width: 375, height: 667 },
    ]) {
      await page.setViewportSize(vp);
      const box = await counterCard.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height);
    }
    if (initialViewport) {
      await page.setViewportSize(initialViewport);
    }

    for (let i = 0; i < 4; i++) {
      await pad.dispatchEvent('pointerdown');
      if (i < 3) await page.waitForTimeout(300);
    }
    expect(Number(await page.locator('#bpm-value-display').innerText())).toBeGreaterThan(60);
    const bpmOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(bpmOverflow.scrollWidth).toBeLessThanOrEqual(bpmOverflow.innerWidth);

    // 3. Integrierter 4-Tab-Planer: Einstieg Event-Karte (/karte/)
    await page.goto('/karte/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/karte/',
    );
    await expect(page.locator('#planner-tab-map')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#event-karte')).toHaveClass(/wcs-map-card-standalone/);
    await expect(page.locator('#events-map-container .wcs-map-pin').first()).toBeVisible({
      timeout: 10_000,
    });
    const mapOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(mapOverflow.scrollWidth).toBeLessThanOrEqual(mapOverflow.innerWidth);

    // 4a. Event-Planer (/events/) startet direkt in der Jahres-Timeline
    await page.goto('/events/?city=all', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/events/',
    );
    await expect(page.locator('h1')).toContainText('Event-Planer');
    await expect(page.locator('#planner-tab-timeline')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#wsdc-pro-timeline')).toBeVisible();
    await expect(page.locator('[data-timeline-month]').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#timeline-recurring-toggle')).toHaveCount(0);
    await expect(page.locator('#planner-home-city')).toBeVisible();
    await expect(page.locator('#planner-city-filter')).toHaveCount(0);
    await expect(page.locator('#planner-club-filter')).toBeVisible();
    await expect(page.locator('#planner-club-filter')).toHaveAttribute('role', 'combobox');

    // Veranstalter-Combobox: öffnen, Suchfeld nutzen, Option wählen und wieder zurücksetzen
    await page.locator('#planner-club-filter').click();
    await expect(page.locator('#planner-club-filter-search')).toBeVisible();
    const clubOptionsBefore = await page
      .locator('#planner-club-filter-listbox [role="option"]')
      .count();
    expect(clubOptionsBefore).toBeGreaterThan(1);
    const firstClubName = await page
      .locator('#planner-club-filter-listbox [role="option"]:not([data-option-value="all"])')
      .first()
      .getAttribute('data-option-value');
    if (firstClubName) {
      await page.locator('#planner-club-filter-search').fill(firstClubName.slice(0, 6));
      const filteredClubOption = page.locator(
        `#planner-club-filter-listbox [data-option-value="${firstClubName.replace(/"/g, '\\"')}"]`,
      );
      await expect(filteredClubOption).toBeVisible();
      await filteredClubOption.click();
      await expect(page.locator('#planner-club-filter')).toHaveAttribute(
        'data-value',
        firstClubName,
      );
      await page.locator('#planner-club-filter').click();
      await page.locator('#planner-club-filter-listbox [data-option-value="all"]').click();
      await expect(page.locator('#planner-club-filter')).toHaveAttribute('data-value', 'all');
    } else {
      await page.keyboard.press('Escape');
    }

    // Mehrfachauswahl im Kategoriefilter: Default Keine Kurse -> Partys -> Partys+Kurse -> Partys -> Alle -> Keine Kurse
    const catPartyBtn = page.locator('#planner-category-control [data-planner-category="party"]');
    const catKursBtn = page.locator('#planner-category-control [data-planner-category="kurs"]');
    const catAllBtn = page.locator('#planner-category-control [data-planner-category="all"]');
    const catNoKursBtn = page.locator('#planner-category-control [data-planner-category="no-kurs"]');
    await expect(catNoKursBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(catAllBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(catPartyBtn).toHaveAttribute('aria-pressed', 'false');
    await catPartyBtn.click();
    await expect(catPartyBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(catNoKursBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(catAllBtn).toHaveAttribute('aria-pressed', 'false');
    await catKursBtn.click();
    await expect(catPartyBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(catKursBtn).toHaveAttribute('aria-pressed', 'true');
    await catKursBtn.click();
    await expect(catKursBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(catPartyBtn).toHaveAttribute('aria-pressed', 'true');
    await catAllBtn.click();
    await expect(catAllBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(catNoKursBtn).toHaveAttribute('aria-pressed', 'false');
    await catNoKursBtn.click();
    await expect(catNoKursBtn).toHaveAttribute('aria-pressed', 'true');

    // 4b. Alle Events & Termine (/events/) startet direkt in der einheitlichen Timeline-Ansicht
    await page.goto('/events/?city=all', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/events/',
    );
    await expect(page.locator('h1')).toContainText('Event-Planer');
    await expect(page.locator('#planner-tab-timeline')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#planner-tab-list')).toHaveCount(0);
    await expect(page.locator('#wsdc-pro-timeline article').first()).toBeVisible({ timeout: 10_000 });

    // 4c. Monatskalender (/kalender/) startet direkt im Monatskalender-Tab (inkl. Pfeiltasten-Navigation & Tagesdetails)
    await page.goto('/kalender/?city=all', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/kalender/',
    );
    await expect(page.locator('#planner-tab-calendar')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#monatskalender')).toBeVisible();
    const monthLabelBefore = await page.locator('#monatskalender h2, #monatskalender h3').first().innerText();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#monatskalender h2, #monatskalender h3').first()).not.toHaveText(monthLabelBefore);
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#monatskalender h2, #monatskalender h3').first()).toHaveText(monthLabelBefore);
    const calDay = page.locator('#monatskalender button[data-calendar-day]:not([disabled])').first();
    // Ende des Monats können im aktuellen Monat keine Events mehr übrig sein → bis zu 3 Monate vorblättern.
    for (let i = 0; i < 3 && (await calDay.count()) === 0; i += 1) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(300);
    }
    await expect(calDay).toBeVisible({ timeout: 10_000 });
    await calDay.click();
    await expect(page.locator('#calendar-day-details')).toBeVisible();

    await page.locator('#planner-tab-map').click();
    await expect(page.locator('#event-karte')).toBeVisible();
    await page.locator('#planner-tab-timeline').click();
    await expect(page.locator('#wsdc-pro-timeline')).toBeVisible();

    const calOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(calOverflow.scrollWidth).toBeLessThanOrEqual(calOverflow.innerWidth);

    // 4d. SEO-Landingpage /wsdc/ (startet direkt im Timeline-Tab des Event-Planers mit WSDC DACH)
    await page.goto('/wsdc/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/wsdc/',
    );
    await expect(page.locator('#planner-tab-timeline')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('h1')).toContainText('Event-Planer');
    await expect(page.locator('[data-timeline-month]').first()).toBeVisible({ timeout: 10_000 });
    await expect(
      page.locator('#planner-regional-control [data-planner-regional="off"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.locator('#planner-wsdc-control [data-planner-wsdc="dach"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    const dachEventCount = await page.locator('[data-timeline-event-id]').count();
    expect(dachEventCount).toBeGreaterThan(5);

    // WSDC auf Europa umschalten -> mehr Events & Überschneidungen sichtbar
    await page.locator('#planner-wsdc-control [data-planner-wsdc="eu"]').click();
    const euEventCount = await page.locator('[data-timeline-event-id]').count();
    expect(euEventCount).toBeGreaterThan(dachEventCount);

    // Split-Pill Mittel-Picker: Popover öffnen, Nordamerika wählen, URL + Label prüfen
    await page.locator('#planner-wsdc-control [data-planner-scope-picker="wsdc"]').click();
    await expect(page.locator('[data-planner-scope-menu="wsdc"]')).toBeVisible();
    await page
      .locator('[data-planner-scope-menu="wsdc"] [data-planner-picker-option="dach"]')
      .waitFor({ state: 'visible' });
    await page
      .locator('[data-planner-scope-menu="wsdc"] [data-planner-picker-option="continent:na"]')
      .click();
    await expect(page).toHaveURL(/wsdc=continent%3Ana/);
    await expect(
      page.locator('#planner-wsdc-control [data-planner-wsdc="continent:na"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    const pickerOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(pickerOverflow.scrollWidth).toBeLessThanOrEqual(pickerOverflow.innerWidth);
    // Zurück auf Europa für die folgenden Monats-Filter-Checks
    await page.locator('#planner-wsdc-control [data-planner-wsdc="eu"]').click();

    // Monats-Filter: Klick auf Monats-Pill filtert auf genau diesen Monat, erneuter Klick zeigt wieder alle
    const totalTimelineMonths = await page.locator('[data-timeline-month]').count();
    expect(totalTimelineMonths).toBeGreaterThan(1);
    const firstMonthPill = page
      .locator('#timeline-month-control [data-timeline-month-filter]:not([data-timeline-month-filter="all"])')
      .first();
    const firstMonthKey = await firstMonthPill.getAttribute('data-timeline-month-filter');
    expect(firstMonthKey).toBeTruthy();
    await firstMonthPill.click();
    await expect(firstMonthPill).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-timeline-month]')).toHaveCount(1);
    await expect(page.locator(`[data-timeline-month="${firstMonthKey}"]`)).toBeVisible();
    await expect(page.locator('#timeline-result-summary')).toContainText(' im ');
    await firstMonthPill.click();
    await expect(
      page.locator('#timeline-month-control [data-timeline-month-filter="all"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-timeline-month]')).toHaveCount(totalTimelineMonths);

    await expect(page.locator('[data-conflict-notice="true"]').first()).toBeVisible();
    await expect(page.locator('#timeline-conflicts-only-toggle')).toBeVisible();

    // WSDC aus & Pro auf DE -> Pro-Events in derselben Timeline sichtbar
    await expect(page.locator('#planner-wsdc-control [data-planner-wsdc="region"]')).toBeVisible();
    await expect(page.locator('#planner-pro-control [data-planner-pro="region"]')).toBeVisible();
    await page.locator('#planner-wsdc-control [data-planner-wsdc="off"]').click();
    await page.locator('#planner-pro-control [data-planner-pro="de"]').click();
    await expect(page.locator('[data-timeline-event-id]').first()).toBeVisible();

    const wsdcOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(wsdcOverflow.scrollWidth).toBeLessThanOrEqual(wsdcOverflow.innerWidth);

    // 5. Standalone Anbieter & Konditionen (/veranstalter/)
    await page.goto('/veranstalter/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/veranstalter/',
    );
    await expect(page.locator('h1')).toContainText('Vereine, Tanzschulen');
    await expect(page.locator('#konditionen-vergleich')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#alle-veranstalter')).toHaveCount(0);

    // Veranstaltername verlinkt direkt extern auf die Homepage des Veranstalters
    const firstHomepageLink = page
      .locator('#konditionen-vergleich a[data-organizer-homepage="true"]')
      .first();
    await expect(firstHomepageLink).toHaveAttribute('href', /^https?:\/\//);
    await expect(firstHomepageLink).toHaveAttribute('target', '_blank');

    // Orts-Filter im Mitgliedschafts-Direktvergleich (Standard: Alle Orte -> Filter auf Hannover -> zurück)
    const mobileCitySelect = page.locator('#membership-city-filter');
    if (await mobileCitySelect.isVisible()) {
      const initialMobileCount = await page.locator('[data-membership-card="true"]').count();
      expect(initialMobileCount).toBeGreaterThan(1);
      await mobileCitySelect.selectOption('Hannover');
      const filteredMobileCount = await page.locator('[data-membership-card="true"]').count();
      expect(filteredMobileCount).toBeGreaterThan(0);
      expect(filteredMobileCount).toBeLessThan(initialMobileCount);
      await mobileCitySelect.selectOption('all');
      await expect(page.locator('[data-membership-card="true"]')).toHaveCount(initialMobileCount);
    } else {
      const initialRows = await page.locator('#membership-comparison-table tbody tr').count();
      expect(initialRows).toBeGreaterThan(1);
      await page.locator('#membership-city-pills button[data-membership-city="Hannover"]').click();
      const filteredRows = await page.locator('#membership-comparison-table tbody tr').count();
      expect(filteredRows).toBeGreaterThan(0);
      expect(filteredRows).toBeLessThan(initialRows);
      await page.locator('#membership-city-pills button[data-membership-city="all"]').click();
      await expect(page.locator('#membership-comparison-table tbody tr')).toHaveCount(initialRows);
    }

    const orgOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(orgOverflow.scrollWidth).toBeLessThanOrEqual(orgOverflow.innerWidth);

    // 6. Standalone Szene & Netzwerk (/netzwerk/)
    await expect(page.locator('#footer-tools-links a[href="/netzwerk/"]')).toBeVisible();
    await page.goto('/netzwerk/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/netzwerk/',
    );
    await expect(page.locator('h1')).toContainText('Szene, Partner');

    const wcsNetLink = page
      .locator('[data-network-id="west-coast-swing-net"] a[href="https://www.west-coast-swing.net/"]')
      .first();
    await expect(wcsNetLink).toBeVisible();
    await expect(wcsNetLink).toHaveAttribute('target', '_blank');
    expect(await wcsNetLink.getAttribute('rel')).not.toContain('nofollow');

    const wcsHamburgLink = page
      .locator('[data-network-id="wcs-hamburg"] a[href="https://westcoastswing-hamburg.net/"]')
      .first();
    await expect(wcsHamburgLink).toBeVisible();
    await expect(wcsHamburgLink).toHaveAttribute('target', '_blank');
    expect(await wcsHamburgLink.getAttribute('rel')).not.toContain('nofollow');

    const wcsStuttgartLink = page
      .locator('[data-network-id="wcs-stuttgart"] a[href="https://wcsstuttgart.dance/"]')
      .first();
    await expect(wcsStuttgartLink).toBeVisible();
    await expect(wcsStuttgartLink).toHaveAttribute('target', '_blank');
    expect(await wcsStuttgartLink.getAttribute('rel')).not.toContain('nofollow');

    const swingHannoverLink = page
      .locator('[data-network-id="swing-hannover"] a[href="https://www.swing-hannover.de/"]')
      .first();
    await expect(swingHannoverLink).toBeVisible();
    await expect(swingHannoverLink).toHaveAttribute('target', '_blank');
    expect(await swingHannoverLink.getAttribute('rel')).not.toContain('nofollow');

    const netzwerkOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(netzwerkOverflow.scrollWidth).toBeLessThanOrEqual(netzwerkOverflow.innerWidth);

    // Sprunglink „Seite vorschlagen →“ (/#impressum) muss auch nach dem Event-Laden bei #impressum landen
    await page.locator('main a[href="/#impressum"]').first().click();
    await page.waitForURL(/\/#impressum$/);
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10000 });
    await page.waitForFunction(() => {
      const el = document.getElementById('impressum');
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.top < window.innerHeight * 0.5;
    });

    expect(pageErrors).toEqual([]);
  });

  test('Event-Detailseiten (/events/<slug>/) für Regional & WSDC (DACH index, EU noindex) funktionieren', async ({
    page,
    request,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Startseite: regionales datiertes Event verlinkt auf /events/<slug>/
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const firstDetailLink = page.locator('#veranstaltungen article h3 a[href^="/events/"]').first();
    await expect(firstDetailLink).toBeVisible({ timeout: 10_000 });
    const href = await firstDetailLink.getAttribute('href');
    expect(href).toMatch(/^\/events\/\d{4}-\d{2}-\d{2}-.+\/$/);

    // 2. Detailseite aufrufen: Canonical, index, DanceEvent-JSON-LD, Soft-Navy & kein Überlauf
    await page.goto(href!, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://www.wcs-hannover.de${href}`,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    await expect(page.locator('h1')).toBeVisible();

    const ldText = await page.locator('script[type="application/ld+json"]').first().innerText();
    const ldJson = JSON.parse(ldText) as { '@graph': Array<Record<string, unknown>> };
    const danceEvent = ldJson['@graph'].find((n) => n['@type'] === 'DanceEvent');
    expect(danceEvent).toBeDefined();
    expect(danceEvent!.url).toBe(`https://www.wcs-hannover.de${href}`);
    expect((danceEvent!.location as Record<string, unknown>).geo).toBeDefined();

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // Hauptmenü auf Detailseite entspricht exakt der Hauptseite (Desktop: Event-Planer ▾ ganz links; Mobil: Drawer)
    if (await page.locator('#nav-planner-dropdown-btn').isVisible()) {
      const detailNavLabels = await page
        .locator('header nav[aria-label="Hauptnavigation"] > :is(div, a)')
        .allInnerTexts();
      expect(detailNavLabels.map((t) => t.trim())).toEqual([
        'Event-Planer',
        'Veranstaltungen',
        'Geschichte',
        'Impressum & Kontakt',
        'Shop',
      ]);
      await page.locator('#nav-planner-dropdown-btn').click();
      const dropdown = page.locator('#nav-planner-dropdown-menu');
      await expect(dropdown).toBeVisible();
      await expect(dropdown.locator('a[href="/planer/"]')).toHaveCount(0);
      for (const plannerHref of ['/events/', '/kalender/', '/karte/', '/wsdc/']) {
        await expect(dropdown.locator(`a[href="${plannerHref}"]`)).toBeVisible();
      }
      await page.keyboard.press('Escape');
      await expect(dropdown).toBeHidden();
    } else if (await page.locator('#mobile-menu-btn').isVisible()) {
      await page.locator('#mobile-menu-btn').click();
      const mobileMenu = page.locator('#mobile-menu');
      await expect(mobileMenu).toBeVisible();
      await expect(mobileMenu.locator('a[href="/planer/"]')).toHaveCount(0);
      for (const plannerHref of ['/events/', '/kalender/', '/karte/', '/wsdc/']) {
        await expect(mobileMenu.locator(`a[href="${plannerHref}"]`)).toBeVisible();
      }
      await page.keyboard.press('Escape');
      await expect(mobileMenu).toBeHidden();
    }

    const detailSpacing = await page.evaluate(() => {
      const mainEl = document.querySelector('main');
      const relatedEl = document.querySelector('.related-grid');
      const footerEl = document.querySelector('footer.site-footer');
      const mainStyle = mainEl ? getComputedStyle(mainEl) : null;
      return {
        mainPaddingTop: mainStyle ? parseFloat(mainStyle.paddingTop) : 0,
        mainPaddingBottom: mainStyle ? parseFloat(mainStyle.paddingBottom) : 0,
        gapToFooter:
          relatedEl && footerEl
            ? footerEl.getBoundingClientRect().top - relatedEl.getBoundingClientRect().bottom
            : null,
      };
    });
    expect(detailSpacing.mainPaddingTop).toBeGreaterThanOrEqual(20);
    expect(detailSpacing.mainPaddingBottom).toBeGreaterThanOrEqual(40);
    expect(detailSpacing.gapToFooter).not.toBeNull();
    expect(detailSpacing.gapToFooter!).toBeGreaterThanOrEqual(40);

    // 3. Sitemap enthält datierte Events & fortlaufende Kurse (/events/kurs-...)
    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.ok()).toBe(true);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain(`https://www.wcs-hannover.de${href}`);

    const courseMatches = [...sitemapXml.matchAll(/<loc>https:\/\/www\.wcs-hannover\.de(\/events\/kurs-[^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(courseMatches.length).toBeGreaterThan(0);
    let foundCourseLd = false;
    for (const courseHref of courseMatches.slice(0, 15)) {
      await page.goto(courseHref, { waitUntil: 'domcontentloaded' });
      const courseLdText = await page.locator('script[type="application/ld+json"]').first().innerText();
      const courseLd = JSON.parse(courseLdText) as { '@graph': Array<Record<string, unknown>> };
      if (courseLd['@graph'].some((n) => n['@type'] === 'Course')) {
        foundCourseLd = true;
        break;
      }
    }
    expect(foundCourseLd).toBe(true);

    // 4. DACH-WSDC-Event: verlinkt auf /events/<slug>/, index, follow, ★ WSDC-Festival & in Sitemap
    await page.goto('/?wsdc=only&region=de', { waitUntil: 'domcontentloaded' });
    const firstDeWsdcLink = page.locator('#veranstaltungen article h3 a[href^="/events/"]').first();
    await expect(firstDeWsdcLink).toBeVisible({ timeout: 10_000 });
    const deWsdcHref = await firstDeWsdcLink.getAttribute('href');
    expect(deWsdcHref).toMatch(/^\/events\/\d{4}-\d{2}-\d{2}-.+\/$/);
    expect(sitemapXml).toContain(`https://www.wcs-hannover.de${deWsdcHref}`);

    await page.goto(deWsdcHref!, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    await expect(page.locator('.badge')).toContainText('★ WSDC-Festival');
    await expect(page.locator('[data-event-travel="true"]')).toBeVisible();
    await expect(page.locator('[data-hotel-link="google-hotels"]')).toHaveAttribute(
      'href',
      /google\.com\/travel\/hotels/,
    );
    await expect(page.locator('[data-hotel-link="booking"]')).toHaveAttribute(
      'href',
      /booking\.com\/searchresults/,
    );
    await expect(page.locator('[data-travel-link="bahn"]')).toHaveAttribute(
      'href',
      /bahn\.de\/buchung\/fahrplan\/suche/,
    );
    const wsdcDeLdText = await page.locator('script[type="application/ld+json"]').first().innerText();
    const wsdcDeLd = JSON.parse(wsdcDeLdText) as { '@graph': Array<Record<string, unknown>> };
    expect(wsdcDeLd['@graph'].some((n) => n['@type'] === 'DanceEvent')).toBe(true);

    // 5. EU-WSDC-Event außerhalb DACH (z. B. London): Detailseite existiert mit noindex, follow & NICHT in Sitemap
    await page.goto('/?wsdc=only&region=eu&q=London', { waitUntil: 'domcontentloaded' });
    const firstEuWsdcLink = page.locator('#veranstaltungen article h3 a[href^="/events/"]').first();
    await expect(firstEuWsdcLink).toBeVisible({ timeout: 10_000 });
    const euWsdcHref = await firstEuWsdcLink.getAttribute('href');
    expect(euWsdcHref).toMatch(/^\/events\/\d{4}-\d{2}-\d{2}-.+\/$/);
    expect(sitemapXml).not.toContain(`https://www.wcs-hannover.de${euWsdcHref}`);

    await page.goto(euWsdcHref!, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('.badge')).toContainText('★ WSDC-Festival');

    // 6. Lokale 1200x630 OG-Bilder & WebSite SearchAction (Paket 3)
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      'https://www.wcs-hannover.de/og/home.png',
    );
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    const homeLd = await page.locator('script[type="application/ld+json"]').first().innerText();
    expect(homeLd).toContain('"SearchAction"');
    expect(homeLd).toContain('https://www.wcs-hannover.de/?q={search_term_string}');

    for (const ogPath of ['/og/home.png', '/og/karte.png', '/og/kalender.png', '/og/bpm.png']) {
      const ogRes = await request.get(ogPath);
      expect(ogRes.ok()).toBe(true);
    }

    expect(pageErrors).toEqual([]);
  });

  test('Event-Permalink & Hybrid-Teilen: Desktop kopiert in Zwischenablage, Mobil nutzt navigator.share, Deep-Links decken Events auf', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript((emulateCoarse: boolean) => {
      const w = window as unknown as {
        __copiedTexts?: string[];
        __sharedPayloads?: Array<{ title?: string; text?: string; url?: string }>;
      };
      w.__copiedTexts = [];
      w.__sharedPayloads = [];

      if (emulateCoarse && typeof window.matchMedia === 'function') {
        const origMatchMedia = window.matchMedia.bind(window);
        window.matchMedia = ((query: string) => {
          if (query === '(pointer: coarse)' || query === '(hover: none)') {
            return {
              matches: true,
              media: query,
              onchange: null,
              addListener: () => {},
              removeListener: () => {},
              addEventListener: () => {},
              removeEventListener: () => {},
              dispatchEvent: () => false,
            } as MediaQueryList;
          }
          return origMatchMedia(query);
        }) as typeof window.matchMedia;
      }

      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            w.__copiedTexts!.push(text);
          },
        },
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: { title?: string; text?: string; url?: string }) => {
          w.__sharedPayloads!.push(data);
        },
      });
    }, isMobile);

    // 1. Startseite: regionales Event teilen/kopieren
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const firstShareBtn = page.locator('#veranstaltungen article .event-share-btn').first();
    await expect(firstShareBtn).toBeVisible({ timeout: 10_000 });
    const regionalShareUrl = await firstShareBtn.getAttribute('data-share-url');
    expect(regionalShareUrl).toMatch(/^https:\/\/www\.wcs-hannover\.de\/events\/.+\/$/);

    await firstShareBtn.click();

    if (isMobile) {
      await expect
        .poll(async () =>
          page.evaluate(
            () =>
              (window as unknown as { __sharedPayloads?: Array<{ url?: string }> })
                .__sharedPayloads?.length ?? 0,
          ),
        )
        .toBe(1);
      const shared = await page.evaluate(
        () =>
          (
            window as unknown as {
              __sharedPayloads?: Array<{ title?: string; text?: string; url?: string }>;
            }
          ).__sharedPayloads![0],
      );
      expect(shared.url).toBe(regionalShareUrl);
      expect(shared.text).toBeTruthy();
    } else {
      await expect(firstShareBtn).toContainText('Kopiert');
      const copied = await page.evaluate(
        () => (window as unknown as { __copiedTexts?: string[] }).__copiedTexts ?? [],
      );
      expect(copied).toEqual([regionalShareUrl]);
    }

    // 2. WSDC-Event: Permalink nutzt ebenfalls die eigene Detailseite /events/<slug>/ und /#event-<id>-Deep-Link deckt Karte auf
    await page.goto('/?wsdc=only&region=de', { waitUntil: 'domcontentloaded' });
    const firstWsdcArticle = page.locator('#veranstaltungen article').first();
    await expect(firstWsdcArticle).toBeVisible({ timeout: 10_000 });
    const wsdcArticleId = await firstWsdcArticle.getAttribute('id');
    expect(wsdcArticleId).toMatch(/^event-.+/);
    const firstWsdcShareBtn = firstWsdcArticle.locator('.event-share-btn');
    const wsdcShareUrl = await firstWsdcShareBtn.getAttribute('data-share-url');
    expect(wsdcShareUrl).toMatch(/^https:\/\/www\.wcs-hannover\.de\/events\/.+\/$/);

    const hashPart = `#${wsdcArticleId}`;
    await page.goto(`/${hashPart}`, { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('#planner-wsdc-control [data-planner-wsdc="de"]'),
    ).toHaveAttribute('aria-pressed', 'true', {
      timeout: 10_000,
    });
    const focusedCard = page.locator(`#veranstaltungen article${hashPart}`);
    await expect(focusedCard).toBeVisible({ timeout: 10_000 });
    await expect(focusedCard).toHaveClass(/border-wcsPink-500/);

    // 3. Statische Event-Detailseite: Teilen-Button vorhanden & funktionsfähig
    const detailPath = new URL(regionalShareUrl!).pathname;
    await page.goto(detailPath, { waitUntil: 'domcontentloaded' });
    const detailShareBtn = page.locator('#share-event-btn');
    await expect(detailShareBtn).toBeVisible();
    await expect(detailShareBtn).toHaveAttribute('data-share-url', regionalShareUrl!);
    await detailShareBtn.click();
    if (isMobile) {
      await expect
        .poll(async () =>
          page.evaluate(
            () =>
              (window as unknown as { __sharedPayloads?: Array<{ url?: string }> })
                .__sharedPayloads?.length ?? 0,
          ),
        )
        .toBe(1);
    } else {
      await expect(detailShareBtn).toContainText('Kopiert');
    }

    // Detailseite: Kalender-Dropdown vorhanden & funktionsfähig, keine Live-Kalender-/Event-Karte-Buttons
    await expect(page.locator('#detail-cal-btn')).toBeVisible();
    await page.locator('#detail-cal-btn').click();
    await expect(page.locator('#detail-cal-menu')).toBeVisible();
    await expect(page.locator('#detail-cal-menu')).toContainText('Apple Kalender (.ics)');
    await expect(page.locator('#detail-cal-menu')).toContainText('Google Kalender');
    await page.keyboard.press('Escape');
    await expect(page.locator('#detail-cal-menu')).toBeHidden();
    await expect(page.locator('a', { hasText: 'Auf der Event-Karte' })).toHaveCount(0);
    await expect(page.locator('a', { hasText: 'Im Live-Kalender' })).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test('Community-Song-Player nutzt verifizierte Playlist-Songs & öffnet Spotify im Playlist-Kontext', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.route('https://p.scdn.co/**', (route) => route.abort());

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Playlist-JSON direkt prüfen
    const playlistData = await page.evaluate(async () => {
      const res = await fetch('/data/playlist.json');
      return (await res.json()) as {
        playlistId: string;
        tracks: Array<{ id: string; title: string }>;
      };
    });
    expect(playlistData.playlistId).toBe('2zIRu8PJjS73QEYPZwy9LO');
    expect(playlistData.tracks.length).toBeGreaterThan(0);

    // Mini-Player öffnen
    await page.locator('#random-song-btn').click();
    const player = page.locator('#community-song-player');
    await expect(player).toBeVisible({ timeout: 10_000 });

    const spotifyLink = page.locator('#random-song-spotify-link');
    await expect(spotifyLink).toBeVisible();
    const href = await spotifyLink.getAttribute('href');
    expect(href).toMatch(
      /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]+\?context=spotify:playlist:2zIRu8PJjS73QEYPZwy9LO$/,
    );
    expect(href).not.toContain('%3A');

    // Der verlinkte Track stammt garantiert aus der geladenen Community-Playlist
    const trackIdMatch = href?.match(/\/track\/([A-Za-z0-9]+)\?/);
    expect(trackIdMatch).not.toBeNull();
    const matchingTrack = playlistData.tracks.find((t) => t.id === trackIdMatch![1]);
    expect(matchingTrack).toBeDefined();
    await expect(player).toContainText(matchingTrack!.title);

    expect(pageErrors).toEqual([]);
  });

  test('Pro-Events (Spalte W pro): regionale Pro-Events im Hero-Highlight, 3-Stufen-Filter & Deep-Link funktionieren', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Drei deterministische Beispiel-Pro-Events injizieren: 1 regional (Hannover) + 2 überregional (> 175 km)
    // (bestehende Pro-Flags im Mock zurücksetzen, damit der Test unabhängig von der aktuellen Sheet-Anzahl bleibt)
    await page.route('**/data/events.json', async (route) => {
      const response = await route.fetch();
      const json = (await response.json()) as {
        count: number;
        regionalCount: number;
        events: Array<Record<string, unknown>>;
      };
      const baseEvents = json.events
        .filter((ev) => Boolean(ev.wsdc) || typeof ev.distanceKm !== 'number' || ev.distanceKm <= 175)
        .map((ev) => ({ ...ev, pro: false }));
      const injected = [
        {
          id: 'pro-e2e-hannover',
          status: 'aktiv',
          datum: '2026-12-17',
          endDatum: '2026-12-18',
          uhrzeit: '14:00 – 19:00 Uhr',
          titel: 'Hannover Pro-Event Special',
          kategorie: 'workshop',
          region: 'hannover',
          regionLabel: 'Hannover · 0 km',
          distanceKm: 0,
          countryCode: 'DE',
          ort: 'Tanzschule Hannover',
          veranstalter: 'Dance Dates',
          preis: '85 €',
          quelle: 'https://example.org/hannover-pro',
          beschreibung: 'Regionales Pro-Event mit WSDC-All-Star-Trainern in Hannover.',
          hinzugefuegt_am: '2026-12-15',
          wsdc: false,
          pro: true,
          website: 'https://example.org/hannover-pro',
          anmeldung: '',
          wiederholung: '',
          lat: 52.3759,
          lng: 9.732,
        },
        {
          id: 'pro-e2e-dresden',
          status: 'aktiv',
          datum: '2027-03-26',
          endDatum: '2027-03-28',
          uhrzeit: '18:00 – 23:00 Uhr',
          titel: 'Oster-Pro-Intensive Dresden',
          kategorie: 'workshop',
          region: 'dresden',
          regionLabel: 'Dresden · ~370 km',
          distanceKm: 370,
          countryCode: 'DE',
          ort: 'Tanzschule Dresden',
          veranstalter: 'WCS Dresden',
          preis: '120 €',
          quelle: 'https://example.org/dresden',
          beschreibung: 'Oster-Intensive mit internationalen All-Star-Trainern in Dresden.',
          hinzugefuegt_am: '2026-12-15',
          wsdc: false,
          pro: true,
          website: 'https://example.org/dresden',
          anmeldung: '',
          wiederholung: '',
          lat: 51.0504,
          lng: 13.7373,
        },
        {
          id: 'pro-e2e-dus',
          status: 'aktiv',
          datum: '2027-07-10',
          endDatum: '2027-07-11',
          uhrzeit: '11:00 – 18:00 Uhr',
          titel: 'Sommer-Pro-Workshop Düsseldorf',
          kategorie: 'workshop',
          region: 'duesseldorf',
          regionLabel: 'Düsseldorf · ~280 km',
          distanceKm: 280,
          countryCode: 'DE',
          ort: 'Tanzschule Düsseldorf',
          veranstalter: 'WCS Düsseldorf',
          preis: '95 €',
          quelle: 'https://example.org/dus',
          beschreibung: 'Sommer-Intensive mit WSDC-Advanced- und All-Star-Trainern in Düsseldorf.',
          hinzugefuegt_am: '2026-12-15',
          wsdc: false,
          pro: true,
          website: 'https://example.org/dus',
          anmeldung: '',
          wiederholung: '',
          lat: 51.2277,
          lng: 6.7735,
        },
      ];
      json.events = [injected[0], ...baseEvents, injected[1], injected[2]];
      json.count = json.events.length;
      await route.fulfill({ response, json });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10_000 });

    // 1. Standardzustand: Regionales Hannover-Pro-Event zeigt ★ Pro-Event im Hero-Highlight (Tab Workshops & Pro) & in der Liste;
    //    Hero-Städte bleiben frei von Dresden/Düsseldorf (> 175 km)
    await expect(page.locator('#hero-city-pills')).not.toContainText('Dresden');
    await expect(page.locator('#hero-city-pills')).not.toContainText('Düsseldorf');
    await page.locator('[data-hero-highlight-tab="workshop"]').click();
    await expect(page.locator('section').first()).toContainText('★ Pro-Event');
    await expect(page.locator('#event-pro-e2e-hannover')).toContainText('★ Pro-Event');
    await expect(
      page.locator('#planner-pro-control [data-planner-pro="region"]'),
    ).toHaveAttribute('aria-pressed', 'true');

    // Kein horizontaler Überlauf in der einheitlichen Filterleiste
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // 2. Pro-Events auf DE: Überregionale Pro-Events erscheinen mit ★ Pro-Event Badge & Petrol-Akzentbalken
    await page.locator('#planner-pro-control [data-planner-pro="de"]').click();
    await expect(
      page.locator('#planner-pro-control [data-planner-pro="de"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    const proCard = page.locator('#event-pro-e2e-dresden');
    await expect(proCard).toBeVisible();
    await expect(proCard).toContainText('★ Pro-Event');

    // 3. Nur Pro (Regional Aus + WSDC Aus + Pro DE): zeigt alle 3 Pro-Events, setzt ?pro=de; globales Dropdown entfernt, 300-km-Pill vorhanden
    await page.locator('#planner-regional-control [data-planner-regional="off"]').click();
    await page.locator('#planner-wsdc-control [data-planner-wsdc="off"]').click();
    await expect(page).toHaveURL(/pro=de/);
    await expect(page.locator('#veranstaltungen article')).toHaveCount(3);
    await expect(page.locator('#planner-radius-filter')).toHaveCount(0);
    await expect(
      page.locator('#planner-regional-control [data-planner-regional="300"]'),
    ).toBeVisible();

    // Legacy-URL ?radius=300 bleibt abwärtskompatibel für gespeicherte Links & .ics-Feeds
    await page.goto('/?reg=off&wsdc=off&pro=de&radius=300', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen article')).toHaveCount(2);
    await expect(page.locator('#event-pro-e2e-hannover')).toBeVisible();
    await expect(page.locator('#event-pro-e2e-dus')).toBeVisible();
    await expect(page.locator('#event-pro-e2e-dresden')).toHaveCount(0);

    // 4. Deep-Link #event-pro-e2e-dresden deckt überregionales Pro-Event automatisch auf
    await page.goto('/#event-pro-e2e-dresden', { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('#planner-pro-control [data-planner-pro="de"]'),
    ).toHaveAttribute('aria-pressed', 'true', {
      timeout: 10_000,
    });
    await expect(page.locator('#event-pro-e2e-dresden')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#event-pro-e2e-dresden')).toHaveClass(/border-wcsPink-500/);

    expect(pageErrors).toEqual([]);
  });

  test('Monatskalender unterstützt Wischen links/rechts in Normal-, Vollbild- und Standalone-Ansicht', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const dispatchTouchSwipe = async (
      selector: string,
      deltaX: number,
      deltaY = 0,
    ) => {
      await page.locator(selector).evaluate(
        (el, { dx, dy }) => {
          const rect = el.getBoundingClientRect();
          const startX = rect.left + rect.width / 2;
          const startY = rect.top + rect.height / 2;
          const createTouch = (x: number, y: number) =>
            new Touch({
              identifier: 1,
              target: el,
              clientX: x,
              clientY: y,
              pageX: x + window.scrollX,
              pageY: y + window.scrollY,
            });

          const startTouch = createTouch(startX, startY);
          el.dispatchEvent(
            new TouchEvent('touchstart', {
              touches: [startTouch],
              targetTouches: [startTouch],
              changedTouches: [startTouch],
              bubbles: true,
              cancelable: true,
            }),
          );

          for (const ratio of [0.35, 0.7, 1]) {
            const moveTouch = createTouch(startX + dx * ratio, startY + dy * ratio);
            el.dispatchEvent(
              new TouchEvent('touchmove', {
                touches: [moveTouch],
                targetTouches: [moveTouch],
                changedTouches: [moveTouch],
                bubbles: true,
                cancelable: true,
              }),
            );
          }

          const endTouch = createTouch(startX + dx, startY + dy);
          el.dispatchEvent(
            new TouchEvent('touchend', {
              touches: [],
              targetTouches: [],
              changedTouches: [endTouch],
              bubbles: true,
              cancelable: true,
            }),
          );
        },
        { dx: deltaX, dy: deltaY },
      );
    };

    // 1. Normale Seite (/): Kompaktansicht links/rechts wischen + vertikales Scrollen ignorieren
    await page.goto('/?city=all', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10_000 });
    if (isMobile) {
      await page.locator('#mobile-tab-calendar').click();
    }

    const monthHeading = page.locator('#monatskalender h3');
    await expect(monthHeading).toBeVisible();
    const initialMonth = (await monthHeading.innerText()).trim();

    // Vertikales Wischen darf Monat nicht wechseln
    await dispatchTouchSwipe('#monatskalender [data-calendar-swipe-grid="compact"]', 12, -110);
    await expect(monthHeading).toHaveText(initialMonth);

    // Nach links wischen -> nächster Monat; nach rechts -> zurück zum Ausgangsmonat
    await dispatchTouchSwipe('#monatskalender [data-calendar-swipe-grid="compact"]', -110, 8);
    await expect(monthHeading).not.toHaveText(initialMonth);
    await dispatchTouchSwipe('#monatskalender [data-calendar-swipe-grid="compact"]', 110, -6);
    await expect(monthHeading).toHaveText(initialMonth);

    // 2. Vollbildmodus auf /: links/rechts wischen & Tagesdetails-Panel schützt vor Fehlwischen
    await page.locator('#calendar-expand-btn').click();
    await expect(page.locator('#monatskalender')).toHaveClass(/wcs-calendar-card-expanded/);

    await dispatchTouchSwipe('#monatskalender [data-calendar-swipe-grid="fullscreen"]', -120, 6);
    await expect(monthHeading).not.toHaveText(initialMonth);
    await dispatchTouchSwipe('#monatskalender [data-calendar-swipe-grid="fullscreen"]', 120, -6);
    await expect(monthHeading).toHaveText(initialMonth);

    // Wischen innerhalb der offenen Tagesdetails darf Monat nicht wechseln
    const activeDay = page.locator('#monatskalender button[data-calendar-day]:not([disabled])').first();
    await activeDay.click();
    await expect(page.locator('#calendar-day-details')).toBeVisible();
    await dispatchTouchSwipe('#calendar-day-details', -120, 4);
    await expect(monthHeading).toHaveText(initialMonth);

    // Kein horizontaler Überlauf im Vollbild nach Wischen
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // 3. Standalone-Seite /kalender/ (Monatskalender-Tab): links/rechts wischen
    await page.goto('/kalender/?view=calendar&city=all', { waitUntil: 'domcontentloaded' });
    const standaloneHeading = page.locator('#monatskalender h3');
    await expect(page.locator('#monatskalender [data-calendar-swipe-grid="standalone"]')).toBeVisible({
      timeout: 10_000,
    });
    const standaloneMonth = (await standaloneHeading.innerText()).trim();
    await dispatchTouchSwipe('#monatskalender [data-calendar-swipe-grid="standalone"]', -120, 5);
    await expect(standaloneHeading).not.toHaveText(standaloneMonth);
    await dispatchTouchSwipe('#monatskalender [data-calendar-swipe-grid="standalone"]', 120, -5);
    await expect(standaloneHeading).toHaveText(standaloneMonth);

    expect(pageErrors).toEqual([]);
  });

  test('Header-Logo & Dark-Mode-Umschalter auf allen Unterseiten (/karte/, /kalender/, /bpm/, /events/…) sind konsistent zu index.html', async ({
    page,
    isMobile,
  }) => {
    const expectedLogoSize = isMobile ? 40 : 48;

    const hasPinkRing = (shadow: string) =>
      /(?:rgba?\(232,\s*62,\s*140|oklab\(0\.636\d*\s+0\.214\d*\s+-0\.009\d*)[^)]*\)\s+0px 0px 0px 3px/.test(
        shadow,
      );

    const readThemeToggleState = async (expectedMode: 'light' | 'dark') => {
      // Maus wegbewegen, damit :hover nach .click() den Grundzustand nicht verfälscht
      await page.mouse.move(0, 0);
      const expectedBg = expectedMode === 'dark' ? 'rgb(22, 30, 49)' : 'rgb(226, 232, 243)';
      const expectedColor = expectedMode === 'dark' ? 'rgb(226, 232, 240)' : 'rgb(22, 30, 49)';

      const readOnce = () =>
        page.locator('#theme-toggle-btn').evaluate((el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          const canvas = document.createElement('canvas');
          canvas.width = 1;
          canvas.height = 1;
          const ctx = canvas.getContext('2d');
          const toRgb = (val: string) => {
            if (!ctx) return val;
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = val;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
            return `rgb(${r}, ${g}, ${b})`;
          };
          const isIconVisible = (selector: string) => {
            const icon = el.querySelector(selector);
            if (!icon) return false;
            const ics = getComputedStyle(icon);
            const ir = icon.getBoundingClientRect();
            return ics.display !== 'none' && Math.round(ir.width) === 20 && Math.round(ir.height) === 20;
          };
          return {
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            borderRadius: cs.borderRadius,
            backgroundColor: toRgb(cs.backgroundColor),
            color: toRgb(cs.color),
            ariaLabel: el.getAttribute('aria-label'),
            text: (el.textContent || '').trim(),
            moonVisible: isIconVisible('svg[data-theme-icon="moon"]'),
            sunVisible: isIconVisible('svg[data-theme-icon="sun"]'),
          };
        });

      await expect
        .poll(
          async () => {
            const s = await readOnce();
            return `${s.backgroundColor}|${s.color}`;
          },
          { timeout: 2000 },
        )
        .toBe(`${expectedBg}|${expectedColor}`);

      return readOnce();
    };

    // 1. Startseite (/): Referenzwerte für Theme-Umschalter (Hell & Dunkel) + schlichtes Header-Logo
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10_000 });
    const homeHeaderLogo = page.locator('header [data-logo-variant="header"]');
    await expect(homeHeaderLogo).toBeVisible();
    const homeHeaderStyle = await homeHeaderLogo.evaluate((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { boxShadow: s.boxShadow, width: Math.round(r.width), height: Math.round(r.height) };
    });
    expect(homeHeaderStyle.width).toBe(expectedLogoSize);
    expect(homeHeaderStyle.height).toBe(expectedLogoSize);
    expect(hasPinkRing(homeHeaderStyle.boxShadow)).toBe(false);

    const homeToggleLight = await readThemeToggleState('light');
    expect(homeToggleLight.text).toBe('');
    expect(homeToggleLight.moonVisible).toBe(true);
    expect(homeToggleLight.sunVisible).toBe(false);
    expect(homeToggleLight.ariaLabel).toBe('Zum Dunkelmodus wechseln');

    await page.locator('#theme-toggle-btn').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    const homeToggleDark = await readThemeToggleState('dark');
    expect(homeToggleDark.text).toBe('');
    expect(homeToggleDark.sunVisible).toBe(true);
    expect(homeToggleDark.moonVisible).toBe(false);
    expect(homeToggleDark.ariaLabel).toBe('Zum Hellmodus wechseln');

    // Zurück in Hellmodus für die Unterseiten-Prüfung
    await page.locator('#theme-toggle-btn').click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Detailseiten-URL aus der Startseite ermitteln
    const detailHref = await page
      .locator('#veranstaltungen article a[href^="/events/"]')
      .first()
      .getAttribute('href');
    expect(detailHref).toBeTruthy();

    // 2. Eigenständige Unterseiten (/planer/, /events/, /karte/, /kalender/, /wsdc/, /veranstalter/, /bpm/): identisches Header-Logo wie auf index.html + identischer Theme-Umschalter
    for (const path of ['/events/', '/karte/', '/kalender/', '/wsdc/', '/veranstalter/', '/bpm/']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const subLogo = page.locator('header [data-logo-variant="header"]');
      await expect(subLogo).toBeVisible();
      const style = await subLogo.evaluate((el) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const img = el.querySelector('img');
        const imgStyle = img ? getComputedStyle(img) : null;
        return {
          boxShadow: s.boxShadow,
          width: Math.round(r.width),
          height: Math.round(r.height),
          objectFit: imgStyle?.objectFit ?? null,
        };
      });
      expect(style.width).toBe(expectedLogoSize);
      expect(style.height).toBe(expectedLogoSize);
      expect(hasPinkRing(style.boxShadow)).toBe(false);
      if (style.objectFit) {
        expect(style.objectFit).toBe('cover');
      }

      expect(await readThemeToggleState('light')).toEqual(homeToggleLight);

      await page.locator('#theme-toggle-btn').click();
      await expect(page.locator('html')).toHaveClass(/dark/);
      expect(await readThemeToggleState('dark')).toEqual(homeToggleDark);

      await page.locator('#theme-toggle-btn').click();
      await expect(page.locator('html')).not.toHaveClass(/dark/);
    }

    // 3. Statische Event-Detailseite (/events/<slug>/) – identisches Header-Logo wie auf index.html, Theme-Umschalter (Hell & Dunkel), Datum & kein Überlauf
    await page.goto(detailHref!, { waitUntil: 'domcontentloaded' });
    const detailLogo = page.locator('header .brand-logo[data-logo-variant="header"]');
    await expect(detailLogo).toBeVisible();
    const detailLight = await detailLogo.evaluate((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const img = el.querySelector('img');
      const imgStyle = img ? getComputedStyle(img) : null;
      return {
        boxShadow: s.boxShadow,
        width: Math.round(r.width),
        height: Math.round(r.height),
        objectFit: imgStyle?.objectFit ?? null,
        transform: imgStyle?.transform ?? null,
      };
    });
    expect(detailLight.width).toBe(expectedLogoSize);
    expect(detailLight.height).toBe(expectedLogoSize);
    expect(hasPinkRing(detailLight.boxShadow)).toBe(false);
    if (detailLight.objectFit) {
      expect(detailLight.objectFit).toBe('cover');
      expect(detailLight.transform).not.toBe('none');
    }

    // Theme-Umschalter im Hellmodus exakt identisch zur Startseite
    expect(await readThemeToggleState('light')).toEqual(homeToggleLight);

    // Hauptevent-Datum/Uhrzeit ist genauso pink & fett formatiert wie bei den weiteren regionalen Events
    const mainDateEl = page.locator('article.card .meta-value-date');
    await expect(mainDateEl).toBeVisible();
    const lightDateStyles = await page.evaluate(() => {
      const mainEl = document.querySelector('article.card .meta-value-date');
      const relEl = document.querySelector('.related-card:not(.related-card-wsdc):not(.related-card-pro) .related-date');
      const mainCs = mainEl ? getComputedStyle(mainEl) : null;
      const relCs = relEl ? getComputedStyle(relEl) : null;
      return {
        mainColor: mainCs?.color ?? null,
        mainWeight: mainCs?.fontWeight ?? null,
        relColor: relCs?.color ?? null,
        relWeight: relCs?.fontWeight ?? null,
      };
    });
    expect(lightDateStyles.mainColor).toBe('rgb(209, 41, 118)');
    expect(lightDateStyles.mainWeight).toBe('700');
    if (lightDateStyles.relColor) {
      expect(lightDateStyles.mainColor).toBe(lightDateStyles.relColor);
      expect(lightDateStyles.mainWeight).toBe(lightDateStyles.relWeight);
    }

    // Dunkelmodus auf Detailseite prüfen: identischer Theme-Umschalter + schlichtes Header-Logo + pinkes Datum (wcsPink-400 wie „Mehr anzeigen“)
    await page.locator('#theme-toggle-btn').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(await readThemeToggleState('dark')).toEqual(homeToggleDark);
    const detailDarkShadow = await detailLogo.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(hasPinkRing(detailDarkShadow)).toBe(false);
    const darkDateStyles = await page.evaluate(() => {
      const mainEl = document.querySelector('article.card .meta-value-date');
      const relEl = document.querySelector('.related-card:not(.related-card-wsdc):not(.related-card-pro) .related-date');
      return {
        mainColor: mainEl ? getComputedStyle(mainEl).color : null,
        relColor: relEl ? getComputedStyle(relEl).color : null,
      };
    });
    expect(darkDateStyles.mainColor).toBe('rgb(244, 114, 182)');
    if (darkDateStyles.relColor) {
      expect(darkDateStyles.relColor).toBe('rgb(244, 114, 182)');
    }

    // Kein horizontaler Überlauf auf der Detailseite
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
  });

  test('Abonnierbare Kalender-Feeds (.ics) & Abo-Modal auf / und /kalender/', async ({
    page,
    request,
  }) => {
    const expectedFeeds = [
      'region-termine.ics',
      'region-partys.ics',
      'pro-events-de.ics',
      'wsdc-de.ics',
      'wsdc-dach.ics',
      'wsdc-europa.ics',
    ];

    for (const filename of expectedFeeds) {
      const res = await request.get(`/feeds/${filename}`);
      expect(res.status(), `/feeds/${filename} sollte erreichbar sein`).toBe(200);
      const body = await res.text();
      expect(body).toContain('BEGIN:VCALENDAR');
      expect(body).toContain('BEGIN:VTIMEZONE');
      expect(body).toContain('TZID:Europe/Berlin');
      expect(body).toContain('END:VCALENDAR');
    }

    // Startseite: Abo-Modal über Hero-Button öffnen
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#open-calendar-subscribe-hero')).toBeVisible();
    await page.locator('#open-calendar-subscribe-hero').click();
    const modal = page.locator('#calendar-subscribe-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('[data-feed-id="dynamic"]')).toBeVisible();
    await expect(
      modal.locator('[data-feed-id="dynamic"] a[href^="webcal://"][href*="/api/feed.ics?"]'),
    ).toBeVisible();
    await expect(modal.locator('[data-feed-id]:not([data-feed-id="dynamic"])')).toHaveCount(6);
    await expect(
      modal.locator('a[href="webcal://www.wcs-hannover.de/feeds/region-termine.ics"]'),
    ).toBeVisible();
    await expect(
      modal.locator('a[href*="calendar.google.com/calendar/r?cid="]').first(),
    ).toBeVisible();

    // Schließt sauber per Escape
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);

    // Aktionsleiste: "Kalender abonnieren" ist der linkeste Knopf und öffnet ebenfalls das Modal
    const actionBtn = page.locator('#open-calendar-subscribe-btn');
    await expect(actionBtn).toBeVisible();
    const isLeftmost = await actionBtn.evaluate(
      (el) => el.parentElement?.firstElementChild === el,
    );
    expect(isLeftmost).toBe(true);
    await actionBtn.click();
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);

    // /kalender/ (Monatskalender-Tab): Abo-Modal über Hero-CTA, Header-Button neben Vollbild & im Vollbildmodus öffnen
    await page.goto('/kalender/?view=calendar', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#kalender-hero-subscribe-btn')).toBeVisible();
    await page.locator('#kalender-hero-subscribe-btn').click();
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);

    await expect(page.locator('#calendar-subscribe-btn')).toBeVisible();
    await page.locator('#calendar-expand-btn').click();
    await expect(page.locator('#monatskalender.wcs-calendar-card-expanded')).toBeVisible();
    await expect(page.locator('#calendar-subscribe-btn')).toBeVisible();
    await page.locator('#calendar-subscribe-btn').click();
    await expect(modal).toBeVisible();
    // Erstes Escape schließt nur das Abo-Modal, Vollbild bleibt offen
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await expect(page.locator('#monatskalender.wcs-calendar-card-expanded')).toBeVisible();
    // Zweites Escape schließt Vollbild
    await page.keyboard.press('Escape');
    await expect(page.locator('#monatskalender.wcs-calendar-card-expanded')).toHaveCount(0);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
  });

  test('iPad-Querformat (1024px & 1180px): Event-Planer & Veranstaltungen direkt im Header, Rest im Menü', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Tablet-Querformat wird im Desktop-Projekt mit expliziter Viewport-Breite geprüft');

    for (const width of [1024, 1180]) {
      await page.setViewportSize({ width, height: 768 });
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      const header = page.locator('header').first();
      const brand = header.locator('a[href="#"]').first();
      const nav = header.locator('nav[aria-label="Hauptnavigation"]');
      const plannerBtn = page.locator('#nav-planner-dropdown-btn');
      const eventsLink = nav.locator('a', { hasText: 'Veranstaltungen' });
      const historyLink = nav.locator('a', { hasText: 'Geschichte' });
      const impressumLink = nav.locator('a', { hasText: 'Impressum & Kontakt' });
      const shopLink = nav.locator('a', { hasText: 'Shop' });
      const mobileMenuBtn = page.locator('#mobile-menu-btn');
      const actions = page.locator('#open-submit-modal-nav');

      await expect(nav).toBeVisible();
      await expect(plannerBtn).toBeVisible();
      await expect(eventsLink).toBeVisible();
      await expect(historyLink).toBeHidden();
      await expect(impressumLink).toBeHidden();
      await expect(shopLink).toBeHidden();
      await expect(mobileMenuBtn).toBeVisible();

      // Keine Überlappung zwischen Logo, Navigation und Aktionsleiste + kein horizontaler Überlauf
      const [brandBox, navBox, actionsBox] = await Promise.all([
        brand.boundingBox(),
        nav.boundingBox(),
        actions.boundingBox(),
      ]);
      expect(brandBox).not.toBeNull();
      expect(navBox).not.toBeNull();
      expect(actionsBox).not.toBeNull();
      expect(brandBox!.x + brandBox!.width).toBeLessThanOrEqual(navBox!.x);
      expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(actionsBox!.x);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

      // Aufgeklapptes Menü zeigt auf lg nur die übrigen 3 Einträge (keine Duplikate)
      await mobileMenuBtn.click();
      const drawer = page.locator('#mobile-menu');
      await expect(drawer).toBeVisible();
      await expect(drawer.locator('a', { hasText: 'Veranstaltungen' })).toBeHidden();
      await expect(drawer.locator('a', { hasText: 'Geschichte' })).toBeVisible();
      await expect(drawer.locator('a', { hasText: 'Impressum & Kontakt' })).toBeVisible();
      await expect(drawer.locator('a', { hasText: 'Shop' })).toBeVisible();
      await mobileMenuBtn.click();
      await expect(drawer).toHaveCount(0);
    }
  });

  test('Interne Datenstatistik im Admin-Dashboard (/admin/?tab=stats) zeigt Länder- & Städte-Drilldown; /stats/ ist nicht mehr öffentlich', async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.route('**/api/admin/**', async (route) => {
      const url = route.request().url();
      let body: Record<string, unknown> = { ok: true };
      if (url.includes('/api/admin/overview')) {
        body = {
          ok: true,
          eventCount: 541,
          pendingSubmissions: 0,
          openWhatsappRequests: 0,
          adminEmail: 'rolf@example.org',
          authMethod: 'cloudflare-access',
          meta: {},
        };
      } else if (url.includes('/api/admin/submissions')) {
        body = { ok: true, count: 0, submissions: [] };
      } else if (url.includes('/api/admin/whatsapp')) {
        body = { ok: true, count: 0, requests: [] };
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });

    await page.goto('/admin/?tab=stats&lang=de');
    await expect(page).toHaveURL(/tab=inventory/);

    // noindex, nofollow sicherstellen
    const robotsMeta = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robotsMeta).toBe('noindex, nofollow');

    // KPI-Karten, Kontinent × Kategorie Matrix & vereinte Datenqualität werden auf „Datenbestand“ geladen (ohne Event-Planer-Link)
    await expect(page.locator('#stats-kpi-grid')).toBeVisible();
    await expect(page.locator('#stats-continent-matrix')).toBeVisible();
    await expect(page.locator('#stats-enrichment-coverage')).toBeVisible();
    await expect(page.locator('[data-admin-stats-section] a[href="/events/"]')).toHaveCount(0);
    const totalEventsText = await page.locator('[data-stat="total-events"]').textContent();
    const globalTotal = Number((totalEventsText || '').replace(/\./g, ''));
    expect(globalTotal).toBeGreaterThan(0);

    const countryCountText = await page.locator('[data-stat="country-count"]').textContent();
    expect(Number(countryCountText)).toBeGreaterThan(0);

    // Interaktiver Kontinent-Filter & Matrix-Umschalter (Absolut / % je Kontinent)
    await page.locator('[data-inventory-continent-pill="na"]').click();
    const naTotalText = await page.locator('[data-stat="total-events"]').textContent();
    const naTotal = Number((naTotalText || '').replace(/\./g, ''));
    expect(naTotal).toBeGreaterThan(0);
    expect(naTotal).toBeLessThan(globalTotal);
    await page.locator('[data-matrix-mode="pct"]').click();
    await expect(page.locator('[data-matrix-continent="na"]')).toContainText('%');
    await page.locator('[data-inventory-continent-pill="all"]').click();
    await expect(page.locator('[data-stat="total-events"]')).toHaveText(totalEventsText || '');

    // KPI-Delta-Badges & Greenfield Zeitverlaufs-Chart (Wachstum & Dynamik) aus stats-history.json
    await expect(page.locator('[data-stat-delta="total"]')).toBeVisible();
    const timelineSection = page.locator('#stats-timeline-section');
    await expect(timelineSection).toBeVisible();
    await expect(timelineSection.locator('#stats-momentum-kpis')).toBeVisible();
    await expect(timelineSection.locator('svg[role="img"]')).toBeVisible();
    await timelineSection.locator('[data-timeline-tab="mix"]').click();
    await expect(timelineSection).toContainText('Kurse');
    await expect(timelineSection).toContainText('Partys / Socials');
    await expect(timelineSection).toContainText('WSDC');
    await timelineSection.locator('[data-timeline-scale="pct"]').click();
    await expect(timelineSection.locator('[data-timeline-scale="pct"]')).toHaveAttribute('aria-pressed', 'true');
    const kurseToggle = timelineSection.locator('[data-timeline-series="kurse"]');
    await expect(kurseToggle).toHaveAttribute('aria-pressed', 'true');
    await kurseToggle.click();
    await expect(kurseToggle).toHaveAttribute('aria-pressed', 'false');
    await timelineSection.locator('[data-timeline-tab="continents"]').click();
    await expect(timelineSection).toContainText('Europa');
    await expect(timelineSection).toContainText('Nordamerika');
    const excludeEuBtn = timelineSection.locator('[data-timeline-exclude-eu="true"]');
    await expect(excludeEuBtn).toHaveAttribute('aria-pressed', 'false');
    await excludeEuBtn.click();
    await expect(excludeEuBtn).toHaveAttribute('aria-pressed', 'true');
    await timelineSection.locator('[data-timeline-tab="reach"]').click();
    await expect(timelineSection).toContainText('Städte');
    await expect(timelineSection).toContainText('Länder mit Socials');
    await timelineSection.locator('[data-timeline-range="7d"]').click();
    await timelineSection.locator('[data-timeline-range="all"]').click();

    // 4-Sprachen-Ampel, priorisierte Hebel & Qualitäts-Reifegrad nach Kontinent
    const enrichmentSection = page.locator('#stats-enrichment-coverage');
    for (const lang of ['en', 'de', 'fr', 'pl']) {
      await expect(enrichmentSection.locator(`[data-lang-coverage="${lang}"]`)).toBeVisible();
    }
    await expect(enrichmentSection.locator('#stats-enrichment-levers')).toBeVisible();
    await expect(enrichmentSection).toContainText('WSDC Trainer-Lineups');
    await expect(enrichmentSection).toContainText('Strukturierte Kursfelder');
    await expect(enrichmentSection.locator('[data-lever-copy-prompt="wsdc-lineups"]')).toBeVisible();
    await expect(enrichmentSection.locator('[data-lever-deeplink="wsdc-lineups"]')).toHaveAttribute(
      'href',
      /^antigravity:\/\/open\?prompt=/,
    );
    await expect(enrichmentSection.locator('[data-lever-open="wsdc-lineups"]')).toBeVisible();
    await expect(enrichmentSection.locator('#stats-quality-continent-matrix')).toBeVisible();

    // Klick auf Hebel-Aktion öffnet gefilterte Datenpflege-Ansicht
    await enrichmentSection.locator('[data-lever-open="wsdc-lineups"]').click();
    await expect(page).toHaveURL(/tab=events/);
    await expect(page).toHaveURL(/missing=trainer/);
    await expect(page.locator('[data-events-filter-reset]')).toBeVisible();
    await page.locator('[data-events-filter-reset]').click();
    await expect(page.locator('[data-events-filter-reset]')).toHaveCount(0);
    await page.locator('[data-admin-nav=sidebar] [data-admin-tab=inventory]').click();

    // Wechsel in „Seeding & Karte“ (ohne Event-Planer-Knopf)
    await page.locator('[data-admin-nav=sidebar] [data-admin-tab=seeding]').click();
    await expect(page).toHaveURL(/tab=seeding/);
    await expect(page.locator('[data-admin-stats-section] a[href="/events/"]')).toHaveCount(0);

    // Deutschland-Zeile anklicken -> Städte-Drilldown öffnet sich
    const deRow = page.locator('#stats-country-DE');
    await expect(deRow).toBeVisible();
    await deRow.click();
    await expect(page.locator('#stats-countries-table')).toContainText('Städte in Deutschland');
    await expect(page.locator('#stats-countries-table')).toContainText('Hannover');

    // Seeding-Radar sichtbar & Crawler-Abdeckungskarte enthält Kurse/Workshops/Sonstiges + Aktualität-Modus
    await expect(page.locator('#stats-freshness-radar')).toBeVisible();
    await expect(page.locator('#stats-seeding-radar')).toBeVisible();
    await expect(page.locator('[data-coverage-filter="course"]')).toBeVisible();
    await expect(page.locator('[data-coverage-filter="workshop"]')).toBeVisible();
    await expect(page.locator('[data-coverage-filter="other"]')).toBeVisible();
    await page.locator('[data-coverage-filter="workshop"]').click();
    await expect(page.locator('[data-coverage-filter="workshop"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-coverage-filter="other"]').click();
    await expect(page.locator('[data-coverage-filter="other"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-coverage-mode="freshness"]').click();
    await expect(page.locator('[data-coverage-mode="freshness"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-coverage-mode="coverage"]').click();
    await page.locator('[data-coverage-filter="all"]').click();

    // Länder-Filterbar zeigt alle 6 Kontinente (statt „Global“) und filtert korrekt
    for (const code of ['eu', 'na', 'sa', 'as', 'oc', 'af']) {
      await expect(page.locator(`[data-country-scope-filter="${code}"]`)).toBeVisible();
    }
    await page.locator('[data-country-scope-filter="na"]').click();
    await expect(page.locator('#stats-country-US')).toBeVisible();
    await expect(page.locator('#stats-country-DE')).toHaveCount(0);
    await page.locator('[data-country-scope-filter="all"]').click();

    // Filter „Seeding-Kandidaten“ -> ersten Kandidaten aufklappen -> Begründung & max. 3 Maßnahmen sichtbar
    await page.getByRole('button', { name: 'Seeding-Kandidaten' }).click();
    const firstCandidateRow = page.locator('#stats-countries-table tbody tr[id^="stats-country-"]').first();
    await expect(firstCandidateRow).toBeVisible();
    await firstCandidateRow.click();
    const recBox = page.locator('[data-seeding-recommendation]').first();
    await expect(recBox).toBeVisible();
    await expect(recBox).toContainText('Warum Seeding-Kandidat?');
    await expect(recBox).toContainText('Vorgeschlagene Maßnahmen');
    const actionItems = recBox.locator('[data-seeding-action]');
    const actionItemsCount = await actionItems.count();
    expect(actionItemsCount).toBeGreaterThanOrEqual(1);
    expect(actionItemsCount).toBeLessThanOrEqual(3);

    const firstAction = actionItems.first();
    const firstActionId = await firstAction.getAttribute('data-seeding-action');
    expect(firstActionId).toMatch(/^[A-Z]{2}-(SEED|CLUSTER|ORGS|CHECK)$/);
    const deepLinkHref = await firstAction.locator('[data-deeplink-action]').getAttribute('href');
    expect(deepLinkHref).toMatch(/^antigravity:\/\/open\?prompt=/);
    await expect(firstAction.locator('[data-copy-action]')).toBeVisible();

    // Checkbox anhaken -> Sammel-Auswahl-Leiste erscheint inkl. ID & Deep-Link
    await firstAction.locator('input[type="checkbox"]').check();
    const batchBar = page.locator('#stats-batch-bar');
    await expect(batchBar).toBeVisible();
    await expect(batchBar).toContainText(firstActionId!);
    const batchDeepLinkHref = await page.locator('#stats-batch-deeplink').getAttribute('href');
    expect(batchDeepLinkHref).toMatch(/^antigravity:\/\/open\?prompt=/);
    await page.locator('#stats-batch-clear').click();
    await expect(batchBar).toHaveCount(0);

    // /stats/ darf NICHT in sitemap.xml stehen
    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.ok()).toBeTruthy();
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).not.toContain('/stats/');
  });

  test('Seeding-Radar zeigt Aktualitäts-Warnungen, Nur-Seed-Länder, Schedule-Check & Länder-Drilldown', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const nowIso = '2026-12-29T12:00:00Z';
    const recentIso = '2026-12-29T04:00:00Z';
    const lastRunBySource: Record<string, string> = {
      regional: '2026-12-20T02:00:00Z', // überfällig
      wsdc_pro: recentIso,
      wsdc_global: recentIso,
      courses_de: recentIso,
      courses_at: recentIso,
      courses_pl: recentIso,
      courses_fr: recentIso,
      courses_eu_nord: recentIso,
      courses_benelux: recentIso,
      courses_uk: recentIso,
      courses_eu_ost: recentIso,
      courses_eu_sued: recentIso,
      courses_ca: recentIso,
      courses_au_nz: recentIso,
      courses_us_west: recentIso,
      courses_us_south: recentIso,
      courses_us_northeast: recentIso,
      courses_us_midwest: recentIso,
      courses_east_levant: recentIso,
      courses_asia_east_sea: recentIso,
      socials_nord_ost: recentIso,
      socials_west: recentIso,
      socials_sued: recentIso,
      socials_at_ch: recentIso,
      socials_nl: recentIso,
      socials_eu_west_fr_be: recentIso,
      socials_eu_west_uk_es: recentIso,
      socials_eu_nord: recentIso,
      socials_eu_ost: recentIso,
      socials_eu_sued: recentIso,
      socials_ca: recentIso,
      socials_au_nz: recentIso,
      socials_us_west: recentIso,
      socials_us_south: recentIso,
      socials_us_northeast: recentIso,
      socials_us_midwest: recentIso,
      socials_east_levant: recentIso,
      socials_asia_east_sea: recentIso,
      maintain_de_nord_ost: recentIso,
      maintain_de_west: recentIso,
      maintain_de_sued: recentIso,
      maintain_at_ch_li: recentIso,
      maintain_benelux: recentIso,
      maintain_fr: recentIso,
      maintain_gb_ie: recentIso,
      maintain_pl: recentIso,
      maintain_eu_nord: recentIso,
      maintain_eu_ost: recentIso,
      maintain_eu_sued: recentIso,
      maintain_ca: recentIso,
      maintain_au_nz: recentIso,
      maintain_asia_east_sea_levant: recentIso,
      maintain_us_west: recentIso,
      maintain_us_northeast: recentIso,
      maintain_us_midwest: recentIso,
      maintain_us_south: recentIso,
      radar_non_wsdc: recentIso,
      pro_dach_benelux: recentIso,
      pro_eu_west: recentIso,
      pro_eu_nord: recentIso,
      pro_eu_ost_sued: recentIso,
      pro_oceania: recentIso,
      pro_asia: recentIso,
      pro_na: recentIso,
      pro_latam_other: recentIso,
    };

    await page.route('**/api/admin/**', async (route) => {
      const url = route.request().url();
      let body: Record<string, unknown> = { ok: true };
      if (url.includes('/api/admin/overview')) {
        body = {
          ok: true,
          eventCount: 541,
          pendingSubmissions: 0,
          openWhatsappRequests: 0,
          adminEmail: 'rolf@example.org',
          authMethod: 'cloudflare-access',
          meta: {},
        };
      } else if (url.includes('/api/admin/submissions')) {
        body = { ok: true, count: 0, submissions: [] };
      } else if (url.includes('/api/admin/whatsapp')) {
        body = { ok: true, count: 0, requests: [] };
      } else if (url.includes('/api/admin/analytics')) {
        body = {
          ok: true,
          days: 90,
          generatedAt: nowIso,
          totals: { created: 5, updated: 2, enriched: 0, archived: 0, reactivated: 0, deleted: 0, runs: 10, failedRuns: 0 },
          tokens: { runsWithTokens: 0, tokensIn: 0, tokensOut: 0, cost: 0 },
          quality: { active: 541, noinfo: 0, noDescription: 0, noCoords: 0, noLink: 0 },
          daily: [],
          runs: [],
          overdue: Object.entries(lastRunBySource).map(([source, lastRunAt]) => ({
            source,
            lastRunAt,
            expectedHours: source === 'regional' ? 36 : 216,
            hoursSince: source === 'regional' ? 226 : 8,
            overdue: source === 'regional',
          })),
          ranking: [
            {
              source: 'maintain_eu_nord',
              runs: 5,
              emptyRuns: 5,
              emptyRate: 100,
              avgChanges: 0,
              totalCreated: 0,
              totalChanges: 0,
              failed: 0,
              lastRunAt: recentIso,
            },
          ],
          lastRunBySource,
          countryActivity: {
            DE: { lastChangeAt: recentIso, changesInWindow: 3, createdInWindow: 1, lastVerifiedAt: recentIso, lastEventUpdatedAt: recentIso },
            NL: { lastChangeAt: '2026-10-01T10:00:00Z', changesInWindow: 0, createdInWindow: 0, lastVerifiedAt: null, lastEventUpdatedAt: null },
          },
          snapshots: [],
        };
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });

    await page.goto('/admin/?tab=seeding&lang=de');
    const freshnessRadar = page.locator('#stats-freshness-radar');
    await expect(freshnessRadar).toBeVisible();
    await expect(freshnessRadar.locator('[data-freshness-group="overdue"]')).toContainText('Deutschland');
    await expect(freshnessRadar.locator('[data-freshness-group="overdue"]')).toContainText('regional');

    // Alle überwachten Länder haben aktive Crons (keine seed-only-Gruppe mehr)
    await expect(freshnessRadar.locator('[data-freshness-group="seed-only"]')).toHaveCount(0);

    // Schedule-Check zeigt Quelle mit hoher Leerlauf-Quote
    const idleGroup = freshnessRadar.locator('[data-freshness-group="idle-sources"]');
    await idleGroup.locator('summary').click();
    await expect(idleGroup).toContainText('maintain_eu_nord');
    await expect(idleGroup).toContainText('100 %');

    // Länder-Tabelle: Spalte Aktualität + Drilldown Crawler-Box + Filter „Überfällig / Alt“
    await page.getByRole('button', { name: 'Überfällig / Alt' }).click();
    const deRow = page.locator('#stats-country-DE');
    await expect(deRow).toBeVisible();
    await expect(deRow.locator('[data-country-freshness="overdue"]')).toBeVisible();
    await deRow.click();
    const crawlerBox = page.locator('[data-country-crawler-box="DE"]');
    await expect(crawlerBox).toBeVisible();
    await expect(crawlerBox).toContainText('regional');
    await expect(crawlerBox).toContainText('wsdc_pro');
  });

  test('Hauptseite Timeline + Karte: Standort Amsterdam (50 km) zeigt Marker & Hover-Highlight', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 950 });
    await page.goto('/?home=amsterdam&reg=50', { waitUntil: 'domcontentloaded' });

    // Timeline ist auf Desktop direkt sichtbar (kein separater Liste/Timeline-Umschalter mehr)
    await expect(page.locator('#wsdc-pro-timeline')).toBeVisible({ timeout: 10_000 });

    // Aktive (nicht-gedimmte) Pins müssen für Amsterdam/50 km auf der Karte gerendert sein
    const activePins = page.locator('#events-map-container .wcs-map-pin:not(.wcs-map-pin-dimmed)');
    await expect(activePins.first()).toBeVisible({ timeout: 10_000 });
    expect(await activePins.count()).toBeGreaterThan(0);
    await expect(page.locator('#events-map-container .wcs-map-pin-dimmed')).toHaveCount(0);

    // Über ersten Timeline-Eintrag hovern -> passender Pin auf der Karte erhält Hover-Highlight
    const firstTimelineItem = page.locator('#wsdc-pro-timeline [data-timeline-event-id]').first();
    await expect(firstTimelineItem).toBeVisible();
    await firstTimelineItem.hover();
    await expect(page.locator('#events-map-container .wcs-map-pin.wcs-map-pin-hover')).toHaveCount(
      1,
      { timeout: 5_000 },
    );

    // Maus wegbewegen -> Highlight verschwindet wieder
    await page.mouse.move(0, 0);
    await expect(page.locator('#events-map-container .wcs-map-pin.wcs-map-pin-hover')).toHaveCount(
      0,
    );
  });

  test('Hauptseite Timeline: Klick auf Karte fokussiert Pin ohne Liste zu verschieben', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 950 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#wsdc-pro-timeline')).toBeVisible({ timeout: 10_000 });

    const items = page.locator('#wsdc-pro-timeline [data-timeline-event-id]');
    await expect(items.first()).toBeVisible({ timeout: 10_000 });
    const count = await items.count();
    const targetIndex = Math.min(4, Math.max(0, count - 1));
    const targetItem = items.nth(targetIndex);
    const mapBtn = targetItem.getByRole('button', { name: 'Karte', exact: true });
    await expect(mapBtn).toBeVisible();

    // Ziel-Event in den sichtbaren Bereich scrollen (typische Nutzer-Position weiter unten in der Timeline)
    await targetItem.scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);

    const before = await targetItem.evaluate((el) => ({
      scrollY: window.scrollY,
      top: el.getBoundingClientRect().top,
    }));

    await mapBtn.click();

    // Pin auf der Karte wird fokussiert/gepulst
    await expect(page.locator('#events-map-container .wcs-map-pin.wcs-map-pin-pulse')).toHaveCount(
      1,
      { timeout: 5_000 },
    );

    // Kurz warten, um sicherzustellen, dass kein verzögerter Smooth-Scroll die Liste verschiebt
    await page.waitForTimeout(350);

    const after = await targetItem.evaluate((el) => ({
      scrollY: window.scrollY,
      top: el.getBoundingClientRect().top,
    }));

    expect(Math.abs(after.scrollY - before.scrollY)).toBeLessThanOrEqual(2);
    expect(Math.abs(after.top - before.top)).toBeLessThanOrEqual(2);
  });

  test('Mehrsprachigkeit (DE/EN): /en/ Startseite, Sprachumschalter mit Query-Erhalt & hreflang', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/en/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#veranstaltungen')).toBeVisible();
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible({ timeout: 10_000 });

    // Reziproke hreflang-Tags vorhanden
    await expect(page.locator('link[rel="alternate"][hreflang="de"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/en/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
      'href',
      'https://www.wcs-hannover.de/',
    );

    // Englische UI-Texte & Footer-Navigation
    const footerNavLabels = await page.locator('footer nav a').allTextContents();
    expect(footerNavLabels.map((t) => t.trim())).toEqual([
      'Events',
      'History',
      'Contact & Imprint',
      'Shop',
    ]);

    // Hinweis auf deutschsprachige Event-Beschreibungen nur bei unübersetzten Events anzeigen
    await expect(page.locator('#veranstaltungen article').first()).toBeVisible();
    const trRes = await page.request.get('/data/translations-en.json');
    const translationsPayload = (await trRes.json()) as { count?: number };
    const germanHints = page.locator('[data-german-desc-hint="true"]');
    const hintCount = await germanHints.count();
    if ((translationsPayload.count || 0) === 0) {
      await expect(germanHints.first()).toBeVisible();
      await expect(germanHints.first()).toContainText('Description currently in German');
    } else if (hintCount > 0) {
      await expect(germanHints.first()).toContainText('Description currently in German');
    } else {
      await expect(germanHints).toHaveCount(0);
    }

    // Geschichte-, Impressum- & Kontakt-Sektionen sowie Modals auf /en/ sind ebenfalls auf Englisch
    await expect(page.locator('#geschichte h2')).toHaveText('What is West Coast Swing?');
    await expect(page.locator('#impressum h2')).toHaveText('Imprint & Contact');
    await expect(page.locator('#contact-submit-btn')).toHaveText('Send message');

    await page.locator('#open-whatsapp-modal-hero').click();
    await expect(page.locator('#whatsapp-modal-title')).toHaveText('Join the WhatsApp community');
    await page.keyboard.press('Escape');
    await expect(page.locator('#whatsapp-modal')).toHaveCount(0);

    // Kein horizontaler Überlauf auf /en/
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // Sprachumschalter auf /events/?wsdc=dach wechselt auf /en/events/?wsdc=dach und zurück
    await page.goto('/events/?wsdc=dach', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    if (isMobile) {
      await page.locator('#mobile-menu-btn').click();
      await page.locator('#mobile-menu a[hreflang="en"]').click();
    } else {
      await page.locator('#lang-switcher a[hreflang="en"]').click();
    }
    await expect(page).toHaveURL(/\/en\/events\/\?wsdc=dach$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toContainText('Event Planner');

    if (isMobile) {
      await page.locator('#mobile-menu-btn').click();
      await page.locator('#mobile-menu a[hreflang="de"]').click();
    } else {
      await page.locator('#lang-switcher a[hreflang="de"]').click();
    }
    await expect(page).toHaveURL(/\/events\/\?wsdc=dach$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');

    expect(pageErrors).toEqual([]);
  });

  test('Mehrsprachigkeit (DE/EN): alle /en/ Unterseiten & mehrsprachige sitemap.xml', async ({
    page,
    request,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const enRoutes: Array<{ path: string; deHref: string; heading: string }> = [
      { path: '/en/events/', deHref: 'https://www.wcs-hannover.de/events/', heading: 'Event Planner' },
      {
        path: '/en/calendar/',
        deHref: 'https://www.wcs-hannover.de/kalender/',
        heading: 'Calendar',
      },
      { path: '/en/map/', deHref: 'https://www.wcs-hannover.de/karte/', heading: 'Map' },
      {
        path: '/en/wsdc/',
        deHref: 'https://www.wcs-hannover.de/wsdc/',
        heading: 'Event Planner',
      },
      { path: '/en/bpm/', deHref: 'https://www.wcs-hannover.de/bpm/', heading: 'BPM' },
      {
        path: '/en/network/',
        deHref: 'https://www.wcs-hannover.de/netzwerk/',
        heading: 'Scene, Partners',
      },
    ];

    for (const route of enRoutes) {
      await page.goto(route.path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('h1').first()).toContainText(route.heading);
      await expect(page.locator('link[rel="alternate"][hreflang="de"]')).toHaveAttribute(
        'href',
        route.deHref,
      );
      await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
        'href',
        `https://www.wcs-hannover.de${route.path}`,
      );
    }

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.ok()).toBeTruthy();
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(sitemapXml).toContain('<loc>https://www.wcs-hannover.de/en/</loc>');
    expect(sitemapXml).toContain('<loc>https://www.wcs-hannover.de/en/events/</loc>');
    expect(sitemapXml).toContain('<loc>https://www.wcs-hannover.de/en/wsdc/</loc>');
    expect(sitemapXml).toContain('<loc>https://www.wcs-hannover.de/en/network/</loc>');
    expect(sitemapXml).toContain('hreflang="en" href="https://www.wcs-hannover.de/en/calendar/"');

    expect(pageErrors).toEqual([]);
  });

  test('HTML5 Teaser-Video („Kurz-Tour“) im Hero & über #geschichte öffnet R2-Modal und schließt per Escape', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.route('https://media.sugarpush.dance/**', (route) =>
      route.fulfill({ status: 204, body: '' }),
    );

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const heroBtn = page.locator('#open-teaser-video-hero');
    await expect(heroBtn).toBeVisible();
    await expect(heroBtn).toContainText('Kurz-Tour');

    // Vor dem Öffnen existiert kein <video>-Element (0 KB Traffic beim Seitenaufruf)
    await expect(page.locator('#teaser-video-modal')).toHaveCount(0);
    await expect(page.locator('#teaser-video-player')).toHaveCount(0);

    // Öffnen über Hero-Pill -> HTML5-Modal mit R2-MP4, WebP-Poster & EN-Untertiteln
    await heroBtn.click();
    const modal = page.locator('#teaser-video-modal');
    await expect(modal).toBeVisible();
    const videoEl = page.locator('#teaser-video-player');
    await expect(videoEl).toBeVisible();
    await expect(videoEl).toHaveAttribute(
      'poster',
      'https://media.sugarpush.dance/hannover/videos/wcs-hannover-teaser-v2.webp',
    );
    await expect(videoEl.locator('source')).toHaveAttribute(
      'src',
      'https://media.sugarpush.dance/hannover/videos/wcs-hannover-teaser-v2.mp4',
    );
    await expect(videoEl.locator('track[srclang="en"]')).toHaveAttribute(
      'src',
      'https://media.sugarpush.dance/hannover/videos/wcs-hannover-teaser-v2.en.vtt',
    );

    // Schließen per Escape
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);

    // Zweit-Anker über #geschichte öffnet dasselbe Modal
    const bannerBtn = page.locator('#open-teaser-video-banner-btn');
    await expect(bannerBtn).toBeVisible();
    await bannerBtn.click();
    await expect(modal).toBeVisible();
    await page.locator('#close-teaser-video-modal').click();
    await expect(modal).toHaveCount(0);

    // Englische Startseite (/en/) zeigt englische Labels & aktiviert EN-Untertitel standardmäßig
    await page.goto('/en/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#open-teaser-video-hero')).toContainText('Quick Tour');
    await page.locator('#open-teaser-video-hero').click();
    await expect(page.locator('#teaser-video-modal-title')).toContainText(
      'How West Coast Swing Hannover works',
    );
    await expect(page.locator('#teaser-video-player track[srclang="en"]')).toHaveAttribute(
      'default',
      '',
    );

    expect(pageErrors).toEqual([]);
  });

  test('Persönliche & teilbare Merkliste („Mein WCS-Jahr“) auf /planer/ und Detailseiten', async ({
    page,
  }) => {
    // 1. Auf /events/ (Timeline) ein Event merken und Persistenz nach Reload prüfen
    await page.goto('/events/', { waitUntil: 'domcontentloaded' });
    const firstToggle = page.locator('[data-watchlist-toggle]').first();
    await expect(firstToggle).toBeVisible();
    const firstId = await firstToggle.getAttribute('data-watchlist-toggle');
    expect(firstId).toBeTruthy();

    await firstToggle.click();
    await expect(firstToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#planner-watchlist-toggle')).toContainText('(1)');

    // Reload: localStorage-Persistenz prüfen
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#planner-watchlist-toggle')).toContainText('(1)');

    // Merklisten-Ansicht einschalten -> Toolbar mit Teilen & ICS-Export sichtbar
    await page.locator('#planner-watchlist-toggle').click();
    await expect(page.locator('#watchlist-toolbar')).toBeVisible();
    await expect(page.locator('#watchlist-toolbar')).toHaveAttribute('data-watchlist-mode', 'mine');
    await expect(page.locator('#watchlist-share-btn')).toBeVisible();
    await expect(page.locator('#watchlist-export-ics-btn')).toBeVisible();

    // 2. Geteilte Merklisten-URL (?saved=...) darf eigene Merkliste nicht überschreiben
    const payload = await page.evaluate(async () => {
      const res = await fetch('/data/events.json');
      return res.json();
    });
    const otherEvent = payload.events.find(
      (ev: { id: string; datum: string }) => ev.id !== firstId && Boolean(ev.datum),
    );
    expect(otherEvent).toBeTruthy();

    await page.goto(`/events/?saved=${encodeURIComponent(otherEvent.id)}`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('#watchlist-toolbar')).toHaveAttribute('data-watchlist-mode', 'shared');
    await expect(page.locator('#watchlist-import-btn')).toBeVisible();

    // Eigene localStorage-Liste enthält weiterhin nur firstId
    const beforeImport = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('wcs-saved-events-v1') || '[]'),
    );
    expect(beforeImport).toEqual([firstId]);

    // Übernehmen fügt otherEvent hinzu, ohne firstId zu verlieren
    await page.locator('#watchlist-import-btn').click();
    const afterImport = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('wcs-saved-events-v1') || '[]'),
    );
    expect(afterImport).toEqual([firstId, otherEvent.id]);

    // 3. Statische Detailseite liest & schreibt denselben localStorage-Key
    await page.goto('/events/', { waitUntil: 'domcontentloaded' });
    const detailLink = page
      .locator('main a[href^="/events/"]:not([href="/events/"]):not([href^="/events/?"])')
      .first();
    const detailHref = await detailLink.getAttribute('href');
    expect(detailHref).toBeTruthy();
    await page.goto(detailHref!, { waitUntil: 'domcontentloaded' });
    const detailBtn = page.locator('#detail-watchlist-btn');
    await expect(detailBtn).toBeVisible();
    const detailId = await detailBtn.getAttribute('data-watchlist-id');
    const wasPressed = (await detailBtn.getAttribute('aria-pressed')) === 'true';
    await detailBtn.click();
    await expect(detailBtn).toHaveAttribute('aria-pressed', wasPressed ? 'false' : 'true');
    const storedAfterDetail = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('wcs-saved-events-v1') || '[]'),
    );
    if (wasPressed) {
      expect(storedAfterDetail).not.toContain(detailId);
    } else {
      expect(storedAfterDetail).toContain(detailId);
    }
  });

  test('EventMap zeigt alle aktiven Filter-Bubbles (Regional, Pro, WSDC) vollständig im Kartenausschnitt auf / und /planer/', async ({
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

    // 1. Startseite (/) — Regional + Pro + WSDC (EU) & WSDC (Alle) + Vollbild
    if (!isMobile) {
      await page.setViewportSize({ width: 1280, height: 800 });
    }
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-planner-regional="region"]').click();
    await page.locator('[data-planner-pro="de"]').click();
    await page.locator('[data-planner-wsdc="eu"]').click();

    if (isMobile) {
      await page.locator('#mobile-tab-map').click();
    } else {
      await page.locator('#sidebar-tab-map').click();
    }
    await expect(page.locator('#events-map-container .wcs-map-pin').first()).toBeVisible({
      timeout: 10_000,
    });
    // Pink (Party), Teal (Pro Hannover), Violet (WSDC)
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    // Weltweit: WSDC = Alle muss ebenfalls vollständig in den Ausschnitt passen
    await page.locator('[data-planner-wsdc="all"]').click();
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    // Vollbild auf / muss alle aktiven Bubbles weiterhin vollständig einpassen
    await page.locator('#map-expand-btn').click();
    await expect(page.locator('#event-karte')).toHaveClass(/wcs-map-card-expanded/);
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);
    await page.locator('#map-expand-btn').click();

    // 2. Planer (/events/) — Karten-Tab mit kombinierten Filtern
    await page.goto('/events/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-planner-regional="region"]').click();
    await page.locator('[data-planner-pro="de"]').click();
    await page.locator('[data-planner-wsdc="eu"]').click();
    await page.locator('#planner-tab-map').click();
    await expect(page.locator('#events-map-container .wcs-map-pin').first()).toBeVisible({
      timeout: 10_000,
    });
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    await page.locator('[data-planner-wsdc="all"]').click();
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);

    // Option B: Kategorie „Partys“ darf aktive Pro- & WSDC-Events (z. B. WSDC = DE) nicht ausblenden
    await page.locator('[data-planner-wsdc="de"]').click();
    await page.locator('[data-planner-category="party"]').click();
    await assertAllPinsInsideMap(['rgb(232, 62, 140)', 'rgb(13, 148, 136)', 'rgb(124, 58, 237)']);
  });
});

