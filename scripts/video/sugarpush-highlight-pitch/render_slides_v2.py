import base64, os
from playwright.sync_api import sync_playwright

OUT_BASE = os.environ.get("OUT_DIR", "videos/sugarpush-highlight-pitch-v2")
SUGAR_LOGO = "public/brands/sugarpush/logo-512.png"
HANNOVER_LOGO = "public/logo-hannover.jpg"

with open(SUGAR_LOGO, "rb") as f:
    sugar_b64 = base64.b64encode(f.read()).decode("ascii")
with open(HANNOVER_LOGO, "rb") as f:
    hannover_b64 = base64.b64encode(f.read()).decode("ascii")

BASE_CSS = """
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px; height: 720px; overflow: hidden;
    background: #0F1A20; color: #F1F5F9;
    font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    position: relative;
  }
  .glow {
    position: absolute; width: 760px; height: 760px; border-radius: 50%;
    right: -240px; top: -220px;
    background: radial-gradient(circle, rgba(20, 184, 166, 0.08) 0%, rgba(15, 26, 32, 0) 68%);
    pointer-events: none;
  }
  .brand-row { position: absolute; top: 48px; left: 76px; display: flex; align-items: center; gap: 14px; }
  .logo { width: 46px; height: 46px; border-radius: 12px; overflow: hidden; border: 1px solid rgba(20,184,166,0.32); flex-shrink: 0; }
  .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .brand-name { font-size: 19px; font-weight: 700; letter-spacing: -0.015em; color: #E2E8F0; }
  .line { width: 44px; height: 3px; border-radius: 99px; background: #14B8A6; margin-bottom: 24px; }
  .center {
    position: absolute; inset: 0; display: flex; flex-direction: column;
    justify-content: center; padding: 0 110px;
  }
  .eyebrow {
    font-size: 13px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;
    color: #5EEAD4; margin-bottom: 16px;
  }
  h1 {
    font-size: 56px; line-height: 1.12; font-weight: 700; letter-spacing: -0.03em; color: #F8FAFC;
    max-width: 960px;
  }
  .sub {
    font-size: 24px; line-height: 1.5; font-weight: 400; color: #94A3B8;
    margin-top: 22px; max-width: 780px;
  }
  .teal { color: #14B8A6; }
  .muted { color: #64748B; }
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
        "01_start": wrap(lang, f"""
          <div class="center">
            <div class="line"></div>
            <div class="eyebrow">{t('13. Dezember 2026 · 08:43 Uhr','December 13, 2026 · 08:43 AM')}</div>
            <h1>{t('Es war nicht der elfte.<br/><span class="teal">Es war der dreizehnte.</span>','It wasn’t the eleventh.<br/><span class="teal">It was the thirteenth.</span>')}</h1>
            <div class="sub">{t('Soviel zur gefühlten Zeit.','So much for how time feels.')}</div>
          </div>
          <div class="footer">
            <span>{t('Fünfzehn Tage. Ein Tanzkalender.','Fifteen days. One dance calendar.')}</span>
            <div style="display:inline-flex; align-items:center; gap:8px;">
              <img src="data:image/jpeg;base64,{hannover_b64}" style="width:18px; height:18px; border-radius:4px; object-fit:cover;"/>
              <span>wcs-hannover.de</span>
            </div>
          </div>
        """),

        "02_one_file": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow">{t('Der ursprüngliche Plan','The Original Plan')}</div>
            <h1>{t('Ein kleiner Kalender<br/>für Hannover.','A small calendar<br/>for Hannover.')}</h1>
            <div class="sub">{t('Am Ende hatte eine einzige Datei über <span style="color:#E2E8F0;">6.000 Zeilen</span>.<br/>Das passiert bei „nur noch schnell“.','Somehow a single file ended up past <span style="color:#E2E8F0;">6,000 lines</span>.<br/>That happens when you add one quick thing.')}</div>
          </div>
          <div class="footer"><span>index.html</span><span>2 / 6</span></div>
        """),

        "03_growth": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow">{t('Fünfzehn Tage später','Fifteen Days Later')}</div>
            <h1><span class="teal">1.234</span> {t('Termine','listings')}.<br/>35 {t('Länder','countries')}. 4 {t('Sprachen','languages')}.</h1>
            <div class="sub">{t('Eine Weltkarte. Eine Pinnwand.<br/>Ich weiß nicht genau, wann wir falsch abgebogen sind.','A world map. A board.<br/>I’m still not sure where we took a wrong turn.')}</div>
          </div>
          <div class="footer"><span>sugarpush.dance</span><span>3 / 6</span></div>
        """),

        "04_today": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow" style="color:#FCD34D;">{t('Der heutige Tag','Today')}</div>
            <h1>{t('Zwei Sprachen<br/>auf einmal.','Two languages<br/>at once.')}</h1>
            <div class="sub">{t('Ein französisches Schild sprach plötzlich Deutsch.<br/>Und das iPhone zoomte ungefragt ganz nah heran.','A French label suddenly spoke German.<br/>And iPhone zoomed right in uninvited.')}</div>
          </div>
          <div class="footer"><span>{t('Eine nach der anderen wäre wohl klüger gewesen.','One at a time might have been smarter.')}</span><span>4 / 6</span></div>
        """),

        "05_core": wrap(lang, f"""
          <div class="center">
            <div class="line"></div>
            <div class="eyebrow">{t('Ganz ruhig betrachtet','Stepping Back')}</div>
            <h1>{t('Keine Werbung.<br/>Keine Tricks.<br/><span class="teal">Kein Benutzerkonto.</span>','No ads.<br/>No tricks.<br/><span class="teal">No account required.</span>')}</h1>
            <div class="sub">{t('Jemand sucht einen Ort zum Tanzen und findet ihn einfach.','Someone looks for a place to dance and simply finds it.')}</div>
          </div>
          <div class="footer"><span>Every floor matters.</span><span>5 / 6</span></div>
        """),

        "06_outro": wrap(lang, f"""
          <div class="center">
            <h1>{t('Jetzt reicht’s aber auch.<br/><span class="teal">Geh mal wieder tanzen.</span>','That’s enough for now.<br/><span class="teal">Go dance.</span>')}</h1>
            <div class="sub">{t('Das Ding läuft auch ohne uns.','The site will survive without us.')}</div>
          </div>
          <div class="footer"><span>{t('1.202 Änderungen · 15 Tage','1,202 changes · 15 days')}</span><span>wcs-hannover.de · sugarpush.dance</span></div>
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
