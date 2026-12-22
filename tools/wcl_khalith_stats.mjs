// node tools/wcl_khalith_stats.mjs [data pack directory]
// Offline only. No raid identifiers in the output. Same quantiles as wcl_onyxia_stats.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// The sample of December 19 to 22. The one before the hotfixes is in downloads/wcl/khalith.
const root = process.argv[2] ?? 'downloads/wcl/khalith-after-hotfix';
const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'));
const fights = readdirSync(join(root, 'first-kills')).filter(n => n.endsWith('.json'))
  .map(n => read(join('first-kills', n))).filter(f => f.encounter === 3489 && f.kill && f.size === 10);
const arrax = 'Broodweaver Arrax', khalith = 'Khalith the Dreadspinner';
const stats = new Map();
function add(key, value) {
  if (!Number.isFinite(value)) return;
  if (!stats.has(key)) stats.set(key, []);
  stats.get(key).push(value);
}
function times(key, events) {
  add(key + ' count', events.length);
  add(key + ' first', events[0]?.t);
  for (let i = 1; i < events.length; i++) add(key + ' interval', events[i].t - events[i - 1].t);
}
const counts = {};
const tally = (k, n = 1) => { counts[k] = (counts[k] ?? 0) + n; };
const hp = (casts, by) => casts.find(c => c.by === by && c.maxHp)?.maxHp;
const days = new Set();
for (const f of fights) {
  const done = f.casts.filter(c => c.type === 'cast');
  days.add(new Date(f.date).toISOString().slice(0, 10));
  for (const by of [khalith, arrax, 'Fungal Abomination', 'Fungal Brute']) {
    const max = hp(done, by);
    add(by + ' HP', max);
    if (max) tally(by + ' HP ' + max);
  }
  add('Kill', f.duration);
  const casts = name => done.filter(c => c.name === name);
  const total = f.damageTaken.reduce((n, a) => n + a.total, 0);
  for (const name of ['Dreadful Pierce', 'Ruinous Blight']) {
    const amount = f.damageTaken.filter(a => a.name === name).reduce((n, a) => n + a.total, 0);
    add(name + ' % taken', amount / total * 100);
  }
  tally('Reckless Swings kills', Number(f.auras.some(a => a.name === 'Reckless Swings')));
  tally('Spores hits or debuffs', [...f.auras, ...f.hits].filter(a => a.name === 'Curative Spores').length);
  for (const name of ['Fixate', 'Coiled Gallows', 'Dreadful Pierce', 'Ruinous Blight', 'Curative Spores', 'Enrage', 'Berserk']) {
    const events = casts(name);
    tally(name + ' kills', Number(events.length > 0));
    if (name === 'Coiled Gallows') {
      tally('Gallows completions', events.length);
      tally('Kills with ' + events.length + ' Gallows');
    }
    times(name, events);
    if (events.length) add(name + ' count when present', events.length);
    for (const c of events) {
      const begin = f.casts.findLast(b => b.name === name && b.type === 'begincast' && b.t <= c.t && c.t - b.t < 8);
      if (begin) add(name + ' cast', c.t - begin.t);
    }
  }
  for (const c of casts('Coiled Gallows')) {
    const begin = f.casts.findLast(b => b.name === c.name && b.type === 'begincast' && b.t <= c.t && c.t - b.t < 8);
    const target = begin && casts('Fixate').findLast(x => x.t <= begin.t);
    if (begin && target) {
      add('Fixate to Gallows start', begin.t - target.t);
      tally('Gallows starting at least 5 s into Fixate', Number(begin.t - target.t >= 5));
    }
    const next = casts('Fixate').find(x => x.t > c.t);
    if (next) add('Gallows to next Fixate', next.t - c.t);
  }
  for (const a of f.adds) {
    if (a.name === 'Coiled Gallows') add('Cocoon first to last hit', a.last - a.first);
    if (a.name === arrax) add('Arrax last hit to kill', f.duration - a.last);
  }
  for (const c of casts('Enrage')) add('Enrage to kill', f.duration - c.t);
  for (const by of ['Fungal Abomination', 'Fungal Brute']) {
    const n = casts('Curative Spores').filter(c => c.by === by).length;
    if (n) add(by + ' spores per kill when present', n);
  }
  for (const c of casts('Curative Spores')) {
    tally('Spores at ' + c.at);
    const boss = done.findLast(x => (x.by === khalith || x.by === arrax) && x.t <= c.t && x.x !== undefined);
    if (boss && c.x !== undefined) add('Spores distance to latest boss position (yd)', Math.hypot(c.x - boss.x, c.y - boss.y) / 100);
  }
  for (const x of [...f.casts, ...f.auras, ...f.hits, ...f.damageTaken]) {
    tally('Binding Webs', Number(/binding web/i.test(x.name)));
  }
  // The aura export has classes only. Pair removals in arrival order when a
  // class has multiple players. Also report single-member classes separately.
  for (const name of ['Fixate', 'Ruinous Blight', 'Reckless Swings']) {
    const pending = new Map();
    for (const a of f.auras.filter(a => a.name === name)) {
      const q = pending.get(a.on) ?? [];
      if (a.type === 'applydebuff') {
        if (name === 'Reckless Swings') tally(name + ' from ' + a.by + ' on ' + a.on);
        q.push(a.t);
      } else if (a.type === 'removedebuff' && q.length) {
        const span = a.t - q.shift();
        add(name + ' duration (FIFO)', span);
        if (f.players.filter(cls => 'player:' + cls === a.on).length === 1) add(name + ' duration (unique class)', span);
      }
      pending.set(a.on, q);
    }
  }
  // Most Arrax swings, including dodges and misses, identifies the main tank.
  const melee = f.hits.filter(h => h.by === arrax && h.name === 'Melee');
  const players = new Map();
  for (const h of melee) players.set(h.onId, (players.get(h.onId) ?? 0) + 1);
  const tank = [...players].sort((a, b) => b[1] - a[1])[0][0];
  const tankClass = melee.find(h => h.onId === tank).on;
  times('Arrax melee', melee);
  for (const cls of new Set(f.players)) {
    const name = 'player:' + cls;
    tally('Observed Fixate ' + cls, casts('Fixate').filter(c => c.at === name).length);
    tally('Expected Fixate ' + cls, casts('Fixate').length * f.players.filter(x => x === cls).length / f.size);
  }
  for (const c of casts('Fixate')) {
    tally('Fixates');
    const unique = f.players.filter(cls => 'player:' + cls === tankClass).length === 1;
    tally('Same class as tank', Number(c.at === tankClass));
    if (unique) {
      tally('Unambiguous tank trials');
      tally('Fixate on unambiguous tank', Number(c.at === tankClass));
    }
    tally('Expected tank class if uniform', f.players.filter(cls => 'player:' + cls === tankClass).length / f.size);
  }
  const lastTick = new Map();
  for (const h of f.hits) {
    if (h.by === arrax && h.name === 'Dreadful Pierce') {
      tally('Pierce attempts');
      if (h.amount > 0 && h.hitType !== 0) tally('Pierce landed');
    }
    if (h.name === 'Ruinous Blight' && !h.tick) lastTick.delete(h.onId);
    if (h.name === 'Ruinous Blight' && h.tick) {
      const gap = h.t - lastTick.get(h.onId);
      if (gap < 20) add('Poison tick interval', gap);
      lastTick.set(h.onId, h.t);
    }
    tally('Khalith hits', Number(h.by === khalith));
    if (h.by !== arrax || h.amount <= 0 || h.hitType === 0) continue;
    const name = h.name + (h.tick ? ' tick' : '') + (h.onId === tank ? ' tank' : ' other');
    add(name, h.amount);
    add(name + ' raw', h.raw);
    if (h.tick) {
      const cast = casts(h.name).findLast(c => c.t <= h.t);
      if (cast) add('Poison tick after cast', h.t - cast.t);
    }
  }
  for (const c of casts('Ruinous Blight')) {
    const hits = f.hits.filter(h => h.name === c.name && !h.tick && Math.abs(h.t - c.t) < 2);
    add('Blight players', hits.length);
    for (const h of hits) add('Blight delay', h.t - c.t);
  }
}
console.log('Dates', [...days].sort().join(', '));
console.log(Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, +n.toFixed(2)])));
for (const [key, values] of stats) {
  values.sort((a, b) => a - b);
  const q = p => +values[Math.round((values.length - 1) * p)].toFixed(2);
  console.log(key, values.length, q(.5), [q(.1), q(.9)]);
}
// split.json is already aggregated. Do not make up per-kill percentiles.
for (const [spec, { all }] of Object.entries(read('split.json').shares)) {
  console.log(spec, all.players, ...[arrax, khalith, 'Coiled Gallows'].map(k => all.targets[k] ?? 0));
}
