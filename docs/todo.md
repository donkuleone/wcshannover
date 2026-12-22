# WCS Hannover – To-Do

Offene manuelle Aufgaben rund um wcs-hannover.de und sugarpush.dance.

## Offen

- ☐ **Prompt-Architektur & Umbenennung `prompts/sheet_rules.md` aufräumen** (notiert am 22.12.2026)  
  - `prompts/sheet_rules.md` in einen zutreffenderen Namen (z. B. `prompts/event_rules.md`) umbenennen und Referenzen aktualisieren.  
  - Architektur so vereinfachen, dass die Automations in der Antigravity-UI nicht mehr mehrere Dateien (`sheet_rules.md` + `update_*.txt`) direkt aufrufen müssen, sondern jede Automation nur noch **eine** Datei/Einstiegspunkt lädt (damit künftige Umbenennungen oder Aufteilungen der internen Regeldateien keine Anpassung in der Automations-UI erfordern).  
  - In diesem Zug auch veraltete „Google Sheet“-Formulierungen in den Automation-Prompts (`docs/automations.md` & UI) bereinigen.

## Erledigt

- ☑ **GitHub Repository Secret `ADMIN_API_TOKEN` einrichten** (erledigt & getestet am 20.12.2026)  
  - Wo: [GitHub → donkuleone/wcshannover → Settings → Secrets and variables → Actions](https://github.com/donkuleone/wcshannover/settings/secrets/actions) → *New repository secret*, Name `ADMIN_API_TOKEN`, Wert \= derselbe D1 Admin API Token wie in Cloudflare.  
  - Ergebnis: Sync-Report-E-Mail aus `sync-events.yml` kommt nach Admin-Edit & Sync zuverlässig an.