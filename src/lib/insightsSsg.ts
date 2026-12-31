/**
 * Static HTML snapshots, Schema.org JSON-LD, and localized SEO metadata for
 * `/insights/` and `/insights/wsdc-progression/` on `sugarpush.dance` (EN/DE/FR/PL).
 *
 * Ensures zero Thin Content without JavaScript and strict metadata budgets
 * (`<title>` 15–70 chars, `<meta name="description">` 45–160 chars).
 */

import type { PublicLocale } from './i18n.ts';
import {
  formatDurationMonths,
  formatDurationYears,
  formatInteger,
  formatIsoDateShort,
  formatYearsDecimal,
  type WsdcProgressionInsights,
} from './wsdcInsights.ts';

import type { WsdcCommunityInsightsPayload } from './wsdcCommunityInsights.ts';

export type InsightsPageKey = 'insights' | 'wsdcProgression' | 'noviceDivision';

export interface InsightsSeoMetaEntry {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogLocale: string;
  ogImage: string;
  imageAlt: string;
  inLanguage: string;
}

export const INSIGHTS_SEO_META: Record<
  InsightsPageKey,
  Record<PublicLocale, InsightsSeoMetaEntry>
> = {
  insights: {
    en: {
      title: 'WCS Data Insights & Community Stories | Sugar Push',
      description:
        'Data-driven stories from the West Coast Swing community: WSDC progression benchmarks, pandemic dip analysis, and transparent methodology.',
      ogTitle: 'WCS Data Insights & Community Stories | Sugar Push',
      ogDescription:
        'Data-driven stories from the West Coast Swing community: WSDC progression benchmarks, pandemic dip analysis, and transparent methodology.',
      ogLocale: 'en_US',
      ogImage: 'https://sugarpush.dance/og/insights.png',
      imageAlt: 'WCS Data Insights & Community Stories – Sugar Push',
      inLanguage: 'en-GB',
    },
    de: {
      title: 'WCS Daten-Insights & Community-Analysen | Sugar Push',
      description:
        'Datenbasierte Geschichten aus der West Coast Swing Community: WSDC-Aufstiegsanalysen, Corona-Knick und transparente Methodik.',
      ogTitle: 'WCS Daten-Insights & Community-Analysen | Sugar Push',
      ogDescription:
        'Datenbasierte Geschichten aus der West Coast Swing Community: WSDC-Aufstiegsanalysen, Corona-Knick und transparente Methodik.',
      ogLocale: 'de_DE',
      ogImage: 'https://sugarpush.dance/og/insights.png',
      imageAlt: 'WCS Daten-Insights & Community-Analysen – Sugar Push',
      inLanguage: 'de-DE',
    },
    fr: {
      title: 'Insights & Analyses West Coast Swing | Sugar Push',
      description:
        'Analyses chiffrées de la communauté West Coast Swing : progression WSDC des Pros, impact de la pandémie et méthodologie transparente.',
      ogTitle: 'Insights & Analyses West Coast Swing | Sugar Push',
      ogDescription:
        'Analyses chiffrées de la communauté West Coast Swing : progression WSDC des Pros, impact de la pandémie et méthodologie transparente.',
      ogLocale: 'fr_FR',
      ogImage: 'https://sugarpush.dance/og/insights.png',
      imageAlt: 'Insights & Analyses West Coast Swing – Sugar Push',
      inLanguage: 'fr-FR',
    },
    pl: {
      title: 'Analizy i dane West Coast Swing | Sugar Push',
      description:
        'Historie oparte na danych społeczności West Coast Swing: tempo awansu WSDC wśród Prosów, wpływ pandemii i przejrzysta metodologia.',
      ogTitle: 'Analizy i dane West Coast Swing | Sugar Push',
      ogDescription:
        'Historie oparte na danych społeczności West Coast Swing: tempo awansu WSDC wśród Prosów, wpływ pandemii i przejrzysta metodologia.',
      ogLocale: 'pl_PL',
      ogImage: 'https://sugarpush.dance/og/insights.png',
      imageAlt: 'Analizy i dane West Coast Swing – Sugar Push',
      inLanguage: 'pl-PL',
    },
  },
  wsdcProgression: {
    en: {
      title: 'How Long Does It Take WCS Pros to Reach All-Star? | Sugar Push',
      description:
        'Data analysis of 217+ touring West Coast Swing Pros: median years and scoring finals from Novice to Advanced, All-Star, and Champion.',
      ogTitle: 'How Long Does It Take WCS Pros to Reach All-Star? | Sugar Push',
      ogDescription:
        'Data analysis of 217+ touring West Coast Swing Pros: median years and scoring finals from Novice to Advanced, All-Star, and Champion.',
      ogLocale: 'en_US',
      ogImage: 'https://sugarpush.dance/og/wsdc-progression.png',
      imageAlt: 'How Long Does It Take WCS Pros to Reach All-Star? – Sugar Push',
      inLanguage: 'en-GB',
    },
    de: {
      title: 'Wie lange brauchen WCS-Pros bis All-Star? | Sugar Push',
      description:
        'Datenanalyse von 217+ internationalen WCS-Pros: Median-Dauer und punktende Finals von Novice bis Advanced, All-Star und Champion.',
      ogTitle: 'Wie lange brauchen WCS-Pros bis All-Star? | Sugar Push',
      ogDescription:
        'Datenanalyse von 217+ internationalen WCS-Pros: Median-Dauer und punktende Finals von Novice bis Advanced, All-Star und Champion.',
      ogLocale: 'de_DE',
      ogImage: 'https://sugarpush.dance/og/wsdc-progression.png',
      imageAlt: 'Wie lange brauchen WCS-Pros bis All-Star? – Sugar Push',
      inLanguage: 'de-DE',
    },
    fr: {
      title: 'Combien de temps faut-il pour devenir All-Star ? | Sugar Push',
      description:
        'Analyse de 217+ Pros West Coast Swing : durée médiane et finales primées de Novice à Advanced, All-Star et Champion.',
      ogTitle: 'Combien de temps faut-il pour devenir All-Star ? | Sugar Push',
      ogDescription:
        'Analyse de 217+ Pros West Coast Swing : durée médiane et finales primées de Novice à Advanced, All-Star et Champion.',
      ogLocale: 'fr_FR',
      ogImage: 'https://sugarpush.dance/og/wsdc-progression.png',
      imageAlt: 'Combien de temps faut-il pour devenir All-Star ? – Sugar Push',
      inLanguage: 'fr-FR',
    },
    pl: {
      title: 'Ile zajmuje Prosom WCS droga do All-Star? | Sugar Push',
      description:
        'Analiza 217+ Prosów West Coast Swing: mediana lat i punktowanych finałów od Novice do Advanced, All-Star i Champion.',
      ogTitle: 'Ile zajmuje Prosom WCS droga do All-Star? | Sugar Push',
      ogDescription:
        'Analiza 217+ Prosów West Coast Swing: mediana lat i punktowanych finałów od Novice do Advanced, All-Star i Champion.',
      ogLocale: 'pl_PL',
      ogImage: 'https://sugarpush.dance/og/wsdc-progression.png',
      imageAlt: 'Ile zajmuje Prosom WCS droga do All-Star? – Sugar Push',
      inLanguage: 'pl-PL',
    },
  },
  noviceDivision: {
    en: {
      title: 'Novice Hell: How Long Does Novice Really Take? | Sugar Push',
      description:
        'Analysis of all 28,476 WSDC dancers: 64% in Novice, 16-month median to Intermediate, Leader vs. Follower, and the 2015–2019 Novice class.',
      ogTitle: 'Novice Hell: How Long Does Novice Really Take? | Sugar Push',
      ogDescription:
        'Analysis of all 28,476 WSDC dancers: 64% in Novice, 16-month median to Intermediate, Leader vs. Follower, and the 2015–2019 Novice class.',
      ogLocale: 'en_US',
      ogImage: 'https://sugarpush.dance/og/novice-division.png',
      imageAlt: 'Novice Hell: How Long Does Novice Really Take? – Sugar Push',
      inLanguage: 'en-GB',
    },
    de: {
      title: 'Novice Hell: Wie lange dauert Novice wirklich? | Sugar Push',
      description:
        'Datenanalyse aller 28.476 WSDC-Tänzer:innen: 64 % in Novice, 16 Monate Median bis Intermediate, Leader vs. Follower und Jahrgang 2015–2019.',
      ogTitle: 'Novice Hell: Wie lange dauert Novice wirklich? | Sugar Push',
      ogDescription:
        'Datenanalyse aller 28.476 WSDC-Tänzer:innen: 64 % in Novice, 16 Monate Median bis Intermediate, Leader vs. Follower und Jahrgang 2015–2019.',
      ogLocale: 'de_DE',
      ogImage: 'https://sugarpush.dance/og/novice-division.png',
      imageAlt: 'Novice Hell: Wie lange dauert Novice wirklich? – Sugar Push',
      inLanguage: 'de-DE',
    },
    fr: {
      title: 'Novice Hell : combien de temps dure Novice ? | Sugar Push',
      description:
        'Analyse de 28 476 danseurs WSDC : 64 % en Novice, médiane de 16 mois vers Intermediate, Leader vs. Follower et promotion 2015–2019.',
      ogTitle: 'Novice Hell : combien de temps dure Novice ? | Sugar Push',
      ogDescription:
        'Analyse de 28 476 danseurs WSDC : 64 % en Novice, médiane de 16 mois vers Intermediate, Leader vs. Follower et promotion 2015–2019.',
      ogLocale: 'fr_FR',
      ogImage: 'https://sugarpush.dance/og/novice-division.png',
      imageAlt: 'Novice Hell : combien de temps dure Novice ? – Sugar Push',
      inLanguage: 'fr-FR',
    },
    pl: {
      title: 'Novice Hell: ile naprawdę trwa Novice? | Sugar Push',
      description:
        'Analiza 28 476 tancerzy WSDC: 64% w Novice, mediana 16 miesięcy do Intermediate, Leader vs. Follower i rocznik 2015–2019.',
      ogTitle: 'Novice Hell: ile naprawdę trwa Novice? | Sugar Push',
      ogDescription:
        'Analiza 28 476 tancerzy WSDC: 64% w Novice, mediana 16 miesięcy do Intermediate, Leader vs. Follower i rocznik 2015–2019.',
      ogLocale: 'pl_PL',
      ogImage: 'https://sugarpush.dance/og/novice-division.png',
      imageAlt: 'Novice Hell: ile naprawdę trwa Novice? – Sugar Push',
      inLanguage: 'pl-PL',
    },
  },
};

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInsightsPaths(locale: PublicLocale) {
  const prefix = locale === 'en' ? '' : `/${locale}`;
  return {
    home: locale === 'en' ? '/' : `/${locale}/`,
    insights: `${prefix}/insights/`,
    story: `${prefix}/insights/wsdc-progression/`,
    noviceStory: `${prefix}/insights/novice-division/`,
    pros: `${prefix}/pros/`,
    wsdc: `${prefix}/wsdc/`,
    worldMap:
      locale === 'de'
        ? '/de/weltkarte/'
        : locale === 'fr'
          ? '/fr/carte-du-monde/'
          : locale === 'pl'
            ? '/pl/mapa-swiata/'
            : '/world-map/',
  };
}

const DIV_LABELS: Record<'NEW' | 'NOV' | 'INT' | 'ADV' | 'ALS' | 'CHMP', string> = {
  NEW: 'Newcomer',
  NOV: 'Novice',
  INT: 'Intermediate',
  ADV: 'Advanced',
  ALS: 'All-Star',
  CHMP: 'Champion',
};

export function buildInsightsHubStaticHtml(
  insights: WsdcProgressionInsights,
  locale: PublicLocale,
): string {
  const paths = getInsightsPaths(locale);
  const adv = insights.milestones.find((m) => m.target === 'ADV');
  const als = insights.milestones.find((m) => m.target === 'ALS');
  const chmp = insights.milestones.find((m) => m.target === 'CHMP');
  const advYrs = adv ? formatDurationYears(adv.medianMonths, locale) : '';
  const alsYrs = als ? formatDurationYears(als.medianMonths, locale) : '';
  const chmpYrs = chmp ? formatDurationYears(chmp.medianMonths, locale) : '';
  const prosCount = formatInteger(insights.totalPros, locale);
  const finalsCount = formatInteger(insights.totalScoringFinals, locale);

  if (locale === 'de') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Breadcrumb"><a href="${paths.home}">Startseite</a> / <span>Daten-Insights</span></nav>
    <header>
      <h1>WCS Daten-Insights &amp; Community-Analysen</h1>
      <p>Ruhige, ehrliche Geschichten aus den Daten, die wir rund um West Coast Swing sammeln – transparent aufbereitet, ohne Hype und ohne Werbedruck. Jede Analyse stützt sich vollständig auf offene Community- und Registry-Daten mit nachvollziehbarer Methodik.</p>
    </header>
    <section>
      <h2><a href="${paths.story}">Data Story #1: Wie lange brauchen WCS-Pros bis All-Star?</a></h2>
      <p>Auswertung von ${prosCount} internationalen Pros und ${finalsCount} punktenden WSDC-Finals: Im Median dauert der Weg vom ersten WSDC-Punkt bis Advanced ${advYrs}, bis All-Star ${alsYrs} und bis Champion ${chmpYrs}. Inklusive Stufe-zu-Stufe-Dauer, Corona-Knick 2020–2021, Regeländerung 2023 (45 auf 60 Advanced-Punkte), Vergleich von Leader und Follower sowie ehrlicher Einordnung des Survivorship Bias.</p>
      <p><a href="${paths.story}">Zur Daten-Story →</a></p>
    </section>
    <section>
      <h2><a href="${paths.noviceStory}">Data Story #2: Novice Hell: Wie lange dauert Novice wirklich?</a></h2>
      <p>Auswertung aller 28.476 registrierten WSDC-Tänzer:innen: 64,2 % stehen in Novice, jeder Zweite braucht 16 Monate und 5 Punkte-Finals bis Intermediate — auf den Monat gleich für Leader und Follower. Inklusive reifem Jahrgang 2015–2019 und Frequenz-Effekt.</p>
      <p><a href="${paths.noviceStory}">Zur Novice-Hell-Analyse →</a></p>
    </section>
    <section>
      <h2>Geplante weitere Daten-Stories</h2>
      <ul>
        <li><strong>Globale WCS-Saison &amp; Weltkarte:</strong> Wann und wo sich WSDC-Festivals und Pro-Workshops über das Jahr bündeln.</li>
        <li><strong>Dual-Role-Pros im West Coast Swing:</strong> Wie viele internationale Pros in beiden Rollen offizielle WSDC-Punkte sammeln.</li>
        <li><strong>Über WSDC hinaus – Lokale Floors &amp; Socials:</strong> Ein ruhiger Blick auf die Balance zwischen Turnierkalender und lokaler Tanzszene.</li>
      </ul>
    </section>
    <section>
      <h2>Weiterstöbern</h2>
      <p><a href="${paths.pros}">Pro- &amp; Trainer-Radar</a> · <a href="${paths.wsdc}">WSDC-Jahresübersicht</a> · <a href="${paths.worldMap}">WCS-Weltkarte</a></p>
    </section>
  </main>`;
  }

  if (locale === 'fr') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Fil d'Ariane"><a href="${paths.home}">Accueil</a> / <span>Insights</span></nav>
    <header>
      <h1>Insights &amp; Analyses West Coast Swing</h1>
      <p>Des histoires calmes et transparentes tirées des données que nous rassemblons sur la communauté West Coast Swing — sans sensationnalisme ni discours publicitaire, avec une méthodologie claire et vérifiable à partir de sources ouvertes.</p>
    </header>
    <section>
      <h2><a href="${paths.story}">Data Story #1 : Combien de temps faut-il aux Pros WCS pour devenir All-Star ?</a></h2>
      <p>Analyse de ${prosCount} Pros internationaux et ${finalsCount} finales WSDC primées : en médiane, il faut ${advYrs} pour atteindre Advanced, ${alsYrs} pour All-Star et ${chmpYrs} pour Champion. Inclut les paliers division par division, le creux pandémique 2020–2021, le changement de règle 2023 (45 à 60 points Advanced) et la comparaison Leader / Follower.</p>
      <p><a href="${paths.story}">Découvrir l'analyse →</a></p>
    </section>
    <section>
      <h2><a href="${paths.noviceStory}">Data Story #2 : Novice Hell : combien de temps dure Novice ?</a></h2>
      <p>Analyse des 28 476 danseurs inscrits au registre WSDC : 64,2 % sont en Novice, et le passage vers Intermediate prend 16 mois et 5 finales primées en médiane — identique pour Leaders et Followers.</p>
      <p><a href="${paths.noviceStory}">Découvrir l'analyse Novice Hell →</a></p>
    </section>
    <section>
      <h2>Prochaines histoires de données</h2>
      <ul>
        <li><strong>Saisons mondiales &amp; carte du monde :</strong> quand et où se concentrent les festivals WSDC toute l'année.</li>
        <li><strong>Pros en double rôle :</strong> quelle part des Pros internationaux cumule des points WSDC en Leader et en Follower.</li>
        <li><strong>Au-delà du WSDC :</strong> regarder la place des soirées sociales locales face aux grands week-ends.</li>
      </ul>
    </section>
    <section>
      <h2>Explorer plus loin</h2>
      <p><a href="${paths.pros}">Radar Pros &amp; Enseignants</a> · <a href="${paths.wsdc}">Festivals WSDC</a> · <a href="${paths.worldMap}">Carte mondiale WCS</a></p>
    </section>
  </main>`;
  }

  if (locale === 'pl') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Okruchy"><a href="${paths.home}">Strona główna</a> / <span>Analizy</span></nav>
    <header>
      <h1>Analizy i dane West Coast Swing</h1>
      <p>Spokojne, uczciwe historie oparte na danych, które zbieramy o społeczności West Coast Swing — bez przesady i bez reklamowego tonu. Każda analiza wykorzystuje otwarte rejestry oraz jasno opisaną, przejrzystą metodologię.</p>
    </header>
    <section>
      <h2><a href="${paths.story}">Data Story #1: Ile zajmuje Prosom WCS droga do All-Star?</a></h2>
      <p>Analiza ${prosCount} międzynarodowych Prosów i ${finalsCount} punktowanych finałów WSDC: mediana czasu od pierwszego punktu do Advanced to ${advYrs}, do All-Star ${alsYrs}, a do Champion ${chmpYrs}. Obejmuje tempo awansu między poziomami, spadek w latach 2020–2021, zmianę zasad 2023 (z 45 na 60 punktów Advanced) oraz porównanie Leader i Follower.</p>
      <p><a href="${paths.story}">Zobacz całą analizę →</a></p>
    </section>
    <section>
      <h2><a href="${paths.noviceStory}">Data Story #2: Novice Hell: ile naprawdę trwa Novice?</a></h2>
      <p>Analiza wszystkich 28 476 tancerzy WSDC: 64,2% jest w Novice, a mediana drogi do Intermediate wynosi 16 miesięcy i 5 punktowanych finałów — tyle samo dla Leaderów i Followerów.</p>
      <p><a href="${paths.noviceStory}">Zobacz analizę Novice Hell →</a></p>
    </section>
    <section>
      <h2>Kolejne historie z danych</h2>
      <ul>
        <li><strong>Globalne sezony i mapa świata:</strong> kiedy i gdzie kumulują się festiwale WSDC w ciągu roku.</li>
        <li><strong>Prosi w dwóch rolach:</strong> ilu Prosów zdobywa punkty WSDC zarówno jako Leader, jak i Follower.</li>
        <li><strong>Poza WSDC — lokalne parkiety:</strong> spojrzenie na równowagę między festiwalami a lokalnymi socialami.</li>
      </ul>
    </section>
    <section>
      <h2>Odkryj więcej</h2>
      <p><a href="${paths.pros}">Radar Pro i instruktorów</a> · <a href="${paths.wsdc}">Festiwale WSDC</a> · <a href="${paths.worldMap}">Mapa świata WCS</a></p>
    </section>
  </main>`;
  }

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Breadcrumb"><a href="${paths.home}">Home</a> / <span>Insights</span></nav>
    <header>
      <h1>WCS Data Insights &amp; Community Stories</h1>
      <p>Calm, honest stories drawn from the data we collect across the West Coast Swing community — transparent methodology, zero hype, and no sales pitch. Every story runs directly on open registry and community datasets so anyone can read, question, and share the numbers.</p>
    </header>
    <section>
      <h2><a href="${paths.story}">Data Story #1: How Long Does It Take WCS Pros to Reach All-Star?</a></h2>
      <p>An analysis of ${prosCount} international touring Pros and ${finalsCount} scoring WSDC finals: from first WSDC point, the median path takes ${advYrs} to Advanced, ${alsYrs} to All-Star, and ${chmpYrs} to Champion. Includes step-by-step division transitions, the 2020–2021 pandemic dip, the 2023 rule change from 45 to 60 Advanced points, Leader vs. Follower parity, and an honest discussion of survivorship bias.</p>
      <p><a href="${paths.story}">Explore the Data Story →</a></p>
    </section>
    <section>
      <h2><a href="${paths.noviceStory}">Data Story #2: Novice Hell: How Long Does Novice Really Take?</a></h2>
      <p>Full-registry analysis of all 28,476 WSDC dancers: 64.2% sit in Novice, and moving up to Intermediate takes a median of 16 months and 5 scoring finals — identical for Leaders and Followers. Includes the 2015–2019 Novice class and frequency effect.</p>
      <p><a href="${paths.noviceStory}">Explore Novice Hell →</a></p>
    </section>
    <section>
      <h2>Upcoming Data Stories</h2>
      <ul>
        <li><strong>Global Seasons &amp; World Map:</strong> When and where West Coast Swing festivals peak across the calendar year.</li>
        <li><strong>Dual-Role Pros in West Coast Swing:</strong> How many touring Pros earn official WSDC points in both Leader and Follower roles.</li>
        <li><strong>Beyond WSDC — Local Floors &amp; Socials:</strong> Comparing the weekly local dance floor rhythm with international festival weekends.</li>
      </ul>
    </section>
    <section>
      <h2>Explore Further</h2>
      <p><a href="${paths.pros}">Pro &amp; Teacher Radar</a> · <a href="${paths.wsdc}">WSDC Festivals Overview</a> · <a href="${paths.worldMap}">WCS World Map</a></p>
    </section>
  </main>`;
}

export function buildWsdcProgressionStaticHtml(
  insights: WsdcProgressionInsights,
  locale: PublicLocale,
): string {
  const paths = getInsightsPaths(locale);
  const prosCount = formatInteger(insights.totalPros, locale);
  const eventsCount = formatInteger(insights.totalEvents, locale);
  const finalsCount = formatInteger(insights.totalScoringFinals, locale);
  const updatedDate = formatIsoDateShort(insights.generatedAt, locale);

  const milestoneRows = insights.milestones
    .map(
      (m) => `          <tr>
            <td>${escapeHtml(DIV_LABELS[m.target])}</td>
            <td>${m.n}</td>
            <td>${escapeHtml(formatDurationYears(m.medianMonths, locale))}</td>
            <td>${escapeHtml(formatYearsDecimal(m.q25Months, locale))}–${escapeHtml(formatYearsDecimal(m.q75Months, locale))}</td>
            <td>${escapeHtml(formatDurationYears(m.meanMonths, locale))}</td>
            <td>${m.medianFinalsBefore}</td>
          </tr>`,
    )
    .join('\n');

  const stepItems = insights.steps
    .map(
      (s) =>
        `        <li><strong>${escapeHtml(DIV_LABELS[s.from])} → ${escapeHtml(DIV_LABELS[s.to])}:</strong> ${escapeHtml(formatDurationMonths(s.medianMonths, locale))} (IQR ${escapeHtml(String(Math.round(s.q25Months)))}–${escapeHtml(String(Math.round(s.q75Months)))}, n = ${s.n})</li>`,
    )
    .join('\n');

  const preCovid = formatDurationYears(insights.covidImpact.preCovid.medianMonths, locale);
  const spanCovid = formatDurationYears(insights.covidImpact.spannedCovid.medianMonths, locale);
  const deltaCovid = formatDurationYears(insights.covidImpact.deltaMonths, locale);
  const advL = formatDurationYears(insights.roleComparison.adv.leader.medianMonths, locale);
  const advF = formatDurationYears(insights.roleComparison.adv.follower.medianMonths, locale);
  const alsL = formatDurationYears(insights.roleComparison.als.leader.medianMonths, locale);
  const alsF = formatDurationYears(insights.roleComparison.als.follower.medianMonths, locale);
  const drop20 = insights.pandemicDrop2020Pct;
  const drop21 = insights.pandemicDrop2021Pct;
  const dualPct =
    locale === 'en'
      ? insights.dualRole.pctWithSecondaryPoints.toFixed(1)
      : insights.dualRole.pctWithSecondaryPoints.toFixed(1).replace('.', ',');
  const dualAdvPct =
    locale === 'en'
      ? insights.dualRole.pctSecondaryAdvPlus.toFixed(1)
      : insights.dualRole.pctSecondaryAdvPlus.toFixed(1).replace('.', ',');

  if (locale === 'de') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Breadcrumb"><a href="${paths.home}">Startseite</a> / <a href="${paths.insights}">Daten-Insights</a> / <span>WSDC-Aufstiegsanalyse</span></nav>
    <header>
      <h1>Wie lange brauchen WCS-Pros bis All-Star?</h1>
      <p>Eine ruhige Datenanalyse auf Basis von ${prosCount} internationalen West Coast Swing Pros, ${finalsCount} punktenden Jack-&amp;-Jill-Finals und ${eventsCount} WSDC-Events (Stand: ${escapeHtml(updatedDate)}). Wichtig vorab: Diese Auswertung zeigt eine aktive Pro-Kohorte — nicht den durchschnittlichen Hobby-Tänzer.</p>
    </header>
    <section id="milestones">
      <h2>Vom ersten WSDC-Punkt bis Champion</h2>
      <p>Da einzelne Karrieren sehr schnell und andere über mehr als zehn Jahre verlaufen, ist der Median aussagekräftiger als der reine Mittelwert. Die Spanne (IQR, 25.–75. Perzentil) bildet die mittleren 50 Prozent der Pros ab.</p>
      <table>
        <thead>
          <tr><th>Meilenstein</th><th>n</th><th>Median</th><th>Typische Spanne (IQR)</th><th>Mittelwert</th><th>Finals davor</th></tr>
        </thead>
        <tbody>
${milestoneRows}
        </tbody>
      </table>
    </section>
    <section id="step-by-step">
      <h2>Stufe für Stufe zwischen den Divisions</h2>
      <ul>
${stepItems}
      </ul>
    </section>
    <section id="covid-impact">
      <h2>Der Corona-Knick (2020–2021) und das Comeback</h2>
      <p>In den Jahren 2020 (${drop20} %) und 2021 (${drop21} %) brachen die punktenden Finals gegenüber 2019 dramatisch ein, bevor die Szene ab 2023 neue Höchstwerte erreichte (${insights.peakYear.year}: ${formatInteger(insights.peakYear.finals, locale)} Finals). Bei Pros, die All-Star noch bis März 2020 erreichten, lag der Median bei ${preCovid} (n = ${insights.covidImpact.preCovid.n}). Bei Zeitfenstern, die durch die Pandemie liefen, sprang der Median auf ${spanCovid} (n = ${insights.covidImpact.spannedCovid.n}, rund +${deltaCovid}).</p>
    </section>
    <section id="roles-and-rules">
      <h2>Leader vs. Follower, Regeländerung 2023 &amp; Dual-Role-Pros</h2>
      <p><strong>Leader vs. Follower:</strong> Nahezu gleichauf — Advanced im Median ${advL} vs. ${advF}, All-Star im Median ${alsL} vs. ${alsF}.</p>
      <p><strong>WSDC-Regeländerung 2023:</strong> Die Aufstiegsschwelle von Advanced zu All-Star stieg von 45/60 auf 60/90 Punkte (ohne 36-Monats-Fenster, mit 2023 als Übergangsjahr). Bis 2023 (inkl. Übergangsjahr) lagen Pros beim ersten All-Star-Punkt im Median bei ${insights.ruleChange2023.pre2024.medianPts} Advanced-Punkten (n = ${insights.ruleChange2023.pre2024.n}), ab 2024 bei ${insights.ruleChange2023.post2024.medianPts} Punkten (n = ${insights.ruleChange2023.post2024.n}).</p>
      <p><strong>Dual-Role-Pros:</strong> ${dualPct} % (${insights.dualRole.withSecondaryPoints} von ${prosCount}) haben eigene WSDC-Punkte in ihrer Nebenrolle, ${dualAdvPct} % (${insights.dualRole.secondaryAdvPlus}) sogar auf Niveau Advanced oder höher.</p>
    </section>
    <section id="methodology">
      <h2>Methodik &amp; ehrliche Einordnung</h2>
      <ul>
        <li><strong>Pro-Kohorte ≠ Durchschnittstänzer:in:</strong> Unsere Stichprobe enthält Champions (${insights.byHighestDivision.CHMP}), All-Stars (${insights.byHighestDivision.ALS}) und Advanced-Pros (${insights.byHighestDivision.ADV}) — das ist ein klassischer Survivorship und Selection Bias.</li>
        <li><strong>Erster WSDC-Punkt ≠ erster Tanztag:</strong> Unterricht und punktelose Prelims vor dem ersten Finale tauchen in der Registry nicht auf.</li>
        <li><strong>Saubere Bereinigung:</strong> Ausgeschlossen wurden ${insights.leftCensoredExcluded} Left-Censoring-Fälle (Einstieg erst ab Intermediate oder höher), ${insights.legacyChmpBeforeAlsExcluded} historische Legenden mit Champion-/Invitational-Punkten vor dem ersten All-Star-Punkt sowie Starts vor 2008 bei den oberen Stufen.</li>
        <li><strong>Quelle:</strong> Offizielle WSDC Points Registry, statisch exportiert ohne Live-Datenbankabfragen.</li>
      </ul>
      <p><a href="${paths.pros}">Alle Pro-Profile ansehen</a> · <a href="${paths.wsdc}">WSDC-Festivals entdecken</a> · <a href="${paths.insights}">Alle Daten-Insights</a></p>
    </section>
  </main>`;
  }

  if (locale === 'fr') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Fil d'Ariane"><a href="${paths.home}">Accueil</a> / <a href="${paths.insights}">Insights</a> / <span>Progression WSDC</span></nav>
    <header>
      <h1>Combien de temps faut-il aux Pros WCS pour devenir All-Star ?</h1>
      <p>Une analyse chiffrée et transparente basée sur ${prosCount} Pros internationaux de West Coast Swing, ${finalsCount} finales Jack &amp; Jill primées et ${eventsCount} événements WSDC (données au ${escapeHtml(updatedDate)}). À garder en tête : cette cohorte représente des Pros actifs, pas le danseur amateur moyen.</p>
    </header>
    <section id="milestones">
      <h2>Du premier point WSDC à Champion</h2>
      <p>Parce que certains parcours sont très rapides et d'autres s'étendent sur plus de dix ans, la médiane est plus fiable que la moyenne. L'écart interquartile (IQR, 25e–75e percentile) montre les 50 % centraux de la cohorte.</p>
      <table>
        <thead>
          <tr><th>Palier</th><th>n</th><th>Médiane</th><th>Plage typique (IQR)</th><th>Moyenne</th><th>Finales avant</th></tr>
        </thead>
        <tbody>
${milestoneRows}
        </tbody>
      </table>
    </section>
    <section id="step-by-step">
      <h2>Palier par palier entre les divisions</h2>
      <ul>
${stepItems}
      </ul>
    </section>
    <section id="covid-impact">
      <h2>Le creux pandémique (2020–2021) et le rebond</h2>
      <p>En 2020 (${drop20} %) et 2021 (${drop21} %), les finales primées ont fortement chuté par rapport à 2019 avant un rebond record (${insights.peakYear.year} : ${formatInteger(insights.peakYear.finals, locale)} finales). Les Pros devenus All-Star avant mars 2020 ont mis en médiane ${preCovid} (n = ${insights.covidImpact.preCovid.n}), contre ${spanCovid} pour ceux ayant traversé la pandémie (n = ${insights.covidImpact.spannedCovid.n}, soit environ +${deltaCovid}).</p>
    </section>
    <section id="roles-and-rules">
      <h2>Leader vs Follower, règle 2023 &amp; double rôle</h2>
      <p><strong>Leader vs Follower :</strong> Quasi identique — Advanced en médiane ${advL} contre ${advF}, All-Star ${alsL} contre ${alsF}.</p>
      <p><strong>Règle WSDC 2023 :</strong> Le seuil de passage Advanced vers All-Star est passé de 45/60 à 60/90 points (sans fenêtre de 36 mois, avec 2023 comme année de transition). Jusqu’en 2023 (année de transition incluse), la médiane était de ${insights.ruleChange2023.pre2024.medianPts} points Advanced (n = ${insights.ruleChange2023.pre2024.n}) ; dès 2024, elle atteint ${insights.ruleChange2023.post2024.medianPts} points (n = ${insights.ruleChange2023.post2024.n}).</p>
      <p><strong>Pros en double rôle :</strong> ${dualPct} % (${insights.dualRole.withSecondaryPoints} sur ${prosCount}) ont des points WSDC dans leur rôle secondaire, dont ${dualAdvPct} % (${insights.dualRole.secondaryAdvPlus}) en Advanced ou plus.</p>
    </section>
    <section id="methodology">
      <h2>Méthodologie &amp; contexte</h2>
      <ul>
        <li><strong>Cohorte Pro ≠ danseur moyen :</strong> Champions (${insights.byHighestDivision.CHMP}), All-Stars (${insights.byHighestDivision.ALS}) et Advanced (${insights.byHighestDivision.ADV}) impliquent un biais de sélection assumé.</li>
        <li><strong>Premier point WSDC ≠ premier cours :</strong> Les cours et préliminaires non primés ne figurent pas dans le registre.</li>
        <li><strong>Nettoyage des données :</strong> ${insights.leftCensoredExcluded} profils censurés à gauche, ${insights.legacyChmpBeforeAlsExcluded} profils historiques Champion/Invitational avant All-Star et les débuts antérieurs à 2008 sont exclus des paliers supérieurs.</li>
        <li><strong>Source :</strong> Registre officiel WSDC Points, exporté en statique sans requêtes base de données en direct.</li>
      </ul>
      <p><a href="${paths.pros}">Explorer les profils Pro</a> · <a href="${paths.wsdc}">Découvrir les festivals WSDC</a> · <a href="${paths.insights}">Tous les insights</a></p>
    </section>
  </main>`;
  }

  if (locale === 'pl') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Okruchy"><a href="${paths.home}">Strona główna</a> / <a href="${paths.insights}">Analizy</a> / <span>Progresja WSDC</span></nav>
    <header>
      <h1>Ile zajmuje Prosom WCS droga do All-Star?</h1>
      <p>Spokojna analiza oparta na ${prosCount} międzynarodowych Prosach West Coast Swing, ${finalsCount} punktowanych finałach Jack &amp; Jill i ${eventsCount} wydarzeniach WSDC (stan na ${escapeHtml(updatedDate)}). Ważna uwaga: to kohorta aktywnych Prosów, a nie przeciętnych tancerzy rekreacyjnych.</p>
    </header>
    <section id="milestones">
      <h2>Od pierwszego punktu WSDC do Champion</h2>
      <p>Ponieważ część karier rozwija się bardzo szybko, a inne trwają ponad dekadę, mediana lepiej oddaje typową drogę niż średnia. Zakres międzykwartylowy (IQR, 25.–75. percentyl) pokazuje środkowe 50 % badanej grupy.</p>
      <table>
        <thead>
          <tr><th>Poziom</th><th>n</th><th>Mediana</th><th>Typowy zakres (IQR)</th><th>Średnia</th><th>Finały wcześniej</th></tr>
        </thead>
        <tbody>
${milestoneRows}
        </tbody>
      </table>
    </section>
    <section id="step-by-step">
      <h2>Krok po kroku między dywizjami</h2>
      <ul>
${stepItems}
      </ul>
    </section>
    <section id="covid-impact">
      <h2>Pandemiczny dołek (2020–2021) i powrót</h2>
      <p>W latach 2020 (${drop20} %) i 2021 (${drop21} %) liczba punktowanych finałów gwałtownie spadła względem 2019 r., po czym osiągnęła rekord (${insights.peakYear.year}: ${formatInteger(insights.peakYear.finals, locale)} finałów). Prosi, którzy osiągnęli All-Star przed marcem 2020, potrzebowali mediany ${preCovid} (n = ${insights.covidImpact.preCovid.n}), a osoby przechodzące przez pandemię ${spanCovid} (n = ${insights.covidImpact.spannedCovid.n}, ok. +${deltaCovid}).</p>
    </section>
    <section id="roles-and-rules">
      <h2>Leader vs Follower, zmiana zasad 2023 i podwójne role</h2>
      <p><strong>Leader vs Follower:</strong> Niemal identycznie — Advanced mediana ${advL} vs ${advF}, All-Star ${alsL} vs ${alsF}.</p>
      <p><strong>Zmiana zasad WSDC 2023:</strong> Próg awansu z Advanced do All-Star wzrósł z 45/60 do 60/90 punktów (bez 36-miesięcznego okna, z 2023 r. jako rokiem przejściowym). Do 2023 r. (włącznie z rokiem przejściowym) mediana wynosiła ${insights.ruleChange2023.pre2024.medianPts} pkt Advanced (n = ${insights.ruleChange2023.pre2024.n}), a od 2024 r. ${insights.ruleChange2023.post2024.medianPts} pkt (n = ${insights.ruleChange2023.post2024.n}).</p>
      <p><strong>Prosi w dwóch rolach:</strong> ${dualPct} % (${insights.dualRole.withSecondaryPoints} z ${prosCount}) ma punkty WSDC w drugiej roli, w tym ${dualAdvPct} % (${insights.dualRole.secondaryAdvPlus}) na poziomie Advanced lub wyższym.</p>
    </section>
    <section id="methodology">
      <h2>Metodologia i uczciwy kontekst</h2>
      <ul>
        <li><strong>Kohorta Pro ≠ przeciętny tancerz:</strong> Champion (${insights.byHighestDivision.CHMP}), All-Star (${insights.byHighestDivision.ALS}) i Advanced (${insights.byHighestDivision.ADV}) oznaczają świadomy błąd przeżywalności i doboru.</li>
        <li><strong>Pierwszy punkt WSDC ≠ pierwszy dzień tańca:</strong> Zajęcia i eliminacje bez punktów nie trafiają do rejestru.</li>
        <li><strong>Czyszczenie danych:</strong> Wykluczono ${insights.leftCensoredExcluded} przypadków cenzurowania lewostronnego, ${insights.legacyChmpBeforeAlsExcluded} historycznych legend z punktami Champion/Invitational przed All-Star oraz starty sprzed 2008 r. dla wyższych poziomów.</li>
        <li><strong>Źródło:</strong> Oficjalny rejestr WSDC Points Registry, statyczny eksport bez zapytań do bazy na żywo.</li>
      </ul>
      <p><a href="${paths.pros}">Zobacz profile Pro</a> · <a href="${paths.wsdc}">Festiwale WSDC</a> · <a href="${paths.insights}">Wszystkie analizy</a></p>
    </section>
  </main>`;
  }

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Breadcrumb"><a href="${paths.home}">Home</a> / <a href="${paths.insights}">Insights</a> / <span>WSDC Progression</span></nav>
    <header>
      <h1>How Long Does It Take WCS Pros to Reach All-Star?</h1>
      <p>A calm, data-driven analysis based on ${prosCount} international touring West Coast Swing Pros, ${finalsCount} scoring Jack &amp; Jill finals, and ${eventsCount} WSDC events (updated ${escapeHtml(updatedDate)}). Honest framing first: this tracks an active Pro cohort, not the average recreational dancer.</p>
    </header>
    <section id="milestones">
      <h2>From First WSDC Point to Champion</h2>
      <p>Because some careers move rapidly while others span more than a decade, the median describes the typical path much more accurately than a raw arithmetic mean. The interquartile range (IQR, 25th–75th percentile) highlights the middle 50 percent of Pros.</p>
      <table>
        <thead>
          <tr><th>Milestone</th><th>n</th><th>Median</th><th>Typical range (IQR)</th><th>Mean</th><th>Finals before</th></tr>
        </thead>
        <tbody>
${milestoneRows}
        </tbody>
      </table>
    </section>
    <section id="step-by-step">
      <h2>Step by Step Between Divisions</h2>
      <ul>
${stepItems}
      </ul>
    </section>
    <section id="covid-impact">
      <h2>The Covid-19 Dip (2020–2021) &amp; Comeback</h2>
      <p>Scoring finals dropped sharply in 2020 (${drop20}%) and 2021 (${drop21}%) relative to 2019 before rebounding to new highs (${insights.peakYear.year}: ${formatInteger(insights.peakYear.finals, locale)} finals). Pros who reached All-Star by March 2020 took a median of ${preCovid} (n = ${insights.covidImpact.preCovid.n}), while those whose climb spanned the pandemic took ${spanCovid} (n = ${insights.covidImpact.spannedCovid.n}, roughly +${deltaCovid}).</p>
    </section>
    <section id="roles-and-rules">
      <h2>Leaders vs. Followers, the 2023 Rule Change &amp; Dual-Role Pros</h2>
      <p><strong>Leaders vs. Followers:</strong> Nearly identical — Advanced median ${advL} vs. ${advF}, All-Star median ${alsL} vs. ${alsF}.</p>
      <p><strong>2023 WSDC Rule Change:</strong> The Advanced to All-Star threshold rose from 45/60 to 60/90 points (and the 36-month window was removed, with 2023 as a grandfathering transition year). Through 2023 (including the transition year), Pros carried a median of ${insights.ruleChange2023.pre2024.medianPts} Advanced points at their first All-Star point (n = ${insights.ruleChange2023.pre2024.n}); from 2024 onward it rose to ${insights.ruleChange2023.post2024.medianPts} points (n = ${insights.ruleChange2023.post2024.n}).</p>
      <p><strong>Dual-Role Pros:</strong> ${dualPct}% (${insights.dualRole.withSecondaryPoints} of ${prosCount}) earn official WSDC points in their secondary role, and ${dualAdvPct}% (${insights.dualRole.secondaryAdvPlus}) reach Advanced or higher in both roles.</p>
    </section>
    <section id="methodology">
      <h2>Methodology &amp; Honest Context</h2>
      <ul>
        <li><strong>Pro cohort ≠ average dancer:</strong> Our sample covers Champions (${insights.byHighestDivision.CHMP}), All-Stars (${insights.byHighestDivision.ALS}), and Advanced Pros (${insights.byHighestDivision.ADV}) — a clear selection and survivorship bias.</li>
        <li><strong>First WSDC point ≠ first dance class:</strong> Training time and non-scoring prelims prior to a dancer's first final do not appear in the registry.</li>
        <li><strong>Clean exclusions:</strong> We exclude ${insights.leftCensoredExcluded} left-censored histories (entering at Intermediate or higher), ${insights.legacyChmpBeforeAlsExcluded} historical legends with Champion or Invitational points before their first All-Star point, and pre-2008 starts for upper milestones.</li>
        <li><strong>Source:</strong> Official WSDC Points Registry, exported statically with zero live database queries.</li>
      </ul>
      <p><a href="${paths.pros}">Explore Pro Profiles</a> · <a href="${paths.wsdc}">Upcoming WSDC Festivals</a> · <a href="${paths.insights}">All Data Insights</a></p>
    </section>
  </main>`;
}

export function buildInsightsHubJsonLd(locale: PublicLocale, canonicalUrl: string): string {
  const meta = INSIGHTS_SEO_META.insights[locale];
  const paths = getInsightsPaths(locale);
  const origin = 'https://sugarpush.dance';
  const homeLabel =
    locale === 'de' ? 'Startseite' : locale === 'fr' ? 'Accueil' : locale === 'pl' ? 'Strona główna' : 'Home';
  const hubLabel =
    locale === 'de' ? 'Daten-Insights' : locale === 'pl' ? 'Analizy' : 'Insights';

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: meta.ogTitle,
        description: meta.description,
        url: canonicalUrl,
        inLanguage: meta.inLanguage,
        image: meta.ogImage,
        publisher: {
          '@type': 'Organization',
          name: 'sugarpush.dance',
          url: `${origin}/`,
        },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              url: `${origin}${paths.story}`,
              name: INSIGHTS_SEO_META.wsdcProgression[locale].ogTitle,
            },
          ],
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: homeLabel,
            item: `${origin}${paths.home}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: hubLabel,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  return JSON.stringify(graph);
}

export function buildWsdcProgressionJsonLd(
  insights: WsdcProgressionInsights,
  locale: PublicLocale,
  canonicalUrl: string,
): string {
  const meta = INSIGHTS_SEO_META.wsdcProgression[locale];
  const paths = getInsightsPaths(locale);
  const origin = 'https://sugarpush.dance';
  const homeLabel =
    locale === 'de' ? 'Startseite' : locale === 'fr' ? 'Accueil' : locale === 'pl' ? 'Strona główna' : 'Home';
  const hubLabel =
    locale === 'de' ? 'Daten-Insights' : locale === 'pl' ? 'Analizy' : 'Insights';
  const storyLabel =
    locale === 'de'
      ? 'WSDC-Aufstiegsanalyse'
      : locale === 'fr'
        ? 'Progression WSDC'
        : locale === 'pl'
          ? 'Progresja WSDC'
          : 'WSDC Progression';
  const dateModified = /^\d{4}-\d{2}-\d{2}/.test(insights.generatedAt)
    ? insights.generatedAt.slice(0, 10)
    : '2026-12-30';

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: meta.title.replace(/\s*\|\s*Sugar Push$/, ''),
        description: meta.description,
        url: canonicalUrl,
        mainEntityOfPage: canonicalUrl,
        inLanguage: meta.inLanguage,
        datePublished: '2026-12-30',
        dateModified,
        image: meta.ogImage,
        author: {
          '@type': 'Organization',
          name: 'sugarpush.dance',
          url: `${origin}/`,
        },
        publisher: {
          '@type': 'Organization',
          name: 'sugarpush.dance',
          url: `${origin}/`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: homeLabel,
            item: `${origin}${paths.home}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: hubLabel,
            item: `${origin}${paths.insights}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: storyLabel,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  return JSON.stringify(graph);
}

export function buildNoviceDivisionStaticHtml(
  data: WsdcCommunityInsightsPayload,
  locale: PublicLocale,
): string {
  const paths = getInsightsPaths(locale);
  const noviceStoryPath = `${locale === 'en' ? '' : `/${locale}`}/insights/novice-division/`;
  const totalDancers = formatInteger(data.overview.totalDancers, locale);
  const activeRecent = formatInteger(data.overview.activeDancersRecent, locale);
  const noviceCount = formatInteger(data.overview.noviceCountAll, locale);
  const noviceShare = data.overview.noviceShareAllPct.toFixed(1).replace('.', locale === 'en' ? '.' : ',');
  const overall = data.noviceProgression.overall;
  const leader = data.noviceProgression.byRole.leader;
  const follower = data.noviceProgression.byRole.follower;
  const mature = data.noviceProgression.matureCohortOutcomes.overall;
  const nGrad = overall ? formatInteger(overall.n, locale) : '0';
  const medMo = overall ? String(overall.medianMonths) : '16';
  const p25Mo = overall ? String(overall.p25Months) : '9';
  const p75Mo = overall ? String(overall.p75Months) : '29';
  const p90Mo = overall ? String(overall.p90Months) : '51';
  const medFinals = overall ? String(overall.medianFinals) : '5';
  const histByKey = overall ? Object.fromEntries(overall.histogram.map((h) => [h.key, h.pct])) : null;
  const dec = locale === 'en' ? '.' : ',';
  const under1yPct = ((histByKey ? (histByKey.lt6m ?? 0) + (histByKey['6to12m'] ?? 0) : 32.2)).toFixed(1).replace('.', dec);
  const oneTo2yPct = ((histByKey?.['1to2y'] ?? 33.6)).toFixed(1).replace('.', dec);
  const over2yPct = ((histByKey ? (histByKey['2to3y'] ?? 0) + (histByKey['3yPlus'] ?? 0) : 34.1)).toFixed(1).replace('.', dec);
  const leaderMo = leader ? String(leader.medianMonths) : '16';
  const followerMo = follower ? String(follower.medianMonths) : '16';
  const matN = mature ? formatInteger(mature.n, locale) : '4480';
  const matGrad = mature ? String(mature.graduatedPct) : '46.2';
  const matActive = mature ? String(mature.stillActiveNovicePct) : '7.5';
  const matStopped = mature ? String(mature.stoppedInNovicePct) : '46.4';
  const matStopPts = mature ? String(mature.stoppedMedianPoints) : '5';
  const novToIntFreq = data.eventSizeAndFrequency.find((m) => m.milestone === 'INT')?.byFrequency ?? [];
  const freqLow = novToIntFreq.find((f) => f.key === 'low');
  const freqMod = novToIntFreq.find((f) => f.key === 'moderate');
  const freqHigh = novToIntFreq.find((f) => f.key === 'high');

  const transitionRows = data.allDivisionTransitions
    .map(
      (t) =>
        `<tr><td>${escapeHtml(DIV_LABELS[t.from])} → ${escapeHtml(DIV_LABELS[t.to])}</td><td>${escapeHtml(formatInteger(t.n, locale))}</td><td>${escapeHtml(String(t.medianMonths))}</td><td>${escapeHtml(String(t.medianFinals))}</td></tr>`,
    )
    .join('\n          ');

  const title = INSIGHTS_SEO_META.noviceDivision[locale].title.replace(/\s*\|\s*Sugar Push$/, '');

  if (locale === 'de') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Breadcrumb"><a href="${paths.home}">Startseite</a> / <a href="${paths.insights}">Daten-Insights</a> / <a href="${noviceStoryPath}">Novice Hell</a></nav>
    <header>
      <h1>${escapeHtml(title)}</h1>
      <p>Die häufigste Frage aus der West Coast Swing Community — ruhig und ehrlich beantwortet auf Basis der anonymen Punkthistorien aller ${totalDancers} registrierten WSDC-Tänzer:innen (${activeRecent} aktiv in den letzten drei Jahren). ${noviceCount} Personen (${noviceShare} %) stehen aktuell in Novice.</p>
    </header>
    <section>
      <h2>Kurz gesagt: Gibt es „Novice Hell“ wirklich?</h2>
      <p>Als unfaire Sackgasse? Nein — die Hälfte der Aufsteiger:innen ist in ${medMo} Monaten und ${medFinals} Punkte-Finals durch, und jede höhere Stufe dauert länger. Auch beim Follower-Mythos zeigt die Punktedatei Gleichstand: Obwohl mehr Follower (3.141) als Leader (2.640) aufsteigen, liegen beide mit ${leaderMo} vs. ${followerMo} Monaten im Median gleichauf. Aber gefühlt? Ja, sehr — fast jeder Fünfte braucht über drei Jahre, und die Turnier-Frequenz macht den größten Unterschied (${freqLow ? freqLow.medianMonths : 40} vs. ${freqHigh ? freqHigh.medianMonths : 9} Monate). Punktelose Vorrunden (Prelims) sieht das WSDC-Register noch nicht — genau dort könnte sich ein Teil des gefühlten Unterschieds bei größeren Follower-Feldern verstecken.</p>
    </section>
    <section>
      <h2>Die wichtigsten Zahlen von Novice nach Intermediate</h2>
      <p>Gemessen vom ersten Novice-Punkt bis zum ersten Intermediate-Punkt bei ${nGrad} Aufsteiger:innen braucht jeder Zweite (Median) rund ${medMo} Monate und ${medFinals} Punkte-Finals. Das schnellste Viertel schafft den Sprung in maximal ${p25Mo} Monaten, drei von vier in bis zu ${p75Mo} Monaten, und jeder Zehnte braucht ${p90Mo} Monate oder länger.</p>
      <p>Einfach gemerkt — fast exakt eine Drittel-Regel: rund ein Drittel schafft es in unter einem Jahr (${under1yPct} %), ein Drittel braucht 1 bis 2 Jahre (${oneTo2yPct} %, größte Gruppe) und ein gutes Drittel über 2 Jahre (${over2yPct} %), davon fast jeder Fünfte über 3 Jahre.</p>
      <p>Im Vergleich von Leader (${leaderMo} Monate) und Follower (${followerMo} Monate) zeigt sich praktisch kein Unterschied — beide Rollen liegen auf den Monat genau gleichauf.</p>
    </section>
    <section>
      <h2>Die andere Hälfte der Wahrheit: Jahrgang 2015–2019</h2>
      <p>Die „${medMo} Monate“ zählen nur diejenigen, die aufgestiegen sind. Bei allen ${matN} Tänzer:innen, die vor 7–11 Jahren (2015–2019) ihren ersten Novice-Punkt geholt haben, sind ${matGrad} % nach Intermediate oder höher aufgestiegen, nur ${matActive} % tanzen heute noch aktiv in Novice und ${matStopped} % haben pausiert oder aufgehört (typischerweise mit ${matStopPts} Punkten aus zwei Finals).</p>
    </section>
    <section>
      <h2>Warum es sich so unterschiedlich anfühlt: Frequenz</h2>
      <p>Alle Gruppen brauchen im Median dieselben ${medFinals} Punkte-Finals, aber die Kalenderzeit hängt stark davon ab, wie oft man ins Finale kommt: selten (${freqLow ? freqLow.medianMonths : 40} Monate), normal (${freqMod ? freqMod.medianMonths : 18} Monate) und sehr häufig (${freqHigh ? freqHigh.medianMonths : 9} Monate).</p>
    </section>
    <section>
      <h2>Alle Divisions-Übergänge im Überblick</h2>
      <table>
        <thead><tr><th>Übergang</th><th>Anzahl</th><th>Median (Mon.)</th><th>Median-Finals</th></tr></thead>
        <tbody>
          ${transitionRows}
        </tbody>
      </table>
    </section>
    <section>
      <h2>Methodik &amp; ehrliche Datengrenze</h2>
      <p>Die offizielle WSDC Registry speichert ausschließlich punktende Jack-&amp;-Jill-Finals; punktelose Vorrunden (Prelims) davor sind nicht enthalten. Die öffentliche Auswertung enthält null Namen und null WSDC-IDs. Reine Zählungen werden offen gezeigt, Mediane und Verteilungen ab mindestens 10 Personen (n ≥ 10). WSDC-Tier- und Punktegrenzen haben sich über die Jahre verändert; junge Jahrgänge zeigen bislang nur die schnelleren Aufstiege.</p>
      <p><a href="${paths.story}">Data Story #1: Wie lange brauchen WCS-Pros bis All-Star?</a> · <a href="${paths.insights}">Alle Daten-Insights</a> · <a href="${paths.pros}">Pro-Radar</a></p>
    </section>
  </main>`;
  }

  if (locale === 'fr') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Fil d'Ariane"><a href="${paths.home}">Accueil</a> / <a href="${paths.insights}">Insights</a> / <a href="${noviceStoryPath}">Novice Hell</a></nav>
    <header>
      <h1>${escapeHtml(title)}</h1>
      <p>La question la plus posée dans la communauté West Coast Swing — analysée calmement à partir des historiques anonymisés des ${totalDancers} danseurs inscrits au registre WSDC (${activeRecent} actifs ces trois dernières années). ${noviceCount} danseurs (${noviceShare} %) se trouvent actuellement en Novice.</p>
    </header>
    <section>
      <h2>Les chiffres clés entre Novice et Intermediate</h2>
      <p>Du premier point Novice au premier point Intermediate chez ${nGrad} danseurs promus, un danseur sur deux (médiane) met ${medMo} mois et ${medFinals} finales primées. Le quart le plus rapide atteint Intermediate en ${p25Mo} mois maximum, trois sur quatre en ${p75Mo} mois, et un sur dix met ${p90Mo} mois ou plus.</p>
      <p>À retenir — presque trois tiers égaux : environ un tiers passe en moins d’un an (${under1yPct} %), un tiers en 1 à 2 ans (${oneTo2yPct} %, plus grand groupe) et un bon tiers en plus de 2 ans (${over2yPct} %), dont près d’un sur cinq en plus de 3 ans.</p>
      <p>La comparaison entre Leader (${leaderMo} mois) et Follower (${followerMo} mois) ne montre quasiment aucune différence : les deux rôles progressent exactement au même rythme médian.</p>
    </section>
    <section>
      <h2>Que devient la promotion Novice 2015–2019 ?</h2>
      <p>Parmi les ${matN} danseurs ayant obtenu leur premier point Novice entre 2015 et 2019, ${matGrad} % sont montés en Intermediate ou plus, ${matActive} % dansent encore activement en Novice et ${matStopped} % sont en pause ou ont arrêté (typiquement avec ${matStopPts} points en deux finales).</p>
    </section>
    <section>
      <h2>Pourquoi le ressenti varie autant : la fréquence</h2>
      <p>Tous les groupes ont besoin des mêmes ${medFinals} finales primées, mais le temps écoulé varie nettement selon la fréquence : occasionnel (${freqLow ? freqLow.medianMonths : 40} mois), régulier (${freqMod ? freqMod.medianMonths : 18} mois) et très actif (${freqHigh ? freqHigh.medianMonths : 9} mois).</p>
    </section>
    <section>
      <h2>Tous les passages de division</h2>
      <table>
        <thead><tr><th>Transition</th><th>Nombre</th><th>Médiane (mois)</th><th>Finales médianes</th></tr></thead>
        <tbody>
          ${transitionRows}
        </tbody>
      </table>
    </section>
    <section>
      <h2>Méthodologie et limites honnêtes</h2>
      <p>Le registre officiel WSDC n’enregistre que les finales primées ; les tours préliminaires sans points ne figurent pas dans cette analyse. Le fichier public ne contient aucun nom ni identifiant WSDC. Les comptages bruts sont ouverts et les médianes exigent au moins 10 danseurs (n ≥ 10). Les règles et seuils WSDC ont évolué dans le temps.</p>
      <p><a href="${paths.story}">Data Story #1 : Combien de temps pour devenir All-Star ?</a> · <a href="${paths.insights}">Tous les insights</a> · <a href="${paths.pros}">Radar Pros</a></p>
    </section>
  </main>`;
  }

  if (locale === 'pl') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Okruchy"><a href="${paths.home}">Strona główna</a> / <a href="${paths.insights}">Analizy</a> / <a href="${noviceStoryPath}">Novice Hell</a></nav>
    <header>
      <h1>${escapeHtml(title)}</h1>
      <p>Najczęściej zadawane pytanie w społeczności West Coast Swing — sprawdzone na zanonimizowanych historiach wszystkich ${totalDancers} tancerzy z rejestru WSDC (${activeRecent} aktywnych w ostatnich trzech latach). ${noviceCount} osób (${noviceShare}%) znajduje się obecnie w Novice.</p>
    </header>
    <section>
      <h2>Najważniejsze liczby od Novice do Intermediate</h2>
      <p>Od pierwszego punktu Novice do pierwszego punktu Intermediate wśród ${nGrad} awansujących tancerzy połowa (mediana) potrzebuje ${medMo} miesięcy i ${medFinals} punktowanych finałów. Najszybsza czwarta część awansuje w maksymalnie ${p25Mo} miesięcy, trzech na czterech w ${p75Mo} miesięcy, a co dziesiąty potrzebuje ${p90Mo} miesięcy lub dłużej.</p>
      <p>Łatwe do zapamiętania — niemal równe trzy części: około jedna trzecia awansuje w mniej niż rok (${under1yPct}%), jedna trzecia w 1–2 lata (${oneTo2yPct}%, największa grupa), a nieco ponad jedna trzecia potrzebuje ponad 2 lat (${over2yPct}%) — w tym prawie co piąty ponad 3 lat.</p>
      <p>Porównanie Leaderów (${leaderMo} mies.) i Followerów (${followerMo} mies.) pokazuje praktycznie brak różnicy — obie role idą identycznym tempem.</p>
    </section>
    <section>
      <h2>Co stało się z rocznikiem Novice 2015–2019?</h2>
      <p>Spośród ${matN} tancerzy, którzy zdobyli pierwszy punkt Novice w latach 2015–2019, ${matGrad}% awansowało do Intermediate lub wyżej, ${matActive}% nadal aktywnie startuje w Novice, a ${matStopped}% zrobiło przerwę lub zakończyło starty (typowo z ${matStopPts} punktami z dwóch finałów).</p>
    </section>
    <section>
      <h2>Dlaczego odczucia są tak różne: częstotliwość</h2>
      <p>Wszystkie grupy potrzebują tych samych ${medFinals} punktowanych finałów, ale czas zależy od częstotliwości: rzadko (${freqLow ? freqLow.medianMonths : 40} mies.), regularnie (${freqMod ? freqMod.medianMonths : 18} mies.) i bardzo często (${freqHigh ? freqHigh.medianMonths : 9} mies.).</p>
    </section>
    <section>
      <h2>Wszystkie przejścia między dywizjami</h2>
      <table>
        <thead><tr><th>Przejście</th><th>Liczba</th><th>Mediana (mies.)</th><th>Mediana finałów</th></tr></thead>
        <tbody>
          ${transitionRows}
        </tbody>
      </table>
    </section>
    <section>
      <h2>Metodologia i ograniczenia danych</h2>
      <p>Oficjalny rejestr WSDC zapisuje wyłącznie punktowane finały Jack &amp; Jill; eliminacje bez punktów nie są w nim widoczne. Publiczny plik nie zawiera żadnych nazwisk ani identyfikatorów WSDC. Liczby ogólne są jawne, a mediany wymagają co najmniej 10 tancerzy (n ≥ 10). Zasady i progi WSDC zmieniały się w czasie.</p>
      <p><a href="${paths.story}">Data Story #1: Ile trwa droga Prosów do All-Star?</a> · <a href="${paths.insights}">Wszystkie analizy</a> · <a href="${paths.pros}">Radar Prosów</a></p>
    </section>
  </main>`;
  }

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <nav aria-label="Breadcrumb"><a href="${paths.home}">Home</a> / <a href="${paths.insights}">Insights</a> / <a href="${noviceStoryPath}">Novice Hell</a></nav>
    <header>
      <h1>${escapeHtml(title)}</h1>
      <p>The #1 question in the West Coast Swing community — answered calmly and honestly using the anonymized point histories of all ${totalDancers} dancers in the WSDC registry (${activeRecent} active in the last three years). ${noviceCount} dancers (${noviceShare}%) currently sit in Novice.</p>
    </header>
    <section>
      <h2>TL;DR: Is “Novice Hell” really real?</h2>
      <p>As a dead end? No — half of graduates clear Novice in ${medMo} months and ${medFinals} scoring finals, and every division above takes even longer. On the Follower myth, the registry shows a tie too: even though more Followers (3,141) than Leaders (2,640) move up, both share the exact same ${leaderMo}-month median. As a feeling? Very much so — nearly 1 in 5 takes over 3 years, and how often you compete swings the clock dramatically (${freqLow ? freqLow.medianMonths : 40} vs. ${freqHigh ? freqHigh.medianMonths : 9} months). One honest limit: the WSDC registry does not record 0-point prelims yet — and part of the felt difference in larger Follower fields could live right there.</p>
    </section>
    <section>
      <h2>Key numbers from Novice to Intermediate</h2>
      <p>Measured from the first Novice point to the first Intermediate point across ${nGrad} graduates, half of dancers (median) take ${medMo} months and ${medFinals} scoring finals. The fastest quarter moves up within ${p25Mo} months, three out of four within ${p75Mo} months, and one in ten takes ${p90Mo} months or longer.</p>
      <p>Easy to remember — it splits almost evenly into thirds: about a third move up in under a year (${under1yPct}%), a third take 1–2 years (${oneTo2yPct}%, largest group), and just over a third take more than 2 years (${over2yPct}%) — including nearly 1 in 5 over 3 years.</p>
      <p>Comparing Leaders (${leaderMo} months) and Followers (${followerMo} months) shows virtually no difference — both roles move at the exact same median pace.</p>
    </section>
    <section>
      <h2>The other half of the story: the 2015–2019 Novice class</h2>
      <p>The “${medMo} months” above only counts dancers who moved up. Looking at all ${matN} dancers who earned their first Novice point 7–11 years ago (2015–2019), ${matGrad}% moved up to Intermediate or higher, only ${matActive}% are still actively competing in Novice, and ${matStopped}% paused or stopped (typically with ${matStopPts} points across two scoring finals).</p>
    </section>
    <section>
      <h2>Why it feels so different: Frequency</h2>
      <p>Every group needs the same median of ${medFinals} scoring finals, yet calendar time swings widely by frequency: occasional (${freqLow ? freqLow.medianMonths : 40} months), steady (${freqMod ? freqMod.medianMonths : 18} months), and frequent (${freqHigh ? freqHigh.medianMonths : 9} months).</p>
    </section>
    <section>
      <h2>Every division step compared</h2>
      <table>
        <thead><tr><th>Step</th><th>Count</th><th>Median (mo)</th><th>Median finals</th></tr></thead>
        <tbody>
          ${transitionRows}
        </tbody>
      </table>
    </section>
    <section>
      <h2>Methodology and honest data limits</h2>
      <p>The official WSDC Registry records scoring Jack &amp; Jill finals only; zero-point prelims are not included. This public dataset contains zero names and zero WSDC IDs. Pure counts are shown openly, while medians and distributions require at least 10 dancers (n ≥ 10). WSDC tier and point rules have evolved over time, and very recent classes only reflect faster graduates so far.</p>
      <p><a href="${paths.story}">Data Story #1: How Long Does It Take WCS Pros to Reach All-Star?</a> · <a href="${paths.insights}">All Data Insights</a> · <a href="${paths.pros}">Pro Radar</a></p>
    </section>
  </main>`;
}

export function buildNoviceDivisionJsonLd(
  data: WsdcCommunityInsightsPayload,
  locale: PublicLocale,
): string {
  const origin = 'https://sugarpush.dance';
  const paths = getInsightsPaths(locale);
  const noviceStoryPath = `${locale === 'en' ? '' : `/${locale}`}/insights/novice-division/`;
  const canonicalUrl = `${origin}${noviceStoryPath}`;
  const meta = INSIGHTS_SEO_META.noviceDivision[locale];
  const homeLabel =
    locale === 'de'
      ? 'Startseite'
      : locale === 'fr'
        ? 'Accueil'
        : locale === 'pl'
          ? 'Strona główna'
          : 'Home';
  const hubLabel =
    locale === 'de' ? 'Daten-Insights' : locale === 'pl' ? 'Analizy' : 'Insights';
  const dateModified = /^\d{4}-\d{2}-\d{2}/.test(data.generatedAt)
    ? data.generatedAt.slice(0, 10)
    : '2026-12-31';

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: meta.title.replace(/\s*\|\s*Sugar Push$/, ''),
        description: meta.description,
        url: canonicalUrl,
        mainEntityOfPage: canonicalUrl,
        inLanguage: meta.inLanguage,
        datePublished: '2026-12-31',
        dateModified,
        image: meta.ogImage,
        author: {
          '@type': 'Organization',
          name: 'sugarpush.dance',
          url: `${origin}/`,
        },
        publisher: {
          '@type': 'Organization',
          name: 'sugarpush.dance',
          url: `${origin}/`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: homeLabel,
            item: `${origin}${paths.home}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: hubLabel,
            item: `${origin}${paths.insights}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: 'Novice Hell',
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  return JSON.stringify(graph);
}
