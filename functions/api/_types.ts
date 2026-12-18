/**
 * Minimale Cloudflare D1 & Pages Functions Typdefinitionen
 * (vermeidet eine zusätzliche Abhängigkeit auf @cloudflare/workers-types).
 */

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[]; success: boolean }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface D1Env {
  DB?: D1Database;
}

export interface PagesFunctionContext<TParams extends Record<string, string> = Record<string, string>> {
  request: Request;
  env: D1Env;
  params: TParams;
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
