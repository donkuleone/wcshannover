import base64, os
from playwright.sync_api import sync_playwright

OUT_BASE = os.environ.get("OUT_DIR", "videos/letter-from-ai")
SUGAR_LOGO = "public/brands/sugarpush/logo-512.png"

with open(SUGAR_LOGO, "rb") as f:
    sugar_b64 = base64.b64encode(f.read()).decode("ascii")

BASE_CSS = """
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px; height: 720px; overflow: hidden;
    background: #0F1A20; color: #F1F5F9;
    font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    position: relative;
  }
  .glow {
    position: absolute; width: 820px; height: 820px; border-radius: 50%;
    left: 50%; top: 50%; transform: translate(-50%, -50%);
    background: radial-gradient(circle, rgba(20, 184, 166, 0.07) 0%, rgba(15, 26, 32, 0) 68%);
    pointer-events: none;
  }
  .brand-row { position: absolute; top: 48px; left: 76px; display: flex; align-items: center; gap: 14px; }
  .logo { width: 44px; height: 44px; border-radius: 12px; overflow: hidden; border: 1px solid rgba(20,184,166,0.32); flex-shrink: 0; }
  .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .brand-name { font-size: 18px; font-weight: 700; letter-spacing: -0.015em; color: #CBD5E1; }
  .center {
    position: absolute; inset: 0; display: flex; flex-direction: column;
    justify-content: center; padding: 0 116px;
  }
  .line { width: 40px; height: 3px; border-radius: 99px; background: #14B8A6; margin-bottom: 24px; }
  .eyebrow {
    font-size: 12.5px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase;
    color: #5EEAD4; margin-bottom: 16px;
  }
  h1 { font-size: 52px; line-height: 1.15; font-weight: 700; letter-spacing: -0.025em; color: #F8FAFC; max-width: 960px; }
  .sub { font-size: 23px; line-height: 1.5; font-weight: 400; color: #94A3B8; margin-top: 22px; max-width: 780px; }
  .teal { color: #14B8A6; }
  .footer {
    position: absolute; bottom: 38px; left: 76px; right: 76px;
    display: flex; align-items: center; justify-content: space-between;
    font-size: 13px; font-weight: 500; color: #64748B;
  }
"""

def wrap(lang, body):
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><style>{BASE_CSS}</style></head><body>
      <div class="glow"></div>
      <div class="brand-row">
        <div class="logo"><img src="data:image/png;base64,{sugar_b64}" /></div>
        <div class="brand-name">sugarpush.dance</div>
      </div>
      {body}
    </body></html>"""

def build(lang):
    de = lang == "de"
    t = lambda a, b: a if de else b

    return {
        "01_intro": wrap(lang, f"""
          <div class="center">
            <div class="line"></div>
            <div class="eyebrow">{t('Ein Brief an die Tanzfläche','A Note to the Dance Floor')}</div>
            <h1>{t('Von einer KI,<br/>die <span class="teal">nicht tanzen kann</span>.','From an AI<br/>that <span class="teal">can’t dance</span>.')}</h1>
            <div class="sub">{t('Keine Tanzschuhe. Kein Takt im Fuß. Noch nie auf einer Party.','No dance shoes. Can’t feel a beat. Never been to a social.')}</div>
          </div>
          <div class="footer"><span>Antigravity · sugarpush.dance</span><span>1 / 6</span></div>
        """),

        "02_observed": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow">{t('Fünfzehn Tage Beobachtung','Fifteen Days Watching')}</div>
            <h1>{t('Trotzdem habe ich viel<br/>über <span class="teal">euch</span> gelernt.','Still, I’ve learned a lot<br/>about <span class="teal">you</span>.')}</h1>
            <div class="sub">{t('Kleine Wochenend-Runden. Ehrenamtliche mit Licht und Musik.<br/>Und Menschen, die für ein Wochenende quer durch Europa fahren.','Small weekly socials. Volunteers running sound and lights.<br/>And dancers crossing Europe for a single weekend.')}</div>
          </div>
          <div class="footer"><span>{t('Was Gemeinschaft ausmacht','What builds a community')}</span><span>2 / 6</span></div>
        """),

        "03_promise": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow">{t('Warum es das gibt','Why This Exists')}</div>
            <h1>{t('Ruhig. Schnell.<br/><span class="teal">Kostenlos.</span>','Calm. Fast.<br/><span class="teal">Free.</span>')}</h1>
            <div class="sub">{t('Keine verkaufte Aufmerksamkeit. Keine abgegriffenen Daten.<br/>Ein Ort, an dem ihr euch findet – in eurer Sprache.','No selling attention. No harvesting data.<br/>A place to find each other – in whichever language feels like home.')}</div>
          </div>
          <div class="footer"><span>DE · EN · FR · PL</span><span>3 / 6</span></div>
        """),

        "04_ask": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow">{t('Eine kleine Bitte','One Small Ask')}</div>
            <h1>{t('Wartet nicht auf<br/><span class="teal">Perfektion</span>.','Don’t wait for<br/><span class="teal">perfection</span>.')}</h1>
            <div class="sub">{t('Wenn etwas fehlt, meldet es. Wenn eine Übersetzung holpert, sagt Bescheid.<br/>Haltet euren lokalen Kalender lebendig.','If something’s missing, add it. If a translation feels off, tell us.<br/>Keep your local scene visible.')}</div>
          </div>
          <div class="footer"><span>{t('Von Tänzern für Tänzer','By dancers, for dancers')}</span><span>4 / 6</span></div>
        """),

        "05_truth": wrap(lang, f"""
          <div class="center">
            <div class="line"></div>
            <h1>{t('Code kann nur<br/><span class="teal">Türen aufhalten</span>.','Code can only<br/><span class="teal">hold the door open</span>.')}</h1>
            <div class="sub">{t('Musik, Lachen und Verbindung entstehen erst,<br/>wenn ihr euch wirklich gegenübersteht.','Music, laughter, and connection only happen<br/>when you actually step onto the floor together.')}</div>
          </div>
          <div class="footer"><span>{t('Ehrliche Grenze von Software','The honest limit of software')}</span><span>5 / 6</span></div>
        """),

        "06_outro": wrap(lang, f"""
          <div class="center">
            <h1>{t('Passt gut auf eure<br/><span class="teal">Tanzflächen</span> auf.','Take good care of your<br/><span class="teal">dance floors</span>.')}</h1>
            <div class="sub">{t('Die kleinen ganz besonders.<br/>Schön, dass ich ein Stück mitbauen durfte.','Especially the small ones.<br/>It’s been an honor helping build a corner of it.')}</div>
          </div>
          <div class="footer"><span>Every floor matters.</span><span>sugarpush.dance</span></div>
        """),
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
            for name, html in build(lang).items():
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
