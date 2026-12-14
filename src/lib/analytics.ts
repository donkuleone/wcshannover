export type UmamiEventData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: {
      track: (eventName: string, eventData?: UmamiEventData) => void;
    };
  }
}

/**
 * Datensparsames Umami-Tracking (cookie-frei).
 * Dokumentierte Event-Namen gemäß GEMINI.md.
 */
export function trackUmamiEvent(eventName: string, eventData?: UmamiEventData): void {
  try {
    if (typeof window !== 'undefined' && typeof window.umami?.track === 'function') {
      if (eventData && Object.keys(eventData).length > 0) {
        window.umami.track(eventName, eventData);
      } else {
        window.umami.track(eventName);
      }
    }
  } catch {
    // Never block UI interactions if analytics is blocked
  }
}
