import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  EXAMPLE_EVENTS,
  SCRIPT_URL,
  buildLinkHtml,
  embedMarkup,
  exampleEventUrl,
  samplePosts,
  type EmbedLang,
  type ExampleEvent,
  type NudgeShow,
  type PreviewDataMode,
} from '../lib/organizerEmbed.ts';
import { pickPublic } from '../lib/i18n.ts';
import type { SelectedEmbedEvent } from './EmbedBuilder';

function resolveLang(isDe: boolean, embedLang?: EmbedLang): EmbedLang {
  return embedLang ?? (isDe ? 'de' : 'en');
}

const MOCKUP_BASE_WIDTH = 920;

export type OrganizerMockupId = 'midnight' | 'rivercity';
export type OrganizerMockupFormat = 'board' | 'nudge' | 'link';

export const DEFAULT_MOCKUP_FORMATS: Record<OrganizerMockupId, OrganizerMockupFormat> = {
  midnight: 'link',
  rivercity: 'board',
};

export const DEFAULT_MOCKUP_SHOWS: Record<OrganizerMockupId, NudgeShow> = {
  midnight: 'all',
  rivercity: 'all',
};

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

function buildMockupLinkDoc(
  isDe: boolean,
  ex: ExampleEvent,
  theme: 'dark' | 'light',
  selectedEvent?: SelectedEmbedEvent | null,
  embedLang?: EmbedLang,
): string {
  const lang: EmbedLang = embedLang ?? (isDe ? 'de' : 'en');
  const url = selectedEvent ? selectedEvent.url : exampleEventUrl(ex, lang);
  const linkHtml = buildLinkHtml({ eventUrl: url, lang });
  const linkColor = theme === 'dark' ? '#2dd4bf' : '#0f766e';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}html,body{margin:0;padding:0;background:transparent;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}a{display:inline-block;font-size:14px;font-weight:700;color:${linkColor};text-decoration:underline;line-height:1.4}</style></head><body>${linkHtml}</body></html>`;
}

function buildMockupWidgetDoc(
  isDe: boolean,
  ex: ExampleEvent,
  format: 'board' | 'nudge',
  show: NudgeShow,
  theme: 'dark' | 'light',
  dataMode: PreviewDataMode,
  selectedEvent?: SelectedEmbedEvent | null,
  embedLang?: EmbedLang,
): string {
  const lang: EmbedLang = embedLang ?? (isDe ? 'de' : 'en');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const scriptSrc = origin ? `${origin}/embed/board.js` : SCRIPT_URL;
  const isLive = dataMode === 'live' && Boolean(selectedEvent);
  const markup = embedMarkup(
    {
      format,
      variant: 'webcomponent',
      eventId: isLive && selectedEvent ? selectedEvent.id : ex.eventId,
      eventUrl: isLive && selectedEvent ? selectedEvent.url : exampleEventUrl(ex, lang),
      lang,
      theme,
      limit: '3',
      showDisclaimer: true,
      nudgeShow: show,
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

function MockupEmbedSection({
  isDe,
  embedLang,
  ex,
  theme,
  format,
  show,
  dataMode,
  selectedEvent = null,
}: {
  isDe: boolean;
  embedLang?: EmbedLang;
  ex: ExampleEvent;
  theme: 'dark' | 'light';
  format: OrganizerMockupFormat;
  show: NudgeShow;
  dataMode: PreviewDataMode;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  const isDark = theme === 'dark';
  const lang = resolveLang(isDe, embedLang);
  const effectiveMode: PreviewDataMode = dataMode === 'live' && !selectedEvent ? 'sample' : dataMode;
  const interactive =
    format === 'link' ? Boolean(selectedEvent) : effectiveMode === 'live' && Boolean(selectedEvent);
  const nudgeHidden = format === 'nudge' && effectiveMode === 'empty';

  const srcDoc = useMemo(() => {
    if (format === 'link') return buildMockupLinkDoc(isDe, ex, theme, selectedEvent, embedLang);
    return buildMockupWidgetDoc(isDe, ex, format, show, theme, effectiveMode, selectedEvent, embedLang);
  }, [isDe, embedLang, ex, format, show, theme, effectiveMode, selectedEvent]);

  const badgeLabel =
    format === 'link'
      ? 'Deep-Link'
      : format === 'nudge'
        ? nudgeHidden
          ? pickPublic(
              {
                de: 'Nudge ausgeblendet',
                en: 'Nudge hidden',
                fr: 'Nudge masqué',
                pl: 'Nudge ukryty',
              },
              lang,
            )
          : 'Nudge'
        : pickPublic(
            {
              de: 'Live-Widget',
              en: 'Live widget',
              fr: 'Widget en direct',
              pl: 'Widget na żywo',
            },
            lang,
          );

  const codeLabel =
    format === 'link'
      ? '0 Code · #board'
      : format === 'nudge'
        ? `<sugarpush-board mode="nudge"${show !== 'all' ? ` show="${show}"` : ''} theme="${theme}">`
        : `<sugarpush-board${show !== 'all' ? ` show="${show}"` : ''} theme="${theme}">`;

  const hintLabel =
    format === 'link'
      ? pickPublic(
          {
            de: 'Gerendert aus echtem Link-Snippet',
            en: 'Rendered from live link snippet',
            fr: 'Généré depuis le vrai snippet de lien',
            pl: 'Wyrenderowane z prawdziwego linku',
          },
          lang,
        )
      : pickPublic(
          {
            de: 'Gerendert mit echtem board.js',
            en: 'Rendered with live board.js',
            fr: 'Généré avec le vrai board.js',
            pl: 'Wyrenderowane z prawdziwym board.js',
          },
          lang,
        );

  const frameTitle =
    format === 'link'
      ? pickPublic(
          {
            de: `Live-Link ${ex.name}`,
            en: `Live link ${ex.name}`,
            fr: `Lien en direct ${ex.name}`,
            pl: `Link na żywo ${ex.name}`,
          },
          lang,
        )
      : format === 'nudge'
        ? pickPublic(
            {
              de: `Live-Nudge ${ex.name}`,
              en: `Live nudge ${ex.name}`,
              fr: `Nudge en direct ${ex.name}`,
              pl: `Nudge na żywo ${ex.name}`,
            },
            lang,
          )
        : pickPublic(
            {
              de: `Live-Widget ${ex.name}`,
              en: `Live widget ${ex.name}`,
              fr: `Widget en direct ${ex.name}`,
              pl: `Widget na żywo ${ex.name}`,
            },
            lang,
          );

  const frameHeight = format === 'link' ? '32px' : format === 'nudge' ? '56px' : '490px';
  const frameDataAttr =
    format === 'link'
      ? { 'data-mockup-live-link': '' }
      : format === 'nudge'
        ? { 'data-mockup-live-nudge': '' }
        : { 'data-mockup-live-board': '' };

  return (
    <div
      class={`rounded-2xl border-2 border-dashed p-5 space-y-3 ${
        isDark
          ? nudgeHidden
            ? 'border-slate-600 bg-slate-800/40'
            : 'border-[#14b8a6] bg-teal-500/10'
          : nudgeHidden
            ? 'border-slate-300 bg-slate-100/80'
            : 'border-[#0d9488] bg-teal-50/60'
      }`}
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0">
          <span
            class={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
              nudgeHidden
                ? isDark
                  ? 'bg-slate-600 text-slate-100'
                  : 'bg-slate-400 text-white'
                : 'bg-teal-600 text-white'
            }`}
          >
            {badgeLabel}
          </span>
          <span
            class={`text-[11px] font-mono truncate ${
              isDark ? 'text-teal-200/90' : 'text-teal-900'
            }`}
          >
            {codeLabel}
          </span>
        </div>
        <span class={`text-[11px] shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {hintLabel}
        </span>
      </div>

      {nudgeHidden ? (
        <div
          data-mockup-live-nudge-empty
          class={`rounded-xl border border-dashed px-4 py-3 text-xs leading-relaxed ${
            isDark
              ? 'border-slate-600 bg-slate-900/60 text-slate-300'
              : 'border-slate-300 bg-white/80 text-slate-600'
          }`}
        >
          <strong class={isDark ? 'text-slate-100' : 'text-slate-900'}>
            {pickPublic(
              {
                de: 'Auf eurer echten Website ist hier nichts zu sehen.',
                en: 'Nothing is shown here on your live website.',
                fr: 'Rien n’est affiché ici sur votre vrai site.',
                pl: 'Na Twojej prawdziwej stronie nic tu nie widać.',
              },
              lang,
            )}
          </strong>{' '}
          {pickPublic(
            {
              de: 'Erst sobald die Mindestanzahl (min) erreicht ist, blendet sich der Hinweis automatisch ein.',
              en: 'The hint appears automatically once the minimum count (min) is reached.',
              fr: 'L’indication s’affiche automatiquement dès que le nombre minimal (min) est atteint.',
              pl: 'Wskazówka pojawi się automatycznie po osiągnięciu minimalnej liczby (min).',
            },
            lang,
          )}
        </div>
      ) : (
        <iframe
          key={`${format}-${show}-${effectiveMode}-${interactive ? 'interactive' : 'static'}`}
          title={frameTitle}
          srcDoc={srcDoc}
          sandbox={
            interactive
              ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox'
              : 'allow-scripts'
          }
          loading="lazy"
          class={`block w-full border-0 bg-transparent ${format === 'board' ? 'rounded-xl' : ''}`}
          style={{ height: frameHeight }}
          {...frameDataAttr}
        />
      )}
    </div>
  );
}

function MockupFormatToggle({
  value,
  onChange,
  isDe,
  embedLang,
  variant,
  dataAttr,
}: {
  value: OrganizerMockupFormat;
  onChange: (format: OrganizerMockupFormat) => void;
  isDe: boolean;
  embedLang?: EmbedLang;
  variant: 'dark' | 'light';
  dataAttr: Record<string, string>;
}) {
  const lang = resolveLang(isDe, embedLang);
  const options: Array<{ value: OrganizerMockupFormat; label: string }> = [
    {
      value: 'board',
      label: pickPublic({ de: 'Liste', en: 'List', fr: 'Liste', pl: 'Lista' }, lang),
    },
    { value: 'nudge', label: 'Nudge' },
    { value: 'link', label: 'Link' },
  ];
  const isDark = variant === 'dark';

  return (
    <div
      role="group"
      aria-label={pickPublic(
        {
          de: 'Embed-Format wählen',
          en: 'Choose embed format',
          fr: 'Choisir le format d’intégration',
          pl: 'Wybierz format osadzenia',
        },
        lang,
      )}
      class={`inline-flex rounded-lg border overflow-hidden text-[11px] font-semibold shrink-0 ${
        isDark ? 'border-slate-700 bg-slate-950/60' : 'border-slate-300 bg-white'
      }`}
      {...dataAttr}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            data-mockup-format={opt.value}
            onClick={(e) => {
              e.stopPropagation();
              onChange(opt.value);
            }}
            class={`px-2 py-0.5 cursor-pointer transition-colors whitespace-nowrap ${
              active
                ? isDark
                  ? 'bg-teal-500 text-slate-950'
                  : 'bg-teal-600 text-white'
                : isDark
                  ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function MockupShowToggle({
  value,
  onChange,
  isDe,
  embedLang,
  variant,
  dataAttr,
}: {
  value: NudgeShow;
  onChange: (show: NudgeShow) => void;
  isDe: boolean;
  embedLang?: EmbedLang;
  variant: 'dark' | 'light';
  dataAttr: Record<string, string>;
}) {
  const lang = resolveLang(isDe, embedLang);
  const options: Array<{ value: NudgeShow; label: string }> = [
    {
      value: 'all',
      label: pickPublic({ de: 'Alle', en: 'All', fr: 'Tous', pl: 'Wszystkie' }, lang),
    },
    {
      value: 'tickets',
      label: pickPublic({ de: 'Tickets', en: 'Tickets', fr: 'Billets', pl: 'Bilety' }, lang),
    },
    {
      value: 'partners',
      label: pickPublic({ de: 'Partner', en: 'Partners', fr: 'Partenaires', pl: 'Partnerzy' }, lang),
    },
  ];
  const isDark = variant === 'dark';

  return (
    <div
      role="group"
      aria-label={pickPublic(
        {
          de: 'Angezeigte Einträge wählen',
          en: 'Choose displayed entries',
          fr: 'Choisir les annonces affichées',
          pl: 'Wybierz wyświetlane wpisy',
        },
        lang,
      )}
      class={`inline-flex rounded-lg border overflow-hidden text-[11px] font-semibold shrink-0 ${
        isDark ? 'border-slate-700 bg-slate-950/60' : 'border-slate-300 bg-white'
      }`}
      {...dataAttr}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            data-mockup-show={opt.value}
            onClick={(e) => {
              e.stopPropagation();
              onChange(opt.value);
            }}
            class={`px-2 py-0.5 cursor-pointer transition-colors whitespace-nowrap ${
              active
                ? isDark
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-white'
                : isDark
                  ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Midnight Swing (dark theme) — supports live Board List, Nudge, and Deep-Link.
 */
export function MidnightSwingMockup({
  isDe,
  embedLang,
  format = 'link',
  show = 'all',
  dataMode = 'sample',
  selectedEvent = null,
}: {
  isDe: boolean;
  embedLang?: EmbedLang;
  format?: OrganizerMockupFormat;
  show?: NudgeShow;
  dataMode?: PreviewDataMode;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  const lang = resolveLang(isDe, embedLang);
  const eventName = selectedEvent?.title || 'Midnight Swing';
  const monogram = (eventName.trim().charAt(0) || 'M').toUpperCase();
  const metaLine = selectedEvent
    ? [
        lang === 'de' ? selectedEvent.dateLabel.de : selectedEvent.dateLabel.en,
        selectedEvent.place,
      ]
        .filter(Boolean)
        .join(' · ')
    : pickPublic(
        {
          de: '16.–18. Okt. 2027 · Beispielstadt',
          en: 'Oct 16–18, 2027 · Example City',
          fr: '16–18 oct. 2027 · Ville exemple',
          pl: '16–18 paź. 2027 · Przykładowe miasto',
        },
        lang,
      );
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
          <span>
            {pickPublic(
              { de: 'Programm', en: 'Schedule', fr: 'Programme', pl: 'Program' },
              lang,
            )}
          </span>
          <span>Lineup</span>
          <span class="text-amber-300 font-semibold border-b border-amber-300 pb-0.5">
            {pickPublic({ de: 'Tickets', en: 'Tickets', fr: 'Billets', pl: 'Bilety' }, lang)}
          </span>
          <span>
            {pickPublic({ de: 'Location', en: 'Venue', fr: 'Lieu', pl: 'Miejsce' }, lang)}
          </span>
          <span>FAQ</span>
        </nav>
        <span class="px-3.5 py-1.5 rounded-full bg-amber-400 text-slate-950 text-xs font-bold">
          {pickPublic(
            { de: 'Anmelden', en: 'Register', fr: 'S’inscrire', pl: 'Zapisy' },
            lang,
          )}
        </span>
      </header>

      {/* Hero Band */}
      <section class="px-8 py-10 bg-gradient-to-br from-[#121826] via-[#0d121d] to-[#1a1410] border-b border-slate-800/80">
        <div class="max-w-2xl space-y-2.5">
          <div class="text-[11px] uppercase tracking-[0.22em] text-amber-300/90 font-semibold">
            {metaLine}
          </div>
          <h3 class="text-3xl font-light tracking-tight text-white">
            {pickPublic(
              {
                de: 'Tickets & Warteliste',
                en: 'Tickets & Waitlist',
                fr: 'Billets & liste d’attente',
                pl: 'Bilety i lista rezerwowa',
              },
              lang,
            )}
          </h3>
          <p class="text-sm text-slate-300 leading-relaxed">
            {pickPublic(
              {
                de: 'Alle offiziellen Pässe, Role-Balance und Umschreibungen laufen über unser Festival-Team. Für Wartelisten-Partner & faire Ticket-Weitergabe verlinken wir auf unsere kostenlose Community-Pinnwand.',
                en: 'All official passes, role balance, and name transfers are handled by our festival team. For waitlist partners and fair pass transfers, we link directly to our free community board.',
                fr: 'Tous les pass officiels, l’équilibre des rôles et les transferts de nom sont gérés par notre équipe. Pour trouver un partenaire de liste d’attente ou revendre un pass équitablement, nous renvoyons vers notre tableau communautaire gratuit.',
                pl: 'Wszystkie oficjalne passy, balans ról i zmiany nazwisk obsługuje nasz zespół festiwalowy. Do szukania partnera na listę rezerwową i uczciwej odsprzedaży passów linkujemy bezpośrednio do darmowej tablicy społeczności.',
              },
              lang,
            )}
          </p>
        </div>
      </section>

      {/* Pass Tiers */}
      <section class="px-8 pt-8 pb-6 space-y-4">
        <div class="flex items-center justify-between">
          <h4 class="text-xs uppercase tracking-[0.16em] text-slate-400 font-semibold">
            {pickPublic(
              {
                de: 'Verfügbare Pässe',
                en: 'Available passes',
                fr: 'Pass disponibles',
                pl: 'Dostępne passy',
              },
              lang,
            )}
          </h4>
          <span class="text-xs text-slate-400">
            {pickPublic(
              {
                de: 'Preise inkl. Abendpartys',
                en: 'All prices include social parties',
                fr: 'Prix incluant toutes les soirées',
                pl: 'Ceny obejmują imprezy wieczorne',
              },
              lang,
            )}
          </span>
        </div>
        <div class="grid grid-cols-3 gap-4">
          <div class="rounded-xl border border-slate-800 bg-[#0f1522] p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-white">Full Pass</span>
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30 font-semibold">
                {pickPublic(
                  {
                    de: 'Warteliste',
                    en: 'Waitlist',
                    fr: 'Liste d’attente',
                    pl: 'Lista rezerwowa',
                  },
                  lang,
                )}
              </span>
            </div>
            <div class="text-2xl font-light text-white">150 €</div>
            <p class="text-[11px] text-slate-400 leading-snug">
              {pickPublic(
                {
                  de: 'Alle Workshops Fr–So, 3 Partynächte & Competitions.',
                  en: 'All workshops Fri–Sun, 3 social nights & competitions.',
                  fr: 'Tous les workshops ven–dim, 3 soirées & compétitions.',
                  pl: 'Wszystkie warsztaty pt–nd, 3 noce imprez i konkursy.',
                },
                lang,
              )}
            </p>
          </div>
          <div class="rounded-xl border border-slate-800 bg-[#0f1522] p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-white">Party Pass</span>
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 font-semibold">
                {pickPublic(
                  { de: 'Frei', en: 'Available', fr: 'Disponible', pl: 'Dostępny' },
                  lang,
                )}
              </span>
            </div>
            <div class="text-2xl font-light text-white">65 €</div>
            <p class="text-[11px] text-slate-400 leading-snug">
              {pickPublic(
                {
                  de: 'Zugang zu allen Abend- & Late-Night-Socials.',
                  en: 'Access to all evening & late-night social dancing.',
                  fr: 'Accès à toutes les soirées & late-night socials.',
                  pl: 'Dostęp do wszystkich wieczornych i nocnych imprez.',
                },
                lang,
              )}
            </p>
          </div>
          <div class="rounded-xl border border-slate-800 bg-[#0f1522] p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-white">Couple Pass</span>
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-400/30 font-semibold">
                {pickPublic(
                  { de: 'Balanciert', en: 'Balanced', fr: 'Équilibré', pl: 'Zbalansowany' },
                  lang,
                )}
              </span>
            </div>
            <div class="text-2xl font-light text-white">290 €</div>
            <p class="text-[11px] text-slate-400 leading-snug">
              {pickPublic(
                {
                  de: '1 Leader + 1 Follower zusammen direkt anmelden.',
                  en: 'Register 1 Leader + 1 Follower together directly.',
                  fr: 'Inscrivez 1 Leader + 1 Follower ensemble directement.',
                  pl: 'Zapisz 1 Leadera + 1 Followera razem od razu.',
                },
                lang,
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Live Embed Section (Board List / Nudge / Deep-Link) */}
      <section class="px-8 py-6">
        <MockupEmbedSection
          isDe={isDe}
          embedLang={embedLang}
          ex={EXAMPLE_EVENTS.midnight}
          theme="dark"
          format={format}
          show={show}
          dataMode={dataMode}
          selectedEvent={selectedEvent}
        />
      </section>

      {/* FAQ Strip */}
      <section class="px-8 py-6 border-t border-slate-800/80 grid grid-cols-2 gap-6">
        <div class="space-y-1">
          <div class="text-xs font-semibold text-amber-200">
            {pickPublic(
              {
                de: 'Wie funktioniert eine Ticket-Umschreibung?',
                en: 'How do ticket transfers work?',
                fr: 'Comment fonctionne le transfert de billet ?',
                pl: 'Jak działa przepisanie biletu?',
              },
              lang,
            )}
          </div>
          <p class="text-[11px] text-slate-400 leading-relaxed">
            {pickPublic(
              {
                de: 'Einigt euch direkt über die Pinnwand und schickt uns anschließend beide Namen per E-Mail – die Umschreibung ist kostenlos bis 7 Tage vor Eventbeginn.',
                en: 'Coordinate via the board, then email us both names – name transfers are free up to 7 days before the event.',
                fr: 'Mettez-vous d’accord via le tableau, puis envoyez-nous les deux noms par e-mail – le transfert est gratuit jusqu’à 7 jours avant l’événement.',
                pl: 'Dogadajcie się przez tablicę, a następnie wyślijcie nam oba nazwiska mailem – przepisanie jest bezpłatne do 7 dni przed wydarzeniem.',
              },
              lang,
            )}
          </p>
        </div>
        <div class="space-y-1">
          <div class="text-xs font-semibold text-amber-200">
            {pickPublic(
              {
                de: 'Storno & Role-Balance',
                en: 'Cancellations & role balance',
                fr: 'Annulation & équilibre des rôles',
                pl: 'Anulowanie i balans ról',
              },
              lang,
            )}
          </div>
          <p class="text-[11px] text-slate-400 leading-relaxed">
            {pickPublic(
              {
                de: 'Bei Ticket-Weitergabe muss die Rolle identisch bleiben (Leader → Leader, Follower → Follower), damit das Tanzverhältnis ausgeglichen bleibt.',
                en: 'Transferred passes must keep the same role (Leader → Leader, Follower → Follower) so the floor stays balanced.',
                fr: 'Le rôle doit rester identique lors d’un transfert (Leader → Leader, Follower → Follower) pour garder une piste équilibrée.',
                pl: 'Przy przekazaniu biletu rola musi pozostać taka sama (Leader → Leader, Follower → Follower), aby zachować równowagę na parkiecie.',
              },
              lang,
            )}
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer class="px-8 py-5 bg-[#06090f] border-t border-slate-800/90 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          {pickPublic(
            {
              de: '© 2027 Midnight Swing · Beispielstadt',
              en: '© 2027 Midnight Swing · Example City',
              fr: '© 2027 Midnight Swing · Ville exemple',
              pl: '© 2027 Midnight Swing · Przykładowe miasto',
            },
            lang,
          )}
        </span>
        <div class="flex items-center gap-5">
          <span>
            {pickPublic(
              {
                de: 'Impressum',
                en: 'Imprint',
                fr: 'Mentions légales',
                pl: 'Informacje prawne',
              },
              lang,
            )}
          </span>
          <span>
            {pickPublic(
              {
                de: 'Datenschutz',
                en: 'Privacy',
                fr: 'Confidentialité',
                pl: 'Prywatność',
              },
              lang,
            )}
          </span>
          <span>
            {pickPublic(
              { de: 'Kontakt', en: 'Contact', fr: 'Contact', pl: 'Kontakt' },
              lang,
            )}
          </span>
        </div>
      </footer>
    </div>
  );
}

/**
 * River City WCS (light theme) — supports live Board List, Nudge, and Deep-Link.
 */
export function RiverCityMockup({
  isDe,
  embedLang,
  format = 'board',
  show = 'all',
  dataMode = 'sample',
  selectedEvent = null,
}: {
  isDe: boolean;
  embedLang?: EmbedLang;
  format?: OrganizerMockupFormat;
  show?: NudgeShow;
  dataMode?: PreviewDataMode;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  const lang = resolveLang(isDe, embedLang);
  const eventName = selectedEvent?.title || 'River City WCS';
  const badgeText = selectedEvent
    ? pickPublic(
        {
          de: 'Beispiel-Layout',
          en: 'Example layout',
          fr: 'Mise en page exemple',
          pl: 'Przykładowy układ',
        },
        lang,
      )
    : pickPublic(
        {
          de: 'Beispiel-Wochenende',
          en: 'Example Weekend',
          fr: 'Week-end exemple',
          pl: 'Przykładowy weekend',
        },
        lang,
      );
  const heroMeta = selectedEvent
    ? [
        pickPublic(
          { de: 'Anmeldung', en: 'Registration', fr: 'Inscription', pl: 'Rejestracja' },
          lang,
        ),
        lang === 'de' ? selectedEvent.dateLabel.de : selectedEvent.dateLabel.en,
        selectedEvent.place,
      ]
        .filter(Boolean)
        .join(' · ')
    : pickPublic(
        {
          de: 'Anmeldung · 7.–9. Mai 2027',
          en: 'Registration · May 7–9, 2027',
          fr: 'Inscription · 7–9 mai 2027',
          pl: 'Rejestracja · 7–9 maja 2027',
        },
        lang,
      );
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
          <span>
            {pickPublic({ de: 'Home', en: 'Home', fr: 'Accueil', pl: 'Start' }, lang)}
          </span>
          <span>
            {pickPublic(
              { de: 'Workshops', en: 'Workshops', fr: 'Workshops', pl: 'Warsztaty' },
              lang,
            )}
          </span>
          <span class="underline underline-offset-4 font-bold">
            {pickPublic(
              { de: 'Anmeldung', en: 'Registration', fr: 'Inscription', pl: 'Rejestracja' },
              lang,
            )}
          </span>
          <span>
            {pickPublic(
              { de: 'Programm', en: 'Schedule', fr: 'Programme', pl: 'Program' },
              lang,
            )}
          </span>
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
            {pickPublic(
              {
                de: 'Sichere dir deinen Wochenend-Pass',
                en: 'Secure your weekend pass',
                fr: 'Réservez votre pass week-end',
                pl: 'Zarezerwuj swój weekendowy pass',
              },
              lang,
            )}
          </h3>
          <p class="text-sm text-slate-600 leading-relaxed">
            {pickPublic(
              {
                de: 'Offizielle Anmeldung, Role-Balance und jede Ticket-Umschreibung laufen komplett über unser eigenes Formular. Darunter findet ihr unser eingebettetes Community-Board für Warteliste & Ticket-Weitergabe.',
                en: 'Official registration, role balance, and every name transfer stay completely in our own form. Below you’ll find our embedded community board for waitlist partners & fair pass transfers.',
                fr: 'L’inscription officielle, l’équilibre des rôles et chaque transfert de nom restent entièrement dans notre formulaire. Ci-dessous se trouve notre tableau communautaire intégré pour la liste d’attente et la revente équitable.',
                pl: 'Oficjalna rejestracja, balans ról i każda zmiana nazwiska pozostają w całości w naszym formularzu. Poniżej znajdziesz naszą osadzoną tablicę społeczności do szukania partnera i uczciwej odsprzedaży.',
              },
              lang,
            )}
          </p>
        </div>
      </section>

      {/* Registration Status Row */}
      <section class="px-8 pt-7 pb-5 grid grid-cols-12 gap-6">
        <div class="col-span-8 space-y-2.5">
          <h4 class="text-sm font-bold text-[#0a1a4e]">
            {pickPublic(
              {
                de: 'Aktueller Anmeldestatus',
                en: 'Current registration status',
                fr: 'État actuel des inscriptions',
                pl: 'Aktualny status rejestracji',
              },
              lang,
            )}
          </h4>
          <div class="rounded-xl border border-slate-200 overflow-hidden text-xs">
            <div class="grid grid-cols-3 bg-slate-100 px-4 py-2 font-semibold text-slate-600">
              <span>
                {pickPublic(
                  { de: 'Pass / Rolle', en: 'Pass / Role', fr: 'Pass / Rôle', pl: 'Pass / Rola' },
                  lang,
                )}
              </span>
              <span>
                {pickPublic({ de: 'Preis', en: 'Price', fr: 'Prix', pl: 'Cena' }, lang)}
              </span>
              <span>
                {pickPublic({ de: 'Status', en: 'Status', fr: 'Statut', pl: 'Status' }, lang)}
              </span>
            </div>
            <div class="grid grid-cols-3 px-4 py-2 border-t border-slate-200 items-center">
              <span class="font-medium">Full Pass · Leader</span>
              <span>125 €</span>
              <span class="text-emerald-700 font-semibold">
                {pickPublic({ de: 'Offen', en: 'Open', fr: 'Ouvert', pl: 'Otwarte' }, lang)}
              </span>
            </div>
            <div class="grid grid-cols-3 px-4 py-2 border-t border-slate-200 items-center bg-amber-50/50">
              <span class="font-medium">Full Pass · Follower</span>
              <span>125 €</span>
              <span class="text-amber-700 font-semibold">
                {pickPublic(
                  {
                    de: 'Warteliste',
                    en: 'Waitlist',
                    fr: 'Liste d’attente',
                    pl: 'Lista rezerwowa',
                  },
                  lang,
                )}
              </span>
            </div>
            <div class="grid grid-cols-3 px-4 py-2 border-t border-slate-200 items-center">
              <span class="font-medium">Couple Pass (1+1)</span>
              <span>240 €</span>
              <span class="text-emerald-700 font-semibold">
                {pickPublic({ de: 'Offen', en: 'Open', fr: 'Ouvert', pl: 'Otwarte' }, lang)}
              </span>
            </div>
          </div>
        </div>

        <div class="col-span-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs self-end">
          <div class="font-bold text-[#0a1a4e]">
            {pickPublic(
              {
                de: 'Location & Hotel',
                en: 'Venue & hotel',
                fr: 'Lieu & hôtel',
                pl: 'Miejsce i hotel',
              },
              lang,
            )}
          </div>
          <p class="text-slate-600 leading-relaxed">
            {pickPublic(
              {
                de: 'River Hall · Example Street 12 · Parken kostenlos vor dem Haus. Abrufkontingent bis 15. April.',
                en: 'River Hall · Example Street 12 · Free parking on site. Hotel block available until April 15.',
                fr: 'River Hall · Example Street 12 · Parking gratuit sur place. Tarif hôtelier jusqu’au 15 avril.',
                pl: 'River Hall · Example Street 12 · Bezpłatny parking na miejscu. Pula pokoi dostępna do 15 kwietnia.',
              },
              lang,
            )}
          </p>
        </div>
      </section>

      {/* Live Embed Section (Board List / Nudge / Deep-Link) */}
      <section class="px-8 py-5">
        <MockupEmbedSection
          isDe={isDe}
          embedLang={embedLang}
          ex={EXAMPLE_EVENTS.rivercity}
          theme="light"
          format={format}
          show={show}
          dataMode={dataMode}
          selectedEvent={selectedEvent}
        />
      </section>

      {/* Footer */}
      <footer class="mt-4 px-8 py-5 bg-slate-900 text-slate-400 flex items-center justify-between text-[11px]">
        <span>
          {selectedEvent
            ? `© ${eventName}${selectedEvent.place ? ` · ${selectedEvent.place}` : ''}`
            : pickPublic(
                {
                  de: '© 2027 River City WCS · Beispiel-Wochenende',
                  en: '© 2027 River City WCS · Example Weekend',
                  fr: '© 2027 River City WCS · Week-end exemple',
                  pl: '© 2027 River City WCS · Przykładowy weekend',
                },
                lang,
              )}
        </span>
        <div class="flex items-center gap-5">
          <span>
            {pickPublic(
              {
                de: 'Impressum',
                en: 'Imprint',
                fr: 'Mentions légales',
                pl: 'Informacje prawne',
              },
              lang,
            )}
          </span>
          <span>
            {pickPublic(
              {
                de: 'Datenschutz',
                en: 'Privacy',
                fr: 'Confidentialité',
                pl: 'Prywatność',
              },
              lang,
            )}
          </span>
          <span>FAQ</span>
        </div>
      </footer>
    </div>
  );
}

function formatCaption(format: OrganizerMockupFormat, lang: EmbedLang): string {
  if (format === 'link') {
    return pickPublic(
      {
        de: '0 Code – passt in jede FAQ, Ticket-Seite oder Mail.',
        en: 'Zero code – fits any FAQ, ticket page, or waitlist email.',
        fr: 'Zéro code – s’intègre dans toute FAQ, page billetterie ou e-mail.',
        pl: 'Zero kodu – pasuje do każdego FAQ, strony z biletami lub e-maila.',
      },
      lang,
    );
  }
  if (format === 'nudge') {
    return pickPublic(
      {
        de: 'Kompakter 1-Zeilen-Hinweis – blendet sich bei 0 Einträgen aus.',
        en: 'Compact one-line hint – auto-hides when there are 0 entries.',
        fr: 'Bandeau compact d’une ligne – se masque automatiquement à 0 annonce.',
        pl: 'Kompaktowa podpowiedź w 1 linii – ukrywa się przy 0 wpisach.',
      },
      lang,
    );
  }
  return pickPublic(
    {
      de: 'Eingebettete Live-Liste – fügt sich nahtlos in die Event-Seite ein.',
      en: 'Embedded live list – blends right into the event page.',
      fr: 'Liste en direct intégrée – se fond naturellement dans la page événement.',
      pl: 'Osadzona lista na żywo – naturalnie wpasowuje się w stronę wydarzenia.',
    },
    lang,
  );
}

export function OrganizerSiteMockupPreviewCard({
  id,
  isDe,
  embedLang,
  onOpen,
  format,
  onFormatChange,
  show,
  onShowChange,
  dataMode = 'sample',
  selectedEvent = null,
}: {
  id: OrganizerMockupId;
  isDe: boolean;
  embedLang?: EmbedLang;
  onOpen: (id: OrganizerMockupId) => void;
  format?: OrganizerMockupFormat;
  onFormatChange?: (format: OrganizerMockupFormat) => void;
  show?: NudgeShow;
  onShowChange?: (show: NudgeShow) => void;
  dataMode?: PreviewDataMode;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  const isDark = id === 'midnight';
  const lang = resolveLang(isDe, embedLang);
  const [internalFormat, setInternalFormat] = useState<OrganizerMockupFormat>(
    DEFAULT_MOCKUP_FORMATS[id],
  );
  const [internalShow, setInternalShow] = useState<NudgeShow>(DEFAULT_MOCKUP_SHOWS[id]);
  const activeFormat = format ?? internalFormat;
  const activeShow = show ?? internalShow;
  const handleFormatChange = (next: OrganizerMockupFormat) => {
    if (onFormatChange) onFormatChange(next);
    else setInternalFormat(next);
  };
  const handleShowChange = (next: NudgeShow) => {
    if (onShowChange) onShowChange(next);
    else setInternalShow(next);
  };
  const url = isDark
    ? 'midnightswing.example/tickets/'
    : 'rivercitywcs.example/registration/';
  const caption = formatCaption(activeFormat, lang);

  return (
    <div
      class={`group text-left rounded-2xl overflow-hidden shadow-sm flex flex-col w-full transition-all hover:shadow-md ${
        isDark
          ? 'border border-slate-700 bg-[#090d14] text-white'
          : 'border border-wcsNavy-200 dark:border-slate-700 bg-white text-slate-900'
      }`}
    >
      {/* Browser chrome with format & content switcher */}
      <div
        class={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-[11px] border-b ${
          isDark
            ? 'bg-slate-900 border-slate-800 text-slate-400'
            : 'bg-slate-100 border-slate-200 text-slate-500'
        }`}
      >
        <div class="flex items-center gap-2 min-w-0">
          <div class="flex items-center gap-1.5 shrink-0">
            <span class={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-rose-500/80' : 'bg-rose-400'}`} />
            <span class={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-amber-400/80' : 'bg-amber-400'}`} />
            <span class={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-emerald-500/80' : 'bg-emerald-400'}`} />
          </div>
          <span class="font-mono truncate">{url}</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <MockupFormatToggle
            value={activeFormat}
            onChange={handleFormatChange}
            isDe={isDe}
            embedLang={embedLang}
            variant={isDark ? 'dark' : 'light'}
            dataAttr={{ 'data-mockup-format-toggle': id }}
          />
          {activeFormat !== 'link' && (
            <MockupShowToggle
              value={activeShow}
              onChange={handleShowChange}
              isDe={isDe}
              embedLang={embedLang}
              variant={isDark ? 'dark' : 'light'}
              dataAttr={{ 'data-mockup-show-toggle': id }}
            />
          )}
        </div>
      </div>

      {/* Clickable preview + footer caption */}
      <button
        type="button"
        onClick={() => onOpen(id)}
        class="text-left flex flex-col flex-1 w-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-wcsPink-500 bg-inherit"
        aria-label={
          isDark
            ? pickPublic(
                {
                  de: 'Mockup Midnight Swing vergrößern',
                  en: 'Enlarge Midnight Swing mockup',
                  fr: 'Agrandir l’exemple Midnight Swing',
                  pl: 'Powiększ przykład Midnight Swing',
                },
                lang,
              )
            : pickPublic(
                {
                  de: 'Mockup River City WCS vergrößern',
                  en: 'Enlarge River City WCS mockup',
                  fr: 'Agrandir l’exemple River City WCS',
                  pl: 'Powiększ przykład River City WCS',
                },
                lang,
              )
        }
      >
        {/* Scaled full-page preview */}
        <div class="relative overflow-hidden flex-1 w-full bg-inherit">
          <ScaledViewport maxPreviewHeight={390}>
            {isDark ? (
              <MidnightSwingMockup
                isDe={isDe}
                embedLang={embedLang}
                format={activeFormat}
                show={activeShow}
                dataMode={dataMode}
                selectedEvent={selectedEvent}
              />
            ) : (
              <RiverCityMockup
                isDe={isDe}
                embedLang={embedLang}
                format={activeFormat}
                show={activeShow}
                dataMode={dataMode}
                selectedEvent={selectedEvent}
              />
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
              {pickPublic(
                {
                  de: 'Zum Vergrößern klicken',
                  en: 'Click to enlarge',
                  fr: 'Cliquer pour agrandir',
                  pl: 'Kliknij, aby powiększyć',
                },
                lang,
              )}
            </span>
          </div>
        </div>

        {/* Footer caption */}
        <div
          class={`mt-auto w-full px-4 py-2.5 border-t text-[11px] flex items-center justify-between gap-2 ${
            isDark
              ? 'bg-slate-950 border-slate-800 text-slate-400'
              : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}
        >
          <span>{caption}</span>
          <span class="font-semibold text-teal-600 dark:text-teal-400 shrink-0 group-hover:underline">
            {pickPublic(
              {
                de: 'Großansicht ↗',
                en: 'Full view ↗',
                fr: 'Vue complète ↗',
                pl: 'Pełny widok ↗',
              },
              lang,
            )}
          </span>
        </div>
      </button>
    </div>
  );
}

export function OrganizerMockupLightbox({
  id,
  isDe,
  embedLang,
  onClose,
  format,
  onFormatChange,
  show,
  onShowChange,
  dataMode = 'sample',
  onDataModeChange,
  selectedEvent = null,
}: {
  id: OrganizerMockupId | null;
  isDe: boolean;
  embedLang?: EmbedLang;
  onClose: () => void;
  format?: OrganizerMockupFormat;
  onFormatChange?: (format: OrganizerMockupFormat) => void;
  show?: NudgeShow;
  onShowChange?: (show: NudgeShow) => void;
  dataMode?: PreviewDataMode;
  onDataModeChange?: (mode: PreviewDataMode) => void;
  selectedEvent?: SelectedEmbedEvent | null;
}) {
  const [internalFormat, setInternalFormat] = useState<OrganizerMockupFormat>('board');
  const [internalShow, setInternalShow] = useState<NudgeShow>('all');

  useEffect(() => {
    if (!id) return;
    setInternalFormat(DEFAULT_MOCKUP_FORMATS[id]);
    setInternalShow(DEFAULT_MOCKUP_SHOWS[id]);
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
  const lang = resolveLang(isDe, embedLang);
  const activeFormat = format ?? internalFormat;
  const activeShow = show ?? internalShow;
  const handleFormatChange = (next: OrganizerMockupFormat) => {
    if (onFormatChange) onFormatChange(next);
    else setInternalFormat(next);
  };
  const handleShowChange = (next: NudgeShow) => {
    if (onShowChange) onShowChange(next);
    else setInternalShow(next);
  };
  const url = isDark
    ? 'midnightswing.example/tickets/'
    : 'rivercitywcs.example/registration/';
  const title = isDark
    ? 'Midnight Swing'
    : 'River City WCS';
  const modeOptions: Array<{ value: PreviewDataMode; label: string }> = [
    {
      value: 'sample',
      label: pickPublic(
        {
          de: 'Mit Einträgen',
          en: 'With entries',
          fr: 'Avec annonces',
          pl: 'Z wpisami',
        },
        lang,
      ),
    },
    {
      value: 'empty',
      label: pickPublic(
        {
          de: 'Leer / < min',
          en: 'Empty / < min',
          fr: 'Vide / < min',
          pl: 'Puste / < min',
        },
        lang,
      ),
    },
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
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <MockupFormatToggle
              value={activeFormat}
              onChange={handleFormatChange}
              isDe={isDe}
              embedLang={embedLang}
              variant="dark"
              dataAttr={{ 'data-mockup-lightbox-format-toggle': id }}
            />
            {activeFormat !== 'link' && (
              <MockupShowToggle
                value={activeShow}
                onChange={handleShowChange}
                isDe={isDe}
                embedLang={embedLang}
                variant="dark"
                dataAttr={{ 'data-mockup-lightbox-show-toggle': id }}
              />
            )}
            {activeFormat !== 'link' && onDataModeChange && (
              <div
                role="group"
                aria-label={pickPublic(
                  {
                    de: 'Vorschaudaten in Großansicht',
                    en: 'Preview data in full view',
                    fr: 'Données d’aperçu en plein écran',
                    pl: 'Dane podglądu w pełnym widoku',
                  },
                  lang,
                )}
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
              aria-label={pickPublic(
                {
                  de: 'Großansicht schließen',
                  en: 'Close preview',
                  fr: 'Fermer l’aperçu',
                  pl: 'Zamknij podgląd',
                },
                lang,
              )}
            >
              {pickPublic(
                { de: 'Schließen', en: 'Close', fr: 'Fermer', pl: 'Zamknij' },
                lang,
              )}{' '}
              ×
            </button>
          </div>
        </div>

        {/* Scrollable Full-Width Desktop Mockup */}
        <div class="flex-1 overflow-auto bg-slate-950">
          <div class="min-w-[820px] max-w-[980px] mx-auto">
            {isDark ? (
              <MidnightSwingMockup
                isDe={isDe}
                embedLang={embedLang}
                format={activeFormat}
                show={activeShow}
                dataMode={dataMode}
                selectedEvent={selectedEvent}
              />
            ) : (
              <RiverCityMockup
                isDe={isDe}
                embedLang={embedLang}
                format={activeFormat}
                show={activeShow}
                dataMode={dataMode}
                selectedEvent={selectedEvent}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
