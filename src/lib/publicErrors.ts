/**
 * Englische Übersetzungen für Fehlermeldungen der öffentlichen Endpunkte und Browser-Helfer.
 *
 * Die Server (`functions/api/*`, `src/lib/d1Submit.ts` …) liefern ihre Meldungen weiterhin auf Deutsch
 * (eine Quelle der Wahrheit); der Browser übersetzt sie anhand der Seitensprache (`localizeError`).
 * `src/lib/publicErrors.test.ts` stellt sicher, dass jede deutsche Meldung eine Übersetzung hat.
 */
import { getCurrentLocale, type Locale } from './i18n.ts';

export const PUBLIC_ERRORS_EN: Record<string, string> = {
  // /api/submit
  'Die Eingabe ist insgesamt zu lang. Bitte kürze deine Angaben.': 'Your input is too long overall. Please shorten your details.',
  'Ungültiges JSON im Request-Body.': 'Invalid JSON in the request body.',
  'E-Mail-Versand ist aktuell nicht konfiguriert (RESEND_API_KEY / NOTIFY_EMAIL_TO).':
    'Email sending is currently not configured (RESEND_API_KEY / NOTIFY_EMAIL_TO).',
  'Die Kontaktanfrage konnte gerade nicht versendet werden. Bitte versuche es später erneut.':
    'Your message could not be sent right now. Please try again later.',
  'Fehler beim Speichern in D1.': 'Error saving the data. Please try again later.',
  'Die Anfrage konnte nicht verarbeitet werden.': 'The request could not be processed.',
  'Bitte gib die ID der Veranstaltung an.': 'Please provide the event ID.',
  'Die ausgewählte Veranstaltung wurde nicht gefunden.': 'The selected event could not be found.',
  'Bitte ändere mindestens ein Feld oder gib einen Hinweis an, was sich geändert hat.':
    'Please change at least one field or add a note explaining what changed.',

  // /api/edit-event
  'Dieser Bearbeitungs-Link ist ungültig.': 'This edit link is invalid.',
  'Dieser Bearbeitungs-Link wurde nicht gefunden oder ist abgelaufen.': 'This edit link was not found or has expired.',
  'Dieser Bearbeitungs-Link wurde gesperrt oder durch einen neuen Link ersetzt.':
    'This edit link has been revoked or replaced by a new link.',
  'Dieser Bearbeitungs-Link ist leider abgelaufen.': 'Unfortunately, this edit link has expired.',
  'Die zugehörige Veranstaltung wurde nicht mehr gefunden.': 'The related event could not be found anymore.',
  'Fehler beim Laden des Events.': 'Error loading the event.',
  'Bitte gib einen Titel an.': 'Please enter a title.',
  'Bitte gib einen Ort (mindestens die Stadt) an.': 'Please enter a location (at least the city).',
  'Bitte wähle eine Kategorie aus.': 'Please choose a category.',
  'Bitte gib ein Datum oder eine Wiederholung an.': 'Please enter a date or a recurrence.',
  'Es wurden keine Änderungen vorgenommen.': 'No changes were made.',
  'Fehler beim Speichern der Änderung.': 'Error saving the change.',

  // Flyer-/Link-Analyse
  'Das Bild ist zu groß.': 'The image is too large.',
  'Automatisches Auslesen ist aktuell nicht verfügbar.': 'Automatic extraction is currently not available.',
  'Unbekannter Fehler.': 'Unknown error.',
  'Bitte eine gültige öffentliche HTTP/HTTPS-URL eingeben.': 'Please enter a valid public HTTP/HTTPS URL.',
  'Das heutige Automatik-Limit ist erreicht und die Seite enthält keine Basisdaten. Du kannst den Link einfach direkt einsenden.':
    'Today’s automatic extraction limit has been reached and the page contains no basic data. You can simply submit the link directly.',
  'Gemini-Antwort war nicht als Event-JSON lesbar – bitte Bildausschnitt prüfen oder manuell ausfüllen.':
    'The AI response could not be read as event data – please check the image or fill in manually.',
  'Gemini Vision API hat zu lange gebraucht (Timeout nach 25 s) – bitte erneut versuchen.':
    'The Gemini Vision API took too long (timeout after 25 s) – please try again.',
  'nicht erreichbar.': 'unreachable.',
  'Nicht unterstütztes Bildformat. Erlaubt sind JPEG, PNG, WebP oder GIF.':
    'Unsupported image format. Allowed: JPEG, PNG, WebP or GIF.',
  'Direkte Bild-URLs können nur mit aktiviertem GEMINI_API_KEY ausgewertet werden.':
    'Direct image URLs can only be analyzed with GEMINI_API_KEY enabled.',
  'Ungültige Bild-Data-URL.': 'Invalid image data URL.',
  'Bilddaten fehlen oder sind nicht gültig Base64-kodiert.': 'Image data is missing or not valid Base64.',

  // Community-Hero-Anfrage
  'Bitte gib deinen Namen an (mindestens 2 Zeichen).': 'Please enter your name (at least 2 characters).',
  'Bitte bestätige den Hinweis zur Speicherung deiner Angaben.': 'Please confirm the notice about storing your details.',
  'Du bist bereits Community Hero.': 'You are already a Community Hero.',
  'Deine Anfrage wird bereits geprüft.': 'Your request is already being reviewed.',
  'Für diese Adresse ist aktuell keine Anfrage möglich.': 'A request is currently not possible for this address.',
  // E-Mail-Bestätigung (Community Hero)
  'Dieser Bestätigungs-Link ist ungültig oder abgelaufen.': 'This confirmation link is invalid or has expired.',
  'Fehler bei der Bestätigung.': 'Error during confirmation.',

  // Google-Maps-Link
  'Bitte gib einen gültigen Google-Maps-Link an.': 'Please provide a valid Google Maps link.',
  'Die URL ist kein unterstützter Google-Maps-Link.': 'The URL is not a supported Google Maps link.',
  'Aus diesem Google-Maps-Link konnten keine Adressdaten ausgelesen werden.':
    'No address data could be extracted from this Google Maps link.',
  'Google-Maps-Link konnte nicht aufgelöst werden.': 'The Google Maps link could not be resolved.',
  'Weiterleitungsziel ist kein erlaubter Google-Maps-Link.': 'The redirect target is not an allowed Google Maps link.',

  // Formular-Validierung (d1Submit)
  'Ungültiges Datumsformat (erwartet YYYY-MM-DD).': 'Invalid date format (expected YYYY-MM-DD).',
  'Ungültiges Enddatum (erwartet YYYY-MM-DD).': 'Invalid end date (expected YYYY-MM-DD).',
  'Das Enddatum darf nicht vor dem Startdatum liegen.': 'The end date cannot be before the start date.',
  'Termine in der Vergangenheit können nicht angelegt werden.': 'Events in the past cannot be created.',
  'Termine können nicht in die Vergangenheit verschoben werden.': 'Events cannot be moved to the past.',
  'Bitte gib eine gültige E-Mail-Adresse an oder lasse das Feld leer.': 'Please enter a valid email address or leave the field empty.',
  'Bitte gib einen Veranstaltungstitel an.': 'Please enter an event title.',
  'Bitte gib deinen Namen an.': 'Please enter your name.',
  'Bitte gib eine gültige Mobilnummer an.': 'Please enter a valid mobile number.',
  'Name, E-Mail und Nachricht sind Pflichtfelder.': 'Name, email and message are required.',
  'Bitte gib eine gültige E-Mail-Adresse an.': 'Please enter a valid email address.',

  // Browser-Helfer (Flyer-Upload)
  'Bildladen hat zu lange gedauert (Timeout nach 8 s).': 'Loading the image took too long (timeout after 8 s).',
  'Bild konnte nicht gelesen werden.': 'The image could not be read.',
  'Bitte eine Bilddatei auswählen (JPEG, PNG oder WebP).': 'Please choose an image file (JPEG, PNG or WebP).',
  'Die Datei ist zu groß (max. 15 MB).': 'The file is too large (max. 15 MB).',
  'Ungültige Bildabmessungen.': 'Invalid image dimensions.',
  'Canvas wird von diesem Browser nicht unterstützt.': 'Canvas is not supported by this browser.',
  'Der Flyer konnte nicht weit genug verkleinert werden (max. 650 KB).': 'The flyer could not be reduced enough (max. 650 KB).',
};

type PatternFn = (match: RegExpMatchArray, tr: (text: string) => string) => string;

export const PUBLIC_ERROR_PATTERNS: Array<[RegExp, PatternFn]> = [
  [/^Eine neue Anfrage ist erst in (\d+) Tagen möglich\.$/, (m) => `A new request is possible in ${m[1]} days.`],
  [/^Unbekannte Formular-Aktion: "(.*)"\.$/, (m) => `Unknown form action: "${m[1]}".`],
  [/^Flyer-Analyse fehlgeschlagen: (.+)$/, (m, tr) => `Flyer analysis failed: ${tr(m[1])}`],
  [/^Link-Analyse fehlgeschlagen: (.+)$/, (m, tr) => `Link analysis failed: ${tr(m[1])}`],
  [
    /^(.+?) Du kannst den Link trotzdem direkt als Tipp einsenden\.$/,
    (m, tr) => `${tr(m[1])} You can still submit the link directly as a tip.`,
  ],
  [/^Gemini Vision API antwortete mit HTTP (\d+)(.*)$/, (m) => `Gemini Vision API responded with HTTP ${m[1]}${m[2]}`],
  [/^Gemini Vision API Fehler: (.+)$/, (m, tr) => `Gemini Vision API error: ${tr(m[1])}`],
  [/^Seite konnte nicht geladen werden \(HTTP (\d+)\)\.$/, (m) => `The page could not be loaded (HTTP ${m[1]}).`],
  [/^Seite nicht erreichbar \((.+)\)\.$/, (m) => `Page unreachable (${m[1]}).`],
  [/^Das Bild unter der URL ist zu groß \(max\. (\d+) MB\)\.$/, (m) => `The image at the URL is too large (max. ${m[1]} MB).`],
  [
    /^Das Bild unter der URL ist leer oder zu groß \(max\. (\d+) MB\)\.$/,
    (m) => `The image at the URL is empty or too large (max. ${m[1]} MB).`,
  ],
  [/^Das Bild ist zu groß \(max\. (\d+) MB\)\.$/, (m) => `The image is too large (max. ${m[1]} MB).`],
  [
    /^Der Flyer ist nach der Komprimierung noch zu groß \(max\. (\d+) KB\)\.$/,
    (m) => `The flyer is still too large after compression (max. ${m[1]} KB).`,
  ],
  [/^Server-Antwort HTTP (\d+) – bitte erneut versuchen\.$/, (m) => `Server responded with HTTP ${m[1]} – please try again.`],
];

/** Übersetzt eine (deutsche) Server-/Browser-Fehlermeldung in die Seitensprache. */
export function localizeError(message: string, locale: Locale = getCurrentLocale()): string {
  if (locale !== 'en') return message;
  const text = String(message ?? '');
  const tr = (inner: string) => localizeError(inner, 'en');
  if (PUBLIC_ERRORS_EN[text]) return PUBLIC_ERRORS_EN[text];
  for (const [re, fn] of PUBLIC_ERROR_PATTERNS) {
    const match = text.match(re);
    if (match) return fn(match, tr);
  }
  return text;
}
