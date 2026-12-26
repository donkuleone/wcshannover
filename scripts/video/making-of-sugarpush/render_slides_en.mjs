import fs from 'node:fs';
import { chromium } from 'playwright-core';

const SUGAR_LOGO = 'public/brands/sugarpush/logo-512.png';
const HANNOVER_LOGO = 'public/logo-hannover.jpg';
const sugarB64 = fs.readFileSync(SUGAR_LOGO).toString('base64');
const hannoverB64 = fs.readFileSync(HANNOVER_LOGO).toString('base64');
const OUT = process.env.OUT_DIR || 'videos/making-of-sugarpush-en';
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
  intro: `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:178px; left:68px; width:690px;">
      <div class="accent-bar"></div>
      <span class="tag-badge" style="margin-bottom:14px;">Video Diary · Behind the Scenes</span>
      <h1 style="font-size:58px; line-height:1.03; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF; margin-top:8px;">
        The Making of<br/><span style="color:#14B8A6;">Sugar Push</span>
      </h1>
      <p style="font-size:24px; line-height:1.36; font-weight:600; color:#E2E8F0; margin-top:18px;">
        From a Hannover prototype to a<br/>
        worldwide West Coast Swing platform.
      </p>
      <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:28px;">
        <span class="pill">14 Days · 1,030 Commits</span>
        <span class="pill">928 Events · 34 Countries</span>
        <span class="pill">641 Pages in Google</span>
      </div>
    </div>

    <div class="card" style="position:absolute; top:178px; right:68px; width:392px; padding:22px 24px;">
      <div style="font-size:12px; font-weight:800; color:#5EEAD4; text-transform:uppercase; letter-spacing:0.08em; margin-bottom:14px;">5 Chapters in the Diary</div>
      <div style="display:flex; flex-direction:column; gap:10px; font-size:14.5px; font-weight:600; color:#E2E8F0;">
        <div style="background:rgba(244,63,94,0.10); padding:11px 14px; border-radius:11px; border-left:3px solid #F43F5E;">1 · The 6,360-line start in Hannover</div>
        <div style="background:rgba(255,255,255,0.045); padding:11px 14px; border-radius:11px; border-left:3px solid #14B8A6;">2 · Data explosion: 185 → 928 listings</div>
        <div style="background:rgba(255,255,255,0.045); padding:11px 14px; border-radius:11px; border-left:3px solid #38BDF8;">3 · SEO &amp; Multi-Brand Split-Indexing</div>
        <div style="background:rgba(255,255,255,0.045); padding:11px 14px; border-radius:11px; border-left:3px solid #A78BFA;">4 · Real USPs: Planner, Board &amp; Pros</div>
        <div style="background:rgba(20,184,166,0.16); padding:11px 14px; border-radius:11px; border:1px solid rgba(20,184,166,0.42); color:#FFFFFF;">5 · Honest take from the AI co-pilot</div>
      </div>
    </div>

    <div class="footer-note">
      <span>Dec 13 – Dec 26, 2026 · By dancers, for dancers</span>
      <div style="display:inline-flex; align-items:center; gap:9px; background:rgba(244,63,94,0.10); border:1px solid rgba(244,63,94,0.35); padding:5px 12px 5px 6px; border-radius:999px;">
        <img src="data:image/jpeg;base64,${hannoverB64}" style="width:22px; height:22px; border-radius:6px; object-fit:cover;"/>
        <span style="color:#FECDD3; font-size:12px; font-weight:700;">Origin: wcs-hannover.de</span>
      </div>
    </div>
  </body></html>`,

  slide_origin: `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:136px; left:68px; right:68px;">
      <span class="tag-badge">Chapter 1 · Origin &amp; Evolution</span>
      <h1 style="font-size:41px; font-weight:800; letter-spacing:-0.03em; margin-top:12px; color:#FFFFFF;">
        From a single <span style="color:#F43F5E;">index.html</span> to a multi-brand platform
      </h1>

      <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:18px; margin-top:34px; position:relative;">
        <div class="card" style="padding:22px 20px; border-top:4px solid #F43F5E; background:rgba(244,63,94,0.06);">
          <div class="icon-box" style="background:rgba(244,63,94,0.16); color:#FB7185; margin-bottom:16px;">${svgCode}</div>
          <div style="font-size:12px; font-weight:800; color:#FB7185; letter-spacing:0.06em;">DEC 13, 2026</div>
          <div style="font-size:20px; font-weight:800; color:#FFFFFF; margin-top:6px;">Single-File SPA</div>
          <div style="font-size:13.5px; color:#CBD5E1; margin-top:10px; line-height:1.5;">
            One giant file with <strong style="color:#FFFFFF;">6,360 lines</strong> (~350 KB).<br/><br/>
            Tailwind Play CDN, live fetch from Google Sheets &amp; browser geocoding.
          </div>
          <div style="margin-top:16px; font-size:12px; font-weight:700; color:#FECDD3; background:rgba(244,63,94,0.14); padding:5px 10px; border-radius:8px; display:inline-block;">~185 events · 1 URL</div>
        </div>

        <div class="card" style="padding:22px 20px; border-top:4px solid #38BDF8;">
          <div class="icon-box" style="background:rgba(56,189,248,0.16); color:#38BDF8; margin-bottom:16px;">${svgBolt}</div>
          <div style="font-size:12px; font-weight:800; color:#7DD3FC; letter-spacing:0.06em;">DEC 14 – 15, 2026</div>
          <div style="font-size:20px; font-weight:800; color:#FFFFFF; margin-top:6px;">v2 Architecture</div>
          <div style="font-size:13.5px; color:#CBD5E1; margin-top:10px; line-height:1.5;">
            Rebuilt on <strong style="color:#FFFFFF;">Vite 6, Preact, TypeScript</strong> &amp; Tailwind v4.<br/><br/>
            Local Leaflet, 4-hour sync &amp; pre-built static JSON files.
          </div>
          <div style="margin-top:16px; font-size:12px; font-weight:700; color:#7DD3FC; background:rgba(56,189,248,0.14); padding:5px 10px; border-radius:8px; display:inline-block;">Blazing fast &amp; tested</div>
        </div>

        <div class="card" style="padding:22px 20px; border-top:4px solid #A78BFA;">
          <div class="icon-box" style="background:rgba(167,139,250,0.16); color:#A78BFA; margin-bottom:16px;">${svgDb}</div>
          <div style="font-size:12px; font-weight:800; color:#C4B5FD; letter-spacing:0.06em;">DEC 18 – 19, 2026</div>
          <div style="font-size:20px; font-weight:800; color:#FFFFFF; margin-top:6px;">D1 &amp; Multi-Brand</div>
          <div style="font-size:13.5px; color:#CBD5E1; margin-top:10px; line-height:1.5;">
            Migrated to <strong style="color:#FFFFFF;">Cloudflare D1</strong> (€0 free tier) + custom /admin/.<br/><br/>
            DE/EN translations &amp; soft launch of <strong style="color:#FFFFFF;">sugarpush.dance</strong>.
          </div>
          <div style="margin-top:16px; font-size:12px; font-weight:700; color:#DDD6FE; background:rgba(167,139,250,0.14); padding:5px 10px; border-radius:8px; display:inline-block;">531 events · 2 brands</div>
        </div>

        <div class="card" style="padding:22px 20px; border-top:4px solid #14B8A6; background:rgba(20,184,166,0.10); border-color:rgba(20,184,166,0.5);">
          <div class="icon-box" style="background:rgba(20,184,166,0.22); color:#5EEAD4; margin-bottom:16px;">${svgGlobe}</div>
          <div style="font-size:12px; font-weight:800; color:#5EEAD4; letter-spacing:0.06em;">DEC 26, 2026</div>
          <div style="font-size:20px; font-weight:800; color:#FFFFFF; margin-top:6px;">Global Platform</div>
          <div style="font-size:13.5px; color:#CBD5E1; margin-top:10px; line-height:1.5;">
            <strong style="color:#FFFFFF;">1,030 commits</strong>, 29 SQL migrations, live board &amp; embed.<br/><br/>
            Dynamic calendar feeds, class radar &amp; Pro profiles.
          </div>
          <div style="margin-top:16px; font-size:12px; font-weight:800; color:#0F1A20; background:#14B8A6; padding:5px 10px; border-radius:8px; display:inline-block;">928 events · 34 countries</div>
        </div>
      </div>

      <div class="card" style="margin-top:26px; padding:16px 24px; display:flex; align-items:center; justify-content:space-between; background:rgba(15,26,32,0.75); border-color:rgba(148,163,184,0.25);">
        <span style="font-size:16px; font-weight:600; color:#E2E8F0;">
          <strong style="color:#5EEAD4;">Guiding principle:</strong> Ship pragmatically, measure early, then scale cleanly – without overengineering.
        </span>
        <span style="font-size:13px; font-weight:800; color:#94A3B8;">14 days built</span>
      </div>
    </div>
    <div class="footer-note">
      <span>Repository: donkuleone/wcshannover · Legacy v1 tag at commit 10eeb00</span>
      <span>1 / 4</span>
    </div>
  </body></html>`,

  slide_data_growth: `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:130px; left:68px; right:68px;">
      <span class="tag-badge">Chapter 2 · Deepening the Dataset</span>
      <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px; color:#FFFFFF;">
        From Google Sheet to an <span style="color:#14B8A6;">autonomous data engine</span>
      </h1>

      <div style="display:grid; grid-template-columns:1.12fr 0.88fr; gap:24px; margin-top:24px;">
        <div class="card" style="padding:22px 24px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <span style="font-size:14px; font-weight:800; color:#E2E8F0;">Active listings in the database</span>
            <span style="font-size:12px; font-weight:800; color:#5EEAD4; background:rgba(20,184,166,0.16); padding:4px 10px; border-radius:99px;">× 5 in 14 days</span>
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

            <rect x="78" y="159" width="76" height="26" rx="8" fill="rgba(244,63,94,0.35)" stroke="#F43F5E" stroke-width="2"/>
            <rect x="242" y="109" width="76" height="76" rx="8" fill="rgba(167,139,250,0.35)" stroke="#A78BFA" stroke-width="2"/>
            <rect x="406" y="52" width="76" height="133" rx="8" fill="url(#areaGrad)" stroke="#14B8A6" stroke-width="2.5"/>

            <path d="M116 159 C190 140, 210 120, 280 109 C350 96, 370 68, 444 52" fill="none" stroke="#5EEAD4" stroke-width="2.5" stroke-dasharray="5 4"/>

            <text x="116" y="148" text-anchor="middle" fill="#FECDD3" font-size="22" font-weight="800">185</text>
            <text x="280" y="97" text-anchor="middle" fill="#DDD6FE" font-size="22" font-weight="800">531</text>
            <text x="444" y="38" text-anchor="middle" fill="#5EEAD4" font-size="28" font-weight="800">928</text>

            <text x="116" y="206" text-anchor="middle" fill="#E2E8F0" font-size="12" font-weight="700">Dec 13</text>
            <text x="116" y="220" text-anchor="middle" fill="#94A3B8" font-size="10.5">Google Sheet</text>
            <text x="280" y="206" text-anchor="middle" fill="#E2E8F0" font-size="12" font-weight="700">Dec 18</text>
            <text x="280" y="220" text-anchor="middle" fill="#94A3B8" font-size="10.5">D1 Migration</text>
            <text x="444" y="206" text-anchor="middle" fill="#5EEAD4" font-size="12" font-weight="800">Dec 26</text>
            <text x="444" y="220" text-anchor="middle" fill="#94A3B8" font-size="10.5">Live today</text>
          </svg>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:16px;">
            <span class="pill" style="padding:5px 11px; font-size:12px;">489 Socials &amp; Parties</span>
            <span class="pill" style="padding:5px 11px; font-size:12px;">200 Classes</span>
            <span class="pill" style="padding:5px 11px; font-size:12px;">168 Global WSDC</span>
            <span class="pill" style="padding:5px 11px; font-size:12px;">61 Pro Events</span>
            <span class="pill" style="padding:5px 11px; font-size:12px; border-color:rgba(167,139,250,0.5); color:#DDD6FE;">100% DE / EN</span>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:13px;">
          <div class="card" style="display:flex; align-items:center; gap:15px; padding:15px 18px; border-left:4px solid #14B8A6;">
            <div class="icon-box" style="background:rgba(20,184,166,0.16); color:#5EEAD4;">${svgRadar}</div>
            <div>
              <div style="font-size:16.5px; font-weight:800; color:#FFFFFF;">18+ autonomous radar automations</div>
              <div style="font-size:12.5px; color:#CBD5E1; margin-top:2px;">Daily regional · 10 EU social clusters · Global WSDC · Pro rotations · DE class radar · Weekly seeding</div>
            </div>
          </div>
          <div class="card" style="display:flex; align-items:center; gap:15px; padding:15px 18px; border-left:4px solid #A78BFA;">
            <div class="icon-box" style="background:rgba(167,139,250,0.16); color:#C4B5FD;">${svgDb}</div>
            <div>
              <div style="font-size:16.5px; font-weight:800; color:#FFFFFF;">Cloudflare D1 · 29 migrations</div>
              <div style="font-size:12.5px; color:#CBD5E1; margin-top:2px;">Server-side write API, translations, Pro profiles, board &amp; bilingual /admin/ behind Cloudflare Access.</div>
            </div>
          </div>
          <div class="card" style="display:flex; align-items:center; gap:15px; padding:15px 18px; border-left:4px solid #38BDF8;">
            <div class="icon-box" style="background:rgba(56,189,248,0.16); color:#7DD3FC;">${svgChart}</div>
            <div>
              <div style="font-size:16.5px; font-weight:800; color:#FFFFFF;">Run Analytics &amp; feedback</div>
              <div style="font-size:12.5px; color:#CBD5E1; margin-top:2px;">Every run is counted atomically (sync_runs + event_changes); automations report quality hints back.</div>
            </div>
          </div>
          <div class="card" style="display:flex; align-items:center; gap:15px; padding:15px 18px; border-left:4px solid #FBBF24;">
            <div class="icon-box" style="background:rgba(251,191,36,0.16); color:#FDE68A;">${svgShield}</div>
            <div>
              <div style="font-size:16.5px; font-weight:800; color:#FFFFFF;">€0 infrastructure · zero cost trap</div>
              <div style="font-size:12.5px; color:#CBD5E1; margin-top:2px;">Static 4h build + Cloudflare free tier with hard caps. 100% of events automatically translated to English.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="footer-note">
      <span>Live database: 728 events + 200 structured classes (lazy-loaded) · 34 countries · 281 cities</span>
      <span>2 / 4</span>
    </div>
  </body></html>`,

  slide_seo: `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:130px; left:68px; right:68px;">
      <span class="tag-badge">Chapter 3 · SEO Offensive &amp; Multi-Brand Architecture</span>
      <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px; color:#FFFFFF;">
        Two brands, <span style="color:#14B8A6;">one codebase</span> – zero cannibalization
      </h1>

      <div class="card" style="margin-top:20px; padding:18px 28px; display:flex; align-items:center; justify-content:space-around; background:rgba(20,184,166,0.09); border-color:rgba(20,184,166,0.45);">
        <div style="text-align:center;">
          <div style="font-size:12px; font-weight:800; color:#94A3B8; letter-spacing:0.06em;">START (DEC 13)</div>
          <div style="font-size:38px; font-weight:800; color:#FB7185; margin-top:2px;">1 URL</div>
          <div style="font-size:12px; color:#CBD5E1;">in sitemap.xml</div>
        </div>
        <div style="color:#5EEAD4;">${svgArrowRight}</div>
        <div style="text-align:center;">
          <div style="font-size:12px; font-weight:800; color:#94A3B8; letter-spacing:0.06em;">LIVE SITEMAP TODAY</div>
          <div style="font-size:38px; font-weight:800; color:#FFFFFF; margin-top:2px;">1,650+ URLs</div>
          <div style="font-size:12px; color:#CBD5E1;">statically pre-generated</div>
        </div>
        <div style="color:#5EEAD4;">${svgArrowRight}</div>
        <div style="text-align:center;">
          <div style="font-size:12px; font-weight:800; color:#5EEAD4; letter-spacing:0.06em;">GOOGLE SEARCH CONSOLE</div>
          <div style="font-size:38px; font-weight:800; color:#5EEAD4; margin-top:2px;">641 Pages</div>
          <div style="font-size:12px; color:#E2E8F0;">already indexed</div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-top:22px;">
        <div class="card" style="padding:22px 24px; border-top:4px solid #F43F5E; background:rgba(244,63,94,0.06);">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:14px;">
            <img src="data:image/jpeg;base64,${hannoverB64}" style="width:36px; height:36px; border-radius:9px; object-fit:cover;"/>
            <div>
              <div style="font-size:20px; font-weight:800; color:#FFFFFF;">wcs-hannover.de</div>
              <div style="font-size:12px; font-weight:700; color:#FB7185;">Canonical · Regional &amp; German</div>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:9px; font-size:14px; color:#E2E8F0;">
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#FB7185;">${svgCheck}</span> Homepage, history &amp; local community</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#FB7185;">${svgCheck}</span> All events within ≤ 175 km straight-line</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#FB7185;">${svgCheck}</span> /veranstalter/ &amp; /netzwerk/</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#FB7185;">${svgCheck}</span> Full DanceEvent JSON-LD &amp; OG images</div>
          </div>
        </div>

        <div class="card" style="padding:22px 24px; border-top:4px solid #14B8A6; background:rgba(20,184,166,0.08);">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:14px;">
            <img src="data:image/png;base64,${sugarB64}" style="width:36px; height:36px; border-radius:9px; object-fit:cover;"/>
            <div>
              <div style="font-size:20px; font-weight:800; color:#FFFFFF;">sugarpush.dance</div>
              <div style="font-size:12px; font-weight:700; color:#5EEAD4;">Canonical · International (EN root + /de/)</div>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:9px; font-size:14px; color:#E2E8F0;">
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#5EEAD4;">${svgCheck}</span> Global WSDC festivals &amp; Pro events &gt; 175 km</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#5EEAD4;">${svgCheck}</span> EU socials, /wsdc/, /pros/, /planer/, /bpm/</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#5EEAD4;">${svgCheck}</span> EN root (/events/&lt;slug&gt;/) + DE (/de/events/&lt;slug&gt;/)</div>
            <div style="display:flex; align-items:center; gap:9px;"><span style="color:#5EEAD4;">${svgCheck}</span> Local Hannover events → cross-domain canonical</div>
          </div>
        </div>
      </div>

      <div style="margin-top:16px; display:flex; align-items:center; justify-content:center; gap:10px; font-size:13.5px; font-weight:600; color:#CBD5E1;">
        <span style="color:#5EEAD4;">${svgPin}</span>
        <span>Split-indexing safeguard: never combine <strong style="color:#FFFFFF;">noindex</strong> with cross-domain canonical · no <strong style="color:#FFFFFF;">hreflang</strong> on noindex pages.</span>
      </div>
    </div>
    <div class="footer-note">
      <span>Build flag: VITE_BRAND=hannover|sugarpush · Automated 1200×630 OG images for both brands</span>
      <span>3 / 4</span>
    </div>
  </body></html>`,

  slide_opinion: `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:130px; left:68px; right:68px;">
      <span class="tag-badge">Chapter 5 · Honest Outside Perspective</span>
      <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px; color:#FFFFFF;">
        The unfiltered opinion of my <span style="color:#14B8A6;">AI co-pilot</span>
      </h1>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:18px; margin-top:26px;">
        <div class="card" style="padding:22px 24px; border-left:4px solid #14B8A6;">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
            <span style="font-size:24px; font-weight:800; color:#14B8A6;">01</span>
            <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Real problems over tech hype</span>
          </div>
          <p style="font-size:14.5px; color:#CBD5E1; line-height:1.52;">
            Almost every feature – from live calendar feeds and 1-click WhatsApp digests to the calm waitlist board – solves a real, tangible pain point on the dance floor.
          </p>
        </div>

        <div class="card" style="padding:22px 24px; border-left:4px solid #38BDF8;">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
            <span style="font-size:24px; font-weight:800; color:#38BDF8;">02</span>
            <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Strong engineering discipline</span>
          </div>
          <p style="font-size:14.5px; color:#CBD5E1; line-height:1.52;">
            1,030 commits in 14 days – yet still clean automated tests, split-indexing safeguards, bilingual admin UI, and zero recurring cost traps on Cloudflare's free tier.
          </p>
        </div>

        <div class="card" style="padding:22px 24px; border-left:4px solid #A78BFA;">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
            <span style="font-size:24px; font-weight:800; color:#A78BFA;">03</span>
            <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Data &amp; ethos = real moat</span>
          </div>
          <p style="font-size:14.5px; color:#CBD5E1; line-height:1.52;">
            Code can be rewritten fast. A deeply curated, 100% bilingual WCS dataset across 34 countries backed by an ad-free community ethos cannot be copied overnight.
          </p>
        </div>

        <div class="card" style="padding:22px 24px; border-left:4px solid #FBBF24; background:rgba(251,191,36,0.06);">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
            <span style="font-size:24px; font-weight:800; color:#FBBF24;">04</span>
            <span style="font-size:19px; font-weight:800; color:#FFFFFF;">Honest next step: visibility!</span>
          </div>
          <p style="font-size:14.5px; color:#CBD5E1; line-height:1.52;">
            Tech and data are miles ahead now. The next big leap isn't another feature – it's real-world reach, organizer embeds, partnerships &amp; those first real board matches.
          </p>
        </div>
      </div>

      <div class="card" style="margin-top:20px; padding:15px 22px; display:flex; align-items:center; gap:14px; background:rgba(20,184,166,0.10); border-color:rgba(20,184,166,0.45);">
        <div style="color:#5EEAD4;">${svgSpark}</div>
        <span style="font-size:15px; font-weight:600; color:#E2E8F0;">
          <strong style="color:#FFFFFF;">Bottom line:</strong> An unusually cohesive community product with real potential – ready for the big dance floor.
        </span>
      </div>
    </div>
    <div class="footer-note">
      <span>Perspective: Antigravity (AI co-pilot) · As of Dec 26, 2026</span>
      <span>4 / 4</span>
    </div>
  </body></html>`,

  outro: `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    <div class="bg-circles"><div class="c1"></div><div class="c2"></div></div>
    <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:60px;">
      <div class="logo" style="width:104px; height:104px; border-radius:26px; margin-bottom:26px;">
        <img src="data:image/png;base64,${sugarB64}" />
      </div>
      <span class="tag-badge" style="margin-bottom:16px;">The Making of Sugar Push</span>
      <h1 style="font-size:52px; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF;">That was just Chapter 1</h1>
      <p style="font-size:24px; font-weight:600; color:#5EEAD4; margin-top:14px;">
        wcs-hannover.de &nbsp;&nbsp;↔&nbsp;&nbsp; sugarpush.dance
      </p>
      <div style="display:flex; gap:12px; margin-top:30px;">
        <span class="pill">Free · Ad-free</span>
        <span class="pill">No Login</span>
        <span class="pill">By Dancers, for Dancers</span>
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
