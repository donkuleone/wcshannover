import { useEffect, useMemo, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  aggregateRegionalOrganizers,
  filterOrganizersByCity,
  getOrganizerCityOptions,
} from '../lib/organizers.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import type { EventsPayload } from '../lib/types.ts';

export function VeranstalterPage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [payload, setPayload] = useState<EventsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [membershipCity, setMembershipCity] = useState<string>('all');
  const [highlightedSlug] = useState<string | null>(() => {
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

  const membershipCityOptions = useMemo(
    () => getOrganizerCityOptions(membershipOrganizers),
    [membershipOrganizers],
  );

  const visibleMembershipOrganizers = useMemo(
    () => filterOrganizersByCity(membershipOrganizers, membershipCity),
    [membershipOrganizers, membershipCity],
  );

  // Anker-Scroll nach dem Laden (#org-<slug>)
  useEffect(() => {
    if (loading || !highlightedSlug || typeof document === 'undefined') return;
    const candidates = document.querySelectorAll<HTMLElement>(
      `[data-org-slug="${highlightedSlug}"]`,
    );
    for (const el of candidates) {
      if (el.offsetParent !== null) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        break;
      }
    }
  }, [loading, highlightedSlug]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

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
                Vereine, Tanzschulen &amp; Konditionen im Überblick
              </h1>
              <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                Sachlicher Vergleich regionaler West-Coast-Swing-Anbieter rund um Hannover &amp;
                Region – mit Mitgliedschafts-Konditionen, Ermäßigungen, Kündigungsfristen und
                offiziellen Quellen.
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
          ) : membershipOrganizers.length === 0 ? (
            <div class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-300">
              Derzeit liegen noch keine hinterlegten Mitgliedschafts-Konditionen vor.
            </div>
          ) : (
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
                  {membershipCity === 'all'
                    ? `${membershipOrganizers.length} Anbieter mit hinterlegten Konditionen`
                    : `${visibleMembershipOrganizers.length} von ${membershipOrganizers.length} Anbietern in ${membershipCity}`}
                </span>
              </div>

              {/* Orts-Filter für den Direktvergleich (Standard: Alle Orte) */}
              {membershipCityOptions.length > 1 && (
                <div class="space-y-2">
                  {/* Mobil (< sm): kompaktes Dropdown */}
                  <div class="sm:hidden">
                    <select
                      id="membership-city-filter"
                      aria-label="Mitgliedschaften nach Ort filtern"
                      value={membershipCity}
                      onChange={(e) => {
                        const nextCity = (e.target as HTMLSelectElement).value;
                        trackUmamiEvent('Veranstalter: Ort-Filter', {
                          ort: nextCity,
                          quelle: 'Dropdown',
                        });
                        setMembershipCity(nextCity);
                      }}
                      class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
                    >
                      <option value="all">Alle Orte ({membershipOrganizers.length})</option>
                      {membershipCityOptions.map((opt) => (
                        <option key={opt.label} value={opt.label}>
                          {opt.label} ({opt.count})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tablet/Desktop (sm+): 1-Klick-Orts-Pills */}
                  <div
                    id="membership-city-pills"
                    role="group"
                    aria-label="Mitgliedschaften nach Ort filtern"
                    class="hidden sm:flex flex-wrap items-center gap-1.5"
                  >
                    <button
                      type="button"
                      data-membership-city="all"
                      aria-pressed={membershipCity === 'all'}
                      onClick={() => {
                        trackUmamiEvent('Veranstalter: Ort-Filter', {
                          ort: 'all',
                          quelle: 'Pill',
                        });
                        setMembershipCity('all');
                      }}
                      class={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        membershipCity === 'all'
                          ? 'bg-wcsPink-500 text-white shadow-sm'
                          : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                      }`}
                    >
                      Alle Orte <span class="opacity-75">({membershipOrganizers.length})</span>
                    </button>
                    {membershipCityOptions.map((opt) => {
                      const active = membershipCity === opt.label;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          data-membership-city={opt.label}
                          aria-pressed={active}
                          onClick={() => {
                            trackUmamiEvent('Veranstalter: Ort-Filter', {
                              ort: opt.label,
                              quelle: 'Pill',
                            });
                            setMembershipCity(opt.label);
                          }}
                          class={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-wcsPink-500 text-white shadow-sm'
                              : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                          }`}
                        >
                          {opt.label} <span class="opacity-75">({opt.count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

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
                    {visibleMembershipOrganizers.map((org) => {
                      const isHighlighted = highlightedSlug === org.slug;
                      return (
                        <tr
                          key={org.slug}
                          data-org-slug={org.slug}
                          class={`scroll-mt-24 transition-colors align-top ${
                            isHighlighted
                              ? 'bg-wcsPink-500/8 dark:bg-wcsPink-500/12'
                              : 'hover:bg-wcsNavy-100/60 dark:hover:bg-wcsNavy-900/40'
                          }`}
                        >
                          <td class="py-3.5 px-4 w-56">
                            {org.website ? (
                              <a
                                href={org.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-organizer-homepage="true"
                                onClick={() =>
                                  trackUmamiEvent('Veranstalter: Website', {
                                    veranstalter: org.name,
                                  })
                                }
                                class="font-extrabold text-sm text-wcsNavy-900 dark:text-white hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors inline-flex items-baseline gap-1"
                              >
                                <span>{org.name}</span>
                                <span
                                  aria-hidden="true"
                                  class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400"
                                >
                                  ↗
                                </span>
                              </a>
                            ) : (
                              <span class="font-extrabold text-sm text-wcsNavy-900 dark:text-white">
                                {org.name}
                              </span>
                            )}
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
                                    onClick={() =>
                                      trackUmamiEvent('Veranstalter: Quelle', {
                                        veranstalter: org.name,
                                        label: src.label,
                                      })
                                    }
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
                              rel="nofollow"
                              onClick={() =>
                                trackUmamiEvent('Veranstalter: Angebote ansehen', {
                                  veranstalter: org.name,
                                  anzahl: org.eventCount,
                                })
                              }
                              class="inline-flex items-center justify-end gap-1 font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline whitespace-nowrap"
                            >
                              {org.eventCount} {org.eventCount === 1 ? 'Angebot' : 'Angebote'} →
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile-Karten für den Direktvergleich (< md) */}
              <div class="md:hidden space-y-3">
                {visibleMembershipOrganizers.map((org) => {
                  const isHighlighted = highlightedSlug === org.slug;
                  return (
                    <div
                      key={org.slug}
                      data-org-slug={org.slug}
                      data-membership-card="true"
                      class={`scroll-mt-24 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border p-3.5 space-y-2 text-xs ${
                        isHighlighted
                          ? 'border-wcsPink-500 ring-2 ring-wcsPink-500/35'
                          : 'border-wcsNavy-200 dark:border-slate-700/80'
                      }`}
                    >
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          {org.website ? (
                            <a
                              href={org.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-organizer-homepage="true"
                              onClick={() =>
                                trackUmamiEvent('Veranstalter: Website', {
                                  veranstalter: org.name,
                                })
                              }
                              class="font-extrabold text-sm text-wcsNavy-900 dark:text-white hover:text-wcsPink-600 dark:hover:text-wcsPink-400 inline-flex items-baseline gap-1"
                            >
                              <span>{org.name}</span>
                              <span
                                aria-hidden="true"
                                class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400"
                              >
                                ↗
                              </span>
                            </a>
                          ) : (
                            <span class="font-extrabold text-sm text-wcsNavy-900 dark:text-white">
                              {org.name}
                            </span>
                          )}
                          {org.regions.length > 0 && (
                            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                              {org.regions.join(', ')}
                            </p>
                          )}
                        </div>
                        <a
                          href={org.eventsUrl}
                          rel="nofollow"
                          onClick={() =>
                            trackUmamiEvent('Veranstalter: Angebote ansehen', {
                              veranstalter: org.name,
                              anzahl: org.eventCount,
                            })
                          }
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
                              onClick={() =>
                                trackUmamiEvent('Veranstalter: Quelle', {
                                  veranstalter: org.name,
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
                  );
                })}
              </div>

              {/* Neutralitäts- & Aktualitätshinweis */}
              <div class="rounded-2xl bg-wcsNavy-150/85 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 border-l-4 border-l-wcsPink-500 px-3.5 sm:px-4 py-3 text-xs text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                <strong class="font-semibold text-wcsNavy-900 dark:text-white">Hinweis:</strong> Die
                Übersicht wird automatisch aus den aktiven regionalen Einträgen erzeugt und stellt
                ausschließlich sachliche Angaben laut öffentlicher Websites, Beitragsordnungen und
                Satzungen dar (ohne Gewähr). Fehlen Konditionen oder hat sich etwas geändert? Melde
                es gerne über{' '}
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
        </div>
      </main>

      <Footer isSubpage />

      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
