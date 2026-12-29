import { expect, test } from '@playwright/test';

/**
 * Zweisprachiges Admin-UI (DE/EN): Sprache über `?lang=`, `localStorage` und den Header-Umschalter,
 * ohne Seitenwechsel (Cloudflare Access schützt nur `/admin/`). Die Admin-API wird gemockt.
 */
test.describe('Admin-UI: DE/EN', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(Boolean(isMobile), 'Sprachumschalter im Header ist ab sm sichtbar (Desktop-Projekt)');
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
      } else if (url.includes('/api/admin/edit-activity')) {
        body = { ok: true, count: 0, items: [] };
      } else if (url.includes('/api/admin/trusted-senders')) {
        body = {
          ok: true,
          entries: [],
          suggestions: [],
          minApproved: 5,
          authors: [
            {
              email: 'rolfkuhlemann@gmail.com',
              eventCount: 2,
              lastEventTitle: 'Test Social',
              lastApprovedAt: '2026-12-19',
              explicit: null,
              trusted: false,
              blocked: false,
              reason: 'none',
            },
          ],
        };
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await page.addInitScript(() => window.localStorage.removeItem('wcs-admin-locale'));
  });

  test('English via ?lang=en translates tabs and sets <html lang>', async ({ page }) => {
    await page.goto('/admin/?lang=en&tab=submissions');
    await expect(page.getByRole('button', { name: /^Event review/ })).toBeVisible();
    await expect(page.getByText('Freigabe-Warteschlange')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/Admin & Approval/);
    await expect(page.getByText('There are currently no open event submissions.')).toBeVisible();
  });

  test('German via ?lang=de keeps the original texts', async ({ page }) => {
    await page.goto('/admin/?lang=de&tab=submissions');
    await expect(page.getByRole('button', { name: /^Event-Prüfung/ })).toBeVisible();
    await expect(page.getByText('Aktuell keine offenen Event-Meldungen.')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  });

  test('header switcher changes the language without leaving /admin/ and persists it', async ({ page }) => {
    await page.goto('/admin/?lang=de');
    await expect(page.getByRole('button', { name: /^Event-Prüfung/ })).toBeVisible();

    await page.locator('#lang-switcher a[hreflang="en"]').click();
    await expect(page.getByRole('button', { name: /^Event review/ })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\//);
    expect(await page.evaluate(() => window.localStorage.getItem('wcs-admin-locale'))).toBe('en');

    await page.goto('/admin/'); // ohne ?lang → gespeicherte Sprache
    await expect(page.getByRole('button', { name: /^Event review/ })).toBeVisible();

    await page.locator('#lang-switcher a[hreflang="de"]').click();
    await expect(page.getByRole('button', { name: /^Event-Prüfung/ })).toBeVisible();
  });

  test('"Live changes & trust" tab is fully English incl. author trust controls', async ({ page }) => {
    await page.goto('/admin/?lang=en&tab=edits');
    await expect(page.getByRole('heading', { name: 'Trusted senders' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Authors \(from approved submissions\)/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Do not trust' })).toBeVisible();
    await expect(page.getByText('2/5 for auto-trust')).toBeVisible();
    for (const german of ['Vertrauenswürdige Absender', 'Nicht vertrauen', 'Autoren (aus freigegebenen Meldungen)']) {
      await expect(page.getByText(german)).toHaveCount(0);
    }
  });

  test('"Inventory" & "Seeding & Map" tabs are translated to English inside /admin/', async ({ page }) => {
    await page.goto('/admin/?lang=en&tab=stats');
    await expect(page).toHaveURL(/tab=inventory/);
    await expect(page.getByRole('button', { name: 'Inventory' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Seeding & Map' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Inventory & Quality' })).toBeVisible();
    await expect(page.locator('#stats-kpi-grid')).toBeVisible();
    await expect(page.locator('#stats-continent-matrix')).toBeVisible();
    await expect(page.locator('#stats-kpi-grid')).toContainText('All continents');
    await expect(page.locator('#stats-continent-matrix')).toContainText('Continent × Category');
    await expect(page.locator('#stats-continent-matrix')).toContainText('Global total');
    await expect(page.locator('#stats-timeline-section')).toContainText('Growth & momentum');
    await expect(page.locator('#stats-timeline-section')).toContainText('Category mix');
    await expect(page.locator('#stats-timeline-section')).toContainText('Globalization');
    await expect(page.locator('#stats-timeline-section')).toContainText('Global reach');
    await expect(page.locator('#stats-enrichment-coverage')).toContainText('Structured class fields');
    await expect(page.locator('#stats-enrichment-coverage')).toContainText('Exact geocoordinates');
    await expect(page.locator('#stats-enrichment-coverage')).toContainText('Quality by continent');
    for (const german of [
      'Wachstum & Dynamik',
      'Kategorie-Mix',
      'Ohne Europa',
      'Qualität nach Kontinent',
      'Kontinent × Kategorie',
      'Alle Kontinente',
      'Gesamt weltweit',
      'EU-Abdeckung',
      'DE-Texte (Primärfeld)',
    ]) {
      await expect(page.getByText(german)).toHaveCount(0);
    }

    await page.getByRole('button', { name: 'Seeding & Map' }).click();
    await expect(page).toHaveURL(/tab=seeding/);
    await expect(page.getByRole('heading', { name: 'Seeding & Geographic Coverage' })).toBeVisible();
    await expect(page.locator('#stats-freshness-radar')).toBeVisible();
    await expect(page.locator('#stats-seeding-radar')).toBeVisible();
    await expect(page.locator('[data-coverage-mode="freshness"]')).toHaveText('Freshness');
    await expect(page.locator('[data-coverage-filter="course"]')).toHaveText('Classes');
    await expect(page.locator('[data-coverage-filter="workshop"]')).toHaveText('Workshops');
    await expect(page.locator('[data-coverage-filter="other"]')).toHaveText('Other');
    await expect(page.locator('[data-country-scope-filter="eu"]')).toHaveText('Europe');
    await expect(page.locator('[data-country-scope-filter="na"]')).toHaveText('North America');
    await expect(page.locator('[data-country-scope-filter="sa"]')).toHaveText('South America');
    await expect(page.locator('[data-country-scope-filter="as"]')).toHaveText('Asia');
    await expect(page.locator('[data-country-scope-filter="oc"]')).toHaveText('Oceania');
    await expect(page.locator('[data-country-scope-filter="af"]')).toHaveText('Africa');
    await expect(page.getByText('Seeding-Radar Europa')).toHaveCount(0);
    await expect(page.getByText('Aktualitäts-Check:')).toHaveCount(0);
  });
});
