import { expect, test } from '@playwright/test';

/**
 * Hero-Badge (Stufe 1): anonymes „🦸 Hero“ an Events von Community Heroes – Event-Card hinter „Mehr anzeigen“.
 * events.json wird gemockt (ein Hero-Event, ein normales Event).
 */
function futureIso(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function ev(id: string, titel: string, extra: Record<string, unknown> = {}) {
  return {
    status: 'aktiv',
    id,
    datum: futureIso(10),
    endDatum: '',
    uhrzeit: '20:00 Uhr',
    titel,
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover · 0 km',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'Test e.V.',
    preis: '8 €',
    quelle: '',
    beschreibung: 'Eine Testveranstaltung für das Hero-Badge.',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    pro: false,
    website: 'https://example.org',
    anmeldung: '',
    wiederholung: '',
    lat: 52.37,
    lng: 9.73,
    coordSource: 'sheet',
    ...extra,
  };
}

test('Event-Card zeigt das Hero-Badge nur bei Hero-Events (nach „Mehr anzeigen“)', async ({ page }) => {
  await page.route('**/data/events.json', async (route) => {
    const events = [ev('hero-1', 'Hero Social Hannover', { hero: true }), ev('norm-1', 'Normales Social Hannover')];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ generatedAt: new Date().toISOString(), todayIso: futureIso(0), count: events.length, events }),
    });
  });
  await page.goto('/events/');

  const heroCard = page.locator('article', { hasText: 'Hero Social Hannover' }).first();
  await expect(heroCard).toBeVisible();
  await expect(heroCard.locator('[data-event-hero="true"]')).toHaveCount(0); // erst nach „Mehr anzeigen“
  await heroCard.getByRole('button', { name: 'Mehr anzeigen' }).click();
  await expect(heroCard.locator('[data-event-hero="true"]')).toBeVisible();
  await expect(heroCard.locator('[data-event-hero="true"] span')).toHaveAttribute('title', /Community Hero betreut/);

  const normalCard = page.locator('article', { hasText: 'Normales Social Hannover' }).first();
  await expect(normalCard).toBeVisible();
  await expect(normalCard.locator('[data-event-hero="true"]')).toHaveCount(0);
});
