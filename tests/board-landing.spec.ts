import { expect, test, type Page } from '@playwright/test';

// Läuft nur im Sugar-Push-Brand (`npm run test:e2e:sugarpush`).
const EVENT = {
  id: 'ev-midnight',
  status: 'aktiv',
  datum: '2099-06-10',
  endDatum: '2099-06-12',
  uhrzeit: '',
  titel: 'Midnight Swing',
  kategorie: 'festival',
  region: 'berlin',
  regionLabel: 'Berlin',
  countryCode: 'DE',
  wsdc: true,
  pro: false,
};

function post(id: string, boardType: 'ticket' | 'pairup', role = 'follower') {
  return {
    id,
    eventId: 'ev-midnight',
    boardType,
    direction: 'offer',
    ticketKind: boardType === 'ticket' ? 'single' : '',
    role,
    level: '',
    price: '',
    note: `Notiz ${id}`,
    displayName: '',
    createdAt: '2099-01-01T00:00:00Z',
    eventEndDate: '2099-06-12',
  };
}

async function mockBoard(page: Page, posts: unknown[], settings?: { inviteBelow: number; counterMin: number }) {
  await page.route('**/data/events.json', (route) =>
    route.fulfill({
      json: { schemaVersion: 1, generatedAt: '', todayIso: '2099-01-01', count: 1, regionalCount: 0, wsdcCount: 1, events: [EVENT] },
    }),
  );
  await page.route('**/api/board?all=1', (route) => route.fulfill({ json: { ok: true, posts, settings } }));
}

test.describe('Pinnwand-Landingpages (/swap-board/, /ticket-swap/, /partner-search/)', () => {

  test('Interne Verlinkung: Startseite (Hero + Footer) verweist auf /swap-board/', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main a[href="/swap-board/"]').first()).toBeAttached();
    await expect(page.locator('#footer-tools-links a[href="/swap-board/"]')).toHaveCount(1);
  });

  test('Vorschau ?preview=empty zeigt Leerzustand trotz Einträgen, nur mit Hinweisbanner', async ({ page }) => {
    await mockBoard(page, [post('a', 'ticket')]);
    await page.goto('/swap-board/?preview=empty', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-board-preview-banner]')).toBeVisible();
    await expect(page.locator('[data-board-empty]')).toBeVisible();
    await expect(page.locator('[data-board-entry]')).toHaveCount(0);
  });

  test('Vorschau ?preview=invite zeigt Liste und Einladungsblock', async ({ page }) => {
    await mockBoard(page, [post('a', 'ticket')]);
    await page.goto('/swap-board/?preview=invite', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-board-entry]')).toHaveCount(1);
    await expect(page.locator('[data-board-empty]')).toBeVisible();
  });

  test('Admin-Schwelle inviteBelow=3 blendet Einladung bei 2 Einträgen ein, counterMin=2 den Zähler', async ({ page }) => {
    await mockBoard(page, [post('a', 'ticket'), post('b', 'ticket')], { inviteBelow: 3, counterMin: 2 });
    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-board-entry]')).toHaveCount(2);
    await expect(page.locator('[data-board-empty]')).toBeVisible();
    await expect(page.locator('[data-board-counter]')).toBeVisible();
  });
  test('0 Einträge: einladender Leerzustand mit fiktivem Beispiel, ohne Zähler', async ({ page }) => {
    await mockBoard(page, []);
    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText('Ticket swap');
    await expect(page.locator('[data-board-empty]')).toBeVisible();
    await expect(page.locator('[data-board-example]')).toContainText(/fictional/i);
    await expect(page.locator('[data-board-counter]')).toHaveCount(0);
    await expect(page.locator('[data-board-list]')).toHaveCount(0);
  });

  test('1–2 Einträge: Liste statt Leerzustand, noch kein Zähler', async ({ page }) => {
    await mockBoard(page, [post('a', 'ticket'), post('b', 'pairup')]);
    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-board-entry]')).toHaveCount(2);
    await expect(page.locator('[data-board-empty]')).toHaveCount(0);
    await expect(page.locator('[data-board-counter]')).toHaveCount(0);
  });

  test('ab 3 Einträgen erscheint der Zähler; Presets filtern', async ({ page }) => {
    await mockBoard(page, [post('a', 'ticket'), post('b', 'ticket'), post('c', 'pairup', 'leader')]);
    await page.goto('/ticket-swap/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-board-entry]')).toHaveCount(2);
    await expect(page.locator('[data-board-counter]')).toHaveCount(0); // nur 2 Tickets im Preset
    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-board-counter]')).toContainText('2 tickets available');
    await page.goto('/partner-search/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-board-entry]')).toHaveCount(1);
  });

  test('Umschalter verlinkt alle drei Seiten, DE-Seite liegt unter /de/', async ({ page }) => {
    await mockBoard(page, []);
    await page.goto('/de/ticket-swap/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    const hrefs = await page.locator('[data-board-switcher] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    expect(hrefs).toEqual(['/de/swap-board/', '/de/ticket-swap/', '/de/partner-search/']);
    await expect(page.locator('[data-switch="tickets"]')).toHaveAttribute('aria-current', 'page');
  });

  test('Canonical ist parameterlos, auch bei Filter-Link', async ({ page }) => {
    await mockBoard(page, [post('a', 'ticket')]);
    await page.goto('/ticket-swap/?role=follower&event=ev-midnight', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sugarpush.dance/ticket-swap/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    await expect(page.locator('[data-board-entry]')).toHaveCount(1);
  });

  test('Event-Combobox filtert live, zeigt Eintrags-Zähler und aktiviert Board-Link', async ({ page }) => {
    const secondEvent = {
      ...EVENT,
      id: 'ev-bremen',
      datum: '2099-07-05',
      endDatum: '2099-07-05',
      titel: 'Bremen Social Night',
      region: 'bremen',
      regionLabel: 'Bremen',
    };
    await page.route('**/data/events.json', (route) =>
      route.fulfill({
        json: {
          schemaVersion: 1,
          generatedAt: '',
          todayIso: '2099-01-01',
          count: 2,
          regionalCount: 0,
          wsdcCount: 1,
          events: [EVENT, secondEvent],
        },
      }),
    );
    await page.route('**/api/board?all=1', (route) =>
      route.fulfill({ json: { ok: true, posts: [post('a', 'ticket'), post('b', 'pairup')] } }),
    );
    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });

    const input = page.locator('#board-event-search');
    const cta = page.locator('[data-cta="go-to-event-board"]');
    await expect(cta).toHaveAttribute('aria-disabled', 'true');

    await input.click();
    await expect(page.locator('[data-board-picker-option="ev-midnight"]')).toContainText('2 posts');
    await expect(page.locator('[data-board-picker-option="ev-bremen"]')).toBeVisible();

    await input.fill('brem');
    await expect(page.locator('[data-board-picker-option="ev-midnight"]')).toHaveCount(0);
    await expect(page.locator('[data-board-picker-option="ev-bremen"]')).toBeVisible();

    await page.locator('[data-board-picker-option="ev-bremen"]').dispatchEvent('mousedown');
    await expect(page.locator('[data-board-picker-selected]')).toContainText('Bremen Social Night');
    await expect(cta).not.toHaveAttribute('aria-disabled', 'true');
    await expect(cta).toHaveAttribute('href', /#board$/);

    await page.locator('[data-board-picker-clear]').click();
    await expect(input).toBeVisible();
    await input.fill('zzzz-nonexistent');
    await expect(page.locator('[data-board-picker-empty]')).toBeVisible();
  });

  test('Event-Combobox findet auch Events jenseits der ersten 400 Termine', async ({ page }) => {
    const fillerEvents = Array.from({ length: 410 }, (_, i) => ({
      ...EVENT,
      id: `ev-filler-${i}`,
      datum: `2099-02-${String((i % 28) + 1).padStart(2, '0')}`,
      endDatum: `2099-02-${String((i % 28) + 1).padStart(2, '0')}`,
      titel: `Earlier Event ${i}`,
    }));
    const lateEvent = {
      ...EVENT,
      id: 'ev-wsdc-dtownswing-jun27',
      datum: '2099-06-10',
      endDatum: '2099-06-13',
      titel: 'D-TOWNSWING 2027 (WSDC Registry Event)',
      region: 'duesseldorf',
      regionLabel: 'Düsseldorf',
    };
    await page.route('**/data/events.json', (route) =>
      route.fulfill({
        json: {
          schemaVersion: 1,
          generatedAt: '',
          todayIso: '2099-01-01',
          count: fillerEvents.length + 1,
          regionalCount: 0,
          wsdcCount: 1,
          events: [...fillerEvents, lateEvent],
        },
      }),
    );
    await page.route('**/api/board?all=1', (route) => route.fulfill({ json: { ok: true, posts: [] } }));
    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });

    const input = page.locator('#board-event-search');
    await input.click();
    await input.fill('d-town');
    await expect(page.locator('[data-board-picker-option="ev-wsdc-dtownswing-jun27"]')).toBeVisible();
  });

  test('Eintrags-Modal öffnet direkt vom Hero, sendet an POST /api/board und zeigt Bestätigung', async ({ page }) => {
    await mockBoard(page, []);
    let capturedBody: Record<string, unknown> | null = null;
    await page.route('**/api/board', async (route) => {
      if (route.request().method() === 'POST') {
        capturedBody = JSON.parse(route.request().postData() || '{}') as Record<string, unknown>;
        await route.fulfill({ status: 201, json: { ok: true, id: 'bp_test123456789012', pending: true, emailSent: true } });
        return;
      }
      await route.continue();
    });

    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-cta="offer-ticket"]').click();
    const modal = page.locator('[data-board-post-modal]');
    await expect(modal).toBeVisible();
    await expect(page.locator('[data-board-modal-submit]')).toBeDisabled();

    const modalSearch = page.locator('#board-modal-event-search');
    await modalSearch.click();
    await modalSearch.fill('midnight');
    await modal.locator('[data-board-picker-option="ev-midnight"]').dispatchEvent('mousedown');
    await expect(modal.locator('[data-board-picker-selected]')).toContainText('Midnight Swing');

    await modal.locator('[data-modal-type="ticket"]').click();
    await modal.locator('[data-modal-direction="offer"]').click();
    await expect(page.locator('[data-board-modal-submit]')).toBeEnabled();

    await page.locator('#board-modal-ticket-kind').selectOption('couple_part');
    await page.locator('#board-modal-role').selectOption('leader');
    await page.locator('#board-modal-price').fill('120');
    await expect(page.locator('#board-modal-currency')).toHaveValue('EUR');
    await expect(page.locator('#board-modal-note')).toHaveCount(0);
    await page.locator('#board-modal-name').fill('Alex');
    await page.locator('#board-modal-email').fill('alex@example.com');
    await page.locator('[data-board-modal-submit]').click();

    await expect(page.locator('[data-board-modal-success]')).toBeVisible();
    expect(capturedBody).toMatchObject({
      eventId: 'ev-midnight',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'couple_part',
      role: 'leader',
      displayName: 'Alex',
      email: 'alex@example.com',
      priceAmount: '120',
      currency: 'EUR',
      locale: 'en',
    });

    await page.locator('[data-board-modal-close]').click();
    await expect(modal).toHaveCount(0);

    // Event unten wählen und über „Create post“ direkt vorausgewählt öffnen
    const picker = page.locator('#board-event-search');
    await picker.click();
    await page.locator('[data-board-picker] [data-board-picker-option="ev-midnight"]').dispatchEvent('mousedown');
    await page.locator('[data-cta="create-post-picked"]').click();
    await expect(page.locator('[data-board-post-modal] [data-board-picker-selected]')).toContainText('Midnight Swing');
  });

  test('Partner-Suche im Modal nutzt das native WSDC-Level-Dropdown (auf Ticket ausgeblendet)', async ({ page }) => {
    await mockBoard(page, []);
    let capturedBody: Record<string, unknown> | null = null;
    await page.route('**/api/board', async (route) => {
      if (route.request().method() === 'POST') {
        capturedBody = JSON.parse(route.request().postData() || '{}') as Record<string, unknown>;
        await route.fulfill({ status: 201, json: { ok: true, id: 'bp_testpairup1234', pending: true, emailSent: true } });
        return;
      }
      await route.continue();
    });

    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-cta="find-partner"]').click();
    const modal = page.locator('[data-board-post-modal]');
    await expect(modal).toBeVisible();
    await expect(page.locator('[data-board-modal-submit]')).toBeDisabled();

    await modal.locator('[data-modal-type="pairup"]').click();
    await modal.locator('[data-modal-direction="seek"]').click();
    await expect(page.locator('[data-board-modal-submit]')).toBeEnabled();

    const levelSelect = page.locator('select#board-modal-level');
    await expect(levelSelect).toBeVisible();
    await expect(levelSelect).toHaveValue('Newcomer');
    await expect(page.locator('#board-modal-price')).toHaveCount(0);
    await expect(page.locator('#board-modal-ticket-kind')).toHaveCount(0);

    for (const lvl of ['Newcomer', 'Novice', 'Intermediate', 'Advanced', 'All Star', 'Champion']) {
      await expect(levelSelect.locator(`option[value="${lvl}"]`)).toHaveCount(1);
    }

    // Ticket-Tab (Suche) blendet WSDC-Level aus und zeigt Mehrfachauswahl-Chips & Max.-Budget
    await modal.locator('[data-modal-type="ticket"]').click();
    await expect(levelSelect).toHaveCount(0);
    await expect(modal.locator('[data-modal-ticket-kind="single"]')).toBeVisible();
    await expect(modal.locator('[data-modal-ticket-kind="couple_part"]')).toBeVisible();
    await expect(modal.locator('[data-modal-ticket-kind="party"]')).toBeVisible();
    await expect(modal.locator('[data-modal-ticket-kind="couple_both"]')).toBeVisible();
    await expect(page.locator('#board-modal-ticket-kind')).toHaveCount(0);
    await expect(page.locator('#board-modal-price')).toBeVisible();

    // Alle 4 Chips (inkl. couple_both) sind frei kombinierbar, und die Rolle bleibt immer sichtbar
    await modal.locator('[data-modal-ticket-kind="couple_both"]').click();
    await modal.locator('[data-modal-ticket-kind="single"]').click();
    await expect(modal.locator('[data-modal-ticket-kind="couple_both"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(modal.locator('[data-modal-ticket-kind="single"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#board-modal-role')).toBeVisible();

    // Ticket-Tab (Angebot) nutzt weiterhin das native Dropdown, Rolle bleibt auch bei couple_both sichtbar
    await modal.locator('[data-modal-direction="offer"]').click();
    await expect(page.locator('#board-modal-ticket-kind')).toBeVisible();
    await page.locator('#board-modal-ticket-kind').selectOption('couple_both');
    await expect(page.locator('#board-modal-role')).toBeVisible();
    await modal.locator('[data-modal-direction="seek"]').click();

    // Zurück auf Partner:in, Rolle & Level auswählen und absenden
    await modal.locator('[data-modal-type="pairup"]').click();
    await page.locator('#board-modal-role').selectOption('follower');
    await levelSelect.selectOption('All Star');
    await expect(levelSelect).toHaveValue('All Star');

    const modalSearch = page.locator('#board-modal-event-search');
    await modalSearch.click();
    await modal.locator('[data-board-picker-option="ev-midnight"]').dispatchEvent('mousedown');
    await page.locator('#board-modal-name').fill('Sam');
    await page.locator('#board-modal-email').fill('sam@example.com');
    await page.locator('[data-board-modal-submit]').click();

    await expect(page.locator('[data-board-modal-success]')).toBeVisible();
    expect(capturedBody).toMatchObject({
      eventId: 'ev-midnight',
      boardType: 'pairup',
      direction: 'seek',
      role: 'follower',
      level: 'All Star',
      priceAmount: '',
      ticketKind: '',
    });
  });

  test('Fokus-Wähler (AB2), Infozeile und gebündelte WSDC-Sektion arbeiten weltneutral', async ({ page }) => {
    const events = [
      { ...EVENT, id: 'ev-de-social', titel: 'Hannover Social', region: 'hannover', regionLabel: 'Hannover', countryCode: 'DE', wsdc: false },
      { ...EVENT, id: 'ev-jp-social', titel: 'Osaka Night', region: 'osaka', regionLabel: 'Osaka', countryCode: 'JP', wsdc: false },
      { ...EVENT, id: 'ev-us-wsdc', titel: 'US Open', region: 'burbank', regionLabel: 'Burbank', countryCode: 'US', wsdc: true },
    ];
    const posts = [
      { ...post('p-de', 'ticket'), eventId: 'ev-de-social' },
      { ...post('p-jp', 'ticket'), eventId: 'ev-jp-social' },
      { ...post('p-us-1', 'ticket'), eventId: 'ev-us-wsdc' },
      { ...post('p-us-2', 'pairup', 'leader'), eventId: 'ev-us-wsdc' },
    ];
    await page.route('**/data/events.json', (route) =>
      route.fulfill({
        json: { schemaVersion: 1, generatedAt: '', todayIso: '2099-01-01', count: events.length, regionalCount: 0, wsdcCount: 1, events },
      }),
    );
    await page.route('**/api/board?all=1', (route) => route.fulfill({ json: { ok: true, posts } }));

    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });

    // Infozeile zeigt Gesamtbestand und Anzahl der Länder (4 posts in 3 countries)
    const info = page.locator('[data-board-focus-info]');
    await expect(info).toBeVisible();
    await expect(info).toContainText('4 posts in 3 countries');

    // Weltweit: Non-WSDC als Karten, WSDC kompakt gebündelt nach Event
    await expect(page.locator('[data-board-list] [data-board-entry]')).toHaveCount(2);
    const usGroup = page.locator('[data-board-wsdc-group="ev-us-wsdc"]');
    await expect(usGroup).toBeVisible();
    await expect(usGroup).toContainText('2×');
    await usGroup.locator('button').first().click();
    await expect(usGroup.locator('[data-board-entry]')).toHaveCount(2);

    // Fokus auf Japan wählen: oben nur JP, darunter globale WSDC-Sektion
    await page.locator('[data-board-focus-select]').selectOption('JP');
    await expect(page.locator('[data-board-list] [data-board-entry]')).toHaveCount(1);
    await expect(page.locator('[data-board-list]')).toContainText('Osaka Night');
    await expect(page.locator('[data-board-wsdc-section]')).toBeVisible();

    // Checkbox „Include worldwide WSDC“ deaktivieren -> nur noch JP sichtbar
    await page.locator('[data-board-focus-wsdc-toggle] input[type="checkbox"]').uncheck();
    await expect(page.locator('[data-board-wsdc-section]')).toHaveCount(0);
    await expect(page.locator('[data-board-list] [data-board-entry]')).toHaveCount(1);
  });

  test('Kompakte C-Leiste: Mehrfachauswahl (Beste zuerst / Nur alle), Länder-Chips und Smart-Match', async ({ page }) => {
    const events = [
      { ...EVENT, id: 'ev-de', titel: 'Berlin Open', region: 'berlin', regionLabel: 'Berlin', countryCode: 'DE', wsdc: false },
      { ...EVENT, id: 'ev-dk', titel: 'Copenhagen Swing', region: 'kopenhagen', regionLabel: 'Kopenhagen', countryCode: 'DK', wsdc: false },
    ];
    const posts = [
      { ...post('p-both', 'pairup', 'leader'), eventId: 'ev-de', direction: 'seek', pairupPurposes: ['registration', 'strictly'] },
      { ...post('p-reg', 'pairup', 'follower'), eventId: 'ev-dk', direction: 'offer', pairupPurposes: ['registration'] },
      { ...post('p-hang', 'pairup', 'leader'), eventId: 'ev-de', direction: 'offer', pairupPurposes: ['hangout'] },
      { ...post('t-l', 'ticket', 'leader'), eventId: 'ev-de', direction: 'offer' },
    ];
    await page.route('**/data/events.json', (route) =>
      route.fulfill({
        json: { schemaVersion: 1, generatedAt: '', todayIso: '2099-01-01', count: events.length, regionalCount: 0, wsdcCount: 0, events },
      }),
    );
    await page.route('**/api/board?all=1', (route) => route.fulfill({ json: { ok: true, posts } }));
    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('[data-board-intents]')).toHaveCount(0);
    await expect(page.locator('[data-board-purposes] [data-purpose-chip]')).toHaveCount(3);
    await expect(page.locator('[data-board-trust]')).toBeVisible();
    await expect(page.locator('[data-country-chip="DE"]')).toBeVisible();
    await expect(page.locator('[data-country-chip="DK"]')).toBeVisible();

    // Mehrfachauswahl: Waitlist + Strictly -> 2 Treffer (2/2 oben, 1/2 darunter)
    await page.locator('[data-purpose-chip="registration"]').click();
    await page.locator('[data-purpose-chip="strictly"]').click();
    await expect(page.locator('[data-board-entry]')).toHaveCount(2);
    await expect(page.locator('[data-board-match-badge]').first()).toContainText('2/2');

    // Strenger Modus: „All selected (2/2)“ -> nur noch Volltreffer
    await page.locator('[data-match-mode="strict"]').click();
    await expect(page.locator('[data-board-entry]')).toHaveCount(1);

    // Länder-Chip DK -> 0 Treffer für 2/2, dann Zurücksetzen -> alle 4 Einträge
    await page.locator('[data-country-chip="DK"]').click();
    await expect(page.locator('[data-board-entry]')).toHaveCount(0);
    await page.locator('[data-country-chip=""]').click();
    await page.locator('[data-match-mode="rank"]').click();
    await page.locator('[data-purpose-chip="registration"]').click();
    await page.locator('[data-purpose-chip="strictly"]').click();
    await expect(page.locator('[data-board-entry]')).toHaveCount(4);

    // „Ich tanze: Leader“ zeigt p-both (seek leader), p-reg (offer follower) & t-l (offer leader) – NICHT p-hang (offer leader)
    await page.locator('[data-idance-btn="leader"]').click();
    await expect(page.locator('[data-board-entry]')).toHaveCount(3);
  });

  test('Weicher Preset-Wechsel ohne Reload (pushState) und Geolocations-Pin in der Wo-Zeile', async ({ page }) => {
    const posts = [
      { ...post('t-1', 'ticket', 'leader'), direction: 'offer' },
      { ...post('p-1', 'pairup', 'follower'), direction: 'seek', pairupPurposes: ['strictly'] },
    ];
    await mockBoard(page, posts);
    await page.goto('/swap-board/', { waitUntil: 'domcontentloaded' });

    // Marker im window setzen – bleibt nur erhalten, wenn kein echter Page-Reload passiert
    await page.evaluate(() => {
      (window as unknown as { __noReloadMarker?: string }).__noReloadMarker = 'alive';
    });
    await expect(page.locator('[data-board-geo-btn]')).toBeVisible();
    await expect(page.locator('[data-board-entry]')).toHaveCount(2);

    // Klick auf „Tickets“ wechselt client-seitig auf /ticket-swap/ ohne Reload
    await page.locator('[data-switch="tickets"]').click();
    await expect(page).toHaveURL(/\/ticket-swap\/$/);
    await expect(page.locator('[data-switch="tickets"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-board-entry]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sugarpush.dance/ticket-swap/');
    const marker = await page.evaluate(() => (window as unknown as { __noReloadMarker?: string }).__noReloadMarker);
    expect(marker).toBe('alive');
  });
});

