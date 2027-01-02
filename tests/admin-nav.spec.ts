import { expect, test } from '@playwright/test';

/**
 * Admin-Navigation: Bereiche Moderation / Datenpflege / Bestand & Betrieb + Startseite „Heute zu tun“.
 * Desktop: Sidebar; mobil (< lg): 4-Slot-Bottom-Bar + Chip-Leiste. Die Admin-API wird gemockt.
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
          days: 30,
          generatedAt: '2026-12-29T10:00:00Z',
          totals: { created: 4, updated: 8, enriched: 2, archived: 1, reactivated: 0, deleted: 0, runs: 5, failedRuns: 3 },
          tokens: { runsWithTokens: 0, tokensIn: 0, tokensOut: 0, cost: 0 },
          quality: { active: 541, noinfo: 2, noDescription: 1, noCoords: 0, noLink: 0 },
          daily: [],
          runs: [{ run_id: 'r1', source: 'regional_daily', status: 'fehler', started_at: '2026-12-22T10:00:00Z', created: 0, updated: 0, enriched: 0, archived: 0, reactivated: 0, deleted: 0, duration_ms: 12000 }],
          ranking: [],
          overdue: [{ source: 'socials_eu_ost', lastRunAt: null, hoursSince: null, expectedHours: 180, overdue: true }],
        };
      } else if (url.includes('/api/admin/feedback')) {
        body = {
          ok: true,
          items: [],
          counts: { open: 2, applied: 0, dismissed: 0 },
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
      // Bestand & Betrieb enthält 3 Unterpunkte und das Automations-Badge (1 überfällig + 2 Feedback = 3)
      const opsGroup = page.locator('[data-admin-area-group=ops]');
      await expect(opsGroup).toContainText('Bestand & Betrieb');
      await expect(opsGroup.locator('[data-admin-tab=automations]')).toContainText('3');
    }
  });

  test('Alte ?tab=-Links funktionieren weiter (inkl. stats → inventory und analytics → automations)', async ({ page }) => {
    await page.goto('/admin/?lang=en&tab=limits');
    await expect(page.getByText('Public flyer & URL analysis (rate limits)')).toBeVisible();

    await page.goto('/admin/?lang=de&tab=stats');
    await expect(page).toHaveURL(/tab=inventory/);
    await expect(page.getByRole('heading', { name: 'Datenbestand & Qualität' })).toBeVisible();

    await page.goto('/admin/?lang=de&tab=analytics');
    await expect(page).toHaveURL(/tab=automations/);
    await expect(page.getByRole('heading', { name: 'Automations & Läufe' })).toBeVisible();
    await expect(page.locator('[data-automation-overview]')).toBeVisible();
    await page.locator('[data-automation-subtab="health"]').click();
    await expect(page.locator('[data-automation-health]')).toContainText('1 überfällig');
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

  test('Mobil: Bottom-Bar wechselt die 4 Bereiche und zeigt Unterpunkt-Chips für Bestand & Betrieb', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Bottom-Bar nur mobil sichtbar');
    await page.goto('/admin/?lang=de');
    await expect(page.locator('[data-admin-nav=bottom] button')).toHaveCount(4);
    await page.locator('[data-admin-area=data]').click();
    await expect(page).toHaveURL(/tab=events/);
    await page.locator('[data-admin-area=ops]').click();
    await expect(page).toHaveURL(/tab=inventory/);
    await expect(page.locator('[data-admin-nav=chips] [data-admin-tab=seeding]')).toBeVisible();
    await expect(page.locator('[data-admin-nav=chips] [data-admin-tab=automations]')).toBeVisible();
  });
});
