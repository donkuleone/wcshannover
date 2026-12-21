#!/usr/bin/env node
/**
 * Reicht verifizierte offizielle Pro-Lineups (`trainer`, Spalte AC) für die ersten
 * 9 kommenden DE-/EU-WSDC-Festivals über die Cloudflare D1 Admin-API an.
 *
 * Nutzung:
 *   node scripts/seed-wsdc-trainers.mjs --dry-run
 *   ADMIN_API_TOKEN=... node scripts/seed-wsdc-trainers.mjs
 *
 * PowerShell:
 *   $env:ADMIN_API_TOKEN = "..."
 *   node scripts/seed-wsdc-trainers.mjs
 */

const API_BASE = 'https://sugarpush.dance/api/admin';
const DRY_RUN = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');

/** Alle Einträge stammen aus verifizierten öffentlichen Festival-/Staff-Seiten (Stand 21.12.2026). */
const UPDATES = [
  // --- Deutschland ---
  {
    id: 'ev-wsdc-cologne-calling-jan27',
    title: 'Cologne Calling WCS (Jan 2027)',
    trainer:
      'João Parada, Savana Barreau, Maxence Martin, Virginie Grondin, Olivier Massart, Virginie Massart, Daniel Pavlov, Lauren Jones',
    source: 'https://colognecallingwcs.com/',
  },
  {
    id: 'ev-wsdc-euro-dance-fest-feb27',
    title: 'Euro Dance Festival (Feb 2027)',
    trainer:
      'Igor Pitangui, Fernanda Dubiel, Leo Lorenzo, Mejrem Halidovic, Lars Weingarten, Christian Spengler, Conny & Dado, Marina Motronenko, Sascha Wolf, Tatiana Müller',
    source: 'https://euro-dance-festival.com/rust/',
  },
  {
    id: 'ev-wsdc-franconian-swing-apr27',
    title: 'Franconian Swing Project (Apr 2027)',
    trainer: 'Igor Pitangui, Fernanda Dubiel, Daniel Pavlov, Lauren Jones, Lizzy Spann',
    source: 'https://franconian-swing-project.de/',
  },
  {
    id: 'ev-wsdc-spring-time-swing-may27',
    title: 'Spring Time Swing (May 2027)',
    trainer:
      'Brandi Guild, Jakub Jakoubek, Emeline Rochefeuille, Semion Ovsiannikov, Maria Elizarova, Joel & Chantelle, Daniel Pavlov, Lauren Jones, João Parada, Savana Barreau',
    source: 'https://springtimeswing.com/',
  },
  // --- Übriges Europa ---
  {
    id: 'ev-wsdc-nysf-london-dec26',
    title: 'New Years Swing Fling (Dec 2026)',
    trainer:
      'Jakub Jakoubek, Emeline Rochefeuille, Joshua Schubert, Maïna Vila Cobarsi, Irina Puzanova, Karin Kakun, Leo Lorenzo, Allan Thivoz, Alexandra Branco',
    source: 'https://nysf.uk/',
  },
  {
    id: 'ev-wsdc-swingvester-wels-dec26',
    title: 'SwingVester (Dec 2026)',
    trainer:
      'Thibault Ramirez, Nicole Ramirez, Kenneth Rutland, Bryn Anderson, João Parada, Savana Barreau, Semion Ovsiannikov, Maria Elizarova, Marc Heldt, Mejrem Halidovic, Christopher Piffel, Rahel Greiner',
    source: 'https://www.swingvester.com/',
  },
  {
    id: 'ev-wsdc-westie-gala-stockholm-dec26',
    title: 'Westie Gala (Dec 2026)',
    trainer:
      'Michael Kielbasa, Jula Palenga, Daniel Pavlov, Lauren Jones, Attila Kobori, Marina Motronenko, Leo Nguyen, Emilia Jaskot, Victor Aitman, Evelina Lundberg',
    source: 'https://www.westiegala.com/',
  },
  {
    id: 'ev-wsdc-budafest-jan27',
    title: 'BudaFest Open WCS Championships (Jan 2027)',
    trainer:
      'Jordan Frisbee, Tatiana Mollmann, Thibault Ramirez, Nicole Ramirez, Jakub Jakoubek, Emeline Rochefeuille, Sean & Alyssa McKeever, Semion Ovsiannikov, Maria Elizarova, João Parada, Savana Barreau, Ben Morris, Emily Huang, Robert Royston',
    source: 'https://wcs-budafest.com/',
  },
  {
    id: 'ev-wsdc-paris-swing-classic-feb27',
    title: 'Paris Swing Classic (Feb 2027)',
    trainer:
      'Jordan Frisbee, Tatiana Mollmann, Thibault Ramirez, Nicole Ramirez, Jakub Jakoubek, Emeline Rochefeuille, Sean & Alyssa McKeever, Kenneth Rutland, Bryn Anderson, Kevin Kane, Nataliya Kane, Joshua Schubert, Maïna Vila Cobarsi, Igor Pitangui, Fernanda Dubiel, Daniel Pavlov, Lauren Jones, Bret & Joelle Navarre',
    source: 'https://parisswingclassic.com/',
  },
  // --- Batch 2: weitere 25 verifizierte DE-/EU-WSDC-Lineups (Stand 21.12.2026) ---
  {
    id: 'ev-wsdc-dtownswing-jun27',
    title: 'D-TOWNSWING 2027 (Jun 2027)',
    trainer:
      'Jordan Frisbee, Tatiana Mollmann, Maxime Zzaoui, Torri Zzaoui, Maxence Martin, Virginie Grondin, Zack & Maddy Skinner, Ben Morris',
    source: 'https://www.d-townswing.com/',
  },
  {
    id: 'ev-wsdc-baroqueswing-jun27',
    title: 'BaroqueSwing (Jun 2027)',
    trainer:
      'Rachel Schubert, Joshua Schubert, Maria Elizarova, Semion Ovsiannikov, Ekaterina Wolff, Philipp Wolff, João Parada, Savana Barreau, Daniel Pavlov, Lauren Jones',
    source: 'https://baroqueswing.com/',
  },
  {
    id: 'ev-wsdc-swinglab-berlin-jul27',
    title: 'SwingLab Berlin (Jul 2027)',
    trainer: 'João Parada, Savana Barreau, Irina Puzanova, Florian Hamm, Dalena Lee, Wee Tze Yi, Hélène Mickle',
    source: 'https://www.swinglab-berlin.com/',
  },
  {
    id: 'ev-wsdc-infinite-swing-jul27',
    title: 'Infinite Swing (Jul 2027)',
    trainer:
      'Maxence Martin, Aymeline Felmy, Semion Ovsiannikov, Maria Elizarova, Estelle Bonnaire, João Parada, Savana Barreau',
    source: 'https://www.infinite-swing.com/',
  },
  {
    id: 'ev-wsdc-avignon-city-swing-jan27',
    title: 'Avignon City Swing (Jan 2027)',
    trainer: 'Thibault Ramirez, Nicole Ramirez, Philippe & Florencia, Joshua Schubert, Maïna Vila Cobarsi',
    source: 'https://www.avignoncityswing.com/',
  },
  {
    id: 'ev-wsdc-swing-resolution-jan27',
    title: 'SWING RESOLUTION (Jan 2027)',
    trainer:
      'Arjay Centeno, Jesse & Ariel, Fernanda Dubiel, Igor Pitangui, Jeff Mumford, Lecie Langille, Paul Warden, Coleen Man, Bret & Joelle Navarre, Fran Vidal, Alexandre & Christelle, Lee Bartholomew, Marine Fabre, Chloe Winzar, Ekow Oduro, Julia Leonard, Alyenendrov Tsorokean',
    source: 'https://swingresolution.com/',
  },
  {
    id: 'ev-wsdc-cosmic-connection-oslo-jan27',
    title: 'Cosmic Connection (Jan 2027)',
    trainer: 'João Parada, Savana Barreau, Lee Easton, Fabienne Easton, Chuck Brown, Stefanie Tschom, Florian Hamm, Lotte Meier',
    source: 'https://thecosmic.dance/',
  },
  {
    id: 'ev-wsdc-swing-in-paris-jan27',
    title: 'Swing In Paris (Jan 2027)',
    trainer:
      'Thibault Ramirez, Nicole Ramirez, Kenneth Rutland, Bryn Anderson, Brandi Guild, Olivier Massart, Virginie Massart, Kyle & Melodie, Joel & Chantelle, Kevin Kane, Nataliya Kane, Philippe & Florencia',
    source: 'https://swing-in-paris.com/',
  },
  {
    id: 'ev-wsdc-trinity-swing-feb27',
    title: 'Trinity Swing (Feb 2027)',
    trainer:
      'Sean & Alyssa McKeever, Zack & Maddy Skinner, Lee Easton, Fabienne Easton, Mathieu Compagnon, Gráinne Farrell, Bruno Lineker, Alyson Candido',
    source: 'https://www.trinityswing.com/',
  },
  {
    id: 'ev-wsdc-arousa-westie-fest-feb27',
    title: 'Arousa Westie Fest (Feb 2027)',
    trainer:
      'Robert Royston, Kenneth Rutland, Bryn Anderson, Karin Kakun, Ludovic Pelegrin, Irina Puzanova, Manuel Ibirocay, Sara Mouchon, Zsolt & Timea',
    source: 'https://www.arousawestiefest.com/',
  },
  {
    id: 'ev-wsdc-valentine-swing-feb27',
    title: 'Valentine Swing (Feb 2027)',
    trainer: 'Wee Tze Yi, Dalena Lee',
    source: 'https://valentineswing.dance/',
  },
  {
    id: 'ev-wsdc-winter-coast-feb27',
    title: 'Winter Coast Swing (Feb 2027)',
    trainer: 'Maxence Martin, Aymeline Felmy, Zack & Maddy Skinner, Wee Tze Yi, Dalena Lee, Chuck Brown, Ville Immonen',
    source: 'https://www.wintercoastswing.com/',
  },
  {
    id: 'ev-wsdc-norway-westie-fest-mar27',
    title: 'Norway Westie Fest (Mar 2027)',
    trainer: 'João Parada, Savana Barreau, Joshua Schubert, Maïna Vila Cobarsi',
    source: 'https://www.norwaywestiefest.com/',
  },
  {
    id: 'ev-wsdc-dutch-open-mar27',
    title: 'Dutch Open WCS (Mar 2027)',
    trainer:
      'Markus & Tren, Igor Pitangui, Fernanda Dubiel, Michael Kielbasa, Emilia Jaskot, Leo Nguyen, Aline Koch, Alexandre & Christelle',
    source: 'https://www.dutchopenwcs.com/',
  },
  {
    id: 'ev-wsdc-westie-spring-thing-mar27',
    title: 'Westie Spring Thing (Mar 2027)',
    trainer:
      'Maxence Martin, Virginie Grondin, Semion Ovsiannikov, Maria Elizarova, Chuck Brown, Aymeline Felmy, Daniel Pavlov, Maïna Vila Cobarsi',
    source: 'https://westiespringthing.com/',
  },
  {
    id: 'ev-wsdc-west-in-lyon-mar27',
    title: 'West In Lyon (Mar 2027)',
    trainer:
      'Chris & Alexis, Kenneth Rutland, Bryn Anderson, Maïna Vila Cobarsi, Joshua Schubert, Lionel & Amandine, Teddy & Dianeva',
    source: 'https://www.west-in-lyon.fr/',
  },
  {
    id: 'ev-wsdc-uk-champs-mar27',
    title: 'UK West Coast Swing Championships (Mar 2027)',
    trainer:
      'Robert Royston, Igor Pitangui, Fernanda Dubiel, Kenneth Rutland, Bryn Anderson, Jakub Jakoubek, Emeline Rochefeuille, Sean & Alyssa McKeever',
    source: 'https://ukwcschamps.com/',
  },
  {
    id: 'ev-wsdc-swing-in-capital-apr27',
    title: 'Swing In Capital (Apr 2027)',
    trainer:
      'Kenneth Rutland, Bryn Anderson, Olivier Massart, Virginie Massart, Igor Pitangui, Fernanda Dubiel, Chuck Brown, Stefanie Tschom, Manuel Ibirocay, Irina Puzanova',
    source: 'https://www.weneed.dance/',
  },
  {
    id: 'ev-wsdc-slovenian-open-apr27',
    title: 'Slovenian Open (Apr 2027)',
    trainer:
      'Karin Kakun, Ludovic Pelegrin, Savana Barreau, João Parada, Andrea Pártos, Attila Pártos, Evgenia Itkina, Clement Turpain, Daniel Pavlov, Lauren Jones, Stefanie Tschom',
    source: 'https://slovenianopen.dance/',
  },
  {
    id: 'ev-wsdc-detonation-dance-apr27',
    title: 'Detonation Dance (Apr 2027)',
    trainer: 'Ben Morris, Cameo McHenry, Philipp Wolff, Ekaterina Wolff, Teddy & Dianeva, Lee Easton, Fabienne Easton',
    source: 'https://detonationdance.com/',
  },
  {
    id: 'ev-wsdc-beemad-madrid-apr27',
    title: 'BeeMAD (Apr 2027)',
    trainer: 'Hugo Miguez, Stacy Kay, Maxime Zzaoui, Torri Zzaoui, Chuck Brown, Heejung Jung, Sara Mouchon, Fran Vidal',
    source: 'https://beemadwcs.com/',
  },
  {
    id: 'ev-wsdc-nordic-champs-apr27',
    title: 'Nordic WCS Championships (Apr 2027)',
    trainer:
      'Jordan Frisbee, Tatiana Mollmann, Semion Ovsiannikov, Maria Elizarova, Olivier Massart, Virginie Massart, João Parada, Savana Barreau, Igor Pitangui, Fernanda Dubiel',
    source: 'https://nordicwcschamps.com/',
  },
  {
    id: 'ev-wsdc-som-wels-may27',
    title: 'SOM – Swing of Music (May 2027)',
    trainer: 'Jennifer DeLuca, Ben Morris, Stella Maria Noldin, Joscha Brick, Giulia Rusch, Luca Schnoor',
    source: 'https://swingofmusic.com/',
  },
  {
    id: 'ev-wsdc-hungarian-open-may27',
    title: 'Hungarian Open (May 2027)',
    trainer:
      'João Parada, Savana Barreau, Byron Brunerie, Maïna Vila Cobarsi, Daniel Pavlov, Lauren Jones, Miguel Ortega, Karin Kakun',
    source: 'https://wcs-ho.com/',
  },
  {
    id: 'ev-wsdc-festival-city-swing-jun27',
    title: 'Festival City Swing (Jun 2027)',
    trainer:
      'Michael Kielbasa, Emilia Jaskot, Keerigan Rudd, Mia Primavera, Jeff Mumford, Lecie Langille, Heejung Jung, Stefanie Tschom, Lee Bartholomew, Marine Fabre',
    source: 'https://moonshinedance.com/',
  },
  {
    id: 'ev-wsdc-neverland-amsterdam-jun27',
    title: 'NeverlandSwing Dutch Swing Championships 2027 (Jun 2027)',
    trainer:
      'Keerigan Rudd, Mia Primavera, Lee Easton, Fabienne Easton, Chuck Brown, Stefanie Tschom, Mathieu Compagnon, Aymeline Felmy',
    source: 'https://neverlandswing.com/',
  },
];

async function main() {
  if (DRY_RUN) {
    console.log(`Dry-run: ${UPDATES.length} verifizierte WSDC-Lineups:\n`);
    for (const u of UPDATES) {
      console.log(`- ${u.id} (${u.title})`);
      console.log(`  trainer: ${u.trainer}`);
      console.log(`  quelle:  ${u.source}\n`);
    }
    return;
  }

  const token = process.env.ADMIN_API_TOKEN;
  if (!token) {
    console.error('Fehler: ADMIN_API_TOKEN ist nicht gesetzt.');
    console.error('PowerShell: $env:ADMIN_API_TOKEN = "..."; node scripts/seed-wsdc-trainers.mjs');
    process.exit(1);
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // Run-Analytics starten
  let runId = null;
  try {
    const runRes = await fetch(`${API_BASE}/runs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ source: 'qa_enrichment' }),
    });
    if (runRes.ok) {
      const runData = await runRes.json();
      runId = runData.runId || runData.id || null;
      console.log(`Run-Analytics gestartet: ${runId}`);
    }
  } catch (err) {
    console.warn('Hinweis: Run-Start fehlgeschlagen (fahre trotzdem fort):', err.message);
  }

  const eventsById = new Map();
  let offset = 0;
  const limit = 500;
  while (true) {
    const listRes = await fetch(`${API_BASE}/events?limit=${limit}&offset=${offset}`, { headers });
    if (!listRes.ok) {
      throw new Error(`GET /api/admin/events fehlgeschlagen: HTTP ${listRes.status}`);
    }
    const listData = await listRes.json();
    const page = listData.events || [];
    for (const ev of page) eventsById.set(ev.id, ev);
    if (page.length < limit) break;
    offset += limit;
  }
  console.log(`D1-Events geladen: ${eventsById.size}`);

  let updated = 0;
  let skipped = 0;
  let missing = 0;

  for (const item of UPDATES) {
    const existing = eventsById.get(item.id);
    if (!existing) {
      console.warn(`! Nicht gefunden in D1: ${item.id}`);
      missing++;
      continue;
    }
    if (existing.trainer && String(existing.trainer).trim() && !FORCE) {
      console.log(`= Übersprungen (hat bereits trainer): ${item.id}`);
      skipped++;
      continue;
    }

    const reqHeaders = runId ? { ...headers, 'X-Run-Id': String(runId) } : headers;
    const putRes = await fetch(`${API_BASE}/events`, {
      method: 'PUT',
      headers: reqHeaders,
      body: JSON.stringify({ ...existing, trainer: item.trainer }),
    });
    if (!putRes.ok) {
      const errText = await putRes.text();
      console.error(`✗ Fehler bei ${item.id}: HTTP ${putRes.status} — ${errText}`);
      continue;
    }
    console.log(`✓ Aktualisiert: ${item.id} (${item.title})`);
    updated++;
  }

  if (runId) {
    await fetch(`${API_BASE}/runs/${encodeURIComponent(runId)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        status: 'ok',
        summary: `Pro-Lineup-Seeding: ${updated} aktualisiert, ${skipped} übersprungen, ${missing} nicht gefunden.`,
      }),
    });
  }

  console.log(`\nFertig: ${updated} aktualisiert, ${skipped} übersprungen, ${missing} nicht gefunden.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
