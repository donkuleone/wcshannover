/**
 * E-Mail-Benachrichtigungen für neue Cloudflare-D1-Eingänge via Resend (Free Tier: 3.000/Mo, 0 €).
 * Aktiviert sich automatisch, sobald `RESEND_API_KEY` und `NOTIFY_EMAIL_TO` im Pages-Projekt gesetzt sind.
 */
import type { EditQuickActionLinks } from './editTokens.ts';
import {
  renderMailBulletList,
  renderMailButtonGroup,
  renderMailLayout,
  renderMailNoteBox,
  renderMailParagraph,
} from './mailHtml.ts';
import type {
  NormalizedContactMessage,
  NormalizedEventSubmission,
  NormalizedWhatsappRequest,
} from './d1Submit.ts';

export const ADMIN_BASE_URL = 'https://sugarpush.dance/admin/';
export const DEFAULT_NOTIFY_FROM = 'Sugar Push <noreply@sugarpush.dance>';
export const DEFAULT_NOTIFY_ADDRESS = 'noreply@sugarpush.dance';
export const HANNOVER_NOTIFY_ADDRESS = 'noreply@wcs-hannover.de';
export const HANNOVER_REPLY_TO_ADDRESS = 'kontakt@wcs-hannover.de';

export interface BrandMailMeta {
  brand: 'hannover' | 'sugarpush';
  brandName: string;
  from: string;
  baseUrl: string;
}

export function resolveBrandMailMeta(sourceBrand?: unknown): BrandMailMeta {
  const normalized = String(sourceBrand || '').trim().toLowerCase();
  if (normalized === 'sugarpush' || normalized === 'sugarpush.dance') {
    return {
      brand: 'sugarpush',
      brandName: 'Sugar Push',
      from: `Sugar Push <${DEFAULT_NOTIFY_ADDRESS}>`,
      baseUrl: 'https://sugarpush.dance',
    };
  }
  return {
    brand: 'hannover',
    brandName: 'WCS Hannover',
    from: `WCS Hannover <${HANNOVER_NOTIFY_ADDRESS}>`,
    baseUrl: 'https://www.wcs-hannover.de',
  };
}

export function resolveAdminBaseUrl(sourceBrand?: unknown): string {
  return `${resolveBrandMailMeta(sourceBrand).baseUrl}/admin/`;
}

export interface NotificationEmail {
  from?: string;
  subject: string;
  text: string;
  reviewUrl: string;
}

export interface SubmitterDecisionEmail {
  from: string;
  subject: string;
  text: string;
  html?: string;
}

function getBrandAccentColor(brand: 'hannover' | 'sugarpush'): string {
  return brand === 'sugarpush' ? '#4f46e5' : '#0f766e';
}

const MODE_LABELS: Record<string, string> = {
  social: 'Social / Party (Schnellmeldung)',
  kurs: 'Regelmäßiger Kurs',
  workshop: 'Workshop / Festival',
  detailed: 'Ausführlich / Sonstiges',
  link: 'Nur Link geteilt',
};

export function buildEventSubmissionEmail(data: NormalizedEventSubmission): NotificationEmail {
  const brandMeta = resolveBrandMailMeta(data.payload.sourceBrand);
  const reviewUrl = `${brandMeta.baseUrl}/admin/?tab=submissions`;
  const datePart = data.datum
    ? `${data.datum}${data.endDatum ? ` – ${data.endDatum}` : ''}`
    : 'ohne Datum';
  const modeKey = String(data.payload.mode || '');
  const modeLabel = MODE_LABELS[modeKey] || '';
  const submitterEmail = String(data.payload.submitterEmail || '').trim();
  const subject = `Neue WCS-Event-Meldung: ${data.titel}${data.datum ? ` (${data.datum})` : ''}`;

  const lines = [
    'Es ist eine neue Event-Meldung in der Cloudflare-D1-Warteschlange eingegangen:',
    '',
    ...(modeLabel ? [`Meldeart: ${modeLabel}`] : []),
    `Herkunft: ${brandMeta.brandName} (${brandMeta.baseUrl.replace(/^https?:\/\/(www\.)?/, '')})`,
    ...(submitterEmail ? [`Rückmelde-E-Mail: ${submitterEmail}`] : []),
    `Titel: ${data.titel}`,
    ...(data.payload.kategorie ? [`Kategorie: ${String(data.payload.kategorie)}`] : []),
    `Datum: ${datePart}`,
    ...(data.payload.uhrzeit ? [`Uhrzeit: ${String(data.payload.uhrzeit)}`] : []),
    ...(data.payload.wiederholung ? [`Wiederholung: ${String(data.payload.wiederholung)}`] : []),
    `Ort: ${data.ort || '—'}`,
    ...(data.payload.mapsUrl ? [`Google Maps: ${String(data.payload.mapsUrl)}`] : []),
    ...(data.payload.lat != null && data.payload.lng != null
      ? [`Koordinaten: ${String(data.payload.lat)}, ${String(data.payload.lng)}`]
      : []),
    `Veranstalter: ${data.veranstalter || '—'}`,
    ...(data.payload.trainer ? [`Trainer*innen: ${String(data.payload.trainer)}`] : []),
    ...(data.payload.inkl_party ? [`Inkl. Party: ${String(data.payload.inkl_party)}`] : []),
    ...(data.payload.anmeldung_modus ? [`Anmeldemodus: ${String(data.payload.anmeldung_modus)}`] : []),
    `Website: ${String(data.payload.website || '—')}`,
    `Anmeldung: ${String(data.payload.anmeldung || '—')}`,
    ...(data.payload.quelle ? [`Quelle: ${String(data.payload.quelle)}`] : []),
    `Beschreibung: ${String(data.payload.beschreibung || '—')}`,
    `ID: ${data.id}`,
    '',
    `Direkt prüfen & freigeben: ${reviewUrl}`,
  ];

  return {
    from: brandMeta.from,
    subject,
    text: lines.join('\n'),
    reviewUrl,
  };
}

export type MailLocale = 'de' | 'en';
export type PublicMailLocale = 'de' | 'en' | 'fr' | 'pl';

/** Sprache der Mail an Melder:innen: explizit (`payload.locale`), sonst Brand-Standard (Sugar Push EN, Hannover DE). */
export function resolveMailLocale(locale: unknown, sourceBrand?: unknown): MailLocale {
  const normalized = String(locale || '').trim().toLowerCase();
  if (normalized === 'de' || normalized === 'en') return normalized;
  return resolveBrandMailMeta(sourceBrand).brand === 'sugarpush' ? 'en' : 'de';
}

/** Erweiterte Mail-Sprache für Double-Opt-In-/Vertrauensmails (DE/EN/FR/PL), sonst Brand-Standard. */
export function resolvePublicMailLocale(locale: unknown, sourceBrand?: unknown): PublicMailLocale {
  const normalized = String(locale || '').trim().toLowerCase();
  if (normalized === 'de' || normalized === 'en' || normalized === 'fr' || normalized === 'pl') {
    return normalized;
  }
  return resolveBrandMailMeta(sourceBrand).brand === 'sugarpush' ? 'en' : 'de';
}

export function buildSubmissionDecisionEmail(params: {
  decision: 'approved' | 'rejected';
  titel: string;
  eventUrl?: string | null;
  editUrl?: string | null;
  editActionLinks?: EditQuickActionLinks | null;
  reviewNote?: string;
  sourceBrand?: unknown;
  locale?: unknown;
}): SubmitterDecisionEmail {
  const brandMeta = resolveBrandMailMeta(params.sourceBrand);
  const locale = resolveMailLocale(params.locale, params.sourceBrand);
  const note = String(params.reviewNote || '').trim();
  const titel = String(params.titel || (locale === 'en' ? 'your event' : 'deine Veranstaltung')).trim();
  const editUrl = String(params.editUrl || params.editActionLinks?.editUrl || '').trim();
  const actionLinks = params.editActionLinks || null;

  if (locale === 'en') {
    if (params.decision === 'approved') {
      const targetUrl = String(params.eventUrl || '').trim() || `${brandMeta.baseUrl}/events/`;
      const subject = `Approved: ${titel} (${brandMeta.brandName})`;
      const lines = [
        'Hello,',
        '',
        `thank you for your submission! Your event “${titel}” has been reviewed and published on ${brandMeta.brandName}.`,
        '',
        `Link to your event: ${targetUrl}`,
        ...(editUrl
          ? [
              '',
              'Update your event yourself later (no account needed):',
              editUrl,
              ...(actionLinks
                ? [
                    'Quick links (open pre-filled for confirmation):',
                    `• Sold out: ${actionLinks.soldOutUrl}`,
                    `• Waitlist: ${actionLinks.waitlistUrl}`,
                    `• Cancelled: ${actionLinks.cancelledUrl}`,
                  ]
                : []),
              'Tip for organizing teams: forward this email to your team or store the link together, so you can keep the event up to date as a group. Ticket status and time changes go live right away; links, title and category are reviewed first.',
            ]
          : []),
        '',
        'Note: if the link is not reachable right after this email arrives, please try again in a few minutes (the static detail page is updated automatically).',
        ...(note ? ['', `Note from the editors: ${note}`] : []),
        '',
        'If you have questions or want changes, just reply to this email.',
        '',
        'Best regards,',
        `Your ${brandMeta.brandName} team`,
      ];
      const accent = getBrandAccentColor(brandMeta.brand);
      const html = renderMailLayout({
        brandName: brandMeta.brandName,
        accentColor: accent,
        lang: 'en',
        bodyHtml: [
          renderMailParagraph('Hello,'),
          renderMailParagraph(
            `thank you for your submission! Your event “${titel}” has been reviewed and published on ${brandMeta.brandName}.`,
          ),
          renderMailButtonGroup(
            '',
            [
              { label: 'View event', url: targetUrl, variant: 'primary' },
              ...(editUrl
                ? [{ label: 'Update event', url: editUrl, variant: 'secondary' as const }]
                : []),
            ],
            accent,
          ),
          ...(editUrl && actionLinks
            ? [
                renderMailButtonGroup(
                  'Quick actions (open pre-filled for confirmation):',
                  [
                    { label: 'Sold out', url: actionLinks.soldOutUrl, variant: 'secondary' },
                    { label: 'Waitlist', url: actionLinks.waitlistUrl, variant: 'secondary' },
                    { label: 'Cancel event', url: actionLinks.cancelledUrl, variant: 'danger' },
                  ],
                  accent,
                ),
              ]
            : []),
          ...(editUrl
            ? [
                renderMailParagraph(
                  'Tip for organizing teams: forward this email to your team to keep the event up to date together. Ticket status and time changes go live right away; links, title and category are reviewed first.',
                  true,
                ),
              ]
            : []),
          renderMailParagraph(
            'Note: if the link is not reachable right after this email arrives, please try again in a few minutes (the static detail page is updated automatically).',
            true,
          ),
          ...(note ? [renderMailNoteBox('Note from the editors', note)] : []),
          renderMailParagraph('If you have questions or want changes, just reply to this email.'),
          renderMailParagraph(`Best regards – Your ${brandMeta.brandName} team`),
        ].join(''),
        footerText: `${brandMeta.brandName} · ${brandMeta.baseUrl.replace(/^https?:\/\/(www\.)?/, '')}`,
      });
      return { from: brandMeta.from, subject, text: lines.join('\n'), html };
    }

    const subject = `Feedback on your submission: ${titel} (${brandMeta.brandName})`;
    const lines = [
      'Hello,',
      '',
      `thank you for your submission “${titel}”. After review, we unfortunately cannot publish the entry on ${brandMeta.brandName} at the moment.`,
      ...(note ? ['', `Reason / note: ${note}`] : []),
      '',
      'If you have questions or want to add missing details, simply reply to this email.',
      '',
      'Best regards,',
      `Your ${brandMeta.brandName} team`,
    ];
    return { from: brandMeta.from, subject, text: lines.join('\n') };
  }

  if (params.decision === 'approved') {
    const targetUrl = String(params.eventUrl || '').trim() || `${brandMeta.baseUrl}/events/`;
    const subject = `Freigegeben: ${titel} (${brandMeta.brandName})`;
    const lines = [
      'Hallo,',
      '',
      `vielen Dank für deine Meldung! Deine Veranstaltung „${titel}“ wurde geprüft und auf ${brandMeta.brandName} freigegeben.`,
      '',
      `Link zur Veranstaltung: ${targetUrl}`,
      ...(editUrl
        ? [
            '',
            'Event später selbst aktualisieren (ohne Account):',
            editUrl,
            ...(actionLinks
              ? [
                  'Schnell-Links (öffnen vorausgefüllt zur Bestätigung):',
                  `• Ausverkauft: ${actionLinks.soldOutUrl}`,
                  `• Warteliste: ${actionLinks.waitlistUrl}`,
                  `• Absagen: ${actionLinks.cancelledUrl}`,
                ]
              : []),
            'Tipp für Orga-Teams: Du kannst diese E-Mail einfach an dein Team weiterleiten oder den Link gemeinsam ablegen, um das Event systematisch aktuell zu halten. Ticket-Status und Uhrzeit gehen sofort live; Links, Titel und Kategorie werden vorab kurz geprüft.',
          ]
        : []),
      '',
      'Hinweis: Falls der Link direkt nach dem Eintreffen dieser E-Mail noch nicht erreichbar ist, versuche es bitte in wenigen Minuten noch einmal (die statische Detailseite wird automatisch aktualisiert).',
      ...(note ? ['', `Hinweis der Redaktion: ${note}`] : []),
      '',
      `Bei Fragen oder Änderungswünschen kannst du einfach auf diese E-Mail antworten.`,
      '',
      'Viele Grüße',
      `Dein ${brandMeta.brandName}-Team`,
    ];
    const accent = getBrandAccentColor(brandMeta.brand);
    const html = renderMailLayout({
      brandName: brandMeta.brandName,
      accentColor: accent,
      lang: 'de',
      bodyHtml: [
        renderMailParagraph('Hallo,'),
        renderMailParagraph(
          `vielen Dank für deine Meldung! Deine Veranstaltung „${titel}“ wurde geprüft und auf ${brandMeta.brandName} freigegeben.`,
        ),
        renderMailButtonGroup(
          '',
          [
            { label: 'Veranstaltung ansehen', url: targetUrl, variant: 'primary' },
            ...(editUrl
              ? [{ label: 'Event bearbeiten', url: editUrl, variant: 'secondary' as const }]
              : []),
          ],
          accent,
        ),
        ...(editUrl && actionLinks
          ? [
              renderMailButtonGroup(
                'Schnell-Aktionen (öffnen vorausgefüllt zur Bestätigung):',
                [
                  { label: 'Ausverkauft', url: actionLinks.soldOutUrl, variant: 'secondary' },
                  { label: 'Warteliste', url: actionLinks.waitlistUrl, variant: 'secondary' },
                  { label: 'Absagen', url: actionLinks.cancelledUrl, variant: 'danger' },
                ],
                accent,
              ),
            ]
          : []),
        ...(editUrl
          ? [
              renderMailParagraph(
                'Tipp für Orga-Teams: Leite diese E-Mail einfach an dein Team weiter, um das Event gemeinsam aktuell zu halten. Ticket-Status und Uhrzeit gehen sofort live; Links, Titel und Kategorie werden vorab kurz geprüft.',
                true,
              ),
            ]
          : []),
        renderMailParagraph(
          'Hinweis: Falls der Link direkt nach dem Eintreffen dieser E-Mail noch nicht erreichbar ist, versuche es bitte in wenigen Minuten noch einmal (die statische Detailseite wird automatisch aktualisiert).',
          true,
        ),
        ...(note ? [renderMailNoteBox('Hinweis der Redaktion', note)] : []),
        renderMailParagraph('Bei Fragen oder Änderungswünschen kannst du einfach auf diese E-Mail antworten.'),
        renderMailParagraph(`Viele Grüße – Dein ${brandMeta.brandName}-Team`),
      ].join(''),
      footerText: `${brandMeta.brandName} · ${brandMeta.baseUrl.replace(/^https?:\/\/(www\.)?/, '')}`,
    });
    return { from: brandMeta.from, subject, text: lines.join('\n'), html };
  }

  const subject = `Rückmeldung zu deiner Meldung: ${titel} (${brandMeta.brandName})`;
  const lines = [
    'Hallo,',
    '',
    `vielen Dank für deine Meldung zu „${titel}“. Nach der Prüfung können wir den Eintrag aktuell leider nicht auf ${brandMeta.brandName} veröffentlichen.`,
    ...(note ? ['', `Begründung / Hinweis: ${note}`] : []),
    '',
    'Falls du Rückfragen hast oder fehlende Angaben nachreichen möchtest, antworte einfach direkt auf diese E-Mail.',
    '',
    'Viele Grüße',
    `Dein ${brandMeta.brandName}-Team`,
  ];
  return { from: brandMeta.from, subject, text: lines.join('\n') };
}
/**
 * Bestätigungs-Mail für Community Heroes: Nach Klick auf den Link wird die Meldung direkt veröffentlicht
 * (Double-Opt-in – schützt vor gefälschten Absender-Adressen).
 */
export function buildSubmissionVerifyEmail(params: {
  titel: string;
  verifyUrl: string;
  sourceBrand?: unknown;
  locale?: unknown;
}): SubmitterDecisionEmail {
  const brandMeta = resolveBrandMailMeta(params.sourceBrand);
  const locale = resolvePublicMailLocale(params.locale, params.sourceBrand);
  const titel = String(params.titel || '').trim();
  const accent = getBrandAccentColor(brandMeta.brand);
  const footerText = `${brandMeta.brandName} · ${brandMeta.baseUrl.replace(/^https?:\/\/(www\.)?/, '')}`;

  if (locale === 'fr') {
    return {
      from: brandMeta.from,
      subject: `Merci de confirmer pour publier : ${titel} (${brandMeta.brandName})`,
      text: [
        'Bonjour,',
        '',
        `merci d’avoir proposé « ${titel} » – en tant que Community Hero, votre événement peut être publié immédiatement.`,
        'Merci de confirmer que cette proposition vient bien de vous :',
        '',
        params.verifyUrl,
        '',
        'Après confirmation, l’événement est mis en ligne aussitôt (lien valable 48 heures). Si vous n’êtes pas à l’origine de cet envoi, ignorez simplement cet e-mail – rien ne sera publié.',
        '',
        'Avec toute notre reconnaissance,',
        `L’équipe ${brandMeta.brandName}`,
      ].join('\n'),
      html: renderMailLayout({
        brandName: brandMeta.brandName,
        accentColor: accent,
        lang: 'fr',
        bodyHtml: [
          renderMailParagraph('Bonjour,'),
          renderMailParagraph(
            `merci d’avoir proposé « ${titel} » – en tant que Community Hero, votre événement peut être publié immédiatement.`,
          ),
          renderMailButtonGroup(
            '',
            [{ label: 'Confirmer et publier', url: params.verifyUrl, variant: 'primary' }],
            accent,
          ),
          renderMailParagraph(
            'Après confirmation, l’événement est mis en ligne aussitôt (lien valable 48 heures). Si vous n’êtes pas à l’origine de cet envoi, ignorez simplement cet e-mail – rien ne sera publié.',
            true,
          ),
        ].join(''),
        footerText,
      }),
    };
  }
  if (locale === 'pl') {
    return {
      from: brandMeta.from,
      subject: `Potwierdź publikację: ${titel} (${brandMeta.brandName})`,
      text: [
        'Cześć,',
        '',
        `dziękujemy za zgłoszenie „${titel}” – jako Community Hero możesz opublikować wydarzenie od razu.`,
        'Potwierdź proszę, że to zgłoszenie pochodzi od Ciebie:',
        '',
        params.verifyUrl,
        '',
        'Po potwierdzeniu wydarzenie pojawi się natychmiast na stronie (link jest ważny 48 godzin). Jeśli to nie Ty wysłałeś(-aś) to zgłoszenie, po prostu zignoruj tę wiadomość – nic nie zostanie opublikowane.',
        '',
        'Z podziękowaniami,',
        `Zespół ${brandMeta.brandName}`,
      ].join('\n'),
      html: renderMailLayout({
        brandName: brandMeta.brandName,
        accentColor: accent,
        lang: 'pl',
        bodyHtml: [
          renderMailParagraph('Cześć,'),
          renderMailParagraph(
            `dziękujemy za zgłoszenie „${titel}” – jako Community Hero możesz opublikować wydarzenie od razu.`,
          ),
          renderMailButtonGroup(
            '',
            [{ label: 'Potwierdź i opublikuj', url: params.verifyUrl, variant: 'primary' }],
            accent,
          ),
          renderMailParagraph(
            'Po potwierdzeniu wydarzenie pojawi się natychmiast na stronie (link jest ważny 48 godzin). Jeśli to nie Ty wysłałeś(-aś) to zgłoszenie, po prostu zignoruj tę wiadomość – nic nie zostanie opublikowane.',
            true,
          ),
        ].join(''),
        footerText,
      }),
    };
  }
  if (locale === 'en') {
    return {
      from: brandMeta.from,
      subject: `Please confirm to publish: ${titel} (${brandMeta.brandName})`,
      text: [
        'Hi,',
        '',
        `thanks for submitting “${titel}” – as a Community Hero your event can go live right away.`,
        'Please confirm that this submission is from you:',
        '',
        params.verifyUrl,
        '',
        'After your confirmation the event is published immediately (the link is valid for 48 hours). If you did not submit this event, simply ignore this email – nothing will be published.',
        '',
        'With gratitude,',
        `Your ${brandMeta.brandName} team`,
      ].join('\n'),
      html: renderMailLayout({
        brandName: brandMeta.brandName,
        accentColor: accent,
        lang: 'en',
        bodyHtml: [
          renderMailParagraph('Hi,'),
          renderMailParagraph(
            `thanks for submitting “${titel}” – as a Community Hero your event can go live right away.`,
          ),
          renderMailButtonGroup(
            '',
            [{ label: 'Confirm and publish', url: params.verifyUrl, variant: 'primary' }],
            accent,
          ),
          renderMailParagraph(
            'After your confirmation the event is published immediately (the link is valid for 48 hours). If you did not submit this event, simply ignore this email – nothing will be published.',
            true,
          ),
        ].join(''),
        footerText,
      }),
    };
  }
  return {
    from: brandMeta.from,
    subject: `Bitte bestätigen, damit es live geht: ${titel} (${brandMeta.brandName})`,
    text: [
      'Hallo,',
      '',
      `danke für deine Meldung „${titel}“ – als Community Hero kann dein Event sofort live gehen.`,
      'Bitte bestätige kurz, dass die Meldung von dir stammt:',
      '',
      params.verifyUrl,
      '',
      'Nach deiner Bestätigung wird das Event direkt veröffentlicht (der Link ist 48 Stunden gültig). Falls du dieses Event nicht gemeldet hast, ignoriere diese E-Mail einfach – es wird dann nichts veröffentlicht.',
      '',
      'Mit Dank,',
      `Dein ${brandMeta.brandName}-Team`,
    ].join('\n'),
    html: renderMailLayout({
      brandName: brandMeta.brandName,
      accentColor: getBrandAccentColor(brandMeta.brand),
      lang: 'de',
      bodyHtml: [
        renderMailParagraph('Hallo,'),
        renderMailParagraph(
          `danke für deine Meldung „${titel}“ – als Community Hero kann dein Event sofort live gehen.`,
        ),
        renderMailButtonGroup(
          '',
          [{ label: 'Veröffentlichung bestätigen', url: params.verifyUrl, variant: 'primary' }],
          getBrandAccentColor(brandMeta.brand),
        ),
        renderMailParagraph(
          'Nach deiner Bestätigung wird das Event direkt veröffentlicht (der Link ist 48 Stunden gültig). Falls du dieses Event nicht gemeldet hast, ignoriere diese E-Mail einfach – es wird dann nichts veröffentlicht.',
          true,
        ),
      ].join(''),
      footerText: `${brandMeta.brandName} · ${brandMeta.baseUrl.replace(/^https?:\/\/(www\.)?/, '')}`,
    }),
  };
}
/** Mail an Antragsteller:innen des Community-Hero-Status (Freigabe/Ablehnung), DE/EN je Sprache der Anfrage. */
export function buildHeroDecisionEmail(params: {
  decision: 'approved' | 'rejected';
  name: string;
  editUrl?: string | null;
  sourceBrand?: unknown;
  locale?: unknown;
  note?: string;
}): SubmitterDecisionEmail {
  const brandMeta = resolveBrandMailMeta(params.sourceBrand);
  const locale = resolveMailLocale(params.locale, params.sourceBrand);
  const name = String(params.name || '').trim();
  const note = String(params.note || '').trim();
  const editUrl = String(params.editUrl || '').trim();

  if (locale === 'en') {
    if (params.decision === 'approved') {
      return {
        from: brandMeta.from,
        subject: `🦸 Welcome, Community Hero! (${brandMeta.brandName})`,
        text: [
          name ? `Hi ${name},` : 'Hi,',
          '',
          `thank you – for your time, your energy and everything you do for the dance community. We are happy to welcome you as a Community Hero on ${brandMeta.brandName}! 🦸`,
          '',
          'What changes for you:',
          '• Changes to your events now go live immediately – no review step in between (we only take a quick look if a link looks suspicious).',
          '• Use the same edit link as before to keep your events up to date. Share it with your team if you organize together.',
          ...(editUrl ? ['', `Your edit link: ${editUrl}`] : []),
          '• New events: after submitting you get a short confirmation email – one click and your event goes live immediately (similar events or suspicious links are still checked by us).',
          ...(note ? ['', `A personal note: ${note}`] : []),
          '',
          'Communities live from people like you. If you have ideas, questions or want to tell us what you need, just reply to this email.',
          '',
          'With gratitude,',
          `Your ${brandMeta.brandName} team`,
        ].join('\n'),
        html: renderMailLayout({
          brandName: brandMeta.brandName,
          accentColor: getBrandAccentColor(brandMeta.brand),
          lang: 'en',
          bodyHtml: [
            renderMailParagraph(name ? `Hi ${name},` : 'Hi,'),
            renderMailParagraph(
              `thank you – for your time, your energy and everything you do for the dance community. We are happy to welcome you as a Community Hero on ${brandMeta.brandName}! 🦸`,
            ),
            renderMailBulletList([
              'Changes to your events now go live immediately – no review step in between (we only take a quick look if a link looks suspicious).',
              'Use the same edit link as before to keep your events up to date. Share it with your team if you organize together.',
              'New events: after submitting you get a short confirmation email – one click and your event goes live immediately.',
            ]),
            ...(editUrl
              ? [
                  renderMailButtonGroup(
                    '',
                    [{ label: 'Open your edit link', url: editUrl, variant: 'primary' }],
                    getBrandAccentColor(brandMeta.brand),
                  ),
                ]
              : []),
            ...(note ? [renderMailNoteBox('A personal note', note)] : []),
            renderMailParagraph(
              'Communities live from people like you. If you have ideas, questions or want to tell us what you need, just reply to this email.',
            ),
          ].join(''),
          footerText: `${brandMeta.brandName} · ${brandMeta.baseUrl.replace(/^https?:\/\/(www\.)?/, '')}`,
        }),
      };
    }
    return {
      from: brandMeta.from,
      subject: `About your Community Hero request (${brandMeta.brandName})`,
      text: [
        name ? `Hi ${name},` : 'Hi,',
        '',
        `thank you for your interest in becoming a Community Hero on ${brandMeta.brandName} and for everything you already do for the community.`,
        'We cannot grant the status right now – this is not a judgement of your work. Your events can still be updated with your edit link as before.',
        ...(note ? ['', `Note: ${note}`] : []),
        '',
        'Feel free to reply to this email if you have questions – and you are welcome to apply again in a while.',
        '',
        'Best regards,',
        `Your ${brandMeta.brandName} team`,
      ].join('\n'),
    };
  }

  if (params.decision === 'approved') {
    return {
      from: brandMeta.from,
      subject: `🦸 Willkommen, Community Hero! (${brandMeta.brandName})`,
      text: [
        name ? `Hallo ${name},` : 'Hallo,',
        '',
        `danke – für deine Zeit, deine Energie und alles, was du für die Tanz-Community tust. Wir freuen uns, dich als Community Hero auf ${brandMeta.brandName} willkommen zu heißen! 🦸`,
        '',
        'Das ändert sich für dich:',
        '• Änderungen an deinen Events gehen ab sofort direkt live – ohne Prüfschritt (nur wenn ein Link verdächtig aussieht, schauen wir kurz drauf).',
        '• Nutze weiter deinen bekannten Bearbeitungs-Link, um deine Events aktuell zu halten. Teile ihn gern mit deinem Orga-Team.',
        ...(editUrl ? ['', `Dein Bearbeitungs-Link: ${editUrl}`] : []),
        '• Neue Events: Nach dem Absenden bekommst du eine kurze Bestätigungs-Mail – ein Klick, und dein Event geht sofort live (bei ähnlichen Events oder auffälligen Links schauen wir vorher kurz drauf).',
        ...(note ? ['', `Eine persönliche Notiz: ${note}`] : []),
        '',
        'Eine Community lebt von Menschen wie dir. Wenn du Ideen oder Fragen hast oder uns sagen möchtest, was du brauchst, antworte einfach auf diese E-Mail.',
        '',
        'Mit Dank,',
        `Dein ${brandMeta.brandName}-Team`,
      ].join('\n'),
      html: renderMailLayout({
        brandName: brandMeta.brandName,
        accentColor: getBrandAccentColor(brandMeta.brand),
        lang: 'de',
        bodyHtml: [
          renderMailParagraph(name ? `Hallo ${name},` : 'Hallo,'),
          renderMailParagraph(
            `danke – für deine Zeit, deine Energie und alles, was du für die Tanz-Community tust. Wir freuen uns, dich als Community Hero auf ${brandMeta.brandName} willkommen zu heißen! 🦸`,
          ),
          renderMailBulletList([
            'Änderungen an deinen Events gehen ab sofort direkt live – ohne Prüfschritt (nur wenn ein Link verdächtig aussieht, schauen wir kurz drauf).',
            'Nutze weiter deinen bekannten Bearbeitungs-Link, um deine Events aktuell zu halten. Teile ihn gern mit deinem Orga-Team.',
            'Neue Events: Nach dem Absenden bekommst du eine kurze Bestätigungs-Mail – ein Klick, und dein Event geht sofort live.',
          ]),
          ...(editUrl
            ? [
                renderMailButtonGroup(
                  '',
                  [{ label: 'Bearbeitungs-Link öffnen', url: editUrl, variant: 'primary' }],
                  getBrandAccentColor(brandMeta.brand),
                ),
              ]
            : []),
          ...(note ? [renderMailNoteBox('Eine persönliche Notiz', note)] : []),
          renderMailParagraph(
            'Eine Community lebt von Menschen wie dir. Wenn du Ideen oder Fragen hast oder uns sagen möchtest, was du brauchst, antworte einfach auf diese E-Mail.',
          ),
        ].join(''),
        footerText: `${brandMeta.brandName} · ${brandMeta.baseUrl.replace(/^https?:\/\/(www\.)?/, '')}`,
      }),
    };
  }
  return {
    from: brandMeta.from,
    subject: `Zu deiner Community-Hero-Anfrage (${brandMeta.brandName})`,
    text: [
      name ? `Hallo ${name},` : 'Hallo,',
      '',
      `danke für dein Interesse, Community Hero auf ${brandMeta.brandName} zu werden, und für alles, was du schon für die Community tust.`,
      'Aktuell können wir den Status leider nicht vergeben – das ist keine Bewertung deiner Arbeit. Deine Events kannst du weiterhin wie gewohnt über deinen Bearbeitungs-Link pflegen.',
      ...(note ? ['', `Hinweis: ${note}`] : []),
      '',
      'Bei Fragen antworte gern auf diese E-Mail – und du kannst dich später jederzeit erneut bewerben.',
      '',
      'Viele Grüße',
      `Dein ${brandMeta.brandName}-Team`,
    ].join('\n'),
  };
}
export function buildWhatsappRequestEmail(data: NormalizedWhatsappRequest): NotificationEmail {
  const reviewUrl = `${resolveAdminBaseUrl('hannover')}?tab=whatsapp`;
  const subject = `Neue WhatsApp-Anfrage: ${data.name}`;

  const lines = [
    'Es ist eine neue WhatsApp-Beitrittsanfrage in Cloudflare D1 eingegangen:',
    '',
    `Name: ${data.name}`,
    `Mobilnummer: ${data.phone}`,
    `Verein / Level: ${data.clubLevel || '—'}`,
    `Nachricht: ${data.note || '—'}`,
    `ID: ${data.id}`,
    '',
    `Direkt bearbeiten: ${reviewUrl}`,
  ];

  return {
    subject,
    text: lines.join('\n'),
    reviewUrl,
  };
}

export function buildContactMessageEmail(
  data: NormalizedContactMessage,
): NotificationEmail & { replyTo: string } {
  const brandMeta = resolveBrandMailMeta(data.sourceBrand);
  const subject = `[${brandMeta.brandName} Kontakt] ${data.subject}`;
  const lines = [
    `Neue Kontaktanfrage über ${brandMeta.brandName} (${brandMeta.baseUrl.replace(/^https?:\/\/(www\.)?/, '')}):`,
    '',
    `Name: ${data.name}`,
    `E-Mail: ${data.email}`,
    `Betreff: ${data.subject}`,
    '',
    data.message,
  ];
  return {
    from: brandMeta.from,
    subject,
    text: lines.join('\n'),
    replyTo: data.email,
    reviewUrl: brandMeta.baseUrl,
  };
}

export async function sendResendEmail(
  options: {
    apiKey: string;
    from: string;
    to: string;
    subject: string;
    text: string;
    html?: string;
    replyTo?: string;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const body: Record<string, unknown> = {
      from: options.from,
      to: [options.to],
      subject: options.subject,
      text: options.text,
    };
    const html = String(options.html || '').trim();
    if (html) {
      body.html = html;
    }
    const replyTo = String(options.replyTo || '').trim();
    if (replyTo) {
      body.reply_to = replyTo;
    }

    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch {
    return false;
  }
}
