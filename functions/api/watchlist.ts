/**
 * GET /api/watchlist?code=<code>   → Liest eine geteilte Merkliste aus D1.
 * POST /api/watchlist              → Speichert eine Event-ID-Liste (dedupliziert per Hash)
 *                                    und liefert einen kurzen Share-Code zurück.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import {
  isValidWatchlistShareCode,
  normalizeWatchlistIds,
} from '../../src/lib/watchlist.ts';
import {
  jsonResponse,
  missingDbResponse,
  type PagesFunctionContext,
} from './_types.ts';

const SHARE_CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
const SHARE_CODE_LENGTH = 8;

function generateShareCode(): string {
  const bytes = new Uint8Array(SHARE_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < SHARE_CODE_LENGTH; i += 1) {
    out += SHARE_CODE_ALPHABET[bytes[i] % SHARE_CODE_ALPHABET.length];
  }
  return out;
}

async function computeContentHash(ids: readonly string[]): Promise<string> {
  const canonical = [...ids].sort().join(',');
  const encoded = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function onRequestOptions(context: PagesFunctionContext): Response {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const code = (url.searchParams.get('code') || '').trim();
  if (!isValidWatchlistShareCode(code)) {
    return jsonResponse(
      { ok: false, error: 'Ungültiger Merklisten-Code.' },
      400,
      corsHeaders,
      'no-store',
    );
  }

  try {
    const row = await db
      .prepare('SELECT code, event_ids_json FROM shared_watchlists WHERE code = ? LIMIT 1;')
      .bind(code)
      .first<{ code: string; event_ids_json: string }>();

    if (!row) {
      return jsonResponse(
        { ok: false, error: 'Diese geteilte Merkliste wurde nicht gefunden.' },
        404,
        corsHeaders,
        'no-store',
      );
    }

    let parsedIds: unknown = [];
    try {
      parsedIds = JSON.parse(row.event_ids_json);
    } catch {
      parsedIds = [];
    }
    const ids = normalizeWatchlistIds(parsedIds);

    const touchPromise = db
      .prepare(
        "UPDATE shared_watchlists SET last_accessed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE code = ?;",
      )
      .bind(row.code)
      .run()
      .catch(() => {
        // Aktualisierung von last_accessed_at ist best-effort
      });
    if (typeof context.waitUntil === 'function') {
      context.waitUntil(touchPromise);
    }

    return jsonResponse(
      { ok: true, code: row.code, ids, eventCount: ids.length },
      200,
      corsHeaders,
      'public, max-age=300, stale-while-revalidate=600',
    );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Fehler beim Laden der geteilten Merkliste.',
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse(
      { ok: false, error: 'Ungültiges JSON im Request-Body.' },
      400,
      corsHeaders,
      'no-store',
    );
  }

  const rawIds =
    body && typeof body === 'object' && 'ids' in body
      ? (body as { ids?: unknown }).ids
      : undefined;
  const ids = normalizeWatchlistIds(rawIds);
  if (ids.length === 0) {
    return jsonResponse(
      { ok: false, error: 'Die Merkliste enthält keine gültigen Events.' },
      400,
      corsHeaders,
      'no-store',
    );
  }

  try {
    const contentHash = await computeContentHash(ids);
    const existing = await db
      .prepare('SELECT code FROM shared_watchlists WHERE content_hash = ? LIMIT 1;')
      .bind(contentHash)
      .first<{ code: string }>();

    if (existing?.code) {
      return jsonResponse(
        { ok: true, code: existing.code, eventCount: ids.length, reused: true },
        200,
        corsHeaders,
        'no-store',
      );
    }

    const eventIdsJson = JSON.stringify(ids);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = generateShareCode();
      try {
        await db
          .prepare(
            `INSERT INTO shared_watchlists (code, content_hash, event_ids_json, event_count)
             VALUES (?, ?, ?, ?);`,
          )
          .bind(code, contentHash, eventIdsJson, ids.length)
          .run();
        return jsonResponse(
          { ok: true, code, eventCount: ids.length, reused: false },
          201,
          corsHeaders,
          'no-store',
        );
      } catch {
        // Race-Condition auf content_hash oder Code-Kollision prüfen
        const raceRow = await db
          .prepare('SELECT code FROM shared_watchlists WHERE content_hash = ? LIMIT 1;')
          .bind(contentHash)
          .first<{ code: string }>();
        if (raceRow?.code) {
          return jsonResponse(
            { ok: true, code: raceRow.code, eventCount: ids.length, reused: true },
            200,
            corsHeaders,
            'no-store',
          );
        }
      }
    }

    return jsonResponse(
      { ok: false, error: 'Kurzlink konnte nicht erzeugt werden.' },
      500,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Fehler beim Speichern der geteilten Merkliste.',
      },
      500,
      corsHeaders,
      'no-store',
    );
  }
}
