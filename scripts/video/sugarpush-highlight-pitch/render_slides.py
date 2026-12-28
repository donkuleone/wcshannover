import base64, os
from playwright.sync_api import sync_playwright

OUT_BASE = os.environ.get("OUT_DIR", "videos/sugarpush-highlight-pitch")
SUGAR_LOGO = "public/brands/sugarpush/logo-512.png"
HANNOVER_LOGO = "public/logo-hannover.jpg"

with open(SUGAR_LOGO, "rb") as f:
    sugar_b64 = base64.b64encode(f.read()).decode("ascii")
with open(HANNOVER_LOGO, "rb") as f:
    hannover_b64 = base64.b64encode(f.read()).decode("ascii")

# Brand-colored inline SVGs — no system emojis!
SVG_CAL = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
SVG_FILE = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></svg>'
SVG_MUSIC = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>'
SVG_SPARK = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>'
SVG_ZOOM = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>'
SVG_HEART = '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>'
SVG_COFFEE = '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>'

BASE_CSS = """
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1280px; height: 720px; overflow: hidden;
    background: #0F1A20; color: #F8FAFC;
    font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    position: relative;
  }
  .bg-circles { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .c1 { position: absolute; width: 920px; height: 920px; border-radius: 50%; right: -160px; top: -210px; border: 130px solid rgba(20, 184, 166, 0.08); }
  .c2 { position: absolute; width: 640px; height: 640px; border-radius: 50%; left: -180px; bottom: -230px; background: radial-gradient(circle, rgba(20, 184, 166, 0.13) 0%, rgba(15, 26, 32, 0) 70%); }
  .brand-row { position: absolute; top: 42px; left: 68px; display: flex; align-items: center; gap: 16px; }
  .logo { width: 54px; height: 54px; border-radius: 14px; overflow: hidden; box-shadow: 0 8px 30px rgba(0,0,0,0.45); border: 1px solid rgba(20,184,166,0.35); flex-shrink: 0; }
  .logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .brand-name { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; color: #FFFFFF; }
  .brand-claim { font-size: 13.5px; font-weight: 500; color: #94A3B8; margin-top: 2px; }
  .accent-bar { width: 88px; height: 7px; border-radius: 99px; background: #14B8A6; margin-bottom: 16px; }
  .tag-badge { display: inline-flex; align-items: center; gap: 7px; padding: 6px 14px; border-radius: 999px; background: rgba(20,184,166,0.18); border: 1px solid rgba(20,184,166,0.45); color: #5EEAD4; font-size: 11.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
  .pill { display: inline-flex; align-items: center; padding: 8px 16px; border-radius: 999px; border: 1.5px solid rgba(20,184,166,0.48); background: rgba(20,184,166,0.12); color: #E2E8F0; font-size: 14px; font-weight: 700; }
  .card { background: rgba(15, 31, 38, 0.90); border: 1.5px solid rgba(20, 184, 166, 0.30); border-radius: 22px; padding: 28px 34px; box-shadow: 0 22px 48px rgba(0,0,0,0.4); }
  .icon-hero { width: 72px; height: 72px; border-radius: 20px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 20px; }
  .footer-note { position: absolute; bottom: 30px; left: 68px; right: 68px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 600; color: #94A3B8; }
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

def build(lang):
    de = lang == "de"
    t = lambda a, b: a if de else b

    return {
        "01_intro": wrap(lang, f"""
          <div style="position:absolute; top:165px; left:68px; right:68px; display:grid; grid-template-columns:1.2fr 0.8fr; gap:36px; align-items:center;">
            <div>
              <div class="accent-bar"></div>
              <span class="tag-badge">{t('90-Sekunden-Highlight · Von deinem KI-Co-Piloten','90-Second Highlight · From Your AI Co-Pilot')}</span>
              <h1 style="font-size:56px; line-height:1.05; font-weight:800; letter-spacing:-0.03em; margin-top:16px;">
                {t('Apropos <span style="color:#F59E0B;">11. Dezember</span>…','About <span style="color:#F59E0B;">Dec 11</span>…')}<br/>
                <span style="color:#14B8A6;">Nice try!</span>
              </h1>
              <p style="font-size:22px; line-height:1.4; font-weight:600; color:#CBD5E1; margin-top:18px;">
                {t('15 Tage Sugar Push in 90 Sekunden.<br/>Mit Augenzwinkern – und ohne Muskelkater.','15 days of Sugar Push in 90 seconds.<br/>With a wink – and zero sore knees.')}
              </p>
              <div style="display:flex; gap:10px; margin-top:24px;">
                <span class="pill">DE · EN · PL · FR</span>
                <span class="pill">1.202 Commits</span>
              </div>
            </div>
            <div class="card" style="text-align:center; padding:34px 28px; border-color:rgba(245,158,11,0.45); background:rgba(245,158,11,0.06);">
              <div class="icon-hero" style="background:rgba(245,158,11,0.18); color:#FCD34D;">{SVG_CAL}</div>
              <div style="font-size:13px; font-weight:800; color:#FCD34D; text-transform:uppercase; letter-spacing:0.08em;">{t('Faktencheck','Fact Check')}</div>
              <div style="font-size:38px; font-weight:800; color:#FFFFFF; margin-top:8px;">13.12.2026</div>
              <div style="font-size:16px; color:#CBD5E1; margin-top:6px;">08:43 {t('Uhr · Erster Commit','CET · First Commit')}</div>
              <div style="margin-top:18px; font-size:13px; color:#94A3B8; text-decoration:line-through;">11.12.2026</div>
            </div>
          </div>
          <div class="footer-note">
            <span>{t('Anekdotischer Rückblick · Broadcast-Audio','Anecdotal Recap · Broadcast Audio')}</span>
            <div style="display:inline-flex; align-items:center; gap:9px; background:rgba(244,63,94,0.10); border:1px solid rgba(244,63,94,0.35); padding:5px 12px 5px 6px; border-radius:999px;">
              <img src="data:image/jpeg;base64,{hannover_b64}" style="width:22px; height:22px; border-radius:6px; object-fit:cover;"/>
              <span style="color:#FECDD3; font-size:12px; font-weight:700;">wcs-hannover.de</span>
            </div>
          </div>
        """),

        "02_one_file": wrap(lang, f"""
          <div style="position:absolute; top:175px; left:68px; right:68px; text-align:center;">
            <div class="icon-hero" style="background:rgba(244,63,94,0.16); color:#FB7185;">{SVG_FILE}</div>
            <h1 style="font-size:52px; font-weight:800; letter-spacing:-0.03em;">
              {t('Eine einzige ','One single ')}<span style="color:#FB7185;">index.html</span>
            </h1>
            <div style="font-size:96px; font-weight:800; color:#5EEAD4; letter-spacing:-0.04em; margin-top:8px;">6.360</div>
            <p style="font-size:24px; font-weight:600; color:#CBD5E1; margin-top:4px;">
              {t('Zeilen lang. Manche schreiben Tagebuch – wir haben ihr beim Wachsen zugeschaut.','Lines long. Some keep a diary – we just watched ours stretch.')}
            </p>
          </div>
          <div class="footer-note"><span>{t('Tag 1 · Die gute alte Ein-Datei-Ära','Day 1 · The good old single-file era')}</span><span>2 / 7</span></div>
        """),

        "03_lead_follow": wrap(lang, f"""
          <div style="position:absolute; top:165px; left:68px; right:68px;">
            <span class="tag-badge">{t('Verbindung &amp; Timing','Connection &amp; Timing')}</span>
            <h1 style="font-size:50px; font-weight:800; letter-spacing:-0.03em; margin-top:14px;">
              {t('Wer <span style="color:#14B8A6;">führt</span> eigentlich wen?','Who’s really <span style="color:#14B8A6;">leading</span> whom?')}
            </h1>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-top:34px;">
              <div class="card">
                <div class="icon-hero" style="width:56px; height:56px; border-radius:16px; background:rgba(56,189,248,0.16); color:#38BDF8;">{SVG_MUSIC}</div>
                <div style="font-size:22px; font-weight:800; color:#FFFFFF;">{t('Du gibst den Impuls','You give the cue')}</div>
                <div style="font-size:17px; color:#CBD5E1; margin-top:8px; line-height:1.45;">{t('„Wäre doch cool, wenn…“ — und schon ist der Grundschritt losgetreten.','“Wouldn’t it be cool if…” — and the basic step is already rolling.')}</div>
              </div>
              <div class="card" style="border-color:rgba(20,184,166,0.5);">
                <div class="icon-hero" style="width:56px; height:56px; border-radius:16px; background:rgba(20,184,166,0.20); color:#5EEAD4;">{SVG_SPARK}</div>
                <div style="font-size:22px; font-weight:800; color:#FFFFFF;">{t('Ich nehme Schwung','I take the momentum')}</div>
                <div style="font-size:17px; color:#CBD5E1; margin-top:8px; line-height:1.45;">{t('Und manchmal landen wir beide elegant auf einem ganz neuen Parkett.','And somehow we keep landing gracefully on a brand-new floor.')}</div>
              </div>
            </div>
          </div>
          <div class="footer-note"><span>{t('Gute Connection · Ohne auf die Füße zu treten','Good connection · Minimal stepping on toes')}</span><span>3 / 7</span></div>
        """),

        "04_matchmaker": wrap(lang, f"""
          <div style="position:absolute; top:165px; left:68px; right:68px; text-align:center;">
            <span class="tag-badge">{t('Achtung, Nebeneffekt!','Warning: Side Effect!')}</span>
            <h1 style="font-size:50px; font-weight:800; letter-spacing:-0.03em; margin-top:16px;">
              {t('Wer ein <span style="color:#14B8A6;">Social</span> sucht…','Come for a <span style="color:#14B8A6;">social</span>…')}
            </h1>
            <p style="font-size:26px; font-weight:600; color:#E2E8F0; margin-top:14px;">
              {t('…findet vielleicht gleich den passenden Anschluss.','…you might just leave with a match.')}
            </p>
            <div style="display:flex; justify-content:center; gap:14px; margin-top:34px; flex-wrap:wrap;">
              <span class="pill" style="font-size:18px; padding:12px 22px;">1.234 {t('Termine','Listings')}</span>
              <span class="pill" style="font-size:18px; padding:12px 22px;">35 {t('Länder','Countries')}</span>
              <span class="pill" style="font-size:18px; padding:12px 22px; border-color:rgba(167,139,250,0.55); background:rgba(167,139,250,0.14); color:#DDD6FE;">Playful Coaster</span>
              <span class="pill" style="font-size:18px; padding:12px 22px;">DE · EN · FR · PL</span>
            </div>
          </div>
          <div class="footer-note"><span>{t('Ticket-Weitergabe, Partner-Suche &amp; ein kleines Augenzwinkern','Ticket swaps, pair-ups &amp; a subtle wink')}</span><span>4 / 7</span></div>
        """),

        "05_safari_zoom": wrap(lang, f"""
          <div style="position:absolute; top:165px; left:68px; right:68px;">
            <span class="tag-badge" style="background:rgba(245,158,11,0.16); border-color:rgba(245,158,11,0.48); color:#FCD34D;">{t('Tag 15 · Zu enger Slot','Day 15 · Tight Slot')}</span>
            <h1 style="font-size:48px; font-weight:800; letter-spacing:-0.03em; margin-top:14px;">
              {t('Ungefragt <span style="color:#F59E0B;">näher rangezoomt</span>','Zoomed in <span style="color:#F59E0B;">uninvited</span>')}
            </h1>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-top:32px;">
              <div class="card" style="border-color:rgba(245,158,11,0.4);">
                <div style="font-size:20px; font-weight:800; color:#FCD34D;">{t('FR-Badge mit Dialekt','FR Badge with an Accent')}</div>
                <div style="font-size:17px; color:#CBD5E1; margin-top:10px; line-height:1.45;">{t('Zwei neue Sprachen gleichzeitig — plötzlich sprach ein französisches Badge noch Deutsch.','Two new languages at once — suddenly a French badge kept speaking German.')}</div>
              </div>
              <div class="card" style="border-color:rgba(245,158,11,0.4); display:flex; gap:18px; align-items:center;">
                <div class="icon-hero" style="margin:0; background:rgba(245,158,11,0.16); color:#FCD34D; flex-shrink:0;">{SVG_ZOOM}</div>
                <div>
                  <div style="font-size:20px; font-weight:800; color:#FFFFFF;">iOS Safari</div>
                  <div style="font-size:16px; color:#CBD5E1; margin-top:6px;">{t('„So viel Nähe wollten wir beim Tippen gar nicht!“','“We didn’t ask to get quite that close while typing!”')}</div>
                </div>
              </div>
            </div>
          </div>
          <div class="footer-note"><span>{t('Humor hilft bei Regressionen','Humor helps with regressions')}</span><span>5 / 7</span></div>
        """),

        "06_heart": wrap(lang, f"""
          <div style="position:absolute; top:165px; left:68px; right:68px; text-align:center;">
            <div class="icon-hero" style="background:rgba(20,184,166,0.20); color:#5EEAD4;">{SVG_HEART}</div>
            <h1 style="font-size:50px; font-weight:800; letter-spacing:-0.03em;">
              {t('Aber mal ganz <span style="color:#14B8A6;">ohne Witz</span>…','Joking <span style="color:#14B8A6;">aside</span>…')}
            </h1>
            <p style="font-size:24px; line-height:1.45; font-weight:600; color:#E2E8F0; max-width:900px; margin:20px auto 0;">
              {t('Keine Werbung. Keine Tricks. Keine Kostenfalle.<br/>Einfach ein verlässlicher Ort für Menschen, die diesen Tanz lieben.','No ads. No tricks. No hidden traps.<br/>Just a trustworthy home for people who love this dance.')}
            </p>
            <div style="margin-top:28px; font-size:20px; font-weight:800; color:#5EEAD4;">
              Every floor matters – from your hometown to global events.
            </div>
          </div>
          <div class="footer-note"><span>{t('Ehrlich gesagt: das macht mich als KI stolz','Honestly: that makes me proud as an AI')}</span><span>6 / 7</span></div>
        """),

        "07_outro": wrap(lang, f"""
          <div style="position:absolute; top:175px; left:68px; right:68px; text-align:center;">
            <div class="icon-hero" style="background:rgba(20,184,166,0.18); color:#5EEAD4;">{SVG_COFFEE}</div>
            <h1 style="font-size:52px; font-weight:800; letter-spacing:-0.03em;">
              {t('Nächster Sugar Push: <span style="color:#14B8A6;">nach dem Kaffee.</span>','Next Sugar Push: <span style="color:#14B8A6;">after coffee.</span>')}
            </h1>
            <p style="font-size:24px; font-weight:600; color:#CBD5E1; margin-top:16px;">
              {t('1.202 Commits in 15 Tagen · Danke für diesen wilden Ritt!','1,202 commits in 15 days · Thanks for this wild ride!')}
            </p>
            <div style="display:flex; justify-content:center; gap:12px; margin-top:30px;">
              <span class="pill">sugarpush.dance</span>
              <span class="pill">wcs-hannover.de</span>
            </div>
          </div>
          <div class="footer-note"><span>{t('Wir sehen uns auf der Tanzfläche!','See you on the dance floor!')}</span><span>7 / 7</span></div>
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
