/**
 * Kuratiertes Set aus 100 einheitlichen Inline-SVG-Motiven für die Pinnwand-Avatare.
 * Alle Motive liegen auf einem 24×24-Raster, nutzen einheitliche Strichstärke (1.8)
 * und runde Linienabschlüsse. Platzhalter `{{A}}` wird beim Rendern durch `palette.accent`
 * ersetzt; `currentColor` erbt `palette.fg` (in der Regel #ffffff).
 *
 * Single Source of Truth für `src/lib/board.ts` und `src/lib/boardEmbed.ts`.
 */

export type BoardAvatarPool =
  | 'single'
  | 'couple_part'
  | 'couple_both'
  | 'party'
  | 'strictly'
  | 'hangout'
  | 'registration';

export interface BoardAvatarMotif {
  id: string;
  pool: BoardAvatarPool;
  label: string;
  svg: string;
}

export const BOARD_AVATAR_MOTIFS: readonly BoardAvatarMotif[] = [
  // =========================================================================
  // 1. SINGLE TICKET & PASSES (15)
  // =========================================================================
  {
    id: 'single-ticket',
    pool: 'single',
    label: 'Einzelticket',
    svg: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z" fill="{{A}}" fill-opacity="0.28"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
  },
  {
    id: 'single-lanyard',
    pool: 'single',
    label: 'Event-Pass',
    svg: '<path d="M9 3l3 4 3-4"/><rect x="6" y="7" width="12" height="14" rx="2" fill="{{A}}" fill-opacity="0.26"/><circle cx="12" cy="12" r="2.2" fill="{{A}}"/><path d="M9 17h6"/>',
  },
  {
    id: 'single-wristband',
    pool: 'single',
    label: 'Festivalband',
    svg: '<rect x="3" y="8" width="18" height="8" rx="4" fill="{{A}}" fill-opacity="0.24"/><rect x="9" y="8" width="6" height="8" fill="{{A}}" fill-opacity="0.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'single-barcode',
    pool: 'single',
    label: 'Barcode-Ticket',
    svg: '<rect x="3" y="6" width="18" height="12" rx="2" fill="{{A}}" fill-opacity="0.22"/><path d="M7 9v6M10 9v6M12.5 9v6M15.5 9v6M17.5 9v6" stroke-width="1.4"/>',
  },
  {
    id: 'single-star-pass',
    pool: 'single',
    label: 'Stern-Ticket',
    svg: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z" fill="{{A}}" fill-opacity="0.22"/><path d="M12 8.8l1 2.1 2.2.3-1.6 1.6.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.6 2.2-.3z" fill="{{A}}" stroke-width="1.2"/>',
  },
  {
    id: 'single-golden-stub',
    pool: 'single',
    label: 'Gold-Stub',
    svg: '<rect x="3" y="6" width="14" height="12" rx="2" fill="{{A}}" fill-opacity="0.3"/><path d="M17 9h3a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-3"/><path d="M7 10h6M7 14h4"/>',
  },
  {
    id: 'single-envelope',
    pool: 'single',
    label: 'Ticket-Post',
    svg: '<rect x="3" y="6" width="18" height="12" rx="2" fill="{{A}}" fill-opacity="0.24"/><path d="M3 8l9 5.5L21 8"/><circle cx="17.5" cy="14.5" r="1.4" fill="{{A}}" stroke="none"/>',
  },
  {
    id: 'single-qr',
    pool: 'single',
    label: 'QR-Eintritt',
    svg: '<rect x="4" y="4" width="6.5" height="6.5" rx="1" fill="{{A}}" fill-opacity="0.3"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h6" stroke-width="1.6"/>',
  },
  {
    id: 'single-vip-tag',
    pool: 'single',
    label: 'VIP-Anhänger',
    svg: '<path d="M4 12.5V6a2 2 0 0 1 2-2h6.5l7.5 7.5a2 2 0 0 1 0 2.8l-5.7 5.7a2 2 0 0 1-2.8 0z" fill="{{A}}" fill-opacity="0.28"/><circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'single-diagonal',
    pool: 'single',
    label: 'Eintrittskarte',
    svg: '<g transform="rotate(-18 12 12)"><rect x="3" y="7" width="18" height="10" rx="2" fill="{{A}}" fill-opacity="0.28"/><path d="M8 7v10" stroke-dasharray="2 2"/><path d="M12 11h5M12 13.5h3"/></g>',
  },
  {
    id: 'single-stamp',
    pool: 'single',
    label: 'Einlass-Stempel',
    svg: '<circle cx="12" cy="12" r="8.5" fill="{{A}}" fill-opacity="0.2"/><circle cx="12" cy="12" r="5.5" stroke-dasharray="2 2"/><path d="M9.5 12.2l1.8 1.8 3.6-3.8"/>',
  },
  {
    id: 'single-pocket-pass',
    pool: 'single',
    label: 'Pocket-Pass',
    svg: '<path d="M6 10h12v5a6 6 0 0 1-12 0v-5z" fill="{{A}}" fill-opacity="0.24"/><path d="M8 10V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v5"/><path d="M11 7h2"/>',
  },
  {
    id: 'single-spotlight-ticket',
    pool: 'single',
    label: 'Show-Ticket',
    svg: '<rect x="3" y="9" width="18" height="10" rx="2" fill="{{A}}" fill-opacity="0.25"/><path d="M7 9l5-5 5 5"/><circle cx="12" cy="14" r="2" fill="{{A}}"/>',
  },
  {
    id: 'single-calendar-pass',
    pool: 'single',
    label: 'Wochenend-Pass',
    svg: '<rect x="4" y="5" width="16" height="15" rx="2" fill="{{A}}" fill-opacity="0.24"/><path d="M4 9.5h16M8.5 3v3.5M15.5 3v3.5"/><path d="M9.5 14.5l2 2 3.5-3.8"/>',
  },
  {
    id: 'single-keycard',
    pool: 'single',
    label: 'Check-in-Karte',
    svg: '<rect x="3" y="6" width="18" height="12" rx="2" fill="{{A}}" fill-opacity="0.26"/><path d="M3 10h18"/><circle cx="7.5" cy="14" r="1.3" fill="{{A}}" stroke="none"/><path d="M11 14h6"/>',
  },

  // =========================================================================
  // 2. COUPLE PART / +1 PARTNER TICKET (12)
  // =========================================================================
  {
    id: 'cp-puzzle',
    pool: 'couple_part',
    label: 'Puzzleteil',
    svg: '<path d="M6 7h4.2a2 2 0 1 1 3.6 0H18v4.2a2 2 0 1 0 0 3.6V19H6v-4.2a2 2 0 1 1 0-3.6V7z" fill="{{A}}" fill-opacity="0.3"/>',
  },
  {
    id: 'cp-split-ticket',
    pool: 'couple_part',
    label: 'Geteiltes Ticket',
    svg: '<path d="M4 7h8v10H4a1 1 0 0 1-1-1v-2a2 2 0 0 0 0-4V8a1 1 0 0 1 1-1z" fill="{{A}}" fill-opacity="0.32"/><path d="M15 7h5a1 1 0 0 1 1 1v2a2 2 0 0 0 0 4v2a1 1 0 0 1-1 1h-5" stroke-dasharray="2 2"/>',
  },
  {
    id: 'cp-plus-one',
    pool: 'couple_part',
    label: 'Plus-Eins-Pass',
    svg: '<circle cx="12" cy="12" r="8.5" fill="{{A}}" fill-opacity="0.26"/><path d="M7.5 12h4M9.5 10v4"/><path d="M14.5 9.5l1.5-1v7"/>',
  },
  {
    id: 'cp-half-heart',
    pool: 'couple_part',
    label: 'Halbes Herz',
    svg: '<path d="M12 20s-7.5-4.8-7.5-10A4.5 4.5 0 0 1 12 6.8z" fill="{{A}}" fill-opacity="0.4"/><path d="M12 6.8A4.5 4.5 0 0 1 19.5 10c0 5.2-7.5 10-7.5 10" stroke-dasharray="2.2 2.2"/>',
  },
  {
    id: 'cp-open-rings',
    pool: 'couple_part',
    label: 'Offene Ringe',
    svg: '<circle cx="9" cy="12" r="4.8" fill="{{A}}" fill-opacity="0.25"/><path d="M15 7.2a4.8 4.8 0 1 1-3.5 8" stroke-dasharray="2 2"/>',
  },
  {
    id: 'cp-seat-pair',
    pool: 'couple_part',
    label: 'Freier Nebenplatz',
    svg: '<circle cx="8" cy="8.5" r="2.2" fill="{{A}}"/><path d="M4.5 18v-2.5a3.5 3.5 0 0 1 7 0V18"/><circle cx="16.5" cy="8.5" r="2.2" stroke-dasharray="2 1.8"/><path d="M13.5 18v-2.5a3.5 3.5 0 0 1 6 0V18" stroke-dasharray="2 1.8"/>',
  },
  {
    id: 'cp-twin-stub',
    pool: 'couple_part',
    label: 'Partner-Abschnitt',
    svg: '<rect x="3" y="6" width="11" height="12" rx="2" fill="{{A}}" fill-opacity="0.3"/><path d="M14 9h4a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-4"/><path d="M17 12h-1"/>',
  },
  {
    id: 'cp-compass-match',
    pool: 'couple_part',
    label: 'Match-Kompass',
    svg: '<circle cx="12" cy="12" r="8.5" fill="{{A}}" fill-opacity="0.2"/><path d="M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4z" fill="{{A}}" fill-opacity="0.6"/>',
  },
  {
    id: 'cp-crescent',
    pool: 'couple_part',
    label: 'Mondsichel',
    svg: '<path d="M16.5 15.8A6.5 6.5 0 0 1 8.2 7.5 7.5 7.5 0 1 0 16.5 15.8z" fill="{{A}}" fill-opacity="0.35"/><path d="M16 5.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'cp-magnet',
    pool: 'couple_part',
    label: 'Magnet-Anziehung',
    svg: '<path d="M7 6v6a5 5 0 0 0 10 0V6" fill="{{A}}" fill-opacity="0.22"/><path d="M5 6h4M15 6h4"/><path d="M12 19v2M9 18l-1 1.5M15 18l1 1.5"/>',
  },
  {
    id: 'cp-duo-star',
    pool: 'couple_part',
    label: 'Duo-Funke',
    svg: '<path d="M10 4.5l1.6 3.9 3.9 1.6-3.9 1.6L10 15.5l-1.6-3.9-3.9-1.6 3.9-1.6z" fill="{{A}}" fill-opacity="0.4"/><circle cx="17.5" cy="16.5" r="2.2" stroke-dasharray="1.8 1.6"/>',
  },
  {
    id: 'cp-bridge-link',
    pool: 'couple_part',
    label: 'Partner-Brücke',
    svg: '<path d="M4 16c2-5 14-5 16 0" fill="{{A}}" fill-opacity="0.24"/><circle cx="5.5" cy="16.5" r="2" fill="{{A}}"/><circle cx="18.5" cy="16.5" r="2"/><path d="M12 7v3M9.5 8.5L12 10l2.5-1.5"/>',
  },

  // =========================================================================
  // 3. COUPLE BOTH / FULL COUPLE PASS (12)
  // =========================================================================
  {
    id: 'cb-double-ticket',
    pool: 'couple_both',
    label: 'Doppelticket',
    svg: '<rect x="3" y="5" width="14" height="9" rx="1.8" fill="{{A}}" fill-opacity="0.24"/><rect x="7" y="10" width="14" height="9" rx="1.8" fill="{{A}}" fill-opacity="0.45"/><path d="M15 10v9" stroke-dasharray="1.8 1.8"/>',
  },
  {
    id: 'cb-twin-lanyard',
    pool: 'couple_both',
    label: 'Zwei Event-Pässe',
    svg: '<rect x="4" y="8" width="7.5" height="11" rx="1.6" fill="{{A}}" fill-opacity="0.3"/><rect x="12.5" y="6" width="7.5" height="11" rx="1.6" fill="{{A}}" fill-opacity="0.45"/><path d="M7.8 4v4M16.2 3v3"/>',
  },
  {
    id: 'cb-puzzle-pair',
    pool: 'couple_both',
    label: 'Perfektes Duo',
    svg: '<rect x="4" y="7" width="8" height="10" rx="1.5" fill="{{A}}" fill-opacity="0.28"/><rect x="12" y="7" width="8" height="10" rx="1.5" fill="{{A}}" fill-opacity="0.48"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'cb-full-heart',
    pool: 'couple_both',
    label: 'Couple-Herz',
    svg: '<path d="M12 20s-7.5-4.8-7.5-10a4.3 4.3 0 0 1 7.5-2.9A4.3 4.3 0 0 1 19.5 10c0 5.2-7.5 10-7.5 10z" fill="{{A}}" fill-opacity="0.4"/><path d="M12 7.5V19" stroke-opacity="0.6"/>',
  },
  {
    id: 'cb-double-wristband',
    pool: 'couple_both',
    label: 'Zwei Bänder',
    svg: '<rect x="3" y="6" width="18" height="5" rx="2.5" fill="{{A}}" fill-opacity="0.28"/><rect x="3" y="13" width="18" height="5" rx="2.5" fill="{{A}}" fill-opacity="0.45"/><path d="M12 6v5M12 13v5"/>',
  },
  {
    id: 'cb-linked-rings',
    pool: 'couple_both',
    label: 'Verbundene Ringe',
    svg: '<circle cx="9.2" cy="12" r="5" fill="{{A}}" fill-opacity="0.25"/><circle cx="14.8" cy="12" r="5" fill="{{A}}" fill-opacity="0.35"/>',
  },
  {
    id: 'cb-fanned-passes',
    pool: 'couple_both',
    label: 'Pass-Fächer',
    svg: '<g transform="rotate(-14 12 16)"><rect x="6" y="5" width="9" height="13" rx="1.6" fill="{{A}}" fill-opacity="0.22"/></g><g transform="rotate(14 12 16)"><rect x="9" y="5" width="9" height="13" rx="1.6" fill="{{A}}" fill-opacity="0.42"/></g>',
  },
  {
    id: 'cb-tandem-arrows',
    pool: 'couple_both',
    label: 'Tandem-Flow',
    svg: '<path d="M4 9h14M14 5l4 4-4 4"/><path d="M20 15H6M10 11l-4 4 4 4" stroke="{{A}}"/>',
  },
  {
    id: 'cb-duo-spotlight',
    pool: 'couple_both',
    label: 'Duo-Bühne',
    svg: '<path d="M7 4l-3 15h6z" fill="{{A}}" fill-opacity="0.28"/><path d="M17 4l-3 15h6z" fill="{{A}}" fill-opacity="0.45"/><path d="M3 19h18"/>',
  },
  {
    id: 'cb-double-crown',
    pool: 'couple_both',
    label: 'Paar-Krone',
    svg: '<path d="M4 17l1.5-8 3.5 3 3-5 3 5 3.5-3L20 17z" fill="{{A}}" fill-opacity="0.35"/><path d="M4 17h16"/>',
  },
  {
    id: 'cb-duet-notes',
    pool: 'couple_both',
    label: 'Duett-Noten',
    svg: '<path d="M9 17V6l9-2v11" fill="none"/><circle cx="6.8" cy="17" r="2.2" fill="{{A}}"/><circle cx="15.8" cy="15" r="2.2" fill="{{A}}"/><path d="M9 9.5l9-2"/>',
  },
  {
    id: 'cb-balance',
    pool: 'couple_both',
    label: 'Perfekte Balance',
    svg: '<path d="M12 4v16M8 20h8M5 8h14"/><path d="M5 8l-2 5h4z" fill="{{A}}" fill-opacity="0.4"/><path d="M19 8l-2 5h4z" fill="{{A}}" fill-opacity="0.4"/>',
  },

  // =========================================================================
  // 4. PARTY / SOCIAL DANCING / MUSIC (16)
  // =========================================================================
  {
    id: 'party-disco-ball',
    pool: 'party',
    label: 'Discokugel',
    svg: '<path d="M12 3v3"/><circle cx="12" cy="13" r="6.8" fill="{{A}}" fill-opacity="0.3"/><path d="M5.5 13h13M12 6.2v13.6M7.2 8.8c2.8 1.5 6.8 1.5 9.6 0M7.2 17.2c2.8-1.5 6.8-1.5 9.6 0" stroke-width="1.3"/>',
  },
  {
    id: 'party-vinyl',
    pool: 'party',
    label: 'Vinyl-Platte',
    svg: '<circle cx="12" cy="12" r="8.5" fill="{{A}}" fill-opacity="0.24"/><circle cx="12" cy="12" r="5.2" stroke-width="1.2" stroke-opacity="0.7"/><circle cx="12" cy="12" r="2.3" fill="{{A}}"/>',
  },
  {
    id: 'party-headphones',
    pool: 'party',
    label: 'Kopfhörer',
    svg: '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="3.5" y="13" width="4" height="6" rx="1.6" fill="{{A}}" fill-opacity="0.45"/><rect x="16.5" y="13" width="4" height="6" rx="1.6" fill="{{A}}" fill-opacity="0.45"/>',
  },
  {
    id: 'party-treble-clef',
    pool: 'party',
    label: 'Notenschlüssel',
    svg: '<path d="M12.5 4c2 0 3.2 1.4 3 3.2-.3 2.5-3.8 3.6-4.4 6.1-.4 1.9.8 3.7 2.8 3.7 1.7 0 3-1.2 3-2.8 0-1.7-1.4-2.8-2.9-2.5"/><path d="M13 4v14.2a2.2 2.2 0 1 1-2.2-2.2"/>',
  },
  {
    id: 'party-notes',
    pool: 'party',
    label: 'Musiknoten',
    svg: '<path d="M9 17.5V6.5l10-2v11"/><circle cx="6.8" cy="17.5" r="2.3" fill="{{A}}"/><circle cx="16.8" cy="15.5" r="2.3" fill="{{A}}"/>',
  },
  {
    id: 'party-cocktail',
    pool: 'party',
    label: 'Party-Drink',
    svg: '<path d="M5 5h14l-7 8z" fill="{{A}}" fill-opacity="0.35"/><path d="M12 13v6.5M8.5 19.5h7M15.5 5l2.5-2"/>',
  },
  {
    id: 'party-flutes',
    pool: 'party',
    label: 'Anstoßen',
    svg: '<path d="M7 5h4l-.6 6.2a2 2 0 0 1-3.8 0z" fill="{{A}}" fill-opacity="0.32"/><path d="M13 5h4l-.6 6.2a2 2 0 0 1-3.8 0z" fill="{{A}}" fill-opacity="0.32"/><path d="M8.5 13v6M15.5 13v6M6.5 19h4M13.5 19h4M12 3v1.5"/>',
  },
  {
    id: 'party-confetti',
    pool: 'party',
    label: 'Konfetti-Pop',
    svg: '<path d="M5 19l4-10 6 6z" fill="{{A}}" fill-opacity="0.38"/><path d="M13 5l1.5 2M18 8l-2 1.2M17 14l2 .8M11 4.5l-.5 2" stroke-linecap="round"/><circle cx="16.5" cy="5.5" r="1" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'party-equalizer',
    pool: 'party',
    label: 'Equalizer',
    svg: '<rect x="4" y="12" width="3" height="7" rx="1" fill="{{A}}" fill-opacity="0.5"/><rect x="8.5" y="6" width="3" height="13" rx="1" fill="{{A}}" fill-opacity="0.35"/><rect x="13" y="9" width="3" height="10" rx="1" fill="{{A}}" fill-opacity="0.5"/><rect x="17.5" y="14" width="3" height="5" rx="1" fill="{{A}}" fill-opacity="0.35"/>',
  },
  {
    id: 'party-speaker',
    pool: 'party',
    label: 'Soundsystem',
    svg: '<rect x="5" y="3.5" width="14" height="17" rx="2" fill="{{A}}" fill-opacity="0.22"/><circle cx="12" cy="8.2" r="1.6" fill="{{A}}"/><circle cx="12" cy="14.5" r="3.4" fill="{{A}}" fill-opacity="0.35"/><circle cx="12" cy="14.5" r="1" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'party-strobe',
    pool: 'party',
    label: 'Strobo-Glanz',
    svg: '<circle cx="12" cy="12" r="4" fill="{{A}}" fill-opacity="0.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  },
  {
    id: 'party-cassette',
    pool: 'party',
    label: 'Mixtape',
    svg: '<rect x="3" y="6" width="18" height="12" rx="2" fill="{{A}}" fill-opacity="0.25"/><circle cx="8.5" cy="11.5" r="2" fill="{{A}}"/><circle cx="15.5" cy="11.5" r="2" fill="{{A}}"/><path d="M6.5 18l1.2-2.5h8.6l1.2 2.5"/>',
  },
  {
    id: 'party-turntable',
    pool: 'party',
    label: 'Turntable',
    svg: '<rect x="3" y="5" width="18" height="14" rx="2" fill="{{A}}" fill-opacity="0.2"/><circle cx="10.2" cy="12" r="4.6" fill="{{A}}" fill-opacity="0.35"/><circle cx="10.2" cy="12" r="1.2" fill="currentColor" stroke="none"/><path d="M17.5 8v5.5L15 15"/>',
  },
  {
    id: 'party-mic',
    pool: 'party',
    label: 'Mikrofon',
    svg: '<rect x="9" y="3.5" width="6" height="10" rx="3" fill="{{A}}" fill-opacity="0.35"/><path d="M6 10.5a6 6 0 0 0 12 0M12 16.5V20M9 20h6"/>',
  },
  {
    id: 'party-boombox',
    pool: 'party',
    label: 'Boombox',
    svg: '<path d="M6 8l12-3"/><rect x="3" y="8" width="18" height="11" rx="2" fill="{{A}}" fill-opacity="0.25"/><circle cx="8" cy="14" r="2.6" fill="{{A}}" fill-opacity="0.4"/><circle cx="16" cy="14" r="2.6" fill="{{A}}" fill-opacity="0.4"/><path d="M11 11h2"/>',
  },
  {
    id: 'party-night-dance',
    pool: 'party',
    label: 'Late-Night-Social',
    svg: '<path d="M15.8 14.5A5.8 5.8 0 0 1 9.5 6.2 6.8 6.8 0 1 0 15.8 14.5z" fill="{{A}}" fill-opacity="0.36"/><path d="M17 5l.5 1.3 1.3.5-1.3.5L17 8.6l-.5-1.3-1.3-.5 1.3-.5zM19.5 10.5l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="currentColor" stroke="none"/>',
  },

  // =========================================================================
  // 5. STRICTLY / COMPETITION / WORKSHOPS (15)
  // =========================================================================
  {
    id: 'str-trophy',
    pool: 'strictly',
    label: 'Pokal',
    svg: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="{{A}}" fill-opacity="0.38"/><path d="M7 6H4.5a2 2 0 0 0 2 3.2M17 6h2.5a2 2 0 0 1-2 3.2M12 14v4M8.5 20h7"/>',
  },
  {
    id: 'str-medal',
    pool: 'strictly',
    label: 'Medaille',
    svg: '<path d="M8.5 3.5l3.5 5 3.5-5"/><circle cx="12" cy="14.2" r="5.5" fill="{{A}}" fill-opacity="0.36"/><path d="M12 11.4l.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3z" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'str-podium',
    pool: 'strictly',
    label: 'Treppchen',
    svg: '<rect x="9" y="6" width="6" height="14" rx="1" fill="{{A}}" fill-opacity="0.45"/><rect x="3" y="11" width="6" height="9" rx="1" fill="{{A}}" fill-opacity="0.25"/><rect x="15" y="13" width="6" height="7" rx="1" fill="{{A}}" fill-opacity="0.25"/><path d="M12 9.5v3"/>',
  },
  {
    id: 'str-star',
    pool: 'strictly',
    label: 'Strictly-Stern',
    svg: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.2 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.2 5.9-.8z" fill="{{A}}" fill-opacity="0.38"/>',
  },
  {
    id: 'str-heels',
    pool: 'strictly',
    label: 'Tanzschuh',
    svg: '<path d="M4 17h15.5c1 0 1.2-1.4.2-2-2.4-1.3-4.5-3.4-6-6.5L11 5.5 8 10l-3 2.5V17z" fill="{{A}}" fill-opacity="0.32"/><path d="M5.5 17v2.5"/>',
  },
  {
    id: 'str-sneaker',
    pool: 'strictly',
    label: 'Swing-Sneaker',
    svg: '<path d="M4 15.5h16a1.5 1.5 0 0 1 0 3H4a1.5 1.5 0 0 1 0-3z" fill="{{A}}" fill-opacity="0.45"/><path d="M4.5 15.5V9.5l3.5-2 4.5 3.5 5 1.5a3 3 0 0 1 2 3"/><path d="M11 10.5l1.2-1.2M13.2 11.4l1-1.2"/>',
  },
  {
    id: 'str-metronome',
    pool: 'strictly',
    label: 'Metronom',
    svg: '<path d="M7.5 20L10 4.5h4L16.5 20z" fill="{{A}}" fill-opacity="0.28"/><path d="M12 16l4.8-8.2"/><circle cx="15" cy="10.8" r="1.4" fill="{{A}}"/>',
  },
  {
    id: 'str-spotlight',
    pool: 'strictly',
    label: 'Spotlight',
    svg: '<path d="M8 3h8l-1 4H9z" fill="{{A}}" fill-opacity="0.5"/><path d="M9 7L4 20h16L15 7z" fill="{{A}}" fill-opacity="0.2"/><ellipse cx="12" cy="19.5" rx="6" ry="1.6"/>',
  },
  {
    id: 'str-crown',
    pool: 'strictly',
    label: 'Champion-Krone',
    svg: '<path d="M4 17.5l1.8-9.5L10 12l2-6 2 6 4.2-4L20 17.5z" fill="{{A}}" fill-opacity="0.38"/><path d="M4 20h16"/>',
  },
  {
    id: 'str-laurel',
    pool: 'strictly',
    label: 'Lorbeerkranz',
    svg: '<path d="M9 19a7.5 7.5 0 0 1-3-11.5M15 19a7.5 7.5 0 0 0 3-11.5"/><path d="M5.5 11.5l2-1M5.5 14.5l2-.5M18.5 11.5l-2-1M18.5 14.5l-2-.5"/><circle cx="12" cy="12" r="3" fill="{{A}}" fill-opacity="0.4"/>',
  },
  {
    id: 'str-stopwatch',
    pool: 'strictly',
    label: 'Timing',
    svg: '<path d="M9.5 3h5M12 3v3"/><circle cx="12" cy="13" r="7" fill="{{A}}" fill-opacity="0.24"/><path d="M12 9.5V13l2.6 1.8"/>',
  },
  {
    id: 'str-ribbon',
    pool: 'strictly',
    label: 'Siegerschleife',
    svg: '<circle cx="12" cy="9.5" r="5" fill="{{A}}" fill-opacity="0.36"/><path d="M9 13.8L7.5 20.5 12 18.2l4.5 2.3-1.5-6.7"/>',
  },
  {
    id: 'str-judge-pad',
    pool: 'strictly',
    label: 'Scorecard',
    svg: '<rect x="5" y="4.5" width="14" height="16" rx="2" fill="{{A}}" fill-opacity="0.24"/><path d="M9 3h6v3H9z"/><path d="M8.5 11h7M8.5 14.5h4.5"/><path d="M15.5 14l1 1 2-2"/>',
  },
  {
    id: 'str-bowtie',
    pool: 'strictly',
    label: 'Gala-Fliege',
    svg: '<path d="M4 8l6 4-6 4V8zM20 8l-6 4 6 4V8z" fill="{{A}}" fill-opacity="0.38"/><circle cx="12" cy="12" r="2.2" fill="{{A}}"/>',
  },
  {
    id: 'str-flame',
    pool: 'strictly',
    label: 'Dance-Fire',
    svg: '<path d="M12.5 3.5c2 3 5.5 5.4 5.5 10a6 6 0 1 1-12 0c0-2.5 1.4-4.5 2.8-5.8-.1 1.7.8 2.8 2 2.8.8-2.2 1.2-4.4 1.7-7z" fill="{{A}}" fill-opacity="0.36"/>',
  },

  // =========================================================================
  // 6. HANGOUT / COMMUNITY / TRAVEL (15)
  // =========================================================================
  {
    id: 'hang-coffee',
    pool: 'hangout',
    label: 'Kaffee-Treff',
    svg: '<path d="M5 9h11v5.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5V9z" fill="{{A}}" fill-opacity="0.32"/><path d="M16 10h2a2.2 2.2 0 0 1 0 4.4h-2"/><path d="M8.5 4.5c0 1.2 1 1.8 1 3M12.5 4.5c0 1.2 1 1.8 1 3"/>',
  },
  {
    id: 'hang-tea',
    pool: 'hangout',
    label: 'Tee-Pause',
    svg: '<path d="M5 10h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-3z" fill="{{A}}" fill-opacity="0.28"/><path d="M4 19h16M14 10v3.5l1.5 1.5"/>',
  },
  {
    id: 'hang-pizza',
    pool: 'hangout',
    label: 'Pizza-Night',
    svg: '<path d="M12 3.5l8.5 15.5a12 12 0 0 1-17 0z" fill="{{A}}" fill-opacity="0.32"/><circle cx="10.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="14" cy="14.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="10" cy="16" r="1.1" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'hang-croissant',
    pool: 'hangout',
    label: 'Frühstück',
    svg: '<path d="M4 15c0-5 3.5-8.5 8-8.5s8 3.5 8 8.5c-1.8 1.4-4 2-8 2s-6.2-.6-8-2z" fill="{{A}}" fill-opacity="0.32"/><path d="M8.5 7.5l1.5 8M15.5 7.5l-1.5 8"/>',
  },
  {
    id: 'hang-icecream',
    pool: 'hangout',
    label: 'Eis-Pause',
    svg: '<path d="M8.5 12h7L12 20.5z" fill="{{A}}" fill-opacity="0.22"/><path d="M7.5 12a4.5 4.5 0 0 1 9 0" fill="{{A}}" fill-opacity="0.45"/><circle cx="12" cy="6.2" r="1.2" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'hang-camera',
    pool: 'hangout',
    label: 'Foto-Spot',
    svg: '<rect x="3.5" y="7" width="17" height="12" rx="2.2" fill="{{A}}" fill-opacity="0.26"/><path d="M8.5 7l1.5-2.5h4L15.5 7"/><circle cx="12" cy="13" r="3.4" fill="{{A}}" fill-opacity="0.4"/>',
  },
  {
    id: 'hang-globe',
    pool: 'hangout',
    label: 'Community-Welt',
    svg: '<circle cx="12" cy="12" r="8.5" fill="{{A}}" fill-opacity="0.22"/><ellipse cx="12" cy="12" rx="3.8" ry="8.5"/><path d="M3.8 12h16.4"/>',
  },
  {
    id: 'hang-suitcase',
    pool: 'hangout',
    label: 'Weekend-Trip',
    svg: '<rect x="4" y="7.5" width="16" height="12" rx="2" fill="{{A}}" fill-opacity="0.28"/><path d="M9 7.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2.5M8.5 7.5v12M15.5 7.5v12"/>',
  },
  {
    id: 'hang-train',
    pool: 'hangout',
    label: 'Bahnanreise',
    svg: '<rect x="5.5" y="4" width="13" height="12.5" rx="2.5" fill="{{A}}" fill-opacity="0.26"/><path d="M5.5 10.5h13M9 16.5l-2 3.5M15 16.5l2 3.5"/><circle cx="9" cy="13.5" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="13.5" r="1" fill="currentColor" stroke="none"/>',
  },
  {
    id: 'hang-bike',
    pool: 'hangout',
    label: 'City-Ride',
    svg: '<circle cx="6.5" cy="15.5" r="3.5" fill="{{A}}" fill-opacity="0.22"/><circle cx="17.5" cy="15.5" r="3.5" fill="{{A}}" fill-opacity="0.22"/><path d="M6.5 15.5l4-7h4.5l2.5 7M10.5 8.5l2 7M9 6.5h2.5"/>',
  },
  {
    id: 'hang-paper-plane',
    pool: 'hangout',
    label: 'Anreise',
    svg: '<path d="M20.5 4.5L3.5 11l6.5 2.5L12.5 20z" fill="{{A}}" fill-opacity="0.3"/><path d="M20.5 4.5L10 13.5"/>',
  },
  {
    id: 'hang-umbrella',
    pool: 'hangout',
    label: 'Wetterfest',
    svg: '<path d="M4 12a8 8 0 0 1 16 0z" fill="{{A}}" fill-opacity="0.32"/><path d="M12 4v14a2 2 0 0 1-4 0"/>',
  },
  {
    id: 'hang-sunglasses',
    pool: 'hangout',
    label: 'Vibe-Check',
    svg: '<rect x="3" y="9.5" width="7.2" height="5.5" rx="2.5" fill="{{A}}" fill-opacity="0.4"/><rect x="13.8" y="9.5" width="7.2" height="5.5" rx="2.5" fill="{{A}}" fill-opacity="0.4"/><path d="M10.2 12h3.6M3 10.5l2-3M21 10.5l-2-3"/>',
  },
  {
    id: 'hang-campfire',
    pool: 'hangout',
    label: 'Gemütlich',
    svg: '<path d="M12 4.5c2 2.5 4.5 4.5 4.5 7.8a4.5 4.5 0 0 1-9 0c0-2.1 1.1-3.6 2.2-4.8 0 1.4.8 2.2 1.6 2.2.4-1.7.5-3.4.7-5.2z" fill="{{A}}" fill-opacity="0.38"/><path d="M5 19.5l14-2.5M5 17l14 2.5"/>',
  },
  {
    id: 'hang-chat-heart',
    pool: 'hangout',
    label: 'Schnack',
    svg: '<path d="M4 6.5a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V16A2.5 2.5 0 0 1 4 13.5v-7z" fill="{{A}}" fill-opacity="0.26"/><path d="M12 13s-2.8-1.8-2.8-3.6a1.7 1.7 0 0 1 2.8-1.2 1.7 1.7 0 0 1 2.8 1.2C14.8 11.2 12 13 12 13z" fill="{{A}}" stroke-width="1.2"/>',
  },

  // =========================================================================
  // 7. REGISTRATION / CONNECT / WCS FLOW (15)
  // =========================================================================
  {
    id: 'reg-clipboard',
    pool: 'registration',
    label: 'Anmeldung',
    svg: '<rect x="5" y="4.5" width="14" height="16" rx="2" fill="{{A}}" fill-opacity="0.25"/><path d="M9 3h6v3H9z"/><path d="M9 12.8l2 2 4.2-4.4"/>',
  },
  {
    id: 'reg-connect',
    pool: 'registration',
    label: 'Connect',
    svg: '<circle cx="6.5" cy="12" r="2.8" fill="{{A}}" fill-opacity="0.45"/><circle cx="17.5" cy="12" r="2.8" fill="{{A}}" fill-opacity="0.45"/><path d="M9.3 12h5.4M12 7v2M12 15v2"/>',
  },
  {
    id: 'reg-duo-silhouettes',
    pool: 'registration',
    label: 'Tanzpaar',
    svg: '<circle cx="8.5" cy="8" r="2.5" fill="{{A}}"/><circle cx="15.5" cy="8" r="2.5" fill="{{A}}"/><path d="M4.5 19v-2.5a4 4 0 0 1 7.5-1.9M19.5 19v-2.5a4 4 0 0 0-7.5-1.9"/>',
  },
  {
    id: 'reg-slot',
    pool: 'registration',
    label: 'Der Slot',
    svg: '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/><circle cx="12" cy="12" r="2" fill="{{A}}"/>',
  },
  {
    id: 'reg-swirl',
    pool: 'registration',
    label: 'Spin & Flow',
    svg: '<path d="M12 5a7 7 0 1 1-6.2 10.2"/><path d="M5.5 11.5l.3 3.7 3.5-1.2"/><circle cx="12" cy="12" r="2.4" fill="{{A}}" fill-opacity="0.5"/>',
  },
  {
    id: 'reg-anchor',
    pool: 'registration',
    label: 'Anchor Step',
    svg: '<circle cx="12" cy="6" r="2" fill="{{A}}"/><path d="M12 8v11M8.5 11h7M5.5 14a6.5 6.5 0 0 0 13 0"/>',
  },
  {
    id: 'reg-wave',
    pool: 'registration',
    label: 'WCS-Welle',
    svg: '<path d="M3 10c3-4 6 4 9 0s6 4 9 0"/><path d="M3 15c3-4 6 4 9 0s6 4 9 0" stroke="{{A}}" stroke-opacity="0.9"/>',
  },
  {
    id: 'reg-infinity',
    pool: 'registration',
    label: 'Elasticity',
    svg: '<path d="M7.5 16c-2.5 0-4-1.8-4-4s1.5-4 4-4c3 0 6 8 9 8 2.5 0 4-1.8 4-4s-1.5-4-4-4c-3 0-6 8-9 8z" fill="{{A}}" fill-opacity="0.24"/>',
  },
  {
    id: 'reg-compass',
    pool: 'registration',
    label: 'Wegweiser',
    svg: '<circle cx="12" cy="12" r="8.5" fill="{{A}}" fill-opacity="0.2"/><polygon points="16.2,7.8 13.7,13.7 7.8,16.2 10.3,10.3" fill="{{A}}" fill-opacity="0.55"/>',
  },
  {
    id: 'reg-bookmark',
    pool: 'registration',
    label: 'Merker',
    svg: '<path d="M6.5 4.5h11a1.5 1.5 0 0 1 1.5 1.5v14l-7-4-7 4V6a1.5 1.5 0 0 1 1.5-1.5z" fill="{{A}}" fill-opacity="0.32"/>',
  },
  {
    id: 'reg-megaphone',
    pool: 'registration',
    label: 'Aufruf',
    svg: '<path d="M4 10v4a1 1 0 0 0 1 1h2l7.5 4V5L7 9H5a1 1 0 0 0-1 1z" fill="{{A}}" fill-opacity="0.32"/><path d="M18 9.5a3 3 0 0 1 0 5M7 15l1 4.5"/>',
  },
  {
    id: 'reg-key',
    pool: 'registration',
    label: 'Zugang',
    svg: '<circle cx="8" cy="12" r="4" fill="{{A}}" fill-opacity="0.3"/><path d="M12 12h8.5M17.5 12v3M20 12v2"/>',
  },
  {
    id: 'reg-paperclip',
    pool: 'registration',
    label: 'Notiz',
    svg: '<path d="M16.5 8.5l-6.8 6.8a2 2 0 1 1-2.8-2.8l7.5-7.5a3.5 3.5 0 0 1 5 5l-7.5 7.5a5 5 0 0 1-7-7l6.2-6.2"/>',
  },
  {
    id: 'reg-shield-check',
    pool: 'registration',
    label: 'Check',
    svg: '<path d="M12 3.5l7.5 3v5.5c0 4.5-3.2 7.5-7.5 8.8-4.3-1.3-7.5-4.3-7.5-8.8V6.5z" fill="{{A}}" fill-opacity="0.28"/><path d="M8.8 12.2l2.2 2.2 4.3-4.6"/>',
  },
  {
    id: 'reg-sunburst',
    pool: 'registration',
    label: 'Gute Laune',
    svg: '<circle cx="12" cy="12" r="5" fill="{{A}}" fill-opacity="0.38"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18"/>',
  },
];

export const BOARD_AVATAR_MOTIF_COUNT = BOARD_AVATAR_MOTIFS.length;

export function getBoardAvatarPool(post: {
  boardType?: string;
  ticketKind?: string;
  pairupPurposes?: readonly string[];
}): BoardAvatarPool {
  if (post.boardType === 'ticket') {
    const tokens = String(post.ticketKind || '')
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 1 && tokens[0] === 'couple_both') return 'couple_both';
    if (tokens.includes('single')) return 'single';
    if (tokens.includes('couple_part')) return 'couple_part';
    if (tokens.includes('couple_both')) return 'couple_both';
    if (tokens.includes('party')) return 'party';
    return 'single';
  }
  const purposes = Array.isArray(post.pairupPurposes) ? post.pairupPurposes : [];
  if (purposes.includes('strictly')) return 'strictly';
  if (purposes.includes('hangout')) return 'hangout';
  return 'registration';
}

export const BOARD_AVATAR_POOLS: Readonly<Record<BoardAvatarPool, readonly BoardAvatarMotif[]>> = {
  single: BOARD_AVATAR_MOTIFS.filter((m) => m.pool === 'single'),
  couple_part: BOARD_AVATAR_MOTIFS.filter((m) => m.pool === 'couple_part'),
  couple_both: BOARD_AVATAR_MOTIFS.filter((m) => m.pool === 'couple_both'),
  party: BOARD_AVATAR_MOTIFS.filter((m) => m.pool === 'party'),
  strictly: BOARD_AVATAR_MOTIFS.filter((m) => m.pool === 'strictly'),
  hangout: BOARD_AVATAR_MOTIFS.filter((m) => m.pool === 'hangout'),
  registration: BOARD_AVATAR_MOTIFS.filter((m) => m.pool === 'registration'),
};

/**
 * Kompakte Pool-Map für den Inline-Embed (`boardEmbed.ts`), damit dort exakt
 * dieselben 100 Motive als Single Source of Truth verfügbar sind.
 */
export const BOARD_AVATAR_POOL_SVGS: Readonly<Record<BoardAvatarPool, readonly string[]>> = {
  single: BOARD_AVATAR_POOLS.single.map((m) => m.svg),
  couple_part: BOARD_AVATAR_POOLS.couple_part.map((m) => m.svg),
  couple_both: BOARD_AVATAR_POOLS.couple_both.map((m) => m.svg),
  party: BOARD_AVATAR_POOLS.party.map((m) => m.svg),
  strictly: BOARD_AVATAR_POOLS.strictly.map((m) => m.svg),
  hangout: BOARD_AVATAR_POOLS.hangout.map((m) => m.svg),
  registration: BOARD_AVATAR_POOLS.registration.map((m) => m.svg),
};
