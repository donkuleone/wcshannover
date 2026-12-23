#!/usr/bin/env node
/**
 * Erzeugt die statischen Einstiegs-HTMLs der drei Pinnwand-Landingpages (nur sugarpush.dance):
 *   <slug>/index.html      (DE, wird beim Build nach /de/<slug>/ verschoben)
 *   en/<slug>/index.html   (EN, wird beim Build nach /<slug>/ verschoben)
 * Der Erklärtext (H1, Einleitung, Schritte, FAQ) steht stabil im HTML; Einträge werden erst im Browser geladen.
 * Aufruf: node scripts/generate-board-landing-html.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ORIGIN = 'https://sugarpush.dance';

const PAGES = [
  {
    preset: 'all',
    slug: 'swap-board',
    og: 'swap-board.png',
    en: {
      title: 'Swap Board – West Coast Swing Ticket Swap & Registration Partners | sugarpush.dance',
      description:
        'Sold out or on the waitlist? Pass on West Coast Swing tickets at face value and find registration partners – free, no fees, community-run.',
      ogTitle: 'Swap Board – Ticket Swap & Registration Partners | sugarpush.dance',
      h1: 'Ticket swap & registration partners for West Coast Swing',
      intro:
        'Sold out? On the waitlist? Or a pass you can’t use? Dancers pass on tickets at face value and find registration partners here – free, without fees, organized by the community.',
      faq: [
        ['What is the swap board?', 'A community notice board attached to every event. Payment and name transfer always stay with the organizer.'],
        ['Does it cost anything?', 'No. The board is free, ad-free and has no brokerage fee.'],
      ],
    },
    de: {
      title: 'Pinnwand – West Coast Swing Ticket-Weitergabe & Anmeldepartner:innen | sugarpush.dance',
      description:
        'Ausverkauft oder auf der Warteliste? Gib West-Coast-Swing-Tickets zum Originalpreis weiter und finde Anmeldepartner:innen – kostenlos, ohne Gebühren, von der Community.',
      ogTitle: 'Pinnwand – Ticket-Weitergabe & Anmeldepartner:innen | sugarpush.dance',
      h1: 'Ticket-Weitergabe & Anmeldepartner:innen für West Coast Swing',
      intro:
        'Ausverkauft? Auf der Warteliste? Oder ein Pass, den du nicht nutzen kannst? Hier geben Tänzer:innen Tickets zum Originalpreis weiter und finden Anmeldepartner:innen – kostenlos, ohne Gebühren, von der Community.',
      faq: [
        ['Was ist die Pinnwand?', 'Eine Community-Pinnwand an jedem Event. Zahlung und Umschreibung bleiben immer beim Veranstalter.'],
        ['Kostet das etwas?', 'Nein. Die Pinnwand ist kostenlos, werbefrei und ohne Vermittlungsgebühr.'],
      ],
    },
  },
  {
    preset: 'tickets',
    slug: 'ticket-swap',
    og: 'ticket-swap.png',
    en: {
      title: 'Ticket Swap – Pass On or Find a West Coast Swing Ticket | sugarpush.dance',
      description:
        'Offer a spare West Coast Swing pass or request one – at face value, free of charge. The organizer handles the official name transfer.',
      ogTitle: 'Ticket Swap – Pass On or Find a WCS Ticket | sugarpush.dance',
      h1: 'Ticket swap for West Coast Swing events',
      intro:
        'A pass left over, or still looking for one? Offer your ticket or request one here – at face value, free of charge. The organizer handles the official name transfer.',
      faq: [
        ['How does a ticket swap work?', 'Post your offer or request on the event’s board, agree on the details by e-mail, and ask the organizer to transfer the name. We never handle payments.'],
        ['Who transfers the ticket?', 'Always the organizer. Ask about the name change early.'],
      ],
    },
    de: {
      title: 'Ticket-Weitergabe – West Coast Swing Pass anbieten oder finden | sugarpush.dance',
      description:
        'Ein West-Coast-Swing-Pass übrig oder noch auf der Suche? Biete dein Ticket an oder frag nach einem – zum Originalpreis und kostenlos.',
      ogTitle: 'Ticket-Weitergabe – WCS Pass anbieten oder finden | sugarpush.dance',
      h1: 'Ticket-Weitergabe für West-Coast-Swing-Events',
      intro:
        'Ein Pass übrig oder noch auf der Suche? Biete dein Ticket an oder frag nach einem – zum Originalpreis und kostenlos. Die offizielle Umschreibung macht der Veranstalter.',
      faq: [
        ['Wie funktioniert die Ticket-Weitergabe?', 'Du trägst Angebot oder Gesuch auf der Pinnwand des Events ein, klärst die Details per E-Mail und bittest den Veranstalter um die Umschreibung. Wir wickeln keine Zahlungen ab.'],
        ['Wer schreibt das Ticket um?', 'Immer der Veranstalter. Sprich die Umschreibung frühzeitig ab.'],
      ],
    },
  },
  {
    preset: 'partner',
    slug: 'partner-search',
    og: 'partner-search.png',
    en: {
      title: 'Registration Partner Search – Skip the West Coast Swing Waitlist | sugarpush.dance',
      description:
        'Separate Leader and Follower waitlists? Find a dancer in the missing role and register together – no dance-partner obligation, free and community-run.',
      ogTitle: 'Registration Partner Search – Skip the WCS Waitlist | sugarpush.dance',
      h1: 'Find a registration partner and skip the waitlist',
      intro:
        'Many West Coast Swing events run separate Leader and Follower waitlists. Find a dancer in the missing role here and register together – no dance-partner obligation.',
      faq: [
        ['How does the partner search help against waitlists?', 'Where registration is in pairs, a Follower waits for a Leader (or vice versa). Post your role, pass type and period; once someone matches, you register together on the organizer’s website.'],
        ['Do we have to dance together?', 'No. The search only helps you register together.'],
      ],
    },
    de: {
      title: 'Anmeldepartner:in finden – West Coast Swing Warteliste umgehen | sugarpush.dance',
      description:
        'Getrennte Leader- und Follower-Wartelisten? Finde eine Person in der fehlenden Rolle und meldet euch gemeinsam an – ohne Tanzpartner-Zwang, kostenlos.',
      ogTitle: 'Anmeldepartner:in finden – WCS Warteliste umgehen | sugarpush.dance',
      h1: 'Anmeldepartner:in finden und an der Warteliste vorbeikommen',
      intro:
        'Viele West-Coast-Swing-Events führen getrennte Leader- und Follower-Wartelisten. Finde hier eine Person in der fehlenden Rolle und meldet euch gemeinsam an – ohne Tanzpartner-Zwang.',
      faq: [
        ['Wie hilft die Partnersuche gegen Wartelisten?', 'Wo paarweise angemeldet wird, wartet eine Follower:in auf eine Leader:in (oder umgekehrt). Trag Rolle, Pass-Typ und Zeitraum ein; sobald jemand passt, meldet ihr euch gemeinsam beim Veranstalter an.'],
        ['Muss man miteinander tanzen?', 'Nein. Die Suche hilft nur bei der gemeinsamen Anmeldung.'],
      ],
    },
  },
];

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function urlFor(slug, locale) {
  return locale === 'de' ? `${ORIGIN}/de/${slug}/` : `${ORIGIN}/${slug}/`;
}

function render(page, locale) {
  const c = page[locale];
  const isDe = locale === 'de';
  const canonical = urlFor(page.slug, locale);
  const home = isDe ? '/de/' : '/';
  const faq = c.faq.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('');
  return `<!DOCTYPE html>
<html lang="${locale}" class="scroll-smooth">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(c.title)}</title>
    <meta name="description" content="${esc(c.description)}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" hreflang="${locale}" href="${canonical}" />
    <link rel="alternate" hreflang="${isDe ? 'en' : 'de'}" href="${urlFor(page.slug, isDe ? 'en' : 'de')}" />
    <link rel="alternate" hreflang="x-default" href="${urlFor(page.slug, 'en')}" />

    <meta property="og:type" content="website" />
    <meta property="og:locale" content="${isDe ? 'de_DE' : 'en_US'}" />
    <meta property="og:site_name" content="Sugar Push" />
    <meta property="og:title" content="${esc(c.ogTitle)}" />
    <meta property="og:description" content="${esc(c.description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ORIGIN}/og/${page.og}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:alt" content="${esc(c.h1)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(c.ogTitle)}" />
    <meta name="twitter:description" content="${esc(c.description)}" />
    <meta name="twitter:image" content="${ORIGIN}/og/${page.og}" />

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet" />

    <script>
        (function () {
            try {
                var saved = localStorage.getItem('wcs-theme');
                var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                if (saved === 'dark' || (!saved && prefersDark)) {
                    document.documentElement.classList.add('dark');
                }
            } catch (err) {}
        })();
    </script>
</head>
<body class="bg-wcsNavy-100 text-wcsNavy-800 dark:bg-wcsNavy-900 dark:text-slate-100 antialiased selection:bg-wcsPink-500 selection:text-white transition-colors duration-200">
    <div id="app" data-board-preset="${page.preset}">
        <main><h1>${esc(c.h1)}</h1><p>${esc(c.intro)}</p>${faq}<p><a href="${home}">${isDe ? 'Zur Startseite' : 'Back to home'}</a></p></main>
    </div>
    <script type="module" src="/src/board-landing-main.tsx"></script>
</body>
</html>
`;
}

for (const page of PAGES) {
  const deDir = path.resolve(process.cwd(), page.slug);
  const enDir = path.resolve(process.cwd(), 'en', page.slug);
  fs.mkdirSync(deDir, { recursive: true });
  fs.mkdirSync(enDir, { recursive: true });
  fs.writeFileSync(path.join(deDir, 'index.html'), render(page, 'de'), 'utf8');
  fs.writeFileSync(path.join(enDir, 'index.html'), render(page, 'en'), 'utf8');
  console.log(`✓ ${page.slug} (DE + EN)`);
}
