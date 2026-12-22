// node tools/wcl_deeps_stats.mjs [boss ...] [--samples]
// Offline. Only emit aggregate measurements, spell names and known targets.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = 'downloads/wcl/deeps';
const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'));
const args = process.argv.slice(2);
const samples = args.includes('--samples');
const ids = ['chillhowl', 'amethrax', 'tangleclaw', 'well', 'dellynar', 'ravus', 'sonya', 'umbrinoth'];
const current = readFileSync(join(root, 'README.md'), 'utf8').split('\n')
  .filter(s => /^\| .* \| [\d,]+ \| \d+ \[/.test(s)).map(s => Number(s.split('|')[3].replaceAll(',', '')));
if (current.length !== ids.length) throw Error('Check the current HP table');
const specs = [
  ['Warrior-Protection', 'prot'], ['Paladin-Protection', 'paladin-prot'], ['Druid-Guardian', 'druid-bear'],
  ['Warrior-Fury', 'fury'], ['Warrior-Arms', 'arms'], ['Rogue-Combat', 'combat'], ['Rogue-Subtlety', 'subtlety'],
  ['Rogue-Assassination', 'assassination'], ['Druid-Feral', 'druid-cat'], ['Druid-Balance', 'druid-balance'],
  ['Hunter-Marksmanship', 'hunter-mm'], ['Hunter-BeastMastery', 'hunter-bm'], ['Hunter-Survival', 'hunter-sv'],
  ['Mage-Arcane', 'mage-arcane'], ['Mage-Fire', 'mage-fire'], ['Mage-Frost', 'mage-frost'],
  ['Paladin-Retribution', 'paladin-ret'], ['Priest-Shadow', 'priest-shadow'],
  ['Shaman-Enhancement', 'shaman-enhancement'], ['Shaman-Elemental', 'shaman-elemental'],
  ['Warlock-Affliction', 'warlock-affliction'], ['Warlock-Destruction', 'warlock-destruction'],
  ['Warlock-Demonology', 'warlock-demonology'],
];
function split(id, boss) {
  const { shares } = read(join(id, 'split.json'));
  // Sum published rounded shares. Preserve missing targets and rounding error.
  const groups = {
    tangleclaw: [[boss], ['Fire Totem', 'Earth Totem', 'Water Totem', 'Wind Totem'], ['Raging Rumbler'], ['Crushing Waters']],
    well: [[boss], ['Corrupted Tear']],
    ravus: [['Ravus'], ['Darlissa'], ['a charmed raider']],
    sonya: [[boss], ['Avatar of Vengeance']],
    umbrinoth: [[boss], ['Fel Imp'], ['Enraged Felguard'], ['Felhunter']],
  }[id] ?? [[boss]];
  if (samples) console.log('  ' + id + ': [');
  else console.log('Players and whole-kill %', groups.map(g => g.join('+')).join(' / '));
  for (const [spec, key] of specs) {
    const s = shares[spec];
    if (!s || s.players < 5) continue;
    const values = groups.map(names => names.reduce((sum, n) => sum + (s.targets[n] ?? 0), 0));
    if (samples) console.log("    ['" + key + "', " + s.players + ', ' + values.join(', ') + '],');
    else console.log(spec, s.players, ...values);
  }
  if (samples) console.log('  ],');
}

function range(xs) {
  const a = xs.filter(Number.isFinite).sort((x, y) => x - y);
  if (!a.length) return '-';
  const q = p => +a[Math.round(p * (a.length - 1))].toFixed(2);
  return q(.5) + ' [' + q(.1) + ', ' + q(.9) + ']';
}
function groups(events, key) {
  const result = new Map();
  for (const e of events) {
    const k = key(e);
    if (!result.has(k)) result.set(k, []);
    result.get(k).push(e);
  }
  return result;
}
function bursts(events) {
  const result = [];
  for (const e of events) {
    const prev = result.at(-1);
    if (prev && e.t - prev.end < .8) { prev.n++; prev.end = e.t; }
    else result.push({ t: e.t, end: e.t, n: 1 });
  }
  return result;
}
const landed = h => h.amount > 0 && h.hitType !== 0;
const gaps = events => events.slice(1).map((e, i) => e.t - events[i].t);

function measure(id, fights, boss) {
  const hp = current[ids.indexOf(id)];
  console.log('\n##', id, fights.length, 'kills, current HP', hp);
  console.log('Longest kill', Math.max(...fights.map(f => f.duration)));
  const stats = new Map();
  function add(k, ...values) {
    if (!stats.has(k)) stats.set(k, []);
    for (const v of values) if (Number.isFinite(v)) stats.get(k).push(v);
  }
  const clock = new Map(), amounts = new Map();
  const histories = new Set();
  for (const f of fights) {
    const enemy = new Set(f.enemies.map(e => e.name));
    const casts = f.casts.filter(c => c.type === 'cast' && enemy.has(c.by));
    const done = name => casts.filter(c => c.name === name);
    const max = casts.find(c => c.by === boss && c.maxHp)?.maxHp;
    if (!max) throw Error('No boss HP for ' + id);
    add('Kill (s)', f.duration);
    add('Scaled kill (s)', f.duration * hp / max);
    for (const [by, list] of groups(casts, c => c.by)) {
      for (const n of new Set(list.map(c => c.maxHp).filter(Number.isFinite))) histories.add(by + ' ' + n);
    }
    for (const [name, list] of groups(casts, c => c.name)) {
      if (!clock.has(name)) clock.set(name, []);
      clock.get(name).push(bursts(list));
      for (const c of list) {
        const start = f.casts.findLast(x => x.type === 'begincast' && x.name === name && x.by === c.by &&
          x.byInstance === c.byInstance && x.t <= c.t && c.t - x.t < 15);
        if (start) add(name + ' cast (s)', c.t - start.t);
        if (['Totemic Resurgence', 'Time Stop', 'Avatar of Vengeance', 'Might of the Legion', 'Nether Tear'].includes(name))
          add(name + ' HP %', c.hp);
      }
    }
    const hits = f.hits.filter(h => enemy.has(h.by) || ['Power Overwhelming', 'Unstable Amethyst'].includes(h.name));
    for (const [name, list] of groups(hits.filter(landed), h => (h.name === 'Melee' ? h.by + ' ' : '') + h.name + (h.tick ? ' tick' : ''))) {
      if (!amounts.has(name)) amounts.set(name, []);
      amounts.get(name).push(...list);
      if (list[0].tick) for (const player of groups(list, h => h.onId).values())
        add(name + ' spacing (s)', ...gaps(player).filter(n => n > 0 && n <= 5));
    }
    for (const [name, list] of groups(f.adds, a => a.name)) {
      if (!enemy.has(name)) continue;
      add(name + ' seen', list.length);
      add(name + ' first to last hit (s)', ...list.map(a => a.last - a.first));
      add(name + ' peak', Math.max(...list.map(a => list.filter(b => b.first <= a.first && b.last >= a.first).length)));
    }
    const pending = new Map();
    for (const a of f.auras) {
      if (!enemy.has(a.by) && a.name !== 'Power Overwhelming') continue;
      const k = a.name + '|' + a.on, q = pending.get(k) ?? [];
      if (a.type === 'applydebuff') q.push(a.t);
      if (a.type === 'removedebuff' && q.length) add(a.name + ' duration (FIFO)', a.t - q.shift());
      pending.set(k, q);
    }
    details(id, f, done, add);
  }
  console.log('Observed HP:', [...histories].sort().join(', '));
  console.log('Nth completions (s), grouped within 0.8 s, x = median multiplicity');
  for (const [name, rows] of clock) {
    const cols = [];
    for (let i = 0; i < 24; i++) {
      const at = rows.map(row => row[i]).filter(Boolean);
      if (at.length < .4 * fights.length) break;
      const mult = at.map(e => e.n).sort((a, b) => a - b)[Math.round((at.length - 1) / 2)];
      cols.push(range(at.map(e => e.t)) + (mult > 1 ? 'x' + mult : ''));
    }
    console.log(name, rows.length + '/' + fights.length, cols.join('  ') || range(rows.map(r => r[0].t)));
  }
  console.log('Landed hits: n, after mitigation, raw');
  for (const [key, list] of amounts) console.log(key, list.length, range(list.map(h => h.amount)), range(list.map(h => h.raw)));
  if (stats.has('Peak Power')) console.log('Peak extremes', Math.min(...stats.get('Peak Power')), Math.max(...stats.get('Peak Power')));
  for (const [key, list] of stats) if (list.length) console.log(key, list.length, range(list), /count|Chain landed|Upheaval landed|anyone/.test(key) ? 'total ' + list.reduce((a, b) => a + b, 0) : '');
}

function details(id, f, done, add) {
  if (id === 'dellynar') {
    const turns = [];
    for (const c of done('Arcane Orb')) {
      const hits = f.hits.filter(h => h.name === c.name && h.t >= c.t - .1 && h.t < c.t + 7);
      const soaks = hits.filter(h => h.spell === 1295764);
      const eruption = hits.filter(h => h.spell === 1297881 && landed(h));
      const team = new Set(soaks.map(h => h.onId));
      if (!team.size) continue;
      turns.push(team);
      add('Soakers per orb', team.size);
      add('Intercept', ...soaks.filter(landed).map(h => h.amount));
      add('Intercept raw', ...soaks.filter(landed).map(h => h.raw));
      add('Eruption delay', eruption[0]?.t - c.t);
      add('Eruption with ' + team.size, ...eruption.map(h => h.amount));
      add('Eruption raw with ' + team.size, ...eruption.map(h => h.raw));
    }
    const common = (a, b) => [...a].filter(x => b.has(x)).length;
    add('No adjacent repeat count', Number(turns.every((team, i) => i === 0 || !common(team, turns[i - 1]))));
    for (let i = 2; i < turns.length; i++) add('Returning two orbs later', common(turns[i], turns[i - 2]));
    for (const name of ['Arcane Cascade', 'Runic Tempest', 'Overflowing Mana']) {
      for (const hits of groups(f.hits.filter(h => h.name === name), h => h.onId).values())
        add(name + ' short interval', ...gaps(hits).filter(g => g > 0 && g < 4));
    }
    const groupsOfFour = bursts(done('Inexorable Advance'));
    for (let i = 0; i < groupsOfFour.length; i++) {
      add('Advance +' + i % 4, groupsOfFour[i].t - groupsOfFour[i - i % 4].t);
    }
    // Where the five stand, in yards, for the three rows cast by all of them. The first is mixed with the call.
    for (let i = 1; i < groupsOfFour.length; i++) {
      if (i % 4 === 0) continue;
      const row = k => done('Inexorable Advance').filter(c => c.x && c.t >= groupsOfFour[k].t && c.t <= groupsOfFour[k].end);
      const mid = l => [l.reduce((n, c) => n + c.x, 0) / l.length / 100, l.reduce((n, c) => n + c.y, 0) / l.length / 100];
      const here = row(i);
      add('Images and boss in a row', here.length);
      if (i % 4 > 1) {
        const [a, b] = [mid(row(i - 1)), mid(here)];
        const alongX = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]);
        add('Yards between rows', Math.abs(alongX ? a[0] - b[0] : a[1] - b[1]));
        const line = here.map(c => (alongX ? c.y : c.x) / 100).sort((x, y) => x - y);
        add('Yards between lanes', ...line.slice(1).map((v, k) => v - line[k]));
      }
    }
    const freeze = done('Time Stop')[0].t, max = f.casts.find(c => c.by === f.name && c.maxHp).maxHp;
    add('Time Stop at current HP', freeze * current[ids.indexOf(id)] / max);
    // A second orb within 30 s. The raw amount hides it: only what landed shows the sixfold.
    for (const list of groups(f.hits.filter(h => h.spell === 1295764), h => h.onId).values())
      list.forEach((h, i) => { if (i && landed(h) && h.t - list[i - 1].t > 3 && h.t - list[i - 1].t < 30) add('Second orb within 30 s', h.amount); });
    const blasts = done('Inexorable Advance');
    for (const h of f.hits.filter(h => h.name === 'Overflowing Mana')) add('Mana after a blast', h.t - blasts.findLast(c => c.t <= h.t)?.t);
  }
  if (id === 'sonya') {
    const born = done('Avatar of Vengeance')[0].t, calls = done('Enveloping Shadows'), beams = done('Mark of the Raven').filter(c => c.by === 'Environment');
    const sets = { 'Shadow Barrage': done('Shadow Barrage'), 'Mark (3 s before the beams)': bursts(beams), 'Forceful Kick': done('Forceful Kick'), 'Fan of Knives': done('Fan of Knives') };
    calls.forEach((call, k) => {
      add('Enveloping Shadows #' + (k + 1), call.t);
      const until = Math.min(calls[k + 1]?.t ?? born, born);
      for (const [name, list] of Object.entries(sets))
        list.filter(c => c.t > call.t && c.t < until).slice(0, 3).forEach((c, i) => add('Shadows to ' + name + ' #' + (i + 1), c.t - call.t));
      // Untouchable: her health hardly moves until she is back.
      const third = done('Shadow Barrage').filter(c => c.t > call.t)[2];
      if (third?.hp !== undefined && call.hp !== undefined) add('HP % lost in the shadows (19 s)', call.hp - third.hp);
      add('Her swings in the shadows count', f.hits.filter(h => h.name === 'Melee' && h.by === f.name && h.t > call.t && h.t < call.t + 19).length);
    });
    add('Shadows round', ...gaps(calls));
    for (const [name, list] of Object.entries(sets)) {
      const later = list.filter(c => c.t > born);
      if (!later.length) continue;
      add('Avatar to ' + name, later[0].t - born);
      add(name + ' again after the Avatar', ...gaps(later));
    }
    for (const b of bursts(beams)) {
      const seen = f.auras.filter(a => a.name === 'Mark of the Raven' && a.t > b.t && a.t < b.t + 22).map(a => a.t - b.t);
      if (seen.length) { add('Beams open after', Math.min(...seen)); add('Beams last seen', Math.max(...seen)); }
    }
    const dead = done('Assimilate')[0].t;
    add('Avatar life', dead - born);
    add('Avatar dead to the end', f.duration - dead);
    for (let k = 0; k < 11; k++) add('Spheres from ' + k * 5 + ' s', done('Shadow Sphere').filter(c => c.t >= born + k * 5 && c.t < born + k * 5 + 5).length);
    const dark = f.hits.filter(h => h.name === 'Deepening Shadows');
    add('Deepening Shadows after the call', dark[0].t - calls[0].t);
  }
  if (id === 'umbrinoth') {
    const name = f.name, tears = bursts(done('Nether Tear'));
    tears.forEach((b, i) => add('Portal ' + (i + 1), b.t));
    add('Last fifth', f.duration - tears[3]?.t);
    add('Might to Cave In', done('Cave In')[0].t - done('Might of the Legion')[0].t);
    for (const b of bursts(f.hits.filter(h => h.name === 'Infernal Slash'))) {
      const l = f.hits.filter(h => h.name === 'Infernal Slash' && h.t >= b.t && h.t <= b.end);
      add('Players on a slash', new Set(l.map(h => h.onId)).size);
      add('Slash total raw', l.reduce((n, h) => n + (h.raw ?? 0), 0));
    }
    // Twelve ticks on all ten, every time: nobody walks out of it.
    for (const c of done('Rain of Chaos')) {
      const l = f.hits.filter(h => h.name === 'Rain of Chaos' && h.t >= c.t - .1 && h.t < c.t + 7);
      add('Players in the rain', new Set(l.map(h => h.onId)).size);
      for (const player of groups(l.filter(h => h.tick), h => h.onId).values()) add('Rain ticks each', player.length);
    }
    const swings = groups(f.hits.filter(h => h.name === 'Melee' && h.by === name), h => h.onId);
    const tank = [...swings].sort((a, b) => b[1].length - a[1].length)[0][0];
    for (const h of f.hits.filter(h => h.name === 'Mark of Doom' && landed(h))) {
      add('Doom on the tank count', Number(h.onId === tank));
      add('Doom after its mark', h.t - done('Mark of Doom').findLast(c => c.t <= h.t).t);
    }
    for (const h of f.hits.filter(h => h.name === 'Mark of Chaos' && !h.tick)) add('Chaos on the tank count', Number(h.onId === tank));
    const might = done('Might of the Legion')[0].t, his = f.hits.filter(h => h.name === 'Melee' && h.by === name);
    add('Swing before Might', ...gaps(his.filter(h => h.t < might)).filter(n => n < 5));
    add('Swing after Might', ...gaps(his.filter(h => h.t > might)).filter(n => n < 5));
    for (const kind of ['Fel Imp', 'Enraged Felguard', 'Felhunter'])
      for (const a of f.adds.filter(a => a.name === kind)) add(kind + ' first hit after its portal', a.first - tears.findLast(b => b.t <= a.first)?.t);
    add('Imp explosions', ...done('Phase Explosion').map(c => c.t - tears.findLast(b => b.t <= c.t)?.t));
    add('Felguard blows count', f.hits.filter(h => h.by === 'Enraged Felguard' && /Melee|Strike/.test(h.name)).length);
  }
  if (id === 'ravus') {
    for (const by of ['Ravus', 'Darlissa']) {
      for (const name of ['Passion Nova', 'Ravish']) {
        const list = done(name).filter(c => c.by === by);
        for (let i = 0; i < 4; i++) add(by + ' ' + name + ' #' + (i + 1), list[i]?.t);
      }
      for (const c of done('Out With a Bang').filter(c => c.by === by)) {
        const bang = f.hits.find(h => h.name === c.name && h.by === by && h.t > c.t);
        if (bang && bang.t - c.t < 10) add('Mark to explosion', bang.t - c.t);
      }
    }
    for (const name of ['Passion Nova', 'Ravish']) {
      const list = done(name);
      add(name + ' first pair offset', Math.abs(list.find(c => c.by === 'Ravus')?.t - list.find(c => c.by === 'Darlissa')?.t));
    }
  }
  if (id === 'well') {
    const power = 'Power Overwhelming';
    const applications = f.auras.filter(a => a.name === power && (a.type === 'applydebuff' || a.type === 'applydebuffstack'));
    add('Peak Power', Math.max(...applications.map(a => a.stack ?? 1)));
    for (const c of done(power)) add('Power targets', applications.filter(a => a.type === 'applydebuff' && Math.abs(a.t - c.t) < .3).length);
    // Aura sources only have class. Require a unique carrier and exactly
    // one stack event within 0.11 s. Exclude splash onto other players.
    for (const [cls, list] of groups(applications, a => a.on)) {
      if (f.players.filter(p => 'player:' + p === cls).length !== 1) continue;
      add('Stack interval', ...gaps(list).filter((_, i) => list[i + 1].type === 'applydebuffstack'));
      for (const h of f.hits.filter(h => h.name === power && h.by === cls && h.on === cls && landed(h))) {
        const nearby = list.filter(a => Math.abs(a.t - h.t) < .11);
        if (nearby.length !== 1) continue;
        const n = nearby[0].stack ?? 1;
        add('Power raw per stack', h.raw / n);
        add('Power landed per stack', h.amount / n);
        if ([1, 5, 10, 20, 30].includes(n)) add('Power at ' + n, h.amount);
      }
    }
    for (const hits of groups(f.hits.filter(h => h.by === 'Corrupted Tear'), h => h.byInstance).values()) add('Tear swing', ...gaps(hits));
    for (const hits of groups(f.hits.filter(h => h.name === 'Violent Swell'), h => h.onId).values()) add('Swell spacing', ...gaps(hits));
  }
  if (id === 'tangleclaw') {
    const res = done('Totemic Resurgence')[0].t;
    const later = done('Summon Totem').filter(c => c.t > res);
    add('Later wave count', Number(later.length > 0));
    add('After Resurgence', later[0]?.t - res);
    add('Later waves', ...gaps(later));
    const waves = [...done('Summon Totem'), ...done('Totemic Resurgence')].sort((a, b) => a.t - b.t);
    for (const name of ['Call of the Earth', 'Flame Nova', 'Crushing Waters']) {
      const events = name === 'Call of the Earth' ? done(name) : bursts(f.hits.filter(h => h.name === name));
      for (const wave of waves) {
        const delay = events.find(e => e.t > wave.t)?.t - wave.t;
        if (delay < 20) add(name + ' first after wave', delay);
      }
      add(name + ' consecutive', ...gaps(events).filter(n => n < 12));
    }
    const rumblers = f.hits.filter(h => h.by === 'Raging Rumbler');
    for (const list of groups(rumblers, h => h.byInstance).values()) add('Rumbler swing', ...gaps(list));
    const adds = f.adds.filter(a => a.name === 'Raging Rumbler');
    add('Rumbler peak excluding last', Math.max(...adds.map(a => adds.filter(b => b.first <= a.first && b.last > a.first).length)));
    const spans = [...groups(rumblers, h => h.byInstance).values()].map(g => [g[0].t, g.at(-1).t]);
    add('Rumbler peak melee', Math.max(...spans.map(([t]) => spans.filter(([a, b]) => a <= t && b >= t).length)));
    add('Rumbler instances', new Set(rumblers.map(h => h.byInstance)).size);
    add('Rumbler per Earth', adds.length / done('Call of the Earth').length);
    for (const c of done('Chain Lightning')) add('Chain landed', f.hits.filter(h => h.name === c.name && landed(h) && Math.abs(h.t - c.t) < 3).length);
  }
  if (id === 'amethrax') {
    add('Extra opening pulse count', Number(done('Geode Pulse')[2]?.t < 34));
    const wounds = new Map();
    for (const a of f.auras.filter(a => a.name === 'Jagged Wounds')) {
      if (f.players.filter(p => 'player:' + p === a.on).length !== 1) continue;
      if (a.type === 'removedebuff') {
        add('Wounds last application to removal', a.t - wounds.get(a.on));
        wounds.delete(a.on);
      } else wounds.set(a.on, a.t);
    }
    const recent = new Map();
    for (const h of f.hits.filter(h => h.name === 'Crystal Breaker' && landed(h))) {
      add(h.t - recent.get(h.onId) < 20 ? 'Breaker repeat' : 'Breaker fresh', h.amount);
      recent.set(h.onId, h.t);
    }
  }
  if (id === 'chillhowl') {
    for (const c of done('Frigid Squall')) {
      add('Squall to Smash', done('Furious Smash').find(s => s.t >= c.t)?.t - c.t);
    }
    add('Toss pair spacing', ...gaps(done('Snowlder Toss')).filter(g => g < 3));
    add('Upheaval count', done('Stalagmite Upheaval').length);
    add('Upheaval landed', f.hits.filter(h => h.name === 'Stalagmite Upheaval' && landed(h)).length);
    add('Smash hit anyone', Number(f.hits.some(h => h.name === 'Furious Smash' && landed(h))));
  }
}

if (samples) console.log(`// Generated by node tools/wcl_deeps_stats.mjs --samples. Non-healers with n >= 5.
// Each row is [spec, players, ...whole-kill percentages] in review column order.
export type LogRow = [string, number, ...number[]];
export const samples: Record<string, LogRow[]> = {`);
// The hotfixes of December 17 and later cut many hits by a fifth to a quarter. The first kills give the mitigation
// (landed over raw, by medians), four recent kills the raw amount today: the drills use one times the other.
function today(id, fights) {
  const dir = join(id, 'recent');
  let recent;
  try { recent = readdirSync(join(root, dir)).filter(n => n.endsWith('.json')).map(n => read(join(dir, n))); } catch { return; }
  const table = list => {
    const m = new Map();
    for (const f of list) {
      const enemy = new Set(f.enemies.map(e => e.name));
      for (const h of f.hits) {
        if (!landed(h) || !h.raw || !(enemy.has(h.by) || ['Power Overwhelming', 'Unstable Amethyst'].includes(h.name))) continue;
        const k = (h.name === 'Melee' ? h.by + ' ' : '') + h.name + (h.tick ? ' tick' : '');
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(h);
      }
    }
    return m;
  };
  const mid = xs => xs.sort((a, b) => a - b)[Math.round((xs.length - 1) / 2)];
  const was = table(fights), now = table(recent);
  console.log('Hits today, from', recent.length, 'recent kills: raw then, raw now, landed at the first kills\' mitigation');
  for (const [k, l] of was) {
    if (!now.has(k) || l.length < 5) continue;
    const a = mid(l.map(h => h.raw)), b = mid(now.get(k).map(h => h.raw)), hit = mid(l.map(h => h.amount));
    console.log(' ', k, a, '->', b, Math.round(100 * (b / a - 1)) + '%', '|', hit, '->', Math.round(hit * b / a), 'n' + now.get(k).length);
  }
}

for (const id of ids) {
  if (args.some(a => a !== '--samples') && !args.includes(id)) continue;
  const dir = join(id, 'first-kills');
  const fights = readdirSync(join(root, dir)).filter(n => n.endsWith('.json')).sort()
    .map(n => read(join(dir, n))).filter(f => f.kill && f.size === 10);
  const boss = id === 'ravus' ? 'Ravus' : fights[0].name;
  if (!samples) { measure(id, fights, boss); today(id, fights); }
  split(id, boss);
}
if (samples) console.log('};');
