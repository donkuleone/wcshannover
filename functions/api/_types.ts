/**
 * Minimale Cloudflare D1 & Pages Functions Typdefinitionen
 * (vermeidet eine zusätzliche Abhängigkeit auf @cloudflare/workers-types).
 */

import { checkAdminAccess, parseAccessConfig, type AdminIdentity } from '../../src/lib/d1Admin.ts';

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[]; success: boolean }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean; meta?: { changes?: number; last_row_id?: number } }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  /** Atomare Ausführung mehrerer Statements (Cloudflare D1 `batch`). */
  batch?(
    statements: D1PreparedStatement[],
  ): Promise<{ success: boolean; meta?: { changes?: number; last_row_id?: number } }[]>;
}

export interface D1Env {
  DB?: D1Database;
  ENVIRONMENT?: string;
  ADMIN_API_TOKEN?: string;
  /** Team-Domain für die Prüfung von Cloudflare-Access-JWTs, z. B. 	eam.cloudflareaccess.com. */
  CF_ACCESS_TEAM_DOMAIN?: string;
  /** AUD-Tag(s) der Access-App(s) dieser Domain (mehrere per Komma). */
  CF_ACCESS_AUD?: string;
  RESEND_API_KEY?: string;
  NOTIFY_EMAIL_TO?: string;
  NOTIFY_EMAIL_FROM?: string;
  NOTIFY_EMAIL_REPLY_TO?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_MODEL_FLYER?: string;
  GEMINI_MODEL_TRANSLATE?: string;
  PUBLIC_EXTRACT_IP_DAILY_LIMIT?: string;
  PUBLIC_EXTRACT_GLOBAL_DAILY_LIMIT?: string;
  /** Limits für Pro-Radar Änderungs- & Löschanträge (Double-Opt-In). */
  PRO_EDIT_IP_DAILY_LIMIT?: string;
  PRO_EDIT_GLOBAL_DAILY_LIMIT?: string;
  PRO_REMOVAL_EMAIL_DAILY_LIMIT?: string;
  PRO_REMOVAL_TOKEN_TTL_HOURS?: string;
  /** Allgemeines App-Secret für HMAC-Signaturen/deterministische Links (z. B. Pinnwand, künftig Abmelde-/Hero-Links). */
  APP_SECRET?: string;
  /** Legacy-Fallback für `APP_SECRET`. */
  BOARD_LINK_SECRET?: string;
  /** Optionale Rate-Limit-Overrides für die Pinnwand (/api/board, /api/board-action). */
  BOARD_CREATE_IP_DAILY_LIMIT?: string;
  BOARD_CREATE_EMAIL_HOURLY_LIMIT?: string;
  BOARD_MSG_POST_DAILY_LIMIT?: string;
  BOARD_MSG_SENDER_POST_DAILY_LIMIT?: string;
  BOARD_MSG_IP_HOURLY_LIMIT?: string;
  BOARD_REPORT_IP_DAILY_LIMIT?: string;
  /** Mindestanzahl freigegebener Erst-Meldungen für automatisches Vertrauen (Standard 5). */
  EDIT_TRUST_MIN_APPROVED?: string;
  /** Max. direkt live übernommene Änderungen je Event und 24 h (Standard 5). */
  EDIT_LIVE_LIMIT_PER_DAY?: string;
  /** Wie `EDIT_LIVE_LIMIT_PER_DAY`, aber für Community Heroes (Standard 25). */
  EDIT_HERO_LIVE_LIMIT_PER_DAY?: string;
  /** Max. direkt veröffentlichte neue Events je Community Hero und 24 h (Standard 10). */
  HERO_NEW_EVENTS_PER_DAY?: string;
  /** Fine-grained GitHub-Token (Contents: read/write) für `repository_dispatch` nach manuellen Admin-Änderungen. */
  GITHUB_DISPATCH_TOKEN?: string;
  /** Optionales Feature-Flag (`false`/`0` deaktiviert den sofortigen Sync-Dispatch). */
  ENABLE_SYNC_TRIGGER?: string;
}

export interface PagesFunctionContext<TParams extends Record<string, string> = Record<string, string>> {
  request: Request;
  env: D1Env;
  params: TParams;
  waitUntil?: (promise: Promise<unknown>) => void;
}

export function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Record<string, string>,
  cacheControl = 'public, max-age=300, stale-while-revalidate=600',
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? cacheControl : 'no-store',
      ...corsHeaders,
    },
  });
}

export function missingDbResponse(corsHeaders: Record<string, string>): Response {
  return jsonResponse(
    {
      ok: false,
      error: 'D1 binding "DB" is not configured on this Cloudflare Pages project yet.',
    },
    503,
    corsHeaders,
  );
}

export async function requireAdmin(
  context: PagesFunctionContext,
  corsHeaders: Record<string, string>,
): Promise<{ ok: true; identity: AdminIdentity } | { ok: false; response: Response }> {
  const identity = await checkAdminAccess(
    context.request.headers,
    context.env.ADMIN_API_TOKEN,
    parseAccessConfig(context.env.CF_ACCESS_TEAM_DOMAIN, context.env.CF_ACCESS_AUD),
  );
  if (!identity.authorized) {
    return {
      ok: false,
      response: jsonResponse(
        {
          ok: false,
          error:
            'Nicht autorisiert. Bitte über Cloudflare Access (/admin/) anmelden oder gültigen Bearer-Token übergeben.',
        },
        401,
        corsHeaders,
        'no-store',
      ),
    };
  }
  return { ok: true, identity };
}
