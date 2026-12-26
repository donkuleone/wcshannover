import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.OUT_DIR || 'videos/making-of-sugarpush';
const meta = JSON.parse(fs.readFileSync(`${BASE}/tts/meta.json`, 'utf8'));
const durOf = Object.fromEntries(meta.segments.map((s) => [s.id, s.duration]));

const recDir = `${BASE}/clips`;
fs.rmSync(recDir, { recursive: true, force: true });
fs.mkdirSync(recDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
});

async function smoothScroll(page, toY, durationMs = 2200) {
  await page.evaluate(({ toY, durationMs }) => new Promise((resolve) => {
    const startY = window.scrollY;
    const diff = toY - startY;
    const t0 = performance.now();
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const step = (now) => {
      const p = Math.min(1, (now - t0) / durationMs);
      window.scrollTo(0, startY + diff * ease(p));
      if (p < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  }), { toY, durationMs });
}

async function recordClip(name, url, targetSec, actionFn) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    colorScheme: 'light',
    locale: 'de-DE',
    recordVideo: { dir: `${recDir}/${name}_raw`, size: { width: 1280, height: 720 } },
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    try {
      localStorage.setItem('wcs-theme', 'light');
      localStorage.setItem('theme', 'light');
      localStorage.setItem('sugarpush-theme', 'light');
      localStorage.setItem('wcs-lang-hint-dismissed', '1');
    } catch {}
  });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    document.documentElement.classList.remove('dark');
    // Hide floating language hint banners if present so UI looks crisp
    document.querySelectorAll('[data-lang-hint], #lang-hint-banner').forEach((el) => {
      el.style.display = 'none';
    });
  });

  const t0 = Date.now();
  const elapsed = () => (Date.now() - t0) / 1000;
  if (actionFn) await actionFn(page, elapsed);
  const rem = Math.max(0, targetSec - elapsed());
  if (rem > 0) await page.waitForTimeout(rem * 1000);
  const recordedSec = elapsed();

  const video = page.video();
  await ctx.close();
  const rawPath = await video.path();
  const outInfo = { name, url, rawPath, targetSec, recordedSec };
  console.log(`Recorded ${name}: recordedSec=${recordedSec.toFixed(2)}s -> ${rawPath}`);
  return outInfo;
}

const results = [];

// 03: wcs-hannover.de live (Light Mode)
results.push(await recordClip('03_hannover_live', 'https://www.wcs-hannover.de/', durOf['03_hannover_live'] + 0.9, async (page) => {
  await page.waitForTimeout(3000);
  await smoothScroll(page, 620, 2600);
  await page.waitForTimeout(3800);
  await smoothScroll(page, 1280, 2600);
  await page.waitForTimeout(3800);
  await smoothScroll(page, 0, 2200);
}));

// 05: sugarpush.dance/de/weltkarte/ live
results.push(await recordClip('05_worldmap_live', 'https://sugarpush.dance/de/weltkarte/', durOf['05_worldmap_live'] + 0.9, async (page) => {
  await page.waitForTimeout(3200);
  await smoothScroll(page, 280, 2400);
  await page.waitForTimeout(6000);
  await smoothScroll(page, 640, 2400);
  await page.waitForTimeout(4500);
}));

// 07: sugarpush.dance/de/planer/ + Live Calendar Modal
results.push(await recordClip('07_usps_planner', 'https://sugarpush.dance/de/planer/', durOf['07_usps_planner'] + 0.9, async (page) => {
  await page.waitForTimeout(2600);
  await smoothScroll(page, 560, 2600);
  await page.waitForTimeout(4200);
  await smoothScroll(page, 0, 2000);
  await page.waitForTimeout(1000);
  const sub = page.locator('#kalender-hero-subscribe-btn');
  if (await sub.count() > 0) {
    await sub.click();
    await page.waitForTimeout(7000);
  }
}));

// 08: sugarpush.dance/de/for-organizers/ (Board & Embed Builder)
results.push(await recordClip('08_usps_board_pros', 'https://sugarpush.dance/de/for-organizers/', durOf['08_usps_board_pros'] + 0.9, async (page) => {
  await page.waitForTimeout(2800);
  await smoothScroll(page, 660, 2800);
  await page.waitForTimeout(4600);
  await smoothScroll(page, 1450, 3000);
  await page.waitForTimeout(5500);
  await smoothScroll(page, 2100, 2600);
  await page.waitForTimeout(3800);
}));

// 09: sugarpush.dance/de/pros/ (Pro Profiles Grid)
results.push(await recordClip('09_pros_live', 'https://sugarpush.dance/de/pros/', durOf['09_pros_live'] + 0.9, async (page) => {
  await page.waitForTimeout(3000);
  await smoothScroll(page, 520, 2600);
  await page.waitForTimeout(4200);
  await smoothScroll(page, 1120, 2600);
  await page.waitForTimeout(3800);
}));

await browser.close();
fs.writeFileSync(`${BASE}/clips_meta.json`, JSON.stringify(results, null, 2));
console.log('ALL 5 LIVE CLIPS RECORDED!');
