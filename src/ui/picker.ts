// The start menu, before anything heavy loads: 1. a class; 2. who you are (race
// and one of the class's builds, its talent trees drawn); 3. what to practice,
// your rotation on the training dummies or a raid boss. Each screen has its own
// address (?menu=<spec>&build=<build>), so the browser's Back walks through
// them and the yard's Menu button returns to the last one. Playing opens the
// yard at ?class=<spec>&build=<build>&race=<race>&fight=<dummies or a boss>.
import type { Spec, SpecBuild } from '../engine/types';
import { RAIDS, bossById, type Boss } from '../encounters/catalog';
import { localRaces, raceKey, raceLabel } from '../model-map';
import { SPECS } from '../specs';
import { DISCLAIMER_HTML, INSPIRATION_HTML, SUPPORT_HTML } from './disclaimer';
import { iconHtml } from './icon';
import { load, save } from './storage';
import { talentTreesHtml } from './talent-tree';
import { CLASSES, classKey, mainTree, specTitle } from './talents-data';

const h = (tag: string, cls = '', html = '') => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html) el.innerHTML = html;
  return el;
};
const link = (cls: string, html: string, href: string) => {
  const a = h('a', cls, html) as HTMLAnchorElement;
  a.href = href;
  return a;
};
const wowIcon = (name: string) => `<img class="wow-icon" src="${import.meta.env.BASE_URL}icons/${name}.jpg" alt="" draggable="false">`;
const split = (s: string) => s.split('-').map((t) => [...t].reduce((a, d) => a + Number(d), 0));
const colorOf = (className: string) => CLASSES.find((c) => c.name === className)?.color ?? '#d8b25a';
const buildName = (b: SpecBuild) => b.name ?? b.label;

interface Group { title: string; icon: string | null; entries: { spec: Spec; build: SpecBuild }[] }

/** A class's builds by spec; a class with one spec (rogue, warrior) is split by the tree each build puts most points in. */
function groupsOf(className: string): Group[] {
  const specs = SPECS.filter((s) => s.className === className);
  const cls = classKey(className);
  const groups = new Map<string, Group>();
  for (const spec of specs) {
    for (const build of spec.builds ?? []) {
      const tree = build.talentString ? mainTree(cls, build.talentString) : null;
      const title = specs.length > 1 ? spec.specName : tree?.name ?? spec.specName;
      let g = groups.get(title);
      if (!g) groups.set(title, (g = { title, icon: tree?.icon ?? null, entries: [] }));
      g.entries.push({ spec, build });
    }
  }
  return [...groups.values()];
}

/** What the yard last had open for this spec: its build and its fight. */
const lastPlayed = (spec: Spec) => {
  const prefs = load<{ options?: { build?: string }; encounter?: string }>(`fpy.${spec.id}.v5${spec.prefsRevision ? `.r${spec.prefsRevision}` : ''}`);
  return { build: spec.builds?.find((b) => b.id === prefs?.options?.build), fight: prefs?.encounter ?? 'dummies' };
};

export function showPicker(app: HTMLElement): void {
  app.querySelector('.loading')?.remove();
  document.title = 'Forever Rotations · WoW Forever';
  const root = h('div', 'picker');
  app.append(root);
  const lastSpec = SPECS.find((s) => s.id === load<string>('fpy.class'));

  /** A raid page's link (?boss=): the boss waits while you choose class and build. */
  const wanted = () => bossById(new URLSearchParams(location.search).get('boss') ?? '');
  const keep = (query: string) => { const id = new URLSearchParams(location.search).get('boss'); return wanted() ? `${query || '?'}${query ? '&' : ''}boss=${id}` : query; };
  /** To another screen, with its own step in the browser's history. */
  const go = (query: string) => {
    history.pushState(null, '', query || location.pathname);
    route();
  };
  const back = (text: string, query: string) => {
    const b = h('button', 'hud-btn picker-back', `‹ ${text}`);
    b.addEventListener('click', () => go(query));
    return b;
  };

  // ---------------------------------------------------------------- 1. class
  const showClasses = () => {
    root.append(h('h1', 'picker-title', 'Forever Rotations'),
      h('p', 'picker-sub', wanted() ? `Choose your class to practise ${wanted()!.boss.name}.` : 'Practise WoW Forever alone: your rotation on a training dummy, or a raid boss and its mechanics. Choose your class.'),
      h('div', 'disclaimer-box', DISCLAIMER_HTML));
    if (lastSpec) {
      const { build, fight } = lastPlayed(lastSpec);
      const spec = ['WoW Forever', lastSpec.className].includes(lastSpec.specName) ? '' : ` ${lastSpec.specName}`;
      const boss = bossById(fight);
      root.append(link('hud-btn picker-last play', `Continue: ${lastSpec.className}${spec} · ${boss ? boss.boss.name : 'Training dummies'}`,
        `?class=${lastSpec.id}${build ? `&build=${encodeURIComponent(build.id)}` : ''}&fight=${boss ? fight : 'dummies'}`));
    }
    const grid = h('div', 'class-grid');
    for (const c of CLASSES) {
      const count = SPECS.filter((s) => s.className === c.name).reduce((n, s) => n + (s.builds?.length ?? 0), 0);
      if (!count) continue;
      const btn = h('button', 'class-card', `${iconHtml(`class_${classKey(c.name)}`)}<b style="color:${c.color}">${c.name}</b><small>${count} builds</small>`);
      btn.addEventListener('click', () => go(keep(`?menu=${classKey(c.name)}`)));
      grid.append(btn);
    }
    root.append(grid);
    root.append(link('hud-btn picker-last', 'Talent planner', `?planner=${load<string>('fpy.planner') ?? classKey(lastSpec?.className ?? 'warrior')}`));
    (root.lastElementChild as HTMLElement).title = "Any class's talent trees, with the level each point comes at and what WoW Forever changed";
    // Each spec's page (built by tools/seo_pages.ts): what its rotation is about, its builds, and a way in for search engines.
    const guides = h('nav', 'picker-guides', '<h2>Rotation guides</h2>');
    const list = h('div', 'picker-guide-list');
    for (const c of CLASSES) {
      for (const s of SPECS.filter((x) => x.className === c.name)) {
        const a = link('', specTitle(s), `${s.id}/`);
        a.style.color = c.color;
        list.append(a);
      }
    }
    guides.append(list, h('h2', '', 'Raid boss practice'));
    const raids = h('div', 'picker-guide-list');
    for (const r of RAIDS) raids.append(link('', r.name, `raids/${r.id}/`));
    guides.append(raids);
    root.append(guides);
    root.append(h('p', 'picker-note', INSPIRATION_HTML));
    root.append(h('p', 'picker-note', `${SUPPORT_HTML}<br>Not affiliated with or endorsed by Blizzard Entertainment.`));
  };

  // -------------------------------------------------------- 2. race and build
  const showBuilds = (className: string) => {
    const cls = classKey(className);
    root.append(back('Classes', keep('')), h('h1', 'picker-title', `${iconHtml(`class_${cls}`)}<span style="color:${colorOf(className)}">${className}</span>`),
      h('p', 'picker-sub', `Choose your race, then a build${wanted() ? ` for ${wanted()!.boss.name}` : ''}. Each build brings its talents, gear, action bar and the sims' priority list for the glow.`));
    root.append(raceRow(cls));
    for (const g of groupsOf(className)) {
      const sec = h('section', 'build-group');
      sec.append(h('h2', '', `${g.icon ? wowIcon(g.icon) : ''}${g.title}`));
      for (const { spec, build } of g.entries) {
        const card = h('div', 'build-card');
        const pts = build.talentString ? split(build.talentString).join('/') : '';
        const info = h('div', 'build-info', `<b>${buildName(build)}</b><span>${pts}</span><small>${build.source ?? ''}</small>`);
        const talents = h('button', 'hud-btn small', 'Talents');
        const plan = link('hud-btn small', 'Planner', `?planner=${cls}&spec=${spec.id}&build=${encodeURIComponent(build.id)}`);
        plan.title = 'Open these talents in the talent planner';
        const boss = new URLSearchParams(location.search).get('boss');
        const next = wanted() ? link('hud-btn small play', 'Play', `?class=${spec.id}&build=${encodeURIComponent(build.id)}&fight=${boss}`) : h('button', 'hud-btn small play', 'Choose');
        if (!wanted()) next.addEventListener('click', () => go(`?menu=${spec.id}&build=${encodeURIComponent(build.id)}`));
        const actions = h('div', 'build-actions');
        actions.append(talents, plan, next);
        const trees = h('div', 'build-trees hidden');
        talents.addEventListener('click', () => {
          if (!trees.innerHTML && build.talentString) trees.innerHTML = talentTreesHtml(cls, build.talentString);
          trees.classList.toggle('hidden');
          talents.classList.toggle('active', !trees.classList.contains('hidden'));
        });
        card.append(info, actions, trees);
        sec.append(card);
      }
      root.append(sec);
    }
  };

  /** Your race and sex, one button each. The choice is kept per class. */
  const raceRow = (cls: string) => {
    const row = h('div', 'race-row');
    row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-label', 'Race');
    void localRaces(cls).then((races) => {
      if (!races) { row.remove(); return; }
      const now = load<string>(raceKey(cls)) ?? races.start;
      // Skyborne druids stay in form: they need no character model.
      for (const who of cls === 'druid' ? [...races.list, 'highorder', 'windshaper'] : races.list) {
        const b = h('button', 'race-chip', raceLabel(who));
        b.setAttribute('role', 'radio');
        const mark = (on: boolean) => { b.classList.toggle('active', on); b.setAttribute('aria-checked', String(on)); };
        mark(who === now);
        b.addEventListener('click', () => {
          save(raceKey(cls), who);
          for (const x of row.children) { x.classList.toggle('active', x === b); x.setAttribute('aria-checked', String(x === b)); }
        });
        row.append(b);
      }
    });
    return row;
  };

  // ---------------------------------------------------- 3. what to practice
  const showPractice = (spec: Spec, build: SpecBuild | undefined) => {
    const cls = classKey(spec.className);
    const play = (fight: string) => `?class=${spec.id}${build ? `&build=${encodeURIComponent(build.id)}` : ''}&fight=${fight}`;
    const who = h('div', 'picker-who', `${iconHtml(`class_${cls}`)}<div><b style="color:${colorOf(spec.className)}">${SPECS.filter((s) => s.className === spec.className).length > 1 ? specTitle(spec) : spec.className}</b><small></small></div>`);
    const detail = who.querySelector('small')!;
    detail.textContent = build ? buildName(build) : '';
    void localRaces(cls).then((races) => {
      const race = load<string>(raceKey(cls)) ?? races?.start;
      if (race) detail.textContent = [raceLabel(race), build && buildName(build)].filter(Boolean).join(' · ');
    });
    const change = h('button', 'hud-btn small', 'Change');
    change.title = 'Another race or build';
    change.addEventListener('click', () => go(`?menu=${cls}`));
    who.append(change);
    root.append(back(spec.className, `?menu=${cls}`), h('h1', 'picker-title', 'What do you want to practise?'), who);

    const rotation = link('practice-card', `<span class="practice-pic dummy-pic">${iconHtml('dummy')}</span>
      <span><b>Practise your rotation</b><small>One to three training dummies, no mechanics. The next ability of the sims' priority list glows.</small></span>
      <span class="practice-go">Start</span>`, play('dummies'));
    root.append(rotation, h('h2', 'practice-head', 'Practise a raid boss'),
      h('p', 'picker-sub practice-sub', 'A simulated raid does its part while you play your rotation and the mechanics. Timers and hits come from first kills on Warcraft Logs.'));
    const last = lastPlayed(spec).fight;
    for (const raid of RAIDS) {
      const sec = h('section', 'raid-group', `<h2>${raid.name}<small>${raid.players} players</small></h2>`);
      const grid = h('div', 'boss-grid');
      for (const boss of raid.bosses) grid.append(bossCard(boss, play, boss.id === last || !!boss.starts?.some((s) => s.id === last)));
      sec.append(grid);
      root.append(sec);
    }
  };

  const bossCard = (boss: Boss, play: (fight: string) => string, last: boolean) => {
    const card = h('div', `boss-card${last ? ' last' : ''}`);
    const main = link('boss-main', `<span class="boss-pic"><img src="${import.meta.env.BASE_URL}bosses/${boss.id}.webp" alt="" loading="lazy" onerror="this.remove()"></span>
      <span class="boss-words"><b>${boss.name}</b><small>${boss.blurb}</small></span><span class="boss-time" title="With the raid alone">${boss.time}</span>`, play(boss.id));
    card.append(main);
    if (boss.starts) {
      const row = h('div', 'boss-starts');
      for (const s of boss.starts) row.append(link('hud-btn small', s.name, play(s.id)));
      card.append(row);
    }
    return card;
  };

  // ----------------------------------------------------------------- routes
  const route = () => {
    root.innerHTML = '';
    const params = new URLSearchParams(location.search);
    const menu = params.get('menu');
    const cls = CLASSES.find((c) => classKey(c.name) === menu);
    const build = params.get('build');
    const spec = SPECS.find((s) => s.id === menu);
    // A class with one spec shares its id ("rogue"): with a build it is that spec's last screen.
    if (spec && (build !== null || !cls)) showPractice(spec, spec.builds?.find((b) => b.id === build) ?? spec.builds?.[0]);
    else if (cls) showBuilds(cls.name);
    else showClasses();
    root.scrollTo(0, 0);
  };
  window.addEventListener('popstate', route);
  route();
}
