/**
 * Im Admin einstellbare Schwellenwerte der Pinnwand-Landingpages (Tabelle `site_settings`, Migration 019).
 *  - `inviteBelow`: Der lange Einladungsblock erscheint, solange weniger als N passende Einträge existieren
 *    (Standard 1 = nur bei 0 Einträgen).
 *  - `counterMin`: Der Zähler („3 Tickets verfügbar …“) erscheint ab N Einträgen (Standard 3).
 */
export interface BoardLandingSettings {
  inviteBelow: number;
  counterMin: number;
}

export const BOARD_LANDING_SETTINGS_DEFAULTS: BoardLandingSettings = { inviteBelow: 1, counterMin: 3 };
export const BOARD_LANDING_SETTINGS_MIN = 1;
export const BOARD_LANDING_SETTINGS_MAX = 50;

export const BOARD_LANDING_SETTING_KEYS = {
  inviteBelow: 'board_landing_invite_below',
  counterMin: 'board_landing_counter_min',
} as const;

export const ENSURE_SITE_SETTINGS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);`;

function toInt(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isInteger(n) ? n : null;
}

export function isValidBoardLandingSetting(value: unknown): boolean {
  const n = toInt(value);
  return n !== null && n >= BOARD_LANDING_SETTINGS_MIN && n <= BOARD_LANDING_SETTINGS_MAX;
}

/** Robust: ungültige/fehlende Werte fallen auf den Standard zurück. */
export function normalizeBoardLandingSettings(raw: Partial<Record<keyof BoardLandingSettings, unknown>> | null | undefined): BoardLandingSettings {
  const pick = (value: unknown, fallback: number): number => (isValidBoardLandingSetting(value) ? (toInt(value) as number) : fallback);
  return {
    inviteBelow: pick(raw?.inviteBelow, BOARD_LANDING_SETTINGS_DEFAULTS.inviteBelow),
    counterMin: pick(raw?.counterMin, BOARD_LANDING_SETTINGS_DEFAULTS.counterMin),
  };
}

export function boardLandingSettingsFromRows(rows: ReadonlyArray<{ key: string; value: string }>): BoardLandingSettings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return normalizeBoardLandingSettings({
    inviteBelow: map.get(BOARD_LANDING_SETTING_KEYS.inviteBelow),
    counterMin: map.get(BOARD_LANDING_SETTING_KEYS.counterMin),
  });
}
