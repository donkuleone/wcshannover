import { expect, test } from '@playwright/test';

test.describe('Sugar Push (VITE_BRAND=sugarpush) Smoke Tests', () => {
  test('renders Sugar Push branding, Nordic Teal theme, and zero Hannover leaks on /', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.locator('html')).toHaveAttribute('data-brand', 'sugarpush');
    await expect(page).toHaveTitle(/Sugar Push/);
    await expect(page.locator('[data-brand-logo="sugarpush"]').first()).toBeVisible();
    await expect(page.locator('h1')).toContainText('Sugar Push');
    await expect(page.locator('header')).toContainText('West Coast Swing Events & Socials in Europa & weltweit.');

    // Verify Nordic Teal CSS custom property override is active
    const accentColor = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-wcsPink-500').trim(),
    );
    expect(accentColor.toLowerCase()).toBe('#0d9488');

    // Verify History and Hannover-only community elements are hidden
    await expect(page.locator('#geschichte')).toHaveCount(0);
    await expect(page.locator('#open-whatsapp-modal-hero')).toHaveCount(0);
    await expect(page.locator('a[data-umami-event="Facebook-Gruppe"]')).toHaveCount(0);
    await expect(page.locator('a[data-umami-event="Shop (Hero)"]')).toHaveCount(0);
    await expect(page.locator('#feature-showcase a[data-umami-event-feature="bpm"] p').first()).toHaveText('BPM Counter');

    // Verify canonical, pre-launch noindex, and absence of Hannover Umami script
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe('https://sugarpush.dance/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    await expect(page.locator('script[src*="cloud.umami.is"]')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('renders English Sugar Push homepage on /en/', async ({ page }) => {
    await page.goto('/en/', { waitUntil: 'networkidle' });

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-brand', 'sugarpush');
    await expect(page.locator('h1')).toContainText('WCS Europe & Beyond');
    await expect(page.locator('header')).toContainText('Sugar Push');
    await expect(page.locator('header')).toContainText('West Coast Swing Events & Socials across Europe & beyond.');

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe('https://sugarpush.dance/en/');
  });

  test('loads planner, WSDC, BPM, and network subpages without errors or /veranstalter/ 404 links', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const route of ['/planer/', '/wsdc/', '/bpm/', '/netzwerk/', '/en/network/']) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-brand', 'sugarpush');
      await expect(page.locator('[data-brand-logo="sugarpush"]').first()).toBeVisible();
      await expect(page.locator('a[href^="/veranstalter/"]')).toHaveCount(0);
    }

    expect(errors).toEqual([]);
  });
});
