import fs from 'node:fs';
import { chromium } from 'playwright-core';

const LOGO_PATH = 'public/brands/sugarpush/logo-512.png';
const logoB64 = fs.readFileSync(LOGO_PATH).toString('base64');
const OUT = process.env.OUT_DIR || 'videos/pitch-marc-heldt';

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
    right: -120px; top: -180px;
    border: 130px solid rgba(20, 184, 166, 0.085);
  }
  .c2 {
    position: absolute; width: 620px; height: 620px; border-radius: 50%;
    left: -180px; bottom: -220px;
    background: radial-gradient(circle, rgba(20, 184, 166, 0.11) 0%, rgba(15, 26, 32, 0) 70%);
  }
  .brand-row {
    position: absolute; top: 44px; left: 68px; display: flex; align-items: center; gap: 18px;
  }
  .logo {
    width: 58px; height: 58px; border-radius: 15px; overflow: hidden;
    box-shadow: 0 8px 30px rgba(0,0,0,0.45);
    border: 1px solid rgba(20,184,166,0.3);
  }
  .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .brand-name { font-size: 25px; font-weight: 800; letter-spacing: -0.02em; color: #FFFFFF; }
  .brand-claim { font-size: 14px; font-weight: 500; color: #94A3B8; margin-top: 2px; }
  .tag-badge {
    display: inline-flex; align-items: center; padding: 5px 13px; border-radius: 999px;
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
  .footer-note {
    position: absolute; bottom: 34px; left: 68px; right: 68px;
    display: flex; justify-content: space-between;
    font-size: 13px; font-weight: 600; color: #94A3B8;
  }
`;

const header = `
  <div class="bg-circles"><div class="c1"></div><div class="c2"></div></div>
  <div class="brand-row">
    <div class="logo"><img src="data:image/png;base64,${logoB64}" /></div>
    <div>
      <div class="brand-name">sugarpush.dance</div>
      <div class="brand-claim">Every floor matters – from your hometown to global events.</div>
    </div>
  </div>
`;

const slides = {
  slide_top5: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:130px; left:68px; right:68px;">
      <span class="tag-badge">Ausblick · Top 5 Ideen zur Kommerzialisierung</span>
      <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em; margin-top:10px; color:#FFFFFF;">
        Fünf faire Wege, <span style="color:#14B8A6;">Wert in Umsatz</span> zu wandeln
      </h1>
      <div style="display:flex; flex-direction:column; gap:12px; margin-top:24px;">
        <div class="card" style="display:flex; align-items:center; gap:20px; border-left:4px solid #14B8A6;">
          <div style="font-size:26px; font-weight:800; color:#14B8A6; width:36px; text-align:center;">1</div>
          <div style="flex:1;">
            <div style="font-size:19px; font-weight:800; color:#FFFFFF;">Automatische Wartelisten &amp; Umschreibung</div>
            <div style="font-size:14px; color:#CBD5E1; margin-top:2px;">Knüpft direkt an unser Board an: kein E-Mail-Pingpong mehr, Nachrücken &amp; Transfer laufen vollautomatisch.</div>
          </div>
          <div style="font-size:14px; font-weight:800; color:#5EEAD4; background:rgba(20,184,166,0.14); padding:6px 14px; border-radius:99px; white-space:nowrap;">2–3 € / Transfer</div>
        </div>
        <div class="card" style="display:flex; align-items:center; gap:20px; border-left:4px solid #14B8A6;">
          <div style="font-size:26px; font-weight:800; color:#14B8A6; width:36px; text-align:center;">2</div>
          <div style="flex:1;">
            <div style="font-size:19px; font-weight:800; color:#FFFFFF;">Ticketing &amp; Event-Suite (Haupthebel)</div>
            <div style="font-size:14px; color:#CBD5E1; margin-top:2px;">Registrierung, Rollen-Balance, Zahlung &amp; Check-in – fairer als große Anbieter (statt 4–6 % Gebühr).</div>
          </div>
          <div style="font-size:14px; font-weight:800; color:#5EEAD4; background:rgba(20,184,166,0.14); padding:6px 14px; border-radius:99px; white-space:nowrap;">1–2 % o. 19–49 €</div>
        </div>
        <div class="card" style="display:flex; align-items:center; gap:20px; border-left:4px solid #A78BFA;">
          <div style="font-size:26px; font-weight:800; color:#A78BFA; width:36px; text-align:center;">3</div>
          <div style="flex:1;">
            <div style="font-size:19px; font-weight:800; color:#FFFFFF;">Featured-Slots &amp; Promo-Pakete</div>
            <div style="font-size:14px; color:#CBD5E1; margin-top:2px;">Klar markierte Top-Platzierung im Planer &amp; Digest für Festivals, Pro-Weekends &amp; Tanzreisen.</div>
          </div>
          <div style="font-size:14px; font-weight:800; color:#C4B5FD; background:rgba(167,139,250,0.14); padding:6px 14px; border-radius:99px; white-space:nowrap;">29–79 € / Event</div>
        </div>
        <div class="card" style="display:flex; align-items:center; gap:20px; border-left:4px solid #38BDF8;">
          <div style="font-size:26px; font-weight:800; color:#38BDF8; width:36px; text-align:center;">4</div>
          <div style="flex:1;">
            <div style="font-size:19px; font-weight:800; color:#FFFFFF;">Pro- &amp; Trainer-Hub (Premium-Profile)</div>
            <div style="font-size:14px; color:#CBD5E1; margin-top:2px;">250 Profile sind schon live: optional mit Tour-Kalender, Buchungsanfragen &amp; Video-Showreel.</div>
          </div>
          <div style="font-size:14px; font-weight:800; color:#7DD3FC; background:rgba(56,189,248,0.14); padding:6px 14px; border-radius:99px; white-space:nowrap;">9 € / Monat</div>
        </div>
        <div class="card" style="display:flex; align-items:center; gap:20px; border-left:4px solid #FBBF24;">
          <div style="font-size:26px; font-weight:800; color:#FBBF24; width:36px; text-align:center;">5</div>
          <div style="flex:1;">
            <div style="font-size:19px; font-weight:800; color:#FFFFFF;">Kontext-Affiliate ohne Banner-Werbung</div>
            <div style="font-size:14px; color:#CBD5E1; margin-top:2px;">Saubere Hotel-, Bahn- &amp; Reise-Partner direkt auf Event-Detailseiten – null Pop-ups, null Tracking-Spam.</div>
          </div>
          <div style="font-size:14px; font-weight:800; color:#FDE68A; background:rgba(251,191,36,0.14); padding:6px 14px; border-radius:99px; white-space:nowrap;">Provision / Buchung</div>
        </div>
      </div>
    </div>
    <div class="footer-note">
      <span>Ideensammlung – bewusst ohne Werbebanner &amp; ohne Account-Zwang</span>
      <span>1 / 2</span>
    </div>
  </body></html>`,

  slide_bizplan: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:128px; left:68px; right:68px;">
      <span class="tag-badge">Businessplan-Szenario · Auf Basis unserer Live-Daten</span>
      <h1 style="font-size:38px; font-weight:800; letter-spacing:-0.03em; margin-top:10px; color:#FFFFFF;">
        Was könnte <span style="color:#14B8A6;">sugarpush.dance</span> pro Jahr abwerfen?
      </h1>
      <div style="display:flex; gap:14px; margin-top:18px; margin-bottom:20px;">
        <div class="card" style="flex:1; padding:12px 18px; display:flex; align-items:center; justify-content:space-between; background:rgba(20,184,166,0.09);">
          <span style="font-size:13px; color:#94A3B8; font-weight:700;">HEUTE LIVE IN EUROPA</span>
          <span style="font-size:17px; font-weight:800; color:#FFFFFF;">78 WSDC · 58 Pro · 489 Socials</span>
        </div>
        <div class="card" style="flex:1; padding:12px 18px; display:flex; align-items:center; justify-content:space-between; background:rgba(167,139,250,0.10); border-color:rgba(167,139,250,0.35);">
          <span style="font-size:13px; color:#C4B5FD; font-weight:700;">HEUTE LIVE WELTWEIT</span>
          <span style="font-size:17px; font-weight:800; color:#FFFFFF;">168 WSDC · 61 Pro · 831 Events</span>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px;">
        <div class="card" style="padding:24px 26px;">
          <div style="font-size:13px; font-weight:800; color:#5EEAD4; letter-spacing:0.08em; text-transform:uppercase;">Szenario A · Europa</div>
          <div style="font-size:44px; font-weight:800; color:#FFFFFF; margin-top:8px; letter-spacing:-0.03em;">40 – 100 T€ <span style="font-size:18px; font-weight:600; color:#94A3B8;">/ Jahr</span></div>
          <div style="font-size:14px; color:#CBD5E1; margin-top:14px; line-height:1.6;">
            • <strong style="color:#FFFFFF;">Ticketing &amp; Wartelisten:</strong> ~60 größere Events × Ø 250 Tickets × 2 € ≈ <strong>30 T€</strong><br/>
            • <strong style="color:#FFFFFF;">Transfers (extern):</strong> ~8 T€ · <strong style="color:#FFFFFF;">Featured:</strong> ~2,4 T€<br/>
            • <strong style="color:#FFFFFF;">Pro-Profile:</strong> ~40 × 9 € / Mon. ≈ <strong>4,3 T€</strong><br/>
            <span style="color:#5EEAD4; font-weight:700;">→ Bei 60 % Marktanteil: 75–100 T€ / Jahr</span>
          </div>
        </div>

        <div class="card" style="padding:24px 26px; background:rgba(20,184,166,0.12); border:2px solid #14B8A6;">
          <div style="font-size:13px; font-weight:800; color:#5EEAD4; letter-spacing:0.08em; text-transform:uppercase;">Szenario B · Weltweit</div>
          <div style="font-size:44px; font-weight:800; color:#FFFFFF; margin-top:8px; letter-spacing:-0.03em;">85 – 250 T€ <span style="font-size:18px; font-weight:600; color:#94A3B8;">/ Jahr</span></div>
          <div style="font-size:14px; color:#CBD5E1; margin-top:14px; line-height:1.6;">
            • <strong style="color:#FFFFFF;">Konservativ (~90 Events):</strong> Ø 350 Tickets × 2 € ≈ <strong>63 T€</strong> + Transfers/Pro/Promo ≈ <strong>25 T€</strong><br/>
            • <strong style="color:#FFFFFF;">Stark (~50 % WSDC/Pro):</strong> Ticket-, Wartelisten- &amp; Pro-Ökosystem<br/>
            <span style="color:#5EEAD4; font-weight:700;">→ Wachstumsziel: 180–250 T€+ / Jahr</span>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:18px; padding:14px 22px; display:flex; align-items:center; justify-content:space-between; background:rgba(15,26,32,0.75); border-color:rgba(148,163,184,0.28);">
        <span style="font-size:15px; color:#E2E8F0; font-weight:600;">
          <strong style="color:#5EEAD4;">Wichtige Erkenntnis:</strong> Reine Pauschalen (10–20 €) decken nur Kosten (~2 T€). <strong style="color:#FFFFFF;">Der echte Hebel</strong> ist faires Ticketing &amp; automatische Warteliste.
        </span>
        <span style="font-size:13px; font-weight:800; color:#5EEAD4; white-space:nowrap; margin-left:16px;">~5–10 % IT-Kosten</span>
      </div>
    </div>
    <div class="footer-note">
      <span>Konservative Modellrechnung · Basis: echte Zahlen aus sugarpush.dance (Stand 26.12.2026)</span>
      <span>2 / 2</span>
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
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('Rendered', `${name}.png`);
}
await browser.close();
