import type { PublicLocale } from './i18n.ts';

export interface ForOrganizersLocaleCopy {
  badge: string;
  h1: string;
  intro: string;
  examplesHeading: string;
  examplesSubtitle: string;
  readOnlyNote: string;
  privacyNote: string;
  attributesHeading: string;
  nav: {
    home: string;
    homeLabel: string;
    events: string;
    eventsLabel: string;
    about: string;
    aboutLabel: string;
  };
}

export const FOR_ORGANIZERS_COPY: Record<PublicLocale, ForOrganizersLocaleCopy> = {
  de: {
    badge: 'Für Event-Veranstalter:innen · Kostenlos & ohne Lock-in',
    h1: 'Warteliste & Tickets auf eurer Website einbinden',
    intro:
      'Bezahlung, Role-Balance und Namensänderung bleiben zu 100 % bei euch. Wählt den Weg, der zu eurer Website passt – vom schnellen Link über den kompakten Nudge bis zur eingebetteten Live-Liste – und seht sofort, wie es aussieht.',
    examplesHeading: 'So könnte es auf eurer Website aussehen',
    examplesSubtitle: 'Zwei fiktive Beispiel-Websites in der Gesamtansicht. Klickt auf ein Bild zum Vergrößern.',
    readOnlyNote:
      'Die Pinnwand-Liste ist bewusst nur lesend (sicher & spamfrei): „Eintrag erstellen“ und „Nachricht“ öffnen eure Event-Seite auf sugarpush.dance.',
    privacyNote:
      'Datenschutz: Das Embed zählt ausschließlich anonyme Tagesaufrufe und Klicks pro Domain und Darstellungsform (Liste oder Nudge) – ohne Cookies, IP-Adressen oder Seitenpfade. Links tragen UTM-Parameter (utm_source=embed).',
    attributesHeading: 'Verfügbare Attribute',
    nav: {
      home: '/de/',
      homeLabel: 'Zur Startseite',
      events: '/de/events/',
      eventsLabel: 'Alle Events',
      about: '/de/ueber-uns/',
      aboutLabel: 'Über das Projekt',
    },
  },
  en: {
    badge: 'For event organizers · Free & no lock-in',
    h1: 'Add the Waitlist & Tickets Board to your website',
    intro:
      'Payment, role balance, and name transfers stay 100% with you. Pick what fits your website – from a simple link to a compact nudge or an inline live list – and see instantly how it looks.',
    examplesHeading: 'How it can look on your website',
    examplesSubtitle: 'Two fictional full event websites. Click either preview to enlarge.',
    readOnlyNote:
      'The board list is read-only by design (safe & spam-proof): “New post” and “Message” open your event page on sugarpush.dance.',
    privacyNote:
      'Privacy: the embed only records anonymous daily load and click counts per domain and format (list or nudge) – no cookies, IP addresses, or page paths. Outgoing links carry UTM tags (utm_source=embed).',
    attributesHeading: 'Available attributes',
    nav: {
      home: '/',
      homeLabel: 'Home',
      events: '/events/',
      eventsLabel: 'All Events',
      about: '/about/',
      aboutLabel: 'About',
    },
  },
  fr: {
    badge: 'Pour les organisateurs · Gratuit & sans engagement',
    h1: 'Intégrez le tableau Liste d’attente & Billets sur votre site',
    intro:
      'Paiement, équilibre des rôles et changements de nom restent à 100 % entre vos mains. Choisissez le format adapté à votre site – du simple lien au rappel compact ou à la liste intégrée en direct – et voyez immédiatement le rendu.',
    examplesHeading: 'Aperçu sur votre site web',
    examplesSubtitle: 'Deux sites d’événements fictifs en vue complète. Cliquez sur un aperçu pour l’agrandir.',
    readOnlyNote:
      'La liste du tableau est volontairement en lecture seule (sûre & sans spam) : « Nouvelle annonce » et « Message » ouvrent votre page d’événement sur sugarpush.dance.',
    privacyNote:
      'Confidentialité : le widget ne compte que des affichages et clics journaliers anonymes par domaine et format (liste ou rappel) – sans cookies, adresses IP ni chemins de page. Les liens sortants portent un paramètre UTM (utm_source=embed).',
    attributesHeading: 'Attributs disponibles',
    nav: {
      home: '/fr/',
      homeLabel: 'Accueil',
      events: '/fr/evenements/',
      eventsLabel: 'Tous les événements',
      about: '/fr/a-propos/',
      aboutLabel: 'À propos',
    },
  },
  pl: {
    badge: 'Dla organizatorów · Bezpłatnie i bez zobowiązań',
    h1: 'Dodaj tablicę List oczekujących i Biletów na swoją stronę',
    intro:
      'Płatności, balans ról i zmiany nazwisk w 100% zostają u was. Wybierzcie formę pasującą do waszej strony – od prostego linku, przez zwięzłą wskazówkę, po osadzoną listę na żywo – i od razu zobaczcie podgląd.',
    examplesHeading: 'Tak może to wyglądać na waszej stronie',
    examplesSubtitle: 'Dwie przykładowe, fikcyjne strony wydarzeń. Kliknij podgląd, aby powiększyć.',
    readOnlyNote:
      'Lista na tablicy jest celowo tylko do odczytu (bezpieczna i bez spamu): „Dodaj ogłoszenie” oraz „Wiadomość” otwierają stronę wydarzenia na sugarpush.dance.',
    privacyNote:
      'Prywatność: widget zlicza wyłącznie anonimowe dzienne wyświetlenia i kliknięcia dla domeny i formatu (lista lub wskazówka) – bez cookies, adresów IP i ścieżek stron. Linki wychodzące zawierają tag UTM (utm_source=embed).',
    attributesHeading: 'Dostępne atrybuty',
    nav: {
      home: '/pl/',
      homeLabel: 'Strona główna',
      events: '/pl/wydarzenia/',
      eventsLabel: 'Wszystkie wydarzenia',
      about: '/pl/o-projekcie/',
      aboutLabel: 'O projekcie',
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

export function renderForOrganizersStaticMainHtml(locale: PublicLocale): string {
  const c = FOR_ORGANIZERS_COPY[locale];
  return `<main><p>${esc(c.badge)}</p><h1>${esc(c.h1)}</h1><p>${esc(c.intro)}</p><section><h2>${esc(c.examplesHeading)}</h2><p>${esc(c.examplesSubtitle)}</p></section><section><p>${esc(c.readOnlyNote)}</p><p>${esc(c.privacyNote)}</p></section><section><h2>${esc(c.attributesHeading)}</h2><ul><li><code>event-id</code> / <code>data-event-id</code></li><li><code>event-url</code> / <code>data-event-url</code></li><li><code>lang</code> / <code>data-lang</code></li><li><code>theme</code> / <code>data-theme</code></li><li><code>format</code> / <code>data-format</code></li></ul></section><p><a href="${c.nav.home}">${esc(c.nav.homeLabel)}</a> · <a href="${c.nav.events}">${esc(c.nav.eventsLabel)}</a> · <a href="${c.nav.about}">${esc(c.nav.aboutLabel)}</a></p></main>`;
}
