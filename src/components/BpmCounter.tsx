import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { getCurrentLocale, getLocalizedRoute, type Locale } from '../lib/i18n.ts';

const DEBOUNCE_MS = 180;
const AUTO_RESET_MS = 2500;
const MAX_TAPS_WINDOW = 9; // 8 Intervalle

export interface WcsTempoZone {
  range: string;
  label: string;
  shortTitle: string;
  description: string;
  cls: string;
  dotColor: string;
}

export const WCS_TEMPO_ZONES: readonly WcsTempoZone[] = [
  {
    range: '< 88 BPM',
    label: 'Langsam · Blues / Acoustic-Feel',
    shortTitle: 'Langsam (Blues & Acoustic)',
    description: 'Viel Raum für Musikalität, langsame Verzögerungen, Body Movement und gefühlvolle Connection.',
    cls: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
    dotColor: '#0ea5e9',
  },
  {
    range: '88–108 BPM',
    label: 'Klassischer WCS-Groove',
    shortTitle: 'Klassischer WCS-Groove',
    description: 'Der typische West-Coast-Swing-Wohlfühlbereich für Social Dance, flüssige Basics und entspannte Variationen.',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    dotColor: '#10b981',
  },
  {
    range: '109–120 BPM',
    label: 'Up-Tempo · Flotter Social Dance',
    shortTitle: 'Up-Tempo (Pop & Funk)',
    description: 'Schwungvolle Pop-, Funk- und R&B-Tracks mit klarem Drive und knackigen Triple Steps.',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    dotColor: '#f59e0b',
  },
  {
    range: '> 120 BPM',
    label: 'Sehr schnell · High-Energy',
    shortTitle: 'Sehr schnell (High-Energy)',
    description: 'Kompakte Schritte, präzise Rahmenspannung und sportliche Energie – beliebt für kurze Highlights auf Partys.',
    cls: 'bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/40 dark:text-wcsPink-300',
    dotColor: '#E83E8C',
  },
] as const;

export const WCS_TEMPO_ZONES_EN: readonly WcsTempoZone[] = [
  {
    range: '< 88 BPM',
    label: 'Slow · Blues / Acoustic feel',
    shortTitle: 'Slow (Blues & Acoustic)',
    description: 'Plenty of room for musicality, slow delays, body movement, and expressive connection.',
    cls: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
    dotColor: '#0ea5e9',
  },
  {
    range: '88–108 BPM',
    label: 'Classic WCS Groove',
    shortTitle: 'Classic WCS Groove',
    description: 'The West Coast Swing sweet spot for social dancing, smooth basics, and relaxed variations.',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    dotColor: '#10b981',
  },
  {
    range: '109–120 BPM',
    label: 'Up-Tempo · Lively Social Dance',
    shortTitle: 'Up-Tempo (Pop & Funk)',
    description: 'Energetic pop, funk, and R&B tracks with clear drive and crisp triple steps.',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    dotColor: '#f59e0b',
  },
  {
    range: '> 120 BPM',
    label: 'Very Fast · High Energy',
    shortTitle: 'Very Fast (High Energy)',
    description: 'Compact steps, responsive frame, and athletic energy – great for high-energy party highlights.',
    cls: 'bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/40 dark:text-wcsPink-300',
    dotColor: '#E83E8C',
  },
] as const;

export function getWcsTempoZones(locale: Locale = 'de'): readonly WcsTempoZone[] {
  return locale === 'en' ? WCS_TEMPO_ZONES_EN : WCS_TEMPO_ZONES;
}

export function getWcsTempoMeta(bpm: number, locale: Locale = 'de') {
  if (bpm < 88) {
    return {
      label: locale === 'en' ? 'Slow · Blues / Acoustic feel' : 'Langsam · Blues / Acoustic-Feel',
      trackZone: 'Langsam (< 88)',
      cls: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
    };
  }
  if (bpm <= 108) {
    return {
      label: locale === 'en' ? 'Classic WCS Groove' : 'Klassischer WCS-Groove',
      trackZone: 'Klassischer WCS-Groove (88–108)',
      cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    };
  }
  if (bpm <= 120) {
    return {
      label: locale === 'en' ? 'Up-Tempo · Lively Social Dance' : 'Up-Tempo · Flotter Social Dance',
      trackZone: 'Up-Tempo (109–120)',
      cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    };
  }
  return {
    label: locale === 'en' ? 'Very Fast · High Energy' : 'Sehr schnell · High-Energy',
    trackZone: 'Sehr schnell (> 120)',
    cls: 'bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/40 dark:text-wcsPink-300',
  };
}

interface BpmCounterProps {
  active: boolean;
  variant?: 'modal' | 'standalone';
  onEscape?: () => void;
  showStandaloneLink?: boolean;
}

export function BpmCounter({
  active,
  variant = 'modal',
  onEscape,
  showStandaloneLink = false,
}: BpmCounterProps) {
  const locale = getCurrentLocale();
  const [bpm, setBpm] = useState<number | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const [pulsing, setPulsing] = useState(false);

  const tapsRef = useRef<number[]>([]);
  const lastTapRef = useRef<number>(0);
  const sessionTrackedRef = useRef(false);
  const lastInputRef = useRef<'Touch/Maus' | 'Leertaste'>('Touch/Maus');
  const latestBpmRef = useRef<number | null>(null);
  const finalizeTimerRef = useRef<number | null>(null);

  const flushMeasurement = useCallback(() => {
    if (finalizeTimerRef.current !== null) {
      window.clearTimeout(finalizeTimerRef.current);
      finalizeTimerRef.current = null;
    }
    if (
      !sessionTrackedRef.current &&
      tapsRef.current.length >= 4 &&
      latestBpmRef.current !== null
    ) {
      const meta = getWcsTempoMeta(latestBpmRef.current, 'de');
      trackUmamiEvent('BPM gemessen', {
        bpm: latestBpmRef.current,
        zone: meta.trackZone,
        eingabe: lastInputRef.current,
      });
      sessionTrackedRef.current = true;
    }
  }, []);

  const resetCounter = useCallback(
    (shouldFlush: boolean) => {
      if (shouldFlush) flushMeasurement();
      if (finalizeTimerRef.current !== null) {
        window.clearTimeout(finalizeTimerRef.current);
        finalizeTimerRef.current = null;
      }
      tapsRef.current = [];
      lastTapRef.current = 0;
      latestBpmRef.current = null;
      sessionTrackedRef.current = false;
      setBpm(null);
      setTapCount(0);
    },
    [flushMeasurement],
  );

  const registerTap = useCallback(
    (inputMethod: 'Touch/Maus' | 'Leertaste') => {
      const now = performance.now();
      if (lastTapRef.current > 0 && now - lastTapRef.current < DEBOUNCE_MS) {
        return;
      }

      if (lastTapRef.current > 0 && now - lastTapRef.current > AUTO_RESET_MS) {
        flushMeasurement();
        tapsRef.current = [];
        sessionTrackedRef.current = false;
      }

      lastTapRef.current = now;
      lastInputRef.current = inputMethod;
      tapsRef.current.push(now);
      if (tapsRef.current.length > MAX_TAPS_WINDOW) {
        tapsRef.current.shift();
      }

      setTapCount(tapsRef.current.length);
      setPulsing(false);
      window.requestAnimationFrame(() => setPulsing(true));

      if (tapsRef.current.length >= 2) {
        const first = tapsRef.current[0];
        const last = tapsRef.current[tapsRef.current.length - 1];
        const avgInterval = (last - first) / (tapsRef.current.length - 1);
        const computed = Math.round(60000 / avgInterval);
        latestBpmRef.current = computed;
        setBpm(computed);
      }

      if (finalizeTimerRef.current !== null) {
        window.clearTimeout(finalizeTimerRef.current);
      }
      finalizeTimerRef.current = window.setTimeout(() => {
        flushMeasurement();
      }, AUTO_RESET_MS);
    },
    [flushMeasurement],
  );

  useEffect(() => {
    if (!active) {
      resetCounter(true);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && onEscape) {
        resetCounter(true);
        onEscape();
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        registerTap('Leertaste');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active, onEscape, registerTap, resetCounter]);

  const meta = bpm !== null ? getWcsTempoMeta(bpm, locale) : null;
  const isStandalone = variant === 'standalone';

  return (
    <div class={isStandalone ? 'space-y-3 sm:space-y-4' : 'space-y-4'}>
      <button
        type="button"
        id="bpm-tap-pad"
        onPointerDown={(e) => {
          e.preventDefault();
          registerTap('Touch/Maus');
        }}
        class={`bpm-tap-pad w-full ${
          isStandalone
            ? 'min-h-[220px] sm:min-h-[260px] lg:min-h-[280px] gap-2 sm:gap-3 p-4 sm:p-6'
            : 'min-h-[250px] sm:min-h-[270px] gap-3 p-6'
        } rounded-3xl bg-gradient-to-br from-wcsNavy-100 via-wcsNavy-50 to-wcsPink-50/55 dark:from-wcsNavy-900 dark:via-wcsNavy-950 dark:to-wcsNavy-900 border-2 border-wcsPink-500/40 hover:border-wcsPink-500 shadow-inner flex flex-col items-center justify-center text-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60 ${
          pulsing ? 'bpm-tap-pulse' : ''
        }`}
      >
        <span class="text-[11px] font-bold uppercase tracking-widest text-wcsPink-600 dark:text-wcsPink-400">
          {locale === 'en' ? 'Tap here to the beat' : 'Hier im Beat tippen'}
        </span>

        <div class="flex items-baseline justify-center gap-2">
          <span
            id="bpm-value-display"
            class={`${
              isStandalone ? 'text-7xl sm:text-8xl lg:text-9xl' : 'text-7xl sm:text-8xl'
            } font-extrabold tracking-tight text-wcsNavy-900 dark:text-white tabular-nums leading-none`}
          >
            {bpm !== null ? bpm : '--'}
          </span>
          <span class="text-sm font-extrabold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-500">
            BPM
          </span>
        </div>

        <span
          id="bpm-groove-badge"
          class={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold transition-colors ${
            meta
              ? meta.cls
              : 'bg-wcsNavy-150 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-300'
          }`}
        >
          {meta ? meta.label : locale === 'en' ? 'Ready to measure' : 'Bereit zum Messen'}
        </span>

        <span id="bpm-tap-info" class="text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
          {tapCount === 0
            ? locale === 'en'
              ? 'Tap at least twice to the beat of the song'
              : 'Tippe mindestens 2× im Takt des Songs'
            : tapCount === 1
              ? locale === 'en'
                ? '1st beat recorded – keep tapping...'
                : '1. Beat erfasst – weiter tippen...'
              : locale === 'en'
                ? `Averaged over ${tapCount} taps`
                : `Gemittelt über ${tapCount} Taps`}
        </span>
      </button>

      <div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pt-0.5">
        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 leading-snug">
          {locale === 'en'
            ? 'Resets automatically after a 2.5s pause.'
            : 'Startet nach 2,5 Sek. Pause automatisch neu.'}
          <br class="hidden sm:inline" />
          <span class="hidden sm:inline">
            {locale === 'en'
              ? 'On desktop, you can also press Space.'
              : 'Am PC funktioniert auch die Leertaste.'}
          </span>
        </p>

        <div class="flex items-center gap-2">
          {showStandaloneLink && (
            <a
              href={getLocalizedRoute('bpm', locale)}
              onClick={() => trackUmamiEvent('BPM-Zähler: Standalone öffnen')}
              class="shrink-0 px-3 py-2 rounded-xl text-xs font-semibold text-wcsNavy-700 dark:text-slate-300 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
            >
              {locale === 'en' ? 'Open full page ↗' : 'Als eigene Seite ↗'}
            </a>
          )}
          <button
            type="button"
            id="bpm-reset-btn"
            onClick={() => resetCounter(true)}
            class="shrink-0 px-4 py-2 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-150 dark:hover:bg-slate-800 border border-wcsNavy-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            {locale === 'en' ? 'Reset' : 'Zurücksetzen'}
          </button>
        </div>
      </div>
    </div>
  );
}
