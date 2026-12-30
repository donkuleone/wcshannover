/**
 * GET / POST / PUT / DELETE /api/admin/pro-profiles
 * Geschützte CRUD-API für kuratierte Pro-/Trainer-Profile in Cloudflare D1 (`pro_profiles`, Migration 017).
 * - GET: Liste (`?slug=` für ein Profil, `?removed=1` inkl. Tombstones, `?compact=1` ohne lange Texte)
 * - POST/PUT: Upsert (Teil-Updates möglich). Automatisierte Läufe (Bearer-Token) respektieren
 *   `is_manual`/`locked_fields` und Tombstones; manuelle Admin-Änderungen (Cloudflare Access) setzen
 *   `is_manual` standardmäßig auf 1.
 * - DELETE: `?slug=` setzt den Tombstone (`removed = 1`), `&hard=1` löscht die Zeile endgültig.
 * Jede Mutation landet atomar im Änderungsprotokoll (`event_changes`, `event_id = pro:<slug>`).
 */
import { getCorsHeaders } from '../../../src/lib/d1.ts';
import {
  applyProfileProtection,
  diffProProfileFields,
  fieldsToColumns,
  isValidProSlug,
  mapRowToCuratedProfile,
  normalizeProProfileInput,
  parseLockedFields,
} from '../../../src/lib/proProfiles.ts';
import { PSEUDO_SOURCES, type ChangeAction } from '../../../src/lib/runAnalytics.ts';
import { parseWsdcSummaryJson, type WsdcMatchCandidate } from '../../../src/lib/wsdcPoints.ts';
import { RUN_HEADERS, resolveRunContext, runWithChangeLog } from '../_runLog.ts';
import {
  jsonResponse,
  missingDbResponse,
  requireAdmin,
  type PagesFunctionContext,
} from '../_types.ts';
import { scheduleSyncDispatch } from '../_triggerSync.ts';

const ADMIN_CORS = (origin: string | null) => ({
  ...getCorsHeaders(origin),
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, ' + RUN_HEADERS,
});

export function onRequestOptions(context: PagesFunctionContext): Response {
  return new Response(null, { status: 204, headers: ADMIN_CORS(context.request.headers.get('Origin')) });
}

type Row = Record<string, unknown>;

function parseCandidates(raw: unknown): WsdcMatchCandidate[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WsdcMatchCandidate[]) : [];
  } catch {
    return [];
  }
}

function toApiProfile(row: Row) {
  const rawWsdcId = row.wsdc_id;
  const wsdcId =
    rawWsdcId === null || rawWsdcId === undefined || rawWsdcId === ''
      ? null
      : Number.isFinite(Number(rawWsdcId))
        ? Math.trunc(Number(rawWsdcId))
        : null;
  return {
    slug: String(row.slug),
    ...mapRowToCuratedProfile(row),
    updatedAtIso: String(row.updated_at || ''),
    isManual: Number(row.is_manual) === 1,
    lockedFields: parseLockedFields(row.locked_fields),
    removed: Number(row.removed) === 1,
    wsdcId,
    wsdcMatchStatus: String(row.wsdc_match_status || ''),
    wsdcCandidates: parseCandidates(row.wsdc_candidates_json),
    wsdcSyncedAt: String(row.wsdc_synced_at || ''),
    hideWsdcPoints: Number(row.hide_wsdc_points) === 1,
    videosSyncedAt: String(row.videos_synced_at || ''),
  };
}

function isMissingTable(err: unknown): boolean {
  return /no such table/i.test(err instanceof Error ? err.message : String(err));
}

function changeRecord(
  runCtx: { runId: string | null; source: string },
  slug: string,
  action: ChangeAction,
  fields: string[],
) {
  return {
    runId: runCtx.runId,
    source: runCtx.source,
    eventId: `pro:${slug}`,
    action,
    fields,
    country: '',
    category: 'pro_profile',
    scope: 'pro' as const,
  };
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const slug = String(url.searchParams.get('slug') || '').trim().toLowerCase();
  const includeRemoved = url.searchParams.get('removed') === '1';
  try {
    if (slug) {
      const row = await db.prepare('SELECT * FROM pro_profiles WHERE slug = ? LIMIT 1;').bind(slug).first<Row>();
      if (!row) return jsonResponse({ ok: false, error: `Profil "${slug}" nicht gefunden.` }, 404, corsHeaders);
      return jsonResponse({ ok: true, profile: toApiProfile(row) }, 200, corsHeaders, 'no-store');
    }
    const rows = await db
      .prepare(
        includeRemoved
          ? 'SELECT * FROM pro_profiles ORDER BY slug ASC;'
          : 'SELECT * FROM pro_profiles WHERE removed = 0 ORDER BY slug ASC;',
      )
      .all<Row>();
    const profiles = (rows.results || []).map(toApiProfile);
    return jsonResponse({ ok: true, count: profiles.length, profiles }, 200, corsHeaders, 'no-store');
  } catch (err) {
    if (isMissingTable(err)) {
      return jsonResponse({ ok: true, count: 0, profiles: [], migrationPending: true }, 200, corsHeaders, 'no-store');
    }
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Laden der Profile.' },
      500,
      corsHeaders,
    );
  }
}

async function handleUpsert(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  let body: Row;
  try {
    body = (await context.request.json()) as Row;
  } catch {
    return jsonResponse({ ok: false, error: 'Ungültiges JSON im Request-Body.' }, 400, corsHeaders);
  }
  const normalized = normalizeProProfileInput(body);
  if (!normalized.ok) return jsonResponse({ ok: false, error: normalized.error }, 400, corsHeaders);
  const input = normalized.input;

  try {
    const runCtx = await resolveRunContext(context, db, auth.identity.method);
    const manualEdit = runCtx.source === PSEUDO_SOURCES.manualAdmin;
    const existing = await db.prepare('SELECT * FROM pro_profiles WHERE slug = ? LIMIT 1;').bind(input.slug).first<Row>();

    // Tombstone: automatisierte Läufe legen entfernte Profile nie neu an.
    if (existing && Number(existing.removed) === 1 && !manualEdit) {
      return jsonResponse(
        { ok: false, error: 'Profil wurde entfernt (Tombstone) und kann nur manuell reaktiviert werden.' },
        409,
        corsHeaders,
      );
    }

    const protectedResult = applyProfileProtection(
      existing as { is_manual: number; locked_fields: string } | null,
      input.fields,
      manualEdit,
    );
    const cols = fieldsToColumns(protectedResult.fields);
    const changedFields = diffProProfileFields(existing, cols);

    const nextManual =
      input.isManual !== undefined ? (input.isManual ? 1 : 0) : manualEdit && changedFields.length > 0 ? 1 : Number(existing?.is_manual ?? 0);
    const nextLocked =
      manualEdit && input.lockedFields !== undefined
        ? input.lockedFields.join(',')
        : String(existing?.locked_fields ?? '');
    const nextRemoved = manualEdit && input.removed !== undefined ? (input.removed ? 1 : 0) : Number(existing?.removed ?? 0);

    // Optionale WSDC-Verknüpfung (nur manuelle Admin-Änderungen via Cloudflare Access)
    let wsdcChanged = false;
    const wsdcValues: Record<string, string | number | null> = {};
    if (manualEdit && 'wsdcId' in body) {
      const rawWsdc = body.wsdcId;
      const nextWsdcId =
        rawWsdc === null || rawWsdc === '' || rawWsdc === undefined
          ? null
          : Number.isFinite(Number(rawWsdc)) && Number(rawWsdc) >= 0
            ? Math.trunc(Number(rawWsdc))
            : undefined;
      if (nextWsdcId !== undefined) {
        const prevWsdcId =
          existing?.wsdc_id === null || existing?.wsdc_id === undefined || existing?.wsdc_id === ''
            ? null
            : Math.trunc(Number(existing.wsdc_id));
        if (nextWsdcId !== prevWsdcId) {
          wsdcChanged = true;
          wsdcValues.wsdc_id = nextWsdcId;
          wsdcValues.wsdc_candidates_json = '[]';
          if (nextWsdcId === null) {
            wsdcValues.wsdc_match_status = '';
            wsdcValues.wsdc_summary_json = '';
          } else if (nextWsdcId === 0) {
            wsdcValues.wsdc_match_status = 'not_found';
            wsdcValues.wsdc_summary_json = '';
          } else {
            wsdcValues.wsdc_match_status = 'manual';
            const parsedSummary = parseWsdcSummaryJson(body.wsdcSummary);
            wsdcValues.wsdc_summary_json = parsedSummary ? JSON.stringify(parsedSummary) : '';
            wsdcValues.wsdc_synced_at = parsedSummary ? parsedSummary.syncedAt || new Date().toISOString() : '';
          }
        } else if (nextWsdcId && nextWsdcId > 0 && 'wsdcSummary' in body) {
          const parsedSummary = parseWsdcSummaryJson(body.wsdcSummary);
          if (parsedSummary) {
            const nextSumJson = JSON.stringify(parsedSummary);
            if (nextSumJson !== String(existing?.wsdc_summary_json || '')) {
              wsdcChanged = true;
              wsdcValues.wsdc_summary_json = nextSumJson;
              wsdcValues.wsdc_synced_at = parsedSummary.syncedAt || new Date().toISOString();
            }
          }
        }
      }
    }
    if (manualEdit && 'hideWsdcPoints' in body) {
      const nextHide = body.hideWsdcPoints ? 1 : 0;
      if (!existing || nextHide !== Number(existing.hide_wsdc_points ?? 0)) {
        wsdcChanged = true;
        wsdcValues.hide_wsdc_points = nextHide;
      }
    }

    const metaChanged =
      !existing ||
      nextManual !== Number(existing.is_manual) ||
      nextLocked !== String(existing.locked_fields ?? '') ||
      nextRemoved !== Number(existing.removed) ||
      wsdcChanged;
    if (existing && changedFields.length === 0 && !metaChanged) {
      return jsonResponse(
        {
          ok: true,
          unchanged: true,
          skippedFields: protectedResult.skipped,
          profile: toApiProfile(existing),
        },
        200,
        corsHeaders,
        'no-store',
      );
    }

    const now = new Date().toISOString();
    const values: Record<string, string | number | null> = {
      ...cols,
      ...wsdcValues,
      is_manual: nextManual,
      locked_fields: nextLocked,
      removed: nextRemoved,
    };
    if (!existing || changedFields.length > 0) values.updated_at = now;

    const entries = Object.entries(values);
    let sql: string;
    let params: (string | number | null)[];
    if (existing) {
      sql = `UPDATE pro_profiles SET ${entries.map(([k]) => `${k} = ?`).join(', ')} WHERE slug = ?;`;
      params = [...entries.map(([, v]) => v), input.slug];
    } else {
      const all = { slug: input.slug, ...values };
      const keys = Object.keys(all);
      sql = `INSERT INTO pro_profiles (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')});`;
      params = Object.values(all);
    }

    let action: ChangeAction = 'update';
    if (!existing) action = 'create';
    else if (nextRemoved === 1 && Number(existing.removed) === 0) action = 'archive';
    else if (nextRemoved === 0 && Number(existing.removed) === 1) action = 'reactivate';
    else if (changedFields.length > 0 && !existing.bio_de && !existing.tagline_de) action = 'enrich';
    const logFields = changedFields.length > 0 ? changedFields : wsdcChanged ? ['wsdc'] : metaChanged ? ['protection'] : [];

    await runWithChangeLog(
      db,
      db.prepare(sql).bind(...params),
      changeRecord(runCtx, input.slug, action, logFields),
    );
    const syncTriggered = scheduleSyncDispatch(context, {
      source: runCtx.source,
      runId: runCtx.runId,
      reason: 'admin_pro_profile',
    });
    const saved = await db.prepare('SELECT * FROM pro_profiles WHERE slug = ? LIMIT 1;').bind(input.slug).first<Row>();
    return jsonResponse(
      {
        ok: true,
        created: !existing,
        skippedFields: protectedResult.skipped,
        profile: saved ? toApiProfile(saved) : null,
        syncTriggered,
      },
      existing ? 200 : 201,
      corsHeaders,
      'no-store',
    );
  } catch (err) {
    if (isMissingTable(err)) {
      return jsonResponse(
        { ok: false, error: 'Migration 017 (pro_profiles) ist noch nicht angewendet.' },
        503,
        corsHeaders,
      );
    }
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Speichern des Profils.' },
      500,
      corsHeaders,
    );
  }
}

export function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handleUpsert(context);
}

export function onRequestPut(context: PagesFunctionContext): Promise<Response> {
  return handleUpsert(context);
}

export async function onRequestDelete(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = ADMIN_CORS(context.request.headers.get('Origin'));
  const auth = await requireAdmin(context, corsHeaders);
  if (!auth.ok) return auth.response;
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  const url = new URL(context.request.url);
  const slug = String(url.searchParams.get('slug') || '').trim().toLowerCase();
  const hard = url.searchParams.get('hard') === '1';
  if (!slug || !isValidProSlug(slug)) {
    return jsonResponse({ ok: false, error: 'Parameter "slug" ist erforderlich.' }, 400, corsHeaders);
  }

  try {
    const runCtx = await resolveRunContext(context, db, auth.identity.method);
    const existing = await db.prepare('SELECT * FROM pro_profiles WHERE slug = ? LIMIT 1;').bind(slug).first<Row>();
    if (!existing) return jsonResponse({ ok: false, error: `Profil "${slug}" nicht gefunden.` }, 404, corsHeaders);

    const mutation = hard
      ? db.prepare('DELETE FROM pro_profiles WHERE slug = ?;').bind(slug)
      : db
          .prepare("UPDATE pro_profiles SET removed = 1, updated_at = ? WHERE slug = ?;")
          .bind(new Date().toISOString(), slug);
    await runWithChangeLog(db, mutation, changeRecord(runCtx, slug, hard ? 'delete' : 'archive', []));
    const syncTriggered = scheduleSyncDispatch(context, {
      source: runCtx.source,
      runId: runCtx.runId,
      reason: 'admin_pro_profile_delete',
    });
    return jsonResponse({ ok: true, slug, hard, syncTriggered }, 200, corsHeaders, 'no-store');
  } catch (err) {
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Fehler beim Entfernen des Profils.' },
      500,
      corsHeaders,
    );
  }
}
