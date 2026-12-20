import { expect, test } from '@playwright/test';

/**
 * Community Hero beantragen (Bearbeitungsmodus `/melden/#edit=<token>`), API gemockt.
 * Vision: docs/community-heroes.md
 */
const EVENT = {
  id: 'ev-1',
  titel: 'Test Social',
  datum: '2027-02-12',
  endDatum: '',
  uhrzeit: '20:00',
  wiederholung: '',
  kategorie: 'party',
  ort: 'Hannover',
  veranstalter: 'Test',
  preis: '',
  ticket_status: '',
  anmeldung_modus: '',
  inkl_party: '',
  trainer: '',
  website: '',
  anmeldung: '',
  hotel_url: '',
  video_url: '',
  location_details: '',
  beschreibung: '',
};

function mockEditApi(page: import('@playwright/test').Page, hero: { status: string; retryAfterDays?: number }, isHero = false) {
  const requests: Array<Record<string, unknown>> = [];
  return {
    requests,
    install: () =>
      page.route('**/api/edit-event', async (route) => {
        const req = route.request();
        if (req.method() === 'GET') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              ok: true,
              event: EVENT,
              meta: { publishedEventId: 'ev-1', sourceBrand: 'hannover', expiresAt: '2027-06-01T00:00:00Z', trusted: false, isHero, hero },
            }),
          });
          return;
        }
        const body = req.postDataJSON() as Record<string, unknown>;
        requests.push(body);
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, requestId: 'hero-1' }) });
      }),
  };
}

const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEF';

/** Hash-only-Navigation lädt die Seite nicht neu – daher über about:blank. */
async function open(page: import('@playwright/test').Page, path = '/melden/') {
  await page.goto('about:blank');
  await page.goto(`${path}#edit=${TOKEN}`);
}

test.describe('Community Hero beantragen', () => {
  test('DE: Karte, Formular, Einwilligung Pflicht, Absenden → „Anfrage eingegangen“', async ({ page }) => {
    const api = mockEditApi(page, { status: 'ready' });
    await api.install();
    await open(page);

    await expect(page.getByText('Community Hero werden')).toBeVisible();
    await page.getByRole('button', { name: 'Hero-Status anfragen' }).click();

    const send = page.getByRole('button', { name: 'Anfrage senden' });
    await expect(send).toBeDisabled();
    await page.getByLabel(/Dein Name/).fill('Lisa Muster');
    await expect(send).toBeDisabled(); // Einwilligung fehlt
    await page.getByRole('checkbox').check();
    await expect(send).toBeEnabled();
    await send.click();

    await expect(page.getByText('Community-Hero-Anfrage eingegangen')).toBeVisible();
    expect(api.requests).toHaveLength(1);
    expect(api.requests[0]).toMatchObject({ action: 'request_hero', name: 'Lisa Muster', consent: true, locale: 'de' });
  });

  test('EN: texts are English on /en/submit/', async ({ page }) => {
    const api = mockEditApi(page, { status: 'ready' });
    await api.install();
    await open(page, '/en/submit/');
    await expect(page.getByText('Become a Community Hero')).toBeVisible();
    await page.getByRole('button', { name: 'Request Hero status' }).click();
    await expect(page.getByRole('button', { name: 'Send request' })).toBeVisible();
    await expect(page.getByText('Hero-Status anfragen')).toHaveCount(0);
  });

  test('states: pending, cooldown, hero, unavailable', async ({ page }) => {
    const pending = mockEditApi(page, { status: 'pending' });
    await pending.install();
    await open(page);
    await expect(page.getByText('Community-Hero-Anfrage eingegangen')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hero-Status anfragen' })).toHaveCount(0);

    await page.unroute('**/api/edit-event');
    const cooldown = mockEditApi(page, { status: 'cooldown', retryAfterDays: 12 });
    await cooldown.install();
    await open(page);
    await expect(page.getByText(/in 12 Tagen möglich/)).toBeVisible();

    await page.unroute('**/api/edit-event');
    const hero = mockEditApi(page, { status: 'hero' }, true);
    await hero.install();
    await open(page);
    await expect(page.getByText('Du bist Community Hero')).toBeVisible();
    await expect(page.getByText(/Deine Änderungen gehen sofort live \(verdächtige Links/)).toBeVisible();

    await page.unroute('**/api/edit-event');
    const none = mockEditApi(page, { status: 'unavailable' });
    await none.install();
    await open(page);
    await expect(page.getByText('Test Social')).toBeVisible();
    await expect(page.getByText(/Community Hero/)).toHaveCount(0);
  });
});
