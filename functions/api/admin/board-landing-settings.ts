/**
 * GET /api/admin/board-landing-settings → Schwellen der Pinnwand-Landingpages (Einladungsblock / Zähler)
 * PUT /api/admin/board-landing-settings → { inviteBelow, counterMin } speichern (Tabelle `site_settings`)
 */
import {
  BOARD_LANDING_SETTING_KEYS,
  ENSURE_SITE_SETTINGS_TABLE_SQL,
  boardLandingSettingsFromRows,
  isValidBoardLandingSetting,
  normalizeBoardLandingSettings,
} from '../../../src/lib/boardLandingSettings.ts';
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type D1Database,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

async function readSettings(db: D1Database) {
  await db.prepare(ENSURE_SITE_SETTINGS_TABLE_SQL).run();
  const rows = await db
    .prepare('SELECT key, value FROM site_settings WHERE key IN (?, ?);')
    .bind(BOARD_LANDING_SETTING_KEYS.inviteBelow, BOARD_LANDING_SETTING_KEYS.counterMin)
    .all<{ key: string; value: string }>();
  return boardLandingSettingsFromRows(rows.results ?? []);
}

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);
  try {
    return jsonResponse({ ok: true, settings: await readSettings(db) }, 200, corsHeaders);
  } catch {
    return jsonResponse({ ok: false, error: 'Einstellungen konnten nicht geladen werden.' }, 500, corsHeaders);
  }
}

export async function onRequestPut(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: { inviteBelow?: unknown; counterMin?: unknown };
  try {
    body = (await context.request.json()) as typeof body;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }
  if (!isValidBoardLandingSetting(body.inviteBelow) || !isValidBoardLandingSetting(body.counterMin)) {
    return jsonResponse(
      { ok: false, error: 'Die Werte müssen ganze Zahlen von 1 bis 50 sein.' },
      400,
      corsHeaders,
    );
  }

  const settings = normalizeBoardLandingSettings(body);
  try {
    await db.prepare(ENSURE_SITE_SETTINGS_TABLE_SQL).run();
    const now = new Date().toISOString();
    const upsert = `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`;
    await db.prepare(upsert).bind(BOARD_LANDING_SETTING_KEYS.inviteBelow, String(settings.inviteBelow), now).run();
    await db.prepare(upsert).bind(BOARD_LANDING_SETTING_KEYS.counterMin, String(settings.counterMin), now).run();
    return jsonResponse({ ok: true, settings }, 200, corsHeaders);
  } catch {
    return jsonResponse({ ok: false, error: 'Einstellungen konnten nicht gespeichert werden.' }, 500, corsHeaders);
  }
}
