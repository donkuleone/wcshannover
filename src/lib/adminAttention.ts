/** Zählt, was im Admin Aufmerksamkeit braucht und in „Heute zu tun“ sowie in der Navigation als Badge erscheint. */
export interface AttentionCounts {
  /** Offene Pro-Radar-Anfragen (Status „Offen“). */
  proRequests: number;
  /** Live übernommene Änderungen, die noch bestätigt werden müssen (Absagen), plus offene Hero-Anträge. */
  liveChanges: number;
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
