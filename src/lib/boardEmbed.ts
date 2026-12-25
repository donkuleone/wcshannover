/**
 * Schlankes HTML/CSS/JS-Embed für die Pinnwand auf statischen Event-Detailseiten.
 *
 * - Auf `sugarpush.dance`: einheitliche Pinnwand „Waitlist & Tickets“ (`ticket | pairup`)
 *   mit Progressive Disclosure, Unified Composer Modal, E-Mail-Relay, Magic-Link-Handling,
 *   Ghost-Pill in der Badge-Zeile (Vorschlag A) & Smart Sticky Bottom-Pill (Vorschlag B,
 *   viewport-abhängig per IntersectionObserver für Mobile/Tablet/Desktop).
 * - Auf `wcs-hannover.de`: KEINE eigene Pinnwand-UI — kompakte, immer sichtbare Brücke
 *   + Ghost-Pill oben mit Link zur Pinnwand auf `sugarpush.dance` (Option 1 + 2).
 */
import {
  BOARD_ALIAS_ADJECTIVES,
  BOARD_ALIAS_NOUNS,
  BOARD_AVATAR_PALETTES,
  BOARD_AVATAR_POOL_SVGS,
  BOARD_CURRENCY_OPTIONS,
  BOARD_DISPLAY_NAME_MAX_LENGTH,
  BOARD_LIVE_MATCH_MAX_RESULTS,
  BOARD_PAIRUP_PURPOSE_LABELS,
  BOARD_PAIRUP_PURPOSE_OPTIONS,
  BOARD_PAIRUP_PURPOSE_PHRASES,
  BOARD_ROLE_OPTIONS,
  BOARD_SUMMARY_TEMPLATES,
  BOARD_TICKET_KIND_OPTIONS,
  WSDC_LEVELS,
  extractDefaultBoardPrice,
} from './board.ts';
import { DICE_ICON_SVG, INFO_ICON_SVG, PIN_ICON_CSS, PIN_ICON_SVG, SPARKLE_ICON_SVG } from './brandIcons.ts';
import type { Locale } from './i18n.ts';

export { WSDC_LEVELS };

function esc(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const BOARD_INLINE_CSS = `
${PIN_ICON_CSS}.badge-board {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.18rem 0.58rem;
  border-radius: 9999px;
  font-size: 0.72rem;
  font-weight: 700;
  text-decoration: none;
  border: 1px solid rgba(13, 148, 136, 0.4);
  background: rgba(13, 148, 136, 0.12);
  color: var(--accent, #0d9488);
  transition: opacity 0.15s ease, border-style 0.15s ease, transform 0.15s ease;
}
.badge-board:hover { opacity: 0.88; }
.badge-board[hidden] { display: none; }
.badge-board-ghost {
  border-style: dashed;
  background: rgba(13, 148, 136, 0.09);
  border-color: rgba(13, 148, 136, 0.46);
}
.badge-board-ghost:hover { border-style: solid; }
.badge-board-urgent {
  border-color: rgba(245, 158, 11, 0.5);
  background: rgba(245, 158, 11, 0.16);
  color: #b45309;
}
html.dark .badge-board-urgent {
  border-color: rgba(245, 158, 11, 0.5);
  background: rgba(245, 158, 11, 0.22);
  color: #fcd34d;
}
.board-section {
  scroll-margin-top: 5rem;
  margin: 0 0 1.25rem;
  padding: 1rem 1.1rem;
  border-radius: 1rem;
  border: 1px solid rgba(13, 148, 136, 0.42);
  border-left: 3.5px solid var(--accent, #0d9488);
  background: rgba(13, 148, 136, 0.08);
}
html.dark .board-section {
  border-color: rgba(20, 184, 166, 0.46);
  border-left-color: var(--accent, #14b8a6);
  background: rgba(20, 184, 166, 0.12);
}
@keyframes board-section-flash {
  0% { box-shadow: 0 0 0 0 rgba(20, 184, 166, 0.65); border-color: var(--accent, #0d9488); }
  50% { box-shadow: 0 0 0 7px rgba(20, 184, 166, 0.22); border-color: var(--accent, #0d9488); }
  100% { box-shadow: 0 0 0 0 rgba(20, 184, 166, 0); }
}
.board-section-highlight {
  animation: board-section-flash 1.35s ease-out 2;
}
@keyframes board-pin-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.16); }
}
.board-pin-icon {
  display: inline-block;
  line-height: 1;
  animation: board-pin-pulse 2.8s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .board-pin-icon, .board-section-highlight { animation: none; }
}
.board-sticky-nudge {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  z-index: 45;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.55rem 0.5rem 0.85rem;
  border-radius: 9999px;
  border: 1px solid rgba(13, 148, 136, 0.45);
  background: rgba(247, 250, 250, 0.92);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 12px 28px -10px rgba(15, 23, 42, 0.35);
  color: var(--text-strong, var(--text));
  transition: opacity 0.24s ease, transform 0.24s ease;
}
html.dark .board-sticky-nudge {
  background: rgba(19, 33, 41, 0.92);
  border-color: rgba(20, 184, 166, 0.5);
  box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.6);
}
.board-sticky-nudge.is-urgent {
  border-color: rgba(245, 158, 11, 0.55);
}
.board-sticky-nudge.is-hidden {
  opacity: 0;
  transform: translateY(18px);
  pointer-events: none;
}
.board-sticky-nudge[hidden] { display: none; }
.board-sticky-nudge-link {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  flex: 1 1 auto;
  border: 0;
  background: transparent;
  padding: 0;
  margin: 0;
  color: inherit;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
}
.board-sticky-nudge-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.board-sticky-nudge-cta {
  flex: 0 0 auto;
  padding: 0.34rem 0.72rem;
  border-radius: 9999px;
  border: 0;
  background: var(--accent, #0d9488);
  color: #ffffff;
  font: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.board-sticky-nudge.is-urgent .board-sticky-nudge-cta {
  background: #d97706;
}
.board-sticky-nudge-cta:hover { opacity: 0.92; }
.board-sticky-nudge-close {
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  border-radius: 9999px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.board-sticky-nudge-close:hover { background: rgba(100, 116, 139, 0.14); color: var(--text-strong, var(--text)); }
@media (min-width: 640px) {
  .board-sticky-nudge {
    left: 50%;
    right: auto;
    bottom: 20px;
    width: max-content;
    max-width: min(440px, calc(100vw - 32px));
    transform: translateX(-50%);
  }
  .board-sticky-nudge.is-hidden {
    transform: translate(-50%, 18px);
  }
}
.board-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
.board-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--text);
}
.board-sub {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: var(--muted);
}
.board-inline-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  font-size: 0.84rem;
  color: var(--muted);
}
.board-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.85rem;
}
.board-pill {
  padding: 0.25rem 0.65rem;
  border-radius: 9999px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--muted);
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}
.board-pill[aria-pressed="true"] {
  border-color: var(--accent, #0d9488);
  color: var(--accent, #0d9488);
  background: rgba(13, 148, 136, 0.12);
}
.board-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin-top: 0.85rem;
}
.board-entry {
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  padding: 0.75rem 0.85rem;
  background: var(--card-bg, var(--bg));
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}
.board-entry-highlight {
  border-color: var(--accent, #0d9488);
  box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.22);
}
.board-entry-body { flex: 1 1 220px; min-width: 0; }
.board-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.55rem;
  border-radius: 9999px;
  font-size: 0.72rem;
  font-weight: 700;
  border: 1px solid rgba(13, 148, 136, 0.35);
  background: rgba(13, 148, 136, 0.12);
  color: var(--accent, #0d9488);
}
.board-badge-couple {
  border-color: rgba(124, 58, 237, 0.35);
  background: rgba(124, 58, 237, 0.12);
  color: #7c3aed;
}
.dark .board-badge-couple { color: #c4b5fd; }
.board-entry-meta {
  margin-top: 0.35rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text);
}
.board-entry-note {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: var(--muted);
  line-height: 1.45;
}
.board-name-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.board-name-row input,
.board-name-row textarea {
  flex: 1 1 auto;
  min-width: 0;
}
.board-summary-row {
  align-items: flex-start;
}
.board-summary-preview {
  width: 100%;
  resize: none;
  font-size: 0.82rem;
  line-height: 1.4;
  color: var(--muted);
  background: color-mix(in srgb, var(--surface) 60%, var(--bg, transparent));
  cursor: default;
}
.board-alias-roll {
  flex: 0 0 auto;
  width: 2.3rem;
  height: 2.3rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.65rem;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--pink, var(--accent, #0d9488));
  cursor: pointer;
  padding: 0;
}
.board-alias-roll:hover {
  border-color: var(--pink, var(--accent, #0d9488));
  background: color-mix(in srgb, var(--pink, var(--accent, #0d9488)) 10%, transparent);
}
.board-label-row {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-bottom: 0.25rem;
}
.board-label-row label {
  margin-bottom: 0;
}
.board-info-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 999px;
  border: 0;
  background: transparent;
  color: var(--pink, var(--accent, #0d9488));
  cursor: pointer;
  padding: 0;
}
.board-info-toggle:hover {
  background: color-mix(in srgb, var(--pink, var(--accent, #0d9488)) 12%, transparent);
}
.board-privacy-box {
  margin-top: 0.55rem;
  padding: 0.5rem 0.7rem;
  border-radius: 0.65rem;
  border: 1px solid color-mix(in srgb, var(--pink, var(--accent, #0d9488)) 28%, transparent);
  background: color-mix(in srgb, var(--pink, var(--accent, #0d9488)) 6%, transparent);
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--text);
}
.board-live-matches {
  margin: 0.65rem 0 0.75rem;
  padding: 0.65rem 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid color-mix(in srgb, var(--pink, var(--accent, #0d9488)) 35%, transparent);
  background: color-mix(in srgb, var(--pink, var(--accent, #0d9488)) 9%, transparent);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.board-live-matches-head {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--text);
}
.board-live-matches-icon {
  display: inline-flex;
  color: var(--pink, var(--accent, #0d9488));
  flex-shrink: 0;
}
.board-live-matches-list {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.board-match-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.55rem 0.65rem;
  border-radius: 0.65rem;
  border: 1px solid var(--border);
  background: var(--surface);
}
.board-match-card-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.board-match-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}
.board-match-card-name {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--text);
}
.board-match-card-tag {
  font-size: 0.68rem;
  font-weight: 600;
  padding: 0.08rem 0.4rem;
  border-radius: 0.35rem;
  background: color-mix(in srgb, var(--pink, var(--accent, #0d9488)) 12%, transparent);
  color: var(--pink-text, var(--pink, #0f766e));
}
.board-match-card-summary {
  font-size: 0.74rem;
  line-height: 1.38;
  color: var(--text);
  margin: 0;
}
.board-match-card-meta {
  font-size: 0.69rem;
  color: var(--muted, var(--text));
  opacity: 0.8;
  margin: 0;
}
.board-match-card-btn {
  flex-shrink: 0;
  padding: 0.35rem 0.65rem;
  border-radius: 0.5rem;
  border: 0;
  background: var(--pink, var(--accent, #0d9488));
  color: #fff;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.board-match-card-btn:hover {
  opacity: 0.92;
}
.board-live-matches-toggle {
  align-self: flex-start;
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--pink-text, var(--pink, #0f766e));
  cursor: pointer;
}
.board-live-matches-toggle:hover {
  text-decoration: underline;
}
.board-purpose-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.board-purpose-chip {
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}
.board-purpose-chip[aria-pressed="true"] {
  background: var(--pink, var(--accent, #0d9488));
  border-color: var(--pink, var(--accent, #0d9488));
  color: #fff;
}
.board-badge-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}
.board-badge-purpose {
  display: inline-block;
  padding: 0.14rem 0.5rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
  background: color-mix(in srgb, var(--surface) 80%, var(--border));
  color: var(--muted);
  border: 1px solid var(--border);
}
.board-entry-main {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  flex: 1 1 240px;
  min-width: 0;
}
.board-avatar-wrap {
  flex: 0 0 auto;
  width: 2.75rem;
  height: 2.75rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.board-avatar-svg {
  width: 2.75rem;
  height: 2.75rem;
  display: block;
}
.board-entry-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  flex-shrink: 0;
}
.board-btn-link {
  background: none;
  border: none;
  padding: 0.2rem 0;
  min-width: 4.6rem;
  text-align: right;
  font-size: 0.74rem;
  color: var(--muted);
  text-decoration: underline;
  cursor: pointer;
}
.board-btn-link:disabled {
  text-decoration: none;
  opacity: 0.65;
  cursor: default;
}
.board-disclaimer {
  margin: 0.85rem 0 0;
  font-size: 0.74rem;
  color: var(--muted);
  line-height: 1.4;
}
.board-bridge {
  margin: 0 0 1.25rem;
  padding: 0.75rem 1rem;
  border-radius: 1rem;
  border: 1px solid rgba(13, 148, 136, 0.35);
  background: rgba(13, 148, 136, 0.08);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  font-size: 0.82rem;
}
.board-bridge[hidden] { display: none; }
.board-bridge-urgent {
  border-color: rgba(245, 158, 11, 0.5);
  background: rgba(245, 158, 11, 0.12);
}
html.dark .board-bridge-urgent {
  border-color: rgba(245, 158, 11, 0.45);
  background: rgba(245, 158, 11, 0.16);
}
.board-status-banner {
  margin: 0 0 1rem;
  padding: 0.65rem 0.85rem;
  border-radius: 0.65rem;
  border: 1px solid rgba(13, 148, 136, 0.4);
  background: rgba(13, 148, 136, 0.1);
  font-size: 0.82rem;
  color: var(--text);
}
.board-status-banner[hidden] { display: none; }
.board-status-error {
  border-color: rgba(239, 68, 68, 0.45);
  background: rgba(239, 68, 68, 0.1);
}
.board-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(9, 13, 23, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.board-modal-backdrop[hidden] { display: none; }
.board-modal {
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 1rem;
  border: 1px solid var(--border);
  background: var(--card-bg, var(--bg));
  padding: 1.15rem 1.25rem;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
}
.board-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.85rem;
}
.board-modal-head h3 { margin: 0; font-size: 1rem; font-weight: 800; }
.board-field { display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 0.7rem; }
.board-field[hidden] { display: none; }
.board-field label { font-size: 0.76rem; font-weight: 700; color: var(--text); }
.board-field input, .board-field select, .board-field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 0.48rem 0.65rem;
  border-radius: 0.55rem;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  font-size: 0.84rem;
  font-family: inherit;
}
.board-field input:disabled, .board-field select:disabled, .board-field textarea:disabled, .board-type-btn:disabled {
  opacity: 0.58;
  cursor: not-allowed;
}
.board-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
.board-span-2 { grid-column: span 2 / span 2; }
@media (max-width: 480px) {
  .board-grid-2 { grid-template-columns: 1fr; }
  .board-span-2 { grid-column: span 1 / span 1; }
}
.board-modal-sub { margin: 0.15rem 0 0; font-size: 0.75rem; color: var(--muted); }
.board-seg-group { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin-bottom: 0.85rem; }
.board-seg-label { display: block; font-size: 0.76rem; font-weight: 700; color: var(--muted); margin-bottom: 0.25rem; }
.board-seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.2rem;
  padding: 0.2rem;
  border-radius: 0.7rem;
  border: 1px solid var(--border);
  background: var(--bg);
}
.board-seg-btn {
  padding: 0.42rem 0.5rem;
  border-radius: 0.5rem;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.board-seg-btn:hover { background: rgba(13, 148, 136, 0.08); color: var(--text); }
.board-seg-btn[aria-pressed="true"] {
  background: var(--accent, #0d9488);
  color: #ffffff;
}
.board-seg-btn:disabled { opacity: 0.58; cursor: not-allowed; }
.board-hp { position: absolute; left: -9999px; opacity: 0; height: 0; width: 0; }
.board-manage-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem; }
`;

export function renderBoardSectionHtml(params: {
  brandId: string;
  eventId: string;
  eventTitle: string;
  eventSlugPath: string;
  eventEndDate: string;
  eventPrice?: string;
  isUrgentStatus: boolean;
  locale: Locale;
  sugarPushBridgeUrl: string;
}): string {
  if (params.brandId !== 'sugarpush') {
    const bridgeClasses = params.isUrgentStatus ? 'board-bridge board-bridge-urgent' : 'board-bridge';
    const bridgeText = params.isUrgentStatus
      ? '<strong>Warteliste &amp; Tickets:</strong> Ausverkauft? Auf <strong>sugarpush.dance</strong> nach Tickets fragen oder anbieten.'
      : '<strong>Warteliste &amp; Tickets:</strong> Ticket abzugeben oder Anmeldepartner:in gesucht?';
    return `<div id="hannover-board-bridge" class="${bridgeClasses}" data-board-event-id="${esc(params.eventId)}" data-board-bridge-url="${esc(params.sugarPushBridgeUrl)}" data-board-urgent="${params.isUrgentStatus ? '1' : '0'}">
  <span>${bridgeText}</span>
  <a class="btn" href="${esc(params.sugarPushBridgeUrl)}" target="_blank" rel="noopener" data-umami-event="Pinnwand-Sprung" data-umami-event-quelle="bridge">Pinnwand auf sugarpush.dance ↗</a>
</div>`;
  }

  const isEn = params.locale === 'en';
  const defaultPrice = extractDefaultBoardPrice(params.eventPrice);
  const nudgeText = params.isUrgentStatus
    ? isEn
      ? 'Sold out? Post on the board'
      : 'Ausverkauft? Auf der Pinnwand fragen'
    : isEn
      ? 'Ticket or partner needed?'
      : 'Ticket oder Partner gesucht?';
  const nudgeCta = isEn ? 'Board ↓' : 'Zum Board ↓';
  const nudgeLabel = isEn ? 'Jump to Waitlist & Tickets Board' : 'Zur Pinnwand springen';
  const closeLabel = isEn ? 'Dismiss' : 'Ausblenden';
  return `<section id="board" class="board-section" data-event-board="true"
  data-board-event-id="${esc(params.eventId)}"
  data-board-event-title="${esc(params.eventTitle)}"
  data-board-event-path="${esc(params.eventSlugPath)}"
  data-board-event-end="${esc(params.eventEndDate)}"
  data-board-event-price-amount="${esc(defaultPrice?.amount || '')}"
  data-board-event-price-currency="${esc(defaultPrice?.currency || 'EUR')}"
  data-board-urgent="${params.isUrgentStatus ? '1' : '0'}"
  data-board-locale="${params.locale}">
  <div id="board-hash-banner" hidden></div>
  <div id="board-body">
    <div class="board-head">
      <div>
        <h2 class="board-title">${PIN_ICON_SVG}${isEn ? 'Waitlist &amp; Tickets' : 'Warteliste &amp; Tickets'}</h2>
        <p class="board-sub">${
          isEn
            ? 'Need a ticket transfer or registration partner?'
            : 'Ticket abzugeben oder Anmeldepartner:in gesucht?'
        } <a class="board-all-link" href="${isEn ? '/swap-board/' : '/de/swap-board/'}" data-umami-event="Pinnwand-Landing-Link" data-umami-event-quelle="event-detail">${
          isEn ? 'See all posts across events →' : 'Alle Einträge aller Events ansehen →'
        }</a></p>
      </div>
      <button type="button" class="btn btn-primary" id="board-open-composer-btn">+ ${isEn ? 'New post' : 'Eintrag erstellen'}</button>
    </div>
  </div>
</section>
<div id="board-sticky-nudge" class="board-sticky-nudge is-hidden${params.isUrgentStatus ? ' is-urgent' : ''}" hidden role="complementary" aria-label="${esc(nudgeLabel)}">
  <button type="button" class="board-sticky-nudge-link" id="board-sticky-nudge-link" data-umami-event="Pinnwand-Sprung" data-umami-event-quelle="sticky-pill">
    <span class="board-pin-icon" aria-hidden="true">${PIN_ICON_SVG}</span>
    <span class="board-sticky-nudge-text" id="board-sticky-nudge-text">${nudgeText}</span>
  </button>
  <button type="button" class="board-sticky-nudge-cta" id="board-sticky-nudge-cta" data-umami-event="Pinnwand-Sprung" data-umami-event-quelle="sticky-pill">${nudgeCta}</button>
  <button type="button" class="board-sticky-nudge-close" id="board-sticky-nudge-close" aria-label="${esc(closeLabel)}">×</button>
</div>
<div id="board-composer-modal" class="board-modal-backdrop" hidden>
  <div class="board-modal" role="dialog" aria-modal="true" aria-labelledby="board-composer-title">
    <div class="board-modal-head">
      <div>
        <h3 id="board-composer-title">${isEn ? 'Create a new board post' : 'Neuen Pinnwand-Eintrag erstellen'}</h3>
        <p class="board-modal-sub">${isEn ? 'No account needed · your email stays private' : 'Ohne Account · deine E-Mail bleibt privat'}</p>
      </div>
      <button type="button" class="btn" id="board-composer-close" aria-label="${isEn ? 'Close dialog' : 'Dialog schließen'}">×</button>
    </div>
    <form id="board-composer-form">
      <input type="text" name="hp" class="board-hp" tabindex="-1" autocomplete="off" />
      <div class="board-seg-group">
        <div>
          <span class="board-seg-label">${isEn ? 'Category' : 'Kategorie'}</span>
          <div class="board-seg">
            <button type="button" class="board-seg-btn" data-btype="ticket" aria-pressed="false">${isEn ? 'Ticket' : 'Ticket'}</button>
            <button type="button" class="board-seg-btn" data-btype="pairup" aria-pressed="false">${isEn ? 'Partner' : 'Partner:in'}</button>
          </div>
        </div>
        <div>
          <span class="board-seg-label">${isEn ? 'Offer / Request' : 'Angebot / Gesuch'}</span>
          <div class="board-seg">
            <button type="button" class="board-seg-btn" data-bdir="offer" aria-pressed="false">${isEn ? 'Offer' : 'Biete an'}</button>
            <button type="button" class="board-seg-btn" data-bdir="seek" aria-pressed="false">${isEn ? 'Request' : 'Suche'}</button>
          </div>
        </div>
      </div>
      <p id="bf-pick-hint" class="board-privacy-box" style="margin-top:0.25rem;margin-bottom:0.65rem">${
        isEn
          ? 'First choose a category (Ticket / Partner) and Offer or Request above to open the next fields.'
          : 'Wähle zuerst oben Kategorie (Ticket / Partner:in) und Angebot oder Gesuch, um die nächsten Felder zu öffnen.'
      }</p>
      <div id="bf-details-wrap" hidden>
      <div class="board-grid-2">
        <div class="board-field board-span-2" id="bf-ticket-kinds-wrap" hidden>
          <label>${isEn ? 'Which ticket types work? (multi-select) *' : 'Welche Ticket-Arten passen? (Mehrfachauswahl) *'}</label>
          <div class="board-purpose-group" role="group" aria-label="${isEn ? 'Matching ticket types' : 'Passende Ticket-Arten'}">
            <button type="button" class="board-purpose-chip" data-bf-tk="couple_part" aria-pressed="false">${isEn ? 'Couple pass (1 spot free)' : 'Couple-Ticket (1 Teil frei)'}</button>
            <button type="button" class="board-purpose-chip" data-bf-tk="couple_both" aria-pressed="false">${isEn ? 'Couple pass (both spots)' : 'Couple-Ticket (beide Plätze)'}</button>
            <button type="button" class="board-purpose-chip" data-bf-tk="single" aria-pressed="false">${isEn ? 'Single / Full Pass' : 'Einzelticket / Full Pass'}</button>
            <button type="button" class="board-purpose-chip" data-bf-tk="party" aria-pressed="false">Party Pass</button>
          </div>
        </div>
        <div class="board-field" id="bf-ticket-kind-wrap">
          <label for="bf-ticket-kind">${isEn ? 'Ticket type *' : 'Ticket-Art *'}</label>
          <select id="bf-ticket-kind" name="ticketKind" required>
            <option value="" selected>${isEn ? 'Please select …' : 'Bitte wählen …'}</option>
            ${BOARD_TICKET_KIND_OPTIONS.map((k) => {
              const label =
                k === 'couple_part'
                  ? isEn
                    ? 'Couple pass (1 spot free)'
                    : 'Couple-Ticket (1 Teil frei)'
                  : k === 'couple_both'
                    ? isEn
                      ? 'Couple pass (both spots)'
                      : 'Couple-Ticket (beide Plätze)'
                    : k === 'single'
                      ? isEn
                        ? 'Single / Full Pass'
                        : 'Einzelticket / Full Pass'
                      : 'Party Pass';
              return `<option value="${k}">${label}</option>`;
            }).join('')}
          </select>
        </div>
        <div class="board-field" id="bf-role-wrap">
          <label for="bf-role" id="bf-role-label">${isEn ? 'Role *' : 'Rolle *'}</label>
          <select id="bf-role" name="role" required>
            <option value="" selected>${isEn ? 'Please select …' : 'Bitte wählen …'}</option>
            ${BOARD_ROLE_OPTIONS.map((r) => {
              const label =
                r === 'leader' ? 'Leader' : r === 'follower' ? 'Follower' : isEn ? 'Any / Switch' : 'Egal / Switch';
              return `<option value="${r}">${label}</option>`;
            }).join('')}
          </select>
        </div>
        <div class="board-field" id="bf-level-wrap" hidden>
          <label for="bf-level">${isEn ? 'WSDC level (optional)' : 'WSDC-Level (optional)'}</label>
          <select id="bf-level" name="level">
            <option value="">${isEn ? 'Not specified' : 'Keine Angabe'}</option>
            ${WSDC_LEVELS.map((l) => `<option value="${l}"${l === 'Newcomer' ? ' selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
        <div class="board-field board-span-2" id="bf-purposes-wrap" hidden>
          <label>${isEn ? 'What for? (multiple possible)' : 'Wofür? (Mehrfachauswahl möglich)'}</label>
          <div class="board-purpose-group" role="group" aria-label="${isEn ? 'Partner search purpose' : 'Zweck der Partnersuche'}">
            ${BOARD_PAIRUP_PURPOSE_OPTIONS.map((p) => `<button type="button" class="board-purpose-chip" data-bf-purpose="${p}" aria-pressed="${p === 'registration' ? 'true' : 'false'}">${BOARD_PAIRUP_PURPOSE_LABELS[isEn ? 'en' : 'de'][p]}</button>`).join('')}
          </div>
        </div>
        <div class="board-field board-span-2" id="bf-price-wrap">
          <div class="board-grid-2">
            <div class="board-field">
              <label for="bf-price" id="bf-price-label">${isEn ? 'Price (max. face value) *' : 'Preis (max. Originalpreis) *'}</label>
              <input id="bf-price" name="priceAmount" type="number" required min="0" max="99999" step="1" inputmode="numeric" placeholder="${isEn ? 'e.g. 145 or 0' : 'z. B. 145 oder 0'}" />
            </div>
            <div class="board-field">
              <label for="bf-currency">${isEn ? 'Currency' : 'Währung'}</label>
              <select id="bf-currency" name="currency">
                ${BOARD_CURRENCY_OPTIONS.map((c) => `<option value="${c}"${c === 'EUR' ? ' selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
      </div>
      <div id="bf-live-matches" class="board-live-matches" data-board-live-matches hidden></div>
      <div class="board-grid-2">
        <div class="board-field">
          <label for="bf-name">${isEn ? 'First name / alias *' : 'Vorname / Anzeigename *'}</label>
          <div class="board-name-row">
            <input id="bf-name" name="displayName" type="text" required minlength="2" maxlength="${BOARD_DISPLAY_NAME_MAX_LENGTH}" placeholder="${isEn ? 'e.g. Smooth Whip' : 'z. B. Smooth Whip'}" />
            <button type="button" class="board-alias-roll" id="bf-name-roll" data-board-alias-roll title="${isEn ? 'Roll a new WCS alias' : 'Neuen WCS-Namen würfeln'}" aria-label="${isEn ? 'Roll a new WCS alias' : 'Neuen WCS-Namen würfeln'}">${DICE_ICON_SVG}</button>
          </div>
        </div>
        <div class="board-field">
          <div class="board-label-row">
            <label for="bf-email">${isEn ? 'Email (stays private) *' : 'E-Mail (bleibt privat) *'}</label>
            <button type="button" class="board-info-toggle" id="bf-privacy-toggle" data-board-privacy-toggle aria-expanded="false" aria-controls="bf-privacy-info" title="${isEn ? 'Show privacy notice' : 'Datenschutzhinweis anzeigen'}" aria-label="${isEn ? 'Show privacy notice' : 'Datenschutzhinweis anzeigen'}">${INFO_ICON_SVG}</button>
          </div>
          <input id="bf-email" name="email" type="email" required maxlength="160" placeholder="name@example.com" />
        </div>
      </div>
      <div id="bf-privacy-info" class="board-privacy-box" role="note" hidden>${
        isEn
          ? '<strong>Privacy:</strong> Your email stays private and is only used for confirmation, inquiries (via Reply-To), and your management links. It is deleted automatically after the event ends – for posts without an end date after <strong>30 days</strong> (extendable via reminder email) or anytime immediately via your delete link.'
          : '<strong>Datenschutz:</strong> Deine E-Mail bleibt privat und wird nur für Bestätigung, Anfragen (per Reply-To) und deine Verwaltungslinks genutzt. Sie wird automatisch nach Event-Ende gelöscht – bei Einträgen ohne Enddatum nach <strong>30 Tagen</strong> (auf Wunsch per Erinnerungs-Mail verlängerbar) oder jederzeit sofort über deinen Löschlink.'
      }</div>
      <div class="board-field">
        <label for="bf-summary-preview">${isEn ? 'Preview text (automatic)' : 'Vorschau-Text (automatisch)'}</label>
        <div class="board-name-row board-summary-row">
          <textarea id="bf-summary-preview" class="board-summary-preview" rows="2" readonly></textarea>
          <button type="button" class="board-alias-roll" id="bf-summary-roll" data-board-summary-roll title="${isEn ? 'Roll a different phrasing' : 'Andere Formulierung würfeln'}" aria-label="${isEn ? 'Roll a different phrasing' : 'Andere Formulierung würfeln'}">${DICE_ICON_SVG}</button>
        </div>
      </div>
      </div>
      <p class="board-disclaimer" id="bf-disclaimer">${
        isEn
          ? 'Community board only: pay directly &amp; verify name transfer with the organizer. Max. face value. No payment handling or liability.'
          : 'Nur schwarzes Brett: Zahlung &amp; Namensänderung direkt mit dem Veranstalter klären. Max. Originalpreis. Keine Haftung.'
      }</p>
      <div id="bf-feedback" hidden></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:0.85rem">
        <button type="button" class="btn" id="board-composer-cancel">${isEn ? 'Cancel' : 'Abbrechen'}</button>
        <button type="submit" class="btn btn-primary" id="bf-submit" disabled>${isEn ? 'Post entry' : 'Eintrag absenden'}</button>
      </div>
    </form>
  </div>
</div>
<div id="board-msg-modal" class="board-modal-backdrop" hidden>
  <div class="board-modal" role="dialog" aria-modal="true" aria-labelledby="board-msg-title">
    <div class="board-modal-head">
      <h3 id="board-msg-title">${isEn ? 'Send message' : 'Nachricht senden'}</h3>
      <button type="button" class="btn" id="board-msg-close" aria-label="Close">×</button>
    </div>
    <form id="board-msg-form">
      <input type="text" name="hp" class="board-hp" tabindex="-1" autocomplete="off" />
      <input type="hidden" name="postId" id="bm-post-id" />
      <p class="board-sub" id="bm-target-label" style="margin-bottom:0.75rem"></p>
      <div class="board-grid-2">
        <div class="board-field">
          <label for="bm-name">${isEn ? 'Your name *' : 'Dein Name *'}</label>
          <input id="bm-name" name="senderName" type="text" required minlength="2" maxlength="48" />
        </div>
        <div class="board-field">
          <label for="bm-email">${isEn ? 'Your email *' : 'Deine E-Mail *'}</label>
          <input id="bm-email" name="senderEmail" type="email" required maxlength="160" />
        </div>
      </div>
      <div class="board-field">
        <label for="bm-message">${isEn ? 'Message *' : 'Nachricht *'}</label>
        <textarea id="bm-message" name="message" rows="3" required minlength="8" maxlength="900"></textarea>
      </div>
      <p class="board-disclaimer">${
        isEn
          ? 'Your email is sent as Reply-To only so the other person can answer directly.'
          : 'Deine E-Mail wird nur als Reply-To übermittelt, damit die Person direkt antworten kann.'
      }</p>
      <div id="bm-feedback" hidden></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:0.85rem">
        <button type="submit" class="btn btn-primary" id="bm-submit">${isEn ? 'Send inquiry' : 'Anfrage senden'}</button>
      </div>
    </form>
  </div>
</div>
<div id="board-report-modal" class="board-modal-backdrop" hidden>
  <div class="board-modal" role="dialog" aria-modal="true" aria-labelledby="board-report-title">
    <div class="board-modal-head">
      <h3 id="board-report-title">${isEn ? 'Report post' : 'Eintrag melden'}</h3>
      <button type="button" class="btn" id="board-report-close" aria-label="Close">×</button>
    </div>
    <form id="board-report-form">
      <input type="text" name="hp" class="board-hp" tabindex="-1" autocomplete="off" />
      <input type="hidden" name="postId" id="br-post-id" />
      <div class="board-field">
        <label for="br-category">${isEn ? 'Reason' : 'Grund'}</label>
        <select id="br-category" name="category">
          <option value="Suspicious / possible scam">${isEn ? 'Suspicious / possible scam' : 'Verdächtig / möglicher Betrug'}</option>
          <option value="Overpriced / above face value">${isEn ? 'Overpriced / above face value' : 'Überteuert / über Originalpreis'}</option>
          <option value="Already taken / outdated">${isEn ? 'Already taken / outdated' : 'Bereits vergeben / veraltet'}</option>
          <option value="Spam / off-topic">${isEn ? 'Spam / off-topic' : 'Spam / unpassender Inhalt'}</option>
          <option value="Other">${isEn ? 'Other' : 'Sonstiges'}</option>
        </select>
      </div>
      <div class="board-field">
        <label for="br-note">${isEn ? 'Short details (optional)' : 'Kurze Info (optional)'}</label>
        <textarea id="br-note" name="note" rows="2" maxlength="220" placeholder="${isEn ? 'Why should we review this post?' : 'Warum sollen wir den Eintrag prüfen?'}"></textarea>
      </div>
      <div id="br-feedback" hidden></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:0.85rem">
        <button type="submit" class="btn btn-primary" id="br-submit">${isEn ? 'Send report' : 'Meldung senden'}</button>
      </div>
    </form>
  </div>
</div>`;
}

export function getBoardInlineScript(brandId: string, locale: Locale): string {
  const isEn = locale === 'en';
  if (brandId !== 'sugarpush') {
    return `(function () {
      var bridge = document.getElementById('hannover-board-bridge');
      if (!bridge) return;
      var eventId = bridge.getAttribute('data-board-event-id') || '';
      var url = bridge.getAttribute('data-board-bridge-url') || '';
      if (!eventId || !url) return;
      fetch('/api/board?eventId=' + encodeURIComponent(eventId), { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (!data || !data.ok || !Array.isArray(data.posts) || data.posts.length === 0) return;
          var tickets = 0, pairup = 0;
          data.posts.forEach(function (p) { if (p.boardType === 'ticket') tickets++; else if (p.boardType === 'pairup') pairup++; });
          var parts = [];
          if (tickets > 0) parts.push(tickets + ' ' + (tickets === 1 ? 'Ticket' : 'Tickets'));
          if (pairup > 0) parts.push(pairup + ' Partner');
          if (!parts.length) return;
          bridge.innerHTML = '<span><strong>' + parts.join(' · ') + '</strong> für dieses Event auf <strong>sugarpush.dance</strong></span>' +
            '<a class="btn" href="' + url.replace(/"/g, '&quot;') + '" target="_blank" rel="noopener" data-umami-event="Pinnwand-Sprung" data-umami-event-quelle="bridge">Pinnwand öffnen ↗</a>';
          bridge.hidden = false;
          var topBadge = document.getElementById('detail-board-badge');
          if (topBadge) {
            topBadge.classList.remove('badge-board-ghost');
            topBadge.textContent = parts.join(' · ') + ' ↗';
            topBadge.hidden = false;
          }
        })
        .catch(function () {});
    })();`;
  }

  return `(function () {
    var root = document.getElementById('board');
    if (!root) return;
    var isEn = ${isEn ? 'true' : 'false'};
    var eventId = root.getAttribute('data-board-event-id') || '';
    var eventTitle = root.getAttribute('data-board-event-title') || '';
    var eventPath = root.getAttribute('data-board-event-path') || '/';
    var eventEnd = root.getAttribute('data-board-event-end') || '';
    var defaultPriceAmount = root.getAttribute('data-board-event-price-amount') || '';
    var defaultPriceCurrency = root.getAttribute('data-board-event-price-currency') || 'EUR';
    var isUrgent = root.getAttribute('data-board-urgent') === '1';
    var locale = root.getAttribute('data-board-locale') || 'en';
    var bodyEl = document.getElementById('board-body');
    var hashBanner = document.getElementById('board-hash-banner');
    var compModal = document.getElementById('board-composer-modal');
    var compForm = document.getElementById('board-composer-form');
    var msgModal = document.getElementById('board-msg-modal');
    var msgForm = document.getElementById('board-msg-form');
    var repModal = document.getElementById('board-report-modal');
    var repForm = document.getElementById('board-report-form');
    var lastReportBtn = null;
    var activeFilter = 'all';
    var activeType = '';
    var activeDirection = '';
    var showAllPosts = false;
    var pendingReplyPostId = '';
    var pendingReplyOpenModal = true;
    var highlightedPostId = '';
    var PREVIEW_LIMIT = 3;
    var posts = [];

    function escHtml(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function badgeLabel(p) {
      var role = p.role === 'leader' ? 'Leader' : p.role === 'follower' ? 'Follower' : (isEn ? 'Any role' : 'Egal');
      if (p.boardType === 'ticket') {
        if (p.ticketKind === 'couple_both') {
          return p.direction === 'offer'
            ? (isEn ? 'Couple pass offer · both spots' : 'Couple-Ticket Angebot · beide Plätze')
            : (isEn ? 'Couple pass request · both spots' : 'Couple-Ticket Gesuch · beide Plätze');
        }
        if (p.ticketKind === 'couple_part') {
          return p.direction === 'offer'
            ? (isEn ? 'Couple pass offer · ' : 'Couple-Ticket Angebot · ') + role
            : (isEn ? 'Couple pass request · ' : 'Couple-Ticket Gesuch · ') + role;
        }
        return p.direction === 'offer' ? (isEn ? 'Ticket offer · ' : 'Ticket-Angebot · ') + role : (isEn ? 'Ticket request · ' : 'Ticket-Gesuch · ') + role;
      }
      return p.direction === 'offer' ? (isEn ? 'Offering as ' : 'Biete mich als ') + role + (isEn ? '' : ' an') : (isEn ? 'Looking for ' : 'Suche ') + role;
    }

    function setFormDone(form, submitBtn, fb, message, onClose) {
      form.querySelectorAll('input, select, textarea, button[data-btype]').forEach(function (el) {
        if (el !== submitBtn) el.disabled = true;
      });
      fb.className = 'board-status-banner';
      fb.textContent = message;
      fb.hidden = false;
      submitBtn.disabled = false;
      submitBtn.setAttribute('data-done', '1');
      submitBtn.type = 'button';
      submitBtn.textContent = isEn ? 'Close' : 'Schließen';
      submitBtn.onclick = function () { onClose(); };
    }

    function resetForm(form, submitBtn, defaultLabel, fb) {
      form.reset();
      form.querySelectorAll('input, select, textarea, button[data-btype]').forEach(function (el) {
        el.disabled = false;
      });
      if (fb) fb.hidden = true;
      submitBtn.disabled = false;
      submitBtn.removeAttribute('data-done');
      submitBtn.type = 'submit';
      submitBtn.textContent = defaultLabel;
      submitBtn.onclick = null;
    }

    var ALIAS_ADJ = ${JSON.stringify(BOARD_ALIAS_ADJECTIVES)};
    var ALIAS_NOUN = ${JSON.stringify(BOARD_ALIAS_NOUNS)};
    function rollBoardAlias(exclude) {
      var prev = String(exclude || '').trim().toLowerCase();
      for (var i = 0; i < 8; i++) {
        var adj = ALIAS_ADJ[Math.floor(Math.random() * ALIAS_ADJ.length)];
        var noun = ALIAS_NOUN[Math.floor(Math.random() * ALIAS_NOUN.length)];
        var cand = adj + ' ' + noun;
        if (cand.toLowerCase() !== prev) return cand;
      }
      return ALIAS_ADJ[0] + ' ' + ALIAS_NOUN[0];
    }
    var bfNameRollBtn = document.getElementById('bf-name-roll');
    if (bfNameRollBtn) {
      bfNameRollBtn.addEventListener('click', function () {
        var ni = document.getElementById('bf-name');
        if (ni) ni.value = rollBoardAlias(ni.value);
      });
    }

    var SUMMARY_TPL = ${JSON.stringify(BOARD_SUMMARY_TEMPLATES[isEn ? 'en' : 'de'])};
    var SUMMARY_COUNT = 20;
    var PURPOSE_OPTS = ${JSON.stringify(BOARD_PAIRUP_PURPOSE_OPTIONS)};
    var PURPOSE_LABELS = ${JSON.stringify(BOARD_PAIRUP_PURPOSE_LABELS[isEn ? 'en' : 'de'])};
    var PURPOSE_PHRASES = ${JSON.stringify(BOARD_PAIRUP_PURPOSE_PHRASES[isEn ? 'en' : 'de'])};
    var activePurposes = ['registration'];
    function normalizePurposes(raw) {
      var arr = Array.isArray(raw) ? raw : String(raw || '').split(',');
      var set = {};
      for (var i = 0; i < arr.length; i++) {
        var v = String(arr[i] || '').trim().toLowerCase();
        if (v) set[v] = true;
      }
      return PURPOSE_OPTS.filter(function (o) { return !!set[o]; });
    }
    function purposePhrase(raw) {
      var norm = normalizePurposes(raw);
      return norm.length ? (PURPOSE_PHRASES[norm.join(',')] || '') : '';
    }
    function syncComposerPurposeChips() {
      if (!compModal) return;
      compModal.querySelectorAll('[data-bf-purpose]').forEach(function (btn) {
        var key = btn.getAttribute('data-bf-purpose');
        btn.setAttribute('aria-pressed', activePurposes.indexOf(key) >= 0 ? 'true' : 'false');
      });
    }
    if (compModal) {
      compModal.querySelectorAll('[data-bf-purpose]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var key = btn.getAttribute('data-bf-purpose');
          var idx = activePurposes.indexOf(key);
          if (idx >= 0) {
            if (activePurposes.length <= 1) return;
            activePurposes = activePurposes.filter(function (x) { return x !== key; });
          } else {
            activePurposes = PURPOSE_OPTS.filter(function (o) { return activePurposes.indexOf(o) >= 0 || o === key; });
          }
          syncComposerPurposeChips();
          updateComposerPreview();
        });
      });
    }
    var CURR_SYM = { EUR: '€', GBP: '£', USD: '$', CHF: 'CHF', SEK: 'SEK', NOK: 'NOK', DKK: 'DKK', CZK: 'CZK', HUF: 'Ft', PLN: 'zł' };
    var activeSummaryVariant = Math.floor(Math.random() * SUMMARY_COUNT);
    function hashSummaryIdx(seed, mod) {
      if (mod <= 1) return 0;
      var h = 2166136261;
      var s = String(seed || '');
      for (var k = 0; k < s.length; k++) {
        h ^= s.charCodeAt(k);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0) % mod;
    }
    function pickSummaryVariant(exclude) {
      var next = Math.floor(Math.random() * SUMMARY_COUNT);
      if (typeof exclude === 'number' && next === exclude) {
        next = (next + 1 + Math.floor(Math.random() * (SUMMARY_COUNT - 1))) % SUMMARY_COUNT;
      }
      return next;
    }
    function formatPreviewPrice(amount, currency) {
      var clean = String(amount || '').trim();
      if (!clean || !/^[0-9]+$/.test(clean)) return '';
      var sym = CURR_SYM[currency] || currency || '€';
      return clean + ' ' + sym;
    }
    var TK_OPTS = ['couple_part', 'couple_both', 'single', 'party'];
    function normalizeTicketKinds(raw) {
      var arr = Array.isArray(raw) ? raw : String(raw || '').split(',');
      var seen = {};
      for (var i = 0; i < arr.length; i++) {
        var v = String(arr[i] || '').trim().toLowerCase();
        if (v) seen[v] = true;
      }
      return TK_OPTS.filter(function (o) { return !!seen[o]; });
    }
    var activeTicketKinds = [];
    function syncComposerTicketKindChips() {
      if (!compModal) return;
      compModal.querySelectorAll('[data-bf-tk]').forEach(function (btn) {
        var key = btn.getAttribute('data-bf-tk');
        btn.setAttribute('aria-pressed', activeTicketKinds.indexOf(key) >= 0 ? 'true' : 'false');
      });
    }
    if (compModal) {
      compModal.querySelectorAll('[data-bf-tk]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var key = btn.getAttribute('data-bf-tk');
          if (activeTicketKinds.indexOf(key) >= 0) {
            activeTicketKinds = activeTicketKinds.filter(function (x) { return x !== key; });
          } else {
            activeTicketKinds = TK_OPTS.filter(function (o) { return activeTicketKinds.indexOf(o) >= 0 || o === key; });
          }
          syncComposerTicketKindChips();
          syncComposerStep();
          updateComposerPreview();
        });
      });
    }
    function formatDisplayPrice(rawPrice) {
      var raw = String(rawPrice || '').trim();
      if (!raw) return '';
      if (/^\\d+(?:[.,]\\d{1,2})?$/.test(raw)) {
        var num = Number.parseFloat(raw.replace(',', '.'));
        if (isFinite(num)) return (Number.isInteger(num) ? String(num) : num.toFixed(2)) + ' €';
      }
      return raw;
    }
    function postSummary(p) {
      var name = String(p.displayName || '').trim() || (isEn ? 'Someone' : 'Jemand');
      var price = formatDisplayPrice(p.price);
      var level = String(p.level || '').trim();
      var roleWord = p.role === 'leader' ? 'Leader' : p.role === 'follower' ? 'Follower' : (isEn ? 'Switch / any role' : 'Switch / egal');
      var typeKey = p.boardType === 'ticket' ? 'ticket' : 'pairup';
      var dirKey = p.direction === 'offer' ? 'offer' : 'seek';
      var pool = (SUMMARY_TPL[typeKey] && SUMMARY_TPL[typeKey][dirKey]) || [];
      var explicitIdx = (typeof p.summaryVariant === 'number' && Math.floor(p.summaryVariant) === p.summaryVariant && p.summaryVariant >= 0 && p.summaryVariant < pool.length) ? p.summaryVariant : -1;
      var seed = String(p.id || '').trim() || [p.displayName, p.boardType, p.direction, p.ticketKind, p.role, p.level, p.price].join('|');
      var idx = explicitIdx >= 0 ? explicitIdx : hashSummaryIdx(seed, pool.length);
      var tpl = pool[idx] || '';
      if (typeKey === 'ticket') {
        var kinds = normalizeTicketKinds(p.ticketKind);
        var kindKey = kinds.join(',');
        var isSoleCoupleBoth = kindKey === 'couple_both';
        var hasSpecificRole = !isSoleCoupleBoth && (p.role === 'leader' || p.role === 'follower');
        var pricePart = price ? ((dirKey === 'seek' ? (isEn ? ' up to ' : ' bis ') : (isEn ? ' for ' : ' für ')) + price) : '';
        var formatTkItem = function (k) {
          if (isEn) {
            if (k === 'couple_both') return 'a full couple pass (both spots)';
            if (k === 'couple_part') return hasSpecificRole ? ('1 ' + roleWord + ' spot of a couple pass') : '1 spot of a couple pass';
            if (k === 'party') return hasSpecificRole ? ('a ' + roleWord + ' party pass') : 'a party pass';
            return hasSpecificRole ? ('a ' + roleWord + ' ticket') : 'a ticket';
          }
          if (k === 'couple_both') return 'ein komplettes Couple-Ticket (beide Plätze)';
          if (k === 'couple_part') return hasSpecificRole ? ('1 ' + roleWord + '-Platz eines Couple-Tickets') : '1 Platz eines Couple-Tickets';
          if (k === 'party') return hasSpecificRole ? ('1 ' + roleWord + ' Party Pass') : '1 Party Pass';
          return hasSpecificRole ? ('1 ' + roleWord + '-Ticket') : '1 Ticket';
        };
        var joinOr = function (items) {
          if (items.length <= 1) return items[0] || '';
          if (items.length === 2) return items[0] + (isEn ? ' or ' : ' oder ') + items[1];
          return items.slice(0, -1).join(', ') + (isEn ? ', or ' : ' oder ') + items[items.length - 1];
        };
        var noun = '';
        if (kinds.length === 0) {
          noun = formatTkItem('single');
        } else if (kinds.length === 1) {
          noun = formatTkItem(kinds[0]);
        } else if (kinds.length === 4) {
          noun = isEn
            ? (hasSpecificRole ? ('any matching ' + roleWord + ' ticket (Full, Couple spot, Both spots, or Party Pass)') : 'any matching ticket (Full, Couple spot, Both spots, or Party Pass)')
            : (hasSpecificRole ? ('1 passendes ' + roleWord + '-Ticket (Full, Couple-Platz, beide Plätze oder Party Pass)') : '1 passendes Ticket (Full, Couple-Platz, beide Plätze oder Party Pass)');
        } else if (kindKey === 'couple_part,single,party') {
          noun = isEn
            ? (hasSpecificRole ? ('any matching ' + roleWord + ' ticket (Full, Couple spot, or Party Pass)') : 'any matching ticket (Full, Couple spot, or Party Pass)')
            : (hasSpecificRole ? ('1 passendes ' + roleWord + '-Ticket (Full, Couple-Platz oder Party Pass)') : '1 passendes Ticket (Full, Couple-Platz oder Party Pass)');
        } else {
          var dispOrder = ['single', 'couple_part', 'couple_both', 'party'];
          var ordered = dispOrder.filter(function (k) { return kinds.indexOf(k) >= 0; });
          noun = joinOr(ordered.map(formatTkItem));
        }
        return tpl
          .replace(/\{name\}/g, name)
          .replace(/\{noun\}/g, noun)
          .replace(/\{role\}/g, '')
          .replace(/\{price\}/g, pricePart)
          .replace(/\{level\}/g, '');
      }
      var purposesNorm = normalizePurposes(p.pairupPurposes);
      var placeLevelOnStrictly = !!(level && purposesNorm.indexOf('strictly') >= 0);
      var roleWithLevel = (level && !placeLevelOnStrictly) ? (level + ' ' + roleWord) : roleWord;
      var rendered = tpl
        .replace(/\{name\}/g, name)
        .replace(/\{noun\}/g, '')
        .replace(/\{role\}/g, roleWithLevel)
        .replace(/\{price\}/g, '')
        .replace(/\{level\}/g, '');
      var pp = purposePhrase(p.pairupPurposes);
      if (placeLevelOnStrictly && pp) {
        pp = pp.replace('Strictly', level + ' Strictly');
      }
      if (!pp) return rendered;
      return rendered.slice(-1) === '.' ? (rendered.slice(0, -1) + ' ' + pp + '.') : (rendered + ' ' + pp);
    }
    var AVATAR_PALETTES = ${JSON.stringify(BOARD_AVATAR_PALETTES)};
    var AVATAR_POOL_SVGS = ${JSON.stringify(BOARD_AVATAR_POOL_SVGS)};
    var AVATAR_PATTERNS = ['dots', 'waves', 'slot', 'stripes', 'sparks'];
    function avatarPoolKey(p) {
      if (p.boardType === 'ticket') {
        var toks = String(p.ticketKind || '').split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
        if (toks.length === 1 && toks[0] === 'couple_both') return 'couple_both';
        if (toks.indexOf('single') >= 0) return 'single';
        if (toks.indexOf('couple_part') >= 0) return 'couple_part';
        if (toks.indexOf('couple_both') >= 0) return 'couple_both';
        if (toks.indexOf('party') >= 0) return 'party';
        return 'single';
      }
      var purposes = normalizePurposes(p.pairupPurposes);
      if (purposes.indexOf('strictly') >= 0) return 'strictly';
      if (purposes.indexOf('hangout') >= 0) return 'hangout';
      return 'registration';
    }
    function boardAvatarSvg(p) {
      var seed = String(p.id || '').trim() || String(p.displayName || '').trim() || 'board';
      var pal = AVATAR_PALETTES[hashSummaryIdx(seed, AVATAR_PALETTES.length)];
      var pat = AVATAR_PATTERNS[hashSummaryIdx(seed + ':pat', AVATAR_PATTERNS.length)];
      var clipId = 'ba-' + hashSummaryIdx(seed + ':clip', 999999);
      var patSvg = '';
      if (pat === 'dots') patSvg = '<circle cx="9" cy="10" r="2.2" fill="' + pal.accent + '" opacity="0.24"/><circle cx="31" cy="12" r="1.6" fill="' + pal.accent + '" opacity="0.2"/><circle cx="11" cy="30" r="1.8" fill="' + pal.accent + '" opacity="0.2"/>';
      else if (pat === 'waves') patSvg = '<path d="M-2 13Q8 8 18 13T42 13" fill="none" stroke="' + pal.accent + '" stroke-width="1.5" opacity="0.22"/><path d="M-2 29Q8 24 18 29T42 29" fill="none" stroke="' + pal.accent + '" stroke-width="1.5" opacity="0.18"/>';
      else if (pat === 'slot') patSvg = '<line x1="2" y1="30" x2="38" y2="30" stroke="' + pal.accent + '" stroke-width="1.3" opacity="0.24"/><line x1="2" y1="10" x2="38" y2="10" stroke="' + pal.accent + '" stroke-width="1.1" opacity="0.16"/>';
      else if (pat === 'stripes') patSvg = '<path d="M-4 16L16 -4M6 44L44 6M-4 32L32 -4" stroke="' + pal.accent + '" stroke-width="1.8" opacity="0.16"/>';
      else patSvg = '<path d="M9 7l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="' + pal.accent + '" opacity="0.28"/><path d="M30 8l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z" fill="' + pal.accent + '" opacity="0.22"/>';
      var poolKey = avatarPoolKey(p);
      var pool = AVATAR_POOL_SVGS[poolKey] || AVATAR_POOL_SVGS.registration;
      var variantSeed = (typeof p.summaryVariant === 'number' && Math.floor(p.summaryVariant) === p.summaryVariant) ? (seed + ':m:' + p.summaryVariant) : (seed + ':m');
      var rawMotif = pool[hashSummaryIdx(variantSeed, pool.length)] || pool[0] || '';
      var motifSvg = String(rawMotif).replace(/\\{\\{A\\}\\}/g, pal.accent);
      var purposes = p.boardType === 'pairup' ? normalizePurposes(p.pairupPurposes) : [];
      var badgeKind = p.boardType === 'ticket' ? 'ticket' : purposes.indexOf('strictly') >= 0 ? 'strictly' : purposes.indexOf('hangout') >= 0 ? 'hangout' : 'registration';
      var badgeIcon = '<path d="M29 32.3l2 2 4.2-4.4" fill="none" stroke="' + pal.bg + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
      if (badgeKind === 'ticket') badgeIcon = '<path d="M27.8 30.2h8.4v1.3a.8.8 0 0 0 0 1.6v1.3h-8.4v-1.3a.8.8 0 0 0 0-1.6z" fill="' + pal.bg + '"/>';
      else if (badgeKind === 'strictly') badgeIcon = '<path d="M32 27.6l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="' + pal.bg + '"/>';
      else if (badgeKind === 'hangout') badgeIcon = '<path d="M33.6 28.2v5.1a1.5 1.5 0 1 1-1.1-1.45v-2.8l-2.4.7v4.1a1.5 1.5 0 1 1-1.1-1.45v-3.5l4.6-1.3z" fill="' + pal.bg + '"/>';
      return '<svg class="board-avatar-svg" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false"><defs><clipPath id="' + clipId + '"><circle cx="20" cy="20" r="19"/></clipPath></defs><g clip-path="url(#' + clipId + ')"><rect width="40" height="40" fill="' + pal.bg + '"/>' + patSvg + '<g transform="translate(8.4 7.8) scale(0.95)" fill="none" stroke="' + pal.fg + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" color="' + pal.fg + '">' + motifSvg + '</g></g><circle cx="32" cy="32" r="7.5" fill="#ffffff" stroke="' + pal.bg + '" stroke-width="1.5"/>' + badgeIcon + '</svg>';
    }
    function syncComposerStep() {
      var ready = !!(activeType && activeDirection);
      var hintEl = document.getElementById('bf-pick-hint');
      var wrapEl = document.getElementById('bf-details-wrap');
      var submitEl = document.getElementById('bf-submit');
      if (hintEl) hintEl.hidden = ready;
      if (wrapEl) wrapEl.hidden = !ready;
      if (submitEl && submitEl.getAttribute('data-done') !== '1') submitEl.disabled = !ready;
      var isTicket = activeType === 'ticket';
      var isSeek = activeDirection === 'seek';
      var tkWrap = document.getElementById('bf-ticket-kind-wrap');
      var tkMultiWrap = document.getElementById('bf-ticket-kinds-wrap');
      var tkEl = document.getElementById('bf-ticket-kind');
      var priceWrap = document.getElementById('bf-price-wrap');
      var priceEl = document.getElementById('bf-price');
      var priceLabel = document.getElementById('bf-price-label');
      var lvlWrap = document.getElementById('bf-level-wrap');
      var ppWrap = document.getElementById('bf-purposes-wrap');
      if (tkWrap) tkWrap.hidden = !isTicket || isSeek;
      if (tkMultiWrap) tkMultiWrap.hidden = !isTicket || !isSeek;
      if (tkEl) tkEl.required = ready && isTicket && !isSeek;
      if (priceWrap) priceWrap.hidden = !isTicket;
      if (priceEl) priceEl.required = ready && isTicket;
      if (priceLabel) {
        priceLabel.textContent = isSeek
          ? (isEn ? 'Max budget *' : 'Max. Budget *')
          : (isEn ? 'Price (max. face value) *' : 'Preis (max. Originalpreis) *');
      }
      if (lvlWrap) lvlWrap.hidden = isTicket;
      if (ppWrap) ppWrap.hidden = isTicket;
      var rwEl = document.getElementById('bf-role-wrap');
      var roleEl = document.getElementById('bf-role');
      var roleLabel = document.getElementById('bf-role-label');
      if (rwEl) rwEl.hidden = false;
      if (roleEl) roleEl.required = ready;
      if (roleLabel) {
        roleLabel.textContent = isSeek
          ? (isEn ? 'Seek role *' : 'Suche Rolle *')
          : (isEn ? 'Offer role *' : 'Biete Rolle *');
      }
    }
    var bfLiveMatchesEl = document.getElementById('bf-live-matches');
    var matchesExpanded = false;
    var lastLiveMatchKey = '';
    var SPARKLE_SVG = ${JSON.stringify(SPARKLE_ICON_SVG)};
    var LIVE_MATCH_CAP = ${BOARD_LIVE_MATCH_MAX_RESULTS};
    var WSDC_LVL_LIST = ${JSON.stringify(WSDC_LEVELS.map((l) => l.toLowerCase()))};
    function splitCsvValues(raw) {
      if (Array.isArray(raw)) return raw.map(function (v) { return String(v || '').trim().toLowerCase(); }).filter(Boolean);
      return String(raw || '').split(',').map(function (v) { return v.trim().toLowerCase(); }).filter(Boolean);
    }
    function wsdcLvlIdx(lvl) {
      var c = String(lvl || '').trim().toLowerCase();
      if (!c) return -1;
      return WSDC_LVL_LIST.indexOf(c);
    }
    function matchTicketKindLabel(k) {
      if (k === 'couple_part') return isEn ? 'Couple pass (1 spot)' : 'Couple-Ticket (1 Teil)';
      if (k === 'couple_both') return isEn ? 'Couple pass (both)' : 'Couple-Ticket (beide)';
      if (k === 'single') return isEn ? 'Full Pass' : 'Full Pass';
      if (k === 'party') return 'Party Pass';
      return 'Ticket';
    }
    function evalPairupLvlMatch(seekLvl, offerLvl) {
      var s = wsdcLvlIdx(seekLvl);
      var o = wsdcLvlIdx(offerLvl);
      if (s < 0 || o < 0) return 'unspecified';
      if (s === o) return 'exact';
      if (o === 0 && s === 1) return 'newcomer_in_novice';
      return 'incompatible';
    }
    function lvlMatchRank(kind) {
      if (!kind || kind === 'exact') return 0;
      if (kind === 'newcomer_in_novice') return 1;
      if (kind === 'unspecified') return 2;
      return 3;
    }
    function findLiveMatches() {
      if (!compForm || !activeType || !activeDirection) return [];
      var roleEl = compForm.role;
      var chosenRole = roleEl ? String(roleEl.value || '').trim().toLowerCase() : '';
      if (!chosenRole) return [];
      var isTicket = activeType === 'ticket';
      var tkEl = document.getElementById('bf-ticket-kind');
      var draftKinds = isTicket
        ? splitCsvValues(activeDirection === 'seek' ? activeTicketKinds : ((tkEl && tkEl.value) || ''))
        : [];
      var draftPurposes = !isTicket ? splitCsvValues(activePurposes) : [];
      if (isTicket && draftKinds.length === 0) return [];
      if (!isTicket && draftPurposes.length === 0) return [];
      var lvlEl = compForm.level;
      var draftLvl = !isTicket && lvlEl ? String(lvlEl.value || '').trim() : '';
      var draftLvlIdx = !isTicket ? wsdcLvlIdx(draftLvl) : -1;
      var out = [];
      for (var i = 0; i < posts.length; i++) {
        var p = posts[i];
        if (!p || p.boardType !== activeType || p.direction === activeDirection) continue;
        var pRole = String(p.role || 'any').toLowerCase();
        if (chosenRole !== 'any' && pRole !== 'any' && chosenRole !== pRole) continue;
        var overlap = 0;
        var draftCount = 0;
        var lvlDist = null;
        var lvlMatch = null;
        if (isTicket) {
          var pKinds = splitCsvValues(p.ticketKind);
          draftCount = draftKinds.length;
          for (var j = 0; j < draftKinds.length; j++) {
            if (pKinds.indexOf(draftKinds[j]) >= 0) overlap++;
          }
          if (overlap === 0) continue;
        } else {
          var pPurposes = splitCsvValues(p.pairupPurposes);
          if (pPurposes.length === 0) pPurposes = ['registration'];
          var shared = [];
          draftCount = draftPurposes.length;
          for (var k = 0; k < draftPurposes.length; k++) {
            if (pPurposes.indexOf(draftPurposes[k]) >= 0) shared.push(draftPurposes[k]);
          }
          overlap = shared.length;
          if (overlap === 0) continue;
          var seekLvl = activeDirection === 'seek' ? draftLvl : p.level;
          var offerLvl = activeDirection === 'offer' ? draftLvl : p.level;
          lvlMatch = evalPairupLvlMatch(seekLvl, offerLvl);
          var isStrictlyOnly = shared.length === 1 && shared[0] === 'strictly';
          if (isStrictlyOnly && lvlMatch === 'incompatible') continue;
          var pLvlIdx = wsdcLvlIdx(p.level);
          if (draftLvlIdx >= 0 && pLvlIdx >= 0) lvlDist = Math.abs(draftLvlIdx - pLvlIdx);
        }
        out.push({ post: p, overlap: overlap, draftCount: draftCount, lvlDist: lvlDist, lvlMatch: lvlMatch });
      }
      out.sort(function (a, b) {
        if (b.overlap !== a.overlap) return b.overlap - a.overlap;
        var rDiff = lvlMatchRank(a.lvlMatch) - lvlMatchRank(b.lvlMatch);
        if (rDiff !== 0) return rDiff;
        if (a.lvlDist !== b.lvlDist) {
          if (a.lvlDist === null) return 1;
          if (b.lvlDist === null) return -1;
          return a.lvlDist - b.lvlDist;
        }
        return String(a.post.createdAt || '').localeCompare(String(b.post.createdAt || ''));
      });
      return out.slice(0, LIVE_MATCH_CAP);
    }
    function parseBoardTs(iso) {
      var raw = String(iso || '').trim();
      var normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(raw)
        ? (raw.replace(' ', 'T') + 'Z')
        : raw;
      return Date.parse(normalized);
    }
    function matchAge(iso) {
      var ts = parseBoardTs(iso);
      if (!isFinite(ts)) return '';
      var mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
      if (mins < 1) return isEn ? 'just now' : 'gerade eben';
      if (mins < 60) return isEn ? (mins + ' min ago') : ('vor ' + mins + ' Min.');
      var hrs = Math.floor(mins / 60);
      if (hrs < 24) return isEn ? (hrs + ' hr ago') : ('vor ' + hrs + ' Std.');
      var days = Math.floor(hrs / 24);
      return isEn ? (days + (days === 1 ? ' day ago' : ' days ago')) : ('vor ' + days + (days === 1 ? ' Tag' : ' Tagen'));
    }
    function renderMatchCardHtml(m) {
      var p = m.post;
      var tag = p.boardType === 'pairup'
        ? (m.overlap + '/' + m.draftCount + (isEn ? ' purposes' : ' Zwecke'))
        : matchTicketKindLabel(splitCsvValues(p.ticketKind)[0] || '');
      if (p.boardType === 'pairup' && m.lvlMatch === 'newcomer_in_novice') {
        tag += ' · Newcomer → Novice';
      }
      var meta = [];
      if (p.boardType === 'pairup' && p.level) meta.push(p.level);
      var r = String(p.role || 'any').toLowerCase();
      meta.push(r === 'leader' ? 'Leader' : r === 'follower' ? 'Follower' : (isEn ? 'Switch / Any' : 'Switch / Egal'));
      var age = matchAge(p.createdAt);
      if (age) meta.push(age);
      return '<div class="board-match-card" data-board-match-card="' + escHtml(p.id) + '">' +
        '<div class="board-match-card-body">' +
          '<div class="board-match-card-top">' +
            '<span class="board-match-card-name">' + escHtml(p.displayName) + '</span>' +
            '<span class="board-match-card-tag">' + escHtml(tag) + '</span>' +
          '</div>' +
          '<p class="board-match-card-summary">' + escHtml(postSummary(p)) + '</p>' +
          '<p class="board-match-card-meta">' + escHtml(meta.join(' · ')) + '</p>' +
        '</div>' +
        '<button type="button" class="board-match-card-btn" data-match-contact="' + escHtml(p.id) + '">' + (isEn ? 'Message' : 'Schreiben') + '</button>' +
      '</div>';
    }
    function updateLiveMatches() {
      if (!bfLiveMatchesEl) return;
      var tkEl = document.getElementById('bf-ticket-kind');
      var roleEl = compForm && compForm.role;
      var lvlEl = compForm && compForm.level;
      var key = [activeType, activeDirection, roleEl ? roleEl.value : '', activeType === 'ticket' ? (activeDirection === 'seek' ? activeTicketKinds.join(',') : (tkEl ? tkEl.value : '')) : (activePurposes.join(',') + '#' + (lvlEl ? lvlEl.value : ''))].join('|');
      if (key !== lastLiveMatchKey) {
        matchesExpanded = false;
        lastLiveMatchKey = key;
      }
      var list = findLiveMatches();
      if (list.length === 0) {
        bfLiveMatchesEl.hidden = true;
        bfLiveMatchesEl.innerHTML = '';
        return;
      }
      var headText = list.length === 1
        ? (isEn ? '1 matching post already live' : 'Schon 1 passender Eintrag')
        : (isEn ? (list.length + ' matching posts already live – best match:') : ('Schon ' + list.length + ' passende Einträge – bester Treffer:'));
      var cardsHtml = renderMatchCardHtml(list[0]);
      if (matchesExpanded && list.length > 1) {
        for (var i = 1; i < list.length; i++) cardsHtml += renderMatchCardHtml(list[i]);
      }
      var toggleHtml = '';
      if (list.length > 1) {
        var rest = list.length - 1;
        var toggleLabel = matchesExpanded
          ? (isEn ? 'Show less' : 'Weniger anzeigen')
          : (isEn ? ('+ Show ' + rest + ' more matching ' + (rest === 1 ? 'post' : 'posts')) : ('+ ' + rest + ' weitere passende Einträge anzeigen'));
        toggleHtml = '<button type="button" class="board-live-matches-toggle" data-board-live-matches-toggle aria-expanded="' + (matchesExpanded ? 'true' : 'false') + '">' + escHtml(toggleLabel) + '</button>';
      }
      bfLiveMatchesEl.innerHTML =
        '<div class="board-live-matches-head"><span class="board-live-matches-icon">' + SPARKLE_SVG + '</span><span>' + escHtml(headText) + '</span></div>' +
        '<div class="board-live-matches-list">' + cardsHtml + '</div>' +
        toggleHtml;
      bfLiveMatchesEl.hidden = false;
      var tBtn = bfLiveMatchesEl.querySelector('[data-board-live-matches-toggle]');
      if (tBtn) {
        tBtn.addEventListener('click', function () {
          matchesExpanded = !matchesExpanded;
          updateLiveMatches();
        });
      }
      bfLiveMatchesEl.querySelectorAll('[data-match-contact]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var targetId = btn.getAttribute('data-match-contact');
          for (var j = 0; j < posts.length; j++) {
            if (posts[j].id === targetId) {
              closeComposer();
              openMsg(posts[j]);
              return;
            }
          }
        });
      });
    }
    function updateComposerPreview() {
      var prevEl = document.getElementById('bf-summary-preview');
      if (!prevEl || !compForm) return;
      if (!activeType || !activeDirection) {
        prevEl.value = '';
        updateLiveMatches();
        return;
      }
      var tkEl = document.getElementById('bf-ticket-kind');
      var chosenTk = activeType === 'ticket'
        ? (activeDirection === 'seek' ? activeTicketKinds.join(',') : ((tkEl && tkEl.value) || ''))
        : '';
      var roleEl = compForm.role;
      var priceEl = document.getElementById('bf-price');
      var currEl = document.getElementById('bf-currency');
      var lvlEl = compForm.level;
      var nameEl = document.getElementById('bf-name');
      prevEl.value = postSummary({
        displayName: (nameEl && nameEl.value.trim()) || (isEn ? 'Your name' : 'Dein Name'),
        boardType: activeType,
        direction: activeDirection,
        ticketKind: chosenTk,
        role: (roleEl && roleEl.value) || 'any',
        level: activeType === 'pairup' && lvlEl ? lvlEl.value : '',
        pairupPurposes: activeType === 'pairup' ? activePurposes : [],
        price: activeType === 'ticket' ? formatPreviewPrice(priceEl && priceEl.value, currEl && currEl.value) : '',
        summaryVariant: activeSummaryVariant
      });
      updateLiveMatches();
    }
    var bfPrivacyToggle = document.getElementById('bf-privacy-toggle');
    var bfPrivacyInfo = document.getElementById('bf-privacy-info');
    if (bfPrivacyToggle && bfPrivacyInfo) {
      bfPrivacyToggle.addEventListener('click', function () {
        var nowOpen = bfPrivacyInfo.hidden;
        bfPrivacyInfo.hidden = !nowOpen;
        bfPrivacyToggle.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      });
    }
    var bfSummaryRollBtn = document.getElementById('bf-summary-roll');
    if (bfSummaryRollBtn) {
      bfSummaryRollBtn.addEventListener('click', function () {
        activeSummaryVariant = pickSummaryVariant(activeSummaryVariant);
        updateComposerPreview();
      });
    }
    if (compForm) {
      compForm.addEventListener('input', updateComposerPreview);
      compForm.addEventListener('change', updateComposerPreview);
    }
    if (bfNameRollBtn) {
      bfNameRollBtn.addEventListener('click', updateComposerPreview);
    }

    function openComposer() {
      if (compModal) {
        var btn = document.getElementById('bf-submit');
        var fb = document.getElementById('bf-feedback');
        if (compForm && btn && btn.getAttribute('data-done') === '1') {
          resetForm(compForm, btn, isEn ? 'Send confirmation link' : 'Bestätigungslink senden', fb);
        } else if (fb) {
          fb.hidden = true;
        }
        activeType = '';
        activeDirection = '';
        compModal.querySelectorAll('[data-btype], [data-bdir]').forEach(function (b) {
          b.setAttribute('aria-pressed', 'false');
        });
        var tkReset = document.getElementById('bf-ticket-kind');
        if (tkReset) tkReset.value = '';
        activeTicketKinds = [];
        syncComposerTicketKindChips();
        var roleReset = document.getElementById('bf-role');
        if (roleReset) roleReset.value = '';
        var ni = document.getElementById('bf-name');
        if (ni && !String(ni.value || '').trim()) {
          ni.value = rollBoardAlias('');
        }
        var pi = document.getElementById('bf-price');
        var ci = document.getElementById('bf-currency');
        if (defaultPriceAmount && pi && !String(pi.value || '').trim()) {
          pi.value = defaultPriceAmount;
          if (ci) ci.value = defaultPriceCurrency || 'EUR';
        }
        if (bfPrivacyInfo) bfPrivacyInfo.hidden = true;
        if (bfPrivacyToggle) bfPrivacyToggle.setAttribute('aria-expanded', 'false');
        activePurposes = ['registration'];
        syncComposerPurposeChips();
        activeSummaryVariant = pickSummaryVariant();
        syncComposerStep();
        updateComposerPreview();
        compModal.hidden = false;
      }
    }
    function closeComposer() {
      if (compModal) compModal.hidden = true;
    }
    function openMsg(post) {
      if (!msgModal) return;
      var btn = document.getElementById('bm-submit');
      var fb = document.getElementById('bm-feedback');
      if (msgForm && btn) {
        resetForm(msgForm, btn, isEn ? 'Send inquiry' : 'Anfrage senden', fb);
      }
      document.getElementById('bm-post-id').value = post.id;
      document.getElementById('bm-target-label').textContent = badgeLabel(post) + ' · ' + post.displayName;
      msgModal.hidden = false;
    }
    function closeMsg() {
      if (msgModal) msgModal.hidden = true;
    }
    function openReport(postId, triggerBtn) {
      if (!repModal) return;
      lastReportBtn = triggerBtn || null;
      var btn = document.getElementById('br-submit');
      var fb = document.getElementById('br-feedback');
      if (repForm && btn) {
        resetForm(repForm, btn, isEn ? 'Send report' : 'Meldung senden', fb);
      }
      document.getElementById('br-post-id').value = postId;
      repModal.hidden = false;
    }
    function closeReport() {
      if (repModal) repModal.hidden = true;
    }

    function renderBoard() {
      if (!bodyEl) return;
      if (posts.length === 0) {
        if (isUrgent) {
          bodyEl.innerHTML =
            '<div class="board-head"><div><h2 class="board-title">' + (isEn ? 'On the waitlist?' : 'Auf der Warteliste?') + '</h2>' +
            '<p class="board-sub">' + (isEn ? 'No posts yet. Offer or request a ticket, or find someone to register with.' : 'Noch keine Einträge. Biete/suche ein Ticket oder finde jemanden zur gemeinsamen Anmeldung.') + '</p></div>' +
            '<button type="button" class="btn btn-primary" id="board-open-composer-btn">+ ' + (isEn ? 'New post' : 'Eintrag erstellen') + '</button></div>';
        } else {
          bodyEl.innerHTML =
            '<div class="board-head"><div><h2 class="board-title">${PIN_ICON_SVG}' + (isEn ? 'Waitlist &amp; Tickets' : 'Warteliste &amp; Tickets') + '</h2>' +
            '<p class="board-sub">' + (isEn ? 'No posts yet — need a ticket transfer or registration partner?' : 'Noch keine Einträge — Ticket abzugeben oder Anmeldepartner:in gesucht?') + '</p></div>' +
            '<button type="button" class="btn btn-primary" id="board-open-composer-btn">+ ' + (isEn ? 'New post' : 'Eintrag erstellen') + '</button></div>';
        }
        var openBtn = document.getElementById('board-open-composer-btn');
        if (openBtn) openBtn.addEventListener('click', openComposer);
        return;
      }

      var tCount = 0, pCount = 0;
      posts.forEach(function (p) { if (p.boardType === 'ticket') tCount++; else pCount++; });
      var filtered = posts.filter(function (p) { return activeFilter === 'all' || p.boardType === activeFilter; });
      var visible = showAllPosts ? filtered : filtered.slice(0, PREVIEW_LIMIT);
      var hiddenCount = filtered.length - visible.length;

      var html = '<div class="board-head"><div><h2 class="board-title">' + (isEn ? 'Waitlist &amp; Tickets Board' : 'Warteliste &amp; Tickets') + '</h2>' +
        '<p class="board-sub">' + (isEn ? 'Find a registration partner or take over an existing ticket.' : 'Finde jemanden zum gemeinsamen Anmelden oder übernimm ein Ticket.') + '</p></div>' +
        '<button type="button" class="btn btn-primary" id="board-open-composer-btn">+ ' + (isEn ? 'New post' : 'Eintrag erstellen') + '</button></div>';

      if (tCount > 0 && pCount > 0) {
        html += '<div class="board-filters">' +
          '<button type="button" class="board-pill" data-bfilter="all" aria-pressed="' + (activeFilter === 'all') + '">' + (isEn ? 'All' : 'Alle') + ' (' + posts.length + ')</button>' +
          '<button type="button" class="board-pill" data-bfilter="ticket" aria-pressed="' + (activeFilter === 'ticket') + '">Tickets (' + tCount + ')</button>' +
          '<button type="button" class="board-pill" data-bfilter="pairup" aria-pressed="' + (activeFilter === 'pairup') + '">' + (isEn ? 'Pair Up' : 'Partner') + ' (' + pCount + ')</button>' +
          '</div>';
      }

      var formatAge = function (iso) {
        var ts = parseBoardTs(iso);
        if (!isFinite(ts)) return '';
        var hrs = Math.floor(Math.max(0, Date.now() - ts) / 3600000);
        if (hrs < 1) return isEn ? 'just now' : 'gerade eben';
        if (hrs < 24) return isEn ? (hrs + 'h ago') : ('vor ' + hrs + ' Std.');
        var days = Math.floor(hrs / 24);
        if (isEn) return days + 'd ago';
        return days === 1 ? 'vor 1 Tag' : ('vor ' + days + ' Tagen');
      };

      html += '<div class="board-list">' + visible.map(function (p, i) {
        var metaParts = [escHtml(p.displayName)];
        var displayPrice = formatDisplayPrice(p.price);
        if (displayPrice) metaParts.push((isEn ? 'Price: ' : 'Preis: ') + escHtml(displayPrice));
        if (p.level) metaParts.push(escHtml(p.level));
        var age = formatAge(p.createdAt);
        if (age) metaParts.push(escHtml(age));
        var badgeCls = (p.ticketKind === 'couple_part' || p.ticketKind === 'couple_both') ? 'board-badge board-badge-couple' : 'board-badge';
        var purposeBadges = p.boardType === 'pairup'
          ? normalizePurposes(p.pairupPurposes).map(function (k) {
              return '<span class="board-badge-purpose">' + escHtml(PURPOSE_LABELS[k] || k) + '</span>';
            }).join('')
          : '';
        var entryCls = p.id === highlightedPostId ? 'board-entry board-entry-highlight' : 'board-entry';
        return '<div class="' + entryCls + '" data-board-post-id="' + escHtml(p.id) + '">' +
          '<div class="board-entry-main">' +
          '<span class="board-avatar-wrap">' + boardAvatarSvg(p) + '</span>' +
          '<div class="board-entry-body">' +
          '<div class="board-badge-row"><span class="' + badgeCls + '">' + escHtml(badgeLabel(p)) + '</span>' + purposeBadges + '</div>' +
          '<div class="board-entry-meta">' + metaParts.join(' · ') + '</div>' +
          '<p class="board-entry-note">' + escHtml(postSummary(p)) + '</p>' +
          '</div></div>' +
          '<div class="board-entry-actions">' +
          '<button type="button" class="btn" data-bmsg-idx="' + i + '">' + (isEn ? 'Message' : 'Nachricht') + '</button>' +
          '<button type="button" class="board-btn-link" data-breport-id="' + escHtml(p.id) + '">' + (isEn ? 'Report' : 'Melden') + '</button>' +
          '</div></div>';
      }).join('') + '</div>';

      if (hiddenCount > 0) {
        html += '<div style="margin-top:0.65rem"><button type="button" class="btn" id="board-toggle-all-btn">' +
          (isEn ? ('Show all ' + filtered.length + ' posts') : ('Alle ' + filtered.length + ' Einträge anzeigen')) +
          '</button></div>';
      } else if (showAllPosts && filtered.length > PREVIEW_LIMIT) {
        html += '<div style="margin-top:0.65rem"><button type="button" class="btn" id="board-toggle-all-btn">' +
          (isEn ? 'Show fewer' : 'Weniger anzeigen') +
          '</button></div>';
      }

      html += '<p class="board-disclaimer">' + (isEn
        ? 'Community board only: pay directly &amp; verify name transfer with the organizer. Max. face value. No payment handling or liability.'
        : 'Nur schwarzes Brett: Zahlung &amp; Namensänderung direkt mit dem Veranstalter klären. Max. Originalpreis. Keine Haftung.') + '</p>';

      bodyEl.innerHTML = html;
      var openBtn2 = document.getElementById('board-open-composer-btn');
      if (openBtn2) openBtn2.addEventListener('click', openComposer);
      var toggleAllBtn = document.getElementById('board-toggle-all-btn');
      if (toggleAllBtn) toggleAllBtn.addEventListener('click', function () {
        showAllPosts = !showAllPosts;
        renderBoard();
      });
      bodyEl.querySelectorAll('[data-bfilter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeFilter = btn.getAttribute('data-bfilter') || 'all';
          showAllPosts = false;
          renderBoard();
        });
      });
      bodyEl.querySelectorAll('[data-bmsg-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-bmsg-idx'));
          if (filtered[idx]) openMsg(filtered[idx]);
        });
      });
      bodyEl.querySelectorAll('[data-breport-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var pid = btn.getAttribute('data-breport-id') || '';
          if (!pid) return;
          openReport(pid, btn);
        });
      });
    }

    function updateTopBadge() {
      var topBadge = document.getElementById('detail-board-badge');
      var nudgeTextEl = document.getElementById('board-sticky-nudge-text');
      var tCount = 0, pCount = 0;
      posts.forEach(function (p) { if (p.boardType === 'ticket') tCount++; else pCount++; });
      var parts = [];
      if (tCount > 0) parts.push(tCount + ' ' + (tCount === 1 ? 'Ticket' : 'Tickets'));
      if (pCount > 0) parts.push(pCount + ' ' + (isEn ? 'Pair Up' : 'Partner'));
      if (!parts.length) {
        if (topBadge) {
          topBadge.classList.add('badge-board-ghost');
          var ghostText = isUrgent
            ? (isEn ? 'Need a ticket? ↓' : 'Ticket gesucht? ↓')
            : (isEn ? 'Board ↓' : 'Pinnwand ↓');
          topBadge.innerHTML = '${PIN_ICON_SVG}' + ghostText;
          topBadge.hidden = false;
        }
        return;
      }
      var summary = parts.join(' · ');
      if (topBadge) {
        topBadge.classList.remove('badge-board-ghost');
        topBadge.innerHTML = '${PIN_ICON_SVG}' + summary + ' ↓';
        topBadge.hidden = false;
      }
      if (nudgeTextEl) {
        nudgeTextEl.textContent = summary + (isEn ? ' on the board' : ' auf der Pinnwand');
      }
    }

    function applyPendingReply() {
      if (!pendingReplyPostId) return;
      var targetId = pendingReplyPostId;
      pendingReplyPostId = '';
      var target = null;
      for (var i = 0; i < posts.length; i++) {
        if (posts[i] && posts[i].id === targetId) {
          target = posts[i];
          break;
        }
      }
      if (!target) {
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setBanner(
          isEn
            ? 'This post is no longer active.'
            : 'Dieser Eintrag ist nicht mehr aktiv.',
          false
        );
        return;
      }
      highlightedPostId = target.id;
      var visibleIdx = -1;
      var currentFiltered = posts.filter(function (p) { return activeFilter === 'all' || p.boardType === activeFilter; });
      for (var j = 0; j < currentFiltered.length; j++) {
        if (currentFiltered[j] && currentFiltered[j].id === target.id) {
          visibleIdx = j;
          break;
        }
      }
      if (visibleIdx === -1) {
        activeFilter = 'all';
        visibleIdx = posts.indexOf(target);
      }
      if (visibleIdx >= PREVIEW_LIMIT) {
        showAllPosts = true;
      }
      renderBoard();
      var entryEl = null;
      bodyEl.querySelectorAll('[data-board-post-id]').forEach(function (el) {
        if (el.getAttribute('data-board-post-id') === target.id) entryEl = el;
      });
      if (entryEl) {
        entryEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (pendingReplyOpenModal) {
        openMsg(target);
      }
    }

    function loadPosts(fresh) {
      var url = '/api/board?eventId=' + encodeURIComponent(eventId) + (fresh ? ('&_=' + Date.now()) : '');
      var opts = fresh ? { headers: { Accept: 'application/json' }, cache: 'no-store' } : { headers: { Accept: 'application/json' } };
      fetch(url, opts)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          posts = (data && data.ok && Array.isArray(data.posts)) ? data.posts : [];
          updateTopBadge();
          renderBoard();
          updateLiveMatches();
          if (typeof syncStickyNudge === 'function') syncStickyNudge();
          applyPendingReply();
        })
        .catch(function () {});
    }

    function setBanner(html, isErr) {
      if (!hashBanner) return;
      hashBanner.className = 'board-status-banner' + (isErr ? ' board-status-error' : '');
      hashBanner.innerHTML = html;
      hashBanner.hidden = false;
    }

    function handleHashActions() {
      var hash = window.location.hash || '';
      var postMatch = hash.match(/board-post=([^&]+)/);
      if (postMatch) {
        pendingReplyOpenModal = false;
        try {
          pendingReplyPostId = decodeURIComponent(postMatch[1]);
        } catch (e) {
          pendingReplyPostId = postMatch[1];
        }
        if (history.replaceState) history.replaceState(null, '', window.location.pathname + '#board');
        return;
      }
      var replyMatch = hash.match(/board-reply=([^&]+)/);
      if (replyMatch) {
        pendingReplyOpenModal = true;
        try {
          pendingReplyPostId = decodeURIComponent(replyMatch[1]);
        } catch (e) {
          pendingReplyPostId = replyMatch[1];
        }
        if (history.replaceState) history.replaceState(null, '', window.location.pathname + '#board');
        return;
      }

      var confirmMatch = hash.match(/board-confirm=([^&]+)/);
      if (confirmMatch) {
        var tok = decodeURIComponent(confirmMatch[1]);
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setBanner(isEn ? 'Confirming your post…' : 'Eintrag wird bestätigt…', false);
        fetch('/api/board-action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'confirm', token: tok, eventTitle: eventTitle, eventSlugPath: eventPath })
        }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (res) {
            if (res.ok && res.d && res.d.ok) {
              setBanner(isEn ? 'Your post is now live! We sent you a personal link to close it anytime.' : 'Dein Eintrag ist jetzt live! Wir haben dir deinen persönlichen Link zum Schließen gemailt.', false);
              if (history.replaceState) history.replaceState(null, '', window.location.pathname + '#board');
              if (res.d.id) highlightedPostId = res.d.id;
              if (res.d.post && res.d.post.id) {
                var exists = posts.some(function (p) { return p.id === res.d.post.id; });
                if (!exists) posts = [res.d.post].concat(posts);
                updateTopBadge();
                renderBoard();
              }
              loadPosts(true);
            } else {
              setBanner(escHtml((res.d && res.d.error) || 'Could not confirm post.'), true);
            }
          }).catch(function () { setBanner(isEn ? 'Network error while confirming.' : 'Netzwerkfehler beim Bestätigen.', true); });
        return;
      }

      var manageMatch = hash.match(/board-manage=([^&]+)/);
      if (manageMatch) {
        var mtok = decodeURIComponent(manageMatch[1]);
        var doMatch = hash.match(/[?&]do=(edit|keep|delete|done|pause|resume|remove)\b/);
        var preselect = doMatch ? doMatch[1] : 'edit';
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });

        var renderKeepConfirm = function () {
          setBanner(
            '<strong>' + (isEn ? 'Keep your board post active' : 'Pinnwand-Eintrag aktiv halten') + '</strong>' +
            '<p class="board-muted">' + (isEn
              ? 'Confirm below to keep your post live. For posts without a fixed end date, this resets the 30-day timer.'
              : 'Bestätige unten, damit dein Eintrag weiter sichtbar bleibt. Bei Einträgen ohne festes Enddatum startet damit der 30-Tage-Timer neu.') + '</p>' +
            '<div class="board-manage-actions">' +
            '<button type="button" class="btn btn-primary" id="bm-confirm-keep">' + (isEn ? 'Yes, still active' : 'Ja, noch aktuell') + '</button>' +
            '<button type="button" class="btn" id="bm-keep-edit">' + (isEn ? 'Edit post' : 'Bearbeiten') + '</button>' +
            '<button type="button" class="btn" id="bm-keep-delete">' + (isEn ? 'Delete permanently' : 'Endgültig löschen') + '</button>' +
            '</div>',
            false
          );
          var editBtn = document.getElementById('bm-keep-edit');
          if (editBtn) editBtn.addEventListener('click', loadAndRenderEdit);
          var delBtn = document.getElementById('bm-keep-delete');
          if (delBtn) delBtn.addEventListener('click', renderDeleteConfirm);
          var keepBtn = document.getElementById('bm-confirm-keep');
          if (keepBtn) keepBtn.addEventListener('click', function () {
            keepBtn.disabled = true;
            fetch('/api/board-action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'keep', token: mtok })
            }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
              .then(function (res) {
                keepBtn.disabled = false;
                if (res.ok && res.d && res.d.ok) {
                  setBanner(
                    isEn
                      ? 'Great! Your post stays live and the 30-day timer has been reset.'
                      : 'Super! Dein Eintrag bleibt aktiv und der 30-Tage-Timer wurde neu gestartet.',
                    false
                  );
                  if (history.replaceState) history.replaceState(null, '', window.location.pathname + '#board');
                } else {
                  setBanner(escHtml((res.d && res.d.error) || (isEn ? 'Update failed.' : 'Aktualisierung fehlgeschlagen.')), true);
                }
              }).catch(function () {
                keepBtn.disabled = false;
                setBanner(isEn ? 'Network error. Please try again.' : 'Netzwerkfehler. Bitte versuche es erneut.', true);
              });
          });
        };

        var clearManageBanner = function () {
          if (hashBanner) { hashBanner.hidden = true; hashBanner.innerHTML = ''; }
          if (history.replaceState) history.replaceState(null, '', window.location.pathname + '#board');
        };

        var renderDoneConfirm = function () {
          setBanner(
            '<strong>' + (isEn ? 'Mark as taken / done' : 'Als vergeben / erledigt markieren') + '</strong>' +
            '<p class="board-muted">' + (isEn
              ? 'Great news! Confirm below to close your post as successful. We will count it anonymously and permanently delete your post and email address.'
              : 'Super! Bestätige unten, um deinen Eintrag als erfolgreich zu schließen. Wir zählen ihn anonym und löschen deinen Eintrag samt E-Mail-Adresse endgültig.') + '</p>' +
            '<div class="board-manage-actions">' +
            '<button type="button" class="btn btn-primary" id="bm-confirm-done">' + (isEn ? 'Mark as taken / done' : 'Als vergeben / erledigt markieren') + '</button>' +
            '<button type="button" class="btn" id="bm-done-back">' + (isEn ? 'Back to edit' : 'Zurück zum Bearbeiten') + '</button>' +
            '<button type="button" class="btn" id="bm-done-cancel">' + (isEn ? 'Cancel' : 'Abbrechen') + '</button>' +
            '</div>',
            false
          );
          var backBtn = document.getElementById('bm-done-back');
          if (backBtn) backBtn.addEventListener('click', loadAndRenderEdit);
          var cancelBtn = document.getElementById('bm-done-cancel');
          if (cancelBtn) cancelBtn.addEventListener('click', clearManageBanner);
          var doneBtn = document.getElementById('bm-confirm-done');
          if (doneBtn) doneBtn.addEventListener('click', function () {
            doneBtn.disabled = true;
            fetch('/api/board-action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'done', token: mtok })
            }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
              .then(function (res) {
                doneBtn.disabled = false;
                if (res.ok && res.d && res.d.ok) {
                  setBanner(
                    isEn
                      ? 'Awesome! Marked as taken / done. Your post and email address have been permanently removed.'
                      : 'Klasse! Als vergeben / erledigt markiert. Dein Eintrag und deine E-Mail-Adresse wurden endgültig entfernt.',
                    false
                  );
                  if (history.replaceState) history.replaceState(null, '', window.location.pathname + '#board');
                  loadPosts(true);
                } else {
                  setBanner(escHtml((res.d && res.d.error) || (isEn ? 'Update failed.' : 'Aktualisierung fehlgeschlagen.')), true);
                }
              }).catch(function () {
                doneBtn.disabled = false;
                setBanner(isEn ? 'Network error. Please try again.' : 'Netzwerkfehler. Bitte versuche es erneut.', true);
              });
          });
        };

        var renderDeleteConfirm = function () {
          setBanner(
            '<strong>' + (isEn ? 'Delete board post permanently' : 'Pinnwand-Eintrag endgültig löschen') + '</strong>' +
            '<p class="board-muted">' + (isEn
              ? 'This removes your post and your email address permanently from the database. This cannot be undone.'
              : 'Dadurch werden dein Eintrag und deine E-Mail-Adresse endgültig aus der Datenbank gelöscht. Dies kann nicht rückgängig gemacht werden.') + '</p>' +
            '<div class="board-manage-actions">' +
            '<button type="button" class="btn btn-primary" id="bm-confirm-delete">' + (isEn ? 'Delete permanently' : 'Endgültig löschen') + '</button>' +
            '<button type="button" class="btn" id="bm-back-edit">' + (isEn ? 'Back to edit' : 'Zurück zum Bearbeiten') + '</button>' +
            '</div>',
            false
          );
          var backBtn = document.getElementById('bm-back-edit');
          if (backBtn) backBtn.addEventListener('click', loadAndRenderEdit);
          var delBtn = document.getElementById('bm-confirm-delete');
          if (delBtn) delBtn.addEventListener('click', function () {
            delBtn.disabled = true;
            fetch('/api/board-action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'delete', token: mtok })
            }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
              .then(function (res) {
                delBtn.disabled = false;
                if (res.ok && res.d && res.d.ok) {
                  setBanner(isEn ? 'Deleted permanently. Your post and email have been removed.' : 'Endgültig gelöscht. Dein Eintrag und deine E-Mail-Adresse wurden entfernt.', false);
                  if (history.replaceState) history.replaceState(null, '', window.location.pathname + '#board');
                  loadPosts(true);
                } else {
                  setBanner(escHtml((res.d && res.d.error) || (isEn ? 'Delete failed.' : 'Löschen fehlgeschlagen.')), true);
                }
              }).catch(function () {
                delBtn.disabled = false;
                setBanner(isEn ? 'Network error while deleting.' : 'Netzwerkfehler beim Löschen.', true);
              });
          });
        };

        var renderEditForm = function (post) {
          var currOpts = ${JSON.stringify(BOARD_CURRENCY_OPTIONS)}.map(function (c) {
            return '<option value="' + c + '"' + ((post.currency || 'EUR') === c ? ' selected' : '') + '>' + c + '</option>';
          }).join('');
          var levelOpts = '<option value="">' + (isEn ? 'Not specified' : 'Keine Angabe') + '</option>' +
            ${JSON.stringify(WSDC_LEVELS)}.map(function (l) {
              return '<option value="' + escHtml(l) + '"' + (post.level === l ? ' selected' : '') + '>' + escHtml(l) + '</option>';
            }).join('');
          var isTicket = post.boardType === 'ticket';
          var initIsSeek = post.direction === 'seek';
          var initEditKinds = normalizeTicketKinds(post.ticketKind);
          setBanner(
            '<strong>' + (isEn ? 'Edit your board post' : 'Deinen Pinnwand-Eintrag bearbeiten') + '</strong>' +
            '<form id="bm-edit-form" style="margin-top:0.65rem">' +
            '<div class="board-grid-2">' +
            '<div class="board-field"><label for="bme-type">' + (isEn ? 'Category' : 'Kategorie') + '</label>' +
            '<select id="bme-type" name="boardType">' +
            '<option value="ticket"' + (isTicket ? ' selected' : '') + '>Ticket</option>' +
            '<option value="pairup"' + (!isTicket ? ' selected' : '') + '>' + (isEn ? 'Partner' : 'Partner:in') + '</option>' +
            '</select></div>' +
            '<div class="board-field"><label for="bme-dir">' + (isEn ? 'Offer / Request' : 'Angebot / Gesuch') + '</label>' +
            '<select id="bme-dir" name="direction">' +
            '<option value="offer"' + (post.direction === 'offer' ? ' selected' : '') + '>' + (isEn ? 'Offer' : 'Biete an') + '</option>' +
            '<option value="seek"' + (post.direction === 'seek' ? ' selected' : '') + '>' + (isEn ? 'Request' : 'Suche') + '</option>' +
            '</select></div>' +
            '<div class="board-field board-span-2" id="bme-tk-multi-wrap"' + (!isTicket || !initIsSeek ? ' hidden' : '') + '>' +
            '<label>' + (isEn ? 'Which ticket types work? (multi-select) *' : 'Welche Ticket-Arten passen? (Mehrfachauswahl) *') + '</label>' +
            '<div class="board-purpose-group" role="group" aria-label="' + (isEn ? 'Matching ticket types' : 'Passende Ticket-Arten') + '">' +
            '<button type="button" class="board-purpose-chip" data-bme-tk="couple_part" aria-pressed="' + (initEditKinds.indexOf('couple_part') >= 0 ? 'true' : 'false') + '">' + (isEn ? 'Couple pass (1 spot free)' : 'Couple-Ticket (1 Teil frei)') + '</button>' +
            '<button type="button" class="board-purpose-chip" data-bme-tk="couple_both" aria-pressed="' + (initEditKinds.indexOf('couple_both') >= 0 ? 'true' : 'false') + '">' + (isEn ? 'Couple pass (both spots)' : 'Couple-Ticket (beide Plätze)') + '</button>' +
            '<button type="button" class="board-purpose-chip" data-bme-tk="single" aria-pressed="' + (initEditKinds.indexOf('single') >= 0 ? 'true' : 'false') + '">' + (isEn ? 'Single / Full Pass' : 'Einzelticket / Full Pass') + '</button>' +
            '<button type="button" class="board-purpose-chip" data-bme-tk="party" aria-pressed="' + (initEditKinds.indexOf('party') >= 0 ? 'true' : 'false') + '">Party Pass</button>' +
            '</div></div>' +
            '<div class="board-field" id="bme-tk-wrap"' + (!isTicket || initIsSeek ? ' hidden' : '') + '><label for="bme-tk">' + (isEn ? 'Ticket type' : 'Ticket-Art') + '</label>' +
            '<select id="bme-tk" name="ticketKind">' +
            '<option value="couple_part"' + (post.ticketKind === 'couple_part' ? ' selected' : '') + '>' + (isEn ? 'Couple pass (1 spot free)' : 'Couple-Ticket (1 Teil frei)') + '</option>' +
            '<option value="couple_both"' + (post.ticketKind === 'couple_both' ? ' selected' : '') + '>' + (isEn ? 'Couple pass (both spots)' : 'Couple-Ticket (beide Plätze)') + '</option>' +
            '<option value="single"' + (post.ticketKind === 'single' ? ' selected' : '') + '>' + (isEn ? 'Single / Full Pass' : 'Einzelticket / Full Pass') + '</option>' +
            '<option value="party"' + (post.ticketKind === 'party' ? ' selected' : '') + '>Party Pass</option>' +
            '</select></div>' +
            '<div class="board-field" id="bme-role-wrap"><label for="bme-role" id="bme-role-label">' + (initIsSeek ? (isEn ? 'Seek role' : 'Suche Rolle') : (isEn ? 'Offer role' : 'Biete Rolle')) + '</label>' +
            '<select id="bme-role" name="role">' +
            '<option value="leader"' + (post.role === 'leader' ? ' selected' : '') + '>Leader</option>' +
            '<option value="follower"' + (post.role === 'follower' ? ' selected' : '') + '>Follower</option>' +
            '<option value="any"' + (post.role === 'any' ? ' selected' : '') + '>' + (isEn ? 'Any / Switch' : 'Egal / Switch') + '</option>' +
            '</select></div>' +
            '<div class="board-field" id="bme-lvl-wrap"' + (isTicket ? ' hidden' : '') + '><label for="bme-lvl">' + (isEn ? 'WSDC level (optional)' : 'WSDC-Level (optional)') + '</label>' +
            '<select id="bme-lvl" name="level">' + levelOpts + '</select></div>' +
            '<div class="board-field board-span-2" id="bme-purposes-wrap"' + (isTicket ? ' hidden' : '') + '>' +
            '<label>' + (isEn ? 'What for? (multiple possible)' : 'Wofür? (Mehrfachauswahl möglich)') + '</label>' +
            '<div class="board-purpose-group" role="group" aria-label="' + (isEn ? 'Partner search purpose' : 'Zweck der Partnersuche') + '">' +
            PURPOSE_OPTS.map(function (pk) {
              var initNorm = normalizePurposes(post.pairupPurposes);
              if (!initNorm.length) initNorm = ['registration'];
              return '<button type="button" class="board-purpose-chip" data-bme-purpose="' + pk + '" aria-pressed="' + (initNorm.indexOf(pk) >= 0 ? 'true' : 'false') + '">' + escHtml(PURPOSE_LABELS[pk] || pk) + '</button>';
            }).join('') +
            '</div></div>' +
            '<div class="board-field board-span-2" id="bme-price-wrap"' + (!isTicket ? ' hidden' : '') + '>' +
            '<div class="board-grid-2">' +
            '<div class="board-field"><label for="bme-price" id="bme-price-label">' + (initIsSeek ? (isEn ? 'Max budget *' : 'Max. Budget *') : (isEn ? 'Price (max. face value) *' : 'Preis (max. Originalpreis) *')) + '</label>' +
            '<input id="bme-price" name="priceAmount" type="number"' + (isTicket ? ' required' : '') + ' min="0" max="99999" step="1" inputmode="numeric" value="' + escHtml(post.priceAmount || '') + '" placeholder="' + (isEn ? 'e.g. 145 or 0' : 'z. B. 145 oder 0') + '" /></div>' +
            '<div class="board-field"><label for="bme-curr">' + (isEn ? 'Currency' : 'Währung') + '</label>' +
            '<select id="bme-curr" name="currency">' + currOpts + '</select></div>' +
            '</div></div>' +
            '<div class="board-field board-span-2"><label for="bme-name">' + (isEn ? 'First name / alias *' : 'Vorname / Anzeigename *') + '</label>' +
            '<div class="board-name-row">' +
            '<input id="bme-name" name="displayName" type="text" required minlength="2" maxlength="${BOARD_DISPLAY_NAME_MAX_LENGTH}" value="' + escHtml(post.displayName || '') + '" />' +
            '<button type="button" class="board-alias-roll" id="bme-name-roll" data-board-alias-roll title="' + (isEn ? 'Roll a new WCS alias' : 'Neuen WCS-Namen würfeln') + '" aria-label="' + (isEn ? 'Roll a new WCS alias' : 'Neuen WCS-Namen würfeln') + '">${DICE_ICON_SVG}</button>' +
            '</div></div>' +
            '<div class="board-field board-span-2"><label for="bme-summary-preview">' + (isEn ? 'Preview text (automatic)' : 'Vorschau-Text (automatisch)') + '</label>' +
            '<div class="board-name-row board-summary-row">' +
            '<textarea id="bme-summary-preview" class="board-summary-preview" rows="2" readonly></textarea>' +
            '<button type="button" class="board-alias-roll" id="bme-summary-roll" data-board-summary-roll title="' + (isEn ? 'Roll a different phrasing' : 'Andere Formulierung würfeln') + '" aria-label="' + (isEn ? 'Roll a different phrasing' : 'Andere Formulierung würfeln') + '">${DICE_ICON_SVG}</button>' +
            '</div></div>' +
            '</div>' +
            '<div id="bme-fb" hidden style="margin-top:0.4rem"></div>' +
            '<div class="board-manage-actions">' +
            '<button type="submit" class="btn btn-primary" id="bm-save-edit">' + (isEn ? 'Save changes' : 'Änderungen speichern') + '</button>' +
            '<button type="button" class="btn" id="bm-open-done">' + (isEn ? 'Mark as taken / done' : 'Als vergeben / erledigt markieren') + '</button>' +
            '<button type="button" class="btn" id="bm-open-delete">' + (isEn ? 'Delete permanently' : 'Endgültig löschen') + '</button>' +
            '<button type="button" class="btn" id="bm-cancel-edit">' + (isEn ? 'Cancel' : 'Abbrechen') + '</button>' +
            '</div></form>',
            false
          );
          var ef = document.getElementById('bm-edit-form');
          var editPurposes = normalizePurposes(post.pairupPurposes);
          if (!editPurposes.length) editPurposes = ['registration'];
          var editTicketKinds = normalizeTicketKinds(post.ticketKind);
          var syncEditTkChips = function () {
            if (!ef) return;
            ef.querySelectorAll('[data-bme-tk]').forEach(function (b) {
              b.setAttribute('aria-pressed', editTicketKinds.indexOf(b.getAttribute('data-bme-tk')) >= 0 ? 'true' : 'false');
            });
          };
          var editSummaryVariant = (typeof post.summaryVariant === 'number' && Math.floor(post.summaryVariant) === post.summaryVariant && post.summaryVariant >= 0 && post.summaryVariant < SUMMARY_COUNT)
            ? post.summaryVariant
            : hashSummaryIdx(String(post.id || '') || [post.displayName, post.boardType, post.direction, post.ticketKind, post.role, post.level, post.price].join('|'), SUMMARY_COUNT);
          var updateEditPreview = function () {
            var prevEl = document.getElementById('bme-summary-preview');
            if (!prevEl || !ef) return;
            var curType = ef.boardType.value;
            var curDir = ef.direction.value;
            var curTk = curType === 'ticket' ? (curDir === 'seek' ? editTicketKinds.join(',') : ef.ticketKind.value) : '';
            prevEl.value = postSummary({
              displayName: (ef.displayName.value || '').trim() || (isEn ? 'Your name' : 'Dein Name'),
              boardType: curType,
              direction: curDir,
              ticketKind: curTk,
              role: ef.role.value,
              level: curType === 'pairup' ? ef.level.value : '',
              pairupPurposes: curType === 'pairup' ? editPurposes : [],
              price: curType === 'ticket' ? formatPreviewPrice(ef.priceAmount.value, ef.currency.value) : '',
              summaryVariant: editSummaryVariant
            });
          };
          if (ef) {
            ef.querySelectorAll('[data-bme-tk]').forEach(function (btn) {
              btn.addEventListener('click', function () {
                var key = btn.getAttribute('data-bme-tk');
                if (editTicketKinds.indexOf(key) >= 0) {
                  editTicketKinds = editTicketKinds.filter(function (x) { return x !== key; });
                } else {
                  editTicketKinds = TK_OPTS.filter(function (o) { return editTicketKinds.indexOf(o) >= 0 || o === key; });
                }
                syncEditTkChips();
                syncEditFields();
              });
            });
            ef.querySelectorAll('[data-bme-purpose]').forEach(function (btn) {
              btn.addEventListener('click', function () {
                var key = btn.getAttribute('data-bme-purpose');
                var idx = editPurposes.indexOf(key);
                if (idx >= 0) {
                  if (editPurposes.length <= 1) return;
                  editPurposes = editPurposes.filter(function (x) { return x !== key; });
                } else {
                  editPurposes = PURPOSE_OPTS.filter(function (o) { return editPurposes.indexOf(o) >= 0 || o === key; });
                }
                ef.querySelectorAll('[data-bme-purpose]').forEach(function (b) {
                  b.setAttribute('aria-pressed', editPurposes.indexOf(b.getAttribute('data-bme-purpose')) >= 0 ? 'true' : 'false');
                });
                updateEditPreview();
              });
            });
          }
          var bmeRollBtn = document.getElementById('bme-name-roll');
          if (bmeRollBtn) bmeRollBtn.addEventListener('click', function () {
            var ni = document.getElementById('bme-name');
            if (ni) ni.value = rollBoardAlias(ni.value);
            updateEditPreview();
          });
          var bmeSummaryRollBtn = document.getElementById('bme-summary-roll');
          if (bmeSummaryRollBtn) bmeSummaryRollBtn.addEventListener('click', function () {
            editSummaryVariant = pickSummaryVariant(editSummaryVariant);
            updateEditPreview();
          });
          if (ef) {
            ef.addEventListener('input', updateEditPreview);
            ef.addEventListener('change', updateEditPreview);
          }
          var typeSel = document.getElementById('bme-type');
          var dirSel = document.getElementById('bme-dir');
          var tkSel = document.getElementById('bme-tk');
          var syncEditFields = function () {
            var nowTicket = typeSel && typeSel.value === 'ticket';
            var nowSeek = dirSel && dirSel.value === 'seek';
            var tkMultiWrap = document.getElementById('bme-tk-multi-wrap');
            if (tkMultiWrap) tkMultiWrap.hidden = !nowTicket || !nowSeek;
            document.getElementById('bme-tk-wrap').hidden = !nowTicket || nowSeek;
            document.getElementById('bme-price-wrap').hidden = !nowTicket;
            var bp = document.getElementById('bme-price');
            if (bp) bp.required = !!nowTicket;
            var bpLabel = document.getElementById('bme-price-label');
            if (bpLabel) {
              bpLabel.textContent = nowSeek
                ? (isEn ? 'Max budget *' : 'Max. Budget *')
                : (isEn ? 'Price (max. face value) *' : 'Preis (max. Originalpreis) *');
            }
            document.getElementById('bme-lvl-wrap').hidden = nowTicket;
            var ppWrap = document.getElementById('bme-purposes-wrap');
            if (ppWrap) ppWrap.hidden = nowTicket;
            var rw = document.getElementById('bme-role-wrap');
            if (rw) rw.hidden = false;
            var rLabel = document.getElementById('bme-role-label');
            if (rLabel) {
              rLabel.textContent = nowSeek
                ? (isEn ? 'Seek role' : 'Suche Rolle')
                : (isEn ? 'Offer role' : 'Biete Rolle');
            }
            updateEditPreview();
          };
          if (typeSel) typeSel.addEventListener('change', syncEditFields);
          if (dirSel) dirSel.addEventListener('change', function () {
            if (dirSel.value === 'seek' && tkSel && tkSel.value && !editTicketKinds.length) {
              editTicketKinds = normalizeTicketKinds(tkSel.value);
              syncEditTkChips();
            } else if (dirSel.value === 'offer' && tkSel && editTicketKinds.length === 1) {
              tkSel.value = editTicketKinds[0];
            }
            syncEditFields();
          });
          if (tkSel) tkSel.addEventListener('change', syncEditFields);
          updateEditPreview();
          var doneOpenBtn = document.getElementById('bm-open-done');
          if (doneOpenBtn) doneOpenBtn.addEventListener('click', renderDoneConfirm);
          var delOpenBtn = document.getElementById('bm-open-delete');
          if (delOpenBtn) delOpenBtn.addEventListener('click', renderDeleteConfirm);
          var cancelEditBtn = document.getElementById('bm-cancel-edit');
          if (cancelEditBtn) cancelEditBtn.addEventListener('click', clearManageBanner);
          if (ef) ef.addEventListener('submit', function (ev) {
            ev.preventDefault();
            var saveBtn = document.getElementById('bm-save-edit');
            var fbEl = document.getElementById('bme-fb');
            saveBtn.disabled = true;
            var curType = ef.boardType.value;
            var curDir = ef.direction.value;
            var curTk = curType === 'ticket' ? (curDir === 'seek' ? editTicketKinds.join(',') : ef.ticketKind.value) : '';
            fetch('/api/board-action', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'edit',
                token: mtok,
                boardType: curType,
                direction: curDir,
                ticketKind: curTk,
                role: ef.role.value,
                level: curType === 'pairup' ? ef.level.value : '',
                pairupPurposes: curType === 'pairup' ? editPurposes : [],
                priceAmount: curType === 'ticket' ? ef.priceAmount.value : '',
                currency: curType === 'ticket' ? ef.currency.value : 'EUR',
                displayName: ef.displayName.value,
                summaryVariant: editSummaryVariant,
                locale: locale
              })
            }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
              .then(function (res) {
                saveBtn.disabled = false;
                if (res.ok && res.d && res.d.ok) {
                  setBanner(isEn ? 'Changes saved! Your post has been updated.' : 'Änderungen gespeichert! Dein Eintrag wurde aktualisiert.', false);
                  loadPosts(true);
                } else {
                  fbEl.hidden = false;
                  fbEl.className = 'board-error';
                  fbEl.textContent = (res.d && res.d.error) || (isEn ? 'Could not save changes.' : 'Änderungen konnten nicht gespeichert werden.');
                }
              }).catch(function () {
                saveBtn.disabled = false;
                fbEl.hidden = false;
                fbEl.className = 'board-error';
                fbEl.textContent = isEn ? 'Network error. Please try again.' : 'Netzwerkfehler. Bitte versuche es erneut.';
              });
          });
        };

        var loadAndRenderEdit = function () {
          setBanner(isEn ? 'Loading your post…' : 'Dein Eintrag wird geladen…', false);
          fetch('/api/board-action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'get', token: mtok })
          }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
            .then(function (res) {
              if (res.ok && res.d && res.d.ok && res.d.post) {
                renderEditForm(res.d.post);
              } else {
                setBanner(escHtml((res.d && res.d.error) || (isEn ? 'Post not found.' : 'Eintrag nicht gefunden.')), true);
              }
            }).catch(function () {
              setBanner(isEn ? 'Network error while loading your post.' : 'Netzwerkfehler beim Laden des Eintrags.', true);
            });
        };

        if (preselect === 'delete' || preselect === 'remove') {
          renderDeleteConfirm();
        } else if (preselect === 'done') {
          renderDoneConfirm();
        } else if (preselect === 'keep') {
          renderKeepConfirm();
        } else {
          loadAndRenderEdit();
        }
      }
    }

    var initOpenBtn = document.getElementById('board-open-composer-btn');
    if (initOpenBtn) initOpenBtn.addEventListener('click', openComposer);
    var compClose = document.getElementById('board-composer-close');
    if (compClose) compClose.addEventListener('click', closeComposer);
    var compCancel = document.getElementById('board-composer-cancel');
    if (compCancel) compCancel.addEventListener('click', closeComposer);
    var msgClose = document.getElementById('board-msg-close');
    if (msgClose) msgClose.addEventListener('click', closeMsg);
    var repClose = document.getElementById('board-report-close');
    if (repClose) repClose.addEventListener('click', closeReport);
    if (repForm) repForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fb = document.getElementById('br-feedback');
      var submitBtn = document.getElementById('br-submit');
      submitBtn.disabled = true;
      var cat = repForm.category.value || '';
      var note = (repForm.note.value || '').trim();
      var reason = note ? (cat + ': ' + note) : cat;
      fetch('/api/board-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'report',
          hp: repForm.hp.value,
          postId: repForm.postId.value,
          reason: reason,
          eventTitle: eventTitle,
          eventSlugPath: eventPath,
          locale: locale
        })
      }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          submitBtn.disabled = false;
          if (res.ok && res.d && res.d.ok) {
            if (lastReportBtn) {
              lastReportBtn.textContent = isEn ? 'Reported' : 'Gemeldet';
              lastReportBtn.disabled = true;
            }
            setFormDone(
              repForm,
              submitBtn,
              fb,
              isEn ? 'Thanks! We received your report.' : 'Danke! Deine Meldung wurde übermittelt.',
              closeReport
            );
          } else {
            fb.className = 'board-status-banner board-status-error';
            fb.textContent = (res.d && res.d.error) || 'Could not send report.';
            fb.hidden = false;
          }
        }).catch(function () {
          submitBtn.disabled = false;
          fb.className = 'board-status-banner board-status-error';
          fb.textContent = isEn ? 'Network error. Please try again.' : 'Netzwerkfehler. Bitte erneut versuchen.';
          fb.hidden = false;
        });
    });

    if (compModal) compModal.querySelectorAll('[data-btype]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeType = btn.getAttribute('data-btype') || '';
        compModal.querySelectorAll('[data-btype]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        syncComposerStep();
        updateComposerPreview();
      });
    });

    function syncComposerRoleVisibility() {
      syncComposerStep();
    }
    var bfTkEl = document.getElementById('bf-ticket-kind');
    if (bfTkEl) bfTkEl.addEventListener('change', syncComposerRoleVisibility);

    if (compModal) compModal.querySelectorAll('[data-bdir]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextDir = btn.getAttribute('data-bdir') || '';
        if (nextDir !== activeDirection) {
          if (nextDir === 'seek' && bfTkEl && bfTkEl.value) {
            activeTicketKinds = normalizeTicketKinds(bfTkEl.value);
            syncComposerTicketKindChips();
          } else if (nextDir === 'offer' && bfTkEl) {
            bfTkEl.value = activeTicketKinds.length === 1 ? activeTicketKinds[0] : '';
          }
        }
        activeDirection = nextDir;
        compModal.querySelectorAll('[data-bdir]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        syncComposerStep();
        updateComposerPreview();
      });
    });

    if (compForm) compForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fb = document.getElementById('bf-feedback');
      var submitBtn = document.getElementById('bf-submit');
      if (!activeType || !activeDirection) {
        fb.hidden = false;
        fb.className = 'board-error';
        fb.textContent = isEn
          ? 'Please choose a category (Ticket/Partner) and Offer or Request first.'
          : 'Bitte wähle zuerst Kategorie (Ticket/Partner:in) und Angebot oder Gesuch.';
        return;
      }
      var chosenTk = activeType === 'ticket'
        ? (activeDirection === 'seek' ? activeTicketKinds.join(',') : String(compForm.ticketKind.value || '').trim())
        : '';
      if (activeType === 'ticket' && !chosenTk) {
        fb.hidden = false;
        fb.className = 'board-error';
        fb.textContent = activeDirection === 'seek'
          ? (isEn ? 'Please choose at least one matching ticket type.' : 'Bitte wähle mindestens eine passende Ticket-Art.')
          : (isEn ? 'Please choose a ticket type.' : 'Bitte wähle eine Ticket-Art.');
        return;
      }
      var chosenRole = String(compForm.role.value || '').trim();
      if (!chosenRole) {
        fb.hidden = false;
        fb.className = 'board-error';
        fb.textContent = isEn ? 'Please choose a role.' : 'Bitte wähle eine Rolle.';
        return;
      }
      var rawPrice = activeType === 'ticket' ? String(compForm.priceAmount.value || '').trim() : '';
      if (activeType === 'ticket' && (!rawPrice || !/^[0-9]+$/.test(rawPrice))) {
        fb.hidden = false;
        fb.className = 'board-error';
        fb.textContent = !rawPrice
          ? (activeDirection === 'seek'
              ? (isEn ? 'Please enter a whole-number max budget (e.g. 120 or 0).' : 'Bitte gib ein ganzzahliges Max.-Budget ein (z. B. 120 oder 0).')
              : (isEn ? 'Please enter a whole-number price (e.g. 120 or 0).' : 'Bitte gib einen ganzzahligen Preis ein (z. B. 120 oder 0).'))
          : (activeDirection === 'seek'
              ? (isEn ? 'Please enter the max budget as a whole number without decimals (e.g. 0 or 120).' : 'Bitte gib das Max.-Budget als ganze Zahl ohne Komma oder Punkt ein (z. B. 0 oder 120).')
              : (isEn ? 'Please enter the price as a whole number without decimals (e.g. 0 or 120).' : 'Bitte gib den Preis als ganze Zahl ohne Komma oder Punkt ein (z. B. 0 oder 120).'));
        return;
      }
      submitBtn.disabled = true;
      var payload = {
        hp: compForm.hp.value,
        eventId: eventId,
        eventTitle: eventTitle,
        eventSlugPath: eventPath,
        eventEndDate: eventEnd,
        boardType: activeType,
        direction: activeDirection,
        ticketKind: chosenTk,
        role: chosenRole,
        priceAmount: rawPrice,
        currency: activeType === 'ticket' ? (compForm.currency.value || 'EUR') : 'EUR',
        level: activeType === 'pairup' ? compForm.level.value : '',
        pairupPurposes: activeType === 'pairup' ? activePurposes : [],
        displayName: compForm.displayName.value,
        summaryVariant: activeSummaryVariant,
        email: compForm.email.value,
        locale: locale
      };
      fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          submitBtn.disabled = false;
          if (res.ok && res.d && res.d.ok) {
            setFormDone(
              compForm,
              submitBtn,
              fb,
              isEn
                ? 'Check your inbox. Click the confirmation link to publish your post.'
                : 'Schau in dein Postfach. Klicke den Bestätigungslink, um den Eintrag zu veröffentlichen.',
              closeComposer
            );
          } else {
            fb.className = 'board-status-banner board-status-error';
            fb.textContent = (res.d && res.d.error) || 'Could not submit post.';
            fb.hidden = false;
          }
        })
        .catch(function () {
          submitBtn.disabled = false;
          fb.className = 'board-status-banner board-status-error';
          fb.textContent = isEn ? 'Network error. Please try again.' : 'Netzwerkfehler. Bitte erneut versuchen.';
          fb.hidden = false;
        });
    });

    if (msgForm) msgForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fb = document.getElementById('bm-feedback');
      var submitBtn = document.getElementById('bm-submit');
      submitBtn.disabled = true;
      fetch('/api/board-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'message',
          hp: msgForm.hp.value,
          postId: msgForm.postId.value,
          senderName: msgForm.senderName.value,
          senderEmail: msgForm.senderEmail.value,
          message: msgForm.message.value,
          eventTitle: eventTitle,
          eventSlugPath: eventPath,
          locale: locale
        })
      }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, d: d }; }); })
        .then(function (res) {
          submitBtn.disabled = false;
          if (res.ok && res.d && res.d.ok) {
            setFormDone(
              msgForm,
              submitBtn,
              fb,
              isEn ? 'Message sent.' : 'Nachricht gesendet.',
              closeMsg
            );
          } else {
            var isLimit = res.status === 429;
            fb.className = isLimit ? 'board-status-banner' : 'board-status-banner board-status-error';
            fb.textContent = (res.d && res.d.error) || 'Could not send message.';
            fb.hidden = false;
          }
        })
        .catch(function () {
          submitBtn.disabled = false;
          fb.className = 'board-status-banner board-status-error';
          fb.textContent = isEn ? 'Network error. Please try again.' : 'Netzwerkfehler. Bitte erneut versuchen.';
          fb.hidden = false;
        });
    });

    var stickyNudgeEl = document.getElementById('board-sticky-nudge');
    var stickyLinkEl = document.getElementById('board-sticky-nudge-link');
    var stickyCtaEl = document.getElementById('board-sticky-nudge-cta');
    var stickyCloseEl = document.getElementById('board-sticky-nudge-close');
    var stickyDismissed = false;
    var stickyHideTimer = null;
    var stickyScrollRaf = null;

    function hideStickyNudge(permanent) {
      if (permanent) stickyDismissed = true;
      if (!stickyNudgeEl) return;
      if (stickyHideTimer) {
        clearTimeout(stickyHideTimer);
        stickyHideTimer = null;
      }
      stickyNudgeEl.classList.add('is-hidden');
      stickyHideTimer = setTimeout(function () {
        stickyHideTimer = null;
        if (stickyNudgeEl.classList.contains('is-hidden')) stickyNudgeEl.hidden = true;
      }, 260);
    }

    function showStickyNudge() {
      if (stickyDismissed || !stickyNudgeEl) return;
      if (stickyHideTimer) {
        clearTimeout(stickyHideTimer);
        stickyHideTimer = null;
      }
      if (stickyNudgeEl.hidden) {
        stickyNudgeEl.hidden = false;
      }
      requestAnimationFrame(function () {
        if (!stickyDismissed) stickyNudgeEl.classList.remove('is-hidden');
      });
    }

    function syncStickyNudge() {
      if (stickyDismissed || !stickyNudgeEl) return;
      var rect = root.getBoundingClientRect();
      if (!rect || rect.height === 0) return;
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      if (vh <= 0) return;
      // Sichtbar halten, solange die Pinnwand unterhalb des Viewports liegt.
      // Erst wenn sie ins Sichtfeld kommt (oder darüber liegt), sanft ausblenden.
      if (rect.top < vh - 24) {
        hideStickyNudge(false);
      } else {
        showStickyNudge();
      }
    }

    function jumpToBoard() {
      hideStickyNudge(false);
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      root.classList.remove('board-section-highlight');
      void root.offsetWidth;
      root.classList.add('board-section-highlight');
    }

    var topBadgeEl = document.getElementById('detail-board-badge');
    if (topBadgeEl) topBadgeEl.addEventListener('click', function (e) {
      e.preventDefault();
      jumpToBoard();
    });
    if (stickyLinkEl) stickyLinkEl.addEventListener('click', jumpToBoard);
    if (stickyCtaEl) stickyCtaEl.addEventListener('click', jumpToBoard);
    if (stickyCloseEl) stickyCloseEl.addEventListener('click', function () {
      hideStickyNudge(true);
    });

    if (stickyNudgeEl && 'IntersectionObserver' in window) {
      var boardObserver = new IntersectionObserver(function () {
        syncStickyNudge();
      }, { threshold: 0.08 });
      boardObserver.observe(root);
    }

    if (stickyNudgeEl) {
      var onStickyScrollOrResize = function () {
        if (stickyDismissed || stickyScrollRaf) return;
        stickyScrollRaf = requestAnimationFrame(function () {
          stickyScrollRaf = null;
          syncStickyNudge();
        });
      };
      window.addEventListener('scroll', onStickyScrollOrResize, { passive: true });
      window.addEventListener('resize', onStickyScrollOrResize, { passive: true });
      window.addEventListener('pageshow', function () {
        syncStickyNudge();
      });
    }

    if (window.location.hash === '#board') {
      hideStickyNudge(false);
      setTimeout(function () {
        root.classList.remove('board-section-highlight');
        void root.offsetWidth;
        root.classList.add('board-section-highlight');
      }, 150);
    } else {
      syncStickyNudge();
      setTimeout(syncStickyNudge, 120);
    }

    handleHashActions();
    loadPosts();
  })();`;
}
