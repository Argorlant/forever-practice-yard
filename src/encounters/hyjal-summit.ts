// Hyjal Summit, the last four: Tracker Stillwind, the Council of Thorns, Nythus and
// the Wild King. Health, clocks, hits and lives are medians of first kills on
// Warcraft Logs after the December hotfixes (research/hyjal.md). Ours: where things
// land, warnings, healing, and how often a mark picks you.
import type { Combat } from '../engine/combat';
import type { Unit } from '../engine/types';
import { SummitFight, angle, at, blue, distance, gold, green, orange, polar, purple, red, seconds, white, yd, type Mob } from './hyjal';
import type { Point } from './onyxia';
import { enemy, type Role } from './prison';

// -------------------------------------------------------- Tracker Stillwind
const STILLWIND = {
  kills: 20, hp: 1613704, tenths: [21.8, 17, 17.1, 25.3, 25.3, 22.5, 21.7, 27.5, 23.7, 22.4],
  // Fire, frost, fire, frost: his weapons change here. Traps and wind come with frost, volleys with fire.
  modes: [45.8, 91.8, 137.4, 183.3, 229], enrage: 0.15,
  volley: [11.2, 31.7, 102.6, 123.2, 193.3, 215.2], volleyGap: 20.6, volleyFor: 6.2, volleyFirst: 1.7, volleyHit: 901,
  barb: [16.4, 62.3, 82.9, 108.2, 154.1, 174.6, 200.1, 246], barbGap: 20.6, barbHit: 2100, barbDot: 843,
  traps: [55.4, 72.3, 90.5, 147.3, 163.9, 181.9, 239], trapGap: 17, trapCount: 9, trapHit: 1998, arrowHit: 1042, trapStun: 6, trapR: 2.2,
  pierce: [61.5, 84.5, 153.1, 176.6, 245], pierceGap: 23, pierceTank: 1093, open: 15, wind: [59.7, 88.8, 151.2, 180.2, 243], windGap: 29, light: 3, heavy: 2.5,
  blade: 7.9, bladeHit: 3112, swing: 3373, every: 1.2,
};
export class StillwindFight extends SummitFight {
  protected kills = STILLWIND.kills;
  protected labels = ['Stillwind'];
  protected heals = { damage: 1000, tank: 2900, pool: 200 };
  private gale = { dir: 0, light: 0, heavy: 0 };
  private traps: (Point & { from: number })[] = [];
  private mode = 0;
  private bladeAt = 0;
  private wild = false;
  constructor(c: Combat, role: Role) { super(c, 'stillwind', role, enemy(717, 'Tracker Stillwind', STILLWIND.hp, 0.9), 'stillwind'); }
  protected get edge(): number { return 45; }
  /** Fire on his blades: volleys and burning hits. Otherwise frost: traps and wind. */
  private get fire(): boolean { return this.mode % 2 === 0; }
  protected open(): void {
    const n = STILLWIND;
    this.swingHit = n.swing;
    this.mode = 0;
    this.wild = false;
    this.bladeAt = 9.4;
    this.traps = [];
    this.gale = { dir: 0, light: 0, heavy: 0 };
    this.clock('Multi-Shot', n.volley, n.volleyGap, () => this.volley(), { hint: 'Multi-Shot soon: stay close to him' });
    this.clock('Serrated Barb', n.barb, n.barbGap, () => { if (this.chosen(0.25, '')) { this.hurt(n.barbHit, 'Serrated Barb', true); this.dot('Serrated Barb', n.barbDot, 3, 15, true); } }, { show: false });
    this.clock('Freezing Arrow', n.traps, n.trapGap, () => {
      for (let i = 0; i < n.trapCount; i++) {
        // One under you, the rest under the raid's feet, a few of them stray.
        const p = i === 0 ? { x: this.player.x, z: this.player.z } : i < 7 ? polar(3 * this.c.random(), 6.28 * this.c.random(), this.raiders[i]) : this.anywhere(10, 30);
        this.spot({ name: 'Freezing Arrow', ...p, r: n.trapR, at: this.t + 3, hit: 0, color: blue, counts: i === 0, land: (inside) => {
          if (i === 0) this.tally('Off the trap marks', !inside, 'Step off the blue marks: they arm in 3 seconds and stay for good.');
          this.traps.push({ ...p, from: this.t });
          if (inside) { this.hurt(n.arrowHit, 'Freezing Arrow', true); this.snap(); }
        } });
      }
    });
    this.timed('Howling Wind', n.wind, n.windGap, 3, () => { this.gale = { dir: 2 * Math.PI * this.c.random(), light: this.t + n.light, heavy: this.t + n.light + n.heavy }; }, { lead: 3, hint: 'Howling Wind soon: come to the middle' });
    if (this.tank) this.clock('Pierce Armor', n.pierce, n.pierceGap, () => {
      if (!this.holds) return;
      this.strike('Pierce Armor', n.pierceTank);
      this.trade(n.open);
    }, { hint: 'Pierce Armor soon: the other tank takes him after it' });
    if (this.role.job === 'late') { this.skip(n.modes[0] - 1); this.boss.health = this.boss.maxHealth * 0.8; }
  }
  private snap(): void { this.hurt(STILLWIND.trapHit, 'Freezing Trap'); this.stun(STILLWIND.trapStun, 'Frozen in a trap'); }
  private volley(): void {
    const n = STILLWIND, b = this.boss, mine = !this.tank && this.c.random() < 0.6;
    const dir = mine ? angle(b, this.player) : angle(b, this.raiders[this.raider(true)]), start = this.t;
    b.facing = dir;
    this.cast(b, 'Multi-Shot', n.volleyFor, () => { if (!this.tank) b.facing = 0; });
    this.spot({ name: 'Multi-Shot', x: b.x, z: b.z, r: 34, at: start + n.volleyFirst, hit: n.volleyHit, physical: true, arc: 0.42, dir, color: orange, every: 1.1, until: start + n.volleyFor });
    if (mine) this.clock('volley check', [start + n.volleyFirst + 0.1], Infinity, () => { this.stop('volley check'); const s = this.spots.find((x) => x.name === 'Multi-Shot'); this.tally('Out of Multi-Shot', !s || !this.inside(s, this.player), 'Stay close to him: the cone is narrow there, so one step takes you out.'); }, { show: false });
  }
  protected act(dt: number): void {
    const n = STILLWIND, p = this.player;
    this.pace(this.boss, n.tenths, dt);
    this.face(this.boss);
    this.c.enemyAttacks.speed = n.every / (this.wild ? 1.15 : 1);
    while (this.mode < n.modes.length && this.t >= n.modes[this.mode]) { this.mode++; this.bladeAt = this.t + 1; this.onImpact(this.boss, 5, this.fire ? orange : blue); }
    // Burning Blade: whoever he is hitting.
    if (this.fire && this.t >= this.bladeAt) { this.bladeAt = this.t + n.blade; if (this.tank && this.holds) this.strike('Burning Blade', n.bladeHit, false); }
    if (!this.wild && this.boss.health <= this.boss.maxHealth * n.enrage) { this.wild = true; this.swingHit = n.swing + 312; this.onImpact(this.boss, 7, red); this.say('Enraged! Finish him'); }
    for (const q of this.traps) if (!this.stunned && this.t > q.from + 0.4 && distance(q, p) < n.trapR * 0.8) {
      this.tally('Kept off armed traps', false, 'The traps never leave. Look where you walk.');
      this.traps.splice(this.traps.indexOf(q), 1);
      this.snap();
      break;
    }
    const g = this.gale;
    if (this.t < g.heavy) {
      const speed = this.stunned ? 1.2 : this.t < g.light ? 2.4 : 8.5;
      this.drift(Math.sin(g.dir) * speed * dt, Math.cos(g.dir) * speed * dt);
      this.say(this.t < g.light ? 'Walk against the wind! Hard push in ' + seconds(g.light - this.t) : 'Hard push! Keep against it', true);
      if (this.t + dt >= g.heavy) this.tally('Held against the wind', distance(at(0, 0), p) < 36, 'Start from the middle and walk into the wind during the light push.');
    }
    if (distance(at(0, 0), p) > 37 && p.health > 0) { this.tally('Held against the wind', false, 'Start from the middle and walk into the wind during the light push.'); this.hurt(99999, 'The fall'); }
  }
  protected draw(): void {
    super.draw();
    for (const q of this.traps) this.cue('field', q, STILLWIND.trapR * 0.8, blue);
    const g = this.gale;
    if (this.t < g.heavy) for (const s of [-9, 0, 9]) {
      const a = at(-Math.sin(g.dir) * 20 + Math.cos(g.dir) * s, -Math.cos(g.dir) * 20 - Math.sin(g.dir) * s);
      this.cue('beam', a, 0.35, this.t < g.light ? white : red, at(a.x + Math.sin(g.dir) * 40, a.z + Math.cos(g.dir) * 40));
    }
  }
  protected status(): string { return this.wild ? 'Enraged' : this.fire ? 'Fire: volleys' : 'Frost: traps and wind'; }
}

// -------------------------------------------------------- Council of Thorns
const COUNCIL = {
  kills: 20, hp: 2125489, tenths: [34.3, 28.8, 27.5, 28.5, 29.5, 29.6, 28.4, 29.8, 30, 30.8],
  // Elder Sendariel: Barkskin on an ally or a Treant, Treants, Hurricane.
  bark: [10.9, 33.9, 54.6, 75.2, 95.8], barkGap: 20.7, barkFor: 30, barkCut: 0.25, treants: [15.8, 50.9, 86.1, 121.3], treantGap: 35.2, treantCount: 5, treantHp: 21825, treantLife: 48, treantSwing: 569,
  hurricane: [33.3, 81.9, 130.4, 179], hurricaneGap: 48.8, hurricaneFor: 30, hurricaneHit: 1097, hurricaneEvery: 3, hurricaneR: 9, swarm: [46.3, 93.3, 139.6, 186.9, 234, 282], swarmGap: 46.2, swarmHit: 1153,
  // Lady Starsong and Mave Whisperwind.
  wrathGap: 2.4, wrathHit: 998, surge: [18.9, 43, 66.2, 91, 114.5, 138.4, 162.1, 185.3, 209, 233, 257, 281], surgeGap: 23.6, surgeHit: 3862, moonGap: 15.9, moonHit: 1865, sunfire: 969,
  tranquility: [22.6, 44.2, 65.2, 87, 109.3, 130.7, 152.6, 174.3, 196.3, 218, 239, 259, 281], tranquilityGap: 21.8, tranquilityCast: 2, heal: 0.03,
  // Baelin Ashleaf, cat then bear, every 70.4 seconds.
  round: 70.4, rake: 10.9, rakeHit: 296, rip: 16.9, ripHit: 411, fury: 21.8, bear: 36, maul: [40.3, 46.4, 52.4, 58.4, 64.5], maulTank: 3357, stun: 66, swing: 2299, bearSwing: 4334,
};
export class CouncilFight extends SummitFight {
  readonly starsong = enemy(719, 'Lady Starsong', COUNCIL.hp, 0.8);
  readonly sendariel = enemy(720, 'Elder Sendariel', COUNCIL.hp, 0.8);
  readonly whisperwind = enemy(721, 'Mave Whisperwind', COUNCIL.hp, 0.8);
  readonly druids: Unit[];
  protected kills = COUNCIL.kills;
  protected labels = ['Ashleaf', 'Starsong', 'Sendariel', 'Whisperwind', 'Treants'];
  protected heals = { damage: 900, tank: 2400, pool: 200 };
  private barked: number[] = [0, 0, 0, 0];
  private pick = 0;
  private pool4 = COUNCIL.hp;
  constructor(c: Combat, role: Role) {
    super(c, 'council', role, enemy(718, 'Baelin Ashleaf', COUNCIL.hp, 1.3), 'ashleaf');
    this.druids = [this.boss, this.starsong, this.sendariel, this.whisperwind];
    this.bosses.push(this.starsong, this.sendariel, this.whisperwind);
  }
  get assignedBoss(): Unit { return this.tank ? this.boss : this.druids[this.pick]; }
  get priority(): Unit | undefined {
    if (this.tank) return undefined;
    // Tranquility is yours even while her bark holds.
    if (this.role.job === 'kick' && this.casting(this.whisperwind)) return this.whisperwind;
    if (this.role.job === 'adds') { const m = this.mobs.find((x) => x.yours && (x.unit.incomingScale ?? 1) >= 1); if (m) return m.unit; }
    return this.druids[this.pick];
  }
  get tanked(): Unit | null { return this.tank && this.holds ? null : this.boss; }
  protected column(u: Unit): number { const i = this.druids.indexOf(u); return i < 0 ? 4 : i; }
  /** One pool of health: the engine links two, the fight keeps the four level. */
  private level(): void {
    let lost = 0;
    for (const u of this.druids) lost += this.pool4 - u.health;
    this.pool4 = Math.max(0, this.pool4 - lost);
    for (const u of this.druids) u.health = this.pool4;
  }
  protected open(): void {
    const n = COUNCIL, spots = [at(0, 0), at(9, 7), at(0, 24), at(-9, 7)], drill = this.role.job === 'kick';
    this.swingHit = n.swing;
    this.pool4 = n.hp;
    this.barked = [0, 0, 0, 0];
    this.pick = drill ? 3 : 0;
    this.druids.forEach((u, i) => {
      u.x = spots[i].x; u.z = spots[i].z;
      u.facing = i === 0 && this.tank ? Math.PI : 0;
      u.incomingScale = 1;
      this.enter(u, ['ashleaf', 'starsong', 'sendariel', 'whisperwind'][i]);
    });
    this.clock('Barkskin', n.bark, n.barkGap, () => this.bark(), { hint: this.tank ? undefined : 'Barkskin soon: be ready to switch' });
    this.timed('Hurricane', n.hurricane, n.hurricaneGap, 3, () => {
      const p = this.c.random() < 0.55 ? { x: this.player.x, z: this.player.z } : this.near(10);
      this.zone({ name: 'the Hurricane', ...p, r: n.hurricaneR, color: blue, starts: this.t + 0.5, until: this.t + n.hurricaneFor, hit: n.hurricaneHit, every: n.hurricaneEvery });
      this.clock('hurricane check', [this.t + 3.5], Infinity, () => { this.stop('hurricane check'); this.tally('Out of Hurricane in 3s', distance(p, this.player) > n.hurricaneR, 'Walk out at once, by the shortest way.'); }, { show: false });
    }, { unit: () => this.sendariel });
    this.clock('Force of Nature', n.treants, n.treantGap, () => {
      for (let i = 0; i < n.treantCount; i++) this.spawn('treant', 'thorntreant', 'Treant', n.treantHp, polar(3 + i * 0.8, i * 1.3, this.sendariel), { speed: 2.6, slowable: true, radius: 0.8, life: n.treantLife + i * 3 - 6, from: 7, yours: this.role.job === 'adds' && i < 1,
        reach: 2.5, goal: () => this.tank && i < 2 ? this.player : at(4 + i, 4), swing: this.tank && i < 2 ? { hit: n.treantSwing, every: 2, at: this.t + 8 + i } : undefined });
    }, { show: this.role.job === 'adds' });
    this.clock('Arcane Wrath', [2.4], n.wrathGap, () => { if (this.c.random() < 0.05) this.hurt(n.wrathHit, 'Arcane Wrath'); }, { show: false });
    this.clock('Sunfire', [6], 7, () => { if (this.c.random() < 0.05) this.hurt(n.sunfire, 'Sunfire'); }, { show: false });
    this.timed('Starsurge', n.surge, n.surgeGap, 3, () => { if (this.c.random() < 0.05) this.hurt(n.surgeHit, 'Starsurge'); }, { unit: () => this.starsong, show: false });
    this.clock('Moonfire', [8], n.moonGap, () => { if (this.c.random() < 0.08) this.hurt(n.moonHit, 'Moonfire'); }, { show: false });
    this.clock('Mass Insect Swarm', n.swarm, n.swarmGap, () => { if (this.chosen(0.25, '')) this.dot('Mass Insect Swarm', n.swarmHit, 3, 3); }, { show: false });
    this.timed('Tranquility', n.tranquility, n.tranquilityGap, n.tranquilityCast, () => {
      this.pool4 = Math.min(n.hp, this.pool4 + n.hp * n.heal);
      for (const u of this.druids) u.health = this.pool4;
      this.onImpact(this.whisperwind, 12, green);
    }, { unit: () => this.whisperwind, kicked: () => {}, show: drill, lead: 4, hint: drill ? 'Tranquility soon: get in reach of Mave Whisperwind' : undefined });
    if (!this.tank) return;
    const cycle = (name: string, first: number, run: () => void, hint?: string) => this.clock(name, [first], n.round, () => { if (this.holds) run(); }, { show: hint !== undefined, hint });
    cycle('Rake', n.rake, () => this.dot('Rake', n.rakeHit / 0.9, 3, 9, true));
    cycle('Rip', n.rip, () => this.dot('Rip', n.ripHit / 0.9, 3, 12, true));
    cycle("Tiger's Fury", n.fury, () => { this.onImpact(this.boss, 4, orange); this.say("Tiger's Fury: he hits harder", true); });
    this.clock('Bear', [n.bear], n.round, () => { this.swingHit = n.bearSwing; this.onImpact(this.boss, 6, orange); }, { hint: 'Bear next: five Mauls. Block and cooldowns' });
    for (const t of n.maul) cycle('Maul', t, () => this.strike('Maul', n.maulTank), 'Maul soon: use a cooldown or block');
    cycle('Stun', n.stun, () => { this.stun(4, 'Stunned by Ashleaf'); this.trade(10); });
    this.clock('Cat', [n.round + 6], n.round, () => { this.swingHit = n.swing; }, { show: false });
  }
  /** Sendariel covers an ally or a Treant, never herself. */
  private bark(): void {
    const n = COUNCIL, roll = this.c.random(), k = roll < 0.3 && !this.tank && this.pick !== 2 ? this.pick : roll < 0.45 ? [0, 1, 3][Math.floor(this.c.random() * 3)] : -1;
    if (k < 0) {
      const m = this.mobs[Math.floor(this.c.random() * this.mobs.length)];
      if (m) { m.unit.incomingScale = n.barkCut; this.onImpact(m.unit, 3, orange); this.clock('bark off', [this.t + n.barkFor], Infinity, () => { this.stop('bark off'); m.unit.incomingScale = 1; }, { show: false }); }
      return;
    }
    const u = this.druids[k];
    this.barked[k] = this.t + n.barkFor;
    this.onImpact(u, 4, orange);
    if (this.tank || k !== this.pick) return;
    // To the next one within reach that is not covered; Sendariel stands far off, by her Treants.
    for (const q of this.role.job === 'kick' ? [3, 1, 0] : [0, 3, 1]) if (this.t >= this.barked[q]) { this.pick = q; break; }
    if (this.role.job === 'adds' && this.mobs.some((m) => m.yours)) return;
    const from = this.t;
    this.clock('switch', [from + 5], Infinity, () => { this.stop('switch'); const i = this.c.target ? this.druids.indexOf(this.c.target) : -1; this.tally('Switched off Barkskin in 5s', i < 0 || this.t >= this.barked[i], 'Change to the gold druid as soon as Barkskin covers yours.'); }, { show: false });
  }
  protected act(dt: number): void {
    const n = COUNCIL;
    this.druids.forEach((u, i) => { u.incomingScale = this.t < this.barked[i] ? n.barkCut : 1; });
    // Off the first one again when his bark is gone.
    const home = this.role.job === 'kick' ? 3 : 0;
    if (!this.tank && this.pick !== home && this.t < this.barked[this.pick] && this.t >= this.barked[home]) this.pick = home;
    const i = Math.min(n.tenths.length - 1, Math.max(0, Math.floor((1 - this.pool4 / n.hp) * n.tenths.length)));
    this.pool4 -= n.hp / n.tenths.length / n.tenths[i] * dt;
    for (const u of this.druids) u.health -= n.hp / n.tenths.length / n.tenths[i] * dt;
    this.level();
    this.face(this.boss);
    const k = this.c.target ? this.druids.indexOf(this.c.target) : -1;
    if (!this.tank && k >= 0 && this.t < this.barked[k]) {
      const to = this.priority;
      this.say('Barkskin! Switch to ' + (to && this.druids.indexOf(to) < 0 ? 'the gold Treant' : this.druids[this.pick].name), true);
    }
  }
  protected status(): string { return this.tank ? 'Hold Ashleaf' : this.role.job === 'adds' && this.mobs.length ? this.mobs.length + ' Treants' : 'Hit ' + this.druids[this.pick].name; }
}

// ------------------------------------------------------------------- Nythus
const NYTHUS = {
  // He falls asleep for good at 10 %: nine tenths.
  kills: 20, hp: 2663470, tenths: [29.2, 31, 22.6, 22.4, 25.5, 31.4, 30.1, 31.8, 29.4, 29.4],
  agony: 158, agonyEvery: 2, breath: [17.3, 34.3, 52.5, 71.9, 102.5, 120.4, 139, 156, 174.4, 192.5, 211], breathGap: 18.3, breathHit: 4466, breathCast: 3,
  embrace: [30.3, 83, 134.6, 185.4, 235.6, 286], embraceGap: 51, bramble: 12833, brambleLife: [5.6, 6.9, 8.2, 9.8, 11.5], freed: 10, squeeze: 1203, squeezeEvery: 1.5,
  lightning: [11.7, 27.6, 43.1, 62.8, 78.8, 100.2, 115.5, 131.8, 147.7, 163.3, 180.3, 197.3, 214.1, 231, 245], lightningGap: 16.8, lightningHit: 1719, dream: 57, dreamFor: 30, waking: 87, wakingFor: 10, swing: 4542,
};
export class NythusFight extends SummitFight {
  protected kills = NYTHUS.kills;
  protected labels = ['Nythus', 'Brambles'];
  protected heals = { damage: 900, tank: 2600, pool: 200 };
  protected victory = ' · The dream lets go';
  private dream = 0;
  private asleep = 0;
  private held5: Mob | null = null;
  private squeezeAt = 0;
  private breaths = 0;
  constructor(c: Combat, role: Role) { super(c, 'nythus', role, enemy(722, 'Nythus the Dreambound', NYTHUS.hp, 4), 'nythus'); }
  protected get beaten(): boolean { return this.boss.health <= this.boss.maxHealth * 0.1; }
  protected ring(center: Point = this.boss): Point[] {
    // Pairs, about 15 yards apart.
    const back = this.tank ? 0 : Math.PI, list: Point[] = [];
    for (const a of [0.95, -0.95, 1.6, -1.6]) list.push(polar(7, back + a, center));
    for (const a of [0.45, -0.45, 1.05, -1.05]) list.push(polar(20, back + a, center));
    return list;
  }
  protected open(): void {
    const n = NYTHUS, drill = this.role.job === 'trap';
    this.swingHit = n.swing;
    this.dream = this.asleep = this.breaths = this.squeezeAt = 0;
    this.held5 = null;
    this.heals.damage = 900;
    this.clock('Rootbound Agony', [1], n.agonyEvery, () => this.hurt(n.agony, 'Rootbound Agony'), { show: false });
    this.timed('Breath of Decay', n.breath, n.breathGap, n.breathCast, () => { this.breaths++; if (this.tank && this.holds && this.breaths % 2 === 0) this.trade(n.breathGap * 2 - 4); }, { begin: () => {
      const b = this.boss;
      this.spot({ name: 'Breath of Decay', x: b.x, z: b.z, r: 24, at: this.t + n.breathCast, hit: this.tank ? n.breathHit / 0.9 : n.breathHit, arc: 0.7, dir: b.facing, color: green, counts: !this.tank,
        land: (inside) => { if (inside && !this.tank) this.tally('Out of his breath', false, 'Only the tank stands before him.'); } });
    } });
    this.clock('Crushing Embrace', drill ? [15, 40, 65, 100, 125, 150, 175] : n.embrace, drill ? 25 : n.embraceGap, () => this.embrace(drill || this.c.random() < 0.25), { hint: 'Crushing Embrace soon: cut the raiders free' });
    this.timed('Emerald Lightning', n.lightning, n.lightningGap, 2, () => {
      const alone = this.nearest >= 5;
      if (this.c.random() >= 0.35) return;
      this.hurt(alone ? n.lightningHit : n.lightningHit * 1.6, 'Emerald Lightning');
      if (!this.tank) this.tally('Room kept for Emerald Lightning', alone, 'Stand a few yards from the nearest pair, so it does not jump back and forth.');
    }, { show: false });
    this.timed('Unstable Dream', [n.dream], Infinity, 5, () => {
      this.stop('Unstable Dream');
      this.dream = this.t + n.dreamFor;
      this.c.applyAura(this.player, { id: 'unstableDream', name: 'Unstable Dream', icon: 'cdn:spell_nature_starfall', duration: n.dreamFor, haste: 0.15, castHaste: 0.15, manaRegen: 11 });
    });
    this.clock('Dreamless Waking', [n.waking], Infinity, () => { this.stop('Dreamless Waking'); this.asleep = this.t + n.wakingFor; this.onImpact(this.boss, 14, green); }, { lead: 6, hint: 'He is about to fall asleep: save cooldowns for double damage' });
  }
  private embrace(mine: boolean): void {
    const n = NYTHUS;
    for (let i = 0; i < 5; i++) {
      const self = i === 2 && mine && !this.tank, who = self ? this.player : this.raiders[(i * 2 + 1) % this.raiders.length];
      const m = this.spawn('bramble', 'bramble', 'Crushing Bramble', n.bramble, { x: who.x + 0.4, z: who.z + 0.4 }, { radius: 1, life: n.brambleLife[i], from: 1.5, yours: !self,
        gone: (q, killed) => {
          if (self) { this.held5 = null; this.heals.damage = 900; this.free(); this.say('Free! Back to work'); return; }
          if (killed && !this.tank) this.tally('Raiders freed within ' + n.freed + 's', this.t - q.born <= n.freed, 'Brambles first, the gold one before the others.');
        } });
      if (self) { this.held5 = m; this.heals.damage = 1300; this.squeezeAt = this.t + n.squeezeEvery; this.stun(25, 'Held by a Crushing Bramble'); }
    }
  }
  protected act(dt: number): void {
    const n = NYTHUS;
    this.boss.incomingScale = this.t < this.asleep ? 2 : 1;
    // The raid's double damage is already in the time each tenth took.
    this.c.damageUnit(this.boss, this.boss.maxHealth / 10 / n.tenths[Math.min(9, Math.max(0, Math.floor(10 * (1 - this.boss.health / this.boss.maxHealth))))] * dt);
    this.face(this.boss);
    if (this.held5 && this.t >= this.squeezeAt) { this.squeezeAt += n.squeezeEvery; this.hurt(n.squeeze, 'Crushing Brambles'); }
    if (this.asleep) {
      if (this.t >= this.asleep) this.asleep = 0;
      else { this.swingAt = this.asleep + 1; this.say('Double damage! Everything on Nythus · ' + seconds(this.asleep - this.t)); }
    } else if (this.t < this.dream && !this.mobs.length) this.say('Unstable Dream: more haste and mana · ' + seconds(this.dream - this.t));
    if (this.mobs.length && !this.tank && !this.held5) this.say('Cut the raiders free');
  }
  /** The bramble nearest to done first. */
  get priority(): Unit | undefined {
    if (this.tank || this.t < this.asleep) return undefined;
    let best: Unit | undefined;
    for (const m of this.mobs) if (m.yours && (!best || m.unit.health < best.health)) best = m.unit;
    return best;
  }
  protected status(): string { return this.asleep ? 'Dreamless Waking' : 'Nythus · to 10%'; }
}

// ------------------------------------------------------------- The Wild King
const KING = {
  kills: 20, hp: 2389121, tenths: [24.3, 22.4, 23.1, 25.9, 31.7, 36.4, 35.6, 36.8, 35, 37.1],
  forms: [23.6, 60, 104.8, 141.3], formGap: 36, formFor: 30, dreamfall: 35, dream: 114, dreamEvery: 2,
  // From the start of each form.
  malignancy: [11.5, 21.2], malignancyHit: 880, tombs: 15.6, tombHp: 10694, tombLife: [7.2, 7.8, 8.6, 9.6, 10.4], opened: 9.6, slam: 13.8, slamGap: 10, slamHit: 2300, slamStun: 4, chain: [7.9, 16.5, 26.1], chainHit: 4098, chainTank: 2598,
  screech: 15.2, lacerate: [12.7, 28.7], lacerateTank: 2369, lacerateDot: 272,
  wrath: [2, 4.3, 6.7, 9.1, 11.6, 15.2, 17.6, 20.1, 56.5, 92.9, 95.3, 97.8, 100.2, 137.6], wrathTank: 4690,
  spirits: 0.65, spiritFirst: 10, spiritGap: 8.1, spiritHp: 14241, spiritLife: 10, spiritSpeed: 2.05, spiritHit: 3436,
  wild: 0.389, wildCast: 15,
  // From the moment he stands in Wild Form.
  wildChain: [14.2, 27.5, 39.8, 53.9, 66.4, 79.6, 92.5, 106.3, 118.5], wildChainGap: 13.2, wildLacerate: [2, 19.1, 38.4, 56.5, 74.8, 92.3, 111.2], wildLacerateGap: 18.3, wildMalignancy: [0.8, 21.5, 42.7, 64, 84.4, 105.3, 126.6], wildMalignancyGap: 20.9, poolGap: 10, poolHit: 1701, poolFor: 30, swing: 3522,
};
type Form = 'king' | 'kingspider' | 'kinglizard' | 'kingraven' | 'wildform';
export class WildKingFight extends SummitFight {
  protected kills = KING.kills;
  protected labels = ['The Wild King', 'Tombs', 'Spirits'];
  protected heals = { damage: 1100, tank: 2600, pool: 200 };
  form: Form = 'king';
  private formEnd = 0;
  private spirits = false;
  /** Spirits so far: every other one is yours, as the logs' shares ask. */
  private summons = 0;
  private wild = 0;
  private bag: Form[] = [];
  private tomb: Mob | null = null;
  private dreaming = false;
  constructor(c: Combat, role: Role) { super(c, 'wildking', role, enemy(723, 'The Wild King', KING.hp, 2), 'king'); }
  protected column(u: Unit): number { return u === this.boss ? 0 : u.name === 'Silken Tomb' ? 1 : 2; }
  protected open(): void {
    const n = KING, drill = this.role.job === 'mark';
    this.swingHit = n.swing;
    this.form = 'king';
    this.formEnd = this.wild = 0;
    this.spirits = this.dreaming = false;
    this.summons = 0;
    this.bag = [];
    this.tomb = null;
    this.timed('A new form', n.forms, n.formGap, 3, () => this.change(), { hint: 'He is about to change shape' });
    this.timed('Dreamfall', [n.dreamfall], Infinity, 3, () => this.dreamfall());
    if (this.tank) this.timed('Cosmic Wrath', n.wrath, 36, 2, () => { if (this.form === 'king') this.strike('Cosmic Wrath', n.wrathTank / 2, false); }, { when: () => this.holds && this.form === 'king' && !this.casting(this.boss), show: false });
    if (this.role.job === 'late') { this.boss.health = this.boss.maxHealth * 0.4; this.dreamfall(); this.convoke(); }
    if (drill) { this.boss.health = this.boss.maxHealth * 0.65; this.dreamfall(); }
  }
  private dreamfall(): void {
    if (this.dreaming) return;
    this.dreaming = true;
    this.stop('Dreamfall');
    this.clock('Dreamfall tick', [this.t + 2], KING.dreamEvery, () => this.hurt(KING.dream, 'Dreamfall'), { show: false });
  }
  private convoke(): void {
    if (this.spirits) return;
    this.spirits = true;
    this.onImpact(this.boss, 14, blue);
    this.say('Convoke the Spirits: kill each one before it reaches its target');
    this.clock('Wild Spirit', [this.t + (this.role.job === 'mark' ? 4 : KING.spiritFirst)], KING.spiritGap, () => this.spirit(), { show: false });
  }
  private spirit(): void {
    const n = KING, mine = !this.tank && !this.tomb && this.of('spirit').every((m) => m.unit.name === 'Wild Spirit') && this.chosen(0.3), who: Point = mine ? this.player : this.raiders[this.raider(true)];
    const from = polar(26, angle(this.boss, who) + Math.PI + (this.c.random() - 0.5) * 1.2);
    this.spawn('spirit', 'spirit', mine ? 'Wild Spirit on you' : 'Wild Spirit', n.spiritHp, from, { speed: n.spiritSpeed, radius: 0.8, life: mine ? n.spiritLife * 1.4 : n.spiritLife, from: 1, yours: mine || this.role.job === 'damage' && this.summons++ % 2 === 0, reach: 3, goal: () => who,
      arrive: (m) => { this.onImpact(m.unit, 12, blue); if (mine || distance(m.unit, this.player) < 18) this.hurt(n.spiritHit, 'Detonate'); this.tally('Spirits killed in time', false, 'Run so that it has to pass the King, and kill it on the way.'); this.dismiss(m, false); },
      gone: (_m, killed) => { if (killed) this.tally('Spirits killed in time', true, ''); } });
  }
  private change(): void {
    if (this.wild) return;
    if (!this.bag.length) {
      this.bag = ['kingspider', 'kinglizard', 'kingraven'];
      for (let i = 2; i > 0; i--) { const j = Math.floor(this.c.random() * (i + 1)), x = this.bag[i]; this.bag[i] = this.bag[j]; this.bag[j] = x; }
    }
    this.become(this.bag.pop()!, this.t + KING.formFor);
  }
  private become(form: Form, until: number): void {
    const n = KING, list = (l: number[]) => l.map((t) => this.t + t), all = form === 'wildform';
    this.form = form;
    this.formEnd = until;
    this.wear(this.boss, form);
    this.onImpact(this.boss, 8, gold);
    for (const k of ['Silken Tombs', 'Malignancy', 'Savage Slam', 'Chain Lightning', 'Dreadful Screech', 'Dire Laceration']) this.stop(k);
    if (form === 'king') return;
    if (form === 'kingspider' || all) this.clock('Malignancy', list(all ? n.wildMalignancy : n.malignancy), all ? n.wildMalignancyGap : 60, () => { if (this.chosen(0.25, '')) this.dot('Malignancy', n.malignancyHit, 3, 3); }, { show: false });
    if (form === 'kingspider') this.clock('Silken Tombs', list([n.tombs]), Infinity, () => { this.stop('Silken Tombs'); this.web(); }, { hint: 'Silken Tombs soon: five webbed, break them out' });
    if (form === 'kinglizard') this.clock('Savage Slam', list([n.slam - 2]), n.slamGap, () => {
      const mine = !this.tank && this.c.random() < 0.3, who = mine ? this.player : this.raiders[this.raider(true)], q = { x: who.x, z: who.z };
      this.spot({ name: 'Savage Slam', ...q, r: mine ? 3 : 15 * yd * 0.75, at: this.t + 2, hit: n.slamHit, physical: true, color: orange, land: (inside) => { this.tally('Clear of Savage Slam', !inside, 'He charges someone far from him. Leave the orange circle.'); if (inside) this.stun(n.slamStun, 'Stunned by Savage Slam'); } });
    });
    if (form === 'kinglizard' || all) this.clock('Chain Lightning', list(all ? n.wildChain : n.chain), all ? n.wildChainGap : 60, () => {
      this.onImpact(this.boss, 9, blue);
      if (this.tank) { if (this.holds) this.strike('Chain Lightning', n.chainTank, false); return; }
      // In Wild Form it starts on the tank: only those beside him are in its way.
      if (this.c.random() < (all ? (distance(this.boss, this.player) < 5 ? 0.06 : 0.03) : 0.1)) this.hurt(this.nearest >= 4 ? n.chainHit : n.chainHit * 1.15, 'Chain Lightning');
    }, { show: false });
    if (form === 'kingraven' || all) this.clock('Dreadful Screech', list([all ? 0.8 : n.screech]), Infinity, () => {
      this.stop('Dreadful Screech');
      this.onImpact(this.boss, 12, purple);
      if (!this.tank && distance(this.boss, this.player) < 10 && this.c.random() < 0.4) { this.fear(3); this.say('Feared!', true); }
    }, { show: false });
    if ((form === 'kingraven' || all) && this.tank) this.clock('Dire Laceration', list(all ? n.wildLacerate : n.lacerate), all ? n.wildLacerateGap : 60, () => {
      if (!this.holds) return;
      this.strike('Dire Laceration', n.lacerateTank);
      this.dot('Dire Laceration', n.lacerateDot / 0.9, 2, 30, true);
      this.trade(all ? n.wildLacerateGap - 2 : 15);
    }, { hint: 'Dire Laceration soon: the other tank takes him after it' });
    if (all) this.clock('Assimilation', list([5]), n.poolGap, () => {
      const p = this.c.random() < 0.5 ? { x: this.player.x, z: this.player.z } : this.near(9);
      this.zone({ name: 'the Assimilation pool', ...p, r: 3.6, color: green, starts: this.t + 2, until: this.t + 2 + n.poolFor, hit: n.poolHit, every: 1 });
      if (distance(p, this.player) < 3.6) this.clock('pool check', [this.t + 2.6], Infinity, () => { this.stop('pool check'); this.tally('Out of Assimilation', distance(p, this.player) > 3.6, 'Leave the green pool: it drains you and heals him.'); }, { show: false });
    });
  }
  private web(): void {
    const n = KING;
    for (let i = 0; i < 5; i++) {
      const self = i === 0 && !this.tank && this.c.random() < 0.25, who = self ? this.player : this.raiders[(i + 2) % this.raiders.length];
      const m = this.spawn('tomb', 'tomb', 'Silken Tomb', n.tombHp, { x: who.x + 0.3, z: who.z + 0.3 }, { radius: 0.9, life: n.tombLife[i], from: 1.5, yours: !self,
        gone: (q, killed) => { if (self) { this.tomb = null; this.free(); } else if (killed && !this.tank) this.tally('Tombs open within 10s', this.t - q.born <= n.opened, 'All five at once with area damage, the gold one first.'); } });
      if (self) { this.tomb = m; this.stun(20, 'Wrapped in a Silken Tomb'); }
    }
  }
  /** Your own spirit, then the tombs, then the other spirits. */
  get priority(): Unit | undefined {
    if (this.tank) return undefined;
    const mine = this.of('spirit').find((m) => m.unit.name === 'Wild Spirit on you');
    if (mine) return mine.unit;
    const tomb = this.of('tomb').find((m) => m.yours), spirit = this.of('spirit').find((m) => m.yours);
    return tomb ? tomb.unit : spirit ? spirit.unit : undefined;
  }
  protected act(dt: number): void {
    const n = KING, hp = this.boss.health / this.boss.maxHealth;
    this.pace(this.boss, n.tenths, dt);
    this.face(this.boss);
    if (!this.spirits && hp <= n.spirits) this.convoke();
    if (!this.wild && hp <= n.wild) {
      this.wild = this.t + n.wildCast;
      this.stop('A new form');
      this.become('king', 0);
      for (let k = this.casts.length - 1; k >= 0; k--) if (this.casts[k].unit === this.boss) this.casts.splice(k, 1);
      this.cast(this.boss, 'Wild Form', n.wildCast, () => this.become('wildform', Infinity));
    }
    if (this.form !== 'king' && this.form !== 'wildform' && this.t >= this.formEnd) this.become('king', 0);
    if (this.of('spirit').some((m) => m.unit.name === 'Wild Spirit on you')) this.say('A Wild Spirit wants you! Run it past the King and kill it', true);
    else if (this.of('tomb').length && !this.tank && !this.tomb) this.say('Break the tombs');
  }
  protected status(): string { return { king: 'The Wild King', kingspider: 'Spider Form', kinglizard: 'Thunder Lizard Form', kingraven: 'Dread Raven Form', wildform: 'Wild Form' }[this.form]; }
}
