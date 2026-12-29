#!/usr/bin/env node
/**
 * Erzeugt die YouTube-Kanal-Assets für Sugar Push (sugarpush.dance)
 * unter docs/assets/youtube-sugarpush/*.png im Nordic-Teal-&-Slate-Markendesign:
 *   - sugarpush-youtube-logo-800x800.png       (Profilbild, rund-crop-sicher)
 *   - sugarpush-youtube-banner-2560x1440.png   (Kanalbanner, Safe Area 1546x423)
 *   - sugarpush-youtube-watermark-150x150.png  (Video-Wasserzeichen, transparent)
 *
 * Hinweis: Liegt bewusst außerhalb von public/, damit die Dateien nicht in dist/
 * oder dist-sugarpush/ landen.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const OUT_DIR = path.resolve(process.cwd(), 'docs/assets/youtube-sugarpush');
const SYSTEM_CHROME = '/usr/bin/google-chrome';

const LOGO_MARK_SVG = (size = 120) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" fill="none">
  <line x1="22" y1="96" x2="98" y2="96" stroke="#14B8A6" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="44" cy="36" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/>
  <path d="M44 44C46 60 42 74 36 90M44 64L53 90M45 52L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/>
  <circle cx="76" cy="38" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/>
  <path d="M68 34C74 26 86 27 90 36" stroke="#14B8A6" stroke-width="5" stroke-linecap="round"/>
  <path d="M76 46C73 61 77 74 84 90M75 65L66 90M75 53L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/>
  <circle cx="60" cy="63" r="3.2" fill="#14B8A6"/>
</svg>`;

const LOGO_BOX_SVG = (size = 120) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" fill="none">
  <rect width="120" height="120" rx="26" fill="#0F1A20"/>
  <rect x="2" y="2" width="116" height="116" rx="24" stroke="#5EEAD4" stroke-opacity="0.35" stroke-width="2.5"/>
  <line x1="22" y1="96" x2="98" y2="96" stroke="#14B8A6" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="44" cy="36" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/>
  <path d="M44 44C46 60 42 74 36 90M44 64L53 90M45 52L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/>
  <circle cx="76" cy="38" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/>
  <path d="M68 34C74 26 86 27 90 36" stroke="#14B8A6" stroke-width="5" stroke-linecap="round"/>
  <path d="M76 46C73 61 77 74 84 90M75 65L66 90M75 53L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/>
  <circle cx="60" cy="63" r="3.2" fill="#14B8A6"/>
</svg>`;

const FONT_HEAD = `
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet" />
`;

function renderLogoHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 800px; height: 800px; overflow: hidden;
    background: radial-gradient(circle at 30% 25%, #16323c 0%, #0F1A20 55%, #091014 100%);
    display: flex; align-items: center; justify-content: center;
    position: relative;
  }
  .glow {
    position: absolute; width: 620px; height: 620px; border-radius: 50%;
    background: radial-gradient(circle, rgba(20,184,166,0.22) 0%, rgba(20,184,166,0) 68%);
  }
  .ring {
    position: absolute; width: 690px; height: 690px; border-radius: 50%;
    border: 3px solid rgba(94,234,212,0.22);
  }
  .mark {
    position: relative; z-index: 2;
    transform: translateY(-6px);
    filter: drop-shadow(0 20px 36px rgba(0,0,0,0.45));
  }
</style>
</head>
<body>
  <div class="glow"></div>
  <div class="ring"></div>
  <div class="mark">${LOGO_MARK_SVG(560)}</div>
</body>
</html>`;
}

function renderWatermarkHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 150px; height: 150px; overflow: hidden;
    background: transparent;
    display: flex; align-items: center; justify-content: center;
  }
  .wrap {
    width: 138px; height: 138px;
    display: flex; align-items: center; justify-content: center;
    opacity: 0.92;
    filter: drop-shadow(0 4px 10px rgba(0,0,0,0.45));
  }
</style>
</head>
<body>
  <div class="wrap">${LOGO_BOX_SVG(134)}</div>
</body>
</html>`;
}

function renderBannerHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
${FONT_HEAD}
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 2560px; height: 1440px; overflow: hidden;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    background: linear-gradient(135deg, #070d11 0%, #0F1A20 48%, #132830 100%);
    color: #F7FAFA;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  /* Dezente Hintergrund-Grafik (TV & Desktop) */
  .grid-bg {
    position: absolute; inset: 0;
    background-image:
      linear-gradient(to right, rgba(94,234,212,0.045) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(94,234,212,0.045) 1px, transparent 1px);
    background-size: 96px 96px;
    mask-image: radial-gradient(ellipse 75% 65% at 50% 50%, #000 35%, transparent 100%);
    -webkit-mask-image: radial-gradient(ellipse 75% 65% at 50% 50%, #000 35%, transparent 100%);
  }
  .glow-left {
    position: absolute; top: 180px; left: -120px; width: 920px; height: 920px; border-radius: 50%;
    background: radial-gradient(circle, rgba(20,184,166,0.28) 0%, rgba(20,184,166,0) 68%);
  }
  .glow-right {
    position: absolute; bottom: 80px; right: -140px; width: 980px; height: 980px; border-radius: 50%;
    background: radial-gradient(circle, rgba(13,148,136,0.24) 0%, rgba(13,148,136,0) 68%);
  }
  .glow-center {
    position: absolute; width: 1200px; height: 520px; border-radius: 50%;
    background: radial-gradient(ellipse, rgba(20,184,166,0.14) 0%, rgba(20,184,166,0) 72%);
  }
  /* Dezente Deko-Kreise außerhalb der Safe Area für TV/Desktop-Tiefe */
  .deco-node {
    position: absolute; border-radius: 50%; opacity: 0.55;
    box-shadow: 0 0 28px rgba(20,184,166,0.25);
  }
  .n1 { width: 18px; height: 18px; background: #14B8A6; top: 575px; left: 260px; }
  .n2 { width: 14px; height: 14px; background: #7C3AED; top: 690px; left: 370px; }
  .n3 { width: 12px; height: 12px; background: #E83E8C; top: 830px; left: 295px; }
  .n4 { width: 16px; height: 16px; background: #0ea5e9; top: 600px; right: 320px; }
  .n5 { width: 18px; height: 18px; background: #14B8A6; top: 750px; right: 250px; }
  .n6 { width: 14px; height: 14px; background: #7C3AED; top: 845px; right: 380px; }

  /* Offizielle YouTube Safe Area: 1546 x 423 px (zentriert in 2560 x 1440) */
  .safe {
    position: relative; z-index: 2;
    width: 1460px; height: 390px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 48px;
    padding: 0 36px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 42px;
    flex: 1;
    min-width: 0;
  }
  .logo-box {
    width: 224px; height: 224px; flex-shrink: 0;
    filter: drop-shadow(0 20px 44px rgba(0,0,0,0.48));
  }
  .text { min-width: 0; }
  .kicker {
    display: inline-block;
    padding: 9px 20px;
    border-radius: 999px;
    background: rgba(20,184,166,0.16);
    border: 1.5px solid rgba(45,212,191,0.45);
    color: #5EEAD4;
    font-size: 18px;
    font-weight: 800;
    letter-spacing: 0.12em;
    margin-bottom: 18px;
  }
  h1 {
    font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
    font-size: 92px;
    font-weight: 800;
    line-height: 1.0;
    letter-spacing: -0.03em;
    color: #FFFFFF;
    margin-bottom: 16px;
  }
  .claim {
    font-size: 31px;
    font-weight: 600;
    line-height: 1.28;
    color: #CBDCE0;
    margin-bottom: 22px;
  }
  .pills {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: nowrap;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 9px 18px;
    border-radius: 999px;
    background: rgba(247,250,250,0.08);
    border: 1px solid rgba(169,194,201,0.26);
    font-size: 19px;
    font-weight: 700;
    color: #E2EFF2;
    white-space: nowrap;
  }
  .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
  .sky { background: #0ea5e9; }
  .pink { background: #E83E8C; }
  .teal { background: #14B8A6; }
  .violet { background: #7C3AED; }

  .cta-col {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: center;
    gap: 14px;
    flex-shrink: 0;
  }
  .url-badge {
    padding: 16px 28px;
    border-radius: 18px;
    background: rgba(9,16,20,0.78);
    border: 2px solid rgba(45,212,191,0.52);
    color: #2DD4BF;
    font-size: 30px;
    font-weight: 800;
    letter-spacing: -0.01em;
    box-shadow: 0 16px 36px rgba(0,0,0,0.35);
    white-space: nowrap;
  }
  .sub {
    font-size: 19px;
    font-weight: 600;
    color: #94B1B9;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
</style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="glow-left"></div>
  <div class="glow-right"></div>
  <div class="glow-center"></div>
  <div class="deco-node n1"></div>
  <div class="deco-node n2"></div>
  <div class="deco-node n3"></div>
  <div class="deco-node n4"></div>
  <div class="deco-node n5"></div>
  <div class="deco-node n6"></div>

  <div class="safe">
    <div class="brand-row">
      <div class="logo-box">${LOGO_BOX_SVG(224)}</div>
      <div class="text">
        <div class="kicker">INTERNATIONAL WEST COAST SWING</div>
        <h1>Sugar Push</h1>
        <div class="claim">International Events, Classes &amp; Socials.</div>
        <div class="pills">
          <span class="pill"><span class="dot sky"></span>Classes</span>
          <span class="pill"><span class="dot pink"></span>Socials</span>
          <span class="pill"><span class="dot teal"></span>Pro Radar</span>
          <span class="pill"><span class="dot violet"></span>WSDC</span>
        </div>
      </div>
    </div>
    <div class="cta-col">
      <div class="url-badge">sugarpush.dance</div>
      <div class="sub">Free &middot; Ad-free &middot; 40+ countries</div>
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(fs.existsSync(SYSTEM_CHROME) ? { executablePath: SYSTEM_CHROME } : {}),
  });
  try {
    // 1. Profilbild / Logo (800 x 800)
    const logoPage = await browser.newPage({
      viewport: { width: 800, height: 800 },
      deviceScaleFactor: 1,
    });
    await logoPage.setContent(renderLogoHtml(), { waitUntil: 'load' });
    await logoPage.screenshot({
      path: path.join(OUT_DIR, 'sugarpush-youtube-logo-800x800.png'),
      type: 'png',
    });
    await logoPage.close();
    console.log('✓ Generiert: docs/assets/youtube-sugarpush/sugarpush-youtube-logo-800x800.png');

    // 2. Kanalbanner (2560 x 1440, Safe Area 1546 x 423)
    const bannerPage = await browser.newPage({
      viewport: { width: 2560, height: 1440 },
      deviceScaleFactor: 1,
    });
    await bannerPage.setContent(renderBannerHtml(), { waitUntil: 'networkidle' });
    await bannerPage.evaluate(() => document.fonts?.ready);
    await bannerPage.screenshot({
      path: path.join(OUT_DIR, 'sugarpush-youtube-banner-2560x1440.png'),
      type: 'png',
    });
    await bannerPage.close();
    console.log('✓ Generiert: docs/assets/youtube-sugarpush/sugarpush-youtube-banner-2560x1440.png');

    // 3. Video-Wasserzeichen (150 x 150, transparent)
    const wmPage = await browser.newPage({
      viewport: { width: 150, height: 150 },
      deviceScaleFactor: 1,
    });
    await wmPage.setContent(renderWatermarkHtml(), { waitUntil: 'load' });
    await wmPage.screenshot({
      path: path.join(OUT_DIR, 'sugarpush-youtube-watermark-150x150.png'),
      type: 'png',
      omitBackground: true,
    });
    await wmPage.close();
    console.log('✓ Generiert: docs/assets/youtube-sugarpush/sugarpush-youtube-watermark-150x150.png');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('✗ Fehler beim Erzeugen der YouTube-Assets:', err);
  process.exit(1);
});
