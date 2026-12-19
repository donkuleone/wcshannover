/**
 * GET / POST /api/edit-event
 * Öffentlicher (aber token-geschützter) Endpunkt für Magic-Edit-Links.
 * Token wird über `X-Edit-Token` Header übertragen (verhindert Token in URL-/Access-Logs).
 *
 * - GET: Lädt die editierbaren Felder des verknüpften Events (ohne interne Felder).
 * - POST: Legt eine Änderungsmeldung (status='pending', payload.isEdit=true) mit
 *   Vorher/Nachher-Diff in `submissions` an – kein blindes Direkt-Überschreiben.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import {
  ADMIN_BASE_URL,
  DEFAULT_NOTIFY_FROM,
  sendResendEmail,
} from '../../src/lib/d1Notify.ts';
import {
  EDITABLE_EVENT_FIELDS,
  ENSURE_EDIT_TOKENS_INDEX_SQL,
  ENSURE_EDIT_TOKENS_TABLE_SQL,
  QUICK_ACTION_LABELS,
  buildEventEditDiff,
  extractEditableEventFields,
  hashEditToken,
  isPlausibleEditToken,
  normalizeQuickAction,
  type EditableEventField,
} from '../../src/lib/editTokens.ts';
import {
  jsonResponse,
  missingDbResponse,
  type PagesFunctionContext,
} from './_types.ts';

const EDIT_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Edit-Token',
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: EDIT_CORS(context.request.headers.get('Origin')) });
}

interface TokenRow {
  token_hash: string;
  submission_id: string;
  published_event_id: string;
  source_brand: string;
  expires_at: string;
  revoked_at: string | null;
}

async function resolveActiveToken(
  db: NonNullable<PagesFunctionContext['env']['DB']>,
  rawToken: string,
): Promise<{ ok: true; tokenRow: TokenRow; eventRow: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  if (!isPlausibleEditToken(rawToken)) {
    return { ok: false, status: 401, error: 'Dieser Bearbeitungs-Link ist ungültig.' };
  }

  await db.prepare(ENSURE_EDIT_TOKENS_TABLE_SQL).run();
  await db.prepare(ENSURE_EDIT_TOKENS_INDEX_SQL).run();

  const tokenHash = await hashEditToken(rawToken);
  const tokenRow = await db
    .prepare(
      'SELECT token_hash, submission_id, published_event_id, source_brand, expires_at, revoked_at FROM event_edit_tokens WHERE token_hash = ? LIMIT 1;',
    )
    .bind(tokenHash)
    .first<TokenRow>();

  if (!tokenRow) {
    return { ok: false, status: 404, error: 'Dieser Bearbeitungs-Link wurde nicht gefunden oder ist abgelaufen.' };
  }
  if (tokenRow.revoked_at) {
    return { ok: false, status: 403, error: 'Dieser Bearbeitungs-Link wurde gesperrt oder durch einen neuen Link ersetzt.' };
  }
  const expiresMs = Date.parse(tokenRow.expires_at);
  if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
    return { ok: false, status: 410, error: 'Dieser Bearbeitungs-Link ist leider abgelaufen.' };
  }

  const eventRow = await db
    .prepare('SELECT * FROM events WHERE id = ? LIMIT 1;')
    .bind(tokenRow.published_event_id)
    .first<Record<string, unknown>>();

  if (!eventRow) {
    return { ok: false, status: 404, error: 'Die zugehörige Veranstaltung wurde nicht mehr gefunden.' };
  }

  return { ok: true, tokenRow, eventRow };
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = EDIT_CORS(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const rawToken = String(context.request.headers.get('X-Edit-Token') || '').trim();
  try {
    const resolved = await resolveActiveToken(db, rawToken);
    if (!resolved.ok) {
      return jsonResponse({ ok: false, error: resolved.error }, resolved.status, corsHeaders, 'no-store');
    }

    const event = extractEditableEventFields(resolved.eventRow);
    return jsonResponse(
      {
        ok: true,
        event,
        meta: {
          publishedEventId: resolved.tokenRow.published_event_id,
          sourceBrand: resolved.tokenRow.source_brand || 'hannover',
          expiresAt: resolved.tokenRow.expires_at,
        },
      },
      200,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden des Events.' },
      500,
      corsHeaders,
    );
  }
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = EDIT_CORS(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }

  const rawToken = String(context.request.headers.get('X-Edit-Token') || body.token || '').trim();
  try {
    const resolved = await resolveActiveToken(db, rawToken);
    if (!resolved.ok) {
      return jsonResponse({ ok: false, error: resolved.error }, resolved.status, corsHeaders, 'no-store');
    }

    const before = extractEditableEventFields(resolved.eventRow);
    const quickAction = normalizeQuickAction(body.quickAction);
    const editorName = String(body.editorName || '').trim().slice(0, 80);
    const editorNote = String(body.editorNote || '').trim().slice(0, 600);
    const incomingChanges =
      body.changes && typeof body.changes === 'object' && !Array.isArray(body.changes)
        ? (body.changes as Record<string, unknown>)
        : {};

    const proposed: Record<EditableEventField, string> = { ...before } as Record<EditableEventField, string>;
    for (const field of EDITABLE_EVENT_FIELDS) {
      if (field in incomingChanges && incomingChanges[field] !== undefined) {
        const maxLen = field === 'beschreibung' ? 1200 : 300;
        proposed[field] = String(incomingChanges[field] ?? '').trim().slice(0, maxLen);
      }
    }

    if (quickAction === 'sold_out') {
      proposed.ticket_status = 'Ausverkauft';
    } else if (quickAction === 'waitlist') {
      proposed.ticket_status = proposed.ticket_status && proposed.ticket_status.toLowerCase().includes('warteliste')
        ? proposed.ticket_status
        : 'Warteliste';
    } else if (quickAction === 'cancelled') {
      proposed.ticket_status = 'Abgesagt';
    }

    if (!proposed.titel) {
      return jsonResponse({ ok: false, error: 'Bitte gib einen Titel an.' }, 400, corsHeaders);
    }

    const diff = buildEventEditDiff(before, proposed);
    if (diff.length === 0 && quickAction === 'none' && !editorNote) {
      return jsonResponse(
        { ok: false, error: 'Es wurden keine Änderungen vorgenommen.' },
        400,
        corsHeaders,
      );
    }

    const submissionId = `edit-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
    const nowIso = new Date().toISOString();

    const payload: Record<string, unknown> = {
      ...proposed,
      isEdit: true,
      publishedEventId: resolved.tokenRow.published_event_id,
      sourceBrand: resolved.tokenRow.source_brand || 'hannover',
      quickAction,
      editorName,
      editorNote,
      beforeSnapshot: before,
      diff,
    };

    await db
      .prepare(
        `INSERT INTO submissions (id, status, titel, datum, end_datum, ort, veranstalter, payload_json, submitted_at)
         VALUES (?, 'pending', ?, ?, ?, ?, ?, ?, ?);`,
      )
      .bind(
        submissionId,
        proposed.titel,
        proposed.datum,
        proposed.endDatum,
        proposed.ort,
        proposed.veranstalter,
        JSON.stringify(payload),
        nowIso,
      )
      .run();

    await db
      .prepare('UPDATE event_edit_tokens SET last_used_at = ? WHERE token_hash = ?;')
      .bind(nowIso, resolved.tokenRow.token_hash)
      .run();

    // Admin-Benachrichtigung (best-effort)
    const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
    const notifyTo = String(context.env.NOTIFY_EMAIL_TO || '').trim();
    const notifyFrom = String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM;
    let notified = false;
    if (resendApiKey && notifyTo) {
      const actionLabel = QUICK_ACTION_LABELS[quickAction];
      const diffLines = diff.map((d) => `• ${d.label}: "${d.before || '—'}" → "${d.after || '—'}"`);
      const text = [
        `Änderungsvorschlag für bestehendes Event: ${proposed.titel}`,
        `Aktion: ${actionLabel}`,
        `Event-ID: ${resolved.tokenRow.published_event_id}`,
        ...(editorName ? [`Eingereicht von: ${editorName}`] : []),
        ...(editorNote ? [`Notiz: ${editorNote}`] : []),
        '',
        ...(diffLines.length > 0 ? ['Änderungen:', ...diffLines] : ['(Keine Feldänderung, nur Aktion/Notiz)']),
        '',
        `Direkt prüfen: ${ADMIN_BASE_URL}?tab=submissions`,
      ].join('\n');

      notified = await sendResendEmail({
        apiKey: resendApiKey,
        from: notifyFrom,
        to: notifyTo,
        subject: `Änderungswunsch (${actionLabel}): ${proposed.titel}`,
        text,
      });
    }

    return jsonResponse(
      {
        ok: true,
        submissionId,
        quickAction,
        diffCount: diff.length,
        notified,
      },
      201,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern der Änderung.' },
      500,
      corsHeaders,
    );
  }
}
