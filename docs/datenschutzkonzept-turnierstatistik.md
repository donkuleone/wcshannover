# Datenschutzkonzept: Statistische Auswertung öffentlicher Turnierergebnisse (`Zero PII at Rest`)

**Stand:** 01.01.2027
**Geltungsbereich:** `sugarpush.dance` (Brand-Flag `features.tournamentInsights = true`). Auf `wcs-hannover.de` (`features.tournamentInsights = false`) werden keine entsprechenden Kennzahlen angezeigt und kein entsprechender Datenschutzhinweis ausgespielt.

---

## 1. Zweck & Quellen
* **Zweck:** Erstellung rein aggregierter, anonymer Community-Kennzahlen (z. B. Durchschnittswerte, Verteilungen, Vorrunden-Quoten, *Starts bis zu den 5 Finals*) für statistische Inhalte und Funktionen auf `sugarpush.dance` (u. a. `/insights/*`).
* **Quellen:** Öffentlich zugängliche Wettbewerbsergebnisse von Drittplattformen (`eepro.com`, `scoring.dance`).
* **Abgrenzung:** Andere Bereiche wie Pro-Profile oder das WSDC-Register sind hiervon getrennt zu betrachten. Der Datenschutz-Absatz im Impressum bezieht sich ausdrücklich nur auf die statistische Auswertung der Drittplattform-Ergebnisse.

## 2. Verarbeitungsprinzip (`Zero PII at Rest`)
* **Flüchtige Verarbeitung:** Rohdaten werden ausschließlich kurzzeitig im Arbeitsspeicher verarbeitet, um Kennzahlen zu berechnen.
* **Keine dauerhafte Speicherung von Einzeldatensätzen:** Es werden weder Roh-HTML noch Einzeldatensätze oder Klartextnamen auf Festplatte, in Datenbanken, in R2 oder im Git-Repository gespeichert.
* **Veröffentlichung:** Ausgespielt werden ausschließlich aggregierte Kennzahlen, die keine Rückschlüsse auf einzelne Personen zulassen (Mindestgruppengröße `n ≥ 10` je Zelle, automatische Prüfung `assertNoPii()` vor dem Schreiben von JSON-Snapshots).
* **Details der technischen Umsetzung:** Siehe [`docs/data-insights-prelim-starts-konzept.md`](./data-insights-prelim-starts-konzept.md) (§ 2–3).

## 3. Rechtsgrundlage & Betroffenenrechte
* **Rechtsgrundlage:** Berechtigtes Interesse an statistischen Informationen für die West-Coast-Swing-Community (Art. 6 Abs. 1 lit. f DSGVO in Verbindung mit Art. 89 DSGVO).
* **Information im Impressum:** Öffentliche Information nach Art. 14 Abs. 5 lit. b DSGVO statt Einzelbenachrichtigung. Der kompakte Hinweis erscheint in `ImpressumSection.tsx` in allen vier Sprachen (`de`, `en`, `fr`, `pl`), bewusst ohne interne Implementierungsdetails (kein Verweis auf Hashing, Salt oder Scraping-Technik).
* **Widerspruch:** Nutzer:innen können über das bestehende Kontaktformular im Impressum der Verarbeitung widersprechen (Art. 21 DSGVO).

## 4. Technische Steuerung im Code
* **Brand-Flag:** `features.tournamentInsights` in [`src/brands/types.ts`](../src/brands/types.ts)
  * `sugarpush`: `true` ([`src/brands/sugarpush/config.ts`](../src/brands/sugarpush/config.ts))
  * `hannover`: `false` ([`src/brands/hannover/config.ts`](../src/brands/hannover/config.ts))
* **Anzeige:** [`src/components/ImpressumSection.tsx`](../src/components/ImpressumSection.tsx) rendert `imprint.privacyResultsLabel` + `imprint.privacyResultsBody` nur bei `hasTournamentInsights === true`.
* **Übersetzungen:** `de`/`en` in [`src/lib/i18n.ts`](../src/lib/i18n.ts), `fr` in [`src/lib/i18n.fr.ts`](../src/lib/i18n.fr.ts), `pl` in [`src/lib/i18n.pl.ts`](../src/lib/i18n.pl.ts).

## 5. Hinweis
Dieser Stand dokumentiert die Produkt- und Architektur-Festlegung und ersetzt keine formelle Rechtsberatung. Bei einer späteren Erweiterung um personenbezogene Daten oder dauerhafte Archive muss dieses Konzept vorab überprüft und ggf. angepasst werden.
