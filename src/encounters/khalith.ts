// Barrow Deeps, level 60. Timers and damage are p10 / median / p90 in
// 20 first kills of December 19 to 22, after the hotfixes. See research/khalith_forever.md. No rendering.
import { RUN, type Combat } from '../engine/combat';
import type { Hit, Unit } from '../engine/types';
import { unitSpeed } from '../engine/slows';
import { raidHealth } from './raid';
import type { Point } from './onyxia';
import type { KhalithRole, Split } from './khalith-jobs';

// Ours: floor plan, collision radii, placement and the runners' paths in meters.
export const DEN = { radius: 27, start: { x: 0, z: -16 }, tank: { x: 0, z: 5 }, nest: { x: 7, z: 3 } };
const dist = (dx: number, dz: number) => Math.sqrt(dx * dx + dz * dz);
const gap = (a: Point, b: Point) => dist(b.x - a.x, b.z - a.z);
function spread(low: number, median: number, high: number): number {
  return Math.random() < 0.5 ? low + Math.random() * (median - low) : median + Math.random() * (high - median);
}

const DURATION = 248.9;
// Ours: 10% faster than a running player. Fixate is a threat without a snare.
const CHASE_SPEED = RUN * 1.1;
// Ours: the logs don't record raid slows. Allow one short lapse at a random
// time in a window, including while Khalith is already chasing someone.
const SLOW_WINDOW = 30;
const GAP_CHANCE = 0.075;
const GAP_DURATION = 2;
// Ours: same armor as the yard boss. Gallows HP is unknown. Its measured
// lifetime determines how fast the raid breaks it, whatever the player's help.
function unit(id: number, name: string, hp: number, radius: number, p: Point): Unit {
  return { id, name, level: 63, health: hp, maxHealth: hp, armor: 3731, x: p.x, z: p.z,
    facing: Math.PI, radius, auras: new Map(), stayDead: true };
}

export interface Cocoon {
  unit: Unit;
  you: boolean;
  target: string;
  rate: number;
}
export interface Fixate {
  name: string;
  you: boolean;
  tank: boolean;
  point: Point;
  end: number;
}
export interface KhalithReview extends KhalithRole {
  won: boolean;
  time: number;
  blights: number;
  ticks: number;
  pierces: number;
  fixates: number;
  caught: number;
  trapped: number;
  slowed: number;
  chaseTime: number;
  share: Split;
  first: 'Arrax' | 'Khalith' | null;
  alone: number;
}

interface Events {
  fixate: Fixate;
  gallows: Fixate;
  cocoon: Cocoon;
  free: Cocoon;
  pierce: boolean;
  blight: void;
  tick: void;
  cure: void;
  swing: Unit;
  frenzy: 'Berserk' | 'Enrage';
  heal: number;
  end: KhalithReview;
}

export class KhalithFight {
  readonly room = DEN;
  get bosses(): Unit[] { return [this.boss, this.khalith]; }
  pull(): void { this.start(); }
  readonly boss = unit(300, 'Broodweaver Arrax', 462964, 2.7, { x: 0, z: 0 });
  readonly khalith = unit(301, 'Khalith the Dreadspinner', 308642, 1.2, DEN.nest);
  readonly tankBot: boolean;
  readonly startAt: Point;
  phase = 0;
  over = false;
  t = 0;
  review: KhalithReview;
  readonly tankPoint = { ...DEN.tank };
  fixate: Fixate | null = null;
  gallowsAt: number | null = null;
  fixateAt = 1;
  pierceAt = Infinity;
  blightAt = Infinity;
  poisonUntil = 0;
  cocoons: Cocoon[] = [];
  private nextId = 302;
  private listeners = new Map<string, Set<(event: never) => void>>();
  private swingAt = 0;
  private biteAt = 0;
  private tickAt = Infinity;
  private healAt = 0;
  private windingUp = false;
  private angle = 0;
  private turn = 0;
  private impact = Infinity;
  private nextSlowWindow = 0;
  private raidGapAt = Infinity;

  constructor(private c: Combat, readonly role: KhalithRole) {
    this.tankBot = role.job !== 'tank';
    this.startAt = this.tankBot ? DEN.start : DEN.tank;
    this.khalith.slowable = true;
    this.review = this.emptyReview();
  }

  private emptyReview(): KhalithReview {
    return { ...this.role, won: false, time: 0, blights: 0, ticks: 0, pierces: 0, fixates: 0, caught: 0,
      trapped: 0, slowed: 0, chaseTime: 0, share: { arrax: 0, khalith: 0, cocoon: 0 }, first: null, alone: 0 };
  }
  on<K extends keyof Events>(type: K, fn: (event: Events[K]) => void): void {
    let list = this.listeners.get(type);
    if (!list) this.listeners.set(type, (list = new Set()));
    list.add(fn as (event: never) => void);
  }
  private emit<K extends keyof Events>(type: K, data: Events[K]): void {
    this.listeners.get(type)?.forEach(fn => (fn as (event: Events[K]) => void)(data));
  }

  get obstacles() { return this.boss.health > 0 ? [{ x: this.boss.x, z: this.boss.z, r: 2.2 }] : []; }
  get speed(): number {
    // A lapse removes only the raid's 50% slow. Player snares still work.
    const gap = this.t >= this.raidGapAt && this.t < this.raidGapAt + GAP_DURATION;
    const raidSpeed = this.role.job === 'slow' || gap ? 1 : 0.5;
    return Math.min(raidSpeed, unitSpeed(this.c, this.khalith));
  }
  get berserk() { return this.khalith.health <= 0 && this.boss.health > 0; }
  get enraged() { return this.boss.health <= 0 && this.khalith.health > 0; }

  reset(): void {
    this.t = this.phase = 0;
    this.over = this.windingUp = false;
    this.c.cocooned = false;
    this.c.enemyAttacks.on = false;
    this.c.enemyAttacks.speed = 2;
    this.c.encounter = true;
    this.review = this.emptyReview();
    this.fixate = null;
    this.gallowsAt = null;
    this.fixateAt = 1;
    this.pierceAt = this.blightAt = this.tickAt = this.impact = Infinity;
    this.poisonUntil = this.healAt = this.biteAt = 0;
    this.nextId = 302;
    this.nextSlowWindow = 0;
    this.raidGapAt = Infinity;
    this.cocoons = [];
    for (const u of [this.boss, this.khalith]) {
      u.health = u.maxHealth;
      u.auras.clear();
      u.facing = Math.PI;
    }
    this.boss.x = this.boss.z = 0;
    Object.assign(this.khalith, DEN.nest);
    Object.assign(this.tankPoint, DEN.tank);
    this.c.targets = [this.boss, this.khalith];
    this.c.target = this.boss;
    this.c.applyRaid('debuff');
    // No player max HP in this pack. Use the same logged level-60 raid
    // health floors as Onyxia, keeping higher gear values.
    raidHealth(this.c, !this.tankBot);
  }

  start(): void {
    if (this.phase !== 0 || this.over) return;
    this.phase = 1;
    this.swingAt = spread(0.9, 1.1, 1.5);
    this.pierceAt = spread(12.6, 12.8, 13.2);
    this.blightAt = spread(20.4, 20.5, 20.9);
  }

  noteDamage(h: Hit): void {
    if (this.phase === 0 || this.over || h.amount <= 0) return;
    const s = this.review.share;
    if (h.target === this.boss) s.arrax += h.amount;
    else if (h.target === this.khalith) s.khalith += h.amount;
    else if (this.cocoons.some(x => x.unit === h.target)) s.cocoon += h.amount;
  }

  update(dt: number): void {
    if (this.phase === 0 || this.over) return;
    this.t += dt;
    const a = this.boss, k = this.khalith;
    if (this.c.player.health <= 0) { this.finish(false); return; }
    // The HP ratio gives a 60/40 raid split. Ours: keep the full idle
    // first-kill pace. A player's extra damage advances that spider's death.
    // Ours: once one dies, the whole raid switches to the survivor.
    const alone = a.health <= 0 || k.health <= 0;
    for (const u of [a, k]) {
      const hit = (alone ? a.maxHealth + k.maxHealth : u.maxHealth) * dt / DURATION;
      // Round off sub-micro HP left by thousands of fractional ticks. Otherwise
      // an even split can spuriously trigger a frame of Berserk.
      this.c.damageUnit(u, u.health - hit < 0.00001 ? u.health : hit);
    }
    if (a.health <= 0 && k.health <= 0) { this.finish(true); return; }
    if (this.berserk || this.enraged) {
      if (this.review.first === null) {
        this.review.first = this.berserk ? 'Khalith' : 'Arrax';
        this.emit('frenzy', this.berserk ? 'Berserk' : 'Enrage');
      }
      this.review.alone += dt;
    }
    if (a.health > 0) this.arrax(dt);
    else this.pierceAt = this.blightAt = Infinity;
    this.poison();
    this.rescue(dt);
    if (k.health > 0) this.chase(dt);
    else { this.fixate = null; this.gallowsAt = null; this.fixateAt = Infinity; }
    if (this.c.player.health <= 0) { this.finish(false); return; }
    // Ours: a fixed quarter-health heal, independent of dispels.
    const p = this.c.player;
    if (this.t >= this.healAt && p.maxHealth - p.health >= 250) {
      const amount = Math.round(Math.min(p.maxHealth - p.health, p.maxHealth * 0.25));
      this.c.healPlayer(amount);
      this.healAt = this.t + 1.5;
      this.emit('heal', amount);
    }
  }

  private arrax(dt: number): void {
    const a = this.boss, t = this.t;
    const tank = this.tankBot ? this.tankPoint : this.c.player;
    const d = gap(a, tank);
    a.facing = Math.atan2(tank.x - a.x, tank.z - a.z);
    // Ours: walk after the tank, stop for Pierce. Melee reach is five meters.
    if (d > 5 && !this.windingUp) {
      const step = Math.min(d - 5, 3.5 * dt) / d;
      a.x += (tank.x - a.x) * step;
      a.z += (tank.z - a.z) * step;
    }
    if (t >= this.swingAt && d <= 5.01 && !this.windingUp) {
      this.emit('swing', a);
      // Method's Berserk modifiers. Use observed raw melee before the player's defenses.
      this.swingAt = t + this.c.enemySwingTime(a) / (this.berserk ? 2.5 : 1);
      if (!this.tankBot) this.c.enemySwingAtPlayer(a, spread(2578, 3142, 3292) + (this.berserk ? 500 : 0));
    }
    if (!this.windingUp && t >= this.pierceAt - 2) {
      this.windingUp = true;
      this.emit('pierce', true);
    }
    if (t >= this.pierceAt) {
      this.windingUp = false;
      this.pierceAt = t + spread(13.3, 14.6, 17);
      this.emit('pierce', false);
      // 198 of 307 attempts landed. Logged post-armor hits still meet shields.
      if (!this.tankBot && d <= 5.01 && Math.random() < 198 / 307) {
        this.review.pierces++;
        this.c.hurtPlayer(Math.round(spread(2413, 2660, 2929)), 'Dreadful Pierce', 'physical');
      }
    }
    if (t >= this.blightAt) {
      this.blightAt = t + spread(25.4, 25.5, 26);
      this.impact = t + spread(0.3, 0.7, 1.2);
      this.emit('blight', undefined);
    }
  }

  private poison(): void {
    const t = this.t;
    if (t >= this.impact) {
      this.impact = Infinity;
      this.review.blights++;
      const damage = this.tankBot ? spread(1537, 1730, 1922) : spread(1272, 1557, 1730);
      this.c.hurtPlayer(Math.round(damage), 'Ruinous Blight', 'magic');
      this.poisonUntil = t + spread(0.5, 3.3, 14);
      this.tickAt = t + 3;
    }
    if (this.poisonUntil <= 0) return;
    if (t >= this.tickAt && this.tickAt <= this.poisonUntil) {
      this.tickAt += 3;
      this.review.ticks++;
      const damage = this.tankBot ? spread(210, 237, 263) : spread(174, 213, 263);
      this.c.hurtPlayer(Math.round(damage), 'Ruinous Blight', 'magic');
      this.emit('tick', undefined);
    }
    if (t >= this.poisonUntil) {
      this.poisonUntil = 0;
      this.emit('cure', undefined);
    }
  }

  private choose(): void {
    // A tank can be picked. The logged target is a class, not a player ID.
    // Ours: a uniform draw among free players. Nobody can be in two cocoons.
    const roster = this.tankBot ? ['You', 'Tank'] : ['You'];
    for (let i = 1; roster.length < 10; i++) roster.push('Raider ' + i);
    const free = roster.filter(name => !this.cocoons.some(x => x.target === name));
    const name = this.role.job === 'kite' ? 'You' : free[Math.floor(Math.random() * free.length)];
    const you = name === 'You', tank = name === 'Tank';
    const k = this.khalith, a = this.boss;
    this.angle = tank ? Math.atan2(this.tankPoint.x - a.x, this.tankPoint.z - a.z) : Math.random() * Math.PI * 2;
    const point = you ? this.c.player : tank ? this.tankPoint : this.runner();
    // Ours: run along the safer tangent, not straight through her. The tank
    // circles within Arrax's reach. A runner can still start too close.
    const away = (point.x - k.x) * Math.cos(this.angle) - (point.z - k.z) * Math.sin(this.angle);
    this.turn = (away < 0 ? -1 : 1) * 5.2 / (tank ? 5 : 10);
    if (you) this.review.fixates++;
    this.fixate = { you, tank, name, point, end: this.t + 20 };
    this.emit('fixate', this.fixate);
  }

  private runner(): Point {
    const a = this.boss;
    const scale = Math.min(1, (DEN.radius - 11) / Math.max(1, dist(a.x, a.z)));
    return { x: a.x * scale + 10 * Math.sin(this.angle), z: a.z * scale + 10 * Math.cos(this.angle) };
  }

  private chase(dt: number): void {
    const t = this.t, k = this.khalith;
    // Roll once per window, independent of frame rate and HUD reads.
    if (this.role.job !== 'slow' && t >= this.nextSlowWindow) {
      this.raidGapAt = this.c.random() < GAP_CHANCE
        ? this.nextSlowWindow + this.c.random() * (SLOW_WINDOW - GAP_DURATION)
        : Infinity;
      this.nextSlowWindow += SLOW_WINDOW;
    }
    this.review.chaseTime += dt;
    const speed = this.speed;
    if (speed < 1) this.review.slowed += dt;
    if (!this.fixate) {
      if (t < this.fixateAt || (this.role.job === 'kite' && this.c.cocooned)) return;
      this.choose();
    }
    const f = this.fixate!;
    // No Khalith hits in the pack. Ours: during Enrage only, use an Arrax
    // swing as a proxy in reach with Method's 6x speed and +50 damage.
    if (this.enraged && f.you && gap(k, f.point) < 3 && t >= this.biteAt) {
      this.biteAt = t + 2 / 6;
      this.c.enemySwingAtPlayer(k, 3142 + 50);
      this.emit('swing', k);
    }
    if (this.gallowsAt !== null) {
      if (t >= this.gallowsAt) {
        const u = unit(this.nextId++, 'Coiled Gallows', 7600, 0.9, f.point);
        const cocoon = { unit: u, you: f.you, target: f.name, rate: u.health / Math.max(0.5, spread(0.5, 7.3, 15)) };
        this.cocoons.push(cocoon);
        this.c.targets.push(u);
        if (f.you) this.c.encase();
        this.emit('cocoon', cocoon);
        this.gallowsAt = null;
        this.fixate = null;
        this.fixateAt = t + spread(1.4, 1.8, 9.1);
      }
      return;
    }
    if (t >= f.end) {
      this.fixate = null;
      this.fixateAt = t + 1;
      return;
    }
    if (!f.you) {
      this.angle += dt * this.turn;
      if (f.tank) {
        this.tankPoint.x = this.boss.x + 5 * Math.sin(this.angle);
        this.tankPoint.z = this.boss.z + 5 * Math.cos(this.angle);
      } else f.point = this.runner();
    }
    const d = gap(k, f.point);
    k.facing = Math.atan2(f.point.x - k.x, f.point.z - k.z);
    // Ours: 1.6 m catch radius. A catch starts a
    // four-second cast, then Gallows follows its victim's position.
    const step = Math.min(d, CHASE_SPEED * speed * dt);
    if (d > 0) { k.x += (f.point.x - k.x) * step / d; k.z += (f.point.z - k.z) * step / d; }
    if (d - step <= 1.6) {
      if (f.you) this.review.caught++;
      this.gallowsAt = t + 4;
      this.emit('gallows', f);
    }
  }

  private rescue(dt: number): void {
    if (!this.cocoons.length) return;
    if (this.c.cocooned) this.review.trapped += dt;
    this.cocoons = this.cocoons.filter(x => {
      this.c.damageUnit(x.unit, x.rate * dt);
      if (x.unit.health > 0) return true;
      if (x.you) this.c.cocooned = false;
      this.c.targets = this.c.targets.filter(u => u !== x.unit);
      if (this.c.target === x.unit) this.c.target = this.boss.health > 0 ? this.boss : this.khalith;
      this.emit('free', x);
      return false;
    });
  }

  private finish(won: boolean): void {
    this.over = true;
    this.review.time = this.t;
    this.review.won = won;
    this.c.cocooned = false;
    this.emit('end', this.review);
  }
}
