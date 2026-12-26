import fs from 'node:fs';
import { chromium } from 'playwright-core';

const LOGO_PATH = 'public/brands/sugarpush/logo-512.png';
const logoB64 = fs.readFileSync(LOGO_PATH).toString('base64');
const OUT = process.env.OUT_DIR || 'videos/calendar-feed';

const baseCss = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px; height: 720px; overflow: hidden;
    background: #0F1A20;
    color: #F8FAFC;
    font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    position: relative;
  }
  .bg-circles {
    position: absolute; inset: 0; overflow: hidden; pointer-events: none;
  }
  .c1 {
    position: absolute; width: 920px; height: 920px; border-radius: 50%;
    right: -120px; top: -180px;
    border: 130px solid rgba(20, 184, 166, 0.085);
  }
  .c2 {
    position: absolute; width: 620px; height: 620px; border-radius: 50%;
    left: -180px; bottom: -220px;
    background: radial-gradient(circle, rgba(20, 184, 166, 0.09) 0%, rgba(15, 26, 32, 0) 70%);
  }
  .brand-row {
    position: absolute; top: 56px; left: 76px; display: flex; align-items: center; gap: 22px;
  }
  .logo {
    width: 72px; height: 72px; border-radius: 18px; overflow: hidden;
    box-shadow: 0 8px 30px rgba(0,0,0,0.45);
    border: 1px solid rgba(20,184,166,0.28);
  }
  .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .brand-name { font-size: 30px; font-weight: 800; letter-spacing: -0.02em; color: #FFFFFF; }
  .brand-claim { font-size: 16px; font-weight: 500; color: #94A3B8; margin-top: 4px; }
  .accent-bar { width: 88px; height: 7px; border-radius: 99px; background: #14B8A6; margin-bottom: 24px; }
  .pill {
    display: inline-flex; align-items: center; padding: 9px 18px; border-radius: 999px;
    border: 1.5px solid rgba(20,184,166,0.48); background: rgba(20,184,166,0.11);
    color: #E2E8F0; font-size: 15px; font-weight: 700;
  }
  .glass-card {
    background: rgba(15, 31, 38, 0.82);
    border: 1.5px solid rgba(20, 184, 166, 0.34);
    border-radius: 26px;
    padding: 30px 28px;
    box-shadow: 0 24px 60px rgba(0,0,0,0.42);
  }
`;

const introHtml = `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
  <div class="bg-circles"><div class="c1"></div><div class="c2"></div></div>
  <div class="brand-row">
    <div class="logo"><img src="data:image/png;base64,${logoB64}" /></div>
    <div>
      <div class="brand-name">sugarpush.dance</div>
      <div class="brand-claim">Every floor matters – from your hometown to global events.</div>
    </div>
  </div>
  <div style="position:absolute; top:208px; left:76px; width:680px;">
    <div class="accent-bar"></div>
    <h1 style="font-size:56px; line-height:1.06; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF;">
      Dein eigener<br/>Kalender-Feed
    </h1>
    <p style="font-size:28px; line-height:1.34; font-weight:600; color:#E2E8F0; margin-top:22px;">
      Socials, Pro- &amp; WSDC-Events.<br/>
      <span style="color:#14B8A6;">Live filtern &amp; einmal abonnieren.</span>
    </p>
    <div style="display:flex; flex-wrap:wrap; gap:12px; margin-top:34px;">
      <span class="pill">Event-Planer</span>
      <span class="pill">Apple · Google · Outlook</span>
      <span class="pill">Live-Sync</span>
    </div>
  </div>
  <div class="glass-card" style="position:absolute; top:198px; right:76px; width:390px;">
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px;">
      <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Live-Auswahl</span>
      <span style="font-size:12px; font-weight:800; color:#14B8A6; background:rgba(20,184,166,0.16); border:1px solid rgba(20,184,166,0.4); padding:4px 10px; border-radius:99px;">LIVE</span>
    </div>
    <div style="background:rgba(30,49,59,0.7); border:1px solid rgba(148,163,184,0.2); border-radius:14px; padding:14px 16px; font-size:15px; font-weight:600; color:#5EEAD4; margin-bottom:18px;">
      Zürich ≤ 100 km · Pro · WSDC
    </div>
    <div style="display:flex; flex-direction:column; gap:11px;">
      <div style="display:flex; align-items:center; gap:11px; background:rgba(255,255,255,0.045); border-radius:12px; padding:12px 14px; font-size:14px; color:#E2E8F0;">
        <span style="width:10px;height:10px;border-radius:50%;background:#14B8A6;flex-shrink:0;"></span>
        <span>Socials &amp; Partys · 72 Termine</span>
      </div>
      <div style="display:flex; align-items:center; gap:11px; background:rgba(255,255,255,0.045); border-radius:12px; padding:12px 14px; font-size:14px; color:#E2E8F0;">
        <span style="width:10px;height:10px;border-radius:50%;background:#A78BFA;flex-shrink:0;"></span>
        <span>WSDC &amp; Pro-Events in der Region</span>
      </div>
      <div style="display:flex; align-items:center; justify-content:space-between; background:rgba(20,184,166,0.16); border:1px solid rgba(20,184,166,0.45); border-radius:12px; padding:12px 14px; font-size:14px; font-weight:700; color:#FFFFFF;">
        <span>webcal:// Feed</span>
        <span style="color:#5EEAD4;">83 Termine</span>
      </div>
    </div>
  </div>
  <div style="position:absolute; bottom:52px; left:76px; font-size:18px; font-weight:600; color:#94A3B8;">
    Ein Kalender für deine Community · sugarpush.dance
  </div>
</body></html>`;

const outroHtml = `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
  <div class="bg-circles"><div class="c1"></div><div class="c2"></div></div>
  <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:60px;">
    <div class="logo" style="width:104px; height:104px; border-radius:26px; margin-bottom:28px;">
      <img src="data:image/png;base64,${logoB64}" />
    </div>
    <h1 style="font-size:46px; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF;">sugarpush.dance/de/planer/</h1>
    <p style="font-size:24px; font-weight:500; color:#5EEAD4; margin-top:14px;">
      Dein eigener WCS-Kalender · Kostenlos &amp; ohne Login
    </p>
    <div style="display:flex; gap:14px; margin-top:34px;">
      <span class="pill">Apple Kalender</span>
      <span class="pill">Google Kalender</span>
      <span class="pill">Outlook</span>
      <span class="pill">Auto-Update</span>
    </div>
    <p style="font-size:16px; color:#94A3B8; margin-top:44px;">
      Every floor matters – from your hometown to global events.
    </p>
  </div>
</body></html>`;

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.setContent(introHtml, { waitUntil: 'load' });
await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/intro.png` });
await page.setContent(outroHtml, { waitUntil: 'load' });
await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/outro.png` });
await browser.close();
console.log('Rendered intro.png and outro.png');
