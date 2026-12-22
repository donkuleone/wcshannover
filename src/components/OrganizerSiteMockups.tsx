import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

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

/**
 * Midnight Swing (dark theme) — with clean Deep-Link callout (Option 1).
 */
export function MidnightSwingMockup({ isDe }: { isDe: boolean }) {
  return (
    <div class="w-full bg-[#090d14] text-slate-100 font-sans">
      {/* Top Navbar */}
      <header class="px-8 py-4 border-b border-slate-800/90 bg-[#0b1019] flex items-center justify-between gap-4">
        <div class="flex items-center gap-2.5">
          <span class="w-7 h-7 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-slate-950 font-black text-xs">
            M
          </span>
          <span class="tracking-[0.18em] uppercase text-xs font-bold text-amber-200">
            Midnight Swing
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
            {isDe ? '16.–18. Okt. 2027 · Beispielstadt' : 'Oct 16–18, 2027 · Example City'}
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

      {/* Deep-Link Callout Section (Option 1) */}
      <section class="px-8 py-6">
        <div class="rounded-2xl border-2 border-amber-400/40 bg-amber-500/5 p-5 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/40 text-[10px] font-bold uppercase tracking-wider">
                Deep-Link
              </span>
              <span class="text-[11px] font-mono text-amber-200/80">
                0 Code · #board
              </span>
            </div>
            <span class="text-[11px] text-slate-400">
              {isDe ? 'Passt in jede FAQ, Ticket-Seite oder Mail' : 'Fits any FAQ, ticket page, or email'}
            </span>
          </div>

          <div class="rounded-xl border border-slate-700/90 bg-[#111c2e] p-5 flex items-center justify-between gap-6 shadow-lg">
            <div class="space-y-1.5 max-w-xl">
              <div class="text-base font-bold text-white">
                {isDe
                  ? 'Auf der Warteliste oder Ticket abzugeben?'
                  : 'On the waitlist or passing on a ticket?'}
              </div>
              <p class="text-xs text-slate-300 leading-relaxed">
                {isDe
                  ? 'Findet eine:n Anmeldepartner:in oder gebt euren Pass fair zum Originalpreis weiter – kostenlos und ohne Account auf unserer Community-Pinnwand.'
                  : 'Find a registration partner or pass on your ticket at face value max – free and with no account required on our community board.'}
              </p>
            </div>
            <span class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-teal-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0">
              {isDe ? 'Pinnwand öffnen (sugarpush.dance) ↗' : 'Open board (sugarpush.dance) ↗'}
            </span>
          </div>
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

/**
 * River City WCS (light theme) — with full light Inline Embed (<sugarpush-board theme="light">).
 */
export function RiverCityMockup({ isDe }: { isDe: boolean }) {
  return (
    <div class="w-full bg-white text-slate-900 font-sans">
      {/* Top Navbar */}
      <header class="bg-[#f36f21] px-8 py-4 text-white flex items-center justify-between gap-4">
        <div class="flex items-center gap-2.5">
          <span class="font-extrabold tracking-wide text-base uppercase">River City WCS</span>
          <span class="text-[11px] font-semibold bg-[#0a1a4e] px-2.5 py-0.5 rounded-full">
            Example Weekend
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
            {isDe ? 'Anmeldung · 7.–9. Mai 2027' : 'Registration · May 7–9, 2027'}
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

      {/* Light Embedded <sugarpush-board theme="light"> Section */}
      <section class="px-8 py-5">
        <div class="rounded-2xl border-2 border-[#0d9488]/45 bg-teal-50/70 p-5 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold uppercase tracking-wider">
                {isDe ? 'Eingebettetes Widget' : 'Embedded widget'}
              </span>
              <span class="text-[11px] font-mono text-teal-900">
                &lt;sugarpush-board theme=&quot;light&quot;&gt;
              </span>
            </div>
            <span class="text-[11px] text-slate-600">
              {isDe ? 'Keine iFrame-Scrollbalken' : 'No iframe scrollbars'}
            </span>
          </div>

          <div class="rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-sm font-extrabold text-slate-900">
                  {isDe ? 'Warteliste & Tickets' : 'Waitlist & Tickets Board'}
                </div>
                <div class="text-xs text-slate-500">
                  {isDe ? 'Max. Originalpreis · ohne Login · read-only Embed' : 'Face value max · no account · read-only embed'}
                </div>
              </div>
              <span class="px-3 py-1.5 rounded-lg bg-[#0d9488] text-white text-xs font-bold whitespace-nowrap">
                + {isDe ? 'Eintrag ↗' : 'New post ↗'}
              </span>
            </div>

            <div class="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-100 text-violet-800 border border-violet-200">
                  {isDe ? 'Couple-Ticket · Follower' : 'Couple pass · Follower'}
                </span>
                <div class="text-xs font-semibold text-slate-900 mt-1">
                  Anna M. · 125 € · Intermediate
                </div>
                <p class="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {isDe
                    ? 'Tanzpartnerin fällt aus – offizielle Umschreibung über euer Event-Team.'
                    : 'Partner can’t make it – official transfer handled by your event team.'}
                </p>
              </div>
              <span class="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 whitespace-nowrap shrink-0">
                {isDe ? 'Nachricht ↗' : 'Message ↗'}
              </span>
            </div>

            <div class="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200">
                  {isDe ? 'Suche Leader' : 'Looking for Leader'}
                </span>
                <div class="text-xs font-semibold text-slate-900 mt-1">
                  Lea K. · Novice
                </div>
                <p class="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {isDe
                    ? 'Suche Leader für die gemeinsame Full-Pass-Anmeldung gegen die Warteliste.'
                    : 'Looking for a leader to register together for a full pass off the waitlist.'}
                </p>
              </div>
              <span class="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 whitespace-nowrap shrink-0">
                {isDe ? 'Nachricht ↗' : 'Message ↗'}
              </span>
            </div>

            <div class="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  {isDe ? 'Full Pass · Leader' : 'Full pass · Leader'}
                </span>
                <div class="text-xs font-semibold text-slate-900 mt-1">
                  Jonas R. · 125 € · Intermediate
                </div>
                <p class="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {isDe
                    ? 'Leider terminlich verhindert – gebe zum Originalpreis weiter.'
                    : 'Schedule conflict – passing on at original face value.'}
                </p>
              </div>
              <span class="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 whitespace-nowrap shrink-0">
                {isDe ? 'Nachricht ↗' : 'Message ↗'}
              </span>
            </div>

            <div class="pt-1 flex items-center justify-between text-[11px] text-slate-500">
              <span>{isDe ? 'Bezahlung & Namensänderung bleiben beim Veranstalter.' : 'Payment & transfers stay with the organizer.'}</span>
              <span class="text-[#0d9488] font-semibold">sugarpush.dance ↗</span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer class="mt-4 px-8 py-5 bg-slate-900 text-slate-400 flex items-center justify-between text-[11px]">
        <span>© 2027 River City WCS · Example Weekend</span>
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
}: {
  id: OrganizerMockupId;
  isDe: boolean;
  onOpen: (id: OrganizerMockupId) => void;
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
          {isDark ? <MidnightSwingMockup isDe={isDe} /> : <RiverCityMockup isDe={isDe} />}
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
}: {
  id: OrganizerMockupId | null;
  isDe: boolean;
  onClose: () => void;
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="w-full max-w-[980px] max-h-[92vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-slate-700 bg-slate-900">
        {/* Modal Header / Browser Chrome */}
        <div class="flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-xs text-slate-300 shrink-0">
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
          <button
            type="button"
            onClick={onClose}
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs cursor-pointer shrink-0 transition-colors"
            aria-label={isDe ? 'Großansicht schließen' : 'Close preview'}
          >
            {isDe ? 'Schließen' : 'Close'} ×
          </button>
        </div>

        {/* Scrollable Full-Width Desktop Mockup */}
        <div class="flex-1 overflow-auto bg-slate-950">
          <div class="min-w-[820px] max-w-[980px] mx-auto">
            {isDark ? <MidnightSwingMockup isDe={isDe} /> : <RiverCityMockup isDe={isDe} />}
          </div>
        </div>
      </div>
    </div>
  );
}
