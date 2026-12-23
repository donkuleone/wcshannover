import { expect, test } from '@playwright/test';

/**
 * Admin-Navigation: Bereiche Moderation / Datenpflege / Analyse / Statistik + Startseite „Heute zu tun“.
 * Desktop: Sidebar; mobil (< lg): Bottom-Bar + Chip-Leiste. Die Admin-API wird gemockt.
 */
test.describe('Admin-Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/admin/**', async (route) => {
      const url = route.request().url();
      let body: Record<string, unknown> = { ok: true };
      if (url.includes('/api/admin/overview')) {
        body = {
          ok: true,
          eventCount: 541,
          pendingSubmissions: 1,
          openWhatsappRequests: 2,
          adminEmail: 'rolf@example.org',
          authMethod: 'cloudflare-access',
          meta: {},
        };
      } else if (url.includes('/api/admin/submissions')) {
        body = {
          ok: true,
          count: 1,
          submissions: [
            {
              id: 's1',
              status: 'pending',
              titel: 'Test Social Hamburg',
              datum: '2027-01-10',
              endDatum: '',
              ort: 'Hamburg',
              veranstalter: 'Swing HH',
              payload: {},
              submittedAt: '2026-12-22T10:00:00Z',
              reviewedAt: '',
              reviewedBy: '',
              reviewNote: '',
              publishedEventId: '',
            },
          ],
        };
      } else if (url.includes('/api/admin/analytics')) {
        body = {
          ok: true,
          runs: [{ status: 'fehler', started_at: '2026-12-22T10:00:00Z' }],
          totals: { failedRuns: 3 },
          overdue: [{ overdue: true }],
        };
      } else if (url.includes('/api/admin/pro-requests')) {
        body = {
          ok: true,
          today: '2026-12-23',
          counts: { awaiting_confirmation: 0, pending: 2, done: 0, rejected: 0, total: 0 },
          limits: {
            ipDailyLimit: 3,
            globalDailyLimit: 10,
            emailDailyLimit: 2,
            tokenTtlHours: 24,
            globalUsedToday: 9,
            ipBucketsToday: 1,
            emailBucketsToday: 1,
          },
          requests: [],
        };
      } else if (url.includes('/api/admin/edit-activity')) {
        body = {
          ok: true,
          count: 1,
          items: [{ id: 'e1', titel: 'Live Social Bremen', submittedAt: new Date().toISOString(), payload: {} }],
        };
      } else if (url.includes('/api/admin/pro-profiles')) {
        body = { ok: true, count: 42, profiles: [] };
      } else if (url.includes('/api/admin/board')) {
        body = { ok: true, counts: { total: 9, active: 5 }, posts: [] };
      } else if (url.includes('/api/admin/whatsapp')) {
        body = { ok: true, count: 0, requests: [] };
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
  });

  test('Startseite zeigt die Inbox und führt in die Bereiche', async ({ page, isMobile }) => {
    await page.goto('/admin/?lang=de');
    await expect(page.getByRole('heading', { name: 'Heute zu tun' })).toBeVisible();
    await expect(page.locator('[data-inbox-item=submission]')).toContainText('Test Social Hamburg');
    await expect(page.locator('[data-inbox-item=whatsapp]')).toBeVisible();
    await expect(page.getByText('42 Pro-Profile · 5 aktive Pinnwand-Einträge')).toBeVisible();

    await page.locator('[data-inbox-item=submission] button').click();
    await expect(page).toHaveURL(/tab=submissions/);
    if (isMobile) {
      await expect(page.locator('[data-admin-nav=chips]')).toBeVisible();
      await expect(page.locator('[data-admin-nav=sidebar]')).toBeHidden();
    } else {
      await expect(page.locator('[data-admin-nav=sidebar]')).toBeVisible();
      await expect(page.locator('[data-admin-nav=bottom]')).toBeHidden();
    }
  });

  test('Alte ?tab=-Links funktionieren weiter', async ({ page }) => {
    await page.goto('/admin/?lang=en&tab=limits');
    await expect(page.getByText('Public flyer & URL analysis (rate limits)')).toBeVisible();
  });

  test('Pro-Radar-Limits liegen im Tab Rate-Limits, Pro-Anfragen zeigen nur den Hinweis', async ({ page }) => {
    await page.goto('/admin/?lang=de&tab=limits');
    await expect(page.getByText('IP-Limit / Tag')).toBeVisible();

    await page.goto('/admin/?lang=de&tab=proRequests');
    await expect(page.locator('[data-pro-limit-hint]')).toContainText('9 / 10');
    await expect(page.getByText('IP-Limit / Tag')).toHaveCount(0);
    await page.locator('[data-pro-limit-hint] button').click();
    await expect(page).toHaveURL(/tab=limits/);
  });

  test('Mobil: Bottom-Bar wechselt die Bereiche', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Bottom-Bar nur mobil sichtbar');
    await page.goto('/admin/?lang=de');
    await page.locator('[data-admin-area=data]').click();
    await expect(page).toHaveURL(/tab=events/);
    await page.locator('[data-admin-area=stats]').click();
    await expect(page).toHaveURL(/tab=stats/);
  });
});
