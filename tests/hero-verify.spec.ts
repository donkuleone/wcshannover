import { expect, test } from '@playwright/test';

/**
 * Community Hero: Bestätigungs-Seite (`/melden/#verify=<token>`, Phase 3) – API gemockt.
 */
const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEF';

async function open(page: import('@playwright/test').Page, path: string) {
  await page.goto('about:blank');
  await page.goto(`${path}#verify=${TOKEN}`);
}

test.describe('Community Hero: Meldung per Mail-Link bestätigen', () => {
  test('DE: erst Button, dann Veröffentlichung → „Dein Event ist live“', async ({ page }) => {
    const calls: unknown[] = [];
    await page.route('**/api/verify-submission', async (route) => {
      calls.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, state: 'published', eventUrl: 'https://www.wcs-hannover.de/events/test/' }),
      });
    });
    await open(page, '/melden/');
    await expect(page.getByText('Event bestätigen und veröffentlichen')).toBeVisible();
    expect(calls).toHaveLength(0); // Der bloße Aufruf der Seite löst nichts aus
    await page.getByRole('button', { name: 'Bestätigen & veröffentlichen' }).click();
    await expect(page.getByText('Dein Event ist live')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Event öffnen' })).toHaveAttribute('href', /events\/test/);
    expect(calls).toEqual([{ token: TOKEN }]);
  });

  test('EN: review state and error message', async ({ page }) => {
    await page.route('**/api/verify-submission', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, state: 'review' }) });
    });
    await open(page, '/en/submit/');
    await page.getByRole('button', { name: 'Confirm & publish' }).click();
    await expect(page.getByText('could not go live automatically')).toBeVisible();

    await page.unroute('**/api/verify-submission');
    await page.route('**/api/verify-submission', async (route) => {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, error: 'Dieser Bestätigungs-Link ist ungültig oder abgelaufen.' }),
      });
    });
    await open(page, '/en/submit/');
    await page.getByRole('button', { name: 'Confirm & publish' }).click();
    await expect(page.getByText('This confirmation link is invalid or has expired.')).toBeVisible();
  });
});
