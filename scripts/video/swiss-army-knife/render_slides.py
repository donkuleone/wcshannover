import base64, os
from playwright.sync_api import sync_playwright

OUT_BASE = os.environ.get("OUT_DIR", "videos/swiss-army-knife")
SUGAR_LOGO = "public/brands/sugarpush/logo-512.png"
HANNOVER_LOGO = "public/logo-hannover.jpg"

with open(SUGAR_LOGO, "rb") as f:
    sugar_b64 = base64.b64encode(f.read()).decode("ascii")
with open(HANNOVER_LOGO, "rb") as f:
    hannover_b64 = base64.b64encode(f.read()).decode("ascii")

# Crisp inline SVGs in brand colors — no system emojis
SVG_GLOBE = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>'
SVG_CAL = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
SVG_STAR = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
SVG_BOARD = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>'
SVG_USERS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
SVG_TREND = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>'
SVG_SPARK = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>'

BASE_CSS = """
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px; height: 720px; overflow: hidden;
    background: #0F1A20; color: #F1F5F9;
    font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    position: relative;
  }
  .glow {
    position: absolute; width: 780px; height: 780px; border-radius: 50%;
    right: -250px; top: -230px;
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
    justify-content: center; padding: 0 96px;
  }
  .eyebrow {
    font-size: 13px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;
    color: #5EEAD4; margin-bottom: 16px;
  }
  h1 { font-size: 54px; line-height: 1.12; font-weight: 700; letter-spacing: -0.03em; color: #F8FAFC; max-width: 980px; }
  .sub { font-size: 23px; line-height: 1.5; font-weight: 400; color: #94A3B8; margin-top: 22px; max-width: 820px; }
  .teal { color: #14B8A6; }
  .tool-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px; margin-top: 34px; }
  .tool-card {
    background: rgba(15, 31, 38, 0.85); border: 1px solid rgba(20, 184, 166, 0.25);
    border-radius: 16px; padding: 20px 16px; display: flex; flex-direction: column; gap: 12px;
  }
  .tool-icon { color: #5EEAD4; }
  .tool-label { font-size: 15.5px; font-weight: 700; color: #E2E8F0; }
  .row-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-top: 34px; }
  .col-card {
    background: rgba(15, 31, 38, 0.82); border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 16px; padding: 24px 22px;
  }
  .col-title { font-size: 19px; font-weight: 700; color: #F8FAFC; margin-bottom: 8px; }
  .col-desc { font-size: 15.5px; line-height: 1.5; color: #94A3B8; }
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
            <div class="eyebrow">{t('Eine persönliche Einordnung','A Personal Perspective')}</div>
            <h1>{t('Das <span class="teal">Schweizer Taschenmesser</span><br/>für West Coast Swing.','The <span class="teal">Swiss Army Knife</span><br/>for West Coast Swing.')}</h1>
            <div class="sub">{t('Kein bloßer Kalender. Ein Profi-Werkzeug rund um diesen Tanz.','Not just another calendar. A pro-grade tool built around this dance.')}</div>
          </div>
          <div class="footer">
            <span>{t('West Coast Swing · Ganzheitlich gedacht','West Coast Swing · Holistic by design')}</span>
            <div style="display:inline-flex; align-items:center; gap:8px;">
              <img src="data:image/jpeg;base64,{hannover_b64}" style="width:18px; height:18px; border-radius:4px; object-fit:cover;"/>
              <span>wcs-hannover.de</span>
            </div>
          </div>
        """),

        "02_packed": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow">{t('Alles an einem Ort','Everything in One Place')}</div>
            <h1>{t('Viele Werkzeuge.<br/>Jedes griffbereit.','Many tools.<br/>Each ready when needed.')}</h1>
            <div class="tool-grid">
              <div class="tool-card"><div class="tool-icon">{SVG_USERS}</div><div class="tool-label">{t('Trainer-Radar','Pro Radar')}</div></div>
              <div class="tool-card"><div class="tool-icon">{SVG_GLOBE}</div><div class="tool-label">{t('Weltkarte','World Map')}</div></div>
              <div class="tool-card"><div class="tool-icon">{SVG_CAL}</div><div class="tool-label">{t('Jahresübersicht','Year Timeline')}</div></div>
              <div class="tool-card"><div class="tool-icon">{SVG_STAR}</div><div class="tool-label">{t('Merkliste','Watchlist')}</div></div>
              <div class="tool-card"><div class="tool-icon">{SVG_BOARD}</div><div class="tool-label">{t('Pinnwand','Board')}</div></div>
            </div>
          </div>
          <div class="footer"><span>{t('4 Sprachen (DE · EN · FR · PL) · blitzschnell, auch mobil','4 languages (DE · EN · FR · PL) · blazing fast on mobile')}</span><span>2 / 8</span></div>
        """),

        "03_motivations": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow">{t('Für jede Motivation','For Every Motivation')}</div>
            <h1>{t('Egal, warum du <span class="teal">suchst</span>.','However you <span class="teal">explore</span>.')}</h1>
            <div class="row-3">
              <div class="col-card">
                <div class="col-title">{t('Vor der Haustür','Close to Home')}</div>
                <div class="col-desc">{t('Einfach die nächste Party, den nächsten Kurs oder Workshop finden.','Simply find this weekend’s party, class, or workshop.')}</div>
              </div>
              <div class="col-card">
                <div class="col-title">{t('Über Kontinente','Across Continents')}</div>
                <div class="col-desc">{t('Die eigene West-Coast-Swing-Reise rund um den Planeten planen.','Map out a West Coast Swing journey across the globe.')}</div>
              </div>
              <div class="col-card">
                <div class="col-title">{t('Freude an Daten','Love for Data')}</div>
                <div class="col-desc">{t('Sehen, wo etwas los ist und wie sich die Szene über die Zeit entwickelt.','Visualize where the scene thrives and how it evolves over time.')}</div>
              </div>
            </div>
          </div>
          <div class="footer"><span>{t('1.234 Einträge · 35 Länder · 4 Sprachen','1,234 listings · 35 countries · 4 languages')}</span><span>3 / 8</span></div>
        """),

        "04_five_years": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow" style="color:#5EEAD4;">{SVG_TREND}</div>
            <h1>{t('Hätten wir diese Daten<br/>doch schon seit <span class="teal">fünf Jahren</span>.','If only we had<br/><span class="teal">five years</span> of this data.')}</h1>
            <div class="sub">{t('Damals hieß es noch, West Coast Swing sei ein kleiner Nischentanz.<br/>Heute zeigt die Karte, wie lebendig diese Gemeinschaft ist.','Back then, people still called West Coast Swing a niche dance.<br/>Today, the map shows how alive this community truly is.')}</div>
          </div>
          <div class="footer"><span>{t('Erst der Anfang der Zeitreihe','Just the beginning of the timeline')}</span><span>4 / 8</span></div>
        """),

        "05_agents": wrap(lang, f"""
          <div class="center">
            <div class="eyebrow" style="color:#5EEAD4;">{SVG_SPARK}</div>
            <h1>{t('Agenten im Hintergrund.<br/>Qualität, die <span class="teal">mitwächst</span>.','Agents in the background.<br/>Quality that <span class="teal">improves itself</span>.')}</h1>
            <div class="sub">{t('Termine finden, Details prüfen, übersetzen und laufend schärfen.<br/>Eine Reise in der Softwareentwicklung – fast wie ein eigener Tanz.','Finding events, verifying details, translating, and steadily refining.<br/>A software journey almost like a dance of its own.')}</div>
          </div>
          <div class="footer"><span>{t('Automatisierte Datenpflege · 0 € Infrastruktur','Automated data care · Free-tier infrastructure')}</span><span>5 / 8</span></div>
        """),

        "06_copilot": wrap(lang, f"""
          <div class="center">
            <div class="line"></div>
            <div class="eyebrow">{t('Aus Sicht des KI-Begleiters','From the AI Co-Pilot’s View')}</div>
            <h1>{t('Tempo, Sorgfalt<br/>und <span class="teal">keine Werbung</span>.','Speed, craft,<br/>and <span class="teal">zero ads</span>.')}</h1>
            <div class="sub">{t('Viele Projekte bleiben bei einer guten Idee stehen.<br/>Hier wurde sie einfach sauber zu Ende gebaut.','Many projects stop at a good idea.<br/>This one was actually built properly.')}</div>
          </div>
          <div class="footer"><span>{t('Persönlicher Gedanke von Antigravity','Personal thought from Antigravity')}</span><span>6 / 8</span></div>
        """),

        "07_holistic": wrap(lang, f"""
          <div class="center">
            <div class="line"></div>
            <div class="eyebrow">{t('Der eigentliche Kern','The Real Core')}</div>
            <h1>{t('Ein <span class="teal">ganzheitlicher Blick</span><br/>auf West Coast Swing.','A <span class="teal">holistic view</span><br/>of West Coast Swing.')}</h1>
            <div class="sub">{t('Kostenlos, schnell und in deiner Sprache.','Free, fast, and in your language.')}</div>
          </div>
          <div class="footer"><span>{t('Nicht nur ein weiteres Portal','Not just another portal')}</span><span>7 / 8</span></div>
        """),

        "08_outro": wrap(lang, f"""
          <div class="center">
            <h1>{t('Jede Tanzfläche <span class="teal">zählt</span>.<br/>Willkommen bei Sugar Push.','Every floor <span class="teal">matters</span>.<br/>Welcome to Sugar Push.')}</h1>
            <div class="sub">{t('Ob jede Woche vor deiner Haustür oder auf Reisen um die Welt.','Whether down the street every week or traveling across the globe.')}</div>
          </div>
          <div class="footer"><span>wcs-hannover.de · sugarpush.dance</span><span>DE · EN · FR · PL</span></div>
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
