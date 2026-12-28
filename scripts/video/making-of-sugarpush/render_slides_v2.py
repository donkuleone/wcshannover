import base64, os
from playwright.sync_api import sync_playwright

OUT_BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-v2")
SUGAR_LOGO = "public/brands/sugarpush/logo-512.png"
HANNOVER_LOGO = "public/logo-hannover.jpg"

with open(SUGAR_LOGO, "rb") as f:
    sugar_b64 = base64.b64encode(f.read()).decode("ascii")
with open(HANNOVER_LOGO, "rb") as f:
    hannover_b64 = base64.b64encode(f.read()).decode("ascii")

# Crisp inline SVGs in brand colors — no system emojis!
SVG_CODE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>'
SVG_BOLT = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
SVG_DB = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>'
SVG_GLOBE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>'
SVG_SHIELD = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>'
SVG_ALERT = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
SVG_SPARK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>'
SVG_LANG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>'
SVG_CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
SVG_TREND = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>'
SVG_USERS = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'

BASE_CSS = """
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px; height: 720px; overflow: hidden;
    background: #0F1A20; color: #F8FAFC;
    font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    position: relative;
  }
  .bg-circles { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .c1 { position: absolute; width: 920px; height: 920px; border-radius: 50%; right: -140px; top: -200px; border: 130px solid rgba(20, 184, 166, 0.08); }
  .c2 { position: absolute; width: 640px; height: 640px; border-radius: 50%; left: -180px; bottom: -230px; background: radial-gradient(circle, rgba(20, 184, 166, 0.12) 0%, rgba(15, 26, 32, 0) 70%); }
  .brand-row { position: absolute; top: 40px; left: 68px; display: flex; align-items: center; gap: 16px; }
  .logo { width: 54px; height: 54px; border-radius: 14px; overflow: hidden; box-shadow: 0 8px 30px rgba(0,0,0,0.45); border: 1px solid rgba(20,184,166,0.35); flex-shrink: 0; }
  .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .brand-name { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; color: #FFFFFF; }
  .brand-claim { font-size: 13.5px; font-weight: 500; color: #94A3B8; margin-top: 2px; }
  .accent-bar { width: 88px; height: 7px; border-radius: 99px; background: #14B8A6; margin-bottom: 16px; }
  .pill { display: inline-flex; align-items: center; padding: 7px 14px; border-radius: 999px; border: 1.5px solid rgba(20,184,166,0.48); background: rgba(20,184,166,0.12); color: #E2E8F0; font-size: 13px; font-weight: 700; }
  .pill-amber { border-color: rgba(245,158,11,0.5); background: rgba(245,158,11,0.12); color: #FDE68A; }
  .tag-badge { display: inline-flex; align-items: center; gap: 7px; padding: 5px 13px; border-radius: 999px; background: rgba(20,184,166,0.18); border: 1px solid rgba(20,184,166,0.45); color: #5EEAD4; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
  .tag-amber { background: rgba(245,158,11,0.16); border-color: rgba(245,158,11,0.48); color: #FCD34D; }
  .card { background: rgba(15, 31, 38, 0.90); border: 1.5px solid rgba(20, 184, 166, 0.30); border-radius: 18px; padding: 18px 22px; box-shadow: 0 18px 40px rgba(0,0,0,0.35); }
  .icon-box { width: 42px; height: 42px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .footer-note { position: absolute; bottom: 28px; left: 68px; right: 68px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 600; color: #94A3B8; }
"""

HEADER = f"""
  <div class="bg-circles"><div class="c1"></div><div class="c2"></div></div>
  <div class="brand-row">
    <div class="logo"><img src="data:image/png;base64,{sugar_b64}" /></div>
    <div>
      <div class="brand-name">sugarpush.dance</div>
      <div class="brand-claim">Every floor matters – from your hometown to global events.</div>
    </div>
  </div>
"""

def wrap(lang, body):
    return f'<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><style>{BASE_CSS}</style></head><body>{HEADER}{body}</body></html>'

def build_slides(lang):
    de = lang == "de"
    t = lambda a, b: a if de else b

    intro = wrap(lang, f"""
      <div style="position:absolute; top:166px; left:68px; width:690px;">
        <div class="accent-bar"></div>
        <span class="tag-badge" style="margin-bottom:12px;">{t('Videotagebuch · Ausgabe v2 · Edition v5.0','Video Diary · Version 2 · v5.0 Edition')}</span>
        <h1 style="font-size:56px; line-height:1.03; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF; margin-top:8px;">
          The Making of<br/><span style="color:#14B8A6;">Sugar Push</span> <span style="font-size:34px; color:#5EEAD4;">v2</span>
        </h1>
        <p style="font-size:22px; line-height:1.38; font-weight:600; color:#E2E8F0; margin-top:16px;">
          {t('24 Stunden später: 4 Sprachen, 1.234 Termine –<br/>und ein ehrlicher Blick auf die Regressionen.','24 hours later: 4 languages, 1,234 listings –<br/>and an honest look at today’s regressions.')}
        </p>
        <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:24px;">
          <span class="pill">15 {t('Tage','Days')} · 1.196 Commits</span>
          <span class="pill">1.234 {t('Termine','Listings')} · 35 {t('Länder','Countries')}</span>
          <span class="pill pill-amber">926 {t('Seiten in Google','Indexed Pages')}</span>
        </div>
      </div>

      <div class="card" style="position:absolute; top:166px; right:68px; width:400px; padding:20px 22px;">
        <div style="font-size:11.5px; font-weight:800; color:#5EEAD4; text-transform:uppercase; letter-spacing:0.08em; margin-bottom:12px;">{t('Neu in dieser Edition','What’s New in v2')}</div>
        <div style="display:flex; flex-direction:column; gap:9px; font-size:14px; font-weight:600; color:#E2E8F0;">
          <div style="background:rgba(20,184,166,0.12); padding:10px 13px; border-radius:10px; border-left:3px solid #14B8A6;">1 · {t('Sprung 928 → 1.234 Termine (+306)','Jump 928 → 1,234 listings (+306)')}</div>
          <div style="background:rgba(56,189,248,0.10); padding:10px 13px; border-radius:10px; border-left:3px solid #38BDF8;">2 · {t('v5.0-beta2: DE · EN · FR · PL','v5.0-beta2: DE · EN · FR · PL')}</div>
          <div style="background:rgba(167,139,250,0.10); padding:10px 13px; border-radius:10px; border-left:3px solid #A78BFA;">3 · {t('233 Pros &amp; 2-Klick-YouTube','233 Pros &amp; 2-click YouTube')}</div>
          <div style="background:rgba(245,158,11,0.12); padding:10px 13px; border-radius:10px; border-left:3px solid #F59E0B; color:#FEF3C7;">4 · {t('Ehrlich: Regressionen an Tag 15','Honest: Day 15 Regressions')}</div>
          <div style="background:rgba(20,184,166,0.18); padding:10px 13px; border-radius:10px; border:1px solid rgba(20,184,166,0.45); color:#FFFFFF;">5 · {t('Erweitertes Fazit des KI-Co-Piloten','Expanded AI Co-Pilot Opinion')}</div>
        </div>
      </div>

      <div class="footer-note">
        <span>13.12. – 27.12.2026 · {t('Von Tänzern für Tänzer','By dancers, for dancers')}</span>
        <div style="display:inline-flex; align-items:center; gap:9px; background:rgba(244,63,94,0.10); border:1px solid rgba(244,63,94,0.35); padding:5px 12px 5px 6px; border-radius:999px;">
          <img src="data:image/jpeg;base64,{hannover_b64}" style="width:22px; height:22px; border-radius:6px; object-fit:cover;"/>
          <span style="color:#FECDD3; font-size:12px; font-weight:700;">{t('Ursprung','Origin')}: wcs-hannover.de</span>
        </div>
      </div>
    """)

    slide_origin = wrap(lang, f"""
      <div style="position:absolute; top:128px; left:68px; right:68px;">
        <span class="tag-badge">{t('Kapitel 1 · Ursprung &amp; Evolution','Chapter 1 · Origin &amp; Evolution')}</span>
        <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px;">
          {t('15 Tage vom ','15 days from ')}<span style="color:#F43F5E;">index.html</span>{t(' bis Version ',' to ')}<span style="color:#14B8A6;">v5.0-beta2</span>
        </h1>
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:16px; margin-top:28px;">
          <div class="card" style="padding:20px 18px; border-top:4px solid #F43F5E; background:rgba(244,63,94,0.06);">
            <div class="icon-box" style="background:rgba(244,63,94,0.16); color:#FB7185; margin-bottom:14px;">{SVG_CODE}</div>
            <div style="font-size:11.5px; font-weight:800; color:#FB7185;">13.12.2026</div>
            <div style="font-size:19px; font-weight:800; margin-top:5px;">Single-File SPA</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:9px; line-height:1.48;">{t('6.360 Zeilen in einer Datei. Play-CDN, Google-Sheet-Fetch, Browser-Geocoding.','6,360 lines in one file. Play CDN, live Sheet fetch, browser geocoding.')}</div>
            <div style="margin-top:14px; font-size:11.5px; font-weight:700; color:#FECDD3; background:rgba(244,63,94,0.14); padding:5px 9px; border-radius:8px; display:inline-block;">~185 {t('Termine','events')} · 1 URL</div>
          </div>
          <div class="card" style="padding:20px 18px; border-top:4px solid #38BDF8;">
            <div class="icon-box" style="background:rgba(56,189,248,0.16); color:#38BDF8; margin-bottom:14px;">{SVG_BOLT}</div>
            <div style="font-size:11.5px; font-weight:800; color:#7DD3FC;">14. – 18.12.</div>
            <div style="font-size:19px; font-weight:800; margin-top:5px;">v2 &amp; Cloudflare D1</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:9px; line-height:1.48;">{t('Vite 6, Preact, TypeScript, lokales Leaflet &amp; 0-€-SQL-Datenbank + /admin/.','Vite 6, Preact, TypeScript, local Leaflet &amp; free-tier SQL database + /admin/.')}</div>
            <div style="margin-top:14px; font-size:11.5px; font-weight:700; color:#7DD3FC; background:rgba(56,189,248,0.14); padding:5px 9px; border-radius:8px; display:inline-block;">531 {t('Termine','events')} · 2 Brands</div>
          </div>
          <div class="card" style="padding:20px 18px; border-top:4px solid #A78BFA;">
            <div class="icon-box" style="background:rgba(167,139,250,0.16); color:#A78BFA; margin-bottom:14px;">{SVG_DB}</div>
            <div style="font-size:11.5px; font-weight:800; color:#C4B5FD;">26.12.2026 (v1)</div>
            <div style="font-size:19px; font-weight:800; margin-top:5px;">Making-of v1</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:9px; line-height:1.48;">{t('1.030 Commits, 29 Migrationen, DE/EN, 641 Google-Seiten &amp; 51 kuratierte Pros.','1,030 commits, 29 migrations, DE/EN, 641 indexed pages &amp; 51 curated pros.')}</div>
            <div style="margin-top:14px; font-size:11.5px; font-weight:700; color:#DDD6FE; background:rgba(167,139,250,0.14); padding:5px 9px; border-radius:8px; display:inline-block;">928 {t('Termine','events')} · 34 {t('Länder','countries')}</div>
          </div>
          <div class="card" style="padding:20px 18px; border-top:4px solid #14B8A6; background:rgba(20,184,166,0.11); border-color:rgba(20,184,166,0.5);">
            <div class="icon-box" style="background:rgba(20,184,166,0.22); color:#5EEAD4; margin-bottom:14px;">{SVG_GLOBE}</div>
            <div style="font-size:11.5px; font-weight:800; color:#5EEAD4;">27.12.2026 (v2)</div>
            <div style="font-size:19px; font-weight:800; margin-top:5px;">v5.0-beta2</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:9px; line-height:1.48;">{t('1.196 Commits (+166), 32 Migrationen, 4 Sprachen, 233 Pros &amp; 2-Klick-YouTube.','1,196 commits (+166), 32 migrations, 4 languages, 233 pros &amp; 2-click YouTube.')}</div>
            <div style="margin-top:14px; font-size:11.5px; font-weight:800; color:#0F1A20; background:#14B8A6; padding:5px 9px; border-radius:8px; display:inline-block;">1.234 {t('Termine','events')} · 35 {t('Länder','countries')}</div>
          </div>
        </div>
        <div class="card" style="margin-top:24px; padding:16px 24px; display:flex; align-items:center; justify-content:space-between; background:rgba(15,26,32,0.8); border-color:rgba(148,163,184,0.25);">
          <span style="font-size:15.5px; font-weight:600; color:#E2E8F0;"><strong style="color:#5EEAD4;">+166 Commits {t('in 24 Stunden','in 24 hours')}</strong> — {t('größter Sprung, aber auch die meisten Extra-Schleifen.','biggest leap yet, and the most extra fix loops.')}</span>
          <span style="font-size:13px; font-weight:800; color:#94A3B8;">Tag v5.0.0-beta2</span>
        </div>
      </div>
      <div class="footer-note"><span>donkuleone/wcshannover · Legacy v1: 10eeb00</span><span>1 / 6</span></div>
    """)

    slide_data_growth = wrap(lang, f"""
      <div style="position:absolute; top:124px; left:68px; right:68px;">
        <span class="tag-badge">{t('Kapitel 2 · Datenbestand × 6,7','Chapter 2 · Dataset × 6.7')}</span>
        <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px;">
          {t('185 → 531 → 928 → ','185 → 531 → 928 → ')}<span style="color:#14B8A6;">1.234 {t('aktive Termine','active listings')}</span>
        </h1>
        <div style="display:grid; grid-template-columns:1.18fr 0.82fr; gap:24px; margin-top:24px;">
          <div class="card" style="padding:22px 24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              <span style="font-size:14px; font-weight:800; color:#E2E8F0;">{t('Wachstum in 15 Tagen','Growth in 15 days')}</span>
              <span style="font-size:12px; font-weight:800; color:#5EEAD4; background:rgba(20,184,166,0.16); padding:4px 10px; border-radius:99px;">+306 {t('seit gestern','since yesterday')}</span>
            </div>
            <svg width="580" height="250" viewBox="0 0 580 250" style="display:block; margin:0 auto;">
              <defs><linearGradient id="gTeal" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14B8A6" stop-opacity="0.55"/><stop offset="100%" stop-color="#14B8A6" stop-opacity="0.06"/></linearGradient></defs>
              <line x1="42" y1="205" x2="555" y2="205" stroke="rgba(148,163,184,0.3)" stroke-width="1.5"/>
              <line x1="42" y1="145" x2="555" y2="145" stroke="rgba(148,163,184,0.14)" stroke-dasharray="4 4"/>
              <line x1="42" y1="85" x2="555" y2="85" stroke="rgba(148,163,184,0.14)" stroke-dasharray="4 4"/>
              <text x="8" y="209" fill="#94A3B8" font-size="11" font-weight="600">0</text>
              <text x="4" y="149" fill="#94A3B8" font-size="11" font-weight="600">500</text>
              <text x="0" y="89" fill="#94A3B8" font-size="11" font-weight="600">1000</text>
              <rect x="70" y="183" width="84" height="22" rx="8" fill="rgba(244,63,94,0.38)" stroke="#F43F5E" stroke-width="2"/>
              <rect x="198" y="141" width="84" height="64" rx="8" fill="rgba(167,139,250,0.38)" stroke="#A78BFA" stroke-width="2"/>
              <rect x="326" y="94" width="84" height="111" rx="8" fill="rgba(56,189,248,0.38)" stroke="#38BDF8" stroke-width="2"/>
              <rect x="454" y="57" width="84" height="148" rx="8" fill="url(#gTeal)" stroke="#14B8A6" stroke-width="2.5"/>
              <path d="M112 183 C155 168, 195 150, 240 141 C285 130, 325 108, 368 94 C410 80, 450 66, 496 57" fill="none" stroke="#5EEAD4" stroke-width="2.5" stroke-dasharray="5 4"/>
              <text x="112" y="172" text-anchor="middle" fill="#FECDD3" font-size="19" font-weight="800">185</text>
              <text x="240" y="129" text-anchor="middle" fill="#DDD6FE" font-size="19" font-weight="800">531</text>
              <text x="368" y="82" text-anchor="middle" fill="#BAE6FD" font-size="20" font-weight="800">928</text>
              <text x="496" y="42" text-anchor="middle" fill="#5EEAD4" font-size="26" font-weight="800">1.234</text>
              <text x="112" y="226" text-anchor="middle" fill="#E2E8F0" font-size="12" font-weight="700">13.12.</text>
              <text x="112" y="241" text-anchor="middle" fill="#94A3B8" font-size="10.5">Sheet</text>
              <text x="240" y="226" text-anchor="middle" fill="#E2E8F0" font-size="12" font-weight="700">18.12.</text>
              <text x="240" y="241" text-anchor="middle" fill="#94A3B8" font-size="10.5">D1</text>
              <text x="368" y="226" text-anchor="middle" fill="#E2E8F0" font-size="12" font-weight="700">26.12.</text>
              <text x="368" y="241" text-anchor="middle" fill="#94A3B8" font-size="10.5">v1</text>
              <text x="496" y="226" text-anchor="middle" fill="#5EEAD4" font-size="12" font-weight="800">27.12.</text>
              <text x="496" y="241" text-anchor="middle" fill="#5EEAD4" font-size="10.5">v5.0</text>
            </svg>
          </div>
          <div style="display:flex; flex-direction:column; gap:14px;">
            <div class="card" style="padding:18px 20px;">
              <div style="font-size:12px; font-weight:800; color:#5EEAD4; text-transform:uppercase; letter-spacing:0.06em;">{t('Aktueller Split (27.12.)','Live Breakdown (Dec 27)')}</div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:12px;">
                <div><div style="font-size:26px; font-weight:800; color:#FFFFFF;">522</div><div style="font-size:12px; color:#94A3B8;">Socials &amp; Parties</div></div>
                <div><div style="font-size:26px; font-weight:800; color:#38BDF8;">169</div><div style="font-size:12px; color:#94A3B8;">WSDC {t('weltweit','global')}</div></div>
                <div><div style="font-size:26px; font-weight:800; color:#A78BFA;">63</div><div style="font-size:12px; color:#94A3B8;">Pro Events</div></div>
                <div><div style="font-size:26px; font-weight:800; color:#5EEAD4;">480</div><div style="font-size:12px; color:#94A3B8;">{t('Strukturierte Kurse','Structured classes')}</div></div>
              </div>
            </div>
            <div class="card" style="padding:18px 20px; border-color:rgba(56,189,248,0.35);">
              <div style="display:flex; align-items:center; gap:10px; color:#7DD3FC; font-size:14px; font-weight:800;">{SVG_DB} 32 D1 SQL-{t('Migrationen','Migrations')}</div>
              <div style="font-size:13px; color:#CBD5E1; margin-top:8px; line-height:1.45;">
                {t('35 Länder · 353 Städte · Top: DE (416), FR (231), PL (118), CH (95), US (71).','35 countries · 353 cities · Top: DE (416), FR (231), PL (118), CH (95), US (71).')}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="footer-note"><span>{t('Quelle: public/data/events.json &amp; courses.json (27.12.2026)','Source: public/data/events.json &amp; courses.json (Dec 27, 2026)')}</span><span>2 / 6</span></div>
    """)

    slide_v5_i18n = wrap(lang, f"""
      <div style="position:absolute; top:124px; left:68px; right:68px;">
        <span class="tag-badge">{t('Kapitel 3 · Meilenstein v5.0.0-beta2','Chapter 3 · Milestone v5.0.0-beta2')}</span>
        <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px;">
          {t('Von 2 auf ','From 2 to ')}<span style="color:#14B8A6;">4 {t('Sprachen','Languages')}</span> — {t('mit Co-Creation vor Ort','with Local Co-Creation')}
        </h1>
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:16px; margin-top:26px;">
          <div class="card" style="padding:20px 18px; border-top:4px solid #F43F5E;">
            <div style="font-size:28px; font-weight:800; color:#FB7185;">DE</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:6px;">678 {t('Originale','source items')}</div>
            <div style="font-size:12px; color:#94A3B8; margin-top:6px;">{t('Neue symmetrische translations-de.json','New symmetric translations-de.json')}</div>
          </div>
          <div class="card" style="padding:20px 18px; border-top:4px solid #38BDF8;">
            <div style="font-size:28px; font-weight:800; color:#38BDF8;">EN</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:6px;">186 {t('Originale','source items')} · 754 {t('übers.','trans.')}</div>
            <div style="font-size:12px; color:#94A3B8; margin-top:6px;">{t('EN-Brücke verhindert 404-Fehler','EN bridge prevents 404 errors')}</div>
          </div>
          <div class="card" style="padding:20px 18px; border-top:4px solid #A78BFA; background:rgba(167,139,250,0.08);">
            <div style="font-size:28px; font-weight:800; color:#C4B5FD;">FR</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:6px;">257 {t('Originale','source items')} · 304 {t('übers.','trans.')}</div>
            <div style="font-size:12px; color:#DDD6FE; margin-top:6px;">{t('Eigene Stadt- &amp; WSDC-Seiten','Native city &amp; WSDC pages')}</div>
          </div>
          <div class="card" style="padding:20px 18px; border-top:4px solid #14B8A6; background:rgba(20,184,166,0.09);">
            <div style="font-size:28px; font-weight:800; color:#5EEAD4;">PL</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:6px;">113 {t('Originale','source items')} · 249 {t('übers.','trans.')}</div>
            <div style="font-size:12px; color:#5EEAD4; margin-top:6px;">{t('Eigene Stadt- &amp; WSDC-Seiten','Native city &amp; WSDC pages')}</div>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:18px; margin-top:22px;">
          <div class="card" style="padding:20px 22px; display:flex; gap:14px; align-items:flex-start;">
            <div class="icon-box" style="background:rgba(20,184,166,0.18); color:#5EEAD4;">{SVG_LANG}</div>
            <div>
              <div style="font-size:16px; font-weight:800;">{t('EN-Brücke statt 404','EN Bridge Instead of 404')}</div>
              <div style="font-size:13px; color:#CBD5E1; margin-top:5px; line-height:1.45;">{t('Fehlt eine Einzel-Übersetzung, fällt die Seite sauber auf Englisch zurück – mit dezentem Sprachhinweis.','When a single locale translation is missing, the page cleanly falls back to English with a subtle language note.')}</div>
            </div>
          </div>
          <div class="card" style="padding:20px 22px; display:flex; gap:14px; align-items:flex-start;">
            <div class="icon-box" style="background:rgba(56,189,248,0.18); color:#38BDF8;">{SVG_USERS}</div>
            <div>
              <div style="font-size:16px; font-weight:800;">{t('Co-Creation statt Raten','Co-Creation Instead of Guessing')}</div>
              <div style="font-size:13px; color:#CBD5E1; margin-top:5px; line-height:1.45;">{t('Einladung an 1–2 Tänzer:innen aus Polen &amp; Frankreich: Layout wählen, Wording prüfen, Szene mitgestalten.','Inviting 1–2 dancers from Poland &amp; France: pick layouts, verify local wording, shape their scene.')}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="footer-note"><span>{t('v5.0.0-beta2 · Romandie source_lang=fr bereinigt (24/24)','v5.0.0-beta2 · Romandie source_lang=fr cleaned (24/24)')}</span><span>3 / 6</span></div>
    """)

    slide_seo = wrap(lang, f"""
      <div style="position:absolute; top:124px; left:68px; right:68px;">
        <span class="tag-badge">{t('Kapitel 4 · SEO &amp; Split-Indexing','Chapter 4 · SEO &amp; Split-Indexing')}</span>
        <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px;">
          {t('GSC-Sprung in 24 h: ','24h GSC Leap: ')}641 → <span style="color:#14B8A6;">926 {t('Seiten indiziert','pages indexed')}</span>
        </h1>
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:18px; margin-top:26px;">
          <div class="card" style="padding:24px 22px; text-align:center;">
            <div style="font-size:12px; font-weight:800; color:#94A3B8; text-transform:uppercase; letter-spacing:0.06em;">Live Sitemap URLs</div>
            <div style="font-size:48px; font-weight:800; color:#38BDF8; margin-top:8px;">3.671</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:6px;">{t('Gestern: 1.650+ · Start: 1 URL','Yesterday: 1,650+ · Start: 1 URL')}</div>
          </div>
          <div class="card" style="padding:24px 22px; text-align:center; border-color:rgba(20,184,166,0.55); background:rgba(20,184,166,0.10);">
            <div style="font-size:12px; font-weight:800; color:#5EEAD4; text-transform:uppercase; letter-spacing:0.06em;">Google Search Console</div>
            <div style="font-size:48px; font-weight:800; color:#5EEAD4; margin-top:8px;">926</div>
            <div style="font-size:13px; color:#E2E8F0; margin-top:6px;">+285 {t('in einem Tag (Stand 25.12.)','in one day (data Dec 25)')}</div>
          </div>
          <div class="card" style="padding:24px 22px; text-align:center;">
            <div style="font-size:12px; font-weight:800; color:#C4B5FD; text-transform:uppercase; letter-spacing:0.06em;">{t('301-Hygiene','301 Redirects')}</div>
            <div style="font-size:48px; font-weight:800; color:#A78BFA; margin-top:8px;">15</div>
            <div style="font-size:13px; color:#CBD5E1; margin-top:6px;">{t('Verifizierte Redirects für 404-Slugs','Verified redirects for 404 slugs')}</div>
          </div>
        </div>
        <div class="card" style="margin-top:22px; padding:20px 24px; display:flex; align-items:center; justify-content:space-between;">
          <div style="display:flex; align-items:center; gap:14px;">
            <div class="icon-box" style="background:rgba(20,184,166,0.18); color:#5EEAD4;">{SVG_TREND}</div>
            <div>
              <div style="font-size:16px; font-weight:800;">{t('Multi-Brand Split-Indexing bleibt sauber','Multi-Brand Split-Indexing Stays Clean')}</div>
              <div style="font-size:13.5px; color:#CBD5E1; margin-top:3px;">{t('wcs-hannover.de (≤ 175 km) ↔ sugarpush.dance (WSDC, Pro, EU/Global in DE · EN · FR · PL)','wcs-hannover.de (≤ 175 km) ↔ sugarpush.dance (WSDC, Pro, EU/Global in DE · EN · FR · PL)')}</div>
            </div>
          </div>
          <span class="pill">{t('233 Pros · 129 YouTube','233 Pros · 129 YouTube')}</span>
        </div>
      </div>
      <div class="footer-note"><span>{t('GSC-Prüftermin: 14.01.2027 · 2-Klick youtube-nocookie ohne Banner','GSC Check: Jan 14, 2027 · 2-click youtube-nocookie, zero banner')}</span><span>4 / 6</span></div>
    """)

    slide_regressions = wrap(lang, f"""
      <div style="position:absolute; top:120px; left:68px; right:68px;">
        <span class="tag-badge tag-amber">{t('Kapitel 5 · Ehrliches Tagebuch · Tag 15','Chapter 5 · Honest Diary · Day 15')}</span>
        <h1 style="font-size:38px; font-weight:800; letter-spacing:-0.03em; margin-top:10px;">
          {t('Die Schattenseite: ','The Rough Side: ')}<span style="color:#F59E0B;">{t('Regressionen &amp; Extra-Schleifen','Regressions &amp; Extra Loops')}</span>
        </h1>
        <div style="display:grid; grid-template-columns:1.05fr 0.95fr; gap:20px; margin-top:22px;">
          <div class="card" style="padding:20px 22px; border-color:rgba(245,158,11,0.45); background:rgba(245,158,11,0.06);">
            <div style="display:flex; align-items:center; gap:10px; color:#FCD34D; font-size:15px; font-weight:800; margin-bottom:12px;">{SVG_ALERT} {t('Was heute sichtbar geknallt hat','What Broke at the Edges Today')}</div>
            <div style="display:flex; flex-direction:column; gap:9px; font-size:13.5px; color:#E2E8F0; line-height:1.42;">
              <div style="padding:8px 11px; background:rgba(15,26,32,0.55); border-radius:9px; border-left:3px solid #F59E0B;"><strong>404 {t('bei fehlender Übersetzung','on missing locale')}:</strong> {t('Binary-Logik brach FR/PL-Seiten','Binary assumptions broke FR/PL routes')}</div>
              <div style="padding:8px 11px; background:rgba(15,26,32,0.55); border-radius:9px; border-left:3px solid #F59E0B;"><strong>isNonDachLocalSocial:</strong> {t('distanceKm vor countryCode geprüft','distanceKm checked before countryCode')}</div>
              <div style="padding:8px 11px; background:rgba(15,26,32,0.55); border-radius:9px; border-left:3px solid #F59E0B;"><strong>{t('Badges &amp; UI','Badges &amp; UI')}:</strong> {t('„teilnehmer“ deutsch im FR-Build · Sidebar z-index','German badge in FR build · sidebar z-index')}</div>
              <div style="padding:8px 11px; background:rgba(15,26,32,0.55); border-radius:9px; border-left:3px solid #F59E0B;"><strong>iOS Safari:</strong> {t('Auto-Zoom bei Formularfeldern &lt; 16 px','Auto-zoom on inputs &lt; 16px')}</div>
            </div>
          </div>
          <div class="card" style="padding:20px 22px; border-color:rgba(20,184,166,0.45); background:rgba(20,184,166,0.07);">
            <div style="display:flex; align-items:center; gap:10px; color:#5EEAD4; font-size:15px; font-weight:800; margin-bottom:12px;">{SVG_SHIELD} {t('Wie wir daraus Leitplanken gebaut haben','How We Turned Pain into Guardrails')}</div>
            <div style="display:flex; flex-direction:column; gap:11px; font-size:13.5px; color:#E2E8F0; line-height:1.45;">
              <div style="display:flex; gap:9px; align-items:flex-start;"><span style="color:#5EEAD4; flex-shrink:0; margin-top:2px;">{SVG_CHECK}</span><span><strong>Vitest-Guardrail:</strong> {t('blockt neue binäre DE/EN-Ternaries automatisch','blocks new binary DE/EN ternaries automatically')}</span></div>
              <div style="display:flex; gap:9px; align-items:flex-start;"><span style="color:#5EEAD4; flex-shrink:0; margin-top:2px;">{SVG_CHECK}</span><span><strong>Playwright Smoke:</strong> {t('harte FR/PL-Checks für Counter, Badges &amp; Stack','hardened FR/PL checks for counters, badges &amp; stack')}</span></div>
              <div style="display:flex; gap:9px; align-items:flex-start;"><span style="color:#5EEAD4; flex-shrink:0; margin-top:2px;">{SVG_CHECK}</span><span><strong>EN-Brücke:</strong> {t('sauberer Fallback statt 404 auf Event-Detailseiten','clean fallback instead of 404 on detail pages')}</span></div>
              <div style="display:flex; gap:9px; align-items:flex-start;"><span style="color:#5EEAD4; flex-shrink:0; margin-top:2px;">{SVG_CHECK}</span><span><strong>§12-{t('Checkliste','Checklist')}:</strong> {t('fester Fahrplan für jede künftige Sprache','playbook for every future language')}</span></div>
            </div>
          </div>
        </div>
        <div class="card" style="margin-top:18px; padding:14px 22px; background:rgba(15,26,32,0.82); border-color:rgba(245,158,11,0.35); font-size:14.5px; color:#FEF3C7;">
          <strong>{t('Fazit zu Tag 15:','Day 15 Takeaway:')}</strong> {t('Zwei neue Sprachen + Pro-Splits + Stadt-Seiten parallel = spürbar mehr Reibung als an den Tagen davor. Aber jede Beule ist jetzt im Testnetz.','Two new languages + pro splits + city upgrades in parallel = noticeably more friction than earlier days. But every dent is now locked into tests.')}
        </div>
      </div>
      <div class="footer-note"><span>{t('166 Commits an Tag 15 · Transparenz statt Hochglanz','166 commits on Day 15 · Honesty over polish')}</span><span>5 / 6</span></div>
    """)

    slide_opinion = wrap(lang, f"""
      <div style="position:absolute; top:120px; left:68px; right:68px;">
        <span class="tag-badge">{t('Kapitel 6 · Ungefilterte Meinung','Chapter 6 · Unfiltered Opinion')}</span>
        <h1 style="font-size:38px; font-weight:800; letter-spacing:-0.03em; margin-top:10px;">
          {t('Ehrliches Fazit des KI-Co-Piloten ','Honest Take from AI Co-Pilot ')}<span style="color:#14B8A6;">Antigravity</span>
        </h1>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:22px;">
          <div class="card" style="padding:18px 20px; border-left:4px solid #14B8A6;">
            <div style="display:flex; align-items:center; gap:9px; color:#5EEAD4; font-size:14px; font-weight:800;">{SVG_SPARK} 1 · {t('Was weiter stark ist','Still Remarkable')}</div>
            <div style="font-size:13.5px; color:#CBD5E1; margin-top:8px; line-height:1.48;">{t('1.234 Termine, 233 Pro-Profile, 2-Klick-YouTube ohne Cookie-Banner, 926 Google-Seiten – alles im 0-€-Free-Tier.','1,234 listings, 233 pro profiles, 2-click YouTube without cookie banners, 926 indexed pages – all on a free tier.')}</div>
          </div>
          <div class="card" style="padding:18px 20px; border-left:4px solid #F59E0B; background:rgba(245,158,11,0.06);">
            <div style="display:flex; align-items:center; gap:9px; color:#FCD34D; font-size:14px; font-weight:800;">{SVG_ALERT} 2 · {t('Selbstkritik zu heute','Honest Self-Critique')}</div>
            <div style="font-size:13.5px; color:#E2E8F0; margin-top:8px; line-height:1.48;">{t('Du hattest recht: deutlich mehr Regressionen als an den Tagen davor. Zwei Sprachen &amp; Großumbauten parallel erzeugen Sprint-Reibung.','You were right: noticeably more regressions than earlier days. Two new languages plus parallel refactors create sprint friction.')}</div>
          </div>
          <div class="card" style="padding:18px 20px; border-left:4px solid #38BDF8;">
            <div style="display:flex; align-items:center; gap:9px; color:#7DD3FC; font-size:14px; font-weight:800;">{SVG_SHIELD} 3 · {t('Was heute gereift ist','What Matured Today')}</div>
            <div style="font-size:13.5px; color:#CBD5E1; margin-top:8px; line-height:1.48;">{t('Die Architektur hat gehalten – und jede Regression von heute ist jetzt als automatischer Guardrail-Test abgesichert.','The architecture held up – and every regression we hit today is now locked down with automated guardrail tests.')}</div>
          </div>
          <div class="card" style="padding:18px 20px; border-left:4px solid #A78BFA; background:rgba(167,139,250,0.07);">
            <div style="display:flex; align-items:center; gap:9px; color:#C4B5FD; font-size:14px; font-weight:800;">{SVG_USERS} 4 · {t('Rat für nächste Wochen','Advice Going Forward')}</div>
            <div style="font-size:13.5px; color:#E2E8F0; margin-top:8px; line-height:1.48;">{t('Nach v5.0 kurz Feature-Pause! Keine 5. Sprache – jetzt zählen PL/FR-Co-Creation, Veranstalter-Embeds &amp; echte Matches.','Pause big features after v5.0! No 5th language – focus on PL/FR co-creation, organizer embeds &amp; real matches.')}</div>
          </div>
        </div>
        <div class="card" style="margin-top:18px; padding:14px 22px; display:flex; align-items:center; justify-content:space-between; border-color:rgba(20,184,166,0.4);">
          <span style="font-size:14.5px; font-weight:700; color:#E2E8F0;">{t('„Code &amp; Daten sind bereit – jetzt sind die Menschen auf der Tanzfläche dran.“','“Code &amp; data are ready — now it’s time for the humans on the dance floor.”')}</span>
          <span class="pill">27.12.2026</span>
        </div>
      </div>
      <div class="footer-note"><span>{t('Aus Sicht des KI-Co-Piloten Antigravity','Perspective from AI Co-Pilot Antigravity')}</span><span>6 / 6</span></div>
    """)

    outro = wrap(lang, f"""
      <div style="position:absolute; top:200px; left:68px; right:68px; text-align:center;">
        <div style="display:inline-flex; align-items:center; justify-content:center; width:88px; height:88px; border-radius:24px; overflow:hidden; border:2px solid rgba(20,184,166,0.55); box-shadow:0 16px 40px rgba(0,0,0,0.45); margin-bottom:24px;">
          <img src="data:image/png;base64,{sugar_b64}" style="width:100%; height:100%; object-fit:cover;"/>
        </div>
        <h1 style="font-size:52px; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF;">
          {t('Kapitel 2 geschafft.','Chapter 2 Complete.')} <span style="color:#14B8A6;">sugarpush.dance</span>
        </h1>
        <p style="font-size:23px; font-weight:600; color:#CBD5E1; margin-top:16px;">
          Every floor matters – from your hometown to global events.
        </p>
        <div style="display:flex; justify-content:center; gap:12px; margin-top:32px;">
          <span class="pill">DE · EN · FR · PL</span>
          <span class="pill">1.234 {t('Termine','Listings')}</span>
          <span class="pill">v5.0.0-beta2</span>
        </div>
      </div>
      <div class="footer-note">
        <span>{t('Danke fürs Zuschauen · Wir sehen uns auf der Tanzfläche!','Thanks for watching · See you on the dance floor!')}</span>
        <span style="color:#5EEAD4;">wcs-hannover.de · sugarpush.dance</span>
      </div>
    """)

    return {
        "intro": intro,
        "slide_origin": slide_origin,
        "slide_data_growth": slide_data_growth,
        "slide_v5_i18n": slide_v5_i18n,
        "slide_seo": slide_seo,
        "slide_regressions": slide_regressions,
        "slide_opinion": slide_opinion,
        "outro": outro,
    }


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
        )
        for lang in ("de", "en"):
            out_dir = os.path.join(OUT_BASE, f"slides-{lang}")
            os.makedirs(out_dir, exist_ok=True)
            slides = build_slides(lang)
            for name, html in slides.items():
                page = browser.new_page(viewport={"width": 1280, "height": 720})
                page.set_content(html, wait_until="load")
                page.wait_for_timeout(120)
                out_path = os.path.join(out_dir, f"{name}.png")
                page.screenshot(path=out_path)
                page.close()
                print(f"Rendered {out_path}")
        browser.close()


if __name__ == "__main__":
    main()
