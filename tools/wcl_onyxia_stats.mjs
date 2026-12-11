// Onyxia in Forever, from Warcraft Logs kills saved by `node tools/wcl.mjs fight` (downloads/wcl/fights).
// Usage: node tools/wcl_onyxia_stats.mjs <folder> [more folders]
// The raid's pace (phase lengths, adds' lives) comes from first kills only (downloads/wcl/first-kills):
// speed-ranked and farm kills are played differently.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const files = process.argv.slice(2).flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => join(dir, f)));
const fights = files.map((f) => JSON.parse(readFileSync(f, 'utf8'))).filter((f) => f.encounter === 251084 && f.kill);

const q = (xs, p) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };
const r1 = (x) => Math.round(x * 10) / 10;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const stat = (xs) => xs.length ? `n=${xs.length} med ${r1(q(xs, 0.5))} [p10 ${r1(q(xs, 0.1))}, p90 ${r1(q(xs, 0.9))}] min ${r1(Math.min(...xs))} max ${r1(Math.max(...xs))}` : 'n=0';

/** When her health crossed `pct`, from the casts that carry it. */
function crossing(f, pct) {
  const pts = f.casts.filter((c) => c.by === 'Onyxia' && c.hp !== undefined).map((c) => [c.t, c.hp]);
  for (let i = 1; i < pts.length; i++) {
    const [t0, h0] = pts[i - 1], [t1, h1] = pts[i];
    if (h0 > pct && h1 <= pct) return t0 + ((h0 - pct) / (h0 - h1 || 1)) * (t1 - t0);
  }
  return NaN;
}

const acc = {};
const add = (k, v) => { if (Number.isFinite(v)) (acc[k] ??= []).push(v); };
const lines = [];

for (const f of fights) {
  const p2 = crossing(f, 65), p3 = crossing(f, 40);
  const phaseOf = (t) => (t < p2 ? 1 : t < p3 ? 2 : 3);
  const start = [0, 0, p2, p3];
  const ony = f.casts.filter((c) => c.by === 'Onyxia');
  const done = ony.filter((c) => c.type === 'cast');
  const firstFire = ony.find((c) => c.name === 'Fireball' && c.type === 'begincast')?.t;
  const lastGround1 = Math.max(...done.filter((c) => c.t < p2 + 30 && ['Cleave', 'Flame Breath', 'Tail Sweep', 'Wing Buffet'].includes(c.name)).map((c) => c.t));
  const firstGround3 = done.find((c) => c.t > p3 && ['Cleave', 'Flame Breath', 'Tail Sweep', 'Bellowing Roar', 'Knock Away'].includes(c.name))?.t;
  add('phase1 length', p2); add('phase2 length', p3 - p2); add('phase3 length', f.duration - p3);
  add('65% to first Fireball begincast', firstFire - p2);
  add('65% to last ground ability', lastGround1 - p2);
  add('40% to first ground ability', firstGround3 - p3);
  lines.push(`${f.code} ${f.duration}s  P2 @${r1(p2)}  P3 @${r1(p3)}  maxHp ${ony.find((c) => c.maxHp)?.maxHp}`);

  // Each ability by phase: how many, first after the phase starts, intervals.
  const names = [...new Set(done.map((c) => c.name))];
  for (const n of names) {
    for (const ph of [1, 2, 3]) {
      const ts = done.filter((c) => c.name === n && phaseOf(c.t) === ph).map((c) => c.t);
      if (!ts.length) continue;
      add(`${n} P${ph} count`, ts.length);
      add(`${n} P${ph} first after phase start`, ts[0] - start[ph]);
      for (let i = 1; i < ts.length; i++) add(`${n} P${ph} interval`, ts[i] - ts[i - 1]);
    }
    const bc = ony.filter((c) => c.name === n && c.type === 'begincast');
    for (const b of bc) {
      const c = done.find((x) => x.name === n && x.t >= b.t && x.t - b.t < 8);
      if (c) add(`${n} cast time`, c.t - b.t);
    }
  }

  // The tank: whoever took most of her melee.
  const melee = f.hits.filter((h) => h.by === 'Onyxia' && h.name === 'Melee');
  const byTarget = {};
  for (const h of melee) byTarget[h.onId] = (byTarget[h.onId] ?? 0) + 1;
  const tanks = new Set(Object.entries(byTarget).filter(([, n]) => n >= 10).map(([id]) => Number(id)));

  // Damage per hit by ability (not ticks), split tank / others.
  for (const h of f.hits) {
    if (h.by === null || h.by?.startsWith('player') || h.by?.startsWith('pet')) continue;
    if (h.hitType === 0 || h.amount <= 0) continue; // misses, full absorbs
    const role = tanks.has(h.onId) ? 'tank' : 'other';
    add(`dmg ${h.by} | ${h.name} (${h.spell}) ${role}${h.tick ? ' tick' : ''}`, h.amount);
    if (h.raw) add(`raw ${h.by} | ${h.name} (${h.spell}) ${role}${h.tick ? ' tick' : ''}`, h.raw);
  }
  // Damage with no NPC source (the environment, or the floor).
  for (const h of f.hits.filter((h) => h.by === null || h.by === 'Environment')) add(`env ${h.name} (${h.spell})`, h.amount);

  // Fireball: hits per cast (within 2 s after the cast), damage on the one it was cast at vs the splash.
  const fb = done.filter((c) => c.name === 'Fireball');
  for (const c of fb) {
    const hs = f.hits.filter((h) => h.name === 'Fireball' && h.t >= c.t - 0.05 && h.t < c.t + 2.5);
    add('Fireball hits per cast', hs.length);
    const mainT = c.at;
    if (hs.length) add('Fireball delay cast->hit', Math.min(...hs.map((h) => h.t)) - c.t);
  }
  // Fireball: casts at one spot before she moves (a gap over 4.5 s or a new place).
  let run = 0, last = null;
  for (const c of fb) {
    const moved = last && (Math.hypot(c.x - last.x, c.y - last.y) > 300 || c.t - last.t > 4.5);
    if (moved) { add('Fireballs per spot', run); add('gap between spots', c.t - last.t); run = 0; }
    run++; last = c;
  }
  if (run) add('Fireballs per spot', run);
  // P2 spots: distinct hover places.
  const spots = [];
  for (const c of fb) if (!spots.some((s) => Math.hypot(s.x - c.x, s.y - c.y) < 300)) spots.push({ x: c.x, y: c.y });
  const ground = done.filter((c) => phaseOf(c.t) === 1 && c.x !== undefined).at(-1);
  if (ground) for (const s of spots) add('hover spot distance from P1 spot (yd)', Math.hypot(s.x - ground.x, s.y - ground.y) / 100);
  add('hover spots used', spots.length);

  // Breath (Deep Breath): count, when in P2, the damage.
  const br = done.filter((c) => c.name === 'Breath');
  add('Breath per kill', br.length);
  for (const b of br) add('Breath after 65%', b.t - p2);
  for (const h of f.hits.filter((h) => /breath|heated/i.test(h.name) && h.name !== 'Flame Breath')) add(`hit ${h.name} (${h.spell})`, h.amount);

  // Lava Eruption against the fears.
  const roars = done.filter((c) => c.name === 'Bellowing Roar').map((c) => c.t);
  const lava = f.hits.filter((h) => h.name === 'Lava Eruption');
  for (const h of lava) {
    const prev = roars.filter((t) => t <= h.t).at(-1);
    add('Lava Eruption after last roar', prev === undefined ? NaN : h.t - prev);
    add('Lava Eruption in phase', phaseOf(h.t));
  }
  // Lava bursts: clusters of hits.
  let lb = null;
  for (const h of lava) {
    if (!lb || h.t - lb.end > 2) { if (lb) { add('Lava burst length', lb.end - lb.start); add('Lava burst hits', lb.n); } lb = { start: h.t, end: h.t, n: 0 }; }
    lb.end = h.t; lb.n++;
  }
  if (lb) { add('Lava burst length', lb.end - lb.start); add('Lava burst hits', lb.n); }
  add('Lava bursts per kill', 0);

  // Fear debuff length.
  const ap = f.auras.filter((a) => a.name === 'Bellowing Roar');
  for (const a of ap.filter((a) => a.type === 'applydebuff')) {
    const rm = ap.find((x) => x.type === 'removedebuff' && x.on === a.on && x.t >= a.t && x.t - a.t < 15);
    if (rm) add('fear length', rm.t - a.t);
  }
  add('players feared per roar', ap.filter((a) => a.type === 'applydebuff').length / Math.max(1, roars.length));

  // Whelps: waves (a gap of 8 s starts a new one), counts and when, by phase.
  const adds = f.adds.filter((a) => a.name === 'Onyxian Whelp');
  let wave = null;
  const waves = [];
  for (const a of adds) {
    if (!wave || a.first - wave.last > 8) { wave = { start: a.first, last: a.first, n: 0 }; waves.push(wave); }
    wave.last = a.first; wave.n++;
  }
  for (const w of waves) {
    const ph = phaseOf(w.start);
    add(`whelp wave P${ph} size`, w.n);
    add(`whelp wave P${ph} start after phase`, w.start - start[ph]);
  }
  add('whelps seen per kill', adds.length);
  add('whelp lifetime (first to last hit)', 0);
  for (const a of adds) add('whelp lifetime (first to last hit)', a.last - a.first);
  // The big waves (five or more): the first in phase two, the time between them, the first in phase three.
  const big = waves.filter((w) => w.n >= 5);
  const big2 = big.filter((w) => phaseOf(w.start) === 2), big3 = big.filter((w) => phaseOf(w.start) === 3);
  if (big2.length) add('big whelp wave P2 first after 65%', big2[0].start - p2);
  for (let i = 1; i < big2.length; i++) add('big whelp wave P2 interval', big2[i].start - big2[i - 1].start);
  if (big3.length) add('big whelp wave P3 first after 40%', big3[0].start - p3);
  add('big whelp waves per kill', big.length);

  // Lair Guards: how many, when the raid first hits each (after 65 %), how long each lives, and their casts.
  const guards = f.adds.filter((a) => a.name === 'Onyxian Lair Guard');
  add('Lair Guards per kill', guards.length);
  add('kills with Lair Guards (1 = yes)', guards.length ? 1 : 0);
  for (const g of guards) { add('Lair Guard first hit after 65%', g.first - p2); add('Lair Guard life (first to last hit)', g.last - g.first); }
  const gc = f.casts.filter((c) => c.by === 'Onyxian Lair Guard' && c.type === 'cast');
  for (const spell of ['Blast Nova', 'Ignite Weapon']) {
    for (const inst of new Set(gc.map((c) => c.byInstance ?? 0))) {
      const ts = gc.filter((c) => c.name === spell && (c.byInstance ?? 0) === inst).map((c) => c.t);
      const g = guards[0] && Math.min(...guards.map((x) => x.first));
      if (ts.length && Number.isFinite(g)) add(`${spell} first after the guards come`, ts[0] - g);
      for (let i = 1; i < ts.length; i++) add(`${spell} interval (one guard)`, ts[i] - ts[i - 1]);
    }
  }
  lines.push(`   guards: ${guards.map((g) => `+${r1(g.first - p2)} lived ${r1(g.last - g.first)}`).join(', ') || 'none'}`);
  lines.push(`   whelp waves: ${waves.map((w) => `P${phaseOf(w.start)}+${r1(w.start - start[phaseOf(w.start)])}:${w.n}`).join(' ')}`);
  lines.push(`   roars after 40%: ${roars.map((t) => r1(t - p3)).join(' ')}`);
  lines.push(`   breaths after 65%: ${br.map((b) => r1(b.t - p2)).join(' ')}`);
  lines.push(`   knock away: ${done.filter((c) => c.name === 'Knock Away').map((c) => `P${phaseOf(c.t)}`).join(' ')}`);
}

console.log(lines.join('\n'));
console.log();
for (const [k, v] of Object.entries(acc).sort(([a], [b]) => a.localeCompare(b))) console.log(`${k}: ${stat(v)}`);
