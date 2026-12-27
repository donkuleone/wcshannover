import { render } from 'preact';
import { useState } from 'preact/hooks';
import { WeekendDigestModal } from './components/WeekendDigestModal.tsx';
import { isProEvent } from './lib/filter.ts';
import type { WcsEvent } from './lib/types.ts';

interface LandingDigestOpenOptions {
  activeCat?: string;
  city?: string;
  areaLabel?: string;
  filterSummary?: string;
}

let cachedEvents: WcsEvent[] | null = null;
let openHandler: ((opts: LandingDigestOpenOptions) => void) | null = null;

function readEmbeddedEvents(): WcsEvent[] {
  if (cachedEvents) return cachedEvents;
  const el = document.getElementById('landing-digest-data');
  if (!el || !el.textContent) {
    cachedEvents = [];
    return cachedEvents;
  }
  try {
    const parsed = JSON.parse(el.textContent);
    cachedEvents = Array.isArray(parsed) ? (parsed as WcsEvent[]) : [];
  } catch {
    cachedEvents = [];
  }
  return cachedEvents;
}

function filterByLandingCategory(events: readonly WcsEvent[], activeCat: string): WcsEvent[] {
  if (!activeCat || activeCat === 'all') return [...events];
  if (activeCat === 'wsdc') return events.filter((ev) => Boolean(ev.wsdc));
  if (activeCat === 'pro') return events.filter((ev) => !ev.wsdc && isProEvent(ev));
  return events.filter((ev) => !ev.wsdc && !isProEvent(ev) && ev.kategorie === activeCat);
}

function LandingDigestHost({ initialOptions }: { initialOptions: LandingDigestOpenOptions }) {
  const [open, setOpen] = useState(true);
  const [opts, setOpts] = useState<LandingDigestOpenOptions>(initialOptions);

  openHandler = (nextOpts) => {
    setOpts(nextOpts);
    setOpen(true);
  };

  const events = filterByLandingCategory(readEmbeddedEvents(), opts.activeCat || 'all');

  return (
    <WeekendDigestModal
      open={open}
      onClose={() => setOpen(false)}
      events={events}
      city={opts.city}
      areaLabel={opts.areaLabel}
      filterSummary={opts.filterSummary}
    />
  );
}

declare global {
  interface Window {
    __wcsOpenLandingDigest?: (opts?: LandingDigestOpenOptions) => void;
  }
}

window.__wcsOpenLandingDigest = (opts: LandingDigestOpenOptions = {}) => {
  if (openHandler) {
    openHandler(opts);
    return;
  }
  let root = document.getElementById('landing-digest-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'landing-digest-root';
    document.body.appendChild(root);
  }
  render(<LandingDigestHost initialOptions={opts} />, root);
};
