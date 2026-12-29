/** Zählt, was im Admin Aufmerksamkeit braucht und in „Heute zu tun“ sowie in der Navigation als Badge erscheint. */
export interface AttentionCounts {
  /** Offene Pro-Radar-Anfragen (Status „Offen“). */
  proRequests: number;
  /** Live übernommene Änderungen, die noch bestätigt werden müssen (Absagen), plus offene Hero-Anträge. */
  liveChanges: number;
  /** Überfällige Automations plus offenes Prompt-Feedback für das Badge im Bereich „Bestand & Betrieb“. */
  automations: number;
  /** Kürzlich live übernommene Änderungen (letzte Tage, nicht zurückgenommen) zur Nachkontrolle. */
  recentLive: RecentLiveItem[];
}

export interface RecentLiveItem {
  id: string;
  titel: string;
  submittedAt: string;
}

export function countProRequests(payload: { counts?: { pending?: number } } | null | undefined): number {
  return Math.max(0, payload?.counts?.pending ?? 0);
}

export function countLiveAttention(
  activity: { items?: { payload?: { cancellationPending?: boolean; confirmedAt?: string; revertedAt?: string } }[] } | null | undefined,
  heroRequests: { requests?: unknown[] } | null | undefined,
): number {
  const cancellations = (activity?.items ?? []).filter(
    (i) => i.payload?.cancellationPending && !i.payload.confirmedAt && !i.payload.revertedAt,
  ).length;
  return cancellations + (heroRequests?.requests?.length ?? 0);
}

export function countAutomationAttention(
  analytics: { overdue?: readonly { overdue?: boolean }[] } | null | undefined,
  feedback: { counts?: { open?: number } } | null | undefined,
): number {
  const overdue = (analytics?.overdue ?? []).filter((o) => Boolean(o.overdue)).length;
  const openFeedback = Math.max(0, feedback?.counts?.open ?? 0);
  return overdue + openFeedback;
}

export const RECENT_LIVE_DAYS = 3;
export const RECENT_LIVE_MAX = 5;

/** Live übernommene Änderungen der letzten `days` Tage, die nicht zurückgenommen wurden (neueste zuerst). */
export function recentLiveChanges(
  activity: { items?: { id: string; titel: string; submittedAt: string; payload?: { revertedAt?: string } }[] } | null | undefined,
  now: Date = new Date(),
  days: number = RECENT_LIVE_DAYS,
): RecentLiveItem[] {
  const since = now.getTime() - days * 86_400_000;
  return (activity?.items ?? [])
    .filter((i) => !i.payload?.revertedAt && Date.parse(i.submittedAt) >= since)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    .slice(0, RECENT_LIVE_MAX)
    .map((i) => ({ id: i.id, titel: i.titel, submittedAt: i.submittedAt }));
}
