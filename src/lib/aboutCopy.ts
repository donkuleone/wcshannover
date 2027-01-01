import type { PublicLocale } from './i18n.ts';

export interface AboutCopyItem {
  title: string;
  text: string;
}

export interface AboutLocaleCopy {
  badge: string;
  taglineLocalized: string;
  lead: string;
  overviewHeading: string;
  overviewSubtitle: string;
  dancersHeading: string;
  dancersSubtitle: string;
  dancersItems: readonly AboutCopyItem[];
  organizersHeading: string;
  organizersSubtitle: string;
  organizersItems: readonly AboutCopyItem[];
  principlesHeading: string;
  principles: readonly AboutCopyItem[];
  nav: {
    home: string;
    homeLabel: string;
    events: string;
    eventsLabel: string;
    wsdc: string;
    wsdcLabel: string;
    bpm: string;
    bpmLabel: string;
  };
}

export const ABOUT_TAGLINE_EN = 'Every floor matters – from your hometown to global events.';

export const ABOUT_COPY: Record<PublicLocale, AboutLocaleCopy> = {
  de: {
    badge: 'Unabhängiges Community-Projekt · Ohne Werbung · Ohne Gebühren · Ohne Konto',
    taglineLocalized: 'Jede Tanzfläche zählt – vom Social vor deiner Haustür bis zu weltweiten Events.',
    lead: 'Finals und große Bühnen inspirieren uns alle – getragen wird West Coast Swing aber von den vielen Menschen auf dem Social Floor und den Teams hinter den Events. sugarpush.dance ist ein unabhängiges Werkzeug für beide: Termine übersichtlich halten, Wartelisten entspannen und Tickets fair weitergeben, ohne kommerzielle Absicht.',
    overviewHeading: 'Was dich erwartet – auf einen Blick',
    overviewSubtitle: 'Gemacht für alle auf der Tanzfläche und für alle, die sie möglich machen.',
    dancersHeading: 'Für Tänzer:innen',
    dancersSubtitle: 'Social Floor, Kurse & Wochenend-Events',
    dancersItems: [
      {
        title: 'Alle Termine an einem Ort',
        text: 'Lokale Socials, Workshops & WSDC-Events übersichtlich entdecken und filtern – ohne Konto.',
      },
      {
        title: 'Merklisten & Kalender',
        text: 'Favoriten ohne Konto speichern und per Link teilen, Monatsraster nutzen oder Termine per ICS-Export und Live-Abo direkt in deinen Kalender übernehmen.',
      },
      {
        title: 'Jahresplanung & Konfliktcheck',
        text: 'Die Jahres-Timeline zeigt dir deine Event-Saison am Stück und markiert Wochenend-Übersneidungen sofort, bevor du buchst.',
      },
      {
        title: 'Wartelisten gemeinsam lösen',
        text: 'Sachliches Anmeldepartner-Board für gemeinsame Paar-Anmeldungen – ohne Tanzpartner-Zwang.',
      },
      {
        title: 'Tickets fair weitergeben',
        text: 'Ein kurzer Weg statt fünf verschiedener Gruppen-Posts, immer maximal zum Originalpreis.',
      },
      {
        title: 'Mitgestalten & sichtbar helfen',
        text: 'Infos aktuell halten oder Änderungen melden – freiwillig und wertgeschätzt als Community Hero.',
      },
    ],
    organizersHeading: 'Für Veranstalter:innen',
    organizersSubtitle: 'Volle Kontrolle bei weniger Organisationsaufwand',
    organizersItems: [
      {
        title: '100 % Kontrolle bleibt bei euch',
        text: 'Offizielle Anmeldung, Role-Balance und jede Ticket-Umschreibung bleiben komplett bei eurem Event-Team.',
      },
      {
        title: 'Weniger Aufwand bei Wartelisten',
        text: 'Events werden meist automatisch von eurer Website erkannt – ihr könnt sie aber auch selbst anlegen oder Daten jederzeit anpassen. Danach einfach den Direktlink teilen, und Teilnehmende koordinieren sich sachlich selbst.',
      },
      {
        title: 'Kostenlos & ohne Haken',
        text: 'Keine Gebühren, keine Provisionen, kein Upsell und keine bezahlten Platzierungen.',
      },
      {
        title: 'Schnell aktuell gehalten',
        text: 'Änderungen lassen sich direkt auf der Event-Seite melden oder per kurzem Kontakt abstimmen.',
      },
      {
        title: 'Einfach auf eurer Website einbinden',
        text: 'Verlinkt direkt auf eure Pinnwand (#board) oder bettet sie per Web Component bzw. DIV + JS-Loader auf eurer eigenen Seite ein.',
      },
    ],
    principlesHeading: 'Woran du dich verlassen kannst',
    principles: [
      { title: 'Ohne Werbung', text: 'Keine Banner, keine Affiliate-Links, keine bezahlten Rankings.' },
      { title: 'Ohne Konto', text: 'Offen nutzbar – ohne Registrierung, Account-Zwang oder Paywall.' },
      { title: 'Ohne Gebühren', text: 'Reines Schwarzes Brett – keine Zahlungsabwicklung, keine Ticket-Provision.' },
      { title: 'Datensparsam', text: 'Kein Cookie-Banner; Screenshots & QR-Codes werden nicht gespeichert.' },
    ],
    nav: {
      home: '/de/',
      homeLabel: 'Zur Startseite',
      events: '/de/events/',
      eventsLabel: 'Alle Events',
      wsdc: '/de/wsdc/',
      wsdcLabel: 'WSDC-Festivals',
      bpm: '/de/bpm/',
      bpmLabel: 'BPM-Zähler',
    },
  },
  en: {
    badge: 'Independent community project · No ads · No fees · No account',
    taglineLocalized: ABOUT_TAGLINE_EN,
    lead: 'Finals and big stages inspire all of us – yet West Coast Swing is carried by everyone on the social floor and the teams running the events. sugarpush.dance is an independent tool for both: keeping dates up to date, easing waitlists, and enabling fair ticket transfers with no commercial agenda.',
    overviewHeading: 'What to expect – at a glance',
    overviewSubtitle: 'Built for everyone on the dance floor and for everyone making it happen.',
    dancersHeading: 'For dancers',
    dancersSubtitle: 'Social floor, classes & weekend events',
    dancersItems: [
      {
        title: 'Every event in one place',
        text: 'Discover and filter local socials, workshops & WSDC events cleanly – with no account required.',
      },
      {
        title: 'Watchlists & calendar sync',
        text: 'Save and share favorites via link with no account, browse the month grid, or add dates via ICS export and live calendar subscription.',
      },
      {
        title: 'Year planning & conflict check',
        text: 'The year timeline lays out your whole event season and highlights weekend overlaps immediately before you book.',
      },
      {
        title: 'Solve waitlists together',
        text: 'Neutral registration-partner board to pair up against waitlists – no dance-partner obligation.',
      },
      {
        title: 'Pass on tickets fairly',
        text: 'One clear board instead of five scattered group posts, always capped at face value.',
      },
      {
        title: 'Contribute on your terms',
        text: 'Keep event info up to date or report changes – voluntary and recognized as a Community Hero.',
      },
    ],
    organizersHeading: 'For organizers',
    organizersSubtitle: 'Full control with less overhead',
    organizersItems: [
      {
        title: '100% control stays with you',
        text: 'Official registration, role balance, and every ticket transfer remain entirely with your event team.',
      },
      {
        title: 'Less waitlist overhead',
        text: 'Events are usually picked up automatically from your website – and you can always add them yourself or edit the details anytime. Then just share the direct link so attendees can coordinate neutrally.',
      },
      {
        title: 'Free & with no catch',
        text: 'No fees, no commissions, no upsells, and no paid rankings.',
      },
      {
        title: 'Easy to keep accurate',
        text: 'Updates can be reported right on the event page or coordinated quickly via email.',
      },
      {
        title: 'Easy to integrate on your website',
        text: 'Link straight to your board (#board) or embed it inline with our Web Component or DIV + JS loader.',
      },
    ],
    principlesHeading: 'What you can count on',
    principles: [
      { title: 'No ads', text: 'No banners, no affiliate links, no paid rankings.' },
      { title: 'No account', text: 'Open to use – no signup wall, no lock-in, no paywall.' },
      { title: 'No fees', text: 'Simple noticeboard only – no payment handling, no ticket commission.' },
      { title: 'Privacy first', text: 'No cookie walls; screenshots & QR codes are never stored.' },
    ],
    nav: {
      home: '/',
      homeLabel: 'Home',
      events: '/events/',
      eventsLabel: 'All Events',
      wsdc: '/wsdc/',
      wsdcLabel: 'WSDC Festivals',
      bpm: '/bpm/',
      bpmLabel: 'BPM Counter',
    },
  },
  fr: {
    badge: 'Projet communautaire indépendant · Sans publicité · Sans frais · Sans compte',
    taglineLocalized: 'Chaque piste de danse compte – de la soirée près de chez vous aux événements mondiaux.',
    lead: 'Les finales et les grandes scènes nous inspirent tous – mais le West Coast Swing vit grâce à chacun sur le social floor et aux équipes derrière les événements. sugarpush.dance est un outil indépendant pour les deux : garder les dates à jour, alléger les listes d’attente et faciliter des reventes de billets équitables, sans but commercial.',
    overviewHeading: 'Ce qui vous attend – en un coup d’œil',
    overviewSubtitle: 'Conçu pour tous ceux qui dansent et pour tous ceux qui rendent cela possible.',
    dancersHeading: 'Pour les danseurs',
    dancersSubtitle: 'Social floor, cours & week-ends',
    dancersItems: [
      {
        title: 'Tous les événements au même endroit',
        text: 'Découvrez et filtrez facilement soirées sociales, workshops et festivals WSDC – sans compte.',
      },
      {
        title: 'Favoris & synchronisation calendrier',
        text: 'Enregistrez et partagez vos favoris par lien sans compte, consultez la vue mensuelle ou ajoutez les dates par export ICS et abonnement en direct.',
      },
      {
        title: 'Planification annuelle & détection de conflits',
        text: 'La frise annuelle affiche toute votre saison et signale immédiatement les week-ends qui se chevauchent avant de réserver.',
      },
      {
        title: 'Débloquer les listes d’attente ensemble',
        text: 'Un tableau neutre de partenaires d’inscription pour s’inscrire en duo face aux listes d’attente – sans obligation de danser ensemble.',
      },
      {
        title: 'Revendre ses billets équitablement',
        text: 'Un seul espace clair au lieu de cinq posts dispersés, toujours plafonné au prix d’origine.',
      },
      {
        title: 'Contribuer à votre rythme',
        text: 'Gardez les infos à jour ou signalez un changement – bénévolement et reconnu en tant que Community Hero.',
      },
    ],
    organizersHeading: 'Pour les organisateurs',
    organizersSubtitle: 'Contrôle total avec moins de charge',
    organizersItems: [
      {
        title: '100 % du contrôle reste entre vos mains',
        text: 'Les inscriptions officielles, l’équilibre des rôles et chaque transfert de billet restent entièrement gérés par votre équipe.',
      },
      {
        title: 'Moins de charge sur les listes d’attente',
        text: 'Les événements sont souvent détectés automatiquement depuis votre site – et vous pouvez toujours les ajouter ou modifier à tout moment. Partagez ensuite le lien direct pour que les participants s’organisent sereinement.',
      },
      {
        title: 'Gratuit & sans piège',
        text: 'Aucun frais, aucune commission, aucune vente additionnelle ni classement payant.',
      },
      {
        title: 'Facile à garder à jour',
        text: 'Les modifications peuvent être signalées directement sur la page de l’événement ou coordonnées rapidement par e-mail.',
      },
      {
        title: 'Simple à intégrer sur votre site',
        text: 'Ajoutez un lien direct vers votre tableau (#board) ou intégrez-le en ligne avec notre Web Component ou le chargeur DIV + JS.',
      },
    ],
    principlesHeading: 'Nos principes',
    principles: [
      { title: 'Sans publicité', text: 'Aucune bannière, aucun lien affilié, aucun classement payant.' },
      { title: 'Sans compte', text: 'Accès libre – sans inscription obligatoire ni paywall.' },
      { title: 'Sans frais', text: 'Simple tableau d’annonces – aucun paiement ni commission.' },
      { title: 'Respect de la vie privée', text: 'Sans bandeau de cookies ; captures et QR codes ne sont pas conservés.' },
    ],
    nav: {
      home: '/fr/',
      homeLabel: 'Accueil',
      events: '/fr/evenements/',
      eventsLabel: 'Tous les événements',
      wsdc: '/fr/wsdc/',
      wsdcLabel: 'Festivals WSDC',
      bpm: '/fr/bpm/',
      bpmLabel: 'Compteur BPM',
    },
  },
  pl: {
    badge: 'Niezależny projekt społecznościowy · Bez reklam · Bez opłat · Bez konta',
    taglineLocalized: 'Każdy parkiet ma znaczenie – od lokalnego sociala po światowe festiwale.',
    lead: 'Finały i wielkie sceny inspirują nas wszystkich – ale West Coast Swing tworzą ludzie na parkiecie i zespoły stojące za wydarzeniami. sugarpush.dance to niezależne narzędzie dla obu stron: przejrzyste terminy, łatwiejsze listy oczekujących i uczciwe przekazywanie biletów, bez komercyjnego celu.',
    overviewHeading: 'Co tu znajdziesz – w skrócie',
    overviewSubtitle: 'Stworzone dla wszystkich na parkiecie i dla tych, którzy to organizują.',
    dancersHeading: 'Dla tancerzy',
    dancersSubtitle: 'Social floor, kursy i wydarzenia weekendowe',
    dancersItems: [
      {
        title: 'Wszystkie wydarzenia w jednym miejscu',
        text: 'Odkrywaj i filtruj lokalne sociale, warsztaty i festiwale WSDC w przejrzystej formie – bez konta.',
      },
      {
        title: 'Ulubione i synchronizacja kalendarza',
        text: 'Zapisuj i udostępniaj ulubione wydarzenia linkiem bez konta, przeglądaj widok miesiąca lub dodawaj terminy przez eksport ICS i subskrypcję na żywo.',
      },
      {
        title: 'Planowanie roku i sprawdzanie kolizji',
        text: 'Roczna oś czasu pokazuje cały sezon w jednym widoku i od razu oznacza nakładające się weekendy przed zakupem pasa.',
      },
      {
        title: 'Wspólne rozwiązanie list oczekujących',
        text: 'Neutralna tablica partnerów do zapisów w parze – bez zobowiązania do wspólnego tańczenia.',
      },
      {
        title: 'Uczciwe przekazywanie biletów',
        text: 'Jedno czytelne miejsce zamiast pięciu rozproszonych postów, zawsze maksymalnie w cenie nominalnej.',
      },
      {
        title: 'Współtwórz na własnych zasadach',
        text: 'Aktualizuj informacje lub zgłaszaj zmiany – dobrowolnie i z uznaniem jako Community Hero.',
      },
    ],
    organizersHeading: 'Dla organizatorów',
    organizersSubtitle: 'Pełna kontrola i mniej formalności',
    organizersItems: [
      {
        title: '100% kontroli zostaje po waszej stronie',
        text: 'Oficjalna rejestracja, balans ról i każde przepisanie biletu pozostają całkowicie po stronie waszego zespołu.',
      },
      {
        title: 'Mniej pracy z listami oczekujących',
        text: 'Wydarzenia są zwykle wykrywane automatycznie z waszej strony – zawsze możecie też dodać je ręcznie lub zaktualizować dane. Wystarczy udostępnić link bezpośredni, aby uczestnicy mogli się spokojnie dobrać.',
      },
      {
        title: 'Za darmo i bez haczyków',
        text: 'Bez opłat, bez prowizji, bez płatnych dodatków i bez sponsorowanych pozycji.',
      },
      {
        title: 'Łatwo utrzymać aktualność',
        text: 'Zmiany można zgłosić bezpośrednio na stronie wydarzenia lub szybko uzgodnić mailowo.',
      },
      {
        title: 'Prosta integracja na waszej stronie',
        text: 'Podlinkujcie bezpośrednio do tablicy (#board) lub osadźcie ją u siebie przez Web Component albo DIV + loader JS.',
      },
    ],
    principlesHeading: 'Nasze zasady',
    principles: [
      { title: 'Bez reklam', text: 'Bez banerów, linków afiliacyjnych i płatnych rankingów.' },
      { title: 'Bez konta', text: 'Otwarty dostęp – bez rejestracji i paywalla.' },
      { title: 'Bez opłat', text: 'Prosta tablica ogłoszeń – bez płatności i prowizji.' },
      { title: 'Prywatność przede wszystkim', text: 'Bez banera cookies; zrzuty ekranu i kody QR nie są zapisywane.' },
    ],
    nav: {
      home: '/pl/',
      homeLabel: 'Strona główna',
      events: '/pl/wydarzenia/',
      eventsLabel: 'Wszystkie wydarzenia',
      wsdc: '/pl/wsdc/',
      wsdcLabel: 'Festiwale WSDC',
      bpm: '/pl/bpm/',
      bpmLabel: 'Licznik BPM',
    },
  },
};

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderList(items: readonly AboutCopyItem[]): string {
  return `<ul>${items.map((item) => `<li><strong>${esc(item.title)}</strong> – ${esc(item.text)}</li>`).join('')}</ul>`;
}

export function renderAboutStaticMainHtml(locale: PublicLocale): string {
  const c = ABOUT_COPY[locale];
  const localLine = locale !== 'en' ? `<p>${esc(c.taglineLocalized)}</p>` : '';
  return `<main><p>${esc(c.badge)}</p><h1>You are West Coast Swing</h1><p>${esc(ABOUT_TAGLINE_EN)}</p>${localLine}<p>${esc(c.lead)}</p><section><h2>${esc(c.overviewHeading)}</h2><p>${esc(c.overviewSubtitle)}</p><h3>${esc(c.dancersHeading)}</h3><p>${esc(c.dancersSubtitle)}</p>${renderList(c.dancersItems)}<h3>${esc(c.organizersHeading)}</h3><p>${esc(c.organizersSubtitle)}</p>${renderList(c.organizersItems)}</section><section><h2>${esc(c.principlesHeading)}</h2>${renderList(c.principles)}</section><p><a href="${c.nav.home}">${esc(c.nav.homeLabel)}</a> · <a href="${c.nav.events}">${esc(c.nav.eventsLabel)}</a> · <a href="${c.nav.wsdc}">${esc(c.nav.wsdcLabel)}</a> · <a href="${c.nav.bpm}">${esc(c.nav.bpmLabel)}</a></p></main>`;
}
