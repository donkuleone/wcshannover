/**
 * Run-Feedback: reine Hilfsfunktionen für strukturiertes Feedback aus Automation-Läufen
 * (`run_feedback` in Cloudflare D1). Keine Cloudflare-Abhängigkeiten → gut testbar.
 */
import { clipText, normalizeRunId, normalizeRunSource } from './runAnalytics.ts';

export const FEEDBACK_CATEGORIES = [
  'prompt_gap',
  'source_discovery',
  'source_broken',
  'data_anomaly',
  'tool_hint',
] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_SEVERITIES = ['info', 'hinweis', 'wichtig'] as const;
export type FeedbackSeverity = (typeof FEEDBACK_SEVERITIES)[number];

export const FEEDBACK_STATUSES = ['open', 'applied', 'dismissed'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  prompt_gap: 'Prompt-Lücke',
  source_discovery: 'Neue Quelle',
  source_broken: 'Kaputte Quelle',
  data_anomaly: 'Daten-Auffälligkeit',
  tool_hint: 'Tool-Hinweis',
};

export const FEEDBACK_SEVERITY_LABELS: Record<FeedbackSeverity, string> = {
  info: 'Info',
  hinweis: 'Hinweis',
  wichtig: 'Wichtig',
};

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  open: 'Offen',
  applied: 'Umgesetzt',
  dismissed: 'Verworfen',
};

export const MAX_FEEDBACK_PER_RUN = 3;

export interface RunFeedbackInput {
  run_id: string | null;
  source: string;
  category: FeedbackCategory;
  severity: FeedbackSeverity;
  title: string;
  detail: string;
  target_file: string;
  suggested_change: string;
}

export interface RunFeedbackRow extends RunFeedbackInput {
  id: number;
  created_at: string;
  updated_at: string;
  status: FeedbackStatus;
  resolution_note: string;
}

export function normalizeFeedbackCategory(value: unknown): FeedbackCategory | null {
  const v = String(value ?? '').trim().toLowerCase();
  return (FEEDBACK_CATEGORIES as readonly string[]).includes(v) ? (v as FeedbackCategory) : null;
}

export function normalizeFeedbackSeverity(value: unknown): FeedbackSeverity {
  const v = String(value ?? '').trim().toLowerCase();
  return (FEEDBACK_SEVERITIES as readonly string[]).includes(v) ? (v as FeedbackSeverity) : 'hinweis';
}

export function normalizeFeedbackStatus(value: unknown): FeedbackStatus | null {
  const v = String(value ?? '').trim().toLowerCase();
  return (FEEDBACK_STATUSES as readonly string[]).includes(v) ? (v as FeedbackStatus) : null;
}

/** Validiert eine relative Repo-Pfadangabe (optional, z. B. `prompts/update_regional.txt`). */
export function normalizeTargetFile(value: unknown): string {
  const v = String(value ?? '').trim().replace(/^\/+/, '');
  if (!v) return '';
  if (v.includes('..') || !/^[A-Za-z0-9._/-]{1,120}$/.test(v)) return '';
  return v;
}

export type FeedbackValidationResult =
  | { ok: true; value: RunFeedbackInput }
  | { ok: false; error: string };

/**
 * Validiert und bereinigt einen Feedback-Eintrag. `fallbackRunId`/`fallbackSource` kommen
 * aus dem `X-Run-Id`-Header bzw. der Lauf-Zuordnung.
 */
export function validateFeedbackInput(
  raw: Record<string, unknown>,
  fallbackRunId?: string | null,
  fallbackSource?: string,
): FeedbackValidationResult {
  const category = normalizeFeedbackCategory(raw.category);
  if (!category) {
    return {
      ok: false,
      error:
        'Ungültige Kategorie (erlaubt: prompt_gap, source_discovery, source_broken, data_anomaly, tool_hint).',
    };
  }
  const title = clipText(raw.title, 180);
  if (title.length < 5) {
    return { ok: false, error: 'Titel fehlt oder ist zu kurz (mind. 5 Zeichen).' };
  }
  const runId = normalizeRunId(raw.run_id ?? raw.runId ?? fallbackRunId) || null;
  const source = normalizeRunSource(raw.source ?? fallbackSource) || 'manual_admin';
  const severity = normalizeFeedbackSeverity(raw.severity);
  const detail = clipText(raw.detail, 1500);
  const target_file = normalizeTargetFile(raw.target_file ?? raw.targetFile);
  const suggested_change = clipText(raw.suggested_change ?? raw.suggestedChange, 1200);

  return {
    ok: true,
    value: {
      run_id: runId,
      source,
      category,
      severity,
      title,
      detail,
      target_file,
      suggested_change,
    },
  };
}
