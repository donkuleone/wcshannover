/**
 * Marken-Icons als Inline-SVG (`currentColor`).
 * Regel: Icons verwenden immer die Markenfarben der aktiven Brand (Hannover-Pink bzw. Sugar-Push-Teal)
 * statt farbiger System-Emojis. Die Farbe kommt über CSS (`--pink` auf Event-Seiten, `text-wcsPink-*` in Preact).
 */

/** Pinnnadel-Icon (Pinnwand/Board), ersetzt das 📌-Emoji. Farbe via CSS-Klasse `pin-icon` bzw. `currentColor`. */
export const PIN_ICON_PATH =
  'M8 2h8l-1.2 2v5.2c1.8 1 3.2 2.4 3.2 4.3 0 .5-.4.9-.9.9H12.9V21a.9.9 0 0 1-1.8 0v-5.6H6.9a.9.9 0 0 1-.9-.9c0-1.9 1.4-3.3 3.2-4.3V4L8 2z';

export const PIN_ICON_SVG = `<svg class="pin-icon" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false"><path fill="currentColor" transform="rotate(35 12 12)" d="${PIN_ICON_PATH}"/></svg>`;

/** CSS für `.pin-icon`: Markenfarbe, außer im Dringlichkeits-Zustand (Amber) – dort `currentColor`. */
export const PIN_ICON_CSS = `
.pin-icon {
  width: 1.05em;
  height: 1.05em;
  flex: none;
  vertical-align: -0.17em;
  margin-right: 0.3em;
  color: var(--pink, var(--accent, #0d9488));
}
.badge-board-urgent .pin-icon { color: inherit; }
`;

/** Orts-Pin-Icon (Map Pin), ersetzt das rote 📍-Emoji. Farbe via `currentColor` / `text-wcsPink-*`. */
export const LOCATION_PIN_INNER_PATH = 'M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z';
export const LOCATION_PIN_OUTER_PATH =
  'M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z';

/** Veranstalter-/Personen-Icon (Users), ersetzt das 👥-Emoji. Farbe via `currentColor` / `text-wcsPink-*`. */
export const USERS_ICON_PATH =
  'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z';

/** Geldschein-Icon (Preis), ersetzt das 💶-Emoji. Farbe via `currentColor` / `text-wcsPink-*`. */
export const BANKNOTE_ICON_PATH =
  'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z';

/** Kalender-Icon (Datum & Uhrzeit). Farbe via `currentColor` / `text-wcsPink-*`. */
export const CALENDAR_ICON_PATH =
  'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z';

/** Ticket-Icon (Anmeldefrist / Status). Farbe via `currentColor` / `text-wcsPink-*`. */
export const TICKET_ICON_PATH =
  'M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z';

/** Einzelpersonen-Icon (Anmeldemodus, z. B. Ohne Partner möglich). Farbe via `currentColor` / `text-wcsPink-*`. */
export const PARTNER_ICON_PATH =
  'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z';

/** Konfetti-/Party-Popper-Icon (Zugehörige Party), ersetzt das 🎉-Emoji. Farbe via `currentColor` / `text-wcsPink-*`. */
export const PARTY_ICON_PATH =
  'M5.8 11.3 2 22l10.7-3.79M4 3h.01M22 8h.01M15 2h.01M22 20h.01M22 2l-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10M22 13l-.82-.33c-.86-.34-1.82.2-1.98 1.11-.11.7-.72 1.22-1.43 1.22H17M11 2l.33.82c.34.86-.2 1.82-1.11 1.98-.7.11-1.22.72-1.22 1.43V7M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z';

/** Handschlag-Icon (Community-Austausch), ersetzt das 🤝-Emoji. Farbe via `currentColor` / `text-wcsPink-*`. */
export const HANDSHAKE_ICON_PATH =
  'M11 17l2 2a1 1 0 1 0 3-3M14 14l2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4M21 3l1 11h-2M3 3L2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8';

/** Inline-SVGs für statische Event-Detailseiten (Markenfarbe via CSS `var(--pink-text)` / `currentColor`). */
export const LOCATION_PIN_ICON_SVG = `<svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="${LOCATION_PIN_INNER_PATH}"/><path stroke-linecap="round" stroke-linejoin="round" d="${LOCATION_PIN_OUTER_PATH}"/></svg>`;
export const USERS_ICON_SVG = `<svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="${USERS_ICON_PATH}"/></svg>`;
export const BANKNOTE_ICON_SVG = `<svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="${BANKNOTE_ICON_PATH}"/></svg>`;
export const CALENDAR_ICON_SVG = `<svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="${CALENDAR_ICON_PATH}"/></svg>`;
export const TICKET_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="${TICKET_ICON_PATH}"/></svg>`;
export const PARTNER_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="${PARTNER_ICON_PATH}"/></svg>`;
export const PARTY_ICON_SVG = `<svg class="relation-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${PARTY_ICON_PATH}"/></svg>`;
export const HANDSHAKE_ICON_SVG = `<svg class="community-box-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${HANDSHAKE_ICON_PATH}"/></svg>`;

/** Würfel-Icon (WCS-Alias neu würfeln), ersetzt das 🎲-Emoji. Farbe via `currentColor` / `text-wcsPink-*`. */
export const DICE_ICON_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/></svg>`;

/** Info-Icon (Datenschutz-/Hilfe-Hinweis aufklappen). Farbe via `currentColor` / `text-wcsPink-*`. */
export const INFO_ICON_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

/** Funken-Icon (Live-Matching-Vorschläge auf der Pinnwand). Farbe via `currentColor` / `text-wcsPink-*`. */
export const SPARKLE_ICON_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>`;

/** Lupen-Icon (Suche), ersetzt das 🔍-Emoji. Farbe via `currentColor` / `text-wcsPink-*`. */
export const SEARCH_ICON_PATH = 'M21 21l-4.35-4.35M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z';

/** Trend-/Chart-Icon (Daten-Insights). Farbe via `currentColor` / `text-wcsPink-*`. */
export const INSIGHTS_CHART_ICON_PATH = 'M3 17l6-6 4 4 8-8M17 7h4v4';

