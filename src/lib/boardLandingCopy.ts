import type { BoardLandingPreset } from './boardLanding.ts';
import type { PublicLocale } from './i18n.ts';

export interface BoardLandingPresetCopy {
  badge: string;
  h1: string;
  intro: string;
  emptyTitle: string;
  emptyText: string;
  faqQ: string;
  faqA: string;
}

export const BOARD_LANDING_COPY: Record<BoardLandingPreset, Record<PublicLocale, BoardLandingPresetCopy>> = {
  all: {
    en: {
      badge: 'Community board · free · no account',
      h1: 'Ticket swap, partners & hangout for West Coast Swing',
      intro:
        'Spare pass? On the waitlist? Looking for a Strictly partner or friendly faces to travel with? Connect directly with other dancers – private by e-mail, free of fees and without free-text risk.',
      emptyTitle: 'Quiet here right now – your post starts the ball',
      emptyText:
        'Whether it’s a spare ticket, waitlist registration, Strictly partner or social hangout: posting takes about 30 seconds, no account needed.',
      faqQ: 'What is the swap board?',
      faqA: 'A community notice board attached to every event: dancers offer or request tickets and connect for waitlist registration, Strictly competitions or social hangout. Payment and name transfer always stay with the organizer.',
    },
    de: {
      badge: 'Community-Pinnwand · kostenlos · ohne Account',
      h1: 'Tickets, Partner & Anschluss für dein nächstes WCS-Event',
      intro:
        'Pass übrig? Auf der Warteliste? Strictly-Partner gesucht oder Lust, nicht allein anzureisen? Triff andere Tänzer:innen direkt – privat per E-Mail, ohne Gebühren und ohne Freitext-Risiko.',
      emptyTitle: 'Noch ruhig hier – dein Eintrag startet den Ball',
      emptyText:
        'Ob Ticket übrig, auf der Warteliste, Strictly-Partner gesucht oder einfach Lust auf Anschluss: In 30 Sekunden steht dein Eintrag – ohne Account.',
      faqQ: 'Was ist die Pinnwand?',
      faqA: 'Eine Community-Pinnwand an jedem Event: Tänzer:innen geben Tickets weiter oder suchen welche und finden Partner:innen für Warteliste, Strictly oder einfach Social & Anschluss. Zahlung und Umschreibung bleiben immer beim Veranstalter.',
    },
    fr: {
      badge: 'Tableau communautaire · gratuit · sans compte',
      h1: 'Revente de billets, partenaires & rencontres pour le West Coast Swing',
      intro:
        'Un pass en trop ? Sur liste d’attente ? À la recherche d’un partenaire de Strictly ou de personnes avec qui voyager ? Échangez directement entre danseurs – en privé par e-mail, sans frais ni risque de texte libre.',
      emptyTitle: 'C’est calme ici pour l’instant – votre annonce lance la dynamique',
      emptyText:
        'Billet en trop, inscription sur liste d’attente, partenaire de Strictly ou rencontre sociale : publier prend environ 30 secondes, sans compte.',
      faqQ: 'Qu’est-ce que le tableau communautaire ?',
      faqA: 'Un tableau d’annonces rattaché à chaque événement : les danseurs proposent ou recherchent des billets et se connectent pour l’inscription, le Strictly ou les rencontres sociales. Le paiement et le transfert restent toujours gérés par l’organisateur.',
    },
    pl: {
      badge: 'Tablica społeczności · za darmo · bez konta',
      h1: 'Wymiana biletów, partnerzy i spotkania na wydarzenia West Coast Swing',
      intro:
        'Masz wolny pass? Jesteś na liście rezerwowej? Szukasz partnera do Strictly albo towarzystwa na wyjazd? Skontaktuj się bezpośrednio z innymi tancerzami – prywatnie przez e-mail, bez opłat i bez ryzyka wolnego tekstu.',
      emptyTitle: 'Na razie tu cicho – Twój wpis rozpocznie ruch',
      emptyText:
        'Wolny bilet, rejestracja na listę rezerwową, partner do Strictly czy wspólne wyjście: dodanie wpisu trwa ok. 30 sekund, bez konta.',
      faqQ: 'Czym jest ta tablica?',
      faqA: 'To tablica ogłoszeń przypisana do każdego wydarzenia: tancerze oferują lub szukają biletów oraz łączą się w pary na rejestrację, Strictly lub spotkania. Płatność i przepisanie biletu zawsze odbywają się u organizatora.',
    },
  },
  tickets: {
    en: {
      badge: 'Ticket swap · free · no fees',
      h1: 'Ticket swap for West Coast Swing events',
      intro:
        'A pass left over, or still looking for one? Offer your ticket or search flexibly across pass types – free of charge and without fees. The organizer handles the official name transfer.',
      emptyTitle: 'No tickets listed yet – be the first',
      emptyText:
        'Can’t make it? Don’t let your pass go to waste. Post it once and interested dancers contact you by e-mail.',
      faqQ: 'How does a ticket swap work?',
      faqA: 'Post your offer or request on the event’s board, agree on the details with the other person by e-mail, and ask the organizer to transfer the name. We never handle payments or assume liability.',
    },
    de: {
      badge: 'Ticket-Weitergabe · kostenlos · ohne Gebühren',
      h1: 'Ticket-Weitergabe für West-Coast-Swing-Events',
      intro:
        'Ein Pass übrig oder noch auf der Suche? Biete dein Ticket an oder suche flexibel über mehrere Ticket-Arten – kostenlos und ohne Gebühren. Die offizielle Umschreibung macht der Veranstalter.',
      emptyTitle: 'Noch keine Tickets eingetragen – sei die erste Person',
      emptyText:
        'Du kannst nicht kommen? Lass deinen Pass nicht verfallen. Einmal eintragen, interessierte Tänzer:innen melden sich per E-Mail bei dir.',
      faqQ: 'Wie funktioniert die Ticket-Weitergabe?',
      faqA: 'Du trägst Angebot oder Gesuch auf der Pinnwand des Events ein, klärst die Details per E-Mail mit der anderen Person und bittest den Veranstalter um die Umschreibung. Wir wickeln keine Zahlungen ab und übernehmen keine Haftung.',
    },
    fr: {
      badge: 'Revente de billets · gratuit · sans frais',
      h1: 'Revente de billets pour les événements West Coast Swing',
      intro:
        'Un pass en trop ou encore à la recherche d’un billet ? Proposez votre pass ou recherchez parmi plusieurs types de billets – gratuitement et sans frais. Le transfert officiel est géré par l’organisateur.',
      emptyTitle: 'Aucun billet publié pour l’instant – soyez le premier',
      emptyText:
        'Un empêchement ? Ne laissez pas votre pass se perdre. Publiez-le une fois et les danseurs intéressés vous contacteront par e-mail.',
      faqQ: 'Comment fonctionne la revente de billets ?',
      faqA: 'Publiez votre offre ou recherche sur le tableau de l’événement, convenez des détails par e-mail puis demandez le transfert à l’organisateur. Nous ne gérons aucun paiement et n’assumons aucune responsabilité.',
    },
    pl: {
      badge: 'Wymiana biletów · za darmo · bez opłat',
      h1: 'Wymiana biletów na wydarzenia West Coast Swing',
      intro:
        'Masz wolny pass albo wciąż go szukasz? Wystaw swój bilet lub szukaj elastycznie wśród różnych typów passów – za darmo i bez prowizji. Oficjalne przepisanie danych obsługuje organizator.',
      emptyTitle: 'Nie ma jeszcze żadnych biletów – bądź pierwszą osobą',
      emptyText:
        'Nie możesz pojechać? Nie pozwól, żeby pass przepadł. Dodaj wpis raz, a zainteresowani tancerze napiszą do Ciebie mailem.',
      faqQ: 'Jak działa wymiana biletów?',
      faqA: 'Dodajesz ofertę lub poszukiwanie na tablicy wydarzenia, ustalasz szczegóły mailem i prosisz organizatora o przepisanie biletu. Nie pośredniczymy w płatnościach i nie ponosimy odpowiedzialności.',
    },
  },
  partner: {
    en: {
      badge: 'Registration · Strictly · Social hangout',
      h1: 'Find dance partners for your next WCS event',
      intro:
        'Register together to skip the waitlist, team up for Strictly Swing or meet friendly faces if you travel solo – smart role matching handles the pairing automatically.',
      emptyTitle: 'Nobody is searching yet – be the first',
      emptyText:
        'Registration, Strictly or travelling alone? One post lets matching dancers find you in seconds.',
      faqQ: 'How does the partner search work?',
      faqA: 'Pick why you’re looking (registration, Strictly, social hangout – multiple choices possible) and your role. Smart matching automatically pairs Leaders and Followers across offers and requests.',
    },
    de: {
      badge: 'Anmeldung · Strictly · Social & Anschluss',
      h1: 'Tanzpartner:innen für dein nächstes WCS-Event finden',
      intro:
        'Meldet euch gemeinsam gegen die Warteliste an, findet ein Paar für Strictly Swing oder knüpft vorab Kontakte für alleinige Anreisen – unser Rollen-Matching zeigt automatisch passende Treffer.',
      emptyTitle: 'Noch sucht niemand – sei die erste Person',
      emptyText:
        'Anmeldung, Strictly oder allein unterwegs? Mit einem Eintrag finden dich passende Tänzer:innen sofort.',
      faqQ: 'Wie funktioniert die Partnersuche?',
      faqA: 'Wähle deinen Zweck (Anmeldung, Strictly, Social & Anschluss – auch kombiniert) und deine Rolle. Das Smart-Matching zeigt dir automatisch passende Angebote und Gesuche in der Gegenrolle.',
    },
    fr: {
      badge: 'Inscription · Strictly · Social & rencontres',
      h1: 'Trouvez un partenaire pour votre prochain événement WCS',
      intro:
        'Inscrivez-vous à deux pour éviter la liste d’attente, formez un duo en Strictly Swing ou rencontrez du monde si vous voyagez seul – le matching des rôles s’occupe du reste.',
      emptyTitle: 'Personne ne cherche encore – soyez le premier',
      emptyText:
        'Inscription, Strictly ou voyage en solo ? Une seule annonce suffit pour être trouvé en quelques secondes.',
      faqQ: 'Comment fonctionne la recherche de partenaire ?',
      faqA: 'Choisissez votre objectif (inscription, Strictly, social – choix multiples possibles) et votre rôle. Le matching associe automatiquement Leaders et Followers.',
    },
    pl: {
      badge: 'Rejestracja · Strictly · Social i spotkania',
      h1: 'Znajdź partnera na kolejne wydarzenie WCS',
      intro:
        'Zapiszcie się razem, aby ominąć listę rezerwową, dobierzcie się do Strictly Swing albo poznajcie inne osoby, jeśli jedziecie solo – inteligentne dopasowanie ról zrobi resztę.',
      emptyTitle: 'Nikt jeszcze nie szuka – bądź pierwszą osobą',
      emptyText:
        'Rejestracja, Strictly czy wyjazd solo? Jeden wpis wystarczy, żeby pasujące osoby znalazły Cię w kilka sekund.',
      faqQ: 'Jak działa szukanie partnera?',
      faqA: 'Wybierz cel (rejestracja, Strictly, spotkania – można zaznaczyć kilka) oraz swoją rolę. Dopasowanie automatycznie łączy Leaderów i Followerów.',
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

function getNavLinks(locale: PublicLocale): {
  home: string;
  homeLabel: string;
  all: string;
  allLabel: string;
  tickets: string;
  ticketsLabel: string;
  partner: string;
  partnerLabel: string;
  faqHeading: string;
  forOrg: string;
  forOrgLabel: string;
} {
  if (locale === 'de') {
    return {
      home: '/de/',
      homeLabel: 'Startseite',
      all: '/de/pinnwand/',
      allLabel: 'Alle Pinnwand-Einträge',
      tickets: '/de/ticket-tausch/',
      ticketsLabel: 'Ticket-Weitergabe',
      partner: '/de/partnersuche/',
      partnerLabel: 'Partnersuche',
      faqHeading: 'Häufige Fragen',
      forOrg: '/de/fuer-veranstalter/',
      forOrgLabel: 'Für Veranstalter:innen',
    };
  }
  if (locale === 'fr') {
    return {
      home: '/fr/',
      homeLabel: 'Accueil',
      all: '/fr/tableau/',
      allLabel: 'Toutes les annonces',
      tickets: '/fr/revente-billets/',
      ticketsLabel: 'Revente de billets',
      partner: '/fr/recherche-partenaire/',
      partnerLabel: 'Recherche de partenaire',
      faqHeading: 'Questions fréquentes',
      forOrg: '/fr/pour-les-organisateurs/',
      forOrgLabel: 'Pour les organisateurs',
    };
  }
  if (locale === 'pl') {
    return {
      home: '/pl/',
      homeLabel: 'Strona główna',
      all: '/pl/tablica/',
      allLabel: 'Wszystkie ogłoszenia',
      tickets: '/pl/wymiana-biletow/',
      ticketsLabel: 'Wymiana biletów',
      partner: '/pl/szukaj-partnera/',
      partnerLabel: 'Szukanie partnera',
      faqHeading: 'Często zadawane pytania',
      forOrg: '/pl/dla-organizatorow/',
      forOrgLabel: 'Dla organizatorów',
    };
  }
  return {
    home: '/',
    homeLabel: 'Home',
    all: '/swap-board/',
    allLabel: 'All board posts',
    tickets: '/ticket-swap/',
    ticketsLabel: 'Ticket swap',
    partner: '/partner-search/',
    partnerLabel: 'Partner search',
    faqHeading: 'Frequently asked questions',
    forOrg: '/for-organizers/',
    forOrgLabel: 'For organizers',
  };
}

export function renderBoardLandingStaticMainHtml(
  preset: BoardLandingPreset,
  locale: PublicLocale,
): string {
  const c = BOARD_LANDING_COPY[preset][locale];
  const allCopy = BOARD_LANDING_COPY.all[locale];
  const ticketsCopy = BOARD_LANDING_COPY.tickets[locale];
  const partnerCopy = BOARD_LANDING_COPY.partner[locale];
  const nav = getNavLinks(locale);
  const secondaryFaq = preset === 'all' ? [ticketsCopy, partnerCopy] : [allCopy];

  return `<main><p>${esc(c.badge)}</p><h1>${esc(c.h1)}</h1><p>${esc(c.intro)}</p><section><h2>${esc(c.emptyTitle)}</h2><p>${esc(c.emptyText)}</p></section><section><h2>${esc(nav.faqHeading)}</h2><h3>${esc(c.faqQ)}</h3><p>${esc(c.faqA)}</p>${secondaryFaq
    .map((item) => `<h3>${esc(item.faqQ)}</h3><p>${esc(item.faqA)}</p>`)
    .join('')}</section><p><a href="${nav.home}">${esc(nav.homeLabel)}</a> · <a href="${nav.all}">${esc(nav.allLabel)}</a> · <a href="${nav.tickets}">${esc(nav.ticketsLabel)}</a> · <a href="${nav.partner}">${esc(nav.partnerLabel)}</a> · <a href="${nav.forOrg}">${esc(nav.forOrgLabel)}</a></p></main>`;
}

export function buildBoardLandingFaqJsonLd(
  preset: BoardLandingPreset,
  locale: PublicLocale,
): Record<string, unknown> {
  const c = BOARD_LANDING_COPY[preset][locale];
  const items =
    preset === 'all'
      ? [c, BOARD_LANDING_COPY.tickets[locale], BOARD_LANDING_COPY.partner[locale]]
      : [c, BOARD_LANDING_COPY.all[locale]];
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.faqQ,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.faqA,
      },
    })),
  };
}
