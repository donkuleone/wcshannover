import type { Locale } from './i18n.ts';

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

const NETWORK_SECTIONS_EN: readonly NetworkSectionMeta[] = [
  {
    id: 'wcs-portale',
    title: 'National WCS Communities & Portals',
    subtitle:
      'Partner West Coast Swing communities, knowledge resources, and scene portals across Germany.',
  },
  {
    id: 'region-swing',
    title: 'Swing & Dance Scene in Hannover & Region',
    subtitle: 'Partner swing communities and related partner-dance scenes right in our neighborhood.',
  },
  {
    id: 'hannover-region',
    title: 'Hannover & Region',
    subtitle: 'Regional city, culture, and leisure portals for Hannover and the surrounding area.',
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

const NETWORK_LINKS_EN_OVERRIDES: Record<
  string,
  Pick<NetworkLinkItem, 'scopeLabel' | 'description' | 'topics'>
> = {
  'west-coast-swing-net': {
    scopeLabel: 'Germany & DACH',
    description:
      'Comprehensive German-language knowledge portal for West Coast Swing – covering fundamentals, technique, connection, musicality, dance history, music playlists, and a curated link directory for the German-speaking and European scene.',
    topics: ['Technique & Basics', 'Musicality', 'Scene Links & Playlists'],
  },
  'wcs-hamburg': {
    scopeLabel: 'Hamburg & North',
    description:
      'Independent community site for West Coast Swing in Hamburg and Northern Germany – featuring an up-to-date social and event calendar, class listings, local groups, videos, and links across the northern WCS scene.',
    topics: ['Events & Socials', 'Classes & Lessons', 'WCS Northern Germany'],
  },
  'wcs-stuttgart': {
    scopeLabel: 'Stuttgart & Region',
    description:
      'Independent, ad-free community portal for the West Coast Swing scene in Stuttgart and the surrounding region – with a social and workshop calendar, weekly newsletter updates, dance school overview, and info for beginners and experienced dancers.',
    topics: ['Events & Socials', 'Community & Newsletter', 'WCS Southern Germany'],
  },
  'swing-hannover': {
    scopeLabel: 'Hannover',
    description:
      'Central hub for the classic swing dance scene in and around Hannover covering Lindy Hop, Charleston, Balboa, Blues, Shag, and Boogie – with classes, workshops, venues, and a shared social calendar (including Swing Tanz Kultur Hannover e. V.).',
    topics: ['Lindy Hop & Charleston', 'Balboa, Blues & Shag', 'Hannover Social Calendar'],
  },
};

/**
 * Gruppiert Netzwerk-Links in der festen Reihenfolge von NETWORK_SECTIONS
 * und blendet leere Rubriken automatisch aus.
 */
export function groupNetworkLinksBySection(
  links: readonly NetworkLinkItem[] = NETWORK_LINKS,
  locale: Locale = 'de',
): NetworkSectionGroup[] {
  const sections = locale === 'en' ? NETWORK_SECTIONS_EN : NETWORK_SECTIONS;
  const localizedLinks =
    locale === 'en'
      ? links.map((item) => {
          const override = NETWORK_LINKS_EN_OVERRIDES[item.id];
          return override ? { ...item, ...override } : item;
        })
      : links;

  return sections
    .map((section) => ({
      section,
      items: localizedLinks.filter((item) => item.section === section.id),
    }))
    .filter((group) => group.items.length > 0);
}
