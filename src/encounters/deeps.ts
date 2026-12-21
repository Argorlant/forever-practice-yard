// Original positioning drills. Sequence and distances from the guides in research/deeps.md.
// All schedules, HP, healing, damage, route and automatic handoffs are training parameters.
import type { Combat } from '../engine/combat';
import type { Hit, Unit } from '../engine/types';
import type { Assignment, JobList } from './jobs';
import type { Point } from './onyxia';
import { raidHealth } from './raid';

export const encounters = { chillhowl: 'Chillhowl', amethrax: 'Amethrax' };
export type DeepsId = keyof typeof encounters;
type Job = 'damage' | 'tank' | 'second' | 'focus';
export type Role = Assignment<Job, null>;
export function deepsJobs(id: DeepsId): JobList<Job, null> {
  const ice = id === 'chillhowl';
  return {
    choices: [
      { id: 'damage', name: 'Damage', for: 'damage', description: ice
        ? 'Spread out, dodge snowballs and run beyond 20 yd during the pull.'
        : 'Stay behind the boss and move clockwise after each crystal.' },
      { id: 'tank', name: 'First tank', for: 'tank', description: ice
        ? 'Take the first pair of slams. Swap by position and escape the smash.'
        : 'Take breakers 1 and 3 at the wall. Step behind for 2.' },
      { id: 'second', name: 'Second tank', for: 'tank', description: ice
        ? 'Stay behind until the second pair of slams. Take the gold spot.'
        : 'Take breaker 2 at the wall. Step behind for 1 and 3.' },
      { id: 'focus', name: ice ? 'Smash practice' : 'Breaker practice', for: 'either',
        description: ice ? 'Start at the pull. Run out past the red ring.' : 'Start at the first cone. Dodge all three.' },
    ],
    defaultFor: (_spec, _build, tank) => ({ job: tank ? 'tank' : 'damage', logs: null }),
    assign: job => ({ job, logs: null }),
  };
}

export interface DeepsReview {
  drill: DeepsId; job: Job; won: boolean; time: number; damage: number;
  attempts: number; mistakes: number; snowballs: number; crowded: number;
  ground: number; wounds: number; cause: string;
}

type Mechanic = 'Rime Slam' | 'Snowlder Toss' | 'Stalagmite Upheaval' | 'Furious Smash'
  | 'Geode Pulse' | 'Crystal Breaker' | 'Amethyst Attunement' | 'Amethyst Expulsion';
type Step = [at: number, name: Mechanic, warning: number, tank?: 1 | 2];
const iceSteps: Step[] = [
  [4, 'Rime Slam', 2, 1], [8, 'Snowlder Toss', 2], [12, 'Rime Slam', 2, 1],
  [17, 'Stalagmite Upheaval', 2], [21, 'Rime Slam', 2, 2], [25, 'Snowlder Toss', 2],
  [29, 'Rime Slam', 2, 2], [41, 'Furious Smash', 10],
];
const stoneSteps: Step[] = [
  [5, 'Geode Pulse', 2], [12, 'Geode Pulse', 2], [17, 'Amethyst Attunement', 3],
  [26, 'Crystal Breaker', 2.5, 1], [35, 'Crystal Breaker', 2.5, 2],
  [44, 'Crystal Breaker', 2.5, 1], [49, 'Amethyst Expulsion', 3],
];
export const yd = 0.9144;
export const smash = 20 * yd, storm = 35 * yd, splash = 5 * yd, cone = 12 * yd;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export interface Zone extends Point { r: number }
function position(a: number, radius: number): Point {
  return { x: Math.sin(a) * radius, z: Math.cos(a) * radius };
}
export class DeepsFight {
  readonly room = { radius: 38 };
  readonly boss: Unit;
  readonly bosses: Unit[];
  readonly startAt: Point;
  readonly ice: boolean;
  readonly tank: number;
  readonly steps: Step[];
  readonly period: number;
  readonly zones: Zone[] = [];
  readonly markers: Point[] = [];
  readonly allies: Point[] = [];
  review!: DeepsReview;
  t = 0;
  phase = 0;
  over = false;
  stacks = 0;
  woundUntil = 0;
  private index = 0;
  private offset = 0;
  private nextTick = 1;
  private dotTicks = 0;
  private route = 0;
  private nextSwing = 2;
  private healAt = 0;
  private impactSpeed = 0;
  private direction = 0;
  private locked = false;
  private target: Point;
  private active: 1 | 2 = 1;
  onImpact = (_name: Mechanic | 'Swing') => {};
  onEnd = (_result: DeepsReview) => {};

  constructor(private c: Combat, readonly id: DeepsId, readonly role: Role) {
    this.ice = id === 'chillhowl';
    this.steps = this.ice ? iceSteps : stoneSteps;
    this.period = this.ice ? 48 : 54;
    this.tank = role.job === 'tank' ? 1 : role.job === 'second' ? 2 : 0;
    const hp = this.ice ? 792000 : 891000;
    this.target = position(0, 28);
    this.boss = { id: this.ice ? 401 : 402, name: encounters[id], level: 63, armor: 3731,
      health: hp, maxHealth: hp, radius: 2.6, facing: 0, ...this.target, auras: new Map(), stayDead: true };
    this.bosses = [this.boss];
    this.startAt = !this.ice && role.job === 'focus' ? { x: -2.6, z: 32.6 }
      : position(0, this.tank === 1 ? 33 : this.tank === 2 ? 23 : role.job === 'focus' ? 22 : 14);
  }
  get obstacles() { return this.boss.health > 0 ? [{ x: this.boss.x, z: this.boss.z, r: 1.8 }] : []; }
  get next() { return this.steps[this.index]; }
  get left() { return Math.max(0, this.offset + this.next[0] - this.t); }
  get casting() { return !!this.phase && !this.over && this.left <= this.next[2] + 1e-7; }
  get pulling() { return this.casting && this.next[1] === 'Furious Smash'; }
  get yourTurn() { return this.tank === this.active; }
  get spot() {
    const d = this.yourTurn ? 4.8 : -5;
    return { x: this.boss.x + d * Math.sin(this.boss.facing), z: this.boss.z + d * Math.cos(this.boss.facing) };
  }
  get gap() { return distance(this.c.player, this.boss); }
  get danger() { return this.zones.some(z => distance(z, this.c.player) < z.r); }
  get front() {
    const b = this.boss, p = this.c.player;
    return this.gap <= cone && (p.x - b.x) * Math.sin(b.facing) + (p.z - b.z) * Math.cos(b.facing) >= this.gap * Math.cos(Math.PI / 4);
  }
  get correct() { return this.yourTurn ? this.front && this.gap <= 6 : !this.front; }
  get moving() { return distance(this.target, this.boss) > 0.01; }
  reset() {
    this.t = this.phase = this.index = this.offset = this.route = this.healAt = this.impactSpeed = 0;
    this.stacks = this.woundUntil = this.dotTicks = 0;
    this.over = this.locked = false;
    this.nextTick = 1;
    this.nextSwing = 2;
    this.active = 1;
    this.zones.length = this.markers.length = 0;
    this.target = position(0, 28);
    const b = this.boss, c = this.c;
    Object.assign(b, this.target, { health: b.maxHealth, facing: this.startAt.z < b.z ? Math.PI : 0 });
    b.auras.clear();
    this.placeAllies();
    c.cocooned = false;
    c.enemyAttacks.on = false;
    c.enemyAttacks.speed = 2;
    c.encounter = true;
    c.targets = [b];
    c.target = b;
    c.applyRaid('debuff');
    raidHealth(c, !!this.tank);
    this.review = { drill: this.id, job: this.role.job, won: false, time: 0, damage: 0,
      attempts: 0, mistakes: 0, snowballs: 0, crowded: 0, ground: 0, wounds: 0, cause: '' };
  }
  pull() {
    if (this.phase || this.over) return;
    this.phase = 1;
    this.boss.facing = 0;
    if (this.role.job === 'focus') {
      this.index = this.ice ? 7 : 3;
      this.offset = this.next[2] - this.next[0];
    }
    this.lockCast();
  }
  noteDamage(h: Hit) {
    if (this.phase && !this.over && h.target === this.boss) this.review.damage += Math.max(0, h.amount);
  }
  private placeAllies() {
    const b = this.boss;
    this.allies.length = 0;
    for (const x of [-1, 1]) {
      const d = position(b.facing + x * 0.57, -13);
      this.allies.push({ x: b.x + d.x, z: b.z + d.z });
    }
  }
  private lockCast() {
    if (!this.casting || this.locked) return;
    this.locked = true;
    const name = this.next[1], p = this.c.player;
    if (name === 'Snowlder Toss') this.markers.push({ x: p.x, z: p.z });
    if (name === 'Stalagmite Upheaval') this.markers.push(p, this.allies[this.route % 2]);
  }
  private displace(angle: number, amount: number) {
    const p = this.c.player;
    p.x += Math.sin(angle) * amount;
    p.z += Math.cos(angle) * amount;
    const ratio = Math.max(1, Math.hypot(p.x, p.z) / (this.room.radius - 1));
    p.x /= ratio; p.z /= ratio;
  }
  private hurt(n: number, name: string, physical = false) {
    if (this.c.player.health <= 0) return;
    this.c.hurtPlayer(n, name, physical ? 'physical' : 'magic');
    if (this.c.player.health <= 0) this.review.cause = name;
  }
  private moveBoss() {
    this.route++;
    this.target = position(-this.route * 2 * Math.PI / (this.ice ? 6 : 12), 28);
  }
  private resolve() {
    const [, name, , tank] = this.next, p = this.c.player, b = this.boss, r = this.review;
    this.onImpact(name);
    switch (name) {
      case 'Snowlder Toss':
        if (distance(p, this.markers[0]) <= splash) {
          r.snowballs++;
          this.hurt(2900, name);
          this.direction = Math.atan2(p.x - b.x, p.z - b.z); this.impactSpeed = 16;
        }
        break;
      case 'Stalagmite Upheaval':
        this.hurt(1450, name);
        if (this.allies.some(a => distance(a, p) < splash)) { r.crowded++; this.hurt(2300, name); }
        break;
      case 'Furious Smash':
        r.attempts++;
        if (this.gap <= smash) { r.mistakes++; this.hurt(8100, name); }
        this.zones.push({ x: b.x, z: b.z, r: smash });
        this.moveBoss();
        break;
      case 'Geode Pulse':
        this.hurt(1600, name);
        this.dotTicks = 5;
        break;
      case 'Amethyst Attunement':
      case 'Amethyst Expulsion':
        this.zones.push({ x: b.x, z: b.z, r: 8 * yd });
        this.moveBoss();
        break;
      case 'Crystal Breaker':
      case 'Rime Slam': {
        const breaker = name === 'Crystal Breaker';
        // Tanks trade places rather than requiring a taunt key in every spec.
        if (breaker || this.tank) {
          r.attempts++;
          if (!this.correct) r.mistakes++;
        }
        if (this.yourTurn && !this.correct) this.hurt(3600, 'Missed handoff');
        if ((breaker && this.front) || (!breaker && this.yourTurn && this.correct)) {
          if (breaker) {
            this.hurt(4600 * (1 + 0.5 * this.stacks), name, true);
            this.woundUntil = this.t + 15;
            this.direction = b.facing; this.impactSpeed = 30;
          } else this.hurt(3600 * (1 + 0.02 * this.stacks), name, true);
          this.stacks++;
          r.wounds = Math.max(r.wounds, this.stacks);
        }
        if (tank && (breaker || this.steps.slice(this.index + 1).find(step => step[3])?.[3] !== tank)) this.active = tank === 1 ? 2 : 1;
        break;
      }
    }
    this.markers.length = 0;
    this.locked = false;
    if (++this.index === this.steps.length) {
      this.index = 0;
      this.offset += this.period;
      this.active = 1;
    }
  }
  update(dt: number) {
    if (!this.phase || this.over || dt <= 0) return;
    const c = this.c, p = c.player, b = this.boss;
    this.t += dt;
    if (p.health <= 0) return this.finish(false);
    c.damageUnit(b, Math.min(b.health, 3300 * dt));
    if (b.health <= 0) return this.finish(true);
    if (this.moving) {
      const f = Math.min(1, dt * 6.4 / distance(b, this.target));
      b.x += f * (this.target.x - b.x); b.z += f * (this.target.z - b.z);
      b.facing = Math.atan2(b.x, b.z);
      this.placeAllies();
    }
    if (this.impactSpeed > 0) {
      this.displace(this.direction, this.impactSpeed * dt);
      this.impactSpeed = Math.max(0, this.impactSpeed - dt * 48);
    }
    if (!this.ice && this.t >= this.woundUntil) this.stacks = 0;
    this.lockCast();
    if (this.pulling && this.gap < storm && this.gap > 2.1)
      this.displace(Math.atan2(b.x - p.x, b.z - p.z), Math.min(this.gap - 2.1, dt * 2.25));
    const nameAtImpact = this.left < 1e-7 ? this.next[1] : null;
    if (nameAtImpact) this.resolve();
    if (this.danger) this.review.ground += dt;
    if (this.t + 1e-7 >= this.nextTick) {
      this.nextTick++;
      // Allow the first second to move out of a freshly dropped zone.
      if (this.danger && !['Furious Smash', 'Amethyst Attunement', 'Amethyst Expulsion'].includes(nameAtImpact ?? '')) this.hurt(1900, this.ice ? 'Frozen ground' : 'Unstable Amethyst');
      if (this.pulling && this.gap <= storm) this.hurt(420, 'Blizzard');
      if (this.dotTicks > 0 && nameAtImpact !== 'Geode Pulse') {
        this.dotTicks--;
        this.hurt(280, 'Geode Pulse');
      }
    }
    if (this.t >= this.nextSwing && !this.casting && !this.moving) {
      this.nextSwing = this.t + c.enemySwingTime(b);
      if (this.yourTurn && this.gap <= 6) {
        c.enemySwingAtPlayer(b, 2450);
        if (p.health <= 0 && !this.review.cause) this.review.cause = 'Melee';
      } else this.onImpact('Swing');
    }
    if (p.health <= 0) return this.finish(false);
    if (this.t >= this.healAt && p.health < p.maxHealth - 150) {
      c.healPlayer(Math.min(p.maxHealth - p.health, Math.round(p.maxHealth * 0.22)));
      this.healAt = this.t + 1.6;
    }
  }
  private finish(won: boolean) {
    this.over = true;
    this.review.won = won;
    this.review.time = this.t;
    this.onEnd(this.review);
  }
}
