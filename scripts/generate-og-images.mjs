#!/usr/bin/env node
/**
 * Erzeugt die vier 1200x630 Open-Graph-Vorschaubilder unter public/og/*.png
 * im Soft-Navy- & WCS-Pink-Markendesign über Playwright/Chromium.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const OUT_DIR = path.resolve(process.cwd(), 'public/og');
const SYSTEM_CHROME = '/usr/bin/google-chrome';

const LOCAL_LOGO_PATH = path.resolve(process.cwd(), 'public/logo-hannover.jpg');
const LOGO_FILE_ID = '1IJL3oubfPS54iuk1KyBRGfUN5qKGZAjP';
const LOGO_URL_CANDIDATES = [
  `https://lh3.googleusercontent.com/d/${LOGO_FILE_ID}`,
  `https://drive.google.com/thumbnail?id=${LOGO_FILE_ID}&sz=w1000`,
  `https://drive.google.com/uc?export=view&id=${LOGO_FILE_ID}`,
];

async function loadLogoMarkup() {
  if (fs.existsSync(LOCAL_LOGO_PATH)) {
    const buf = fs.readFileSync(LOCAL_LOGO_PATH);
    if (buf.length > 1000) {
      const dataUri = `data:image/jpeg;base64,${buf.toString('base64')}`;
      console.log(`✓ Lokales WCS-Hannover-Logo geladen (${Math.round(buf.length / 1024)} KB) von public/logo-hannover.jpg`);
      return `<img src="${dataUri}" alt="Logo West Coast Swing Hannover" class="logo-img" />`;
    }
  }
  for (const url of LOGO_URL_CANDIDATES) {
    try {
      const res = await fetch(url, { redirect: 'follow' });
      if (!res.ok) continue;
      const contentType = res.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000) continue;
      const dataUri = `data:${contentType.split(';')[0]};base64,${buf.toString('base64')}`;
      console.log(`✓ Echtes WCS-Hannover-Logo geladen (${Math.round(buf.length / 1024)} KB) von ${url}`);
      return `<img src="${dataUri}" alt="Logo West Coast Swing Hannover" class="logo-img" />`;
    } catch (err) {
      console.warn(`⚠ Logo-Abruf fehlgeschlagen (${url}):`, err?.message || err);
    }
  }
  console.warn('⚠ Konnte das echte Logo nicht laden – nutze SVG-Fallback.');
  return LOGO_SVG;
}

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="64" height="64">
  <rect width="120" height="120" rx="26" fill="#161E31"/>
  <circle cx="44" cy="38" r="8" fill="none" stroke="#FFFFFF" stroke-width="5"/>
  <path d="M44 46C44 63 39 75 33 93M44 67L54 93M44 53L62 60" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
  <circle cx="76" cy="40" r="8" fill="none" stroke="#FFFFFF" stroke-width="5"/>
  <path d="M67 36C73 27 87 28 92 38" fill="none" stroke="#E83E8C" stroke-width="7" stroke-linecap="round"/>
  <path d="M76 48C74 64 79 76 86 93M75 68L64 93M76 54L62 60" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
</svg>`;

const CARDS = [
  {
    file: 'home.png',
    kicker: 'WEST COAST SWING HANNOVER & REGION',
    title: 'Partys, Kurse, Workshops & Live-Kalender',
    subtitle: 'Alle regionalen WCS-Termine in Hannover, Niedersachsen & Umgebung – mit interaktiver Event-Karte, Monatskalender und BPM-Zähler.',
    pills: ['Live-Kalender', 'Event-Karte', 'WSDC-Overlay', 'BPM-Zähler'],
    url: 'www.wcs-hannover.de',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot pink"></span><span>WCS Social Party · Hannover</span><span class="tag">Party</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>WCS Kurs &amp; Technik · Garbsen</span><span class="tag">Kurs</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Wochenend-Workshop · Braunschweig</span><span class="tag">Workshop</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>★ WSDC-Festival · Deutschland</span><span class="tag violet-tag">WSDC</span></div>
      </div>`,
  },
  {
    file: 'planer.png',
    kicker: 'WEST COAST SWING EVENT-PLANER',
    title: 'Jahres-Timeline, Kalender & Karte in einem Tool',
    subtitle: 'Plane regionale Partys, Kurse, Pro-Workshops und WSDC-Festivals auf einen Blick – mit Überschneidungs-Check und 1-Klick-Export.',
    pills: ['Jahres-Timeline', 'Überschneidungs-Check', 'Kalender & Karte', 'Regional + WSDC'],
    url: 'www.wcs-hannover.de/planer/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot pink"></span><span>WCS Social Party · Hannover</span><span class="tag">Party</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Pro-Workshop · Norddeutschland</span><span class="tag">Pro</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>🇩🇪 German Open · WSDC</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>⚡ Wochenend-Check · Aktiv</span><span class="tag">Planer</span></div>
      </div>`,
  },
  {
    file: 'events.png',
    kicker: 'ALLE WEST COAST SWING TERMINE',
    title: 'Partys, Kurse, Workshops & Festivals als Liste',
    subtitle: 'Alle West-Coast-Swing-Angebote in Hannover, Region, Deutschland & Europa – filterbar nach Standort, Umkreis, Kategorie und Veranstalter.',
    pills: ['Standort & Umkreis', 'Partys & Kurse', 'Pro-Workshops', '★ WSDC-Festivals'],
    url: 'www.wcs-hannover.de/events/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot pink"></span><span>WCS Social Party · Hannover</span><span class="tag">Party</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>WCS Kurs &amp; Technik · Region</span><span class="tag">Kurs</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Wochenend-Workshop · Pro</span><span class="tag">Workshop</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>★ WSDC-Festival · DACH / EU</span><span class="tag violet-tag">WSDC</span></div>
      </div>`,
  },
  {
    file: 'karte.png',
    kicker: 'INTERAKTIVE KARTENPLANUNG',
    title: 'West Coast Swing Event-Karte & Umkreissuche',
    subtitle: 'Entdecke WCS-Partys, Kurse, Workshops und WSDC-Festivals nach Entfernung ab Hannover – inklusive Radius-Kreis und Google-Maps-Route.',
    pills: ['Umkreis-Filter', 'Luftlinie ab Hannover', 'WSDC DE/DACH/EU', 'Route ↗'],
    url: 'www.wcs-hannover.de/karte/',
    visual: `
      <div class="visual-card map-visual">
        <svg viewBox="0 0 360 320" width="360" height="320" aria-hidden="true">
          <defs>
            <radialGradient id="rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#E83E8C" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="#E83E8C" stop-opacity="0.02"/>
            </radialGradient>
          </defs>
          <g stroke="#2a3a5e" stroke-width="1" opacity="0.55">
            <line x1="0" y1="64" x2="360" y2="64"/><line x1="0" y1="128" x2="360" y2="128"/>
            <line x1="0" y1="192" x2="360" y2="192"/><line x1="0" y1="256" x2="360" y2="256"/>
            <line x1="72" y1="0" x2="72" y2="320"/><line x1="144" y1="0" x2="144" y2="320"/>
            <line x1="216" y1="0" x2="216" y2="320"/><line x1="288" y1="0" x2="288" y2="320"/>
          </g>
          <circle cx="180" cy="160" r="118" fill="url(#rad)" stroke="#E83E8C" stroke-width="2" stroke-dasharray="7 6"/>
          <circle cx="180" cy="160" r="62" fill="none" stroke="#E83E8C" stroke-width="1.5" opacity="0.5"/>
          <circle cx="180" cy="160" r="16" fill="#E83E8C" stroke="#ffffff" stroke-width="3.5"/>
          <text x="180" y="165" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="Inter,sans-serif">8</text>
          <circle cx="242" cy="148" r="13" fill="#0ea5e9" stroke="#ffffff" stroke-width="3"/>
          <circle cx="122" cy="194" r="13" fill="#f59e0b" stroke="#ffffff" stroke-width="3"/>
          <circle cx="218" cy="96" r="12" fill="#10b981" stroke="#ffffff" stroke-width="3"/>
          <circle cx="96" cy="92" r="14" fill="#7c3aed" stroke="#ffffff" stroke-width="3"/>
          <text x="96" y="97" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="Inter,sans-serif">★</text>
          <circle cx="278" cy="232" r="14" fill="#7c3aed" stroke="#ffffff" stroke-width="3"/>
          <text x="278" y="237" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="Inter,sans-serif">★</text>
        </svg>
      </div>`,
  },
  {
    file: 'kalender.png',
    kicker: 'MONATSKALENDER & TERMINPLANUNG',
    title: 'West Coast Swing Kalender für Hannover & Region',
    subtitle: 'Alle Partys, Kurse, Workshops und WSDC-Festivals übersichtlich im Monatsraster – mit 1-Klick-Export in Apple & Google Kalender.',
    pills: ['Monatsraster', 'Tagesdetails', 'Apple (.ics)', 'Google Kalender ↗'],
    url: 'www.wcs-hannover.de/kalender/',
    visual: `
      <div class="visual-card cal-visual">
        <div class="cal-head"><span>Monatsplaner</span><span class="cal-pill">WCS Live</span></div>
        <div class="cal-days">
          <span>Mo</span><span>Di</span><span>Mi</span><span>Do</span><span>Fr</span><span>Sa</span><span>So</span>
        </div>
        <div class="cal-grid">
          <div class="c">1</div><div class="c ev blue-b">2</div><div class="c">3</div><div class="c ev blue-b">4</div><div class="c ev pink-b">5</div><div class="c ev amber-b">6</div><div class="c">7</div>
          <div class="c">8</div><div class="c ev blue-b">9</div><div class="c">10</div><div class="c ev violet-b">11</div><div class="c ev violet-b">12</div><div class="c ev pink-b">13</div><div class="c ev violet-b">14</div>
          <div class="c">15</div><div class="c ev blue-b">16</div><div class="c">17</div><div class="c">18</div><div class="c ev pink-b">19</div><div class="c ev amber-b">20</div><div class="c">21</div>
          <div class="c">22</div><div class="c ev blue-b">23</div><div class="c">24</div><div class="c">25</div><div class="c ev pink-b">26</div><div class="c ev pink-b">27</div><div class="c">28</div>
        </div>
      </div>`,
  },
  {
    file: 'bpm.png',
    kicker: 'STANDALONE TAP-TEMPO WERKZEUG',
    title: 'West Coast Swing BPM-Zähler & Tempo-Zonen',
    subtitle: 'Miss das Song-Tempo in Sekunden per Touch, Mausklick oder Leertaste – mit direkter Einordnung von Blues bis High-Energy.',
    pills: ['Touch & Leertaste', 'Slow < 88', 'Groove 88–108', 'Up-Tempo 109–120'],
    url: 'www.wcs-hannover.de/bpm/',
    visual: `
      <div class="visual-card bpm-visual">
        <svg class="ekg" viewBox="0 0 240 60" width="220" height="54" fill="none" stroke="#E83E8C" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 34 H58 L78 10 L106 52 L128 18 L146 34 H234"/>
        </svg>
        <div class="bpm-num">102 <span>BPM</span></div>
        <div class="bpm-zone">Klassischer WCS-Groove</div>
      </div>`,
  },
  {
    file: 'wsdc.png',
    kicker: 'WSDC & PRO-EVENTS JAHRESÜBERSICHT',
    title: 'WSDC Festivals & WCS Pro-Workshops 2027',
    subtitle: 'Alle WSDC-Registry-Events in Deutschland, DACH & Europa sowie kuratierte Pro-Workshops kompakt nach Monaten – mit Überschneidungs-Check.',
    pills: ['DE · DACH · Europa', '★ WSDC', '★ Pro-Events', 'Überschneidungs-Check'],
    url: 'www.wcs-hannover.de/wsdc/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot violet"></span><span>🇩🇪 German Open · WSDC</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>🇩🇪 Chaos Swing · Dresden</span><span class="tag">Pro</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>🇦🇹 SwingVester · Wels</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>⚡ Wochenend-Überschneidung</span><span class="tag">Check</span></div>
      </div>`,
  },
  {
    file: 'melden.png',
    kicker: 'COMMUNITY-EINREICHUNG',
    title: 'WCS Event oder Kurs melden',
    subtitle: 'Teile einen Link in 10 Sekunden oder melde Socials, regelmäßige Kurse, Workshops und Festivals direkt für den Kalender.',
    pills: ['Link teilen', 'Social schnell', 'Kurse', 'Workshops & Festivals'],
    url: 'www.wcs-hannover.de/melden/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot blue"></span><span>Nur einen Link teilen</span><span class="tag">10 Sek.</span></div>
        <div class="mini-row"><span class="dot pink"></span><span>Social / Party (Schnellmeldung)</span><span class="tag pink-tag">20 Sek.</span></div>
        <div class="mini-row"><span class="dot green"></span><span>Regelmäßiger Kurs</span><span class="tag">Wöchentl.</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Workshop / Festival</span><span class="tag">Details</span></div>
      </div>`,
  },
];

function renderCardHtml(card, logoMarkup) {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px; height: 630px; overflow: hidden;
    font-family: 'Inter', 'DejaVu Sans', system-ui, -apple-system, sans-serif;
    background: linear-gradient(135deg, #0F1524 0%, #161E31 55%, #1d2945 100%);
    color: #f8fafc;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 52px 60px 44px;
  }
  .glow-1 {
    position: absolute; top: -110px; left: -90px; width: 420px; height: 420px;
    border-radius: 50%; background: radial-gradient(circle, rgba(232,62,140,0.32) 0%, rgba(232,62,140,0) 70%);
  }
  .glow-2 {
    position: absolute; bottom: -140px; right: -80px; width: 460px; height: 460px;
    border-radius: 50%; background: radial-gradient(circle, rgba(14,165,233,0.18) 0%, rgba(14,165,233,0) 70%);
  }
  .top {
    position: relative; z-index: 2;
    display: flex; align-items: center; justify-content: space-between;
  }
  .brand { display: flex; align-items: center; gap: 16px; }
  .logo-box {
    width: 76px; height: 76px; border-radius: 18px; background: #ffffff;
    overflow: hidden;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 10px 25px rgba(0,0,0,0.28);
  }
  .logo-img {
    width: 100%; height: 100%;
    object-fit: cover; object-position: center;
    transform: scale(1.08);
    display: block;
  }
  .brand-name { font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.01em; }
  .brand-claim { font-size: 14px; font-weight: 600; color: #94a3b8; margin-top: 2px; }
  .kicker {
    padding: 8px 16px; border-radius: 999px;
    background: rgba(232,62,140,0.16); border: 1px solid rgba(232,62,140,0.45);
    color: #f9a8d4; font-size: 13px; font-weight: 800; letter-spacing: 0.08em;
  }
  .main {
    position: relative; z-index: 2;
    display: flex; align-items: center; justify-content: space-between; gap: 44px;
    margin: 22px 0;
  }
  .copy { flex: 1; min-width: 0; }
  h1 {
    font-size: 46px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em;
    color: #ffffff; margin-bottom: 18px;
  }
  .subtitle {
    font-size: 20px; line-height: 1.48; color: #cbd5e1; margin-bottom: 24px;
  }
  .pills { display: flex; flex-wrap: wrap; gap: 10px; }
  .pill {
    padding: 8px 15px; border-radius: 999px;
    background: rgba(242,245,250,0.08); border: 1px solid rgba(200,211,228,0.22);
    font-size: 14px; font-weight: 700; color: #e2e8f0;
  }
  .visual-card {
    width: 390px; flex-shrink: 0;
    background: rgba(15,21,36,0.75); border: 1px solid rgba(200,211,228,0.2);
    border-radius: 26px; padding: 22px;
    box-shadow: 0 20px 45px rgba(0,0,0,0.35);
  }
  .mini-row {
    display: flex; align-items: center; gap: 12px;
    padding: 13px 14px; border-radius: 14px;
    background: rgba(33,47,80,0.62); border: 1px solid rgba(200,211,228,0.12);
    font-size: 14px; font-weight: 700; color: #f1f5f9;
    margin-bottom: 10px;
  }
  .mini-row:last-child { margin-bottom: 0; }
  .dot { width: 11px; height: 11px; border-radius: 50%; flex-shrink: 0; }
  .pink { background: #E83E8C; } .blue { background: #0ea5e9; }
  .amber { background: #f59e0b; } .violet { background: #7c3aed; }
  .tag {
    margin-left: auto; font-size: 11px; font-weight: 800; padding: 4px 9px;
    border-radius: 999px; background: rgba(255,255,255,0.1); color: #e2e8f0;
  }
  .violet-tag { background: rgba(124,58,237,0.35); color: #ddd6fe; }
  .map-visual { padding: 14px; display: flex; align-items: center; justify-content: center; }
  .cal-head { display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: 16px; margin-bottom: 14px; }
  .cal-pill { font-size: 12px; padding: 4px 10px; border-radius: 999px; background: #E83E8C; color: #fff; }
  .cal-days, .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; text-align: center; }
  .cal-days { font-size: 12px; font-weight: 700; color: #94a3b8; margin-bottom: 8px; }
  .c {
    height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center;
    font-size: 13px; font-weight: 700; color: #94a3b8; background: rgba(33,47,80,0.4);
  }
  .ev { color: #ffffff; }
  .pink-b { background: rgba(232,62,140,0.35); border: 1.5px solid #E83E8C; }
  .blue-b { background: rgba(14,165,233,0.28); border: 1.5px solid #0ea5e9; }
  .amber-b { background: rgba(245,158,11,0.28); border: 1.5px solid #f59e0b; }
  .violet-b { background: rgba(124,58,237,0.35); border: 1.5px solid #7c3aed; }
  .bpm-visual {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 14px; padding: 34px 24px; text-align: center;
    border-color: rgba(232,62,140,0.45);
  }
  .bpm-num { font-size: 86px; font-weight: 800; line-height: 1; color: #ffffff; letter-spacing: -0.04em; }
  .bpm-num span { font-size: 22px; font-weight: 800; color: #94a3b8; letter-spacing: 0.08em; }
  .bpm-zone {
    padding: 8px 18px; border-radius: 999px;
    background: rgba(16,185,129,0.2); border: 1px solid rgba(16,185,129,0.5);
    color: #6ee7b7; font-size: 15px; font-weight: 800;
  }
  .bottom {
    position: relative; z-index: 2;
    display: flex; align-items: center; justify-content: space-between;
    padding-top: 16px; border-top: 1px solid rgba(200,211,228,0.16);
    font-size: 15px; font-weight: 700; color: #94a3b8;
  }
  .url { color: #f472b6; font-weight: 800; }
</style>
</head>
<body>
  <div class="glow-1"></div>
  <div class="glow-2"></div>
  <div class="top">
    <div class="brand">
      <div class="logo-box">${logoMarkup}</div>
      <div>
        <div class="brand-name">West Coast Swing Hannover &amp; Region</div>
        <div class="brand-claim">learn global. share local.</div>
      </div>
    </div>
    <div class="kicker">${card.kicker}</div>
  </div>
  <div class="main">
    <div class="copy">
      <h1>${card.title}</h1>
      <p class="subtitle">${card.subtitle}</p>
      <div class="pills">${card.pills.map((p) => `<span class="pill">${p}</span>`).join('')}</div>
    </div>
    ${card.visual}
  </div>
  <div class="bottom">
    <span>Community-Kalender · Kostenlos &amp; werbefrei</span>
    <span class="url">${card.url}</span>
  </div>
</body>
</html>`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const logoMarkup = await loadLogoMarkup();
  const browser = await chromium.launch({
    headless: true,
    ...(fs.existsSync(SYSTEM_CHROME) ? { executablePath: SYSTEM_CHROME } : {}),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });
    for (const card of CARDS) {
      await page.setContent(renderCardHtml(card, logoMarkup), { waitUntil: 'load' });
      const outPath = path.join(OUT_DIR, card.file);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`✓ Generiert: public/og/${card.file}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('✗ Fehler beim Erzeugen der OG-Bilder:', err);
  process.exit(1);
});
