// First-kill clocks, with the hits as the December hotfixes left them, see research/deeps.md. Ours: paths, warning
// lengths, positional handoffs, target selection and healing.
import { reference, type Reference } from './deeps-logs';
import type { Combat } from '../engine/combat';
import type { Hit, Unit } from '../engine/types';
import type { Assignment, JobList } from './jobs';
import type { Point } from './onyxia';
import { raidHealth } from './raid';

export const encounters = { chillhowl: 'Chillhowl', amethrax: 'Amethrax' };
export type DeepsId = keyof typeof encounters;
type Job = 'damage' | 'tank' | 'second' | 'focus';
export type Role = Assignment<Job, Reference>;
export function deepsJobs(id: DeepsId): JobList<Job, Reference> {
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
    defaultFor: (spec, build, tank) => ({ job: tank ? 'tank' : 'damage', logs: reference(id, spec, build, tank) }),
    assign: (job, usual) => ({ job, logs: usual.logs }),
  };
}

export interface DeepsReview extends Role {
  drill: DeepsId; won: boolean; time: number; damage: number;
  attempts: number; mistakes: number; snowballs: number; crowded: number;
  ground: number; wounds: number; cause: string;
}

type Mechanic = 'Rime Slam' | 'Snowlder Toss' | 'Stalagmite Upheaval' | 'Furious Smash'
  | 'Geode Pulse' | 'Crystal Breaker' | 'Amethyst Attunement' | 'Amethyst Expulsion';
type Step = [at: number, name: Mechanic, warning: number, tank?: 1 | 2];
// The pull has just one pair. After Smash two pairs straddle the slams.
// Keep the storm on its own clock as the fourth slam can fall inside it.
const iceSteps: Step[] = [
  [9.5, 'Rime Slam', 1, 1], [11.3, 'Stalagmite Upheaval', 1.5],
  [15.9, 'Snowlder Toss', 1.5], [17.5, 'Snowlder Toss', 1.5],
  [19.2, 'Rime Slam', 1, 1], [21.5, 'Stalagmite Upheaval', 1.5],
  [28.9, 'Rime Slam', 1, 2], [30.4, 'Stalagmite Upheaval', 1.5],
  [46.4, 'Rime Slam', 1, 2], [47.6, 'Stalagmite Upheaval', 1.2], [48.5, 'Furious Smash', 1],
];
const afterSmash: Step[] = [
  [4, 'Snowlder Toss', 1.5], [5.5, 'Snowlder Toss', 1.5],
  [9.5, 'Rime Slam', 1, 1], [11, 'Stalagmite Upheaval', 1.5],
  [19.2, 'Rime Slam', 1, 1], [20.7, 'Stalagmite Upheaval', 1.5],
  [25.8, 'Snowlder Toss', 1.5], [27.3, 'Snowlder Toss', 1.5],
  [29, 'Rime Slam', 1, 2], [30.5, 'Stalagmite Upheaval', 1.5],
  [49, 'Rime Slam', 1, 2], [50.2, 'Stalagmite Upheaval', 1.2], [51, 'Furious Smash', 1],
];
const stoneSteps: Step[] = [
  [7.8, 'Geode Pulse', 1.9], [19.9, 'Geode Pulse', 1.9], [33.3, 'Amethyst Attunement', 3],
  [41.3, 'Crystal Breaker', 2.5, 1], [51, 'Crystal Breaker', 2.5, 2],
  [60.8, 'Crystal Breaker', 2.5, 1], [63.7, 'Amethyst Expulsion', 3],
];
// The first two pulses are early. Later pairs follow Expulsion by 8.5 and 20.7 s.
const afterExpulsion: Step[] = [
  [11.5, 'Geode Pulse', 1.9], [23.7, 'Geode Pulse', 1.9], ...stoneSteps.slice(2),
];
export const yd = 0.9144;
export const smash = 20 * yd, storm = 35 * yd, splash = 5 * yd, cone = 12 * yd;
export const distance = (a: Point, b: Point) => {
  const dx = a.x - b.x, dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
};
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
  get steps() { return this.ice ? this.offset > 0 ? afterSmash : iceSteps
    : this.offset > 0 ? afterExpulsion : stoneSteps; }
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
  private dotAt = 0;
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
    this.period = this.ice ? 51 : 60.7;
    this.tank = role.job === 'tank' ? 1 : role.job === 'second' ? 2 : 0;
    const hp = this.ice ? 533456 : 685872;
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
  get smashIn() { return this.offset + this.steps[this.steps.length - 1][0] - this.t; }
  get pulling() { return this.ice && this.phase > 0 && !this.over && this.smashIn <= 11 + 1e-7; }
  private blizzardAt = 0;
  private snowdriftAt = 0;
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
    this.blizzardAt = 39.5;
    this.snowdriftAt = 0;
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
    this.review = { drill: this.id, ...this.role, won: false, time: 0, damage: 0,
      attempts: 0, mistakes: 0, snowballs: 0, crowded: 0, ground: 0, wounds: 0, cause: '' };
  }
  pull() {
    if (this.phase || this.over) return;
    this.phase = 1;
    this.boss.facing = 0;
    if (this.role.job === 'focus') {
      this.index = this.ice ? iceSteps.length - 1 : 3;
      this.offset = this.ice ? -37.5 : this.next[2] - this.next[0];
      if (this.ice) this.blizzardAt = 2;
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
    const ratio = Math.max(1, Math.sqrt(p.x * p.x + p.z * p.z) / (this.room.radius - 1));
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
          this.hurt(3535, name);
          this.direction = Math.atan2(p.x - b.x, p.z - b.z); this.impactSpeed = 16;
        }
        break;
      case 'Stalagmite Upheaval':
        // 898 landed hits across 347 casts. Ours: draw one of ten players.
        if (this.c.random() < 898 / 3470) this.hurt(1125, name);
        if (this.allies.some(a => distance(a, p) < splash)) { r.crowded++; this.hurt(1125, name); }
        break;
      case 'Furious Smash':
        r.attempts++;
        if (this.gap <= smash) { r.mistakes++; this.hurt(2404, name); }
        this.zones.push({ x: b.x, z: b.z, r: smash });
        this.snowdriftAt = this.t + 2;
        this.blizzardAt = this.t + this.period - 9;
        this.moveBoss();
        break;
      case 'Geode Pulse':
        this.hurt(905, name);
        this.dotAt = this.t + 1;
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
        // Do not ask a tank to run back into Smash for a late Slam.
        if (this.pulling) {
          if (this.yourTurn) this.hurt(2370, name, true);
          break;
        }
        if (breaker || this.tank) {
          r.attempts++;
          if (!this.correct) r.mistakes++;
        }
        if (this.yourTurn && !this.correct) this.hurt(breaker ? 3821 : 2370, 'Missed handoff');
        if ((breaker && this.front) || (!breaker && this.yourTurn && this.correct)) {
          if (breaker) {
            // 145 fresh and 49 repeat hits inside the observed 20 s debuff, all but one on tanks. Without a
            // tank's armor it lands harder: the one caster it caught took 80 % of the raw hit.
            const fresh = this.tank ? 3821 : 7443 * (1 - this.c.playerArmorReduction());
            this.hurt(Math.round(this.stacks > 0 ? fresh * 5010 / 3821 : fresh), name, true);
            this.woundUntil = this.t + 20;
            this.direction = b.facing; this.impactSpeed = 30;
            this.stacks++;
          } else this.hurt(2370, name, true);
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
      this.offset += this.ice && this.offset <= 0 ? 48.5 : this.period;
      this.active = 1;
    }
  }
  update(dt: number) {
    if (!this.phase || this.over || dt <= 0) return;
    const c = this.c, p = c.player, b = this.boss;
    this.t += dt;
    if (p.health <= 0) return this.finish(false);
    c.damageUnit(b, b.maxHealth / (this.ice ? 187.92 : 196.88) * dt);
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
    if (this.pulling && this.t + 1e-7 >= this.blizzardAt) {
      this.blizzardAt += 2;
      if (this.gap <= storm) this.hurt(467, 'Blizzard');
    }
    if (this.ice && this.danger && this.t >= this.snowdriftAt) {
      this.snowdriftAt = this.t + 2;
      this.hurt(1237, 'Snowdrift');
    }
    if (this.t + 1e-7 >= this.nextTick) {
      this.nextTick++;
      // Allow the first second to move out of a freshly dropped zone.
      if (!this.ice && this.danger && nameAtImpact === null) this.hurt(438, 'Unstable Amethyst');
    }
    if (this.dotTicks > 0 && this.t + 1e-7 >= this.dotAt) {
      this.dotAt++;
      this.dotTicks--;
      this.hurt(123, 'Geode Pulse');
    }
    if (this.t >= this.nextSwing && !this.casting && !this.pulling && !this.moving) {
      this.nextSwing = this.t + c.enemySwingTime(b);
      if (this.yourTurn && this.gap <= 6) {
        c.enemySwingAtPlayer(b, this.ice ? 2471 : 2701);
        // Bitter Cold applications line up with swings. The observed Slam
        // already includes their effect, so do not multiply it again.
        if (this.ice) this.review.wounds = Math.max(this.review.wounds, ++this.stacks);
        if (p.health <= 0 && !this.review.cause) this.review.cause = 'Melee';
      } else this.onImpact('Swing');
    }
    if (p.health <= 0) return this.finish(false);
    // Ours: steady raid healing, reduced in persistent hazards.
    if (p.health < p.maxHealth - 150 && this.t >= this.healAt) {
      c.healPlayer(this.danger ? 280 : this.tank ? 1650 : 720);
      this.healAt = this.t + 1.5;
    }
  }
  private finish(won: boolean) {
    this.over = true;
    this.review.won = won;
    this.review.time = this.t;
    this.onEnd(this.review);
  }
}
