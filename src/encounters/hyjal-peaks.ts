// Hyjal Summit, the middle of the raid: the Time-Lost Battalion, Sylvestris, Anara
// and Minderel. Health, clocks, hits and lives are medians of first kills on
// Warcraft Logs after the December hotfixes (research/hyjal.md). Ours: where things
// land, warnings, healing, and how often a mark picks you.
import type { Combat } from '../engine/combat';
import type { Unit } from '../engine/types';
import { SummitFight, angle, at, blue, distance, gold, green, orange, polar, purple, red, seconds, white, yd } from './hyjal';
import type { Point } from './onyxia';
import { enemy, type Role } from './prison';

// ----------------------------------------------------- Time-Lost Battalion
const BATTALION = {
  kills: 20, hp: [485826, 528693, 428670],
  // One leaves near 35 %, the next is already in. First round, then the return.
  // Astraea's 63 and 34 seconds are less here: half the damage goes into her shield.
  low: 0.35, first: [50.5, 56, 57], last: [30.5, 23.5, 29.3], early: [0, 11.8, 9.2, 5.1], pause: [0, 0, 0, 0, 7.4, 7.1],
  // Each one's clocks, from the moment it steps in: first round, then the return.
  brand: [[7.2, 23.5, 39.5], [1, 17, 33]], brandHit: 691, brandFor: 8, fire: 928, kindling: [[13.3], [10.6]], kindlingHit: 344, kindlingFor: 3.2,
  meta: [[35.3], [28.5]], missiles: 3.6, missileHit: 1340,
  boulder: [[13.8, 16.3, 33.7, 36.3, 57.7, 60.2], [9.7, 12.2, 27.9, 30.4]], boulderHit: 2124, wave: [[27.7, 55.6], [24.6]], waveHit: 757,
  curse: [[5.4, 21.2, 35.3, 49.7, 66.6], [1, 13.9]], curseHit: 264,
  rend: [[13, 35, 66], [13, 28]], rendHit: 702, bloom: [[9.8, 28.5, 53.5], [4.9, 23.1]], bloomFor: 5, bloomHit: 2977, puddle: 735, aegis: [[28.1, 70.8], [24.3]], aegisHit: 2012, aegisFor: 12,
  // The troops of each turn: archers 8,991 health, the others 18,516.
  troops: [['archer', 'archer', 'huntress'], ['archer', 'sapling'], ['archer', 'talon'], [], ['archer', 'huntress'], ['sapling']], troopHp: 18516, archerHp: 8991, saplingHp: 4475, arrow: 363,
  swing: [3576, 6531, 2507],
};
const TROOPS: Record<string, string> = { archer: 'Time-Lost Archer', huntress: 'Time-Lost Huntress', sapling: 'Treant Sapling', talon: 'Time-Lost Dryad' };
export class BattalionFight extends SummitFight {
  readonly basaltus = enemy(712, 'Basaltus the Colossus', BATTALION.hp[1], 2.4);
  readonly astraea = enemy(713, 'Astraea', BATTALION.hp[2], 1);
  readonly commanders: Unit[];
  protected kills = BATTALION.kills;
  protected labels = ['Vaelorian', 'Basaltus', 'Astraea', 'Troops'];
  protected heals = { damage: 950, tank: 2500, pool: 200 };
  protected victory = ' laid to rest';
  /** 0 to 2 for the first round, 3 to 5 for the return. */
  turn = 0;
  private demon = false;
  private missile = 0;
  private shield = 0;
  private pulse = 0;
  private trail = 0;
  private branded = 0;
  /** The next one, already in the room. */
  private joined: Unit | null = null;
  private waitUntil = 0;
  constructor(c: Combat, role: Role) {
    super(c, 'battalion', role, enemy(706, 'Vaelorian', BATTALION.hp[0], 1.1), 'vaelorian');
    this.commanders = [this.boss, this.basaltus, this.astraea];
    this.bosses.push(this.basaltus, this.astraea);
  }
  get assignedBoss(): Unit { return this.commanders[Math.min(this.turn, 5) % 3]; }
  protected get beaten(): boolean { return this.turn > 5; }
  protected column(u: Unit): number { const i = this.commanders.indexOf(u); return i < 0 ? 3 : i; }
  get obstacles() { return this.commanders.filter((u) => this.figures.some((f) => f.unit === u) && u.health > 0).map((u) => ({ x: u.x, z: u.z, r: u.radius * 0.7 })); }
  protected open(): void {
    this.turn = this.waitUntil = 0;
    this.demon = false;
    this.missile = this.shield = this.pulse = this.trail = this.branded = 0;
    this.joined = null;
    // The healers know who carries every brand.
    this.heals.damage = this.role.job === 'mark' ? 1450 : 950;
    for (const u of this.commanders) { u.x = 0; u.z = 0; }
    this.arrive(0);
    this.fight();
  }
  /** Steps in, with its own clocks and its troops. */
  private arrive(turn: number): void {
    const n = BATTALION, i = turn % 3, k = turn > 2 ? 1 : 0, u = this.commanders[i], drill = this.role.job === 'mark', list = (l: number[]) => l.map((t) => this.t + t);
    const mine = (name: string, times: number[], gap: number, run: () => void, o: { show?: boolean; lead?: number; hint?: string } = {}) => { this.clock(name, list(times), gap, run, o).owner = u; };
    if (turn) { u.x = 10; u.z = this.tank ? 6 : 3; }
    u.facing = this.tank ? Math.PI : 0;
    this.enter(u, ['vaelorian', 'basaltus', 'astraea'][i]);
    if (this.phase) this.onImpact(u, 8, gold);
    if (i === 0) {
      mine('Chaos Brand', drill ? [5, 20, 35] : n.brand[k], drill ? 15 : 16, () => { if (!this.tank && !this.branded && !this.mark && this.chosen(0.3)) { this.branded = this.t + n.brandFor; this.trail = this.t; this.dot('Chaos Brand', n.brandHit, 1, n.brandFor); } });
      mine('Fel Kindling', n.kindling[k], 40, () => this.cast(u, 'Fel Kindling', 1.5, () => { if (this.chosen(0.25, '')) this.dot('Fel Kindling', n.kindlingHit, 1, n.kindlingFor); }), { show: false });
      mine('Metamorphosis', n.meta[k], 60, () => this.cast(u, 'Metamorphosis', 3, () => { this.demon = true; this.missile = this.t + 3; this.wear(u, 'demon'); }), { hint: 'Metamorphosis soon: spread, his missiles splash' });
    } else if (i === 1) {
      mine('Boulder Toss', n.boulder[k], 20, () => {
        const p = this.c.random() < 0.5 ? { x: this.player.x, z: this.player.z } : this.near(8), near = distance(p, this.player) < 4;
        this.cast(u, 'Boulder Toss', 2.5, () => {});
        this.spot({ name: 'Boulder Toss', ...p, r: 4, at: this.t + 2.5, hit: n.boulderHit, physical: true, color: red, land: (inside) => { if (near || inside) this.tally('Clear of Boulder Toss', !inside, 'The boulder lands where you were. Keep walking: a second one follows.'); } });
      });
      mine('Avalanche Wave', n.wave[k].map((t) => t - 4), 26, () => this.cast(u, 'Avalanche Wave', 4, () => { this.blast('Avalanche Wave', n.waveHit, u, Infinity, true); this.stun(1.2, 'Thrown into the air'); this.knock(u, 3); }));
      mine('Curse of the Mountain', n.curse[k], 18, () => { if (this.chosen(0.25, '')) this.dot('Curse of the Mountain', n.curseHit, 2, 6); }, { show: false });
    } else {
      mine('Phasic Rend', n.rend[k], 30, () => this.blast('Phasic Rend', n.rendHit, u, Infinity, false, purple), { show: false });
      mine('Arcane Bloom', drill ? [4, 18, 32, 46] : n.bloom[k], drill ? 14 : 28, () => { if (!this.tank && !this.mark && !this.branded && this.chosen(0.4)) this.bloom(); });
      mine('Prismatic Aegis', n.aegis[k], 40, () => { this.shield = this.t + n.aegisFor; this.pulse = this.t + 3; this.onImpact(u, 6, purple); }, { hint: 'Prismatic Aegis soon: dodge the orbs and burn the shield' });
    }
    n.troops[turn].forEach((kind, j) => this.spawn('troop', kind, TROOPS[kind], kind === 'archer' ? n.archerHp : kind === 'sapling' ? n.saplingHp : n.troopHp,
      polar(20, (this.tank ? 0 : Math.PI) + 1.7 + j * 1.1 + turn), { slowable: true, radius: 0.6, life: kind === 'archer' ? 18 : kind === 'sapling' ? 10 : 22, from: 5, speed: 2.4, reach: 7, goal: () => this.assignedBoss, yours: false }));
  }
  private fight(): void {
    const u = this.assignedBoss;
    this.swingHit = BATTALION.swing[this.turn % 3];
    this.joined = null;
    if (this.phase) { this.swingAt = this.t + 2; this.aim(u); }
  }
  private bloom(): void {
    const n = BATTALION;
    this.mark = { name: 'Arcane Bloom', r: 10 * yd, at: this.t + n.bloomFor, color: purple, hint: 'Arcane Bloom! Carry the bomb away from everyone',
      done: (clear) => {
        const p = { x: this.player.x, z: this.player.z };
        this.hurt(clear ? n.bloomHit : n.bloomHit * 1.5, 'Arcane Bloom');
        this.onImpact(p, 9, purple);
        this.zone({ name: 'the arcane puddle', ...p, r: 4.5, color: purple, starts: this.t + 1.6, until: this.t + 45, hit: n.puddle, every: 1 });
        this.stun(1, 'Thrown into the air');
        this.tally('Bombs carried away', clear, 'Out of the raid at once, and off the puddle it leaves.');
      } };
  }
  protected act(dt: number): void {
    const n = BATTALION, i = this.turn % 3, u = this.commanders[i], p = this.player, back = this.turn > 2;
    if (this.t < this.waitUntil) {
      this.say(this.commanders[i].name + ' returns in ' + seconds(this.waitUntil - this.t));
      if (this.t + dt >= this.waitUntil) { this.arrive(this.turn); this.fight(); }
    } else {
      this.raid(u, back ? n.low : 1 - n.low, back ? n.last[i] : n.first[i], dt);
      this.face(u);
      this.swingHit = n.swing[i] * (this.demon && i === 0 ? 1.3 : 1);
      // The next one steps in before this one leaves.
      const early = n.early[this.turn + 1] ?? 0, left = back ? Infinity : (u.health / u.maxHealth - n.low) / (1 - n.low) * n.first[i];
      if (early && !this.joined && left <= early) { this.joined = this.commanders[(this.turn + 1) % 3]; this.arrive(this.turn + 1); this.say(this.joined.name + ' steps in. Finish ' + u.name + ' first'); }
      if (back ? u.health <= 0 : u.health <= u.maxHealth * n.low) { this.off(u, back); if (this.turn > 5) return; }
    }
    if (this.branded) {
      if (this.t >= this.branded) { this.branded = 0; this.tally('Fire trails kept off the raid', this.nearest >= 5, 'Walk away from the raid while Chaos Brand burns you.'); }
      else {
        this.say('Chaos Brand! Walk away from the raid · ' + seconds(this.branded - this.t), true);
        if (this.t >= this.trail) { this.trail += 1; this.zone({ name: 'the fel fire', x: p.x, z: p.z, r: 1.8, color: green, starts: this.t + 1.4, until: this.t + 20, hit: n.fire, every: 1 }); }
      }
    }
    if (this.demon && this.t >= this.missile) {
      this.missile = this.t + n.missiles;
      const q = this.c.random() < 0.4 ? { x: p.x, z: p.z } : this.near(9), near = distance(q, p) < 8 * yd;
      this.spot({ name: 'Chaotic Attack', ...q, r: 8 * yd, at: this.t + 2, hit: n.missileHit, color: green, land: (inside) => { if (near || inside) this.tally('Clear of Chaotic Attack', !inside, 'Leave the green circles before the missiles land.'); } });
    }
    if (this.shield) {
      this.astraea.incomingScale = 0.5;
      if (this.t >= this.shield) { this.shield = 0; this.astraea.incomingScale = 1; }
      else if (this.t >= this.pulse) {
        this.pulse += 2;
        this.spot({ name: 'a prismatic orb', x: p.x, z: p.z, r: 2.6, at: this.t + 1.8, hit: n.aegisHit, color: blue, land: (inside) => this.tally('Prismatic orbs dodged', !inside, 'The orbs go where you stood. Keep moving while the shield is up.') });
      }
      this.say('Burn the shield and keep moving');
    }
    for (const m of this.mobs) if (m.unit.name === TROOPS.archer && Math.floor((this.t - m.born) / 3) > Math.floor((this.t - dt - m.born) / 3) && this.c.random() < 0.15) this.hurt(n.arrow, 'Time-Lost Arrow', true);
  }
  /** Back into time at a third of its health, or slain when it returns. */
  private off(u: Unit, back: boolean): void {
    this.tally(back ? 'Commanders slain' : 'Commanders sent back', true, '');
    if (!back) u.health = u.maxHealth * BATTALION.low;
    this.silence(u);
    if (u === this.boss) { this.demon = false; this.wear(u, 'vaelorian'); }
    if (u === this.astraea) { this.shield = 0; u.incomingScale = 1; }
    for (let k = this.casts.length - 1; k >= 0; k--) if (this.casts[k].unit === u) this.casts.splice(k, 1);
    this.leave(u);
    this.turn++;
    if (this.turn > 5) return;
    const pause = BATTALION.pause[this.turn];
    if (pause) this.waitUntil = this.t + pause; else this.fight();
  }
  protected status(): string {
    const u = this.assignedBoss;
    return this.t < this.waitUntil ? 'Clear the troops' : this.turn > 2 ? u.name + ' returns' : u.name + ' · to 35%';
  }
}

// ------------------------------------------------------ Sylvestris Dusksong
const SYLVESTRIS = {
  kills: 20, hp: 1980455, tenths: [23.5, 19.9, 28.1, 23, 22.5, 20.7, 21.4, 22.7, 22.3, 23.2],
  // Stormwraith is blessed to 80 %, Sylvestris from there to 60 %, then neither.
  first: 0.8, second: 0.6,
  // Her clocks: until the switch, then from her return.
  ricochet: [12.9, 23.9, 36, 46.9], ricochet2: [11.7, 22.6, 36, 47.9, 57.9, 70.2, 80.7, 91.9, 102.8, 115.6, 128.4], ricochetGap: 11, ricochetHit: 897,
  charged: [18.3, 35.2, 52], charged2: [15, 33.1, 52, 68.3, 85.2, 104.2, 118.8, 133.9], chargedGap: 17, chargedTank: 3197, rain: [25.6, 55], rain2: [23, 46.2, 69, 77.7, 94.8, 124.4], rainGap: 20, rainHit: 1404, rainFor: 4, rainR: 5,
  shoot: 527, shootGap: 3, ruin: [60.2, 94, 127, 160.1, 191.8, 229], ruinGap: 33,
  leap: 12.9, leapGap: 16.3, leapHit: 1954, slow: 10, aura: 170, auraEvery: 2.5, rupture: 239, ruptureGap: 10.9, swing: 3654,
};
export class SylvestrisFight extends SummitFight {
  readonly bird = enemy(714, 'Stormwraith', SYLVESTRIS.hp, 1.8);
  protected kills = SYLVESTRIS.kills;
  protected labels = ['Sylvestris', 'Stormwraith'];
  protected heals = { damage: 850, tank: 2300, pool: 200 };
  /** 0 she is open, 1 the hippogryph is, 2 both are. */
  part = 0;
  private pulse = 0;
  constructor(c: Combat, role: Role) {
    super(c, 'sylvestris', role, enemy(707, 'Sylvestris Dusksong', SYLVESTRIS.hp, 0.8), 'sylvestris');
    this.bosses.push(this.bird);
    this.boss.healthPartner = this.bird;
    this.bird.healthPartner = this.boss;
    if (this.tank) this.startAt = at(12, -4);
  }
  /** Whom to hit: the one Elune's Grace leaves open, and the hippogryph when it is on nobody. */
  get target1(): Unit { return this.part ? this.bird : this.boss; }
  get assignedBoss(): Unit { return this.tank ? this.bird : this.target1; }
  get priority(): Unit | undefined { return this.tank ? undefined : this.target1; }
  get tanked(): Unit | null { return this.tank ? null : this.bird; }
  protected column(u: Unit): number { return u === this.bird ? 1 : 0; }
  protected open(): void {
    const n = SYLVESTRIS;
    this.swingHit = n.swing;
    this.pulse = this.part = 0;
    this.boss.incomingScale = 1;
    this.bird.incomingScale = 0.01;
    this.boss.x = this.tank ? -8 : 0; this.boss.z = this.tank ? 8 : 0;
    this.bird.x = 12; this.bird.z = this.tank ? 2 : 3;
    this.bird.facing = this.tank ? Math.PI : 0;
    this.enter(this.bird, 'stormwraith');
    this.archer(n.ricochet, n.charged, n.rain);
    this.clock('Ruination', n.ruin, n.ruinGap, () => { if (this.chosen(0.25, '')) this.say('Ruination on you. The decurse is coming'); }, { show: false });
    if (this.tank) this.clock('Rupture', [n.ruptureGap], n.ruptureGap, () => this.dot('Rupture', n.rupture / 0.9, 1, 10, true), { show: false });
  }
  private archer(ricochet: number[], charged: number[], rain: number[]): void {
    const n = SYLVESTRIS, list = (l: number[]) => l.map((t) => this.t + t);
    this.timed('Ricochet', list(ricochet), n.ricochetGap, 2, () => { this.onImpact(this.boss, 20, white); if (this.c.random() < 0.35) this.hurt(n.ricochetHit, 'Ricochet', true); }, { unit: () => this.boss, show: false });
    this.timed('Charged Shot', list(charged), n.chargedGap, 4, () => {}, { unit: () => this.boss, show: false });
    this.clock('Shoot', [this.t + 2], n.shootGap, () => { if (this.c.random() < 0.05) this.hurt(n.shoot, 'Shoot', true); }, { show: false });
    this.clock('Rain of Arrows', list(rain), n.rainGap, () => {
      const p = this.c.random() < 0.6 ? { x: this.player.x, z: this.player.z } : this.near(8);
      this.zone({ name: 'the Rain of Arrows', ...p, r: n.rainR, color: orange, starts: this.t + 1.5, until: this.t + 1.6 + n.rainFor, hit: n.rainHit, every: 1 });
      if (distance(p, this.player) < n.rainR) this.clock('rain check', [this.t + 2.4], Infinity, () => { this.stop('rain check'); this.tally('Out of Rain of Arrows', distance(p, this.player) > n.rainR, 'Step out of the orange circle before the arrows fall.'); }, { show: false });
    });
  }
  private leap(): void {
    const n = SYLVESTRIS, mine = !this.tank && this.c.random() < 0.3, k = this.raider(true), who: Point = mine ? this.player : this.raiders[k];
    this.spot({ name: 'Storm Leap', x: who.x, z: who.z, r: mine ? 1.5 : 10 * yd, at: this.t + 1.6, hit: n.leapHit, color: blue, counts: !mine, land: (inside, s) => {
      this.onImpact(s, 9, blue);
      if (!mine) this.tally('Ten yards from a Storm Leap', !inside, 'Keep 10 yards between you and the others.');
    } });
  }
  protected act(dt: number): void {
    const n = SYLVESTRIS, left = this.boss.health / this.boss.maxHealth;
    if (this.part === 0 && left <= n.first) {
      // Grace leaves the hippogryph and comes to her: she steps back until 60 %.
      this.part = 1;
      this.boss.incomingScale = 0.01;
      this.bird.incomingScale = 1;
      this.onImpact(this.boss, 7, gold);
      for (const name of ['Ricochet', 'Charged Shot', 'Shoot', 'Rain of Arrows']) this.stop(name);
      this.clock('Storm Leap', [this.t + n.leap], n.leapGap, () => this.leap(), { hint: 'Storm Leap soon: 10 yards from the others' });
      const from = this.t;
      if (!this.tank) this.clock('switch', [from + 5], Infinity, () => { this.stop('switch'); this.tally('Switched within 5s', this.c.target === this.bird, "Elune's Grace takes nearly all damage. Hit the one without it: gold marks it."); }, { show: false });
    }
    if (this.part === 1 && left <= n.second) {
      this.part = 2;
      this.boss.incomingScale = 1;
      this.onImpact(this.boss, 7, white);
      this.archer(n.ricochet2, n.charged2, n.rain2);
      this.say('Both can be hurt now. Stay on Stormwraith');
    }
    this.pace(this.target1, n.tenths, dt);
    this.face(this.bird);
    if (!this.tank && this.c.target && (this.c.target.incomingScale ?? 1) < 0.5) this.say(this.c.target.name + " has Elune's Grace. Switch to " + this.target1.name, true);
    if (this.part === 2 && distance(this.bird, this.player) < 6 && this.t >= this.pulse) { this.pulse = this.t + n.auraEvery; this.hurt(n.aura, 'Lightning Aura'); }
  }
  protected status(): string { return this.part === 2 ? 'Both are open · Hit Stormwraith' : 'Hit ' + this.target1.name; }
}

// --------------------------------------------------------- Anara Chillwind
const ANARA = {
  kills: 20, hp: 1159124, tenths: [16.8, 12.8, 14.2, 15.9, 19.5, 18.3, 16.8, 16.5, 19.7, 18.8],
  // Moon, then shadow, then the well: the whole list comes back after this long.
  round: 142.4, lunar: [13.7, 36.3, 60.5], umbral: [83.6, 115.1], starfall: [20.7, 39.7, 57.9], cascade: 70.1, fire: [9.9, 42.3], fire2: [93.3, 124.9], well: 142.3,
  lunarHit: 703, umbralHit: 1202, umbralEvery: 3, star: 518, void: 528, starfallHit: 2227, cascadeHit: 1491, fireTank: 2166, fireTank2: 2845, wellFor: 15, wellHit: 121, touch: 2813, vent: 1172, swing: 3876,
};
export class AnaraFight extends SummitFight {
  protected kills = ANARA.kills;
  protected labels = ['Anara'];
  protected heals = { damage: 1100, tank: 2300, pool: 200 };
  private well = 0;
  private wellTick = 0;
  private touched = 0;
  private caught = false;
  private readonly voids: (Point & { from: number })[] = [];
  constructor(c: Combat, role: Role) { super(c, 'anara', role, enemy(708, 'Anara Chillwind', ANARA.hp, 0.9), 'anara'); }
  protected open(): void {
    const n = ANARA, drill = this.role.job === 'mark', twice = (l: number[]) => l.concat(l.map((t) => t + n.round));
    this.swingHit = n.swing;
    this.heals.damage = drill ? 1350 : 1100;
    this.well = this.wellTick = this.touched = 0;
    this.caught = false;
    this.voids.length = 0;
    this.timed('Lunar Mark', drill ? [8, 20, 34, 47, 59, 160, 172, 184] : twice(n.lunar), 23, 1.5, () => this.brand(true));
    this.timed('Umbral Mark', drill ? [83.7, 97, 110, 123] : twice(n.umbral), n.round, 1.5, () => this.brand(false));
    this.timed('Starfall', twice(n.starfall), 18.2, 2.5, () => {}, { begin: () => {
      for (let i = 0; i < 4; i++) {
        const p = i === 0 ? { x: this.player.x, z: this.player.z } : this.near(9);
        this.spot({ name: 'Starfall', ...p, r: 3 * yd + 0.4, at: this.t + 2.5 + i * 0.35, hit: n.starfallHit, color: blue, land: (inside) => { if (i === 0 || inside) this.tally('Clear of Starfall', !inside, 'A star falls where you stood. Three yards are enough.'); } });
      }
    } });
    this.timed('Lunar Cascade', [n.cascade, n.cascade + n.round], n.round, 1, () => {
      for (let i = 0; i < 3; i++) this.clock('star ' + i, [this.t + 0.1 + 3 * i], Infinity, () => { this.stop('star ' + i); this.blast('Lunar Cascade', n.cascadeHit, this.boss, Infinity, false, blue); this.knock(this.boss, 6); }, { show: false });
    }, { hint: 'Lunar Cascade soon: three stars, each throws you back' });
    if (this.tank) {
      this.timed('Lunar Fire', twice(n.fire), n.round, 1.5, () => { this.strike('Lunar Fire', n.fireTank, false); this.trade(20); }, { when: () => this.holds });
      this.timed('Umbral Fire', twice(n.fire2), n.round, 1.5, () => { this.strike('Umbral Fire', n.fireTank2, false); this.trade(20); }, { when: () => this.holds });
    }
    this.timed('Singularity', [n.well, n.well + n.round], n.round, 2, () => { this.well = this.t + n.wellFor; this.wellTick = this.t; this.caught = false; }, { lead: 6, hint: 'Singularity soon: get away from her' });
    if (this.role.job === 'late') { this.skip(n.well - 10); this.boss.health = this.boss.maxHealth * 0.25; this.say('Get ready to run'); }
  }
  private brand(lunar: boolean): void {
    const n = ANARA, name = lunar ? 'Lunar Mark' : 'Umbral Mark', mine = !this.tank && !this.mark && this.chosen(0.3);
    // Two others carry theirs out, one if you have the third.
    for (let k = 0; k < (mine ? 1 : 2); k++) {
      const i = this.raider(true), out = polar(33, angle(this.boss, this.raiders[i]) + (k ? 0.45 : 0));
      this.send(i, out, 6);
      this.leaveBehind(lunar, out, 5.5);
    }
    if (!mine) return;
    const p = this.player, start = this.t, far = distance(at(0, 0), p) || 1, a = far > 3 ? Math.atan2(p.x, p.z) : Math.PI, goal = this.free1(a);
    this.mark = { name, r: 7, at: this.t + 25, color: lunar ? blue : purple, goal, hint: name + '! Take it to the edge', every: lunar ? 1 : n.umbralEvery, next: this.t + (lunar ? 1 : n.umbralEvery),
      tick: () => this.hurt(lunar ? n.lunarHit : n.umbralHit, name),
      release: () => distance(at(0, 0), this.player) >= 28 && this.nearest >= 7,
      done: () => {
        this.tally('Marks at the edge within 6s', this.t - start <= 6, 'Straight out to the edge. The dispel waits for you there.');
        this.leaveBehind(lunar, { x: this.player.x, z: this.player.z }, 1.8);
        this.say('Dispelled. Get away from it!', true);
      } };
  }
  /** A clean place at the edge, nearest to where you are. */
  private free1(a: number): Point {
    for (let k = 0; k < 9; k++) {
      const p = polar(32, a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35);
      if (this.zones.every((z) => distance(z, p) > z.r + 4)) return p;
    }
    return polar(32, a);
  }
  private leaveBehind(lunar: boolean, p: Point, wait: number): void {
    const n = ANARA;
    this.zone({ name: lunar ? 'the Collapsing Star' : 'the Umbral Void', x: p.x, z: p.z, r: lunar ? 4 : 5, color: lunar ? blue : purple, starts: this.t + wait, until: Infinity, hit: lunar ? n.star : n.void, every: 2 });
    if (!lunar) this.voids.push({ x: p.x, z: p.z, from: this.t + wait });
  }
  private touch(): void { if (this.t >= this.touched) { this.touched = this.t + 0.5; this.hurt(ANARA.touch, 'Gravity Well'); } }
  protected act(dt: number): void {
    const n = ANARA, p = this.player;
    this.pace(this.boss, n.tenths, dt);
    this.face(this.boss);
    for (const v of this.voids) {
      const d = distance(v, p);
      if (this.t < v.from || d > 9 || p.health <= 0) continue;
      const pull = 1.6 * dt / Math.max(d, 0.5);
      this.drift((v.x - p.x) * pull, (v.z - p.z) * pull);
      if (d < 1.3) this.touch();
    }
    if (!this.well) return;
    const d = distance(this.boss, p);
    if (this.t >= this.well) {
      this.well = 0;
      this.tally('Kept out of the well', !this.caught, 'Run straight away from her for 15 seconds.');
      // The well collapses in three waves over the whole raid.
      for (let i = 0; i < 3; i++) this.clock('vent ' + i, [this.t + 0.1 + 4 * i], Infinity, () => { this.stop('vent ' + i); this.blast('Lunar Venting', n.vent, this.boss, Infinity, false, blue); }, { show: false });
      return;
    }
    const pull = 3.4 * dt / Math.max(d, 0.5);
    this.drift((this.boss.x - p.x) * pull, (this.boss.z - p.z) * pull);
    if (this.t >= this.wellTick) { this.wellTick += 1; this.hurt(n.wellHit, 'Singularity'); this.onImpact(this.boss, 14, purple); }
    if (d < 3.2) { this.caught = true; this.touch(); }
    this.say('Run from the well! · ' + seconds(this.well - this.t), true);
  }
  protected status(): string { return this.well ? 'Singularity' : 'Anara Chillwind'; }
}

// ----------------------------------------------------------- Elder Minderel
const MINDEREL = {
  kills: 20, hp: 914496, huntress: 251486, tenths: [20.8, 20.5, 17.1, 19.3, 19.2, 20.1, 21.1, 19, 17.7, 15.5],
  // Both huntresses at once: seconds to their middle, where Lunar Rage starts, and from there to the end.
  half: [28.6, 59.7], rest: [60, 56], rageCast: 5, rageHit: 2452, lucent: [9, 28, 47, 66, 85], lucentGap: 19, lucentHit: 930, glaive: [5], glaiveGap: 8, glaiveHit: 568,
  // Minderel can be hurt from here on.
  wakes: 184.4,
  sentinels: [24, 44, 64, 84, 105, 125, 145, 166, 186, 206, 226, 247, 267, 287, 308, 328, 348], sentinelGap: 20, sentinelHp: 8541, sentinelLife: 18.4,
  talons: [37, 66.5, 96.2, 127, 156.5, 187, 217.8, 247, 278, 308, 339], talonGap: 31, talonHp: 18516, talonLife: 23.4,
  bears: [66.5, 127.3, 187.1, 247.1, 307.6, 366.9], bearGap: 60, bearHp: 27774, bearLife: 12.9, berserk: 4, berserkFor: 10, bearSwing: 2600,
  // From the moment he wakes.
  crystal: [0, 41.3, 86.3, 131.3, 176.3], crystalGap: 45, crystalFor: 10, moonfire: [13.3, 38.8, 64.3, 99.8, 125.3, 151.3, 186.4], moonfireGap: 25.5, moonfireHit: 1246, moonfireDot: 758, moonfireEvery: 3, moonfireFor: 12,
  cyclone: [12.1, 54.7, 98.5, 144, 188.8], cycloneGap: 44, caught: 6, bloom: [68, 131], bloomGap: 63, bloomHit: 627, bloomFor: 4, swing: [2848, 2334, 3729],
};
export class MinderelFight extends SummitFight {
  readonly huntresses = [enemy(715, 'Huntress Sylandris', MINDEREL.huntress, 0.8), enemy(716, 'Huntress Aelandra', MINDEREL.huntress, 0.8)];
  protected kills = MINDEREL.kills;
  protected labels = ['Minderel', 'Huntresses', 'Adds'];
  protected heals = { damage: 950, tank: 2400, pool: 200 };
  /** 0 and 1 while that huntress is the target, 2 only the druids, 3 Minderel. */
  part = 0;
  private frozen = 0;
  private raged = [false, false];
  private winds: (Point & { dx: number; dz: number; from: number; hit: boolean; first: boolean })[] = [];
  constructor(c: Combat, role: Role) {
    super(c, 'minderel', role, enemy(709, 'Elder Minderel', MINDEREL.hp, 0.9), 'minderel');
    this.bosses.push(this.huntresses[0], this.huntresses[1]);
  }
  get assignedBoss(): Unit { return this.part < 2 ? this.huntresses[this.part] : this.boss; }
  get tanked(): Unit | null { return this.part === 2 ? null : super.tanked; }
  protected column(u: Unit): number { return u === this.boss ? 0 : this.huntresses.indexOf(u) >= 0 ? 1 : 2; }
  get obstacles() { return this.part < 2 ? [] : [{ x: this.boss.x, z: this.boss.z, r: 0.9 }]; }
  protected open(): void {
    const n = MINDEREL, late = this.role.job === 'late';
    this.part = 0;
    this.frozen = 0;
    this.raged = [false, false];
    this.winds = [];
    this.boss.x = 0; this.boss.z = 22;
    this.boss.facing = Math.PI;
    this.boss.incomingScale = 0;
    const [a, b] = this.huntresses;
    a.x = 0; a.z = 0; b.x = 13; b.z = this.tank ? 7 : 5;
    for (const u of this.huntresses) u.facing = this.tank ? Math.PI : 0;
    this.enter(a, 'sylandris'); this.enter(b, 'aelandra');
    this.swingHit = n.swing[0];
    this.clock('Lucent Beam', n.lucent, n.lucentGap, () => { if (this.part < 2 && this.chosen(0.25, '')) this.dot('Lucent Beam', n.lucentHit, 1, 3); }, { show: false });
    this.clock('Glaive', n.glaive, n.glaiveGap, () => { if (this.part < 2 && this.c.random() < 0.3) this.hurt(n.glaiveHit, 'Huntress Glaives', true); }, { show: false });
    this.clock('Sentinel', n.sentinels, n.sentinelGap, () => { for (let i = 0; i < 2; i++) this.druid('huntress', 'Blackthorne Sentinel', n.sentinelHp, n.sentinelLife, i); }, { show: false });
    this.clock('Druid of the Talon', n.talons, n.talonGap, () => { for (let i = 0; i < 2; i++) this.druid('talon', 'Druid of the Talon', n.talonHp, n.talonLife, i); }, { show: false });
    this.clock('Druid of the Claw', n.bears, n.bearGap, () => this.bear(), { hint: 'A bear is coming: everyone on it' });
    this.clock('Minderel wakes', [n.wakes], Infinity, () => { this.stop('Minderel wakes'); this.wake(); });
    if (late) { this.skip(n.wakes - 3); this.leave(a); this.leave(b); this.part = 2; this.gather(at(0, 6)); this.aim(this.boss); }
  }
  /** Sentinels and talons go for the healers; the other tank gathers them. */
  private druid(figure: string, name: string, hp: number, life: number, i: number): void {
    this.spawn(figure, figure, name, hp, this.anywhere(22, 28), { speed: 2.6, reach: 4, radius: 0.7, slowable: true, life: life + i * 2, from: 5, yours: figure === 'talon' && (this.part >= 2 && this.role.job === 'damage' || this.part === 2 && this.role.job === 'boss'), goal: () => at(4, 6) });
  }
  private wake(): void {
    const n = MINDEREL, list = (l: number[]) => l.map((t) => this.t + t);
    for (const u of this.huntresses) this.leave(u);
    this.part = 3;
    this.boss.x = 0; this.boss.z = 0;
    this.boss.facing = this.tank ? Math.PI : 0;
    this.boss.incomingScale = 1;
    this.swingHit = n.swing[2];
    this.swingAt = this.t + n.crystalFor;
    this.gather(this.boss);
    this.onImpact(this.boss, 8, gold);
    this.clock('Crystallize', list(n.crystal), n.crystalGap, () => { this.frozen = this.t + n.crystalFor; this.swingAt = this.frozen + 1; this.onImpact(this.boss, 7, blue); }, { hint: 'Crystallize soon: burn him while he is frozen' });
    this.clock('Moonfire', list(n.moonfire), n.moonfireGap, () => { if (this.c.random() < 0.35) { this.hurt(n.moonfireHit, 'Moonfire'); this.dot('Moonfire', n.moonfireDot, n.moonfireEvery, n.moonfireFor); } }, { show: false });
    this.clock('Cyclone', list(n.cyclone), n.cycloneGap, () => this.whirl(), { hint: 'Cyclone soon: step out of its path' });
    this.clock('Prismatic Affliction', list(n.bloom), n.bloomGap, () => { if (this.chosen(0.2, '')) this.dot('Bloom', n.bloomHit, 1, n.bloomFor); }, { show: false });
    this.aim(this.boss);
  }
  private bear(): void {
    const n = MINDEREL;
    this.spawn('bear', 'claw', 'Druid of the Claw', n.bearHp, this.anywhere(14, 20), { speed: 3.6, reach: 3, radius: 1.1, slowable: true, life: n.bearLife, from: 2.5,
      goal: () => this.tank ? this.player : at(3, 6), swing: this.tank ? { hit: n.bearSwing, every: 2, at: this.t + 3 } : undefined,
      gone: (q, killed) => { if (killed && !this.tank) this.tally('Bears down in ' + Math.round(n.bearLife) + 's', this.t - q.born <= n.bearLife + 0.1, 'Everyone on the bear the moment it appears, with stuns.'); } });
  }
  private whirl(): void {
    const p = this.player, a = angle(this.boss, p);
    for (const off of [0, -0.5, 0.5]) this.winds.push({ x: this.boss.x, z: this.boss.z, dx: Math.sin(a + off) * 6, dz: Math.cos(a + off) * 6, from: this.t, hit: false, first: off === 0 });
  }
  /** The bear first, then what your part of the fight asks for. */
  get priority(): Unit | undefined {
    if (this.tank) return undefined;
    const bear = this.of('bear')[0];
    if (bear) return bear.unit;
    if (this.part < 2) return this.huntresses[this.part];
    return this.frozen && this.t < this.frozen ? undefined : this.mobs.filter((m) => m.yours).map((m) => m.unit)[0];
  }
  protected act(dt: number): void {
    const n = MINDEREL, p = this.player;
    if (this.part < 2) {
      for (let i = 0; i < 2; i++) {
        const u = this.huntresses[i];
        if (u.health <= 0 || !this.figures.some((f) => f.unit === u)) continue;
        this.raid(u, 0.5, u.health > u.maxHealth / 2 ? n.half[i] : n.rest[i], dt);
        if (!this.raged[i] && u.health <= u.maxHealth / 2) {
          this.raged[i] = true;
          this.cast(u, 'Lunar Rage', n.rageCast, () => {});
          this.spot({ name: 'Lunar Rage', x: u.x, z: u.z, r: 12 * yd, at: this.t + n.rageCast, hit: n.rageHit, color: blue, land: (inside) => this.tally('Out of Lunar Rage', !inside, 'Leave the 12-yard circle during its 5-second cast.') });
        }
        if (u.health <= 0) this.leave(u);
      }
      this.face(this.huntresses[this.part]);
      const alive = this.huntresses.map((u) => this.figures.some((f) => f.unit === u));
      if (!alive[this.part]) {
        this.part = this.part === 0 && alive[1] ? 1 : 2;
        this.swingHit = this.part < 2 ? n.swing[1] : 0;
        if (this.part === 2) this.gather(at(0, 6));
        this.aim(this.priority ?? this.assignedBoss);
      }
    } else if (this.part === 3) { this.pace(this.boss, n.tenths, dt); this.face(this.boss); }
    if (this.frozen) { if (this.t >= this.frozen) this.frozen = 0; else this.say('Minderel is frozen: burn him now'); }
    for (const m of this.of('bear')) if (this.t - m.born > n.berserk && this.t - m.born < n.berserk + n.berserkFor) {
      m.speed = 6;
      if (m.swing) m.swing.every = 0.8;
      this.say(this.tank ? 'Berserk! Keep away from the bear' : 'Berserk! Finish the bear', true);
    }
    for (let i = this.winds.length - 1; i >= 0; i--) {
      const w = this.winds[i], age = this.t - w.from, k = age < 4 ? 1 : -1;
      w.x += w.dx * k * dt; w.z += w.dz * k * dt;
      if (age >= 8) { if (!w.hit && w.first) this.tally('Cyclones dodged', true, ''); this.winds.splice(i, 1); continue; }
      if (!w.hit && !this.stunned && age > 0.5 && distance(w, p) < 1.9) { w.hit = true; this.tally('Cyclones dodged', false, 'They fly out and come back the same way. Step aside twice.'); this.stun(n.caught, 'Caught in a Cyclone'); }
    }
  }
  protected draw(): void {
    super.draw();
    for (const w of this.winds) this.cue('ring', w, 1.9, white);
  }
  protected status(): string {
    if (this.part < 2) return this.huntresses[this.part].name;
    if (this.part === 2) return "Ala'ro is waking · Kill the druids";
    return this.frozen ? 'Minderel · Crystallized' : 'Elder Minderel';
  }
}
