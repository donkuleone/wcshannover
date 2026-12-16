import { useEffect, useMemo, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  DEFAULT_ORGANIZER_FILTER,
  ORGANIZER_RADIUS_OPTIONS,
  aggregateRegionalOrganizers,
  filterOrganizers,
  type OrganizerFilterState,
  type OrganizerScopeFilter,
  type OrganizerSortOption,
  type OrganizerSummary,
} from '../lib/organizers.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import type { EventCategory, EventsPayload } from '../lib/types.ts';

const CATEGORY_BADGE_STYLES: Record<EventCategory, { label: string; className: string }> = {
  kurs: {
    label: 'Kurse',
    className:
      'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/30',
  },
  party: {
    label: 'Partys',
    className:
      'bg-wcsPink-500/12 text-wcsPink-700 dark:text-wcsPink-300 border-wcsPink-500/30',
  },
  workshop: {
    label: 'Workshops',
    className:
      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35',
  },
  festival: {
    label: 'Festivals',
    className:
      'bg-indigo-500/12 text-indigo-800 dark:text-indigo-300 border-indigo-500/30',
  },
  sonstiges: {
    label: 'Sonstiges',
    className:
      'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
  },
};

function formatDistanceLabel(km: number | null): string {
  if (km === null) return '';
  if (km === 0) return 'Hannover (0 km)';
  return `ca. ${km} km ab Hannover`;
}

function OrganizerCard({
  organizer,
  highlighted,
}: {
  organizer: OrganizerSummary;
  highlighted: boolean;
}) {
  const distText = formatDistanceLabel(organizer.minDistanceKm);
  const locationLine =
    organizer.regions.length > 0
      ? `${organizer.regions.join(', ')}${distText && organizer.minDistanceKm !== 0 ? ` · ${distText}` : ''}`
      : distText;

  return (
    <article
      id={`org-${organizer.slug}`}
      data-organizer-card="true"
      data-has-membership={organizer.hasMembershipInfo ? 'true' : 'false'}
      class={`scroll-mt-24 rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border shadow-sm p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all ${
        highlighted
          ? 'border-wcsPink-500 ring-2 ring-wcsPink-500/35'
          : 'border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsNavy-300 dark:hover:border-slate-600'
      }`}
    >
      <div class="space-y-3">
        {/* Kopf: Name, Orte & Badges */}
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-1.5">
            {organizer.hasMembershipInfo && (
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-150 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-200 border border-wcsNavy-200 dark:border-slate-700">
                <span aria-hidden="true">🪪</span>
                <span>Mitgliedschafts-Infos</span>
              </span>
            )}
            {organizer.categories.map((cat) => {
              const style = CATEGORY_BADGE_STYLES[cat];
              return (
                <span
                  key={cat}
                  class={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${style.className}`}
                >
                  {style.label}
                </span>
              );
            })}
            {organizer.hasRecurring && (
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-wcsNavy-100 dark:bg-wcsNavy-900/70 text-wcsNavy-600 dark:text-slate-300 border border-wcsNavy-200/80 dark:border-slate-700/80">
                Regelmäßig
              </span>
            )}
          </div>

          <h3 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
            {organizer.name}
          </h3>

          {locationLine && (
            <p class="text-xs font-medium text-wcsNavy-600 dark:text-slate-400">
              📍 {locationLine}
            </p>
          )}
        </div>

        {/* Mitgliedschafts-Konditionen (falls verifiziert vorhanden) */}
        {organizer.hasMembershipInfo ? (
          <div class="rounded-2xl bg-wcsNavy-100/85 dark:bg-wcsNavy-900/75 border border-wcsNavy-200 dark:border-slate-700 p-3 text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed space-y-1.5">
            {organizer.mitgliedschaft && (
              <p class="whitespace-pre-line">{organizer.mitgliedschaft}</p>
            )}
            {organizer.membershipSources.length > 0 && (
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[11px] text-wcsNavy-500 dark:text-slate-400">
                <span>{organizer.membershipSources.length > 1 ? 'Quellen:' : 'Quelle:'}</span>
                {organizer.membershipSources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackUmamiEvent('Veranstalter: Quelle', {
                        veranstalter: organizer.name,
                        label: src.label,
                      })
                    }
                    class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                  >
                    {src.label} ↗
                  </a>
                ))}
              </div>
            )}
          </div>
        ) : organizer.priceHints.length > 0 ? (
          <div class="rounded-2xl bg-wcsNavy-100/60 dark:bg-wcsNavy-900/50 border border-wcsNavy-200/80 dark:border-slate-700/70 px-3 py-2 text-xs text-wcsNavy-700 dark:text-slate-300">
            <span class="font-semibold text-wcsNavy-800 dark:text-slate-200">Preishinweise: </span>
            <span>{organizer.priceHints.join(' · ')}</span>
          </div>
        ) : null}
      </div>

      {/* Aktionen */}
      <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
        <a
          href={organizer.eventsUrl}
          onClick={() =>
            trackUmamiEvent('Veranstalter: Angebote ansehen', {
              veranstalter: organizer.name,
              anzahl: organizer.eventCount,
            })
          }
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-xs transition-colors"
        >
          <span>
            {organizer.eventCount} {organizer.eventCount === 1 ? 'Angebot' : 'Angebote'} ansehen →
          </span>
        </a>

        {organizer.website && (
          <a
            href={organizer.website}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackUmamiEvent('Veranstalter: Website', { veranstalter: organizer.name })
            }
            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
          >
            <span>Website ↗</span>
          </a>
        )}
      </div>
    </article>
  );
}

export function VeranstalterPage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrganizerFilterState>(DEFAULT_ORGANIZER_FILTER);
  const [highlightedSlug, setHighlightedSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const match = window.location.hash.match(/^#org-([a-z0-9-]+)$/i);
    return match ? match[1].toLowerCase() : null;
  });
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/data/events.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<EventsPayload>;
      })
      .then((data) => {
        if (!active) return;
        setPayload(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unbekannter Fehler');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const allOrganizers = useMemo(
    () => aggregateRegionalOrganizers(payload?.events ?? []),
    [payload],
  );

  const membershipOrganizers = useMemo(
    () => allOrganizers.filter((org) => org.hasMembershipInfo),
    [allOrganizers],
  );

  const filteredOrganizers = useMemo(
    () => filterOrganizers(allOrganizers, filter),
    [allOrganizers, filter],
  );

  const scopeCounts = useMemo(
    () => ({
      all: allOrganizers.length,
      membership: membershipOrganizers.length,
      kurs: allOrganizers.filter((o) => o.kursCount > 0).length,
      party: allOrganizers.filter((o) => o.partyCount > 0).length,
      workshop: allOrganizers.filter((o) => o.workshopCount > 0).length,
    }),
    [allOrganizers, membershipOrganizers],
  );

  // Anker-Scroll nach dem Laden (#org-<slug>)
  useEffect(() => {
    if (loading || !highlightedSlug || typeof document === 'undefined') return;
    const target = document.getElementById(`org-${highlightedSlug}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, highlightedSlug]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const scopeOptions: Array<{ key: OrganizerScopeFilter; label: string; count: number }> = [
    { key: 'all', label: 'Alle Anbieter', count: scopeCounts.all },
    { key: 'membership', label: '🪪 Mit Mitgliedschafts-Infos', count: scopeCounts.membership },
    { key: 'kurs', label: 'Kurse', count: scopeCounts.kurs },
    { key: 'party', label: 'Partys & Socials', count: scopeCounts.party },
    { key: 'workshop', label: 'Workshops', count: scopeCounts.workshop },
  ];

  return (
    <div class="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
        isSubpage
      />

      <main class="flex-1">
        {/* Kopfzeile */}
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-wcsPink-500/25 dark:bg-wcsPink-500/20 blur-3xl"
          />
          <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div class="space-y-2 max-w-2xl">
              <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <a
                  href="/"
                  class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
                >
                  Startseite
                </a>
                <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
                <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                  Anbieter &amp; Konditionen
                </span>
              </div>
              <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                Vereine, Tanzschulen &amp; Veranstalter im Überblick
              </h1>
              <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                Alle bekannten West-Coast-Swing-Anbieter rund um Hannover &amp; Region auf einen
                Blick – inklusive sachlicher Übersicht zu Mitgliedschafts-Konditionen,
                Kündigungsfristen und offiziellen Quellen.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href="/karte/"
                data-umami-event="Feature-Showcase"
                data-umami-event-feature="karte"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                Event-Karte
              </a>
              <a
                href="/kalender/"
                data-umami-event="Feature-Showcase"
                data-umami-event-feature="kalender"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                Monatskalender
              </a>
              <a
                href="/bpm/"
                data-umami-event="Feature-Showcase"
                data-umami-event-feature="bpm"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
              >
                BPM-Zähler
              </a>
            </div>
          </div>
        </section>

        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
          {loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-400/40 p-4 text-sm text-red-700 dark:text-red-300">
              Konnte <code>/data/events.json</code> nicht laden: {loadError}
            </div>
          ) : loading ? (
            <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center text-sm text-wcsNavy-500 dark:text-slate-400">
              Lade...
            </div>
          ) : (
            <>
              {/* Direktvergleich: Anbieter mit verifizierten Mitgliedschafts-Infos */}
              {membershipOrganizers.length > 0 && (
                <section
                  id="konditionen-vergleich"
                  aria-labelledby="konditionen-vergleich-heading"
                  class="space-y-4"
                >
                  <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div class="space-y-1">
                      <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
                        Transparente Rahmenbedingungen
                      </span>
                      <h2
                        id="konditionen-vergleich-heading"
                        class="text-xl sm:text-2xl font-extrabold text-wcsNavy-900 dark:text-white"
                      >
                        Mitgliedschaften &amp; Konditionen im Direktvergleich
                      </h2>
                    </div>
                    <span class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {membershipOrganizers.length}{' '}
                      {membershipOrganizers.length === 1 ? 'Anbieter' : 'Anbieter'} mit
                      hinterlegten Konditionen
                    </span>
                  </div>

                  {/* Desktop-Vergleichstabelle (md+) */}
                  <div class="hidden md:block overflow-x-auto rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm">
                    <table
                      id="membership-comparison-table"
                      class="w-full text-left border-collapse text-xs"
                    >
                      <thead>
                        <tr class="border-b border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-150/60 dark:bg-wcsNavy-900/60 text-wcsNavy-700 dark:text-slate-300">
                          <th class="py-3 px-4 font-extrabold">Anbieter &amp; Ort</th>
                          <th class="py-3 px-4 font-extrabold">
                            Konditionen, Laufzeit &amp; Kündigung
                          </th>
                          <th class="py-3 px-4 font-extrabold">Offizielle Quellen</th>
                          <th class="py-3 px-4 font-extrabold text-right">Angebote</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-wcsNavy-200/80 dark:divide-slate-700/70">
                        {membershipOrganizers.map((org) => (
                          <tr
                            key={org.slug}
                            class="hover:bg-wcsNavy-100/60 dark:hover:bg-wcsNavy-900/40 transition-colors align-top"
                          >
                            <td class="py-3.5 px-4 w-56">
                              <a
                                href={`#org-${org.slug}`}
                                onClick={() => setHighlightedSlug(org.slug)}
                                class="font-extrabold text-sm text-wcsNavy-900 dark:text-white hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                              >
                                {org.name}
                              </a>
                              {org.regions.length > 0 && (
                                <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                                  {org.regions.join(', ')}
                                  {org.minDistanceKm !== null && org.minDistanceKm > 0
                                    ? ` · ~${org.minDistanceKm} km`
                                    : ''}
                                </p>
                              )}
                            </td>
                            <td class="py-3.5 px-4 text-wcsNavy-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                              {org.mitgliedschaft || 'Siehe verlinkte Originalquellen.'}
                            </td>
                            <td class="py-3.5 px-4 w-48">
                              {org.membershipSources.length > 0 ? (
                                <div class="flex flex-col gap-1">
                                  {org.membershipSources.map((src) => (
                                    <a
                                      key={src.url}
                                      href={src.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                                    >
                                      {src.label} ↗
                                    </a>
                                  ))}
                                </div>
                              ) : (
                                <span class="text-wcsNavy-400 dark:text-slate-500">–</span>
                              )}
                            </td>
                            <td class="py-3.5 px-4 w-40 text-right">
                              <a
                                href={org.eventsUrl}
                                class="inline-flex items-center justify-end gap-1 font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline whitespace-nowrap"
                              >
                                {org.eventCount}{' '}
                                {org.eventCount === 1 ? 'Angebot' : 'Angebote'} →
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile-Karten für den Direktvergleich (< md) */}
                  <div class="md:hidden space-y-3">
                    {membershipOrganizers.map((org) => (
                      <div
                        key={org.slug}
                        class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-3.5 space-y-2 text-xs"
                      >
                        <div class="flex items-start justify-between gap-2">
                          <div>
                            <a
                              href={`#org-${org.slug}`}
                              onClick={() => setHighlightedSlug(org.slug)}
                              class="font-extrabold text-sm text-wcsNavy-900 dark:text-white hover:text-wcsPink-600"
                            >
                              {org.name}
                            </a>
                            {org.regions.length > 0 && (
                              <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                                {org.regions.join(', ')}
                              </p>
                            )}
                          </div>
                          <a
                            href={org.eventsUrl}
                            class="shrink-0 font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                          >
                            {org.eventCount} {org.eventCount === 1 ? 'Angebot' : 'Angebote'} →
                          </a>
                        </div>
                        {org.mitgliedschaft && (
                          <p class="text-wcsNavy-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                            {org.mitgliedschaft}
                          </p>
                        )}
                        {org.membershipSources.length > 0 && (
                          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-wcsNavy-500 dark:text-slate-400">
                            <span>{org.membershipSources.length > 1 ? 'Quellen:' : 'Quelle:'}</span>
                            {org.membershipSources.map((src) => (
                              <a
                                key={src.url}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                              >
                                {src.label} ↗
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Neutralitäts- & Aktualitätshinweis */}
                  <div class="rounded-2xl bg-wcsNavy-150/85 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 border-l-4 border-l-wcsPink-500 px-3.5 sm:px-4 py-3 text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                    <strong class="font-semibold text-wcsNavy-900 dark:text-white">Hinweis:</strong>{' '}
                    Die Übersicht wird automatisch aus den aktiven regionalen Einträgen erzeugt und
                    stellt ausschließlich sachliche Angaben laut öffentlicher Websites,
                    Beitragsordnungen und Satzungen dar (ohne Gewähr). Fehlen Konditionen oder hat
                    sich etwas geändert? Melde es gerne über{' '}
                    <button
                      type="button"
                      onClick={() => setSubmitModalOpen(true)}
                      class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 underline hover:no-underline cursor-pointer"
                    >
                      „Veranstaltung melden“
                    </button>{' '}
                    oder das{' '}
                    <a
                      href="/#impressum"
                      class="font-semibold text-wcsPink-600 dark:text-wcsPink-400 underline hover:no-underline"
                    >
                      Kontaktformular
                    </a>
                    .
                  </div>
                </section>
              )}

              {/* Vollständiges Verzeichnis aller regionalen Veranstalter */}
              <section
                id="alle-veranstalter"
                aria-labelledby="alle-veranstalter-heading"
                class="space-y-4"
              >
                <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div class="space-y-1">
                    <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
                      Regionales Verzeichnis (bis 175 km ab Hannover)
                    </span>
                    <h2
                      id="alle-veranstalter-heading"
                      class="text-xl sm:text-2xl font-extrabold text-wcsNavy-900 dark:text-white"
                    >
                      Alle bekannten Veranstalter
                    </h2>
                  </div>
                  <span class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-400">
                    {filteredOrganizers.length} von {allOrganizers.length} Anbietern angezeigt
                  </span>
                </div>

                {/* Filterleiste */}
                <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-4 sm:p-5 space-y-3.5">
                  <div class="flex flex-wrap items-center gap-1.5">
                    {scopeOptions.map((opt) => {
                      const active = filter.scope === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            trackUmamiEvent('Veranstalter: Filter', { bereich: opt.key });
                            setFilter((prev) => ({ ...prev, scope: opt.key }));
                          }}
                          class={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-wcsPink-500 text-white shadow-sm'
                              : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-200 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                          }`}
                        >
                          {opt.label} <span class="opacity-75">({opt.count})</span>
                        </button>
                      );
                    })}
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
                    <div class="sm:col-span-3">
                      <select
                        id="organizer-radius-filter"
                        aria-label="Umkreis ab Hannover"
                        value={filter.maxRadius === null ? '' : String(filter.maxRadius)}
                        onChange={(e) => {
                          const raw = (e.target as HTMLSelectElement).value;
                          setFilter((prev) => ({
                            ...prev,
                            maxRadius: raw === '' ? null : Number(raw),
                          }));
                        }}
                        class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
                      >
                        <option value="">Alle Entfernungen (bis 175 km)</option>
                        {ORGANIZER_RADIUS_OPTIONS.map((km) => (
                          <option key={km} value={String(km)}>
                            {km === 0 ? 'Nur Hannover (0 km)' : `Bis ${km} km ab Hannover`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div class="sm:col-span-3">
                      <select
                        id="organizer-sort-filter"
                        aria-label="Sortierung"
                        value={filter.sortBy}
                        onChange={(e) =>
                          setFilter((prev) => ({
                            ...prev,
                            sortBy: (e.target as HTMLSelectElement).value as OrganizerSortOption,
                          }))
                        }
                        class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
                      >
                        <option value="konditionen">Konditionen zuerst</option>
                        <option value="distance">Nähe zu Hannover</option>
                        <option value="events">Meiste Angebote</option>
                        <option value="name">Name (A–Z)</option>
                      </select>
                    </div>

                    <div class="sm:col-span-4">
                      <input
                        type="search"
                        id="organizer-search-filter"
                        value={filter.search}
                        onInput={(e) =>
                          setFilter((prev) => ({
                            ...prev,
                            search: (e.target as HTMLInputElement).value,
                          }))
                        }
                        placeholder="Nach Verein, Tanzschule, Ort oder Konditionen suchen..."
                        class="w-full px-3.5 py-2 rounded-xl text-xs font-medium bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 placeholder-wcsNavy-500/70 dark:placeholder-slate-400 focus:outline-none focus:border-wcsPink-500"
                      />
                    </div>

                    <div class="sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => setFilter(DEFAULT_ORGANIZER_FILTER)}
                        class="w-full px-3 py-2 rounded-xl text-xs font-bold bg-wcsNavy-150/80 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 transition-colors cursor-pointer"
                      >
                        Zurücksetzen
                      </button>
                    </div>
                  </div>
                </div>

                {/* Ergebnisliste */}
                {filteredOrganizers.length === 0 ? (
                  <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center space-y-3">
                    <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                      Keine passenden Veranstalter für diese Filterauswahl gefunden.
                    </p>
                    <button
                      type="button"
                      onClick={() => setFilter(DEFAULT_ORGANIZER_FILTER)}
                      class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white cursor-pointer"
                    >
                      Filter zurücksetzen
                    </button>
                  </div>
                ) : (
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredOrganizers.map((org) => (
                      <OrganizerCard
                        key={org.slug}
                        organizer={org}
                        highlighted={highlightedSlug === org.slug}
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      <Footer isSubpage />

      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
