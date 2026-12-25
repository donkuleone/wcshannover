import { expect, test } from '@playwright/test';

test.describe('Veranstalter-Embed-Baukasten (/for-organizers/)', () => {
  test('Nudge-Generator zeigt Snippet und Live-Vorschau mit fiktiven Beispieldaten, Pop-up funktioniert', async ({ page }) => {
    // Läuft nur im Sugar-Push-Brand (`npm run test:e2e:sugarpush`), dort liegt die Seite unter /for-organizers/
    await page.goto('/for-organizers/', { waitUntil: 'domcontentloaded' });
    const builder = page.locator('[data-embed-builder]');
    await expect(builder).toBeVisible();

    // Standardformat Nudge, fiktives Midnight-Swing-Beispiel, keine echten IDs
    const snippet = page.locator('[data-embed-snippet]');
    await expect(snippet).toContainText('mode="nudge"');
    await expect(snippet).toContainText('ev-midnight-swing');
    await expect(snippet).not.toContainText('townswing');

    // Live-Vorschau zeigt Nudge mit Beispieldaten (Shadow DOM im iframe)
    const frame = page.frameLocator('[data-embed-preview-frame]').first();
    await expect(frame.locator('text=Midnight Swing').first()).toBeVisible();
    await expect(frame.locator('sugarpush-board')).toBeAttached();
    await expect
      .poll(async () =>
        frame.locator('sugarpush-board').evaluate((el) => (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ')),
      )
      .toMatch(/2 (tickets available|Tickets zur Weitergabe).*3 Follower/s);

    // Auf Tickets umstellen -> Snippet & Vorschau ändern sich
    await builder.getByRole('button', { name: 'Tickets', exact: true }).click();
    await expect(snippet).toContainText('show="tickets"');
    await expect
      .poll(async () => frame.locator('sugarpush-board').evaluate((el) => el.shadowRoot?.textContent ?? ''))
      .not.toMatch(/looking for a Leader|suchen einen Leader/);

    // Format Pinnwand-Liste + JS-Loader
    await page.locator('[data-embed-format="board"]').click();
    await page.getByRole('button', { name: /JS loader|JS-Loader/ }).click();
    await expect(snippet).toContainText('data-sugarpush-board');
    await expect(snippet).toContainText('data-limit="3"');
    await expect(snippet).toContainText('data-show="tickets"');
    await expect(snippet).not.toContainText('data-show-filters=');
    await expect
      .poll(async () =>
        page
          .frameLocator('[data-embed-preview-frame]')
          .first()
          .locator('[data-sugarpush-board]')
          .evaluate((el) => (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ')),
      )
      .toContain('Alex');

    // Filter-Buttons ausblenden -> data-show-filters="false", keine Pills und passender Titel im Shadow DOM
    await page.locator('[data-embed-field="show-filters"]').uncheck();
    await expect(snippet).toContainText('data-show-filters="false"');
    await expect
      .poll(async () =>
        page
          .frameLocator('[data-embed-preview-frame]')
          .first()
          .locator('[data-sugarpush-board]')
          .evaluate((el) => el.shadowRoot?.querySelectorAll('.sp-pill').length ?? -1),
      )
      .toBe(0);
    await expect
      .poll(async () =>
        page
          .frameLocator('[data-embed-preview-frame]')
          .first()
          .locator('[data-sugarpush-board]')
          .evaluate((el) => el.shadowRoot?.querySelector('.sp-title')?.textContent ?? ''),
      )
      .toMatch(/Ticket Swap|Ticket-Weitergabe/);

    // Pop-up
    await page.locator('[data-embed-popup-open]').click();
    await expect(page.locator('[data-embed-popup]')).toBeVisible();
    // Escape erst wirksam, sobald der Listener registriert ist – bei Bedarf wiederholen (Flaky-Schutz)
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-embed-popup]')).toHaveCount(0, { timeout: 500 });
    }).toPass({ timeout: 8000 });

    // Event-ID & Event-URL sind schreibgeschützt
    const eventIdField = page.locator('[data-embed-field="event-id"]');
    const eventUrlField = page.locator('[data-embed-field="event-url"]');
    await expect(eventIdField).toHaveAttribute('readonly', '');
    await expect(eventUrlField).toHaveAttribute('readonly', '');

    // Echtes Event über Combobox auswählen → ID & URL werden automatisch befüllt
    const searchInput = page.locator('#embed-event-search');
    await searchInput.click();
    const firstOption = page.locator('[data-board-picker-option]').first();
    await expect(firstOption).toBeVisible({ timeout: 8000 });
    const pickedId = await firstOption.getAttribute('data-board-picker-option');
    await firstOption.click();
    await expect(page.locator('[data-board-picker-selected]')).toBeVisible();
    const pickedTitle = (await page.locator('[data-board-picker-selected] p').first().textContent())?.trim() ?? '';
    if (pickedId) {
      await expect(eventIdField).toHaveValue(pickedId);
      await expect(snippet).toContainText(pickedId);
    }
    await expect(eventUrlField).toHaveValue(/https:\/\/sugarpush\.dance\/(de\/)?events\/.+#board$/);
    await expect(page.locator('[data-embed-preview-frame]').first()).toHaveAttribute('sandbox', /allow-popups/);
    if (pickedTitle) {
      await expect(page.frameLocator('[data-embed-preview-frame]').first().locator('.brand')).toHaveText(pickedTitle);
      await expect(page.getByText(pickedTitle).first()).toBeVisible();
    }

    // Sprache DE/EN aktualisiert die Event-URL automatisch mit
    await page.getByRole('button', { name: 'DE', exact: true }).click();
    await expect(eventUrlField).toHaveValue(/^https:\/\/sugarpush\.dance\/de\/events\/.+#board$/);
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await expect(eventUrlField).toHaveValue(/^https:\/\/sugarpush\.dance\/events\/.+#board$/);

    // Link-Format blendet Event-ID aus
    await page.locator('[data-embed-format="link"]').click();
    await expect(eventIdField).toHaveCount(0);

    // E-Mail-Badge-Format: 1 Zeile / 2 Zeilen & Ausgabeformate
    await page.locator('[data-embed-format="badge"]').click();
    await expect(page.locator('[data-embed-snippet]')).toContainText('/api/board-badge.png?');
    await expect(page.locator('[data-embed-snippet]')).toContainText('layout=1');
    await page.getByRole('button', { name: /2 lines|2 Zeilen/ }).click();
    await expect(page.locator('[data-embed-snippet]')).toContainText('layout=2');
    await page.getByRole('button', { name: /Image URL|Bild-URL/ }).click();
    await expect(page.locator('[data-embed-snippet]')).toContainText('https://sugarpush.dance/api/board-badge.png?');
    await page.getByRole('button', { name: 'Markdown' }).click();
    await expect(page.locator('[data-embed-snippet]')).toContainText('[![Community');

    // Auswahl löschen stellt Beispiel-Event wieder her
    await page.locator('[data-embed-format="nudge"]').click();
    await page.locator('[data-board-picker-clear]').click();
    await expect(eventIdField).toHaveValue('ev-midnight-swing');
    await expect(page.locator('[data-embed-preview-frame]').first()).toHaveAttribute('sandbox', 'allow-scripts');

    // Leer / < min Toggle zeigt den Hinweis, dass der Nudge ausgeblendet wird
    await page.locator('[data-embed-data-toggle]').getByRole('button', { name: /Empty|Leer/ }).click();
    await expect(
      page.frameLocator('[data-embed-preview-frame]').first().locator('.sp-hidden-hint'),
    ).toBeVisible();

    // River-City-Beispielansicht spiegelt den geteilten Leer-Zustand
    const mockupFrame = page.frameLocator('[data-mockup-live-board]').first();
    await expect(mockupFrame.locator('sugarpush-board')).toBeAttached();
    await expect
      .poll(async () =>
        mockupFrame.locator('sugarpush-board').evaluate((el) => (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ')),
      )
      .toMatch(/No active ticket or pair-up posts yet|Aktuell noch keine offenen Einträge/);

    // In der Großansicht von River City WCS zurück auf "Mit Einträgen" schalten
    await page.getByRole('button', { name: /Enlarge River City WCS|Mockup River City WCS/ }).click();
    const lightbox = page.locator('[data-mockup-lightbox]');
    await expect(lightbox).toBeVisible();
    await lightbox.locator('[data-mockup-lightbox-data-toggle]').getByRole('button', { name: /With entries|Mit Einträgen/ }).click();
    await expect
      .poll(async () =>
        lightbox
          .frameLocator('[data-mockup-live-board]')
          .first()
          .locator('sugarpush-board')
          .evaluate((el) => (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ')),
      )
      .toContain('Alex');
    await page.keyboard.press('Escape');
    await expect(lightbox).toHaveCount(0);

    // Und Midnight Swing rendert standardmäßig das echte Link-Snippet aus buildLinkHtml
    const linkMockupFrame = page.frameLocator('[data-mockup-live-link]').first();
    await expect(linkMockupFrame.locator('a')).toContainText(/Visit the community board|Zur Community-Pinnwand/);

    // Format-Umschalter oben im Header von Midnight Swing: Nudge -> Liste -> Link (ohne Großansicht zu öffnen)
    const midnightToggle = page.locator('[data-mockup-format-toggle="midnight"]');
    const midnightShowToggle = page.locator('[data-mockup-show-toggle="midnight"]');
    await expect(midnightShowToggle).toHaveCount(0); // im Link-Format ausgeblendet
    await midnightToggle.locator('[data-mockup-format="nudge"]').click();
    await expect(lightbox).toHaveCount(0);
    await expect(midnightShowToggle).toBeVisible();
    await expect(page.locator('[data-mockup-live-nudge]')).toBeVisible();
    await expect
      .poll(async () =>
        page
          .frameLocator('[data-mockup-live-nudge]')
          .first()
          .locator('sugarpush-board')
          .evaluate((el) => (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ')),
      )
      .toMatch(/2 (tickets available|Tickets zur Weitergabe).*3 Follower/s);

    // Filter-Modus "Tickets" blendet Partnergesuche im Nudge aus
    await midnightShowToggle.locator('[data-mockup-show="tickets"]').click();
    await expect
      .poll(async () =>
        page
          .frameLocator('[data-mockup-live-nudge]')
          .first()
          .locator('sugarpush-board')
          .evaluate((el) => (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ')),
      )
      .not.toMatch(/looking for a Leader|suchen einen Leader/);

    // Filter-Modus "Partner" zeigt nur Partnergesuche
    await midnightShowToggle.locator('[data-mockup-show="partners"]').click();
    await expect
      .poll(async () =>
        page
          .frameLocator('[data-mockup-live-nudge]')
          .first()
          .locator('sugarpush-board')
          .evaluate((el) => (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ')),
      )
      .toMatch(/3 Follower/);
    await midnightShowToggle.locator('[data-mockup-show="all"]').click();

    await midnightToggle.locator('[data-mockup-format="board"]').click();
    await expect(page.locator('[data-mockup-live-board]')).toHaveCount(2);

    // Format-Umschalter in River City WCS: Link -> Nudge -> Liste
    const riverToggle = page.locator('[data-mockup-format-toggle="rivercity"]');
    await riverToggle.locator('[data-mockup-format="link"]').click();
    await expect(page.locator('[data-mockup-show-toggle="rivercity"]')).toHaveCount(0);
    await expect(page.locator('[data-mockup-live-link]')).toHaveCount(1);
    await riverToggle.locator('[data-mockup-format="nudge"]').click();
    await expect(page.locator('[data-mockup-show-toggle="rivercity"]')).toBeVisible();
    await expect(page.locator('[data-mockup-live-nudge]')).toHaveCount(1);
    await riverToggle.locator('[data-mockup-format="board"]').click();
    await expect(page.locator('[data-mockup-live-board]')).toHaveCount(2);

    // Großansicht von Midnight Swing zeigt denselben Modus (Liste) inkl. Filter- & Datenumschalter
    await page.getByRole('button', { name: /Enlarge Midnight Swing|Mockup Midnight Swing/ }).click();
    await expect(lightbox).toBeVisible();
    await expect(lightbox.locator('[data-mockup-lightbox-show-toggle="midnight"]')).toBeVisible();
    await expect(lightbox.locator('[data-mockup-lightbox-data-toggle]')).toBeVisible();
    await lightbox.locator('[data-mockup-lightbox-show-toggle="midnight"] [data-mockup-show="tickets"]').click();
    await lightbox.locator('[data-mockup-lightbox-format-toggle="midnight"] [data-mockup-format="link"]').click();
    await expect(lightbox.locator('[data-mockup-lightbox-show-toggle="midnight"]')).toHaveCount(0);
    await expect(lightbox.locator('[data-mockup-lightbox-data-toggle]')).toHaveCount(0);
    await expect(lightbox.locator('[data-mockup-live-link]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(lightbox).toHaveCount(0);
    // Synchron zurück auf die Karte übernommen
    await expect(midnightToggle.locator('[data-mockup-format="link"]')).toHaveAttribute('aria-pressed', 'true');
  });
});
