import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  EXAMPLE_EVENTS,
  SCRIPT_URL,
  buildLinkHtml,
  embedMarkup,
  exampleEventUrl,
  samplePosts,
  type PreviewDataMode,
} from '../lib/organizerEmbed.ts';
import type { SelectedEmbedEvent } from './EmbedBuilder';

const MOCKUP_BASE_WIDTH = 920;

export type OrganizerMockupId = 'midnight' | 'rivercity';

function ScaledViewport({
  children,
  baseWidth = MOCKUP_BASE_WIDTH,
  maxPreviewHeight = 400,
}: {
  children: ComponentChildren;
  baseWidth?: number;
  maxPreviewHeight?: number;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [innerHeight, setInnerHeight] = useState(760);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const measure = () => {
      const w = outer.clientWidth;
      if (w > 0) {
        setScale(Math.min(1, w / baseWidth));
      }
      const h = inner.scrollHeight;
      if (h > 0) {
        setInnerHeight(h);
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [baseWidth]);

  const scaledHeight = Math.min(maxPreviewHeight, Math.round(innerHeight * scale));

  return (
    <div
      ref={outerRef}
      class="relative w-full overflow-hidden select-none pointer-events-none"
      style={{ height: `${scaledHeight}px` }}
    >
      <div
        ref={innerRef}
        class="origin-top-left"
        style={{
          width: `${baseWidth}px`,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

function buildMidnightLinkDoc(isDe: boolean, selectedEvent?: SelectedEmbedEvent | null): string {
  const lang = isDe ? 'de' : 'en';
  const ex = EXAMPLE_EVENTS.midnight;
  const url = selectedEvent ? selectedEvent.url : exampleEventUrl(ex, lang);
  const linkHtml = buildLinkHtml({ eventUrl: url, lang });
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}html,body{margin:0;padding:0;background:transparent;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}a{display:inline-block;font-size:14px;font-weight:700;color:#2dd4bf;text-decoration:underline;line-height:1.4}</style></head><body>${linkHtml}</body></html>`;
}

/**
 * Midnight Swing (dark theme) — with live Deep-Link rendered from buildLinkHtml (Option 1).
 */
export function MidnightSwingMockup({
  isDe,
  selectedEvent = null,
}: {
  isDe: boolean;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  const interactive = Boolean(selectedEvent);
  const linkDoc = useMemo(() => buildMidnightLinkDoc(isDe, selectedEvent), [isDe, selectedEvent]);
  const eventName = selectedEvent?.title || 'Midnight Swing';
  const monogram = (eventName.trim().charAt(0) || 'M').toUpperCase();
  const metaLine = selectedEvent
    ? [isDe ? selectedEvent.dateLabel.de : selectedEvent.dateLabel.en, selectedEvent.place]
        .filter(Boolean)
        .join(' · ')
    : isDe
      ? '16.–18. Okt. 2027 · Beispielstadt'
      : 'Oct 16–18, 2027 · Example City';
  return (
    <div class="w-full bg-[#090d14] text-slate-100 font-sans">
      {/* Top Navbar */}
      <header class="px-8 py-4 border-b border-slate-800/90 bg-[#0b1019] flex items-center justify-between gap-4">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-7 h-7 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-slate-950 font-black text-xs shrink-0">
            {monogram}
          </span>
          <span class="tracking-[0.18em] uppercase text-xs font-bold text-amber-200 truncate max-w-[260px]">
            {eventName}
          </span>
        </div>
        <nav class="flex items-center gap-6 text-xs text-slate-300">
          <span>{isDe ? 'Programm' : 'Schedule'}</span>
          <span>Lineup</span>
          <span class="text-amber-300 font-semibold border-b border-amber-300 pb-0.5">
            {isDe ? 'Tickets' : 'Tickets'}
          </span>
          <span>{isDe ? 'Location' : 'Venue'}</span>
          <span>FAQ</span>
        </nav>
        <span class="px-3.5 py-1.5 rounded-full bg-amber-400 text-slate-950 text-xs font-bold">
          {isDe ? 'Anmelden' : 'Register'}
        </span>
      </header>

      {/* Hero Band */}
      <section class="px-8 py-10 bg-gradient-to-br from-[#121826] via-[#0d121d] to-[#1a1410] border-b border-slate-800/80">
        <div class="max-w-2xl space-y-2.5">
          <div class="text-[11px] uppercase tracking-[0.22em] text-amber-300/90 font-semibold">
            {metaLine}
          </div>
          <h3 class="text-3xl font-light tracking-tight text-white">
            {isDe ? 'Tickets & Warteliste' : 'Tickets & Waitlist'}
          </h3>
          <p class="text-sm text-slate-300 leading-relaxed">
            {isDe
              ? 'Alle offiziellen Pässe, Role-Balance und Umschreibungen laufen über unser Festival-Team. Für Wartelisten-Partner & faire Ticket-Weitergabe verlinken wir auf unsere kostenlose Community-Pinnwand.'
              : 'All official passes, role balance, and name transfers are handled by our festival team. For waitlist partners and fair pass transfers, we link directly to our free community board.'}
          </p>
        </div>
      </section>

      {/* Pass Tiers */}
      <section class="px-8 pt-8 pb-6 space-y-4">
        <div class="flex items-center justify-between">
          <h4 class="text-xs uppercase tracking-[0.16em] text-slate-400 font-semibold">
            {isDe ? 'Verfügbare Pässe' : 'Available passes'}
          </h4>
          <span class="text-xs text-slate-400">
            {isDe ? 'Preise inkl. Abendpartys' : 'All prices include social parties'}
          </span>
        </div>
        <div class="grid grid-cols-3 gap-4">
          <div class="rounded-xl border border-slate-800 bg-[#0f1522] p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-white">Full Pass</span>
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30 font-semibold">
                {isDe ? 'Warteliste' : 'Waitlist'}
              </span>
            </div>
            <div class="text-2xl font-light text-white">150 €</div>
            <p class="text-[11px] text-slate-400 leading-snug">
              {isDe
                ? 'Alle Workshops Fr–So, 3 Partynächte & Competitions.'
                : 'All workshops Fri–Sun, 3 social nights & competitions.'}
            </p>
          </div>
          <div class="rounded-xl border border-slate-800 bg-[#0f1522] p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-white">Party Pass</span>
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 font-semibold">
                {isDe ? 'Frei' : 'Available'}
              </span>
            </div>
            <div class="text-2xl font-light text-white">65 €</div>
            <p class="text-[11px] text-slate-400 leading-snug">
              {isDe
                ? 'Zugang zu allen Abend- & Late-Night-Socials.'
                : 'Access to all evening & late-night social dancing.'}
            </p>
          </div>
          <div class="rounded-xl border border-slate-800 bg-[#0f1522] p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-white">Couple Pass</span>
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-400/30 font-semibold">
                {isDe ? 'Balanciert' : 'Balanced'}
              </span>
            </div>
            <div class="text-2xl font-light text-white">290 €</div>
            <p class="text-[11px] text-slate-400 leading-snug">
              {isDe
                ? '1 Leader + 1 Follower zusammen direkt anmelden.'
                : 'Register 1 Leader + 1 Follower together directly.'}
            </p>
          </div>
        </div>
      </section>

      {/* Deep-Link Section (Option 1 — rendered directly from buildLinkHtml) */}
      <section class="px-8 py-6">
        <div class="rounded-2xl border-2 border-dashed border-[#14b8a6] bg-teal-500/10 p-5 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold uppercase tracking-wider">
                Deep-Link
              </span>
              <span class="text-[11px] font-mono text-teal-200/90">
                0 Code · #board
              </span>
            </div>
            <span class="text-[11px] text-slate-400">
              {isDe ? 'Gerendert aus echtem Link-Snippet' : 'Rendered from live link snippet'}
            </span>
          </div>

          <iframe
            key={interactive ? 'interactive' : 'static'}
            title={isDe ? 'Live-Link Midnight Swing' : 'Live link Midnight Swing'}
            srcDoc={linkDoc}
            sandbox={interactive ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox' : 'allow-scripts'}
            loading="lazy"
            class="block w-full border-0 bg-transparent"
            style={{ height: '32px' }}
            data-mockup-live-link
          />
        </div>
      </section>

      {/* FAQ Strip */}
      <section class="px-8 py-6 border-t border-slate-800/80 grid grid-cols-2 gap-6">
        <div class="space-y-1">
          <div class="text-xs font-semibold text-amber-200">
            {isDe ? 'Wie funktioniert eine Ticket-Umschreibung?' : 'How do ticket transfers work?'}
          </div>
          <p class="text-[11px] text-slate-400 leading-relaxed">
            {isDe
              ? 'Einigt euch direkt über die Pinnwand und schickt uns anschließend beide Namen per E-Mail – die Umschreibung ist kostenlos bis 7 Tage vor Eventbeginn.'
              : 'Coordinate via the board, then email us both names – name transfers are free up to 7 days before the event.'}
          </p>
        </div>
        <div class="space-y-1">
          <div class="text-xs font-semibold text-amber-200">
            {isDe ? 'Storno & Role-Balance' : 'Cancellations & role balance'}
          </div>
          <p class="text-[11px] text-slate-400 leading-relaxed">
            {isDe
              ? 'Bei Ticket-Weitergabe muss die Rolle identisch bleiben (Leader → Leader, Follower → Follower), damit das Tanzverhältnis ausgeglichen bleibt.'
              : 'Transferred passes must keep the same role (Leader → Leader, Follower → Follower) so the floor stays balanced.'}
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer class="px-8 py-5 bg-[#06090f] border-t border-slate-800/90 flex items-center justify-between text-[11px] text-slate-500">
        <span>© 2027 Midnight Swing · Example City</span>
        <div class="flex items-center gap-5">
          <span>{isDe ? 'Impressum' : 'Imprint'}</span>
          <span>{isDe ? 'Datenschutz' : 'Privacy'}</span>
          <span>{isDe ? 'Kontakt' : 'Contact'}</span>
        </div>
      </footer>
    </div>
  );
}

function buildRiverCityBoardDoc(
  isDe: boolean,
  dataMode: PreviewDataMode,
  selectedEvent?: SelectedEmbedEvent | null,
): string {
  const lang = isDe ? 'de' : 'en';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const scriptSrc = origin ? `${origin}/embed/board.js` : SCRIPT_URL;
  const ex = EXAMPLE_EVENTS.rivercity;
  const isLive = dataMode === 'live' && Boolean(selectedEvent);
  const markup = embedMarkup(
    {
      format: 'board',
      variant: 'webcomponent',
      eventId: isLive && selectedEvent ? selectedEvent.id : ex.eventId,
      eventUrl: isLive && selectedEvent ? selectedEvent.url : exampleEventUrl(ex, lang),
      lang,
      theme: 'light',
      limit: '3',
      showDisclaimer: true,
      nudgeShow: 'all',
      nudgeMin: '1',
    },
    { preview: isLive ? 'interactive' : true },
  );
  const dataScript =
    dataMode === 'sample' || dataMode === 'empty'
      ? `<script>window.__SPB_PREVIEW_POSTS=${JSON.stringify(dataMode === 'empty' ? [] : samplePosts(lang)).replace(/</g, '\\u003c')};</script>`
      : '';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}html,body{margin:0;padding:0;background:transparent;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}</style></head><body>${dataScript}<script src="${scriptSrc.replace(/"/g, '&quot;')}"></script>${markup}</body></html>`;
}

/**
 * River City WCS (light theme) — with live light Inline Embed (<sugarpush-board theme="light">).
 */
export function RiverCityMockup({
  isDe,
  dataMode = 'sample',
  selectedEvent = null,
}: {
  isDe: boolean;
  dataMode?: PreviewDataMode;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  const effectiveMode: PreviewDataMode = dataMode === 'live' && !selectedEvent ? 'sample' : dataMode;
  const interactive = effectiveMode === 'live' && Boolean(selectedEvent);
  const boardDoc = useMemo(
    () => buildRiverCityBoardDoc(isDe, effectiveMode, selectedEvent),
    [isDe, effectiveMode, selectedEvent],
  );
  const eventName = selectedEvent?.title || 'River City WCS';
  const badgeText = selectedEvent
    ? isDe
      ? 'Beispiel-Layout'
      : 'Example layout'
    : 'Example Weekend';
  const heroMeta = selectedEvent
    ? [
        isDe ? 'Anmeldung' : 'Registration',
        isDe ? selectedEvent.dateLabel.de : selectedEvent.dateLabel.en,
        selectedEvent.place,
      ]
        .filter(Boolean)
        .join(' · ')
    : isDe
      ? 'Anmeldung · 7.–9. Mai 2027'
      : 'Registration · May 7–9, 2027';
  return (
    <div class="w-full bg-white text-slate-900 font-sans">
      {/* Top Navbar */}
      <header class="bg-[#f36f21] px-8 py-4 text-white flex items-center justify-between gap-4">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="font-extrabold tracking-wide text-base uppercase truncate max-w-[300px]">
            {eventName}
          </span>
          <span class="text-[11px] font-semibold bg-[#0a1a4e] px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
            {badgeText}
          </span>
        </div>
        <nav class="flex items-center gap-6 text-xs font-medium text-white/95">
          <span>Home</span>
          <span>Workshops</span>
          <span class="underline underline-offset-4 font-bold">
            {isDe ? 'Anmeldung' : 'Registration'}
          </span>
          <span>{isDe ? 'Programm' : 'Schedule'}</span>
          <span>Hotel</span>
        </nav>
      </header>

      {/* Hero */}
      <section class="px-8 py-8 bg-slate-50 border-b border-slate-200">
        <div class="max-w-2xl space-y-2">
          <div class="text-xs font-bold uppercase tracking-wider text-red-700">
            {heroMeta}
          </div>
          <h3 class="text-3xl font-extrabold tracking-tight text-[#0a1a4e]">
            {isDe ? 'Sichere dir deinen Wochenend-Pass' : 'Secure your weekend pass'}
          </h3>
          <p class="text-sm text-slate-600 leading-relaxed">
            {isDe
              ? 'Offizielle Anmeldung, Role-Balance und jede Ticket-Umschreibung laufen komplett über unser eigenes Formular. Darunter findet ihr unser eingebettetes Community-Board für Warteliste & Ticket-Weitergabe.'
              : 'Official registration, role balance, and every name transfer stay completely in our own form. Below you’ll find our embedded community board for waitlist partners & fair pass transfers.'}
          </p>
        </div>
      </section>

      {/* Registration Status Row */}
      <section class="px-8 pt-7 pb-5 grid grid-cols-12 gap-6">
        <div class="col-span-8 space-y-2.5">
          <h4 class="text-sm font-bold text-[#0a1a4e]">
            {isDe ? 'Aktueller Anmeldestatus' : 'Current registration status'}
          </h4>
          <div class="rounded-xl border border-slate-200 overflow-hidden text-xs">
            <div class="grid grid-cols-3 bg-slate-100 px-4 py-2 font-semibold text-slate-600">
              <span>{isDe ? 'Pass / Rolle' : 'Pass / Role'}</span>
              <span>{isDe ? 'Preis' : 'Price'}</span>
              <span>Status</span>
            </div>
            <div class="grid grid-cols-3 px-4 py-2 border-t border-slate-200 items-center">
              <span class="font-medium">Full Pass · Leader</span>
              <span>125 €</span>
              <span class="text-emerald-700 font-semibold">{isDe ? 'Offen' : 'Open'}</span>
            </div>
            <div class="grid grid-cols-3 px-4 py-2 border-t border-slate-200 items-center bg-amber-50/50">
              <span class="font-medium">Full Pass · Follower</span>
              <span>125 €</span>
              <span class="text-amber-700 font-semibold">{isDe ? 'Warteliste' : 'Waitlist'}</span>
            </div>
            <div class="grid grid-cols-3 px-4 py-2 border-t border-slate-200 items-center">
              <span class="font-medium">Couple Pass (1+1)</span>
              <span>240 €</span>
              <span class="text-emerald-700 font-semibold">{isDe ? 'Offen' : 'Open'}</span>
            </div>
          </div>
        </div>

        <div class="col-span-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs self-end">
          <div class="font-bold text-[#0a1a4e]">
            {isDe ? 'Location & Hotel' : 'Venue & hotel'}
          </div>
          <p class="text-slate-600 leading-relaxed">
            {isDe
              ? 'River Hall · Example Street 12 · Parken kostenlos vor dem Haus. Abrufkontingent bis 15. April.'
              : 'River Hall · Example Street 12 · Free parking on site. Hotel block available until April 15.'}
          </p>
        </div>
      </section>

      {/* Live Embedded <sugarpush-board theme="light"> Section */}
      <section class="px-8 py-5">
        <div class="rounded-2xl border-2 border-dashed border-[#0d9488] bg-teal-50/60 p-5 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold uppercase tracking-wider">
                {isDe ? 'Live-Widget' : 'Live widget'}
              </span>
              <span class="text-[11px] font-mono text-teal-900">
                &lt;sugarpush-board theme=&quot;light&quot;&gt;
              </span>
            </div>
            <span class="text-[11px] text-slate-600">
              {isDe ? 'Gerendert mit echtem board.js' : 'Rendered with live board.js'}
            </span>
          </div>

          <iframe
            key={interactive ? 'interactive' : 'static'}
            title={isDe ? 'Live-Widget River City WCS' : 'Live widget River City WCS'}
            srcDoc={boardDoc}
            sandbox={interactive ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox' : 'allow-scripts'}
            loading="lazy"
            class="block w-full border-0 bg-transparent rounded-xl"
            style={{ height: '490px' }}
            data-mockup-live-board
          />
        </div>
      </section>

      {/* Footer */}
      <footer class="mt-4 px-8 py-5 bg-slate-900 text-slate-400 flex items-center justify-between text-[11px]">
        <span>
          {selectedEvent
            ? `© ${eventName}${selectedEvent.place ? ` · ${selectedEvent.place}` : ''}`
            : '© 2027 River City WCS · Example Weekend'}
        </span>
        <div class="flex items-center gap-5">
          <span>{isDe ? 'Impressum' : 'Imprint'}</span>
          <span>{isDe ? 'Datenschutz' : 'Privacy'}</span>
          <span>FAQ</span>
        </div>
      </footer>
    </div>
  );
}

export function OrganizerSiteMockupPreviewCard({
  id,
  isDe,
  onOpen,
  dataMode = 'sample',
  selectedEvent = null,
}: {
  id: OrganizerMockupId;
  isDe: boolean;
  onOpen: (id: OrganizerMockupId) => void;
  dataMode?: PreviewDataMode;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  const isDark = id === 'midnight';
  const url = isDark
    ? 'midnightswing.example/tickets/'
    : 'rivercitywcs.example/registration/';
  const badge = isDark ? 'Deep-Link' : isDe ? 'Inline-Embed' : 'Inline embed';
  const caption = isDark
    ? isDe
      ? 'Variante 1: 0 Code, passt in jede FAQ, Ticket-Seite oder Mail.'
      : 'Option 1: zero code, fits any FAQ, ticket page, or waitlist email.'
    : isDe
      ? 'Variante 2 oder 3: fügt sich nahtlos in helle Event-Seiten ein.'
      : 'Option 2 or 3: blends right into light-themed event sites.';

  return (
    <button
      type="button"
      onClick={() => onOpen(id)}
      class={`group text-left rounded-2xl overflow-hidden shadow-sm flex flex-col w-full cursor-pointer transition-all hover:shadow-md focus:outline-none focus:ring-2 focus:ring-wcsPink-500 ${
        isDark
          ? 'border border-slate-700 bg-[#090d14] text-white'
          : 'border border-wcsNavy-200 dark:border-slate-700 bg-white text-slate-900'
      }`}
      aria-label={
        isDark
          ? isDe
            ? 'Mockup Midnight Swing vergrößern'
            : 'Enlarge Midnight Swing mockup'
          : isDe
            ? 'Mockup River City WCS vergrößern'
            : 'Enlarge River City WCS mockup'
      }
    >
      {/* Browser chrome */}
      <div
        class={`flex items-center justify-between gap-2 px-3.5 py-2 text-[11px] border-b ${
          isDark
            ? 'bg-slate-900 border-slate-800 text-slate-400'
            : 'bg-slate-100 border-slate-200 text-slate-500'
        }`}
      >
        <div class="flex items-center gap-1.5 shrink-0">
          <span class={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-rose-500/80' : 'bg-rose-400'}`} />
          <span class={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-amber-400/80' : 'bg-amber-400'}`} />
          <span class={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-emerald-500/80' : 'bg-emerald-400'}`} />
        </div>
        <span class="font-mono truncate">{url}</span>
        <span
          class={`px-2 py-0.5 rounded-full font-semibold whitespace-nowrap shrink-0 ${
            isDark
              ? 'bg-amber-400/20 text-amber-200'
              : 'bg-teal-100 text-teal-800'
          }`}
        >
          {badge}
        </span>
      </div>

      {/* Scaled full-page preview */}
      <div class="relative overflow-hidden flex-1 bg-inherit">
        <ScaledViewport maxPreviewHeight={390}>
          {isDark ? (
            <MidnightSwingMockup isDe={isDe} selectedEvent={selectedEvent} />
          ) : (
            <RiverCityMockup isDe={isDe} dataMode={dataMode} selectedEvent={selectedEvent} />
          )}
        </ScaledViewport>

        {/* Zoom hint overlay */}
        <div
          class={`absolute inset-x-0 bottom-0 h-16 flex items-end justify-center pb-3 pointer-events-none transition-opacity ${
            isDark
              ? 'bg-gradient-to-t from-[#090d14]/90 via-[#090d14]/40 to-transparent'
              : 'bg-gradient-to-t from-slate-900/25 via-slate-900/5 to-transparent'
          }`}
        >
          <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-slate-900/85 text-white shadow-sm backdrop-blur-sm group-hover:bg-wcsPink-600 transition-colors">
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path stroke-linecap="round" d="M20 20l-3.5-3.5M11 8v6M8 11h6" />
            </svg>
            {isDe ? 'Zum Vergrößern klicken' : 'Click to enlarge'}
          </span>
        </div>
      </div>

      {/* Footer caption */}
      <div
        class={`mt-auto px-4 py-2.5 border-t text-[11px] flex items-center justify-between gap-2 ${
          isDark
            ? 'bg-slate-950 border-slate-800 text-slate-400'
            : 'bg-slate-50 border-slate-200 text-slate-500'
        }`}
      >
        <span>{caption}</span>
        <span class="font-semibold text-teal-600 dark:text-teal-400 shrink-0 group-hover:underline">
          {isDe ? 'Großansicht ↗' : 'Full view ↗'}
        </span>
      </div>
    </button>
  );
}

export function OrganizerMockupLightbox({
  id,
  isDe,
  onClose,
  dataMode = 'sample',
  onDataModeChange,
  selectedEvent = null,
}: {
  id: OrganizerMockupId | null;
  isDe: boolean;
  onClose: () => void;
  dataMode?: PreviewDataMode;
  onDataModeChange?: (mode: PreviewDataMode) => void;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  useEffect(() => {
    if (!id) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [id, onClose]);

  if (!id) return null;

  const isDark = id === 'midnight';
  const url = isDark
    ? 'midnightswing.example/tickets/'
    : 'rivercitywcs.example/registration/';
  const badge = isDark ? 'Deep-Link' : isDe ? 'Inline-Embed' : 'Inline embed';
  const title = isDark ? 'Midnight Swing · Example City' : 'River City WCS · Example Weekend';
  const modeOptions: Array<{ value: PreviewDataMode; label: string }> = [
    { value: 'sample', label: isDe ? 'Mit Einträgen' : 'With entries' },
    { value: 'empty', label: isDe ? 'Leer / < min' : 'Empty / < min' },
    ...(selectedEvent ? [{ value: 'live' as const, label: 'Live' }] : []),
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-mockup-lightbox
      class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="w-full max-w-[980px] max-h-[92vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-slate-700 bg-slate-900">
        {/* Modal Header / Browser Chrome */}
        <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-xs text-slate-300 shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <div class="hidden sm:flex items-center gap-1.5 shrink-0">
              <span class="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
              <span class="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
            </div>
            <span class="font-mono text-slate-200 truncate">{url}</span>
            <span
              class={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                isDark
                  ? 'bg-amber-400/20 text-amber-200'
                  : 'bg-teal-100 text-teal-800'
              }`}
            >
              {badge}
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            {!isDark && onDataModeChange && (
              <div
                role="group"
                aria-label={isDe ? 'Vorschaudaten in Großansicht' : 'Preview data in full view'}
                data-mockup-lightbox-data-toggle
                class="inline-flex rounded-lg border border-slate-700 overflow-hidden text-xs font-semibold"
              >
                {modeOptions.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={dataMode === o.value}
                    onClick={() => onDataModeChange(o.value)}
                    class={`px-2.5 py-1 cursor-pointer transition-colors ${
                      dataMode === o.value
                        ? 'bg-teal-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs cursor-pointer shrink-0 transition-colors"
              aria-label={isDe ? 'Großansicht schließen' : 'Close preview'}
            >
              {isDe ? 'Schließen' : 'Close'} ×
            </button>
          </div>
        </div>

        {/* Scrollable Full-Width Desktop Mockup */}
        <div class="flex-1 overflow-auto bg-slate-950">
          <div class="min-w-[820px] max-w-[980px] mx-auto">
            {isDark ? (
              <MidnightSwingMockup isDe={isDe} selectedEvent={selectedEvent} />
            ) : (
              <RiverCityMockup isDe={isDe} dataMode={dataMode} selectedEvent={selectedEvent} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
