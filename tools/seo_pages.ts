// Builds, after `vite build`, one static page per spec (dist/<spec>/index.html), one per raid
// (dist/raids/<raid>/), one per boss (dist/raids/<raid>/<boss>/), the first screen's text inside
// dist/index.html and dist/sitemap.xml, so search engines find the yard by class, spec and boss:
// "WoW Forever fury warrior rotation" lands on a page that says what the
// rotation is about, lists the builds and opens the yard on it. The spec pages
// come from the specs themselves (their welcome and help texts, builds and
// sources), so they follow every update; what a boss does is in boss_guides.ts.
//
// Usage: npm run seo (part of npm run build)
import fs from 'node:fs';
import type { Spec } from '../src/engine/types';
import { createHash } from 'node:crypto';
import { RAIDS, type Boss, type Raid } from '../src/encounters/catalog';
import { deepsJobs } from '../src/encounters/deeps';
import { isSummit, summitJobs } from '../src/encounters/hyjal-jobs';
import { khalithJobs } from '../src/encounters/khalith-jobs';
import { onyxiaJobs } from '../src/encounters/onyxia-jobs';
import { prisonJobs, type PrisonId } from '../src/encounters/prison';
import { trialJobs } from '../src/encounters/trials';
import { SPECS } from '../src/specs';
import { CONTROLS } from '../src/specs/common';
import { HOME_INTRO, bossSlug, homeHtml } from '../src/ui/home';
import { CLASSES, classKey, pointsPerTree, specTitle } from '../src/ui/talents-data';
import { BOSS_GUIDES } from './boss_guides';

const SITE = 'https://argorlant.github.io/forever-practice-yard/';
const OUT = 'dist';
const IMAGE = `${SITE}og-image-v2.jpg`;
const KOFI = 'https://ko-fi.com/argorlant';
const ISSUES = 'https://github.com/Argorlant/forever-practice-yard/issues';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colorOf = (className: string) => CLASSES.find((c) => c.name === className)?.color ?? '#d8b25a';
/** The controls' paragraphs (the shared text, and the warrior's and rogue's own versions of its first lines). */
const CONTROL_STARTS = [...CONTROLS.split(/\n\s*/).map((p) => p.trim().slice(0, 24)), 'You start behind the dummy'];
/** A spec's help as paragraphs, without the controls every spec shares. */
const paragraphs = (text: string) => text.split(/\n\s*/).map((p) => p.trim())
  .filter((p) => p && !CONTROL_STARTS.some((c) => p.startsWith(c)));
/** Cut at a word boundary, for meta descriptions. */
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n - 1))}…`);

/** The frame every page shares. */
function shell(o: { title: string; description: string; url: string; color?: string; image?: string; trail: [name: string, url: string][]; main: string }): string {
  const { title, description, url, color = '#d8b25a', image = IMAGE, trail } = o;
  // The path to the page, for the line Google shows above its title.
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [['Forever Rotations', SITE], ...trail].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Forever Rotations">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <script type="application/ld+json">${JSON.stringify(crumbs).replace(/</g, '\\u003c')}</script>
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#0b0908">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%2315110e'/%3E%3Cpath d='M18 46 46 18M22 18l24 28' stroke='%23d8b25a' stroke-width='6' stroke-linecap='round'/%3E%3C/svg%3E">
  <style>
    :root { --gold: #d8b25a; --gold-dim: #8a6d33; --ink: #f2e8d2; --muted: #b9ab90; color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin: 0; background: radial-gradient(ellipse at top, #2a1f14 0%, #0b0908 70%) fixed, #0b0908; color: var(--ink);
      font: 15px/1.55 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
    main { max-width: 860px; margin: 0 auto; padding: 24px 16px 48px; }
    a { color: var(--gold); }
    .crumb { font-size: 13px; color: var(--muted); }
    h1, h2 { font-family: Georgia, 'Palatino Linotype', serif; color: var(--gold); letter-spacing: .02em; }
    h1 { font-size: clamp(26px, 5vw, 38px); margin: 12px 0 4px; }
    h1 span { color: ${color}; }
    h2 { font-size: 21px; margin: 32px 0 8px; padding-bottom: 6px; border-bottom: 1px solid var(--gold-dim); }
    .sub { color: var(--muted); margin: 0 0 20px; }
    .cta { display: inline-block; margin: 8px 0 4px; padding: 12px 22px; border-radius: 8px; text-decoration: none; font: 600 17px Georgia, serif;
      color: #1a1208; background: linear-gradient(#e9c77a, #b98d3c); border: 1px solid #f0d58f; }
    .cta:hover { filter: brightness(1.08); }
    .builds { list-style: none; padding: 0; margin: 0; }
    .builds li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 12px; margin-bottom: 8px;
      background: rgba(20, 16, 12, .85); border: 1px solid rgba(138, 109, 51, .5); border-radius: 8px; }
    .builds small { display: block; color: var(--muted); font-size: 12px; }
    .acts a { margin-left: 10px; text-decoration: none; padding: 5px 12px; border: 1px solid var(--gold-dim); border-radius: 6px; font-size: 13px; }
    .acts a.play { color: #1a1208; background: var(--gold); border-color: var(--gold); }
    .others { list-style: none; padding: 0; font-size: 14px; }
    .others li { margin: 4px 0; }
    .bosses { list-style: none; padding: 0; margin: 0; }
    .bosses > li { display: grid; grid-template-columns: 96px 1fr; gap: 4px 16px; padding: 14px; margin-bottom: 12px; background: rgba(20, 16, 12, .85); border: 1px solid rgba(138, 109, 51, .5); border-radius: 10px; }
    .bosses img { width: 96px; height: 96px; border-radius: 8px; grid-row: span 2; }
    .bosses h3 { font: 600 19px Georgia, serif; color: var(--gold); margin: 0; }
    .bosses h3 small { color: var(--muted); font: 13px system-ui, sans-serif; margin-left: 8px; }
    .bosses p { margin: 2px 0 6px; }
    .bosses ul { margin: 6px 0 10px; padding-left: 18px; font-size: 14px; color: var(--muted); }
    .bosses ul b { color: var(--ink); }
    .bosses .acts a { margin: 0 10px 0 0; }
    @media (max-width: 520px) { .bosses > li { grid-template-columns: 64px 1fr; } .bosses img { width: 64px; height: 64px; } }
    .abilities { width: 100%; border-collapse: collapse; font-size: 14px; }
    .abilities th, .abilities td { text-align: left; vertical-align: top; padding: 9px 10px; border-bottom: 1px solid rgba(138, 109, 51, .4); }
    .abilities thead th { color: var(--muted); font-weight: 600; font-size: 12px; }
    .abilities tbody th { color: var(--gold); min-width: 130px; }
    .abilities td:nth-child(2) { color: var(--muted); min-width: 140px; }
    .lead { display: flex; gap: 18px; align-items: flex-start; }
    .lead img { width: 128px; height: 128px; border-radius: 10px; flex: none; }
    .lead p { margin: 0 0 10px; }
    .turn { display: flex; justify-content: space-between; gap: 16px; margin-top: 28px; }
    @media (max-width: 520px) { .lead img { width: 80px; height: 80px; } .abilities, .abilities tbody, .abilities tr, .abilities th, .abilities td { display: block; padding: 2px 0; border: 0; }
      .abilities thead { display: none; } .abilities tr { padding: 10px 0; border-bottom: 1px solid rgba(138, 109, 51, .4); } }
    .note { color: var(--muted); font-size: 13px; border: 1px solid var(--gold-dim); border-radius: 8px; padding: 10px 14px; margin-top: 28px; }
    footer { color: var(--muted); font-size: 12px; text-align: center; margin-top: 32px; }
  </style>
</head>
<body>
  <main>
${o.main}    <footer>Free and fan-made: <a href="${KOFI}">support it on Ko-fi</a>. Not affiliated with or endorsed by Blizzard Entertainment.</footer>
  </main>
</body>
</html>
`;
}

function page(spec: Spec): string {
  const title = specTitle(spec);
  const cls = classKey(spec.className);
  const builds = spec.builds ?? [];
  const url = `${SITE}${spec.id}/`;
  const description = clip(`${title} rotation for WoW Forever at level 60: the priority list, ${builds.length} talent build${builds.length === 1 ? '' : 's'} from the sims, and a training dummy in your browser to practise it. Free.`, 160);
  const help = paragraphs(spec.help).map((p) => `<p>${esc(p)}</p>`).join('\n      ');
  const buildRows = builds.map((b) => {
    const pts = b.talentString ? pointsPerTree(cls, b.talentString).join('/') : '';
    const play = `../?class=${spec.id}&amp;build=${encodeURIComponent(b.id)}`;
    const plan = `../?planner=${cls}&amp;spec=${spec.id}&amp;build=${encodeURIComponent(b.id)}`;
    return `<li><span><b>${esc(b.name ?? b.label)}</b> ${pts}<small>${esc(b.source ?? '')}</small></span><span class="acts"><a href="${plan}">Talents</a><a class="play" href="${play}">Play</a></span></li>`;
  }).join('\n        ');
  const others = CLASSES.map((c) => {
    const links = SPECS.filter((s) => s.className === c.name)
      .map((s) => (s === spec ? `<b>${esc(specTitle(s))}</b>` : `<a href="../${s.id}/" style="color:${c.color}">${esc(specTitle(s))}</a>`));
    return links.length ? `<li>${links.join(' · ')}</li>` : '';
  }).join('');
  return shell({ title: `${title} Rotation and Builds · WoW Forever`, description, url, color: colorOf(spec.className), trail: [[title, url]], main: `    <div class="crumb"><a href="../">Forever Rotations</a> › ${esc(spec.className)}</div>
    <h1><span>${esc(title)}</span> rotation in WoW Forever</h1>
    <p class="sub">Level 60: the priority list, the builds, and a training dummy to practise on, in your browser or on a phone. Free.</p>
    <p>${esc(spec.welcome)}</p>
    <a class="cta" href="../?class=${spec.id}">Practise it now ›</a>
    <h2>How the ${esc(title)} rotation works</h2>
      ${help}
    <h2>${esc(title)} talent builds</h2>
    <ul class="builds">
        ${buildRows}
    </ul>
    <p class="note"><b>Speculative, built on the sims.</b> The talents, builds, rotations and numbers follow the community sims (<a href="https://www.wowsims.com/forever/">WoWSims Forever</a>,
      our main source; the builds marked community and some older numbers come from foreversim and gunba's retired wow-forever-sim) and our reading of the beta and of raid logs, so they may not match the live game. A practice tool for a
      rotation's rhythm: it shows no DPS. Spotted something wrong? <a href="${ISSUES}">Tell us on GitHub</a>.</p>
    <h2>Raid bosses</h2>
    <p>Play the same builds against raid bosses, mechanics included: ${RAIDS.map((r) => `<a href="../raids/${r.id}/">${esc(r.name)}</a>`).join(' · ')}.</p>
    <h2>Other classes</h2>
    <ul class="others">${others}</ul>
` });
}

/** The jobs a fight offers, from the fights themselves. */
function jobsOf(id: string): readonly { id: string; name: string; description: string }[] {
  if (id === 'onyxia') return onyxiaJobs.choices;
  if (id === 'khalith') return khalithJobs.choices;
  if (id === 'chillhowl' || id === 'amethrax') return deepsJobs(id).choices;
  if (id === 'tangleclaw' || id === 'well') return trialJobs(id).choices;
  if (isSummit(id)) return summitJobs(id).choices;
  return prisonJobs(id as PrisonId).choices;
}

function raidPage(raid: Raid): string {
  const names = raid.bosses.map((b) => b.name);
  const url = `${SITE}raids/${raid.id}/`;
  const one = raid.bosses.length === 1;
  const description = clip(`Practise ${one ? names[0] : `all ${names.length} ${raid.name} bosses`} for WoW Forever alone, in your browser: a simulated raid, the mechanics with timers from first kills, and a job for your class.`, 160);
  const rows = raid.bosses.map((b) => `<li id="${b.id}"><img src="../../bosses/${b.id}.webp" alt="${esc(b.name)}, as drawn in Forever Rotations" width="96" height="96" loading="lazy">
        <div><h3><a href="${bossSlug(b)}/">${esc(b.name)}</a><small>${b.time} with the raid alone</small></h3><p>${esc(BOSS_GUIDES[b.id].intro)}</p></div>
        <div><ul><li><b>Learn:</b> ${esc(BOSS_GUIDES[b.id].abilities.map(([name]) => name).join(', '))}.</li>
          <li><b>Jobs:</b> ${esc(jobsOf(b.id).map((j) => j.name).join(', '))}.</li></ul>
        <span class="acts"><a class="play" href="../../?boss=${b.id}">Practise ${esc(b.name)}</a><a href="${bossSlug(b)}/">Guide</a>${(b.starts ?? []).map((s) => `<a href="../../?boss=${s.id}">${esc(s.name)}</a>`).join('')}</span></div></li>`).join('\n      ');
  const others = RAIDS.map((r) => (r === raid ? `<b>${esc(r.name)}</b>` : `<a href="../${r.id}/">${esc(r.name)}</a>`)).join(' · ');
  const specs = CLASSES.map((c) => SPECS.filter((s) => s.className === c.name).map((s) => `<a href="../../${s.id}/" style="color:${c.color}">${esc(specTitle(s))}</a>`).join(' · ')).filter(Boolean).map((l) => `<li>${l}</li>`).join('');
  return shell({ title: `${raid.name} ${one ? 'Guide' : 'Boss Guides'} and Practice · WoW Forever`, description, url, trail: [[raid.name, url]], main: `    <div class="crumb"><a href="../../">Forever Rotations</a> › Raids</div>
    <h1>${esc(raid.name)} ${one ? 'guide' : 'boss guides'} and practice</h1>
    <p class="sub">WoW Forever, ${raid.players} players, level 60, in your browser or on a phone. Free.</p>
    <p>Learn ${one ? 'the fight' : 'each fight'} before raid night, alone and with your own rotation. A simulated raid heals, tanks and brings the boss down at the pace of real first kills,
      while you do your part: stand where you should, carry your marks away, switch targets and interrupt. Afterwards a review says what you did well and what hit you.</p>
    <a class="cta" href="../../?boss=${raid.bosses[0].id}">Choose your class and start ›</a>
    <h2>${one ? 'The boss' : `The ${names.length} bosses`} and what you can practise</h2>
    <ul class="bosses">
      ${rows}
    </ul>
    <p class="note"><b>Where the numbers come from.</b> Fight lengths, timers, hits and who does which job come from first kills on Warcraft Logs, not from speed runs. What the logs do not show, such as the
      room's shape, the healing you get and where the raid stands, is ours. Blizzard changes these fights with hotfixes, so a number can be behind. Spotted something wrong? <a href="${ISSUES}">Tell us on GitHub</a>.</p>
    <h2>Other raids</h2>
    <p>${others}</p>
    <h2>Rotation guides by class</h2>
    <ul class="others">${specs}</ul>
` });
}

function bossPage(raid: Raid, boss: Boss): string {
  const guide = BOSS_GUIDES[boss.id], url = `${SITE}raids/${raid.id}/${bossSlug(boss)}/`, up = '../../../';
  const name = esc(boss.name), at = raid.bosses.indexOf(boss);
  const description = clip(`${boss.name} in ${raid.name}, WoW Forever: every ability with its timer, what to do about it, and the fight in your browser to practise alone. ${boss.blurb}`, 160);
  const rows = guide.abilities.map(([ability, when, what]) => `<tr><th scope="row">${esc(ability)}</th><td>${esc(when)}</td><td>${esc(what)}</td></tr>`).join('\n        ');
  const jobs = jobsOf(boss.id).map((j) => `<li><b>${esc(j.name)}.</b> ${esc(j.description)}</li>`).join('\n      ');
  const link = (b: Boss | undefined, text: (n: string) => string) => (b ? `<a href="../${bossSlug(b)}/">${text(esc(b.name))}</a>` : '<span></span>');
  const specs = CLASSES.map((c) => SPECS.filter((s) => s.className === c.name).map((s) => `<a href="${up}${s.id}/" style="color:${c.color}">${esc(specTitle(s))}</a>`).join(' · ')).filter(Boolean).map((l) => `<li>${l}</li>`).join('');
  return shell({ title: `${boss.name} Guide and Practice · ${raid.name} · WoW Forever`, description, url, image: IMAGE,
    trail: [[raid.name, `${SITE}raids/${raid.id}/`], [boss.name, url]], main: `    <div class="crumb"><a href="${up}">Forever Rotations</a> › <a href="../">${esc(raid.name)}</a> › ${name}</div>
    <h1>${name} guide and practice</h1>
    <p class="sub">${esc(raid.name)}, WoW Forever, ${raid.players} players${raid.bosses.length > 1 ? `, boss ${at + 1} of ${raid.bosses.length}` : ''}.</p>
    <div class="lead"><img src="${up}bosses/${boss.id}.webp" alt="${name}, as drawn in Forever Rotations" width="128" height="128">
      <div><p>${esc(guide.intro)}</p>
      <p><b>Health:</b> ${esc(guide.health)}. <b>A first kill</b> takes about ${boss.time}.</p>
      <a class="cta" href="${up}?boss=${boss.id}">Practise ${name} ›</a></div></div>
    <h2>${name}'s abilities and timers</h2>
    <table class="abilities">
      <thead><tr><th scope="col">Ability</th><th scope="col">When</th><th scope="col">What to do</th></tr></thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
    <h2>What you can practise</h2>
    <p>Choose your class and a build, then a job. A simulated raid does the rest, and a review at the end says what you did well and what hit you.</p>
    <ul>
      ${jobs}
    </ul>
    <p class="note"><b>Where the numbers come from.</b> Times and hits are medians of real first kills on Warcraft Logs, after armor and resistances, so yours will differ a little. Blizzard changes
      these fights with hotfixes, so a number can be behind. Spotted something wrong? <a href="${ISSUES}">Tell us on GitHub</a>.</p>
    <div class="turn">${link(raid.bosses[at - 1], (n) => `‹ ${n}`)}${link(raid.bosses[at + 1], (n) => `${n} ›`)}</div>
    <h2>Rotation guides by class</h2>
    <ul class="others">${specs}</ul>
` });
}

if (!fs.existsSync(`${OUT}/index.html`)) throw new Error('Run vite build first: dist/index.html is missing');
const today = new Date().toISOString().slice(0, 10);
/** The day each page's text last changed, kept in the repo: a sitemap that says "today" for all of them says nothing. */
const DATES = 'tools/seo_dates.json';
const dates: Record<string, { text: string; day: string }> = fs.existsSync(DATES) ? JSON.parse(fs.readFileSync(DATES, 'utf8')) : {};
const kept: typeof dates = {};
function publish(path: string, html: string): void {
  if (path) { fs.mkdirSync(`${OUT}/${path}`, { recursive: true }); fs.writeFileSync(`${OUT}/${path}index.html`, html); }
  const words = html.slice(html.indexOf('<main')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const text = createHash('sha256').update(words).digest('hex').slice(0, 12);
  kept[path] = dates[path]?.text === text ? dates[path] : { text, day: today };
}

// The first screen as text: the start menu replaces it as soon as its script runs.
const start = `<main class="picker" id="home">
  <h1 class="picker-title">Forever Rotations</h1>
  <p class="picker-sub">${HOME_INTRO}</p>
  <section class="picker-guides">${homeHtml()}</section>
</main>`;
const home = fs.readFileSync(`${OUT}/index.html`, 'utf8');
if (!home.includes('<div id="app">')) throw new Error('dist/index.html has no #app to write the first screen into');
if (!home.includes('id="home"')) fs.writeFileSync(`${OUT}/index.html`, home.replace('<div id="app">', () => `<div id="app">${start}`));
publish('', start);
for (const spec of SPECS) publish(`${spec.id}/`, page(spec));
for (const raid of RAIDS) {
  publish(`raids/${raid.id}/`, raidPage(raid));
  for (const boss of raid.bosses) publish(`raids/${raid.id}/${bossSlug(boss)}/`, bossPage(raid, boss));
}
fs.writeFileSync(DATES, `${JSON.stringify(kept, null, 1)}\n`);
fs.writeFileSync(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.entries(kept).map(([path, { day }]) => `  <url><loc>${SITE}${path}</loc><lastmod>${day}</lastmod></url>`).join('\n')}
</urlset>
`);
console.log(`SEO: ${SPECS.length} spec pages, ${RAIDS.length} raid pages, ${RAIDS.reduce((n, r) => n + r.bosses.length, 0)} boss pages and a sitemap with ${Object.keys(kept).length} URLs`);
