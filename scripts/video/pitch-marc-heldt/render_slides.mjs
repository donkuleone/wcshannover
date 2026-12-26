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
    position: absolute; top: 52px; left: 72px; display: flex; align-items: center; gap: 20px;
  }
  .logo {
    width: 68px; height: 68px; border-radius: 17px; overflow: hidden;
    box-shadow: 0 8px 30px rgba(0,0,0,0.45);
    border: 1px solid rgba(20,184,166,0.3);
  }
  .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .brand-name { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; color: #FFFFFF; }
  .brand-claim { font-size: 15px; font-weight: 500; color: #94A3B8; margin-top: 3px; }
  .accent-bar { width: 88px; height: 7px; border-radius: 99px; background: #14B8A6; margin-bottom: 22px; }
  .pill {
    display: inline-flex; align-items: center; padding: 8px 17px; border-radius: 999px;
    border: 1.5px solid rgba(20,184,166,0.48); background: rgba(20,184,166,0.12);
    color: #E2E8F0; font-size: 14px; font-weight: 700;
  }
  .tag-badge {
    display: inline-flex; align-items: center; padding: 5px 13px; border-radius: 999px;
    background: rgba(20,184,166,0.18); border: 1px solid rgba(20,184,166,0.45);
    color: #5EEAD4; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
  }
  .card {
    background: rgba(15, 31, 38, 0.86);
    border: 1.5px solid rgba(20, 184, 166, 0.32);
    border-radius: 22px;
    padding: 26px 28px;
    box-shadow: 0 20px 50px rgba(0,0,0,0.38);
  }
  .footer-note {
    position: absolute; bottom: 44px; left: 72px; font-size: 16px; font-weight: 600; color: #94A3B8;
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
  intro: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:198px; left:72px; width:690px;">
      <div class="accent-bar"></div>
      <span class="tag-badge" style="margin-bottom:18px;">Persönlich für Marc Heldt</span>
      <h1 style="font-size:56px; line-height:1.05; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF; margin-top:8px;">
        Gemeinsam<br/>WCS weiterdenken
      </h1>
      <p style="font-size:26px; line-height:1.35; font-weight:600; color:#E2E8F0; margin-top:20px;">
        Plattform · Live-Zahlen · Partnerschaft.<br/>
        <span style="color:#14B8A6;">Eine Chance für Deutschland, DACH &amp; Europa.</span>
      </p>
      <div style="display:flex; flex-wrap:wrap; gap:11px; margin-top:30px;">
        <span class="pill">831 aktive Events</span>
        <span class="pill">34 Länder</span>
        <span class="pill">Ausblick &amp; Ideen</span>
      </div>
    </div>
    <div class="card" style="position:absolute; top:198px; right:72px; width:388px;">
      <div style="font-size:13px; font-weight:800; color:#5EEAD4; text-transform:uppercase; letter-spacing:0.08em; margin-bottom:14px;">Heute im Video</div>
      <div style="display:flex; flex-direction:column; gap:12px; font-size:15px; font-weight:600; color:#E2E8F0;">
        <div style="background:rgba(255,255,255,0.05); padding:12px 15px; border-radius:12px; border-left:3px solid #14B8A6;">1 · Deine Spuren in den Daten</div>
        <div style="background:rgba(255,255,255,0.05); padding:12px 15px; border-radius:12px; border-left:3px solid #14B8A6;">2 · Live-Demo: Sugar Push heute</div>
        <div style="background:rgba(255,255,255,0.05); padding:12px 15px; border-radius:12px; border-left:3px solid #A78BFA;">3 · Ausblick: Kommerzialisierung</div>
        <div style="background:rgba(20,184,166,0.16); padding:12px 15px; border-radius:12px; border:1px solid rgba(20,184,166,0.4); color:#FFFFFF;">4 · Nächster Schritt im neuen Jahr</div>
      </div>
    </div>
    <div class="footer-note">Von Tänzern für Tänzer · Persönliche Vorschau</div>
  </body></html>`,

  slide_marc: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:165px; left:72px; right:72px;">
      <span class="tag-badge">Warum genau du, Marc?</span>
      <h1 style="font-size:46px; font-weight:800; letter-spacing:-0.03em; margin-top:14px; color:#FFFFFF;">
        Ein Pionier für <span style="color:#14B8A6;">Deutschland &amp; DACH</span>
      </h1>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-top:36px;">
        <div class="card">
          <div style="font-size:38px; font-weight:800; color:#14B8A6;">Seit 2010</div>
          <div style="font-size:20px; font-weight:700; color:#FFFFFF; margin-top:8px;">Aufbau &amp; Ausbildung</div>
          <p style="font-size:16px; color:#CBD5E1; margin-top:10px; line-height:1.45;">
            Einer der ersten Europäer mit GSDTA- &amp; Global-PDIA-Master-Zertifizierung. Bildet im Auftrag des ADTV &amp; TNW neue WCS-Lehrende aus.
          </p>
        </div>
        <div class="card">
          <div style="font-size:38px; font-weight:800; color:#5EEAD4;">US Open 2023</div>
          <div style="font-size:20px; font-weight:700; color:#FFFFFF; margin-top:8px;">Weltspitze &amp; Vorbild</div>
          <p style="font-size:16px; color:#CBD5E1; margin-top:10px; line-height:1.45;">
            US Open Champion (Masters Routine), WSDC All-Star, international gefragter Judge &amp; Coach auf den größten Bühnen Europas.
          </p>
        </div>
        <div class="card" style="grid-column:span 2; display:flex; align-items:center; justify-content:space-between; background:rgba(20,184,166,0.12); border-color:rgba(20,184,166,0.5);">
          <div>
            <div style="font-size:22px; font-weight:800; color:#FFFFFF;">D-TOWNSWING · OsterSwingDing · Workshopfestival Düsseldorf</div>
            <div style="font-size:16px; color:#5EEAD4; margin-top:6px;">Vom Club-Abend bis zum internationalen WSDC-Festival – tief vernetzt in der gesamten Szene.</div>
          </div>
          <div style="font-size:32px; font-weight:800; color:#FFFFFF; background:rgba(15,26,32,0.7); padding:14px 22px; border-radius:16px; border:1px solid rgba(20,184,166,0.4);">
            300 Events in DE
          </div>
        </div>
      </div>
    </div>
    <div class="footer-note">Quelle: marcheldt.com · wcsacademy.de · sugarpush.dance Live-Daten</div>
  </body></html>`,

  slide_biz1: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:160px; left:72px; right:72px;">
      <span class="tag-badge">Ausblick &amp; Ideensammlung · Noch offen für das neue Jahr</span>
      <h1 style="font-size:44px; font-weight:800; letter-spacing:-0.03em; margin-top:14px; color:#FFFFFF;">
        Wie lässt sich <span style="color:#14B8A6;">Sugar Push</span> fair tragen?
      </h1>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:26px; margin-top:36px;">
        <div class="card">
          <div style="font-size:13px; font-weight:800; color:#5EEAD4; text-transform:uppercase; letter-spacing:0.08em;">Idee 1</div>
          <div style="font-size:26px; font-weight:800; color:#FFFFFF; margin-top:10px;">Ticketverkauf &amp; Beteiligung</div>
          <p style="font-size:17px; color:#CBD5E1; margin-top:14px; line-height:1.5;">
            Optionale Ticket-Abwicklung direkt über Sugar Push – oder eine kleine, transparente Beteiligung pro verkauftem Ticket.
          </p>
        </div>
        <div class="card" style="border-color:rgba(167,139,250,0.45);">
          <div style="font-size:13px; font-weight:800; color:#C4B5FD; text-transform:uppercase; letter-spacing:0.08em;">Idee 2 · Direkt ab Pinnwand</div>
          <div style="font-size:26px; font-weight:800; color:#FFFFFF; margin-top:10px;">Automatische Wartelisten</div>
          <p style="font-size:17px; color:#CBD5E1; margin-top:14px; line-height:1.5;">
            Heute: Einigung auf dem Board, danach noch E-Mail-Pingpong zur Umschreibung.<br/><br/>
            <strong style="color:#5EEAD4;">Vision:</strong> Wartelisten bauen sich automatisch auf &amp; wieder ab – weniger Aufwand für Veranstalter.
          </p>
        </div>
      </div>
    </div>
    <div class="footer-note">Bewusst als Diskussionsgrundlage – gemeinsam im neuen Jahr weiterdenken</div>
  </body></html>`,

  slide_biz2: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    ${header}
    <div style="position:absolute; top:160px; left:72px; right:72px;">
      <span class="tag-badge">Idee 3 · Ausblick</span>
      <h1 style="font-size:44px; font-weight:800; letter-spacing:-0.03em; margin-top:14px; color:#FFFFFF;">
        Mehr Entlastung = <span style="color:#14B8A6;">Faires Veranstalter-Modell</span>
      </h1>
      <div style="display:grid; grid-template-columns:1.25fr 1fr; gap:28px; margin-top:36px; align-items:stretch;">
        <div class="card" style="display:flex; flex-direction:column; gap:14px; justify-content:center;">
          <div style="font-size:19px; font-weight:700; color:#FFFFFF;">✓ Event-Verwaltung &amp; Live-Änderungen</div>
          <div style="font-size:19px; font-weight:700; color:#FFFFFF;">✓ Automatische Warteliste &amp; Umschreibung</div>
          <div style="font-size:19px; font-weight:700; color:#FFFFFF;">✓ Rollen-Balance &amp; Ein-Klick-Website-Embed</div>
          <div style="font-size:19px; font-weight:700; color:#FFFFFF;">✓ Ticket-Check-in &amp; saubere Übersicht</div>
        </div>
        <div class="card" style="background:rgba(20,184,166,0.14); border:2px solid #14B8A6; display:flex; flex-direction:column; justify-content:center; align-items:center; text-align:center;">
          <div style="font-size:14px; font-weight:800; color:#5EEAD4; text-transform:uppercase; letter-spacing:0.08em;">Preisidee (Beispiel)</div>
          <div style="font-size:64px; font-weight:800; color:#FFFFFF; margin-top:8px; letter-spacing:-0.03em;">10–20 €</div>
          <div style="font-size:19px; font-weight:700; color:#E2E8F0; margin-top:4px;">pro größerem Event</div>
          <div style="font-size:15px; color:#CBD5E1; margin-top:16px; line-height:1.45;">
            Keine Knebelverträge · Transparent<br/>Alles noch offen &amp; gemeinsam formbar
          </div>
        </div>
      </div>
    </div>
    <div class="footer-note">Ideensammlung – Basis für unser Gespräch im neuen Jahr</div>
  </body></html>`,

  outro: `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    <div class="bg-circles"><div class="c1"></div><div class="c2"></div></div>
    <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:60px;">
      <div class="logo" style="width:104px; height:104px; border-radius:26px; margin-bottom:28px;">
        <img src="data:image/png;base64,${logoB64}" />
      </div>
      <span class="tag-badge" style="margin-bottom:18px;">Nächster Schritt</span>
      <h1 style="font-size:48px; font-weight:800; letter-spacing:-0.03em; color:#FFFFFF;">Lass uns im neuen Jahr sprechen, Marc!</h1>
      <p style="font-size:24px; font-weight:500; color:#5EEAD4; margin-top:16px;">
        Deine Erfahrung + dein Netzwerk + sugarpush.dance
      </p>
      <div style="display:flex; gap:14px; margin-top:34px;">
        <span class="pill">Partnerschaft</span>
        <span class="pill">Beteiligung</span>
        <span class="pill">Gemeinsam wachsen</span>
      </div>
      <p style="font-size:16px; color:#94A3B8; margin-top:42px;">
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
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('Rendered', `${name}.png`);
}
await browser.close();
