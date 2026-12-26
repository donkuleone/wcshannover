import fs from 'node:fs';
import { chromium } from 'playwright-core';

const SUGAR_LOGO = 'public/brands/sugarpush/logo-512.png';
const HANNOVER_LOGO = 'public/logo-hannover.jpg';
const sugarB64 = fs.readFileSync(SUGAR_LOGO).toString('base64');
const hannoverB64 = fs.readFileSync(HANNOVER_LOGO).toString('base64');
const OUT = process.env.OUT_DIR || 'videos/making-of-sugarpush';
fs.mkdirSync(OUT, { recursive: true });

// Crisp inline SVGs in brand colors — no system emojis!
const svgCode = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`;
const svgBolt = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
const svgDb = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`;
const svgGlobe = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
const svgRadar = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/><path d="M4 6h.01"/><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67"/><path d="M12 18h.01"/><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67"/><circle cx="12" cy="12" r="2"/><path d="m13.41 10.59 5.66-5.66"/></svg>`;
const svgShield = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`;
const svgChart = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`;
const svgPin = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;
const svgSpark = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>`;
const svgArrowRight = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
const svgCheck = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

const baseCss = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px; height: 720px; overflow: hidden;
    background: #0F1A20;
    color: #F8FAFC;
    font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    position: relative;
  }
  .bg-circles { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .c1 {
    position: absolute; width: 920px; height: 920px; border-radius: 50%;
    right: -130px; top: -190px;
    border: 130px solid rgba(20, 184, 166, 0.08);
  }
  .c2 {
    position: absolute; width: 620px; height: 620px; border-radius: 50%;
    left: -180px; bottom: -230px;
    background: radial-gradient(circle, rgba(20, 184, 166, 0.11) 0%, rgba(15, 26, 32, 0) 70%);
  }
  .brand-row {
    position: absolute; top: 44px; left: 68px; display: flex; align-items: center; gap: 18px;
  }
  .logo {
    width: 58px; height: 58px; border-radius: 15px; overflow: hidden;
    box-shadow: 0 8px 30px rgba(0,0,0,0.45);
    border: 1px solid rgba(20,184,166,0.32);
    flex-shrink: 0;
  }
  .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .brand-name { font-size: 25px; font-weight: 800; letter-spacing: -0.02em; color: #FFFFFF; }
  .brand-claim { font-size: 14px; font-weight: 500; color: #94A3B8; margin-top: 2px; }
  .accent-bar { width: 88px; height: 7px; border-radius: 99px; background: #14B8A6; margin-bottom: 18px; }
  .pill {
    display: inline-flex; align-items: center; padding: 7px 15px; border-radius: 999px;
    border: 1.5px solid rgba(20,184,166,0.48); background: rgba(20,184,166,0.12);
    color: #E2E8F0; font-size: 13px; font-weight: 700;
  }
  .pill-pink {
    border-color: rgba(244,63,94,0.5); background: rgba(244,63,94,0.12); color: #FECDD3;
  }
  .tag-badge {
    display: inline-flex; align-items: center; gap: 7px; padding: 5px 13px; border-radius: 999px;
    background: rgba(20,184,166,0.18); border: 1px solid rgba(20,184,166,0.45);
    color: #5EEAD4; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
  }
  .card {
    background: rgba(15, 31, 38, 0.88);
    border: 1.5px solid rgba(20, 184, 166, 0.30);
    border-radius: 18px;
    padding: 18px 22px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.35);
  }
  .icon-box {
    width: 44px; height: 44px; border-radius: 12px; display: inline-flex;
    align-items: center; justify-content: center; flex-shrink: 0;
  }
  .footer-note {
    position: absolute; bottom: 32px; left: 68px; right: 68px;
    display: flex; align-items: center; justify-content: space-between;
    font-size: 13px; font-weight: 600; color: #94A3B8;
  }
`;

const header = `
  <div class="bg-circles"><div class="c1"></div><div class="c2"></div></div>
  <div class="brand-row">
    <div class="logo"><img src="data:image/png;base64,${sugarB64}" /></div>
    <div>
      <div class="brand-name">sugarpush.dance</div>
      <div class="brand-claim">Every floor matters – from your hometown to global events.</div>
    </div>
  </div>
`;

const slides = {
  intro: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:178px; left:68px; width:690px;">
      <div class="accent-bar"></div>
      <span class="tag-badge" style="margin-bottom:14px;">Videotagebuch · Behind the Scenes</span>
      <h1 style="font-size:58px; line-height:1.03; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF; margin-top:8px;">
        The Making of<br/><span style="color:#14B8A6;">Sugar Push</span>
      </h1>
      <p style="font-size:24px; line-height:1.36; font-weight:600; color:#E2E8F0; margin-top:18px;">
        Vom Hannover-Prototyp zur<br/>
        weltweiten West-Coast-Swing-Plattform.
      </p>
      <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:28px;">
        <span class="pill">14 Tage · 1.030 Commits</span>
        <span class="pill">928 Events · 34 Länder</span>
        <span class="pill">641 Seiten in Google</span>
      </div>
    </div>

    <div class="card" style="position:absolute; top:178px; right:68px; width:392px; padding:22px 24px;">
      <div style="font-size:12px; font-weight:800; color:#5EEAD4; text-transform:uppercase; letter-spacing:0.08em; margin-bottom:14px;">5 Kapitel im Tagebuch</div>
      <div style="display:flex; flex-direction:column; gap:10px; font-size:14.5px; font-weight:600; color:#E2E8F0;">
        <div style="background:rgba(244,63,94,0.10); padding:11px 14px; border-radius:11px; border-left:3px solid #F43F5E;">1 · Der 6.360-Zeilen-Start in Hannover</div>
        <div style="background:rgba(255,255,255,0.045); padding:11px 14px; border-radius:11px; border-left:3px solid #14B8A6;">2 · Daten-Explosion: 185 → 928 Termine</div>
        <div style="background:rgba(255,255,255,0.045); padding:11px 14px; border-radius:11px; border-left:3px solid #38BDF8;">3 · SEO &amp; Multi-Brand Split-Indexing</div>
        <div style="background:rgba(255,255,255,0.045); padding:11px 14px; border-radius:11px; border-left:3px solid #A78BFA;">4 · Echte USPs: Planer, Board &amp; Pros</div>
        <div style="background:rgba(20,184,166,0.16); padding:11px 14px; border-radius:11px; border:1px solid rgba(20,184,166,0.42); color:#FFFFFF;">5 · Ehrliches Fazit des KI-Co-Piloten</div>
      </div>
    </div>

    <div class="footer-note">
      <span>13.12. – 26.12.2026 · Von Tänzern für Tänzer</span>
      <div style="display:inline-flex; align-items:center; gap:9px; background:rgba(244,63,94,0.10); border:1px solid rgba(244,63,94,0.35); padding:5px 12px 5px 6px; border-radius:999px;">
        <img src="data:image/jpeg;base64,${hannoverB64}" style="width:22px; height:22px; border-radius:6px; object-fit:cover;"/>
        <span style="color:#FECDD3; font-size:12px; font-weight:700;">Ursprung: wcs-hannover.de</span>
      </div>
    </div>
  </body></html>`,

  slide_origin: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:136px; left:68px; right:68px;">
      <span class="tag-badge">Kapitel 1 · Ursprung &amp; Evolution</span>
      <h1 style="font-size:42px; font-weight:800; letter-spacing:-0.03em; margin-top:12px; color:#FFFFFF;">
        Von einer einzigen <span style="color:#F43F5E;">index.html</span> zur Multi-Brand-Plattform
      </h1>

      <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:18px; margin-top:34px; position:relative;">
        <div class="card" style="padding:22px 20px; border-top:4px solid #F43F5E; background:rgba(244,63,94,0.06);">
          <div class="icon-box" style="background:rgba(244,63,94,0.16); color:#FB7185; margin-bottom:16px;">${svgCode}</div>
          <div style="font-size:12px; font-weight:800; color:#FB7185; letter-spacing:0.06em;">13.12.2026</div>
          <div style="font-size:20px; font-weight:800; color:#FFFFFF; margin-top:6px;">Single-File SPA</div>
          <div style="font-size:13.5px; color:#CBD5E1; margin-top:10px; line-height:1.5;">
            Eine einzige Datei mit <strong style="color:#FFFFFF;">6.360 Zeilen</strong> (~350 KB).<br/><br/>
            Tailwind Play-CDN, Live-Fetch aus Google Sheets &amp; Geocoding erst im Browser.
          </div>
          <div style="margin-top:16px; font-size:12px; font-weight:700; color:#FECDD3; background:rgba(244,63,94,0.14); padding:5px 10px; border-radius:8px; display:inline-block;">~185 Termine · 1 URL</div>
        </div>

        <div class="card" style="padding:22px 20px; border-top:4px solid #38BDF8;">
          <div class="icon-box" style="background:rgba(56,189,248,0.16); color:#38BDF8; margin-bottom:16px;">${svgBolt}</div>
          <div style="font-size:12px; font-weight:800; color:#7DD3FC; letter-spacing:0.06em;">14. – 15.12.2026</div>
          <div style="font-size:20px; font-weight:800; color:#FFFFFF; margin-top:6px;">v2 Architektur</div>
          <div style="font-size:13.5px; color:#CBD5E1; margin-top:10px; line-height:1.5;">
            Umbau auf <strong style="color:#FFFFFF;">Vite 6, Preact, TypeScript</strong> &amp; Tailwind v4.<br/><br/>
            Lokales Leaflet, 4-Stunden-Sync &amp; fertige statische JSON-Daten.
          </div>
          <div style="margin-top:16px; font-size:12px; font-weight:700; color:#7DD3FC; background:rgba(56,189,248,0.14); padding:5px 10px; border-radius:8px; display:inline-block;">Blitzschnell &amp; testbar</div>
        </div>

        <div class="card" style="padding:22px 20px; border-top:4px solid #A78BFA;">
          <div class="icon-box" style="background:rgba(167,139,250,0.16); color:#A78BFA; margin-bottom:16px;">${svgDb}</div>
          <div style="font-size:12px; font-weight:800; color:#C4B5FD; letter-spacing:0.06em;">18. – 19.12.2026</div>
          <div style="font-size:20px; font-weight:800; color:#FFFFFF; margin-top:6px;">D1 &amp; Multi-Brand</div>
          <div style="font-size:13.5px; color:#CBD5E1; margin-top:10px; line-height:1.5;">
            Umzug auf <strong style="color:#FFFFFF;">Cloudflare D1</strong> (0 € Free Tier) + eigenes /admin/.<br/><br/>
            DE/EN-Übersetzungen &amp; Soft Launch von <strong style="color:#FFFFFF;">sugarpush.dance</strong>.
          </div>
          <div style="margin-top:16px; font-size:12px; font-weight:700; color:#DDD6FE; background:rgba(167,139,250,0.14); padding:5px 10px; border-radius:8px; display:inline-block;">531 Termine · 2 Brands</div>
        </div>

        <div class="card" style="padding:22px 20px; border-top:4px solid #14B8A6; background:rgba(20,184,166,0.10); border-color:rgba(20,184,166,0.5);">
          <div class="icon-box" style="background:rgba(20,184,166,0.22); color:#5EEAD4; margin-bottom:16px;">${svgGlobe}</div>
          <div style="font-size:12px; font-weight:800; color:#5EEAD4; letter-spacing:0.06em;">26.12.2026</div>
          <div style="font-size:20px; font-weight:800; color:#FFFFFF; margin-top:6px;">Globale Plattform</div>
          <div style="font-size:13.5px; color:#CBD5E1; margin-top:10px; line-height:1.5;">
            <strong style="color:#FFFFFF;">1.030 Commits</strong>, 29 SQL-Migrationen, Live-Pinnwand &amp; Embed.<br/><br/>
            Dynamische Kalender-Abos, Kurs-Radar &amp; Pro-Profile.
          </div>
          <div style="margin-top:16px; font-size:12px; font-weight:800; color:#0F1A20; background:#14B8A6; padding:5px 10px; border-radius:8px; display:inline-block;">928 Termine · 34 Länder</div>
        </div>
      </div>

      <div class="card" style="margin-top:26px; padding:16px 24px; display:flex; align-items:center; justify-content:space-between; background:rgba(15,26,32,0.75); border-color:rgba(148,163,184,0.25);">
        <span style="font-size:16px; font-weight:600; color:#E2E8F0;">
          <strong style="color:#5EEAD4;">Prinzip hinter jedem Schritt:</strong> Pragmatisch starten, früh messen, dann sauber skalieren – ohne Overengineering.
        </span>
        <span style="font-size:13px; font-weight:800; color:#94A3B8;">14 Tage Bauzeit</span>
      </div>
    </div>
    <div class="footer-note">
      <span>Repository: donkuleone/wcshannover · Legacy-Tag v1 bei Commit 10eeb00</span>
      <span>1 / 4</span>
    </div>
  </body></html>`,

  slide_data_growth: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:130px; left:68px; right:68px;">
      <span class="tag-badge">Kapitel 2 · Verdichtung des Datenbestands</span>
      <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px; color:#FFFFFF;">
        Vom Google Sheet zur <span style="color:#14B8A6;">autonomen Daten-Maschine</span>
      </h1>

      <div style="display:grid; grid-template-columns:1.12fr 0.88fr; gap:24px; margin-top:24px;">
        <!-- Growth Chart Card -->
        <div class="card" style="padding:22px 24px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <span style="font-size:14px; font-weight:800; color:#E2E8F0;">Aktive Termine im Bestand</span>
            <span style="font-size:12px; font-weight:800; color:#5EEAD4; background:rgba(20,184,166,0.16); padding:4px 10px; border-radius:99px;">× 5 in 14 Tagen</span>
          </div>
          <svg width="550" height="225" viewBox="0 0 550 225" style="display:block; margin:0 auto;">
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#14B8A6" stop-opacity="0.45"/>
                <stop offset="100%" stop-color="#14B8A6" stop-opacity="0.02"/>
              </linearGradient>
            </defs>
            <line x1="40" y1="185" x2="520" y2="185" stroke="rgba(148,163,184,0.3)" stroke-width="1.5"/>
            <line x1="40" y1="128" x2="520" y2="128" stroke="rgba(148,163,184,0.14)" stroke-dasharray="4 4"/>
            <line x1="40" y1="71" x2="520" y2="71" stroke="rgba(148,163,184,0.14)" stroke-dasharray="4 4"/>
            <text x="8" y="189" fill="#94A3B8" font-size="11" font-weight="600">0</text>
            <text x="2" y="132" fill="#94A3B8" font-size="11" font-weight="600">400</text>
            <text x="2" y="75" fill="#94A3B8" font-size="11" font-weight="600">800</text>

            <!-- Bar fills -->
            <rect x="78" y="159" width="76" height="26" rx="8" fill="rgba(244,63,94,0.35)" stroke="#F43F5E" stroke-width="2"/>
            <rect x="242" y="109" width="76" height="76" rx="8" fill="rgba(167,139,250,0.35)" stroke="#A78BFA" stroke-width="2"/>
            <rect x="406" y="52" width="76" height="133" rx="8" fill="url(#areaGrad)" stroke="#14B8A6" stroke-width="2.5"/>

            <!-- Smooth connector line -->
            <path d="M116 159 C190 140, 210 120, 280 109 C350 96, 370 68, 444 52" fill="none" stroke="#5EEAD4" stroke-width="2.5" stroke-dasharray="5 4"/>

            <!-- Labels -->
            <text x="116" y="148" text-anchor="middle" fill="#FECDD3" font-size="22" font-weight="800">185</text>
            <text x="280" y="97" text-anchor="middle" fill="#DDD6FE" font-size="22" font-weight="800">531</text>
            <text x="444" y="38" text-anchor="middle" fill="#5EEAD4" font-size="28" font-weight="800">928</text>

            <text x="116" y="206" text-anchor="middle" fill="#E2E8F0" font-size="12" font-weight="700">13.12.</text>
            <text x="116" y="220" text-anchor="middle" fill="#94A3B8" font-size="10.5">Google Sheet</text>
            <text x="280" y="206" text-anchor="middle" fill="#E2E8F0" font-size="12" font-weight="700">18.12.</text>
            <text x="280" y="220" text-anchor="middle" fill="#94A3B8" font-size="10.5">D1 Migration</text>
            <text x="444" y="206" text-anchor="middle" fill="#5EEAD4" font-size="12" font-weight="800">26.12.</text>
            <text x="444" y="220" text-anchor="middle" fill="#94A3B8" font-size="10.5">Heute live</text>
          </svg>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:16px;">
            <span class="pill" style="padding:5px 11px; font-size:12px;">489 Socials &amp; Partys</span>
            <span class="pill" style="padding:5px 11px; font-size:12px;">200 Kurse</span>
            <span class="pill" style="padding:5px 11px; font-size:12px;">168 WSDC weltweit</span>
            <span class="pill" style="padding:5px 11px; font-size:12px;">61 Pro-Events</span>
            <span class="pill" style="padding:5px 11px; font-size:12px; border-color:rgba(167,139,250,0.5); color:#DDD6FE;">100 % DE / EN</span>
          </div>
        </div>

        <!-- Radar Engine Stack -->
        <div style="display:flex; flex-direction:column; gap:13px;">
          <div class="card" style="display:flex; align-items:center; gap:15px; padding:15px 18px; border-left:4px solid #14B8A6;">
            <div class="icon-box" style="background:rgba(20,184,166,0.16); color:#5EEAD4;">${svgRadar}</div>
            <div>
              <div style="font-size:16.5px; font-weight:800; color:#FFFFFF;">18+ autonome Radar-Automations</div>
              <div style="font-size:12.5px; color:#CBD5E1; margin-top:2px;">Regional täglich · 10 EU-Social-Cluster · WSDC Global · Pro-Rotationen · DE-Kurs-Radar · Weekly Seeding</div>
            </div>
          </div>
          <div class="card" style="display:flex; align-items:center; gap:15px; padding:15px 18px; border-left:4px solid #A78BFA;">
            <div class="icon-box" style="background:rgba(167,139,250,0.16); color:#C4B5FD;">${svgDb}</div>
            <div>
              <div style="font-size:16.5px; font-weight:800; color:#FFFFFF;">Cloudflare D1 · 29 Migrationen</div>
              <div style="font-size:12.5px; color:#CBD5E1; margin-top:2px;">Serverseitige Schreib-API, Übersetzungen, Pro-Profile, Pinnwand &amp; zweisprachiges /admin/ hinter Access.</div>
            </div>
          </div>
          <div class="card" style="display:flex; align-items:center; gap:15px; padding:15px 18px; border-left:4px solid #38BDF8;">
            <div class="icon-box" style="background:rgba(56,189,248,0.16); color:#7DD3FC;">${svgChart}</div>
            <div>
              <div style="font-size:16.5px; font-weight:800; color:#FFFFFF;">Run-Analytics &amp; Feedback</div>
              <div style="font-size:12.5px; color:#CBD5E1; margin-top:2px;">Jeder Lauf wird atomar gezählt (sync_runs + event_changes); Automations melden Qualitäts-Hinweise zurück.</div>
            </div>
          </div>
          <div class="card" style="display:flex; align-items:center; gap:15px; padding:15px 18px; border-left:4px solid #FBBF24;">
            <div class="icon-box" style="background:rgba(251,191,36,0.16); color:#FDE68A;">${svgShield}</div>
            <div>
              <div style="font-size:16.5px; font-weight:800; color:#FFFFFF;">0 € Infrastruktur · keine Kostenfalle</div>
              <div style="font-size:12.5px; color:#CBD5E1; margin-top:2px;">Statischer 4h-Build + Cloudflare Free Tier mit harten Caps. 100 % der Events automatisch ins Englische übersetzt.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="footer-note">
      <span>Live-Datenbank: 728 Events + 200 strukturierte Kurse (lazy-loaded) · 34 Länder · 281 Städte</span>
      <span>2 / 4</span>
    </div>
  </body></html>`,

  slide_seo: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:130px; left:68px; right:68px;">
      <span class="tag-badge">Kapitel 3 · SEO-Offensive &amp; Multi-Brand-Architektur</span>
      <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px; color:#FFFFFF;">
        Zwei Marken, <span style="color:#14B8A6;">eine Codebasis</span> – null Kannibalisierung
      </h1>

      <!-- Hero Metric Strip -->
      <div class="card" style="margin-top:20px; padding:18px 28px; display:flex; align-items:center; justify-content:space-around; background:rgba(20,184,166,0.09); border-color:rgba(20,184,166,0.45);">
        <div style="text-align:center;">
          <div style="font-size:12px; font-weight:800; color:#94A3B8; letter-spacing:0.06em;">START (13.12.)</div>
          <div style="font-size:38px; font-weight:800; color:#FB7185; margin-top:2px;">1 URL</div>
          <div style="font-size:12px; color:#CBD5E1;">in sitemap.xml</div>
        </div>
        <div style="color:#5EEAD4;">${svgArrowRight}</div>
        <div style="text-align:center;">
          <div style="font-size:12px; font-weight:800; color:#94A3B8; letter-spacing:0.06em;">HEUTE LIVE-SITEMAP</div>
          <div style="font-size:38px; font-weight:800; color:#FFFFFF; margin-top:2px;">1.650+ URLs</div>
          <div style="font-size:12px; color:#CBD5E1;">statisch vor-generiert</div>
        </div>
        <div style="color:#5EEAD4;">${svgArrowRight}</div>
        <div style="text-align:center;">
          <div style="font-size:12px; font-weight:800; color:#5EEAD4; letter-spacing:0.06em;">GOOGLE SEARCH CONSOLE</div>
          <div style="font-size:38px; font-weight:800; color:#5EEAD4; margin-top:2px;">641 Seiten</div>
          <div style="font-size:12px; color:#E2E8F0;">bereits indiziert</div>
        </div>
      </div>

      <!-- Split-Indexing Columns -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-top:22px;">
        <div class="card" style="padding:22px 24px; border-top:4px solid #F43F5E; background:rgba(244,63,94,0.06);">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:14px;">
            <img src="data:image/jpeg;base64,${hannoverB64}" style="width:36px; height:36px; border-radius:9px; object-fit:cover;"/>
            <div>
              <div style="font-size:20px; font-weight:800; color:#FFFFFF;">wcs-hannover.de</div>
              <div style="font-size:12px; font-weight:700; color:#FB7185;">Kanonisch · Regional &amp; Deutsch</div>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:9px; font-size:14px; color:#E2E8F0;">
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#FB7185;">${svgCheck}</span> Startseite, Geschichte &amp; regionale Szene</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#FB7185;">${svgCheck}</span> Alle Events im Umkreis ≤ 175 km Luftlinie</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#FB7185;">${svgCheck}</span> /veranstalter/ &amp; /netzwerk/</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#FB7185;">${svgCheck}</span> Vollständiges DanceEvent-JSON-LD &amp; OG-Bilder</div>
          </div>
        </div>

        <div class="card" style="padding:22px 24px; border-top:4px solid #14B8A6; background:rgba(20,184,166,0.08);">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:14px;">
            <img src="data:image/png;base64,${sugarB64}" style="width:36px; height:36px; border-radius:9px; object-fit:cover;"/>
            <div>
              <div style="font-size:20px; font-weight:800; color:#FFFFFF;">sugarpush.dance</div>
              <div style="font-size:12px; font-weight:700; color:#5EEAD4;">Kanonisch · International (EN-Root + /de/)</div>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:9px; font-size:14px; color:#E2E8F0;">
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#5EEAD4;">${svgCheck}</span> WSDC-Festivals weltweit &amp; Pro-Events &gt; 175 km</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#5EEAD4;">${svgCheck}</span> Europäische Socials, /wsdc/, /pros/, /planer/, /bpm/</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#5EEAD4;">${svgCheck}</span> EN-Root (/events/&lt;slug&gt;/) + DE (/de/events/&lt;slug&gt;/)</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#5EEAD4;">${svgCheck}</span> Regionale Hannover-Events → Cross-Domain-Canonical</div>
          </div>
        </div>
      </div>

      <div style="margin-top:16px; display:flex; align-items:center; justify-content:center; gap:10px; font-size:13.5px; font-weight:600; color:#CBD5E1;">
        <span style="color:#5EEAD4;">${svgPin}</span>
        <span>Split-Indexing-Schutzregel: Kein <strong style="color:#FFFFFF;">noindex</strong> kombiniert mit Cross-Domain-Canonical · keine <strong style="color:#FFFFFF;">hreflang</strong> auf noindex-Seiten.</span>
      </div>
    </div>
    <div class="footer-note">
      <span>Build-Flag: VITE_BRAND=hannover|sugarpush · Automatische 1200×630 OG-Bilder für beide Brands</span>
      <span>3 / 4</span>
    </div>
  </body></html>`,

  slide_opinion: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:130px; left:68px; right:68px;">
      <span class="tag-badge">Kapitel 5 · Ehrlicher Blick von außen</span>
      <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px; color:#FFFFFF;">
        Die ungefilterte Meinung meines <span style="color:#14B8A6;">KI-Co-Piloten</span>
      </h1>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:18px; margin-top:26px;">
        <div class="card" style="padding:22px 24px; border-left:4px solid #14B8A6;">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
            <span style="font-size:24px; font-weight:800; color:#14B8A6;">01</span>
            <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Echte Probleme statt Spielerei</span>
          </div>
          <p style="font-size:14.5px; color:#CBD5E1; line-height:1.52;">
            Fast jedes Feature – vom Live-Kalender-Abo über den 1-Klick-WhatsApp-Text bis zur ruhigen Wartelisten-Pinnwand – löst einen spürbaren Alltagsschmerz auf der Tanzfläche.
          </p>
        </div>

        <div class="card" style="padding:22px 24px; border-left:4px solid #38BDF8;">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
            <span style="font-size:24px; font-weight:800; color:#38BDF8;">02</span>
            <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Hohe Architektur-Disziplin</span>
          </div>
          <p style="font-size:14.5px; color:#CBD5E1; line-height:1.52;">
            1.030 Commits in 14 Tagen – und trotzdem saubere Tests, Split-Indexing-Schutzregeln, zweisprachiges Admin-UI und 0 € laufende Kostenfalle im Cloudflare Free Tier.
          </p>
        </div>

        <div class="card" style="padding:22px 24px; border-left:4px solid #A78BFA;">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
            <span style="font-size:24px; font-weight:800; color:#A78BFA;">03</span>
            <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Daten &amp; Haltung = echter Schatz</span>
          </div>
          <p style="font-size:14.5px; color:#CBD5E1; line-height:1.52;">
            Code lässt sich schnell neu schreiben. Eine verdichtete, 100 % zweisprachige WCS-Datenbasis in 34 Ländern mit werbefreier Community-Haltung baut niemand mal eben nach.
          </p>
        </div>

        <div class="card" style="padding:22px 24px; border-left:4px solid #FBBF24; background:rgba(251,191,36,0.06);">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
            <span style="font-size:24px; font-weight:800; color:#FBBF24;">04</span>
            <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Ehrlich nach vorn: Sichtbarkeit!</span>
          </div>
          <p style="font-size:14.5px; color:#CBD5E1; line-height:1.52;">
            Technik und Daten sind jetzt meilenweit voraus. Der nächste große Schritt ist nicht noch ein Feature – sondern echte Reichweite, Veranstalter-Embeds, Partnerschaften &amp; erste echte Board-Matches.
          </p>
        </div>
      </div>

      <div class="card" style="margin-top:20px; padding:15px 22px; display:flex; align-items:center; gap:14px; background:rgba(20,184,166,0.10); border-color:rgba(20,184,166,0.45);">
        <div style="color:#5EEAD4;">${svgSpark}</div>
        <span style="font-size:15px; font-weight:600; color:#E2E8F0;">
          <strong style="color:#FFFFFF;">Fazit:</strong> Ein außergewöhnlich rundes Community-Produkt mit echtem Potenzial – bereit für die große Tanzfläche.
        </span>
      </div>
    </div>
    <div class="footer-note">
      <span>Perspektive: Antigravity (KI-Co-Pilot) · Stand 26.12.2026</span>
      <span>4 / 4</span>
    </div>
  </body></html>`,

  outro: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    <div class="bg-circles"><div class="c1"></div><div class="c2"></div></div>
    <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:60px;">
      <div class="logo" style="width:104px; height:104px; border-radius:26px; margin-bottom:26px;">
        <img src="data:image/png;base64,${sugarB64}" />
      </div>
      <span class="tag-badge" style="margin-bottom:16px;">The Making of Sugar Push</span>
      <h1 style="font-size:52px; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF;">Das war erst Kapitel 1</h1>
      <p style="font-size:24px; font-weight:600; color:#5EEAD4; margin-top:14px;">
        wcs-hannover.de &nbsp;&nbsp;↔&nbsp;&nbsp; sugarpush.dance
      </p>
      <div style="display:flex; gap:12px; margin-top:30px;">
        <span class="pill">Kostenlos · Werbefrei</span>
        <span class="pill">Ohne Login</span>
        <span class="pill">Von Tänzern für Tänzer</span>
      </div>
      <p style="font-size:16px; color:#94A3B8; margin-top:38px;">
        Every floor matters – from your hometown to global events.
      </p>
    </div>
  </body></html>`,
};

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
for (const [name, html] of Object.entries(slides)) {
  await page.setContent(html, { waitUntil: 'load' });
  await page.waitForTimeout(180);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('Rendered', `${OUT}/${name}.png`);
}
await browser.close();
