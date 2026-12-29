import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import adminEditActivitySrc from '../components/AdminEditActivity.tsx?raw';
import adminAnalyticsSrc from '../components/AdminAnalytics.tsx?raw';
import adminFeedbackSrc from '../components/AdminFeedback.tsx?raw';
import adminProProfilesSrc from '../components/AdminProProfiles.tsx?raw';
import adminProRateLimitsSrc from '../components/AdminProRateLimits.tsx?raw';
import adminProRequestsSrc from '../components/AdminProRequests.tsx?raw';
import adminBoardSrc from '../components/AdminBoard.tsx?raw';
import adminBoardLandingSrc from '../components/AdminBoardLanding.tsx?raw';
import adminEmbedStatsSrc from '../components/AdminEmbedStats.tsx?raw';
import adminStatsSrc from '../components/AdminStats.tsx?raw';
import adminCoverageMapSrc from '../components/AdminCoverageMap.tsx?raw';
import statsTimelineChartSrc from '../components/StatsTimelineChart.tsx?raw';
import urlRiskBannerSrc from '../components/UrlRiskBanner.tsx?raw';
import adminNavSrc from '../components/AdminNav.tsx?raw';
import adminHomeSrc from '../components/AdminHome.tsx?raw';
import adminPageSrc from '../pages/AdminPage.tsx?raw';
import { ADMIN_EN, ADMIN_EN_EXTRA, ADMIN_SERVER_EN, ADMIN_SERVER_PATTERNS } from './adminI18n.en.ts';
import { fillParams, translateAdmin, translateRiskReason, translateServerMessage } from './adminI18n.ts';
import { EDITABLE_FIELD_LABELS } from './editTokens.ts';
import { analyzeUrl } from './urlRisk.ts';

const serverSources = import.meta.glob('../../functions/api/{_types.ts,admin/**/*.ts}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const ADMIN_SOURCES: Record<string, string> = {
  'AdminPage.tsx': adminPageSrc,
  'AdminNav.tsx': adminNavSrc,
  'AdminHome.tsx': adminHomeSrc,
  'AdminAnalytics.tsx': adminAnalyticsSrc,
  'AdminFeedback.tsx': adminFeedbackSrc,
  'AdminEditActivity.tsx': adminEditActivitySrc,
  'AdminProProfiles.tsx': adminProProfilesSrc,
  'AdminProRateLimits.tsx': adminProRateLimitsSrc,
  'AdminProRequests.tsx': adminProRequestsSrc,
  'AdminBoard.tsx': adminBoardSrc,
  'AdminBoardLanding.tsx': adminBoardLandingSrc,
  'AdminEmbedStats.tsx': adminEmbedStatsSrc,
  'AdminStats.tsx': adminStatsSrc,
  'AdminCoverageMap.tsx': adminCoverageMapSrc,
  'StatsTimelineChart.tsx': statsTimelineChartSrc,
  'UrlRiskBanner.tsx': urlRiskBannerSrc,
};

/** Schlüssel, die nur dynamisch (`ta(variable)`) verwendet werden – Labels aus Modul-Konstanten. */
const DYNAMIC_KEYS = [
  '🔗 Link-Tipp',
  '⚡ Schnellmeldung',
  '🔄 Kurs',
  '🎓 Workshop / Festival',
  '14 Tage',
  '30 Tage',
  '90 Tage',
  '1 Jahr',
  'Alles',
  'neu',
  'geändert',
  'angereichert',
  'archiviert',
  'reaktiviert',
  'gelöscht',
  'Ausverkauft',
  'Warteliste',
  'Abgesagt',
  'Termin verschoben',
  'Entfernt',
  'gesperrt',
  'manuell / Whitelist',
  'Mail-Domain passt',
  'ab 5 freigegebenen Meldungen',
  'noch nicht vertraut',
  // StatsTimelineChart
  'Aktive Angebote',
  'Bestand & Socials',
  'Städte weltweit',
  'Kontinente',
  'Kategorien',
  'Globale Reichweite',
  'Datenqualität',
  '14T',
  '30T',
  '90T',
  'Socials & Partys',
  'Kurse',
  'Workshops',
  'WSDC',
  'Pro-Events',
  'Länder weltweit',
  'Länder mit Socials',
  'Aktive Kontinente',
  'City-Fallback-Koords',
  'Ohne Koordinaten',
  'Ohne Beschreibung',
  'Ohne Link',
  // AdminProRequests dynamic category/status labels
  'WSDC-Division',
  'Bio / Tagline / Fokus',
  'Heimatbasis / Tanzschule',
  'Quelle / Link',
  'Sonstiges',
  'Löschantrag',
  'Wartet auf Bestätigung',
  'Offen',
  'Erledigt',
  'Abgelehnt',
];

function collectStaticKeys(): Set<string> {
  const keys = new Set<string>();
  for (const [file, src] of Object.entries(ADMIN_SOURCES)) {
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'ta') {
        const arg = node.arguments[0];
        if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) keys.add(arg.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return keys;
}

const placeholders = (text: string) => [...text.matchAll(/\{([A-Za-z_$][\w$]*)\}/g)].map((m) => m[1]).sort();

describe('adminI18n (UI texts)', () => {
  const used = collectStaticKeys();

  it('has an English translation for every ta() key used in the admin UI', () => {
    const missing = [...used, ...DYNAMIC_KEYS].filter((k) => !(k in ADMIN_EN));
    expect(missing).toEqual([]);
  });

  it('has no obsolete English entries (keys that are no longer used)', () => {
    const allowed = new Set([...used, ...DYNAMIC_KEYS]);
    const obsolete = Object.keys(ADMIN_EN).filter((k) => !allowed.has(k));
    expect(obsolete).toEqual([]);
  });

  it('keeps the same {placeholders} in German key and English text', () => {
    const mismatched = Object.entries({ ...ADMIN_EN, ...ADMIN_SERVER_EN })
      .filter(([de, en]) => placeholders(de).join(',') !== placeholders(en).join(','))
      .map(([de]) => de);
    expect(mismatched).toEqual([]);
  });

  it('keeps leading/trailing whitespace of fragment keys in English text', () => {
    const bad = Object.entries(ADMIN_EN)
      .filter(([de, en]) => /^\s/.test(de) !== /^\s/.test(en) || /\s$/.test(de) !== /\s$/.test(en))
      .map(([de]) => JSON.stringify(de));
    expect(bad).toEqual([]);
  });

  it('translates event field labels shown in diffs', () => {
    const missing = Object.values(EDITABLE_FIELD_LABELS).filter((l) => !(l in ADMIN_EN) && !(l in ADMIN_EN_EXTRA));
    expect(missing).toEqual([]);
  });

  it('translates with parameters and falls back to German for unknown keys', () => {
    expect(translateAdmin('Zurücknehmen', 'en')).toBe('Revert');
    expect(translateAdmin('Zurücknehmen', 'de')).toBe('Zurücknehmen');
    expect(
      translateAdmin('Event gelöscht: {titel} – Live-Seite wird in wenigen Minuten aktualisiert.', 'en', {
        titel: 'Social',
      }),
    ).toBe('Event deleted: Social – live site will update in a few minutes.');
    expect(
      translateAdmin('Event gelöscht: {titel} – Live-Seite wird in wenigen Minuten aktualisiert.', 'de', {
        titel: 'Social',
      }),
    ).toBe('Event gelöscht: Social – Live-Seite wird in wenigen Minuten aktualisiert.');
    expect(translateAdmin('Nicht übersetzter Text', 'en')).toBe('Nicht übersetzter Text');
    expect(fillParams('a {x} {y}', { x: 1 })).toBe('a 1 {y}');
  });
});

describe('adminI18n (server messages & phishing reasons)', () => {
  const unescape = (s: string) => s.replace(/\\"/g, '"').replace(/\\'/g, "'");
  const messages = new Set<string>();
  for (const src of Object.values(serverSources)) {
    for (const m of src.matchAll(/error:\s*(?:err instanceof Error \? err\.message : )?'((?:[^'\\]|\\.)*)'/g)) {
      messages.add(unescape(m[1]));
    }
    for (const m of src.matchAll(/error:\s*(?:err instanceof Error \? err\.message : )?`([^`]*)`/g)) {
      messages.add(m[1].replace(/\$\{[^}]+\}/g, '1'));
    }
  }

  it('finds the server messages (guards against a broken extraction)', () => {
    expect(messages.size).toBeGreaterThan(30);
  });

  it('translates every German admin API message to English', () => {
    const untranslated = [...messages].filter((m) => {
      if (m in ADMIN_SERVER_EN) return false;
      return !ADMIN_SERVER_PATTERNS.some(([re]) => re.test(m));
    });
    expect(untranslated).toEqual([]);
  });

  it('translates messages with variable parts and leaves German untouched', () => {
    expect(translateServerMessage('Event "abc" nicht gefunden.', 'en')).toBe('Event "abc" not found.');
    expect(translateServerMessage('Meldung "m1" nicht gefunden.', 'en')).toBe('Submission "m1" not found.');
    expect(translateServerMessage('Ungültige Domain.', 'en')).toBe('Invalid domain.');
    expect(translateServerMessage('Ungültige Domain.', 'de')).toBe('Ungültige Domain.');
    expect(translateServerMessage('Irgendein neuer Fehler', 'en')).toBe('Irgendein neuer Fehler');
  });

  it('translates every reason produced by the phishing heuristic', () => {
    const urls = [
      'javascript:alert(1)',
      'http://192.168.0.1:8080/login',
      'https://paypal.com@evil.example/pay',
      'https://xn--pypal-4ve.com/',
      'https://bit.ly/3abcdef',
      'https://paypal-secure-login.xyz/verify',
      'https://a.b.c.d.e.example.com/',
      'https://a-b-c-d-e-f.example.de/',
      'https://this-is-a-very-long-domain-name-that-keeps-going-on-and-on.example.de/',
      'https://example.com/?redirect=https://evil.example',
      'http://meine-tanzschule.de',
    ];
    const reasons = urls.flatMap((u) => analyzeUrl(u).reasons);
    expect(reasons.length).toBeGreaterThan(10);
    const same = reasons.filter((r) => translateRiskReason(r, 'en') === r);
    expect(same).toEqual([]);
  });
});
