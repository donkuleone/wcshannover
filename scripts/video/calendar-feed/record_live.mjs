import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.OUT_DIR || 'videos/calendar-feed';
const meta = JSON.parse(fs.readFileSync(`${BASE}/tts/meta.json`, 'utf8'));
const segDur = Object.fromEntries(meta.segments.map((s) => [s.id, s.duration]));

// Exact audio timeline (matches build_final.py!)
const LEAD_IN = 0.5;
const GAP = 0.35;
const OUTRO_TAIL = 2.0;

let cursor = LEAD_IN;
const segTimes = {};
for (const s of meta.segments) {
  segTimes[s.id] = { start: cursor, end: cursor + s.duration, dur: s.duration };
  cursor += s.duration + GAP;
}
const TOTAL_DUR = cursor - GAP + OUTRO_TAIL;
console.log('Planned timeline:', segTimes, 'TOTAL_DUR:', TOTAL_DUR.toFixed(2));

const INTRO_CARD_END = 4.2; // Intro poster shown 0..4.2s, then crossfade into live planner
const OUTRO_CARD_START = segTimes['07_outro'].start + 3.2; // Switch to outro card after first sentence

const recDir = `${BASE}/rec_raw`;
fs.rmSync(recDir, { recursive: true, force: true });
fs.mkdirSync(recDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
});
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  colorScheme: 'light',
  locale: 'de-DE',
  permissions: ['clipboard-read', 'clipboard-write'],
  recordVideo: { dir: recDir, size: { width: 1280, height: 720 } },
});
const page = await ctx.newPage();

// Ensure light mode before any script runs
await page.addInitScript(() => {
  try {
    localStorage.setItem('wcs-theme', 'light');
    localStorage.setItem('theme', 'light');
    localStorage.setItem('sugarpush-theme', 'light');
  } catch {}
});

await page.goto('https://sugarpush.dance/de/planer/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);

// Inject subtle SugarPush teal cursor pointer + click ripple
await page.evaluate(() => {
  document.documentElement.classList.remove('dark');
  const style = document.createElement('style');
  style.textContent = `
    #sp-cursor {
      position: fixed; z-index: 999999; pointer-events: none;
      width: 24px; height: 24px; border-radius: 50%;
      background: rgba(20, 184, 166, 0.28);
      border: 2.5px solid #0D9488;
      box-shadow: 0 2px 10px rgba(13, 148, 136, 0.45);
      transform: translate(-50%, -50%);
      transition: left 0.45s cubic-bezier(0.22, 1, 0.36, 1), top 0.45s cubic-bezier(0.22, 1, 0.36, 1), transform 0.14s ease, opacity 0.3s ease;
      left: 640px; top: 360px; opacity: 0;
    }
    #sp-cursor.visible { opacity: 1; }
    #sp-cursor.click { transform: translate(-50%, -50%) scale(0.72); background: rgba(20, 184, 166, 0.65); }
    @keyframes sp-ring {
      0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0.9; }
      100% { transform: translate(-50%, -50%) scale(2.4); opacity: 0; }
    }
    .sp-ripple {
      position: fixed; z-index: 999998; pointer-events: none;
      width: 28px; height: 28px; border-radius: 50%;
      border: 2.5px solid #14B8A6;
      animation: sp-ring 0.55s ease-out forwards;
    }
    .sp-highlight {
      outline: 3px solid #14B8A6 !important;
      outline-offset: 3px !important;
      border-radius: 14px;
      transition: outline-color 0.25s ease;
    }
  `;
  document.head.appendChild(style);
  const c = document.createElement('div');
  c.id = 'sp-cursor';
  document.body.appendChild(c);
  window.__spMove = (x, y) => {
    c.classList.add('visible');
    c.style.left = x + 'px';
    c.style.top = y + 'px';
  };
  window.__spClick = (x, y) => {
    window.__spMove(x, y);
    c.classList.add('click');
    const r = document.createElement('div');
    r.className = 'sp-ripple';
    r.style.left = x + 'px';
    r.style.top = y + 'px';
    document.body.appendChild(r);
    setTimeout(() => c.classList.remove('click'), 160);
    setTimeout(() => r.remove(), 600);
  };
  window.__spHide = () => c.classList.remove('visible');
  window.__spHighlight = (sel, on) => {
    const el = document.querySelector(sel);
    if (!el) return;
    if (on) el.classList.add('sp-highlight');
    else el.classList.remove('sp-highlight');
  };
});

async function moveTo(selector, waitMs = 500) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) return null;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.evaluate(({ x, y }) => window.__spMove(x, y), { x, y });
  await page.waitForTimeout(waitMs);
  return { x, y };
}

async function clickAt(selector, waitBefore = 450, waitAfter = 300) {
  const pt = await moveTo(selector, waitBefore);
  if (!pt) {
    await page.locator(selector).first().click();
    return;
  }
  await page.evaluate(({ x, y }) => window.__spClick(x, y), pt);
  await page.waitForTimeout(120);
  await page.locator(selector).first().click();
  await page.waitForTimeout(waitAfter);
}

async function smoothScroll(toY, durationMs = 1200) {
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

// Mark exact recording start when page is fully loaded and ready
const tRecStart = Date.now();
const elapsed = () => (Date.now() - tRecStart) / 1000;
async function waitUntil(sec) {
  const rem = Math.max(0, sec - elapsed());
  if (rem > 0) await page.waitForTimeout(rem * 1000);
}

// Record offset where the clean live frame begins (we'll trim the first pre-load seconds!)
const cleanStartOffsetSec = 0;

// --- Scene 01 (tail after intro poster): Planner rests cleanly ---
console.log('t=' + elapsed().toFixed(2), 'Scene 01 ready');
await waitUntil(segTimes['01_intro'].end);

// --- Scene 02: Show European planner & subtly highlight the filter bar & subscribe btn ---
console.log('t=' + elapsed().toFixed(2), 'Scene 02 start');
await waitUntil(segTimes['02_planner'].start + 1.5);
await page.evaluate(() => window.__spHighlight('#planner-filter-bar', true));
await waitUntil(segTimes['02_planner'].start + 5.0);
await page.evaluate(() => window.__spHighlight('#planner-filter-bar', false));
await moveTo('#kalender-hero-subscribe-btn', 700);
await page.evaluate(() => window.__spHighlight('#kalender-hero-subscribe-btn', true));
await waitUntil(segTimes['02_planner'].start + 9.2);
await page.evaluate(() => window.__spHighlight('#kalender-hero-subscribe-btn', false));
await waitUntil(segTimes['02_planner'].end);

// --- Scene 03: Pick Zürich + 100 km ---
console.log('t=' + elapsed().toFixed(2), 'Scene 03 start');
await clickAt('#planner-home-city', 500, 350);
await page.keyboard.type('Zürich', { delay: 110 });
await page.waitForTimeout(1400); // let viewer clearly see the dropdown suggestion!
const optBox = page.locator('[role="option"]').first();
if (await optBox.count() > 0) {
  await clickAt('[role="option"]', 450, 400);
}
await waitUntil(segTimes['03_zurich'].start + 7.2);
await clickAt('[data-planner-regional="100"]', 550, 400);
await page.evaluate(() => window.__spHighlight('[data-planner-regional="100"]', true));
await page.waitForTimeout(1800);
await page.evaluate(() => window.__spHighlight('[data-planner-regional="100"]', false));
await waitUntil(segTimes['03_zurich'].end);

// --- Scene 04: Highlight Pro Region, WSDC Region, Keine Kurse, scroll Timeline ---
console.log('t=' + elapsed().toFixed(2), 'Scene 04 start');
await moveTo('#planner-pro-control', 550);
await page.evaluate(() => window.__spHighlight('#planner-pro-control', true));
await page.waitForTimeout(1400);
await page.evaluate(() => window.__spHighlight('#planner-pro-control', false));
await moveTo('#planner-wsdc-control', 550);
await page.evaluate(() => window.__spHighlight('#planner-wsdc-control', true));
await page.waitForTimeout(1400);
await page.evaluate(() => window.__spHighlight('#planner-wsdc-control', false));
await moveTo('[data-planner-category="no-kurs"]', 500);
await page.waitForTimeout(700);
await page.evaluate(() => window.__spHide());
await smoothScroll(540, 1800);
await page.waitForTimeout(2200);
await smoothScroll(0, 1500);
await waitUntil(segTimes['04_pro_wsdc'].end);

// --- Scene 05: Switch to Karte tab ---
console.log('t=' + elapsed().toFixed(2), 'Scene 05 start');
await clickAt('#planner-tab-map', 500, 700);
await page.evaluate(() => window.__spHide());
await smoothScroll(290, 900);
await waitUntil(segTimes['05_map'].end);

// --- Scene 06: Open Kalender abonnieren modal & highlight dynamic live feed + copy URL ---
console.log('t=' + elapsed().toFixed(2), 'Scene 06 start');
await smoothScroll(0, 600);
await clickAt('#karte-hero-subscribe-btn, #kalender-hero-subscribe-btn', 550, 700);
await page.evaluate(() => window.__spHighlight('[data-feed-id="dynamic"]', true));
await waitUntil(segTimes['06_modal'].start + 5.8);
await moveTo('[data-feed-id="dynamic"] a[href^="webcal://"]', 550);
await page.waitForTimeout(1100);
await moveTo('[data-feed-id="dynamic"] a[href*="calendar.google.com"]', 550);
await page.waitForTimeout(1100);
await clickAt('[data-feed-id="dynamic"] button', 550, 1200);
await page.waitForTimeout(1500);
await page.evaluate(() => window.__spHighlight('[data-feed-id="dynamic"]', false));
await waitUntil(segTimes['06_modal'].end);

// --- Scene 07: Open update frequency accordion briefly, then let outro card take over ---
console.log('t=' + elapsed().toFixed(2), 'Scene 07 start');
const modalScroll = await page.locator('#calendar-subscribe-modal > div').evaluate((el) => {
  el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  return true;
}).catch(() => false);
await page.waitForTimeout(700);
const summary = page.locator('#calendar-subscribe-modal details summary');
if (await summary.count() > 0) {
  await clickAt('#calendar-subscribe-modal details summary', 400, 800);
}
await waitUntil(OUTRO_CARD_START + 0.5);
console.log('t=' + elapsed().toFixed(2), 'Done recording!');

const video = page.video();
await ctx.close();
const rawPath = await video.path();
await browser.close();

const recInfo = {
  rawVideo: rawPath,
  introCardEnd: INTRO_CARD_END,
  outroCardStart: OUTRO_CARD_START,
  totalDur: TOTAL_DUR,
  leadIn: LEAD_IN,
  gap: GAP,
  outroTail: OUTRO_TAIL,
  segTimes,
  recordedSec: elapsed(),
};
fs.writeFileSync(`${BASE}/timeline.json`, JSON.stringify(recInfo, null, 2));
console.log('Saved raw video:', rawPath, 'recordedSec:', elapsed().toFixed(2));
