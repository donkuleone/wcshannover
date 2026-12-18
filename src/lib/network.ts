export type NetworkSectionId = 'wcs-portale' | 'region-swing' | 'hannover-region';

export interface NetworkSectionMeta {
  readonly id: NetworkSectionId;
  readonly title: string;
  readonly subtitle: string;
}

export interface NetworkLinkItem {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly displayHost: string;
  readonly section: NetworkSectionId;
  readonly scopeLabel: string;
  readonly description: string;
  readonly topics: readonly string[];
}

export interface NetworkSectionGroup {
  readonly section: NetworkSectionMeta;
  readonly items: readonly NetworkLinkItem[];
}

export const NETWORK_SECTIONS: readonly NetworkSectionMeta[] = [
  {
    id: 'wcs-portale',
    title: 'Überregionale WCS-Communities & Portale',
    subtitle:
      'Befreundete West-Coast-Swing-Communities, deutschsprachige Wissensseiten und Informationsquellen.',
  },
  {
    id: 'region-swing',
    title: 'Swing & Tanzszene in Hannover & Region',
    subtitle:
      'Befreundete Swing-Communities und verwandte Tanzszenen direkt vor der Haustür.',
  },
  {
    id: 'hannover-region',
    title: 'Hannover & Region',
    subtitle: 'Regionale Stadt-, Kultur- und Freizeitportale für Hannover und das Umland.',
  },
] as const;

export const NETWORK_LINKS: readonly NetworkLinkItem[] = [
  {
    id: 'west-coast-swing-net',
    name: 'West-Coast-Swing.Net',
    url: 'https://www.west-coast-swing.net/',
    displayHost: 'west-coast-swing.net',
    section: 'wcs-portale',
    scopeLabel: 'Überregional',
    description:
      'Umfangreiches deutschsprachiges Wissensportal rund um West Coast Swing – von Grundlagen, Technik, Connection und Musikalität über die Geschichte des Tanzes bis hin zu Musik-Playlists und einer kuratierten Linksammlung für die deutschsprachige und europäische Szene.',
    topics: ['Technik & Grundlagen', 'Musikalität', 'Szene-Links & Playlists'],
  },
  {
    id: 'wcs-hamburg',
    name: 'West Coast Swing Hamburg',
    url: 'https://westcoastswing-hamburg.net/',
    displayHost: 'westcoastswing-hamburg.net',
    section: 'wcs-portale',
    scopeLabel: 'Hamburg & Norden',
    description:
      'Unabhängige Community-Seite für West Coast Swing in Hamburg, Umgebung und Norddeutschland – mit aktuellem Party- und Terminkalender, Übersicht über Kurse und Unterricht, lokalen Gruppen sowie Videos und Link-Tipps rund um die norddeutsche WCS-Szene.',
    topics: ['Termine & Partys', 'Kurse & Unterricht', 'WCS Norddeutschland'],
  },
  {
    id: 'wcs-stuttgart',
    name: 'West Coast Swing Stuttgart',
    url: 'https://wcsstuttgart.dance/',
    displayHost: 'wcsstuttgart.dance',
    section: 'wcs-portale',
    scopeLabel: 'Stuttgart & Region',
    description:
      'Unabhängiges, werbefreies Community-Portal der West-Coast-Swing-Szene in Stuttgart und Umgebung – mit aktuellem Party- und Workshop-Kalender, wöchentlichen Termin-Updates per Newsletter, Tanzschul-Übersicht sowie Infos für Einsteiger:innen und Fortgeschrittene.',
    topics: ['Termine & Partys', 'Community & Newsletter', 'WCS Süddeutschland'],
  },
  {
    id: 'swing-hannover',
    name: 'Swing Hannover',
    url: 'https://www.swing-hannover.de/',
    displayHost: 'swing-hannover.de',
    section: 'region-swing',
    scopeLabel: 'Hannover',
    description:
      'Zentrale Anlaufstelle für die klassische Swing-Tanzszene in und um Hannover rund um Lindy Hop, Charleston, Balboa, Blues, Shag und Boogie – mit Kursen, Workshops, Locations und einem gemeinsamen Party-Kalender (u. a. Swing Tanz Kultur Hannover e. V.).',
    topics: ['Lindy Hop & Charleston', 'Balboa, Blues & Shag', 'Party-Kalender Hannover'],
  },
] as const;

/**
 * Gruppiert Netzwerk-Links in der festen Reihenfolge von NETWORK_SECTIONS
 * und blendet leere Rubriken automatisch aus.
 */
export function groupNetworkLinksBySection(
  links: readonly NetworkLinkItem[] = NETWORK_LINKS,
): NetworkSectionGroup[] {
  return NETWORK_SECTIONS.map((section) => ({
    section,
    items: links.filter((item) => item.section === section.id),
  })).filter((group) => group.items.length > 0);
}
