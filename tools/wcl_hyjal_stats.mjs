// node tools/wcl_hyjal_stats.mjs <boss slug> ... [--samples]
// Offline: what the saved first kills of Hyjal Summit say about each boss. Only
// aggregate numbers, spell names and enemies' names come out.
import { readFileSync, readdirSync } from 'node:fs';

const root = 'downloads/wcl/hyjal';
const args = process.argv.slice(2), samples = args.includes('--samples'), ids = args.filter((a) => !a.startsWith('--'));
const read = (id) => readdirSync(`${root}/${id}/first-kills`).map((f) => JSON.parse(readFileSync(`${root}/${id}/first-kills/${f}`, 'utf8')));
const q = (xs, p) => { const a = xs.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? +a[Math.round(p * (a.length - 1))].toFixed(a[0] > 200 ? 0 : 1) : NaN; };
const med = (xs) => {
  const a = xs.filter(Number.isFinite).sort((x, y) => x - y), n = a.length;
  return n ? +((a[(n - 1) >> 1] + a[n >> 1]) / 2).toFixed(a[0] > 200 ? 0 : 1) : NaN;
};
const span = (xs) => `${med(xs)} [${q(xs, 0.1)}, ${q(xs, 0.9)}]`;
const group = (list, key) => { const m = new Map(); for (const e of list) { const k = key(e); if (!m.has(k)) m.set(k, []); m.get(k).push(e); } return m; };
const bursts = (list, gap = 0.8) => { const out = []; for (const e of list) { const p = out.at(-1); if (p && e.t - p.end < gap) { p.list.push(e); p.end = e.t; } else out.push({ t: e.t, end: e.t, list: [e] }); } return out; };
const SPECS = { 'Warrior-Protection': 'prot', 'Paladin-Protection': 'paladin-prot', 'Druid-Guardian': 'druid-bear', 'Warrior-Fury': 'fury', 'Warrior-Arms': 'arms', 'Rogue-Combat': 'combat', 'Rogue-Subtlety': 'subtlety',
  'Rogue-Assassination': 'assassination', 'Druid-Feral': 'druid-cat', 'Druid-Balance': 'druid-balance', 'Hunter-Marksmanship': 'hunter-mm', 'Hunter-BeastMastery': 'hunter-bm', 'Hunter-Survival': 'hunter-sv',
  'Mage-Arcane': 'mage-arcane', 'Mage-Fire': 'mage-fire', 'Mage-Frost': 'mage-frost', 'Paladin-Retribution': 'paladin-ret', 'Priest-Shadow': 'priest-shadow', 'Shaman-Enhancement': 'shaman-enhancement',
  'Shaman-Elemental': 'shaman-elemental', 'Warlock-Affliction': 'warlock-affliction', 'Warlock-Destruction': 'warlock-destruction', 'Warlock-Demonology': 'warlock-demonology' };
/** The columns of the review, by enemies. What is in none of them is left out. */
const COLUMNS = {
  bandalar: [['Bandalar, Summit Guardian'], ['Treant']], gloomlurker: [['Old Gloomlurker'], ['Mist-Forgotten Horror'], ['Foglurker']],
  gharalis: [['Gharalis the Abyssal'], ['Kathris']], kathris: [['Kathris'], ['Fragmented Soul']], ancient: [['Ancient of Decay']],
  battalion: [['Vaelorian'], ['Basaltus'], ['Astraea'], '*'], sylvestris: [['Sylvestris Dusksong'], ['Stormwraith']], anara: [['Anara Chillwind']],
  minderel: [['Elder Minderel'], ['Huntress Sylandris', 'Huntress Aelandra'], '*'], tracker: [['Tracker Stillwind']],
  council: [['Baelin Ashleaf'], ['Lady Starsong'], ['Elder Sendariel'], ['Mave Whisperwind'], '*'], nythus: [['Nythus the Dreambound'], ['Crushing Bramble']],
  wildking: [['Valdrus Blackthorne'], ['Silken Tomb'], ['Wild Spirit']],
};

for (const id of ids) {
  const fights = read(id);
  if (samples) {
    const by = new Map(), cols = COLUMNS[id], named = cols.flat();
    for (const f of fights) for (const p of f.damageDone ?? []) {
      const key = SPECS[p.spec];
      if (!key) continue;
      const enemy = p.targets.filter((t) => t.name !== 'a player' && t.name !== "Ala'ro"), all = enemy.reduce((n, t) => n + t.total, 0);
      if (!all) continue;
      const v = cols.map((c) => enemy.filter((t) => c === '*' ? !named.includes(t.name) : c.includes(t.name)).reduce((n, t) => n + t.total, 0) / all * 100);
      if (!by.has(key)) by.set(key, []);
      by.get(key).push(v);
    }
    console.log(`  ${id === 'tracker' ? 'stillwind' : id}: [`);
    for (const key of Object.values(SPECS)) { const l = by.get(key); if (l && l.length >= 4) console.log(`    ['${key}', ${l.length}, ${cols.map((_, i) => Math.round(l.reduce((n, v) => n + v[i], 0) / l.length)).join(', ')}],`); }
    console.log('  ],');
    continue;
  }
  const n = fights.length;
  console.log(`\n######## ${id}: ${n} kills, ${span(fights.map((f) => f.duration))} s, deaths ${span(fights.map((f) => f.deaths.length))}, dates ${fights.map((f) => f.date.slice(8, 10)).sort().join(' ')}`);
  const hp = new Map(), cross = new Map(), casts = new Map(), length = new Map(), cut = new Map(), starts = new Map(), dmg = new Map(), auras = new Map(), adds = new Map(), phase = [];
  const put = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const f of fights) {
    const enemy = new Set(f.enemies.map((e) => e.name));
    phase.push(f.phases.at.map((p) => `${p.id}@${p.t}`).join(' '));
    for (const c of f.casts) if (c.maxHp && enemy.has(c.by)) put(hp, c.by, c.maxHp);
    for (const [by, list] of group(f.casts.filter((c) => c.hp !== undefined && enemy.has(c.by)), (c) => c.by)) {
      for (let p = 90; p >= 0; p -= 10) { const e = list.find((c) => c.hp <= p); if (e) put(cross, by + '|' + p, e.t); }
    }
    const done = f.casts.filter((c) => c.type === 'cast' && c.name !== 'Melee');
    const named = new Set([...done.map((c) => c.name), 'Mycosis', 'Umbral Mark', 'Lunar Mark', 'Malady', 'Dreamfall']);
    for (const [k, list] of group(done, (c) => `${c.by}: ${c.name}`)) {
      put(casts, k, bursts(list));
      for (const c of list) { const b = f.casts.findLast((x) => x.type === 'begincast' && x.name === c.name && x.by === c.by && x.byInstance === c.byInstance && x.t <= c.t && c.t - x.t < 16); if (b) put(length, k, c.t - b.t); }
    }
    for (const [k, list] of group(f.casts.filter((c) => c.type === 'begincast'), (c) => `${c.by}: ${c.name}`)) put(starts, k, bursts(list));
    for (const b of f.casts.filter((c) => c.type === 'begincast')) if (!done.some((c) => c.name === b.name && c.by === b.by && c.byInstance === b.byInstance && c.t >= b.t && c.t - b.t < 16)) put(cut, `${b.by}: ${b.name}`, 1);
    // Who was tanking: the two or three who took most of the bosses' melee.
    const melee = [...group(f.hits.filter((h) => h.name === 'Melee'), (h) => h.onId)].map(([p, l]) => [p, l.reduce((s, h) => s + (h.raw ?? 0), 0)]).sort((a, b) => b[1] - a[1]);
    const tanks = new Set(melee.slice(0, 3).map((x) => x[0]));
    const seen = new Set();
    for (const [k, list] of group(f.hits.filter((h) => h.by === null || !String(h.by).startsWith('player') || named.has(h.name)), (h) => `${String(h.by).startsWith('player') ? 'a player' : h.by}: ${h.name}${h.tick ? ' (tick)' : ''}`)) {
      if (!dmg.has(k)) dmg.set(k, { hits: [], raw: [], land: [], tank: [], tankRaw: [], events: [], wide: [], gap: [], share: 0 });
      const d = dmg.get(k), l = list.filter((h) => h.amount > 0);
      seen.add(k);
      d.hits.push(list.length);
      d.share += list.reduce((s, h) => s + h.amount, 0);
      for (const h of l) { if (tanks.has(h.onId)) { d.tank.push(h.amount); d.tankRaw.push(h.raw); } else { d.land.push(h.amount); d.raw.push(h.raw); } }
      const b = bursts(list, 0.6);
      d.events.push(b.length);
      for (const e of b) d.wide.push(new Set(e.list.map((h) => h.onId)).size);
      for (const p of group(list, (h) => h.onId).values()) for (let i = 1; i < p.length; i++) { const g = p[i].t - p[i - 1].t; if (g > 0.2 && g < 8) d.gap.push(g); }
    }
    const open = new Map(), count = new Map();
    for (const a of f.auras) {
      // Some marks are logged under the player who carries them.
      if (a.by && a.by.startsWith('player') && !named.has(a.name)) continue;
      const k = `${a.by?.startsWith('player') ? 'a player' : a.by}: ${a.name}`, w = k + '|' + a.on;
      if (a.type === 'applydebuff') { put(count, k, a); if (!open.has(w)) open.set(w, []); open.get(w).push(a.t); }
      if (a.type === 'removedebuff' && open.get(w)?.length) put(auras, k + '|len', a.t - open.get(w).shift());
    }
    for (const [k, l] of count) { put(auras, k + '|n', l.length); for (const b of bursts(l, 1.5)) put(auras, k + '|wide', b.list.length); bursts(l, 1.5).forEach((b, i) => put(auras, k + '|at' + i, b.t)); }
    for (const [k, l] of group(f.adds, (a) => a.name)) { put(adds, k + '|n', l.length); for (const a of l) put(adds, k + '|life', a.last - a.first); bursts([...l].map((a) => ({ t: a.first })), 3).forEach((b, i) => { put(adds, k + '|at' + i, b.t); put(adds, k + '|wide', b.list.length); }); }
  }
  console.log('phases', phase.slice(0, 4).join(' / '));
  console.log('health', [...hp].map(([k, l]) => `${k} ${[...group(l, (x) => x)].sort((a, b) => b[1].length - a[1].length).slice(0, 2).map((x) => x[0]).join('/')}`).join(', '));
  for (const by of new Set([...cross.keys()].map((k) => k.split('|')[0]))) {
    const row = []; for (let p = 90; p >= 0; p -= 10) { const l = cross.get(by + '|' + p); if (l && l.length >= n * 0.4) row.push(`${p}%@${med(l)}`); }
    if (row.length) console.log('  curve', by, row.join(' '));
  }
  console.log('casts: nth median [10%, 90%] xN together');
  for (const [k, rows] of [...casts].sort((a, b) => b[1].length - a[1].length)) {
    if (rows.length < Math.max(2, n * 0.3)) continue;
    const cols = [];
    for (let i = 0; i < 30; i++) { const l = rows.map((r) => r[i]).filter(Boolean); if (l.length < Math.max(2, n * 0.4)) break; const x = med(l.map((b) => b.list.length)); cols.push(`${med(l.map((b) => b.t))}[${q(l.map((b) => b.t), 0.1)},${q(l.map((b) => b.t), 0.9)}]${x > 1 ? 'x' + x : ''}`); }
    const g = rows.flatMap((r) => r.slice(1).map((b, i) => b.t - r[i].t));
    console.log(`  ${k} (${rows.length}/${n}) ${length.has(k) ? 'cast ' + med(length.get(k)) + 's ' : ''}gap ${span(g)}: ${cols.slice(0, 16).join(' ')}`);
  }
  if (cut.size) console.log('cut short per kill:', [...cut].map(([k, l]) => `${k} ${(l.length / n).toFixed(1)}`).join(', '));
  for (const [k, l] of cut) if (l.length >= n) {
    const rows = starts.get(k), g = rows.flatMap((r) => r.slice(1).map((b, i) => b.t - r[i].t)), cols = [];
    for (let i = 0; i < 16; i++) { const x = rows.map((r) => r[i]).filter(Boolean); if (x.length < Math.max(2, n * 0.4)) break; cols.push(med(x.map((b) => b.t)) + (med(x.map((b) => b.list.length)) > 1 ? 'x' + med(x.map((b) => b.list.length)) : '')); }
    console.log(`  begun ${k}: gap ${span(g)}: ${cols.join(' ')}`);
  }
  const total = [...dmg.values()].reduce((s, d) => s + d.share, 0);
  console.log('damage: share, hits/kill, events, players/event, others landed (raw), tanks landed (raw), s between hits on one player');
  for (const [k, d] of [...dmg].sort((a, b) => b[1].share - a[1].share)) {
    if (d.share / total < 0.002) continue;
    console.log(`  ${(100 * d.share / total).toFixed(1)}% ${k}: ${med(d.hits)}/kill in ${d.hits.length}, ev ${med(d.events)} x${med(d.wide)}, ${span(d.land)} (${med(d.raw)}), tank ${span(d.tank)} (${med(d.tankRaw)}), ${med(d.gap)}s`);
  }
  console.log('debuffs: per kill, together, length');
  for (const k of new Set([...auras.keys()].map((x) => x.split('|')[0]))) {
    const c = auras.get(k + '|n'); if (!c || c.length < Math.max(2, n * 0.3)) continue;
    const when = []; for (let i = 0; i < 10; i++) { const l = auras.get(`${k}|at${i}`); if (!l || l.length < n * 0.4) break; when.push(med(l)); }
    console.log(`  ${k}: ${med(c)} in ${c.length}, x${span(auras.get(k + '|wide'))}, ${auras.get(k + '|len') ? span(auras.get(k + '|len')) + 's' : '-'} at ${when.join(' ')}`);
  }
  for (const k of new Set([...adds.keys()].map((x) => x.split('|')[0]))) {
    const c = adds.get(k + '|n'); if (c.length < Math.max(2, n * 0.3)) continue;
    const when = []; for (let i = 0; i < 14; i++) { const l = adds.get(`${k}|at${i}`); if (!l || l.length < n * 0.4) break; when.push(med(l)); }
    console.log(`  add ${k}: ${span(c)} a kill, x${med(adds.get(k + '|wide'))}, life ${span(adds.get(k + '|life'))} at ${when.join(' ')}`);
  }
}
