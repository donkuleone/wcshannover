#!/usr/bin/env node
/**
 * Erzeugt alle sieben 1200x630 Open-Graph-Vorschaubilder für Sugar Push (sugarpush.dance)
 * unter public/brands/sugarpush/og/*.png im Nordic-Teal-&-Slate-Markendesign.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const OUT_DIR = path.resolve(process.cwd(), 'public/brands/sugarpush/og');
const SYSTEM_CHROME = '/usr/bin/google-chrome';

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="60" height="60" fill="none">
  <rect width="120" height="120" rx="22" fill="#0F1A20"/>
  <line x1="22" y1="96" x2="98" y2="96" stroke="#14B8A6" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="44" cy="36" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/>
  <path d="M44 44C46 60 42 74 36 90M44 64L53 90M45 52L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/>
  <circle cx="76" cy="38" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/>
  <path d="M68 34C74 26 86 27 90 36" stroke="#14B8A6" stroke-width="5" stroke-linecap="round"/>
  <path d="M76 46C73 61 77 74 84 90M75 65L66 90M75 53L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/>
  <circle cx="60" cy="63" r="3.2" fill="#14B8A6"/>
</svg>`;

const CARDS = [
  {
    file: 'home.png',
    kicker: 'YOU ARE WEST COAST SWING',
    title: 'International West Coast Swing Events & Socials',
    subtitle: 'Thoughtfully curated for the WCS community: local classes & socials, WSDC festivals, Pro profiles, data stories & fair swaps.',
    pills: ['Classes & Socials', 'Pro Radar & WSDC', 'Data Stories', 'Fair Swaps'],
    url: 'sugarpush.dance',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot violet"></span><span>WSDC Festival · Europe</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Pro Workshop · DACH &amp; EU</span><span class="tag amber-tag">Pro</span></div>
        <div class="mini-row"><span class="dot teal"></span><span>WCS Social Party · Local</span><span class="tag teal-tag">Social</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Live Calendar · Export .ics</span><span class="tag">DE / EN</span></div>
      </div>`,
  },
  {
    file: 'planer.png',
    kicker: 'WCS EVENT PLANNER',
    title: 'Annual Timeline, Calendar & Map in One Tool',
    subtitle: 'Plan WSDC festivals, Pro workshops, and West Coast Swing socials across Europe & beyond – with weekend overlap checks and calendar export.',
    pills: ['Annual Timeline', 'Overlap Check', 'Calendar & Map', 'DE / EN'],
    url: 'sugarpush.dance/planer/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot violet"></span><span>WSDC Festival · Worldwide</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Pro Intensive · Europe</span><span class="tag amber-tag">Pro</span></div>
        <div class="mini-row"><span class="dot teal"></span><span>Open WCS Social · City</span><span class="tag teal-tag">Social</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Weekend Conflict Check</span><span class="tag">Planner</span></div>
      </div>`,
  },
  {
    file: 'events.png',
    kicker: 'ALL WCS EVENTS & DATES',
    title: 'Socials, Classes, Pro Workshops & WSDC Festivals',
    subtitle: 'Filterable list of West Coast Swing events across Europe & beyond – filter by city, radius, category, organizer, and WSDC status.',
    pills: ['City & Radius', 'Socials & Classes', 'Pro Workshops', 'WSDC Festivals'],
    url: 'sugarpush.dance/events/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>WCS Social Night · Europe</span><span class="tag teal-tag">Social</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>WCS Classes &amp; Practice</span><span class="tag">Class</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Weekend Pro Workshop</span><span class="tag amber-tag">Pro</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>WSDC Registry Event</span><span class="tag violet-tag">WSDC</span></div>
      </div>`,
  },
  {
    file: 'karte.png',
    kicker: 'INTERACTIVE EVENT MAP',
    title: 'West Coast Swing Map & Radius Search',
    subtitle: 'Explore WCS socials, classes, Pro workshops, and WSDC festivals by distance – with radius overlay and direct route links.',
    pills: ['Radius Filter', 'Distance View', 'EU & Global WSDC', 'Directions'],
    url: 'sugarpush.dance/karte/',
    visual: `
      <div class="visual-card map-visual">
        <svg viewBox="0 0 360 320" width="360" height="320" aria-hidden="true">
          <defs>
            <radialGradient id="rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#14B8A6" stop-opacity="0.30"/>
              <stop offset="100%" stop-color="#14B8A6" stop-opacity="0.02"/>
            </radialGradient>
          </defs>
          <g stroke="#263b47" stroke-width="1" opacity="0.7">
            <line x1="0" y1="64" x2="360" y2="64"/><line x1="0" y1="128" x2="360" y2="128"/>
            <line x1="0" y1="192" x2="360" y2="192"/><line x1="0" y1="256" x2="360" y2="256"/>
            <line x1="72" y1="0" x2="72" y2="320"/><line x1="144" y1="0" x2="144" y2="320"/>
            <line x1="216" y1="0" x2="216" y2="320"/><line x1="288" y1="0" x2="288" y2="320"/>
          </g>
          <circle cx="180" cy="160" r="118" fill="url(#rad)" stroke="#14B8A6" stroke-width="2" stroke-dasharray="7 6"/>
          <circle cx="180" cy="160" r="62" fill="none" stroke="#14B8A6" stroke-width="1.5" opacity="0.55"/>
          <circle cx="180" cy="160" r="16" fill="#14B8A6" stroke="#ffffff" stroke-width="3.5"/>
          <text x="180" y="165" text-anchor="middle" fill="#091014" font-size="13" font-weight="800" font-family="Inter,sans-serif">8</text>
          <circle cx="242" cy="148" r="13" fill="#0ea5e9" stroke="#ffffff" stroke-width="3"/>
          <circle cx="122" cy="194" r="13" fill="#d97706" stroke="#ffffff" stroke-width="3"/>
          <circle cx="218" cy="96" r="12" fill="#10b981" stroke="#ffffff" stroke-width="3"/>
          <circle cx="96" cy="92" r="14" fill="#7c3aed" stroke="#ffffff" stroke-width="3"/>
          <text x="96" y="97" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="Inter,sans-serif">★</text>
          <circle cx="278" cy="232" r="14" fill="#7c3aed" stroke="#ffffff" stroke-width="3"/>
          <text x="278" y="237" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="Inter,sans-serif">★</text>
        </svg>
      </div>`,
  },
  {
    file: 'kalender.png',
    kicker: 'MONTHLY CALENDAR',
    title: 'West Coast Swing Calendar across Europe & Beyond',
    subtitle: 'All socials, workshops, Pro events, and WSDC festivals in a clear monthly grid – with Apple (.ics) & Google Calendar export.',
    pills: ['Monthly Grid', 'Day Details', 'Apple (.ics)', 'Google Calendar'],
    url: 'sugarpush.dance/kalender/',
    visual: `
      <div class="visual-card cal-visual">
        <div class="cal-head"><span>Monthly Planner</span><span class="cal-pill">WCS Live</span></div>
        <div class="cal-days">
          <span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span>
        </div>
        <div class="cal-grid">
          <div class="c">1</div><div class="c ev blue-b">2</div><div class="c">3</div><div class="c ev blue-b">4</div><div class="c ev teal-b">5</div><div class="c ev amber-b">6</div><div class="c">7</div>
          <div class="c">8</div><div class="c ev blue-b">9</div><div class="c">10</div><div class="c ev violet-b">11</div><div class="c ev violet-b">12</div><div class="c ev teal-b">13</div><div class="c ev violet-b">14</div>
          <div class="c">15</div><div class="c ev blue-b">16</div><div class="c">17</div><div class="c">18</div><div class="c ev teal-b">19</div><div class="c ev amber-b">20</div><div class="c">21</div>
          <div class="c">22</div><div class="c ev blue-b">23</div><div class="c">24</div><div class="c">25</div><div class="c ev teal-b">26</div><div class="c ev teal-b">27</div><div class="c">28</div>
        </div>
      </div>`,
  },
  {
    file: 'bpm.png',
    kicker: 'TAP-TEMPO TOOL',
    title: 'West Coast Swing BPM Counter & Tempo Zones',
    subtitle: 'Measure song tempo in seconds via touch, click, or spacebar – with instant West Coast Swing tempo zone matching.',
    pills: ['Touch & Spacebar', 'Slow < 88', 'Groove 88–108', 'Up-Tempo 109–120'],
    url: 'sugarpush.dance/bpm/',
    visual: `
      <div class="visual-card bpm-visual">
        <svg class="ekg" viewBox="0 0 240 60" width="220" height="54" fill="none" stroke="#14B8A6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 34 H58 L78 10 L106 52 L128 18 L146 34 H234"/>
        </svg>
        <div class="bpm-num">102 <span>BPM</span></div>
        <div class="bpm-zone">Classic WCS Groove</div>
      </div>`,
  },
  {
    file: 'wsdc.png',
    kicker: 'WSDC & PRO EVENTS OVERVIEW',
    title: 'WSDC Festivals & WCS Pro Workshops 2027',
    subtitle: 'Upcoming WSDC Registry events in DACH, Europe & worldwide plus curated Pro workshops grouped by month with overlap check.',
    pills: ['DACH · Europe · Global', 'WSDC Registry', 'Pro Events', 'Overlap Check'],
    url: 'sugarpush.dance/wsdc/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot violet"></span><span>WSDC Festival · DACH</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>WSDC Festival · Europe</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Pro Workshop · Europe</span><span class="tag amber-tag">Pro</span></div>
        <div class="mini-row"><span class="dot teal"></span><span>Weekend Overlap Check</span><span class="tag teal-tag">Live</span></div>
      </div>`,
  },
  {
    file: 'world-map.png',
    kicker: 'WCS WORLD MAP',
    title: 'Interactive West Coast Swing World Map',
    subtitle: 'Explore WSDC Registry festivals, Pro events, socials & workshops worldwide with multi-select filters, cluster bubbles, and swap board hints.',
    pills: ['WSDC Worldwide', 'Multi-Select Filters', 'Clusters & Pins', 'Swap Board Hints'],
    url: 'sugarpush.dance/world-map/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>WSDC Registry Worldwide</span><span class="tag teal-tag">Default</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Pro Workshops &amp; Camps</span><span class="tag amber-tag">Filter</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Open Socials &amp; Parties</span><span class="tag">Filter</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>Clusters &amp; Pin Preview</span><span class="tag violet-tag">Live</span></div>
      </div>`,
  },
  {
    file: 'pros.png',
    kicker: 'PRO & TEACHER RADAR',
    title: 'Discover West Coast Swing Pros & Upcoming Workshops',
    subtitle: 'Curated pro profiles, teaching focus, WSDC divisions, and all upcoming festivals and intensives across Europe & beyond.',
    pills: ['Curated Profiles', 'Upcoming Lineups', 'Co-Teachers', 'DE / EN'],
    url: 'sugarpush.dance/pros/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot amber"></span><span>Champions &amp; All-Stars</span><span class="tag amber-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot teal"></span><span>Curated Bios &amp; Focus</span><span class="tag teal-tag">DE / EN</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>Upcoming Festival Dates</span><span class="tag violet-tag">Live</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Often on the Same Lineup</span><span class="tag">Radar</span></div>
      </div>`,
  },
  {
    file: 'melden.png',
    kicker: 'COMMUNITY SUBMISSION',
    title: 'Submit a WCS Event or Class',
    subtitle: 'Share a link in 10 seconds or submit socials, regular classes, workshops, and festivals directly to the calendar.',
    pills: ['Share a link', 'Quick social', 'Classes', 'Workshops & Festivals'],
    url: 'sugarpush.dance/submit/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>Just share a link</span><span class="tag teal-tag">10 sec</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Social / Party (Quick submit)</span><span class="tag amber-tag">20 sec</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>Regular Class</span><span class="tag violet-tag">Weekly</span></div>
        <div class="mini-row"><span class="dot teal"></span><span>Workshop / Festival</span><span class="tag">Details</span></div>
      </div>`,
  },
  {
    file: 'about.png',
    kicker: 'ABOUT SUGARPUSH.DANCE',
    title: 'You are West Coast Swing',
    subtitle: 'Every floor matters – from your hometown to global events. Independent community project for dancers and organizers.',
    pills: ['No ads', 'No fees', 'No account', 'Privacy first'],
    url: 'sugarpush.dance/about/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>For Dancers &amp; Social Floor</span><span class="tag teal-tag">Open</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>For Event Organizers</span><span class="tag amber-tag">100% Control</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>Waitlists &amp; Fair Tickets</span><span class="tag violet-tag">No Fees</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Transparent &amp; Ad-Free</span><span class="tag">Community</span></div>
      </div>`,
  },
  {
    file: 'swap-board.png',
    kicker: 'COMMUNITY SWAP BOARD',
    title: 'Ticket Swap &amp; Registration Partners',
    subtitle: 'Sold out or on the waitlist? Dancers pass on passes at face value and find registration partners – free, no fees, community-run.',
    pills: ['Face value only', 'No fees', 'No account', 'DE / EN'],
    url: 'sugarpush.dance/swap-board/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>Follower pass · Midnight Swing</span><span class="tag teal-tag">Offer</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Looking for a Leader · waitlist</span><span class="tag amber-tag">Partner</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>Couple pass · River City WCS</span><span class="tag violet-tag">Request</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Name transfer at the organizer</span><span class="tag ">Safe</span></div>
      </div>`,
  },
  {
    file: 'ticket-swap.png',
    kicker: 'WCS TICKET SWAP',
    title: 'Pass On or Find a West Coast Swing Ticket',
    subtitle: 'Offer a spare pass or request one – at face value, free of charge. The organizer handles the official name transfer.',
    pills: ['Face value only', 'No payments', 'Free', 'DE / EN'],
    url: 'sugarpush.dance/ticket-swap/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>Full pass · Follower</span><span class="tag teal-tag">Offer</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>Full pass · Leader</span><span class="tag violet-tag">Request</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Couple pass · half</span><span class="tag amber-tag">Offer</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Transfer via organizer</span><span class="tag ">Safe</span></div>
      </div>`,
  },
  {
    file: 'partner-search.png',
    kicker: 'REGISTRATION PARTNER SEARCH',
    title: 'Find a Partner and Skip the Waitlist',
    subtitle: 'Separate Leader and Follower waitlists? Find a dancer in the missing role and register together – no dance-partner obligation.',
    pills: ['Leader / Follower', 'Skip waitlists', 'No obligation', 'DE / EN'],
    url: 'sugarpush.dance/partner-search/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>Follower looking for a Leader</span><span class="tag teal-tag">Follower</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Leader looking for a Follower</span><span class="tag amber-tag">Leader</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>Any role · register together</span><span class="tag violet-tag">Any</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Contact by e-mail</span><span class="tag ">Private</span></div>
      </div>`,
  },
  {
    file: 'fr.png',
    kicker: 'YOU ARE WEST COAST SWING',
    title: 'Événements West Coast Swing, Festivals WSDC & Socials',
    subtitle: 'Pensé avec soin pour la communauté WCS : cours & socials locaux, festivals WSDC, profils Pro, histoires de données & échanges.',
    pills: ['Cours & Socials', 'Pros & WSDC', 'Data Stories', 'FR / EN'],
    url: 'sugarpush.dance/fr/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot violet"></span><span>Festival WSDC · Europe &amp; Monde</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Workshop Pro · Intensives</span><span class="tag amber-tag">Pro</span></div>
        <div class="mini-row"><span class="dot teal"></span><span>Soirée WCS · FR, Romandie, BE</span><span class="tag teal-tag">Social</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Calendrier &amp; Carte</span><span class="tag">FR</span></div>
      </div>`,
  },
  {
    file: 'pl.png',
    kicker: 'YOU ARE WEST COAST SWING',
    title: 'Wydarzenia West Coast Swing, Festiwale WSDC i Socials',
    subtitle: 'Starannie i z sercem dla społeczności WCS: lokalne kursy i sociale, festiwale WSDC, profile Pro, historie z danych i wymiana.',
    pills: ['Kursy i sociale', 'Pro i WSDC', 'Data Stories', 'PL / EN'],
    url: 'sugarpush.dance/pl/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot violet"></span><span>Festiwal WSDC · Europa i Świat</span><span class="tag violet-tag">WSDC</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Warsztaty Pro · Intensives</span><span class="tag amber-tag">Pro</span></div>
        <div class="mini-row"><span class="dot teal"></span><span>Impreza WCS · Polska</span><span class="tag teal-tag">Social</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Kalendarz i Mapa</span><span class="tag">PL</span></div>
      </div>`,
  },
  {
    file: 'insights.png',
    kicker: 'WCS DATA INSIGHTS',
    title: 'Stories from West Coast Swing Community Data',
    subtitle: 'Calm, honest analyses from open registry and community datasets — transparent methodology, zero hype.',
    pills: ['WSDC Benchmarks', 'Pandemic Dip', 'Open Sources', 'EN · DE · FR · PL'],
    url: 'sugarpush.dance/insights/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>Data Story #1 · WSDC Climb</span><span class="tag teal-tag">Live</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>217+ Touring Pros Analyzed</span><span class="tag">Median</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>Covid-19 Dip (2020–2021)</span><span class="tag amber-tag">Context</span></div>
        <div class="mini-row"><span class="dot violet"></span><span>Global Seasons &amp; Dual-Role</span><span class="tag violet-tag">Next</span></div>
      </div>`,
  },
  {
    file: 'wsdc-progression.png',
    kicker: 'DATA STORY #1 · WSDC',
    title: 'How Long Does It Take WCS Pros to Reach All-Star?',
    subtitle: '217+ international Pros analyzed: median years and scoring finals from Novice through Advanced, All-Star, and Champion.',
    pills: ['2.3 yrs → ADV', '4.4 yrs → ALS', '22 Finals', 'Static-First'],
    url: 'sugarpush.dance/insights/wsdc-progression/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot blue" style="background:#6366f1"></span><span>→ Intermediate · 4 finals</span><span class="tag">1.0 yrs</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>→ Advanced · 11 finals</span><span class="tag">2.3 yrs</span></div>
        <div class="mini-row"><span class="dot teal"></span><span>→ All-Star · 22 finals</span><span class="tag teal-tag">4.4 yrs</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>→ Champion · 53 finals</span><span class="tag amber-tag">7.3 yrs</span></div>
      </div>`,
  },
  {
    file: 'novice-division.png',
    kicker: 'Data Story #3 · Full WSDC Registry',
    title: 'Novice Hell: How Long Does Novice Really Take?',
    subtitle: '28,476 WSDC dancers analyzed: 64.2% sit in Novice, 16-month median to Intermediate, identical for Leaders & Followers.',
    pills: ['28,476 Dancers', '16 mo Median', '5 Finals', 'Leader = Follower'],
    url: 'sugarpush.dance/insights/novice-division/',
    visual: `
      <div class="visual-card">
        <div class="mini-row"><span class="dot teal"></span><span>Novice share (all registry)</span><span class="tag teal-tag">64.2%</span></div>
        <div class="mini-row"><span class="dot blue"></span><span>Half move up in (5 finals)</span><span class="tag">16 mo</span></div>
        <div class="mini-row"><span class="dot blue" style="background:#6366f1"></span><span>Leader vs. Follower median</span><span class="tag">16 vs 16</span></div>
        <div class="mini-row"><span class="dot amber"></span><span>2015–19 class · paused</span><span class="tag amber-tag">46.4%</span></div>
      </div>`,
  },
];

function renderCardHtml(card) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px; height: 630px; overflow: hidden;
    font-family: 'Inter', 'DejaVu Sans', system-ui, -apple-system, sans-serif;
    background: linear-gradient(135deg, #091014 0%, #0F1A20 52%, #132830 100%);
    color: #f7fafa;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 52px 60px 44px;
  }
  .glow-1 {
    position: absolute; top: -110px; left: -90px; width: 440px; height: 440px;
    border-radius: 50%; background: radial-gradient(circle, rgba(20,184,166,0.34) 0%, rgba(20,184,166,0) 70%);
  }
  .glow-2 {
    position: absolute; bottom: -140px; right: -80px; width: 460px; height: 460px;
    border-radius: 50%; background: radial-gradient(circle, rgba(13,148,136,0.22) 0%, rgba(13,148,136,0) 70%);
  }
  .top {
    position: relative; z-index: 2;
    display: flex; align-items: center; justify-content: space-between;
  }
  .brand { display: flex; align-items: center; gap: 16px; }
  .logo-box {
    width: 68px; height: 68px; border-radius: 18px; background: #0F1A20;
    border: 1.5px solid rgba(94,234,212,0.35);
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 10px 25px rgba(0,0,0,0.35);
  }
  .brand-name { font-size: 22px; font-weight: 800; color: #ffffff; letter-spacing: -0.01em; }
  .brand-claim { font-size: 14px; font-weight: 600; color: #94b1b9; margin-top: 2px; }
  .kicker {
    padding: 8px 16px; border-radius: 999px;
    background: rgba(20,184,166,0.16); border: 1px solid rgba(45,212,191,0.45);
    color: #5eead4; font-size: 13px; font-weight: 800; letter-spacing: 0.08em;
  }
  .main {
    position: relative; z-index: 2;
    display: flex; align-items: center; justify-content: space-between; gap: 44px;
    margin: 22px 0;
  }
  .copy { flex: 1; min-width: 0; }
  h1 {
    font-size: 46px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em;
    color: #ffffff; margin-bottom: 18px;
  }
  .subtitle {
    font-size: 20px; line-height: 1.48; color: #cbdce0; margin-bottom: 24px;
  }
  .pills { display: flex; flex-wrap: wrap; gap: 10px; }
  .pill {
    padding: 8px 15px; border-radius: 999px;
    background: rgba(247,250,250,0.08); border: 1px solid rgba(169,194,201,0.25);
    font-size: 14px; font-weight: 700; color: #e2eff2;
  }
  .visual-card {
    width: 390px; flex-shrink: 0;
    background: rgba(9,16,20,0.78); border: 1px solid rgba(169,194,201,0.2);
    border-radius: 26px; padding: 22px;
    box-shadow: 0 20px 45px rgba(0,0,0,0.38);
  }
  .mini-row {
    display: flex; align-items: center; gap: 12px;
    padding: 13px 14px; border-radius: 14px;
    background: rgba(29,52,61,0.62); border: 1px solid rgba(169,194,201,0.14);
    font-size: 14px; font-weight: 700; color: #f1f7f8;
    margin-bottom: 10px;
  }
  .mini-row:last-child { margin-bottom: 0; }
  .dot { width: 11px; height: 11px; border-radius: 50%; flex-shrink: 0; }
  .teal { background: #14B8A6; } .blue { background: #0ea5e9; }
  .amber { background: #f59e0b; } .violet { background: #7c3aed; }
  .tag {
    margin-left: auto; font-size: 11px; font-weight: 800; padding: 4px 9px;
    border-radius: 999px; background: rgba(255,255,255,0.1); color: #e2eff2;
  }
  .teal-tag { background: rgba(20,184,166,0.28); color: #99f6e4; }
  .amber-tag { background: rgba(217,119,6,0.32); color: #fde68a; }
  .violet-tag { background: rgba(124,58,237,0.35); color: #ddd6fe; }
  .map-visual { padding: 14px; display: flex; align-items: center; justify-content: center; }
  .cal-head { display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: 16px; margin-bottom: 14px; }
  .cal-pill { font-size: 12px; padding: 4px 10px; border-radius: 999px; background: #0d9488; color: #fff; }
  .cal-days, .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; text-align: center; }
  .cal-days { font-size: 12px; font-weight: 700; color: #94b1b9; margin-bottom: 8px; }
  .c {
    height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center;
    font-size: 13px; font-weight: 700; color: #94b1b9; background: rgba(29,52,61,0.45);
  }
  .ev { color: #ffffff; }
  .teal-b { background: rgba(20,184,166,0.32); border: 1.5px solid #14B8A6; }
  .blue-b { background: rgba(14,165,233,0.28); border: 1.5px solid #0ea5e9; }
  .amber-b { background: rgba(245,158,11,0.28); border: 1.5px solid #f59e0b; }
  .violet-b { background: rgba(124,58,237,0.35); border: 1.5px solid #7c3aed; }
  .bpm-visual {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 14px; padding: 34px 24px; text-align: center;
    border-color: rgba(20,184,166,0.45);
  }
  .bpm-num { font-size: 86px; font-weight: 800; line-height: 1; color: #ffffff; letter-spacing: -0.04em; }
  .bpm-num span { font-size: 22px; font-weight: 800; color: #94b1b9; letter-spacing: 0.08em; }
  .bpm-zone {
    padding: 8px 18px; border-radius: 999px;
    background: rgba(20,184,166,0.2); border: 1px solid rgba(45,212,191,0.5);
    color: #5eead4; font-size: 15px; font-weight: 800;
  }
  .bottom {
    position: relative; z-index: 2;
    display: flex; align-items: center; justify-content: space-between;
    padding-top: 16px; border-top: 1px solid rgba(169,194,201,0.18);
    font-size: 15px; font-weight: 700; color: #94b1b9;
  }
  .url { color: #2dd4bf; font-weight: 800; }
</style>
</head>
<body>
  <div class="glow-1"></div>
  <div class="glow-2"></div>
  <div class="top">
    <div class="brand">
      <div class="logo-box">${LOGO_SVG}</div>
      <div>
        <div class="brand-name">Sugar Push</div>
        <div class="brand-claim">West Coast Swing Events &amp; Socials across Europe &amp; beyond.</div>
      </div>
    </div>
    <div class="kicker">${card.kicker}</div>
  </div>
  <div class="main">
    <div class="copy">
      <h1>${card.title}</h1>
      <p class="subtitle">${card.subtitle}</p>
      <div class="pills">${card.pills.map((p) => `<span class="pill">${p}</span>`).join('')}</div>
    </div>
    ${card.visual}
  </div>
  <div class="bottom">
    <span>Community Calendar · Free &amp; ad-free</span>
    <span class="url">${card.url}</span>
  </div>
</body>
</html>`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(fs.existsSync(SYSTEM_CHROME) ? { executablePath: SYSTEM_CHROME } : {}),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });
    const only = process.argv.slice(2).filter((a) => a.endsWith('.png'));
    for (const card of CARDS) {
      if (only.length > 0 && !only.includes(card.file)) continue;
      await page.setContent(renderCardHtml(card), { waitUntil: 'load' });
      const outPath = path.join(OUT_DIR, card.file);
      await page.screenshot({ path: outPath, type: 'png' });
      console.log(`✓ Generiert: public/brands/sugarpush/og/${card.file}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('✗ Fehler beim Erzeugen der Sugar-Push-OG-Bilder:', err);
  process.exit(1);
});
