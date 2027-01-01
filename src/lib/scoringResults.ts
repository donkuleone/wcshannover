import eventScoringLinksRaw from '../../public/data/event-scoring-links.json';
import type { PublicLocale } from './i18n';

export interface EventScoringLink {
  url: string;
  source: string;
}

const EVENT_SCORING_LINKS = eventScoringLinksRaw as Record<string, EventScoringLink>;

export const TROPHY_ICON_PATH =
  'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3';

export function getEventScoringLink(eventId: string | undefined | null): EventScoringLink | null {
  const id = String(eventId || '').trim();
  if (!id) return null;
  const entry = EVENT_SCORING_LINKS[id];
  if (!entry || !entry.url) return null;
  return entry;
}

/**
 * Normalizes a scoring.dance URL for display.
 * scoring.dance redirects bare `/events/<id>/` to the homepage `/`, while
 * `/events/<id>/results/` returns HTTP 200 directly for both upcoming and past events.
 */
export function resolveScoringUrl(link: EventScoringLink, _past: boolean): string {
  const url = String(link.url || '').trim();
  if (link.source !== 'scoring.dance') return url;
  const match = url.match(/^(https:\/\/scoring\.dance\/events\/\d+)(?:\/results)?\/?$/i);
  if (!match) return url;
  return `${match[1]}/results/`;
}

export function isEventPast(
  ev: { datum?: string | null; datumBis?: string | null },
  referenceDateIso?: string,
): boolean {
  const endStr = String(ev.datumBis || ev.datum || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endStr)) return false;
  const ref = String(referenceDateIso || new Date().toISOString()).slice(0, 10);
  return endStr < ref;
}

export function getResultsLinkLabel(locale: PublicLocale): string {
  switch (locale) {
    case 'de':
      return 'Ergebnisse';
    case 'fr':
      return 'Résultats';
    case 'pl':
      return 'Wyniki';
    default:
      return 'Results';
  }
}

export function getResultsBlockCopy(
  locale: PublicLocale,
  source: string,
  past: boolean,
): { title: string; subtitle: string; cta: string } {
  const srcLabel = source || 'scoring.dance';
  if (locale === 'de') {
    return {
      title: past ? 'Turnier-Ergebnisse' : `Turnier auf ${srcLabel}`,
      subtitle: past
        ? `Offizielle Ergebnisse auf ${srcLabel} ansehen (ohne eingebettete Namen).`
        : `Event- & Anmeldeübersicht auf ${srcLabel} öffnen.`,
      cta: past ? 'Ergebnisse' : srcLabel,
    };
  }
  if (locale === 'fr') {
    return {
      title: past ? 'Résultats du tournoi' : `Tournoi sur ${srcLabel}`,
      subtitle: past
        ? `Voir les résultats officiels sur ${srcLabel} (aucun nom hébergé ici).`
        : `Ouvrir la fiche du tournoi sur ${srcLabel}.`,
      cta: past ? 'Résultats' : srcLabel,
    };
  }
  if (locale === 'pl') {
    return {
      title: past ? 'Wyniki turnieju' : `Turniej w ${srcLabel}`,
      subtitle: past
        ? `Zobacz oficjalne wyniki w ${srcLabel} (bez przechowywania nazwisk).`
        : `Otwórz stronę turnieju w ${srcLabel}.`,
      cta: past ? 'Wyniki' : srcLabel,
    };
  }
  return {
    title: past ? 'Competition results' : `Event on ${srcLabel}`,
    subtitle: past
      ? `View official results on ${srcLabel} (no dancer names hosted here).`
      : `Open the event overview on ${srcLabel}.`,
    cta: past ? 'Results' : srcLabel,
  };
}
