/**
 * GET / POST /api/edit-event
 * Öffentlicher (aber token-geschützter) Endpunkt für Magic-Edit-Links.
 * Token wird über `X-Edit-Token` Header übertragen (verhindert Token in URL-/Access-Logs).
 *
 * - GET: Lädt die editierbaren Felder des verknüpften Events (ohne interne Felder)
 *   plus Vertrauens-Info (welche Änderungen sofort live gehen).
 * - POST: Trust first – Änderungen werden nach Stufen aufgeteilt (siehe `src/lib/editTrust.ts`):
 *   - Stufe A (Ticket-Status, Uhrzeit, Datum, Enddatum) immer sofort live,
 *   - Stufe B (Ort, Preis, Beschreibung … sowie Entfernen) live bei vertrauenswürdigen Melder:innen,
 *   - Stufe C (URL-Felder, Titel, Kategorie, Veranstalter) immer Admin-Prüfung.
 *   Direkt übernommene Änderungen werden als `approved`-Eintrag (`reviewed_by = auto:edit-link`) mit
 *   `beforeSnapshot` protokolliert und sind im Admin-UI per Klick zurücknehmbar. Der Rest landet als
 *   `pending`-Änderungsmeldung mit Vorher/Nachher-Diff in der Warteschlange.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { validateEventDateRange } from '../../src/lib/d1Submit.ts';
import {
  DEFAULT_NOTIFY_FROM,
  resolveAdminBaseUrl,
  resolveMailLocale,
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
  type EventDiffEntry,
} from '../../src/lib/editTokens.ts';
import {
  AUTO_REVIEWER,
  TRUST_REASON_LABELS,
  planEditApplication,
} from '../../src/lib/editTrust.ts';
import { formatRiskSummary, type FieldsRisk } from '../../src/lib/urlRisk.ts';
import {
  applyEventFieldChanges,
  isLiveEditRateLimited,
  loadTrustDecision,
  resolveSubmitterEmail,
} from './_editApply.ts';
import { ensureHeroRequestsTable, loadHeroState } from './_heroRequests.ts';
import { analyzeHeroWebsite, validateHeroRequest } from '../../src/lib/heroRequest.ts';
import { normalizeEmailForTrust } from '../../src/lib/editTrust.ts';
import {
  jsonResponse,
  missingDbResponse,
  type D1Database,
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
  db: D1Database,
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
    let trusted = false;
    let isHero = false;
    let heroStatus: { status: string; retryAfterDays?: number } = { status: 'unavailable' };
    try {
      const email = await resolveSubmitterEmail(db, resolved.tokenRow.published_event_id);
      const decision = await loadTrustDecision(db, context.env, {
        email,
        eventWebsite: event.website,
      });
      trusted = decision.trusted;
      isHero = decision.hero;
      const heroState = await loadHeroState(db, email, decision);
      heroStatus = { status: heroState.status, retryAfterDays: heroState.retryAfterDays };
    } catch {
      trusted = false;
    }

    return jsonResponse(
      {
        ok: true,
        event,
        meta: {
          publishedEventId: resolved.tokenRow.published_event_id,
          sourceBrand: resolved.tokenRow.source_brand || 'hannover',
          expiresAt: resolved.tokenRow.expires_at,
          trusted,
          isHero,
          hero: heroStatus,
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

function toChangeMap(diff: EventDiffEntry[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const entry of diff) map[entry.field] = entry.after;
  return map;
}

/** Fasst die Phishing-Befunde aller Diff-Einträge für Admin-Anzeige & Mail zusammen. */
function collectRisk(entries: EventDiffEntry[]): FieldsRisk {
  const findings = entries.flatMap((e) => e.risk?.findings ?? []);
  const level = findings.some((f) => f.level === 'suspicious')
    ? 'suspicious'
    : findings.length > 0
      ? 'notice'
      : 'none';
  return { level, findings };
}

/**
 * POST { action: "request_hero", name, organisation?, website?, message?, consent: true }
 * Community-Hero-Status beantragen (technisch `author_admin`). Wirkt erst nach Freigabe durch den Admin.
 */
async function handleHeroRequest(
  context: PagesFunctionContext,
  db: D1Database,
  resolved: { tokenRow: TokenRow; eventRow: Record<string, unknown> },
  body: Record<string, unknown>,
  corsHeaders: Record<string, string>,
): Promise<Response> {
  const validated = validateHeroRequest(body);
  if (!validated.ok) {
    return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders, 'no-store');
  }

  const eventId = resolved.tokenRow.published_event_id;
  const event = extractEditableEventFields(resolved.eventRow);
  const email = await resolveSubmitterEmail(db, eventId);
  if (!email) {
    return jsonResponse(
      { ok: false, error: 'Für diese Adresse ist aktuell keine Anfrage möglich.' },
      403,
      corsHeaders,
      'no-store',
    );
  }
  const decision = await loadTrustDecision(db, context.env, { email, eventWebsite: event.website });
  const state = await loadHeroState(db, email, decision);
  if (state.status !== 'ready') {
    const messages: Record<string, string> = {
      hero: 'Du bist bereits Community Hero.',
      pending: 'Deine Anfrage wird bereits geprüft.',
      cooldown: `Eine neue Anfrage ist erst in ${state.retryAfterDays ?? 30} Tagen möglich.`,
      unavailable: 'Für diese Adresse ist aktuell keine Anfrage möglich.',
    };
    return jsonResponse(
      { ok: false, error: messages[state.status] || messages.unavailable },
      409,
      corsHeaders,
      'no-store',
    );
  }

  const sourceBrand = resolved.tokenRow.source_brand || 'hannover';
  const locale = resolveMailLocale(body.locale, sourceBrand);
  const risk = analyzeHeroWebsite(validated.data.website);
  const id = `hero-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  await ensureHeroRequestsTable(db);
  await db
    .prepare(
      `INSERT INTO author_admin_requests (id, email, email_normalized, name, organisation, website, message, locale, source_brand, source_event_id, url_risk, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?);`,
    )
    .bind(
      id,
      email,
      normalizeEmailForTrust(email),
      validated.data.name,
      validated.data.organisation,
      validated.data.website,
      validated.data.message,
      locale,
      sourceBrand,
      eventId,
      risk ? JSON.stringify(risk) : '',
      new Date().toISOString(),
    )
    .run();

  const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
  const notifyTo = String(context.env.NOTIFY_EMAIL_TO || '').trim();
  const notifyFrom = String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM;
  let notified = false;
  if (resendApiKey && notifyTo) {
    const text = [
      'Neue Anfrage für den Community-Hero-Status:',
      '',
      `Name: ${validated.data.name}`,
      `E-Mail: ${email}`,
      ...(validated.data.organisation ? [`Verein/Organisation: ${validated.data.organisation}`] : []),
      ...(validated.data.website ? [`Website/Profil: ${validated.data.website}`] : []),
      ...(validated.data.message ? [`Nachricht: ${validated.data.message}`] : []),
      `Bisheriges Event (Link-Quelle): ${event.titel} (${eventId})`,
      `Herkunft: ${sourceBrand} · Sprache: ${locale}`,
      ...(risk
        ? [
            '',
            '⚠ Link-Hinweis zur angegebenen Website:',
            ...formatRiskSummary({ level: risk.level as 'notice' | 'suspicious', findings: risk.findings }),
          ]
        : []),
      '',
      `Prüfen & freigeben: ${resolveAdminBaseUrl(sourceBrand)}?tab=edits`,
    ].join('\n');
    notified = await sendResendEmail({
      apiKey: resendApiKey,
      from: notifyFrom,
      to: notifyTo,
      subject: `🦸 Neue Community-Hero-Anfrage: ${validated.data.name}`,
      text,
    });
  }

  return jsonResponse({ ok: true, requestId: id, notified }, 201, corsHeaders, 'no-store');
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

    const eventId = resolved.tokenRow.published_event_id;
    if (String(body.action || '') === 'request_hero') {
      return await handleHeroRequest(context, db, resolved, body, corsHeaders);
    }
    const sourceBrand = resolved.tokenRow.source_brand || 'hannover';
    const before = extractEditableEventFields(resolved.eventRow);
    const beforeStatus = String(resolved.eventRow.status || 'aktiv');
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
      proposed.ticket_status =
        proposed.ticket_status && proposed.ticket_status.toLowerCase().includes('warteliste')
          ? proposed.ticket_status
          : 'Warteliste';
    } else if (quickAction === 'cancelled') {
      proposed.ticket_status = 'Abgesagt';
    }

    if (!proposed.titel) {
      return jsonResponse({ ok: false, error: 'Bitte gib einen Titel an.' }, 400, corsHeaders);
    }

    if (quickAction !== 'delete_request') {
      if (!proposed.ort) {
        return jsonResponse(
          { ok: false, error: 'Bitte gib einen Ort (mindestens die Stadt) an.' },
          400,
          corsHeaders,
        );
      }
      if (!proposed.kategorie) {
        return jsonResponse({ ok: false, error: 'Bitte wähle eine Kategorie aus.' }, 400, corsHeaders);
      }
      if (!proposed.datum && !proposed.wiederholung) {
        return jsonResponse(
          { ok: false, error: 'Bitte gib ein Datum oder eine Wiederholung an.' },
          400,
          corsHeaders,
        );
      }
    }

    const dateError = validateEventDateRange({
      datum: proposed.datum,
      endDatum: proposed.endDatum,
      wiederholung: proposed.wiederholung,
      isEdit: true,
      beforeDatum: before.datum,
      beforeEndDatum: before.endDatum,
    });
    if (dateError) {
      return jsonResponse({ ok: false, error: dateError }, 400, corsHeaders);
    }

    const diff = buildEventEditDiff(before, proposed);
    if (diff.length === 0 && quickAction === 'none' && !editorNote) {
      return jsonResponse({ ok: false, error: 'Es wurden keine Änderungen vorgenommen.' }, 400, corsHeaders);
    }

    // --- Vertrauen & Stufenplan ---------------------------------------------------------------
    const submitterEmail = await resolveSubmitterEmail(db, eventId);
    const trust = await loadTrustDecision(db, context.env, {
      email: submitterEmail,
      eventWebsite: before.website,
    });
    const rateLimited = await isLiveEditRateLimited(db, context.env, eventId, new Date(), trust.hero);
    const plan = planEditApplication({ diff, quickAction, trust, rateLimited });

    const nowIso = new Date().toISOString();
    const stamp = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
    const basePayload = {
      isEdit: true,
      publishedEventId: eventId,
      sourceBrand,
      quickAction,
      editorName,
      editorNote,
    };

    let appliedNow = false;
    let liveSubmissionId = '';
    let archivedNow = false;

    // 1) Sofort live übernehmen -----------------------------------------------------------------
    if (plan.live.length > 0 || plan.liveArchive) {
      const changes = toChangeMap(plan.live);
      const applied = await applyEventFieldChanges(db, eventId, changes, {
        statusOverride: plan.liveArchive ? 'archiv' : undefined,
      });
      if (!applied.ok) {
        return jsonResponse(
          { ok: false, error: applied.error },
          applied.notFound ? 404 : 400,
          corsHeaders,
          'no-store',
        );
      }
      appliedNow = true;
      archivedNow = plan.liveArchive;
      liveSubmissionId = `edit-live-${stamp}`;
      const livePayload = {
        ...basePayload,
        autoApplied: true,
        appliedAt: nowIso,
        trustReason: trust.reason,
        trusted: trust.trusted,
        cancellationPending: plan.cancellationPending,
        suspicious: plan.suspicious,
        archived: plan.liveArchive,
        beforeStatus,
        beforeSnapshot: before,
        diff: plan.live,
      };
      await db
        .prepare(
          `INSERT INTO submissions (id, status, titel, datum, end_datum, ort, veranstalter, payload_json, submitted_at, reviewed_at, reviewed_by, review_note, published_event_id)
           VALUES (?, 'approved', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        )
        .bind(
          liveSubmissionId,
          applied.row.titel,
          applied.row.datum,
          applied.row.end_datum,
          applied.row.ort,
          applied.row.veranstalter,
          JSON.stringify(livePayload),
          nowIso,
          nowIso,
          AUTO_REVIEWER,
          `Automatisch übernommen (${TRUST_REASON_LABELS[trust.reason]})`,
          eventId,
        )
        .run();
    }

    // 2) Rest zur Prüfung in die Warteschlange --------------------------------------------------
    let pendingSubmissionId = '';
    const needsReviewEntry =
      plan.review.length > 0 ||
      plan.reviewArchive ||
      (!appliedNow && (quickAction !== 'none' || Boolean(editorNote)));
    if (needsReviewEntry) {
      // Basis für die Prüfmeldung = Stand nach den bereits live gegangenen Änderungen
      const liveAfter: Record<EditableEventField, string> = { ...before } as Record<EditableEventField, string>;
      for (const entry of plan.live) liveAfter[entry.field] = entry.after;
      const reviewProposed: Record<EditableEventField, string> = { ...liveAfter };
      for (const entry of plan.review) reviewProposed[entry.field] = entry.after;
      pendingSubmissionId = `edit-${stamp}`;
      await db
        .prepare(
          `INSERT INTO submissions (id, status, titel, datum, end_datum, ort, veranstalter, payload_json, submitted_at)
           VALUES (?, 'pending', ?, ?, ?, ?, ?, ?, ?);`,
        )
        .bind(
          pendingSubmissionId,
          reviewProposed.titel,
          reviewProposed.datum,
          reviewProposed.endDatum,
          reviewProposed.ort,
          reviewProposed.veranstalter,
          JSON.stringify({
            ...reviewProposed,
            ...basePayload,
            beforeSnapshot: liveAfter,
            diff: plan.review,
            urlRisk: collectRisk(plan.review),
          }),
          nowIso,
        )
        .run();
    }

    await db
      .prepare('UPDATE event_edit_tokens SET last_used_at = ? WHERE token_hash = ?;')
      .bind(nowIso, resolved.tokenRow.token_hash)
      .run();

    // 3) Admin-Benachrichtigung (best-effort) ---------------------------------------------------
    const resendApiKey = String(context.env.RESEND_API_KEY || '').trim();
    const notifyTo = String(context.env.NOTIFY_EMAIL_TO || '').trim();
    const notifyFrom = String(context.env.NOTIFY_EMAIL_FROM || '').trim() || DEFAULT_NOTIFY_FROM;
    let notified = false;
    if (resendApiKey && notifyTo) {
      const actionLabel = QUICK_ACTION_LABELS[quickAction];
      const fmt = (list: EventDiffEntry[]) =>
        list.map((d) => `• ${d.label}: "${d.before || '—'}" → "${d.after || '—'}"`);
      const text = [
        `Änderung an bestehendem Event: ${proposed.titel}`,
        `Aktion: ${actionLabel}`,
        `Event-ID: ${eventId}`,
        `Vertrauen: ${TRUST_REASON_LABELS[trust.reason]}${rateLimited ? ' · Tageslimit für Direkt-Änderungen erreicht' : ''}`,
        ...(editorName ? [`Eingereicht von: ${editorName}`] : []),
        ...(editorNote ? [`Notiz: ${editorNote}`] : []),
        '',
        ...(plan.suspicious
          ? ['⚠ PHISHING-VERDACHT – nie automatisch live, bitte genau prüfen:', ...formatRiskSummary(collectRisk(plan.review)), '']
          : []),
        ...(appliedNow
          ? [
              archivedNow ? 'SOFORT LIVE: Event archiviert (Entfernen).' : 'SOFORT LIVE übernommen:',
              ...fmt(plan.live),
              ...(plan.cancellationPending ? ['(Absage zunächst als „wird geprüft“ markiert – bitte bestätigen.)'] : []),
              `Zurücknehmen/Bestätigen: ${resolveAdminBaseUrl(sourceBrand)}?tab=edits`,
              '',
            ]
          : []),
        ...(needsReviewEntry
          ? [
              'ZUR PRÜFUNG:',
              ...(plan.review.length > 0 ? fmt(plan.review) : ['(Aktion/Notiz ohne Feldänderung)']),
              ...(plan.reviewArchive ? ['• Entfernen beantragt'] : []),
              `Direkt prüfen: ${resolveAdminBaseUrl(sourceBrand)}?tab=submissions`,
            ]
          : []),
      ].join('\n');

      notified = await sendResendEmail({
        apiKey: resendApiKey,
        from: notifyFrom,
        to: notifyTo,
        subject: `${plan.suspicious ? '⚠ Link-Verdacht – ' : ''}${appliedNow ? 'Live-Änderung' : 'Änderungswunsch'} (${actionLabel}): ${proposed.titel}`,
        text,
      });
    }

    return jsonResponse(
      {
        ok: true,
        submissionId: pendingSubmissionId || liveSubmissionId,
        quickAction,
        diffCount: diff.length,
        appliedNow,
        archivedNow,
        liveFields: plan.live.map((d) => d.field),
        reviewFields: plan.review.map((d) => d.field),
        reviewArchive: plan.reviewArchive,
        cancellationPending: plan.cancellationPending,
        suspicious: plan.suspicious,
        trusted: trust.trusted,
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
