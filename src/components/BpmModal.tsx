import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';

interface BpmModalProps {
  open: boolean;
  onClose: () => void;
}

const DEBOUNCE_MS = 180;
const AUTO_RESET_MS = 2500;
const MAX_TAPS_WINDOW = 9; // 8 Intervalle

export function getWcsTempoMeta(bpm: number) {
  if (bpm < 88) {
    return {
      label: 'Langsam · Blues / Acoustic-Feel',
      trackZone: 'Langsam (< 88)',
      cls: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
    };
  }
  if (bpm <= 108) {
    return {
      label: 'Klassischer WCS-Groove',
      trackZone: 'Klassischer WCS-Groove (88–108)',
      cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    };
  }
  if (bpm <= 120) {
    return {
      label: 'Up-Tempo · Flotter Social Dance',
      trackZone: 'Up-Tempo (109–120)',
      cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    };
  }
  return {
    label: 'Sehr schnell · High-Energy',
    trackZone: 'Sehr schnell (> 120)',
    cls: 'bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/40 dark:text-wcsPink-300',
  };
}

export function BpmModal({ open, onClose }: BpmModalProps) {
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
      const meta = getWcsTempoMeta(latestBpmRef.current);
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
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        resetCounter(true);
        onClose();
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
  }, [open, onClose, registerTap, resetCounter]);

  if (!open) return null;

  const meta = bpm !== null ? getWcsTempoMeta(bpm) : null;

  return (
    <div
      id="bpm-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bpm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          resetCounter(true);
          onClose();
        }
      }}
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div class="w-full max-w-md rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 id="bpm-modal-title" class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
              BPM-Zähler
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              Tippe im Takt der Musik auf die Fläche.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetCounter(true);
              onClose();
            }}
            aria-label="BPM-Zähler schließen"
            class="p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <button
          type="button"
          id="bpm-tap-pad"
          onPointerDown={(e) => {
            e.preventDefault();
            registerTap('Touch/Maus');
          }}
          class={`bpm-tap-pad w-full min-h-[250px] sm:min-h-[270px] rounded-3xl bg-gradient-to-br from-wcsNavy-100 via-wcsNavy-50 to-wcsPink-50/55 dark:from-wcsNavy-900 dark:via-wcsNavy-950 dark:to-wcsNavy-900 border-2 border-wcsPink-500/40 hover:border-wcsPink-500 shadow-inner flex flex-col items-center justify-center gap-3 p-6 text-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60 ${
            pulsing ? 'bpm-tap-pulse' : ''
          }`}
        >
          <span class="text-[11px] font-bold uppercase tracking-widest text-wcsPink-600 dark:text-wcsPink-400">
            Hier im Beat tippen
          </span>

          <div class="flex items-baseline justify-center gap-2">
            <span
              id="bpm-value-display"
              class="text-7xl sm:text-8xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white tabular-nums leading-none"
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
            {meta ? meta.label : 'Bereit zum Messen'}
          </span>

          <span id="bpm-tap-info" class="text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
            {tapCount === 0
              ? 'Tippe mindestens 2× im Takt des Songs'
              : tapCount === 1
                ? '1. Beat erfasst – weiter tippen...'
                : `Gemittelt über ${tapCount} Taps`}
          </span>
        </button>

        <div class="flex items-center justify-between gap-3 pt-1">
          <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 leading-snug">
            Startet nach 2,5 Sek. Pause automatisch neu.
            <br />
            <span class="hidden sm:inline">Am PC funktioniert auch die Leertaste.</span>
          </p>
          <button
            type="button"
            id="bpm-reset-btn"
            onClick={() => resetCounter(true)}
            class="shrink-0 px-4 py-2 rounded-xl text-xs font-bold bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-150 dark:hover:bg-slate-800 border border-wcsNavy-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            Zurücksetzen
          </button>
        </div>
      </div>
    </div>
  );
}
