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

