// Solo raid exercises. Timing sources and simulation choices are in research/prison.md.
import type { Combat } from '../engine/combat';
import type { Unit, Hit } from '../engine/types';
import { unitSpeed } from '../engine/slows';
import type { JobList, Assignment } from './jobs';
import { reference, type Reference } from './deeps-logs';
import { raidHealth } from './raid';
import type { Point } from './onyxia';
import { distance, yd } from './deeps';
import type { SummitId, SummitJob } from './hyjal-jobs';

export const prisonNames = { ravus: 'Ravus and Darlissa', dellynar: "Del'lynar Songwood", sonya: 'Sonya Darkhallow', umbrinoth: 'Umbrinoth' };
export type PrisonId = keyof typeof prisonNames;
export function isPrison(id: string | null): id is PrisonId {
  return id !== null && Object.prototype.hasOwnProperty.call(prisonNames, id);
}
type Job = 'damage' | 'tank' | 'focus' | 'second' | 'cover' | 'doom' | 'chaos' | 'wave' | 'boss' | 'darlissa' | 'tankDarlissa';
export type Role = Assignment<Job | SummitJob, Reference>;
export function prisonJobs(id: PrisonId): JobList<Job | SummitJob, Reference> {
  if (id === 'umbrinoth') return {
    choices: [
      { id: 'damage', name: 'Boss and adds', for: 'damage', description: 'Share every slash in gold. Cleave the adds from each portal.' },
      { id: 'boss', name: 'Stay on Umbrinoth', for: 'damage', description: 'Share every slash in gold. Leave the adds to the others.' },
      { id: 'second', name: 'Alternate slashes', for: 'damage', description: 'Two teams, as one raid in fifteen did. Share odd slashes, leave the front for even ones.' },
      { id: 'tank', name: 'Tank', for: 'tank', description: 'Share each slash. Follow the new marker when the floor burns.' },
      { id: 'doom', name: 'Doom practice', for: 'either', description: 'Leave blue allies and stay clear for a dispel.' },
      { id: 'chaos', name: 'Chaos practice', for: 'either', description: 'Keep moving. Drop your Infernal far from the group.' },
      { id: 'wave', name: 'Portal practice', for: 'either', description: 'Start at 80%. Switch to the imps and avoid their blasts.' },
      { id: 'focus', name: 'Last 20%', for: 'either', description: 'All three portals at once and Cave In. Finish the boss.' },
    ],
    defaultFor: (spec, build, tank) => {
      const logs = reference(id, spec, build, tank);
      // Ours: under a tenth on the adds, the spec stays on him (Subtlety).
      const adds = logs.values.slice(1).reduce((n, v) => n + v, 0);
      return { job: tank ? 'tank' : adds < 10 ? 'boss' : 'damage', logs };
    },
    assign: (job, usual) => ({ job, logs: usual.logs }),
  };
  const duo = id === 'ravus', orb = id === 'dellynar';
  return {
    choices: [
      { id: 'damage', name: duo ? 'Ravus side' : orb ? 'Orb team 1' : 'Damage', for: 'damage', description: duo
        ? 'Drop marks away from allies. Free the gold raider at 50%.' : orb
        ? 'Stand in gold for odd orbs. Dodge even orbs.' : 'Bait barrages while she hides, take cover from the beams and switch to the Avatar.' },
      { id: 'tank', name: duo ? 'Tank Ravus' : orb ? 'First tank' : 'Tank', for: 'tank', description: duo
        ? 'Tank Ravus. Prepare for Ravish and help the gold raider.' : orb
        ? 'Hold the gold endpoint for odd orbs. Trade on even orbs.' : 'Brace for each kick. Hide from the beams and pick up the Avatar.' },
      ...(duo ? [
        { id: 'darlissa' as const, name: 'Darlissa side', for: 'damage' as const, description: 'Attack Darlissa. Free her gold raider and drop marks away from allies.' },
        { id: 'tankDarlissa' as const, name: 'Tank Darlissa', for: 'tank' as const, description: 'Hold Darlissa. Defend for Ravish and free her gold raider.' },
      ] : []),
      ...(orb ? [{ id: 'second' as const, name: 'Orb team 2', for: 'either' as const,
        description: 'Avoid the first orb. Stand in gold for even orbs.' }] : []),
      { id: 'focus', name: duo ? 'Charm practice' : orb ? 'Orb practice' : 'Avatar practice', for: 'either', description: duo
        ? 'Select the gold raider. Slow and damage them to 50%.' : orb
        ? 'Intercept the first orb in gold. Get clear for the second.' : 'Start at 20%. Switch targets and stack on the Avatar.' },
      ...(id === 'sonya' ? [{ id: 'cover' as const, name: 'Raven practice', for: 'either' as const,
        description: 'Move into gold behind a pillar until both beams break.' }] : []),
    ],
    defaultFor: (spec, build, tank) => {
      const logs = reference(id, spec, build, tank);
      // Ours: send each spec to its larger whole-fight share.
      const right = duo && logs.values[1] > logs.values[0];
      return { job: tank ? right ? 'tankDarlissa' : 'tank' : right ? 'darlissa' : 'damage', logs };
    },
    assign: (job, usual) => ({ job, logs: usual.logs }),
  };
}
/** A fight that writes its own review: rows of label, value and a tip for a mistake. */
export interface ReviewScript { title: string; labels: string[]; task: string; rows: [string, string, string | null][]; notes: string[] }
export interface PrisonReview extends Role {
  prison: PrisonId | SummitId; script?: ReviewScript; share: number[]; won: boolean; time: number; damage: number; cause: string;
  legion?: { marks: number; cleared: number; waves: number; kills: number; enraged: boolean };
  good: number; attempts: number; misses: number; ground: number; burst: number;
}
export type Shape = 'sun' | 'moon' | 'raider' | 'clock' | 'wing' | 'avatar' | 'forge' | 'spark' | 'guard' | 'hound';
/** What draws it: a shape of this wing, or a sculpted figure of Hyjal Summit by name. */
export interface Figure { unit: Unit; shape: Shape; figure?: string }
export type Sign = 'ring' | 'field' | 'beam' | 'ball' | 'friend' | 'image' | 'beacon' | 'arrow' | 'infernal' | 'slash' | 'portal' | 'rain' | 'cone' | 'wall';
export interface Cue extends Point { sign: Sign; r: number; color: number; end?: Point; arc?: number }
interface Zone extends Point { r: number; until: number; starts?: number }
const gold = 0xffce43, danger = 0xff4b40, blue = 0x56e8ff, purple = 0xbe55ff, green = 0x68ffab;
const pos = (x: number, z: number): Point => ({ x, z });
const copy = (p: Point) => pos(p.x, p.z);
const time = (seconds: number) => Math.max(0, seconds).toFixed(1) + 's';
function lerp(a: Point, b: Point, k: number) { return pos(a.x + k * (b.x - a.x), a.z + k * (b.z - a.z)); }
export function segmentGap(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const ratio = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1);
  return distance(p, lerp(a, b, Math.max(0, Math.min(1, ratio))));
}
export function enemy(id: number, name: string, hp: number, radius = 2.3): Unit {
  return { id, name, level: 63, armor: 3731, health: hp, maxHealth: hp, radius,
    x: 0, z: 0, facing: 0, auras: new Map(), stayDead: true };
}

export abstract class PrisonFight {
  readonly room = { radius: 38 };
  readonly bosses: Unit[];
  readonly figures: Figure[] = [];
  readonly pillars: (Point & { r: number })[] = [];
  readonly cues: Cue[] = [];
  readonly pools: Zone[] = [];
  readonly tank: boolean;
  startAt = pos(0, -15);
  t = 0;
  phase = 0;
  over = false;
  title = '';
  detail = '';
  danger = false;
  review!: PrisonReview;
  private nextHeal = 0;
  private poolTick = 0;
  /** What standing in this fight's ground effect does. */
  protected pool = { name: 'Wicked Discharge', hit: 651, every: 1 };
  /** Ours: a heal every 1.5 s. A healer cannot keep up with a player camping a pool. */
  protected heals = { damage: 950, tank: 1900, pool: 200 };
  onEnd = (_r: PrisonReview) => {};
  onImpact = (_p: Point, _r: number, _color: number) => {};
  protected constructor(protected c: Combat, readonly id: PrisonId | SummitId, readonly role: Role, readonly boss: Unit, private shape: Shape) {
    this.tank = role.job === 'tank' || role.job === 'tankDarlissa';
    this.bosses = [boss];
    if (this.tank) this.startAt = pos(0, -5);
  }
  get obstacles() {
    return [...this.pillars, ...this.bosses.filter(b => b.health > 0).map(b => ({ x: b.x, z: b.z, r: 1.65 }))];
  }
  get assignedBoss() { return this.boss; }
  protected get player() { return this.c.player; }
  protected add(unit: Unit, shape: Shape) {
    this.figures.push({ unit, shape });
    this.c.targets.push(unit);
  }
  protected remove(unit: Unit) {
    this.figures.splice(this.figures.findIndex(a => a.unit === unit), 1);
    this.c.targets = this.c.targets.filter(u => u !== unit);
    if (this.c.target === unit) { this.c.stopAutoAttack(); this.c.target = this.assignedBoss; }
    unit.health = 0;
  }
  protected cue(sign: Sign, p: Point, r: number, color: number, end?: Point) {
    this.cues.push({ sign, ...copy(p), r, color, end });
  }
  protected hurt(n: number, source: string, physical = false) {
    if (this.player.health <= 0) return;
    this.c.hurtPlayer(Math.round(n), source, physical ? 'physical' : 'magic');
    if (this.player.health <= 0) this.review.cause = source;
  }
  /** The fight is won. */
  protected get beaten() { return this.boss.health <= 0; }
  protected abstract setup(): void;
  protected abstract tick(dt: number): void;
  protected abstract draw(): void;
  protected begin() {}
  reset() {
    const c = this.c;
    this.t = this.phase = this.nextHeal = this.poolTick = 0;
    this.over = false;
    this.pools.length = this.cues.length = this.figures.length = 0;
    c.targets = [];
    c.cocooned = c.enemyAttacks.on = false;
    c.encounter = true;
    c.enemyAttacks.speed = 2;
    for (const b of this.bosses) {
      b.auras.clear();
      b.health = b.maxHealth;
      b.incomingScale = 1;
      b.facing = this.tank ? Math.PI : 0;
    }
    this.add(this.boss, this.shape);
    c.target = this.assignedBoss;
    this.review = { prison: this.id, ...this.role, share: (this.role.logs?.values ?? []).map(() => 0), won: false, time: 0, cause: '', damage: 0,
      good: 0, attempts: 0, misses: 0, ground: 0, burst: 0 };
    this.setup();
    c.applyRaid('debuff');
    raidHealth(c, this.tank);
    this.refresh();
  }
  pull() {
    if (this.phase || this.over) return;
    this.phase = 1;
    this.begin();
    this.refresh();
  }
  noteDamage(h: Hit) {
    if (!this.phase || this.over || h.amount <= 0) return;
    this.review.damage += h.amount;
    const index = this.column(h.target);
    if (index >= 0 && index < this.review.share.length) this.review.share[index] += h.amount;
  }
  protected column(u: Unit): number {
    return u === this.boss ? 0 : 1;
  }
  protected get standingInPool() {
    return this.pools.some(p => this.t >= (p.starts ?? 0) && distance(p, this.player) <= p.r);
  }
  /** Where healers cannot keep up. */
  protected get soaked() { return this.standingInPool; }
  /** Out of the healers' reach: inside a cocoon. */
  protected get unreachable() { return this.c.cocooned; }
  private refresh() {
    this.cues.length = 0;
    this.detail = '';
    this.danger = false;
    this.draw();
    if (!this.phase) {
      this.title = 'Practice · Attack or use PULL 10';
      this.detail = '';
      this.danger = false;
    }
    for (const p of this.pools) this.cue('field', p, p.r, purple);
    if (this.standingInPool) {
      this.detail = 'Leave the purple pool!';
      this.danger = true;
    }
  }
  update(dt: number) {
    if (!this.phase || this.over || dt <= 0) return;
    this.t += dt;
    if (this.player.health <= 0) return this.finish(false);
    if (this.beaten) return this.finish(true);
    for (let i = this.pools.length - 1; i >= 0; i--) if (this.pools[i].until <= this.t) this.pools.splice(i, 1);
    this.tick(dt);
    if (this.over) return;
    if (this.player.health <= 0) return this.finish(false);
    if (this.beaten) return this.finish(true);
    if (this.standingInPool) {
      this.review.ground += dt;
      if (this.t >= this.poolTick) {
        this.poolTick = this.t + this.pool.every;
        this.hurt(this.pool.hit, this.pool.name);
      }
    }
    const p = this.player;
    if (p.health <= 0) return this.finish(false);
    if (!this.unreachable && this.t >= this.nextHeal && p.health < p.maxHealth - 100) {
      this.c.healPlayer(this.soaked ? this.heals.pool : this.tank ? this.heals.tank : this.heals.damage);
      this.nextHeal = this.t + 1.5;
    }
    this.refresh();
  }
  protected finish(won: boolean) {
    this.c.cocooned = false;
    this.over = true;
    this.review.time = this.t;
    this.review.won = won;
    if (!won && !this.review.cause) this.review.cause = 'Melee';
    this.onEnd(this.review);
  }
}

export class BondFight extends PrisonFight {
  readonly other = enemy(602, 'Darlissa', 582991);
  readonly allies = [pos(-15, -4), pos(15, -4)];
  readonly charmed = new Map<Unit, Unit>();
  private bang = 0;
  readonly nova = [0, 0];
  private swing = 0;
  get assignedBoss() { return this.role.job === 'darlissa' || this.role.job === 'tankDarlissa' ? this.other : this.boss; }
  protected column(u: Unit) { return u === this.boss ? 0 : u === this.other ? 1 : 2; }
  private charm = 0;
  private ravish = 0;
  private nextId = 620;
  constructor(c: Combat, role: Role) {
    super(c, 'ravus', role, enemy(601, 'Ravus', 582991), 'sun');
    this.boss.x = -15;
    this.other.x = 15;
    this.startAt = pos(this.assignedBoss.x, this.tank ? -5 : -15);
    this.bosses.push(this.other);
    this.boss.healthPartner = this.other;
    this.other.healthPartner = this.boss;
  }
  protected setup() {
    this.charmed.clear();
    this.add(this.other, 'moon');
    this.nextId = 620;
    this.bang = 15.8 + 6;
    this.nova[0] = 20.6;
    this.nova[1] = 21.3;
    this.charm = 25.5;
    this.ravish = this.assignedBoss === this.boss ? 13.3 : 14.2;
    this.swing = 2;
    if (this.role.job === 'focus') this.startAt = pos(-9, -28);
  }
  protected begin() {
    if (this.role.job === 'focus') { this.charm = 0; this.summon(); }
  }
  private summon() {
    this.charm += 40.2;
    for (const b of this.bosses) {
      const ally = enemy(this.nextId++, b === this.boss ? 'Ravus Reverer' : 'Darlissa Devotee', 6000, 0.83);
      Object.assign(ally, pos(b.x * 0.57, -24), { slowable: true, level: 60, armor: 500 });
      this.add(ally, 'raider');
      this.charmed.set(ally, b);
    }
  }
  private get isolated() { return this.allies.every(a => distance(a, this.player) >= 15 * yd); }
  protected tick(dt: number) {
    this.c.damageUnit(this.boss, dt * this.boss.maxHealth / 216.6);
    if (this.t >= this.charm) this.summon();
    for (const [a, b] of this.charmed) {
      const ours = b === this.assignedBoss;
      // Ours: the other side reaches half in the logged 12.5 s. Leave
      // a little work on this side so a slow or a few hits can save it.
      this.c.damageUnit(a, (ours ? 155 : 3000 / 12.5) * dt);
      const saved = a.health <= a.maxHealth / 2;
      const gap = distance(a, b);
      if (saved || gap <= 15 * yd) {
        if (ours) {
          this.review.attempts++;
          if (saved) this.review.good++;
        }
        if (!saved) this.hurt(3750, 'Heartbreak');
        this.onImpact(a, 2, saved ? green : danger);
        this.charmed.delete(a);
        this.remove(a);
      } else Object.assign(a, lerp(a, b, Math.min(1, dt * 0.83 * unitSpeed(this.c, a) / gap)));
    }
    if (this.t >= this.bang) {
      this.bang += 30.4;
      if (!this.isolated) this.review.misses++;
      // Ours: represent hitting a nearby ally with a second logged hit.
      this.hurt(this.isolated ? 1823 : 3646, 'Out With a Bang');
      this.onImpact(this.player, 15 * yd, danger);
      this.pools.push({ ...copy(this.player), r: 3.4, until: Infinity });
      // The second simultaneous mark is carried to the opposite wall.
      this.pools.push({ x: -this.assignedBoss.x, z: 22, r: 3.4, until: Infinity });
    }
    for (let i = 0; i < this.bosses.length; i++) {
      if (this.t + 1e-7 < this.nova[i]) continue;
      this.nova[i] += 20.5;
      const b = this.bosses[i];
      this.onImpact(b, 30 * yd, purple);
      if (distance(b, this.player) <= 30 * yd) this.hurt(985, 'Passion Nova');
    }
    if (this.t >= this.ravish) {
      this.ravish += 13.4;
      if (this.tank) this.hurt(2623, 'Ravish', true);
    }
    if (this.tank && this.t >= this.swing && distance(this.player, this.assignedBoss) <= 6) {
      this.swing = this.t + this.c.enemySwingTime(this.assignedBoss);
      this.c.enemySwingAtPlayer(this.assignedBoss, this.assignedBoss === this.boss ? 1909 : 1887);
    }
  }
  protected draw() {
    for (const a of this.allies) this.cue('friend', a, 0.65, blue);
    this.cue('beam', this.boss, 0.055, gold, this.other);
    const raider = [...this.charmed.keys()].find(a => this.charmed.get(a) === this.assignedBoss);
    if (raider) {
      this.cue('arrow', raider, 1.5, gold);
      this.cue('ring', this.assignedBoss, 15 * yd, danger);
      this.cue('beam', raider, 0.09, danger, this.assignedBoss);
    }
    this.title = raider ? 'Free gold raider · ' + Math.ceil(raider.health / 60) + '% → 50%' : this.assignedBoss.name + ' · Charm ' + time(this.charm - this.t);
    const nova = Math.min(this.nova[0], this.nova[1]);
    this.detail = 'Nova ' + time(nova - this.t);
    if (this.tank && this.ravish - this.t < 3) this.detail = 'Defend · Ravish ' + time(this.ravish - this.t);
    if (nova - this.t <= 2) {
      for (const b of this.bosses) this.cue('ring', b, 30 * yd, purple);
      if (this.bosses.every(b => distance(b, this.player) < 30 * yd)) {
        this.detail = 'Double Nova! Move to one side';
        this.danger = true;
      }
    }
    if (this.bang - this.t <= 6 + 1e-7) {
      this.cue('ring', this.player, 15 * yd, this.isolated ? green : danger);
      this.detail = (this.isolated ? 'Clear · Drop mark ' : 'Run out! Mark ') + time(this.bang - this.t);
      this.danger = !this.isolated;
    }
  }
}


// Inexorable Advance, from where the logs place its casts: the boss and the four
// images stand in a row, 21.8 yd apart, and cross the room in four blasts. They
// start at the wall and stop one lane past the middle. Any of the four ways.
const lane = 21.8 * yd;
const sweep = [0, 5.2, 7.7, 10.3];
const ways = [pos(-1, 0), pos(1, 0), pos(0, -1), pos(0, 1)];

export class OrbFight extends PrisonFight {
  images: Point[] = [];
  /** The next row to blow up, from the warning on. */
  blast: Point[] = [];
  private way = ways[0];
  private row = 0;
  private nextOrb = 0;
  private advance = 0;
  private rune = 0;
  private tickAt = 0;
  private freezeUntil = 0;
  private index = 0;
  private endpoint?: Point;
  private crossed = false;
  private swing = 0;
  protected pool = { name: 'Overflowing Mana', hit: 663, every: 0.5 };
  protected heals = { damage: 700, tank: 1700, pool: 200 };
  vulnerableUntil = 0;
  /** Time Stop ends it, not his last health. */
  protected get beaten() { return false; }
  constructor(c: Combat, role: Role) {
    super(c, 'dellynar', role, enemy(603, prisonNames.dellynar, 666820), 'clock');
  }
  protected setup() {
    Object.assign(this.boss, pos(0, 7));
    // Ours, until the first sweep: clear of the gaps you will want then.
    this.images = [pos(-20, 20), pos(20, 20), pos(-20, -14), pos(20, -14)];
    this.blast = [];
    this.row = 0;
    // Orb practice: straight to the first cast.
    this.nextOrb = this.role.job === 'focus' ? 3.5 : 22.9;
    this.advance = 47.4;
    this.rune = 26.6;
    this.tickAt = 1;
    this.swing = 2;
    this.freezeUntil = this.vulnerableUntil = this.index = 0;
    this.endpoint = undefined;
    this.crossed = false;
    this.startAt = this.tank ? this.spot : this.role.job === 'focus' ? pos(-4, -6) : pos(0, -11);
  }
  get mine() { return this.index % 2 === (this.role.job === 'second' ? 1 : 0); }
  get spot() { return pos(this.boss.x, this.boss.z - (this.tank ? 5.8 : 4.4)); }
  private get aim() { return pos(this.boss.x, this.boss.z - (this.tank ? 5.8 : 10.5)); }
  private get allies() { return [-1, 1].map(s => pos(this.boss.x + s * 6, this.boss.z - 9)); }
  private get projectile() {
    return lerp(this.boss, this.endpoint ?? this.aim, Math.max(0, Math.min(1, (this.t - this.nextOrb) / 1.6)));
  }
  /** The five of a row, the boss first. */
  private line(row: number): Point[] {
    const a = (row - 2) * lane, w = this.way;
    return [0, -1, 1, -2, 2].map(i => pos(w.x * a + w.z * i * lane, w.z * a + w.x * i * lane));
  }
  private resolveOrb() {
    const correct = this.mine === this.crossed;
    this.review.attempts++;
    if (correct) this.review.good++;
    if (this.crossed) {
      // A second orb within 30 s: 5,478 to 6,224 in the four logged, six times the first.
      this.hurt(this.vulnerableUntil > this.t ? 5556 : 926, 'Arcane Orb');
      this.vulnerableUntil = this.t + 30;
    }
    // Four soakers leave one charge for everyone. Without you there are three: two charges.
    this.hurt(this.mine && !this.crossed ? 2679 : 1340, 'Arcane Eruption');
    this.onImpact(this.endpoint!, 12, correct ? blue : danger);
    this.endpoint = undefined;
    this.crossed = false;
    this.index++;
    this.nextOrb += this.index % 2 ? 21.9 : 38.8;
  }
  private blow() {
    const hit = this.blast.some(p => distance(this.player, p) <= 10 * yd);
    if (hit) {
      this.review.misses++;
      this.hurt(3080, 'Inexorable Advance');
    }
    for (const p of this.blast) {
      this.onImpact(p, 10 * yd, purple);
      // The mana it leaves first ticked 1.2 s after a blast. Lasts 6 s (guide).
      if (distance(p, pos(0, 0)) < this.room.radius) this.pools.push({ ...copy(p), r: 4.5, starts: this.t + 1.2, until: this.t + 6 });
    }
    Object.assign(this.boss, this.blast[0]);
    this.images = this.blast.slice(1);
    this.row++;
    if (this.row < sweep.length) {
      this.advance += sweep[this.row] - sweep[this.row - 1];
      this.blast = this.line(this.row);
    } else {
      this.advance += 60.8 - sweep[sweep.length - 1];
      this.row = 0;
      this.blast = [];
    }
  }
  protected tick(dt: number) {
    if (this.phase === 2) {
      if (this.t >= this.freezeUntil) this.finish(true);
      return;
    }
    // Time Stop came at 215.6 s once every kill is scaled to today's health.
    this.c.damageUnit(this.boss, 0.9 * this.boss.maxHealth / 215.6 * dt);
    if (this.boss.health <= 0.1 * this.boss.maxHealth) {
      this.boss.incomingScale = 0;
      this.phase = 2;
      this.freezeUntil = this.t + 12;
      this.pools.length = this.blast.length = 0;
      this.c.encase('Time Stop');
      return;
    }
    if (this.t >= this.nextOrb) {
      if (!this.endpoint) this.endpoint = this.tank && this.mine ? copy(this.player) : this.aim;
      if (distance(this.player, this.projectile) <= 1.65 && (!this.tank || !this.mine || distance(this.player, this.spot) <= 1.7))
        this.crossed = true;
      if (this.t >= this.nextOrb + 1.6) this.resolveOrb();
    }
    if (this.t >= this.advance - 4 && !this.blast.length) {
      this.way = ways[Math.min(ways.length - 1, Math.floor(this.c.random() * ways.length))];
      this.blast = this.line(0);
    }
    if (this.t >= this.advance) this.blow();
    if (this.t >= this.rune + 12) this.rune += 60;
    if (this.t >= this.tickAt) {
      if (this.tickAt % 2 === 0 && this.images.some(p => distance(p, this.player) <= 8 * yd)) this.hurt(1245, 'Arcane Cascade');
      if (this.t >= this.rune && this.allies.some(a => distance(a, this.player) < 5 * yd)) this.hurt(403, 'Runic Tempest');
      this.tickAt++;
    }
    if (this.tank && this.mine && this.t >= this.swing && distance(this.player, this.boss) <= 7) {
      this.swing = this.t + this.c.enemySwingTime(this.boss);
      this.c.enemySwingAtPlayer(this.boss, 2484);
    }
  }
  protected draw() {
    if (this.phase === 2) {
      this.title = 'Time Stop · ' + time(this.freezeUntil - this.t);
      this.detail = 'Portal opening';
      this.cue('ball', this.boss, 3.2, purple);
      this.cue('ring', this.boss, 6, blue);
      return;
    }
    for (const a of this.images) {
      this.cue('image', a, 1, blue);
      this.cue('ring', a, 8 * yd, blue);
    }
    for (const a of this.allies) this.cue('friend', a, 0.6, blue);
    const left = this.nextOrb - this.t;
    this.title = 'Orb ' + (this.index + 1) + ' · ' + (left > 0 ? time(left) : 'In flight');
    this.detail = this.mine ? 'Your turn · Stand in gold' : 'Other team · Avoid the line';
    if (this.vulnerableUntil > this.t) this.detail = 'Avoid orb · Vulnerable ' + time(this.vulnerableUntil - this.t);
    if (left <= 9 || this.tank) {
      const end = this.endpoint ?? this.aim;
      this.cue('beam', this.boss, 0.16, this.mine ? gold : danger, end);
      if (this.mine) this.cue('arrow', this.spot, 1.65, gold);
      if (this.endpoint) this.cue('ball', this.projectile, 1.24, blue);
      this.danger = left <= 3.5 && !this.crossed && (this.mine ? distance(this.player, this.spot) > 1.65 :
        segmentGap(this.player, this.boss, end) < 1.65);
    } else if (this.mine) this.detail = 'Get ready for your turn';
    if (this.t >= this.rune) {
      this.cue('ring', this.player, 5 * yd, purple);
      this.title += ' · Spread 5 yd';
    }
    if (this.images.some(a => distance(this.player, a) <= 8 * yd)) {
      this.detail = 'Leave blue circles!';
      this.danger = true;
    }
    if (this.blast.length) {
      for (const a of this.blast) this.cue('field', a, 10 * yd, danger);
      this.title = 'Inexorable Advance ' + (this.row + 1) + ' / 4 · ' + time(this.advance - this.t);
      this.danger = this.blast.some(a => distance(this.player, a) <= 10 * yd);
      this.detail = this.danger ? 'Leave the red circles!' : 'Safe between the lanes';
    }
  }
}


// Sonya's clock hangs from Enveloping Shadows: seconds after each one, within a second of each other
// in the 17 kills. Marks are when the beams open, 3 s after an effigy picks someone.
const round = 64.4;
const inRound = { barrages: [7.3, 13.3, 19.4], marks: [36.7, 62.2], kicks: [38.1, 59.3], fans: [44.1] };
/** Once the Avatar comes: the first of each, then its own beat. */
const afterAvatar = { marks: [9.6, 25.8], kicks: [10.3, 21], fans: [16.8, 30.3] };
const hidden = 22, stare = 10;

export class RavenFight extends PrisonFight {
  readonly effigies = [pos(-3, 12), pos(3, 12)];
  readonly cover = [pos(-9.6, -9.6), pos(9.6, -9.6)];
  avatar?: Unit;
  private marks: number[] = [];
  private fans: number[] = [];
  private kicks: number[] = [];
  private barrages: number[] = [];
  private shadow = 0;
  private gone = false;
  private hideUntil = 0;
  private strike = 0;
  private windows = 0;
  private tickAt = 0;
  private swing = 0;
  private bleed = 0;
  private wound = 0;
  private avatarAt = 0;
  private volley = 0;
  private load = 0;
  private bait?: Point;
  private blink?: Point;
  private home = pos(0, 0);
  private seen = false;
  protected pool = { name: 'Shadow Pool', hit: 469, every: 1 };
  protected heals = { damage: 950, tank: 2600, pool: 200 };
  constructor(c: Combat, role: Role) {
    super(c, 'sonya', role, enemy(604, prisonNames.sonya, 799954), 'wing');
    this.pillars.push(...[-8, 8].map(x => ({ x, z: -6, r: 2.15 })));
  }
  /** In the shadows she cannot be hit: she lost 2 % of her health in those 19 s, against 6 to 13 outside. */
  get inShadows() { return this.gone; }
  get obstacles() { return this.gone ? [...this.pillars] : super.obstacles; }
  private get mark() { return this.marks.length ? this.marks[0] : Infinity; }
  private get fan() { return this.fans.length ? this.fans[0] : Infinity; }
  private get kick() { return this.kicks.length ? this.kicks[0] : Infinity; }
  private get barrage() { return this.barrages.length ? this.barrages[0] : Infinity; }
  /** One effigy looks for you in the first round, both from then on. */
  private get eyes() { return this.role.job === 'cover' || this.windows > 1 ? this.effigies : this.effigies.slice(0, 1); }
  protected setup() {
    this.avatar = this.bait = this.blink = undefined;
    Object.assign(this.boss, this.home);
    this.marks = this.role.job === 'cover' ? [4] : [];
    this.fans = [21.5];
    this.kicks = [16.2, 31.9];
    this.barrages = [];
    this.shadow = 45.2;
    this.gone = this.seen = false;
    this.tickAt = 1;
    this.swing = 2;
    this.hideUntil = this.windows = this.strike = this.bleed = this.wound = this.avatarAt = this.volley = this.load = 0;
  }
  protected begin() {
    if (this.role.job === 'focus') {
      this.boss.health = this.boss.maxHealth * 0.2;
      this.summon();
    }
  }
  private hide() {
    const c = this.c, at = this.shadow;
    this.gone = true;
    this.hideUntil = at + hidden;
    this.figures.splice(this.figures.findIndex(a => a.unit === this.boss), 1);
    c.targets = c.targets.filter(u => u !== this.boss);
    if (c.target === this.boss) { c.stopAutoAttack(); c.target = null; }
    this.barrages.push(...inRound.barrages.map(t => at + t));
    this.marks.push(...inRound.marks.map(t => at + t));
    this.kicks.push(...inRound.kicks.map(t => at + t));
    this.fans.push(...inRound.fans.map(t => at + t));
    this.shadow = at + round;
  }
  private appear() {
    this.gone = false;
    this.add(this.boss, 'wing');
    if (!this.c.target) this.c.target = this.boss;
  }
  private summon() {
    if (this.gone) this.appear();
    this.phase = 2;
    this.avatarAt = this.t;
    this.volley = this.t + 5;
    this.shadow = Infinity;
    this.barrages = [];
    this.bait = undefined;
    this.windows = 2;
    this.marks = [this.t + afterAvatar.marks[0]];
    this.kicks = [this.t + afterAvatar.kicks[0]];
    this.fans = [this.t + afterAvatar.fans[0]];
    this.boss.incomingScale = 0.01;
    this.avatar = enemy(605, 'Avatar of Vengeance', 228624);
    Object.assign(this.avatar, pos(5, -8));
    this.add(this.avatar, 'avatar');
    this.onImpact(this.avatar, 6, purple);
  }
  blocked(from: Point) { return this.pillars.some(p => segmentGap(p, from, this.player) < p.r); }
  private push(from: Point, length: number) {
    const p = this.player, gap = distance(p, from);
    const dx = gap > 0.01 ? (p.x - from.x) / gap : 0, dz = gap > 0.01 ? (p.z - from.z) / gap : -1;
    for (let i = 0; i < length; i += 0.25) {
      const next = pos(p.x + dx * 0.25, p.z + dz * 0.25);
      if (distance(next, this.home) > 36.5 || this.pillars.some(a => distance(a, next) < a.r + 0.5)) break;
      Object.assign(p, next);
    }
  }
  /** The raid's pace: the Avatar at 201.4 s, dead 58 s later, Sonya 44.8 s after that. */
  private raid(dt: number) {
    const hp = this.boss.maxHealth;
    if (this.avatar) this.c.damageUnit(this.avatar, this.avatar.maxHealth / 58 * dt);
    else if (this.phase === 3) this.c.damageUnit(this.boss, 0.2 * hp / 44.8 * dt);
    else if (this.gone) this.c.damageUnit(this.boss, 0.02 * hp / hidden * dt);
    else this.c.damageUnit(this.boss, 0.74 * hp / (201.4 - 3 * hidden) * dt);
  }
  /** Spheres each 2.5 s, one more every 6 s. Ours: eight raiders on the Avatar split them, two if you stand apart. */
  private spheres(a: Unit) {
    this.volley += 2.5;
    const flying = 1 + Math.floor((this.t - this.avatarAt - 5) / 6);
    this.load += flying / (distance(this.player, a) <= 5 ? 8 : 2);
    const hits = Math.floor(this.load);
    this.load -= hits;
    if (hits) this.hurt(hits * 421, 'Shadow Spheres');
    this.onImpact(a, 5, purple);
  }
  protected tick(dt: number) {
    this.raid(dt);
    if (this.phase === 1 && this.boss.health <= this.boss.maxHealth * 0.2) this.summon();
    if (this.avatar) {
      const a = this.avatar;
      if (a.health <= 0) {
        this.review.burst = this.t - this.avatarAt;
        this.remove(a);
        this.avatar = undefined;
        this.boss.incomingScale = 1;
        this.phase = 3;
        this.onImpact(this.boss, 10, green);
      } else if (this.t >= this.volley) this.spheres(a);
      // The longest logged Avatar lived 68.4 s. Ours: past 70 it wipes you.
      if (this.avatar && this.t - this.avatarAt >= 70) this.hurt(100000, 'Avatar overload');
    }
    if (this.t >= this.shadow) this.hide();
    if (this.gone && this.t >= this.hideUntil) this.appear();
    this.knives();
    this.shadows();
    if (this.tank) this.tanking();
    if (this.t >= this.tickAt) {
      if (this.tickAt % 3 === 0 && this.t < this.bleed) this.hurt(1246, 'Fan of Knives', true);
      if (this.tickAt % 2 === 0 && this.t < this.wound) this.hurt(1083, 'Shadow Strike');
      if (this.gone && this.t >= this.hideUntil - hidden + 1.7) this.hurt(141, 'Deepening Shadows');
      if (this.t >= this.mark && this.eyes.some(a => !this.blocked(a))) {
        this.hurt(1665, 'Mark of the Raven');
        this.seen = true;
      }
      this.tickAt++;
    }
    if (this.t >= this.mark + stare) {
      this.review.attempts++;
      if (!this.seen) this.review.good++;
      this.seen = false;
      const last = this.marks.shift()!;
      this.windows++;
      if (this.phase > 1) this.marks.push(last + afterAvatar.marks[1]);
    }
  }
  /**
   * Ours: she always picks you, except while the effigies hold you behind a pillar. The logs have knives and the
   * odd barrage in those ten seconds too, but on one raider of ten. A pool on the only cover would end the fight.
   */
  private pinned(lands: number) { return lands > this.mark - 1 && lands - 3 < this.mark + stare; }
  private knives() {
    const p = this.player;
    if (this.t >= this.fan - 3 && !this.blink) {
      this.blink = this.pinned(this.fan) ? pos(0, 17) : copy(p);
      Object.assign(this.boss, this.blink);
    }
    if (!this.blink || this.t < this.fan) return;
    if (distance(p, this.blink) <= 7) {
      this.hurt(1855, 'Fan of Knives', true);
      this.bleed = this.t + 15;
      this.review.misses++;
    }
    this.onImpact(this.blink, 7, danger);
    Object.assign(this.boss, this.home);
    this.blink = undefined;
    const last = this.fans.shift()!;
    if (this.phase > 1) this.fans.push(last + afterAvatar.fans[1]);
  }
  private shadows() {
    const p = this.player;
    // A 3 s cast, so 3 s of warning.
    if (this.t >= this.barrage - 3 && !this.bait) this.bait = this.pinned(this.barrage) ? pos(this.windows % 2 ? 27 : -27, 20) : copy(p);
    if (!this.bait || this.t < this.barrage) return;
    if (distance(p, this.bait) < 4.5) {
      this.hurt(3563, 'Shadow Barrage');
      this.push(this.bait, 5);
      this.review.misses++;
    }
    this.onImpact(this.bait, 4.5, purple);
    this.pools.push({ ...this.bait, r: 3.8, until: Infinity });
    this.bait = undefined;
    this.barrages.shift();
  }
  private tanking() {
    const p = this.player, from = this.avatar ?? this.boss;
    if (!this.gone && this.t >= this.swing) {
      this.swing = this.t + this.c.enemySwingTime(from);
      if (distance(p, from) <= 7) this.c.enemySwingAtPlayer(from, this.avatar ? 1446 : 3455);
    }
    if (this.t >= this.kick) {
      const last = this.kicks.shift()!;
      if (this.phase > 1) this.kicks.push(last + afterAvatar.kicks[1]);
      this.hurt(471, 'Forceful Kick', true);
      this.push(from, 6);
      this.strike = last + 1.2;
    }
    if (this.strike && this.t >= this.strike) {
      this.strike = 0;
      this.wound = this.t + 14;
      this.hurt(1823, 'Shadow Strike');
      this.c.applyAura(p, { id: 'shadowStrikeWound', name: 'Shadow Strike', icon: 'ability_rogue_ambush', duration: 8, speed: 0.75, playerArmor: 0.05 });
    }
  }
  protected draw() {
    const eyes = this.eyes;
    for (const a of this.effigies) this.cue('beacon', a, 1, purple);
    this.title = this.phase === 3 ? 'Finish Sonya' : this.gone ? 'In the shadows · ' + time(this.hideUntil - this.t) : 'Shadows ' + time(this.shadow - this.t);
    this.detail = this.gone ? 'You cannot hit her' : this.tank ? 'Kick ' + time(this.kick - this.t) : this.fan < Infinity ? 'Fan of Knives ' + time(this.fan - this.t) : '';
    if (this.avatar) {
      this.cue('arrow', this.avatar, 5, gold);
      this.title = 'Avatar · ' + time(this.t - this.avatarAt);
      this.detail = this.c.target !== this.avatar ? 'Switch to Avatar!' : 'Stack in gold · Spheres ' + time(this.volley - this.t);
      this.danger = this.c.target !== this.avatar || distance(this.player, this.avatar) > 5;
    }
    if (this.barrage - this.t < 10 && !this.bait) this.detail = 'Bait near edge · ' + time(this.barrage - this.t);
    if (this.mark - this.t <= 5) {
      const safe = eyes.every(a => this.blocked(a));
      this.detail = (safe ? 'Covered · Hold ' : 'Hide in gold! ') + time(this.mark > this.t ? this.mark - this.t : this.mark + stare - this.t);
      this.danger = !safe;
      for (const a of this.cover) if (!this.avatar || a.x > 0) this.cue('arrow', a, 1.3, gold);
      for (const a of eyes) if (!this.blocked(a)) this.cue('beam', a, 0.09, this.t < this.mark ? gold : danger, this.player);
    }
    if (this.blink || this.bait) {
      const center = (this.blink ?? this.bait)!;
      const r = this.blink ? 7 : 4.5;
      this.cue('field', center, r, danger);
      this.title = (this.blink ? 'Fan · ' : 'Barrage · ') + time((this.blink ? this.fan : this.barrage) - this.t);
      if (distance(this.player, center) <= r) {
        this.danger = true;
        this.title += ' · Move!';
      }
    }
  }
}

export function prisonFight(c: Combat, id: Exclude<PrisonId, 'umbrinoth'>, role: Role) {
  return id === 'ravus' ? new BondFight(c, role) : id === 'dellynar' ? new OrbFight(c, role) : new RavenFight(c, role);
}
