import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.OUT_DIR || 'videos/pitch-marc-heldt';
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

async function smoothScroll(page, toY, durationMs = 2000) {
  await page.evaluate(({ toY, durationMs }) => new Promise((resolve) => {
    const startY = window.scrollY;
    const diff = toY - startY;
    const t0 = performance.now();
    const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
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
    } catch {}
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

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

// 03: World Map (/de/weltkarte/)
results.push(await recordClip('03_map', 'https://sugarpush.dance/de/weltkarte/', durOf['03_map'] + 0.8, async (page) => {
  await page.waitForTimeout(2500);
  await smoothScroll(page, 260, 2200);
  await page.waitForTimeout(5500);
  await smoothScroll(page, 620, 2200);
  await page.waitForTimeout(4500);
}));

// 04: Startseite (/de/)
results.push(await recordClip('04_overview', 'https://sugarpush.dance/de/', durOf['04_overview'] + 0.8, async (page) => {
  await page.waitForTimeout(2800);
  await smoothScroll(page, 520, 2600);
  await page.waitForTimeout(3500);
  await smoothScroll(page, 1180, 2800);
  await page.waitForTimeout(3500);
}));

// 05: Marc Heldt Pro Profile (/de/pros/marc-heldt/)
results.push(await recordClip('05_profile', 'https://sugarpush.dance/de/pros/marc-heldt/', durOf['05_profile'] + 0.8, async (page) => {
  await page.waitForTimeout(3200);
  await smoothScroll(page, 460, 2500);
  await page.waitForTimeout(4000);
  await smoothScroll(page, 0, 2000);
}));

// 06: Event-Planer + Live Calendar Modal (/de/planer/)
results.push(await recordClip('06_planner', 'https://sugarpush.dance/de/planer/', durOf['06_planner'] + 0.8, async (page) => {
  await page.waitForTimeout(2200);
  await smoothScroll(page, 480, 2200);
  await page.waitForTimeout(3200);
  await smoothScroll(page, 0, 1800);
  await page.waitForTimeout(800);
  const sub = page.locator('#kalender-hero-subscribe-btn');
  if (await sub.count() > 0) {
    await sub.click();
    await page.waitForTimeout(4800);
  }
}));

// 07: For Organizers (/de/for-organizers/)
results.push(await recordClip('07_organizers', 'https://sugarpush.dance/de/for-organizers/', durOf['07_organizers'] + 0.8, async (page) => {
  await page.waitForTimeout(2400);
  await smoothScroll(page, 620, 2600);
  await page.waitForTimeout(3600);
  await smoothScroll(page, 1380, 2800);
  await page.waitForTimeout(3800);
}));

await browser.close();
fs.writeFileSync(`${BASE}/clips_meta.json`, JSON.stringify(results, null, 2));
console.log('ALL 5 LIVE CLIPS RECORDED!');
