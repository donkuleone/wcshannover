/**
 * GET /api/health
 * Liefert Status, Event-Anzahl und sync_meta der Cloudflare-D1-Datenbank.
 */
import { getCorsHeaders } from '../../src/lib/d1.ts';
import { withEdgeCache } from './_edgeCache.ts';
import {
  jsonResponse,
  missingDbResponse,
  type PagesFunctionContext,
} from './_types.ts';

export function onRequestOptions(context: PagesFunctionContext): Response {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  return new Response(null, { status: 204, headers: corsHeaders });
}

function resolveEnvironment(context: PagesFunctionContext): 'production' | 'preview' | 'local' {
  const configured = String(context.env.ENVIRONMENT || '').trim().toLowerCase();
  if (configured === 'preview' || configured === 'production' || configured === 'local') {
    return configured;
  }
  const host = new URL(context.request.url).hostname.toLowerCase();
  if (host.endsWith('.pages.dev')) return 'preview';
  if (host === 'localhost' || host === '127.0.0.1') return 'local';
  return 'production';
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  const corsHeaders = getCorsHeaders(context.request.headers.get('Origin'));
  const db = context.env.DB;
  if (!db) return missingDbResponse(corsHeaders);

  return withEdgeCache(context, { ttlSeconds: 60, corsHeaders }, async () => {
    try {
      const [countRow, metaResult] = await Promise.all([
        db.prepare('SELECT COUNT(*) AS total FROM events;').first<{ total: number }>(),
        db.prepare('SELECT key, value, updated_at FROM sync_meta;').all<{
          key: string;
          value: string;
          updated_at: string;
        }>(),
      ]);

      const meta: Record<string, string> = {};
      for (const row of metaResult.results || []) {
        meta[row.key] = row.value;
      }

      return jsonResponse(
        {
          ok: true,
          source: 'cloudflare-d1',
          environment: resolveEnvironment(context),
          eventCount: Number(countRow?.total ?? 0),
          meta,
        },
        200,
        corsHeaders,
        'no-store',
      );
    } catch (err) {
      return jsonResponse(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Unexpected D1 health error',
        },
        500,
        corsHeaders,
      );
    }
  });
}
