/**
 * GET / PUT / DELETE /api/admin/translations
 * Geschützte CRUD-API für Event-Übersetzungen in Cloudflare D1 (Tabelle event_translations).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  cleanTranslationFields,
  computeTranslationSourceHash,
  mapD1RowToTranslationRecord,
} from '../../../src/lib/translations.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const eventId = String(url.searchParams.get('event_id') || '').trim();
  const lang = String(url.searchParams.get('lang') || 'en').trim().toLowerCase();

  if (lang !== 'en') {
    return jsonResponse({ ok: false, error: 'Aktuell wird nur lang="en" unterstützt.' }, 400, corsHeaders);
  }
  if (!eventId) {
    return jsonResponse({ ok: false, error: 'Parameter "event_id" ist erforderlich.' }, 400, corsHeaders);
  }

  try {
    const row = await db
      .prepare('SELECT * FROM event_translations WHERE event_id = ? AND lang = ?;')
      .bind(eventId, lang)
      .first<Record<string, unknown>>();

    return jsonResponse(
      {
        ok: true,
        translation: row ? mapD1RowToTranslationRecord(row) : null,
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected D1 error';
    if (msg.includes('no such table')) {
      return jsonResponse({ ok: true, translation: null, migrationPending: true }, 200, corsHeaders, 'no-store');
    }
    return jsonResponse({ ok: false, error: msg }, 500, corsHeaders);
  }
}

export async function onRequestPut(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const eventId = String(body.event_id || '').trim();
  const lang = String(body.lang || 'en').trim().toLowerCase();
  if (!eventId) {
    return jsonResponse({ ok: false, error: 'Feld "event_id" ist erforderlich.' }, 400, corsHeaders);
  }
  if (lang !== 'en') {
    return jsonResponse({ ok: false, error: 'Aktuell wird nur lang="en" unterstützt.' }, 400, corsHeaders);
  }

  const fields = cleanTranslationFields(body);
  const isManual = body.is_manual === undefined ? 1 : body.is_manual ? 1 : 0;
  const provider = String(body.provider || (isManual ? 'admin-manual' : 'admin-auto')).trim();

  try {
    // Source-Hash aus den aktuellen DE-Feldern berechnen (falls Event existiert)
    const eventRow = await db
      .prepare('SELECT beschreibung, highlight, mitgliedschaft, preis FROM events WHERE id = ?;')
      .bind(eventId)
      .first<Record<string, unknown>>();
    const sourceHash = eventRow
      ? await computeTranslationSourceHash({
          beschreibung: String(eventRow.beschreibung || ''),
          highlight: String(eventRow.highlight || ''),
          mitgliedschaft: String(eventRow.mitgliedschaft || ''),
          preis: String(eventRow.preis || ''),
        })
      : String(body.source_hash || '').trim();

    await db
      .prepare(
        `INSERT INTO event_translations (
          event_id, lang, beschreibung, highlight, mitgliedschaft, preis,
          source_hash, is_manual, provider, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
        ON CONFLICT(event_id, lang) DO UPDATE SET
          beschreibung = excluded.beschreibung,
          highlight = excluded.highlight,
          mitgliedschaft = excluded.mitgliedschaft,
          preis = excluded.preis,
          source_hash = excluded.source_hash,
          is_manual = excluded.is_manual,
          provider = excluded.provider,
          updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
      )
      .bind(
        eventId,
        lang,
        fields.beschreibung || '',
        fields.highlight || '',
        fields.mitgliedschaft || '',
        fields.preis || '',
        sourceHash,
        isManual,
        provider,
      )
      .run();

    const saved = await db
      .prepare('SELECT * FROM event_translations WHERE event_id = ? AND lang = ?;')
      .bind(eventId, lang)
      .first<Record<string, unknown>>();

    return jsonResponse(
      {
        ok: true,
        translation: saved ? mapD1RowToTranslationRecord(saved) : null,
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern der Übersetzung.' },
      500,
      corsHeaders,
    );
  }
}

export async function onRequestDelete(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;

  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const eventId = String(url.searchParams.get('event_id') || '').trim();
  const lang = String(url.searchParams.get('lang') || 'en').trim().toLowerCase();
  if (!eventId) {
    return jsonResponse({ ok: false, error: 'Parameter "event_id" ist erforderlich.' }, 400, corsHeaders);
  }

  try {
    const result = await db
      .prepare('DELETE FROM event_translations WHERE event_id = ? AND lang = ?;')
      .bind(eventId, lang)
      .run();
    return jsonResponse(
      { ok: true, event_id: eventId, lang, deleted: Number(result.meta?.changes ?? 0) },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Löschen der Übersetzung.' },
      500,
      corsHeaders,
    );
  }
}
