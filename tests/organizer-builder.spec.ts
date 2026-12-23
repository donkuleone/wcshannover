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
    await page.getByRole('button', { name: 'Tickets', exact: true }).click();
    await expect(snippet).toContainText('show="tickets"');
    await expect
      .poll(async () => frame.locator('sugarpush-board').evaluate((el) => el.shadowRoot?.textContent ?? ''))
      .not.toMatch(/looking for a Leader|suchen einen Leader/);

    // Format Pinnwand-Liste + JS-Loader
    await page.locator('[data-embed-format="board"]').click();
    await page.getByRole('button', { name: /JS loader|JS-Loader/ }).click();
    await expect(snippet).toContainText('data-sugarpush-board');
    await expect(snippet).toContainText('data-limit="3"');
    await expect
      .poll(async () =>
        page
          .frameLocator('[data-embed-preview-frame]')
          .first()
          .locator('[data-sugarpush-board]')
          .evaluate((el) => (el.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ')),
      )
      .toContain('Alex');

    // Pop-up
    await page.locator('[data-embed-popup-open]').click();
    await expect(page.locator('[data-embed-popup]')).toBeVisible();
    // Escape erst wirksam, sobald der Listener registriert ist – bei Bedarf wiederholen (Flaky-Schutz)
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-embed-popup]')).toHaveCount(0, { timeout: 500 });
    }).toPass({ timeout: 8000 });
  });
});
