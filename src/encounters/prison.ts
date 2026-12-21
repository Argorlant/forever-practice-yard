// Solo raid exercises. Timing sources and simulation choices are in research/prison.md.
import type { Combat } from '../engine/combat';
import type { Unit, Hit } from '../engine/types';
import { unitSpeed } from '../engine/slows';
import type { JobList, Assignment } from './jobs';
import { reference, type Reference } from './deeps-logs';
import { raidHealth } from './raid';
import type { Point } from './onyxia';
import { distance, yd } from './deeps';

export const prisonNames = { ravus: 'Ravus and Darlissa', dellynar: "Del'lynar Songwood", sonya: 'Sonya Darkhallow', umbrinoth: 'Umbrinoth' };
export type PrisonId = keyof typeof prisonNames;
export function isPrison(id: string | null): id is PrisonId {
  return id !== null && Object.prototype.hasOwnProperty.call(prisonNames, id);
}
type Job = 'damage' | 'tank' | 'focus' | 'second' | 'cover' | 'doom' | 'chaos' | 'wave' | 'darlissa' | 'tankDarlissa';
export type Role = Assignment<Job, Reference>;
export function prisonJobs(id: PrisonId): JobList<Job, Reference> {
  if (id === 'umbrinoth') return {
    choices: [
      { id: 'damage', name: 'Slash team 1', for: 'damage', description: 'Share odd slashes in gold. Leave the front for even slashes.' },
      { id: 'second', name: 'Slash team 2', for: 'damage', description: 'Stay clear on odd slashes. Share even slashes in gold.' },
      { id: 'tank', name: 'Tank', for: 'tank', description: 'Share each slash. Follow the new marker when the floor burns.' },
      { id: 'doom', name: 'Doom practice', for: 'either', description: 'Leave blue allies and stay clear for a dispel.' },
      { id: 'chaos', name: 'Chaos practice', for: 'either', description: 'Keep moving. Drop your Infernal far from the group.' },
      { id: 'wave', name: 'Portal practice', for: 'either', description: 'Start at 80%. Switch to the imps and avoid their blasts.' },
      { id: 'focus', name: 'Last 20%', for: 'either', description: 'Focus the boss through the final wave. Beat Berserk.' },
    ],
    defaultFor: (spec, build, tank) => ({ job: tank ? 'tank' : 'damage', logs: reference(id, spec, build, tank) }),
    assign: (job, usual) => ({ job, logs: usual.logs }),
  };
  const duo = id === 'ravus', orb = id === 'dellynar';
  return {
    choices: [
      { id: 'damage', name: duo ? 'Ravus side' : orb ? 'Orb team 1' : 'Damage', for: 'damage', description: duo
        ? 'Drop marks away from allies. Free the gold raider at 50%.' : orb
        ? 'Stand in gold for odd orbs. Dodge even orbs.' : 'Bait ambushes, hide behind pillars and switch to the Avatar.' },
      { id: 'tank', name: duo ? 'Tank Ravus' : orb ? 'First tank' : 'Tank', for: 'tank', description: duo
        ? 'Tank Ravus. Prepare for Ravish and help the gold raider.' : orb
        ? 'Hold the gold endpoint for odd orbs. Trade on even orbs.' : 'Brace for kicks. Hide from the beams and pick up the Avatar.' },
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
export interface PrisonReview extends Role {
  prison: PrisonId; share: number[]; won: boolean; time: number; damage: number; cause: string;
  legion?: { marks: number; cleared: number; rain: number; waves: number; kills: number; enraged: boolean };
  good: number; attempts: number; misses: number; ground: number; burst: number;
}
export type Shape = 'sun' | 'moon' | 'raider' | 'clock' | 'wing' | 'avatar' | 'forge' | 'spark' | 'guard' | 'hound';
export interface Figure { unit: Unit; shape: Shape }
export type Sign = 'ring' | 'field' | 'beam' | 'ball' | 'friend' | 'image' | 'beacon' | 'arrow' | 'infernal' | 'slash' | 'portal' | 'rain';
export interface Cue extends Point { sign: Sign; r: number; color: number; end?: Point }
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
  onEnd = (_r: PrisonReview) => {};
  onImpact = (_p: Point, _r: number, _color: number) => {};
  protected constructor(protected c: Combat, readonly id: PrisonId, readonly role: Role, readonly boss: Unit, private shape: Shape) {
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
  private get standingInPool() {
    return this.pools.some(p => this.t >= (p.starts ?? 0) && distance(p, this.player) <= p.r);
  }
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
    if (this.boss.health <= 0 && this.id !== 'dellynar') return this.finish(true);
    for (let i = this.pools.length - 1; i >= 0; i--) if (this.pools[i].until <= this.t) this.pools.splice(i, 1);
    this.tick(dt);
    if (this.over) return;
    if (this.player.health <= 0) return this.finish(false);
    if (this.boss.health <= 0 && this.id !== 'dellynar') return this.finish(true);
    if (this.standingInPool) {
      this.review.ground += dt;
      if (this.t >= this.poolTick) {
        this.poolTick = this.t + (this.id === 'dellynar' ? 0.5 : 1);
        if (this.id === 'ravus') this.hurt(651, 'Wicked Discharge');
        else this.hurt(this.id === 'sonya' ? 469 : 625, 'Standing in a pool');
      }
    }
    const p = this.player;
    if (p.health <= 0) return this.finish(false);
    if (!this.c.cocooned && this.t >= this.nextHeal && p.health < p.maxHealth - 100) {
      // Ours: a healer cannot keep up with a player camping a pool.
      if (this.id === 'ravus') this.c.healPlayer(this.standingInPool ? 200 : this.tank ? 1900 : 950);
      else this.c.healPlayer(Math.round(p.maxHealth * (this.tank ? 0.27 : 0.22)));
      this.nextHeal = this.t + (this.id === 'ravus' ? 1.5 : 1.55);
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


export class OrbFight extends PrisonFight {
  images: Point[] = [];
  blast: Point[] = [];
  private nextOrb = 0;
  private advance = 0;
  private rune = 0;
  private tickAt = 0;
  private freezeUntil = 0;
  private index = 0;
  private endpoint?: Point;
  private crossed = false;
  private swing = 0;
  vulnerableUntil = 0;
  constructor(c: Combat, role: Role) {
    super(c, 'dellynar', role, enemy(603, prisonNames.dellynar, 805000), 'clock');
  }
  protected setup() {
    Object.assign(this.boss, pos(0, 7));
    this.images = [pos(-14, 14), pos(14, 14), pos(-15, -7), pos(15, -7)];
    this.blast = [];
    this.nextOrb = this.role.job === 'focus' ? 3.5 : 20;
    this.advance = 48;
    this.rune = 18;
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
  private get allies() { return [-1, 1].map(s => pos(this.boss.x + s * 6, -2)); }
  private get projectile() {
    return lerp(this.boss, this.endpoint ?? this.aim, Math.max(0, Math.min(1, (this.t - this.nextOrb) / 1.4)));
  }
  private resolveOrb() {
    const correct = this.mine === this.crossed;
    this.review.attempts++;
    if (correct) this.review.good++;
    if (this.crossed) {
      this.hurt(this.vulnerableUntil > this.t ? 4680 : 780, 'Arcane Orb');
      this.vulnerableUntil = this.t + 30;
    }
    // Other raiders drain two charges on your turn, three on their turn.
    const charges = this.mine && !this.crossed ? 2 : 1;
    this.hurt(1920 * charges, 'Arcane Eruption');
    this.onImpact(this.endpoint!, 12, correct ? blue : danger);
    this.endpoint = undefined;
    this.crossed = false;
    this.index++;
    this.nextOrb += this.index % 2 ? 20 : 40;
  }
  protected tick(dt: number) {
    if (this.phase === 2) {
      if (this.t >= this.freezeUntil) this.finish(true);
      return;
    }
    this.c.damageUnit(this.boss, 3080 * dt);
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
      if (this.t >= this.nextOrb + 1.4) this.resolveOrb();
    }
    if (this.t >= this.advance - 4 && !this.blast.length) {
      const x = this.boss.x <= 0 ? 12 : -12;
      this.blast = [pos(x, 7), copy(this.player), ...this.images.slice(0, 3)];
    }
    if (this.t >= this.advance) {
      this.advance += 60;
      if (this.blast.some(p => distance(this.player, p) <= 10 * yd)) {
        this.review.misses++;
        this.hurt(2820, 'Inexorable Advance');
      }
      for (const p of this.blast) {
        this.pools.push({ ...copy(p), r: 4.5, until: this.t + 6 });
        this.onImpact(p, 10 * yd, purple);
      }
      Object.assign(this.boss, this.blast[0]);
      this.images = [pos(this.boss.x - 11, 9), pos(this.boss.x + 11, 9), pos(-23, -8), pos(23, -8)];
      this.blast = [];
    }
    if (this.t >= this.rune + 12) this.rune += 60;
    if (this.t >= this.tickAt) {
      if (this.tickAt % 2 === 0 && this.images.some(p => distance(p, this.player) <= 8 * yd)) this.hurt(1250, 'Arcane Cascade');
      if (this.t >= this.rune && this.allies.some(a => distance(a, this.player) < 5 * yd)) this.hurt(395, 'Runic Tempest');
      this.tickAt++;
    }
    if (this.tank && this.mine && this.t >= this.swing) {
      this.swing = this.t + this.c.enemySwingTime(this.boss);
      this.c.enemySwingAtPlayer(this.boss, 1850);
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
      this.title = 'Inexorable Advance · ' + time(this.advance - this.t);
      this.detail = 'Leave the red circles!';
      this.danger = this.blast.some(a => distance(this.player, a) <= 10 * yd);
    }
  }
}


export class RavenFight extends PrisonFight {
  readonly effigies = [pos(-3, 12), pos(3, 12)];
  readonly cover = [pos(-9.6, -9.6), pos(9.6, -9.6)];
  avatar?: Unit;
  private mark = 0;
  private fan = 0;
  private strike = 0;
  private barrage = 0;
  private count = 0;
  private tickAt = 0;
  private swing = 0;
  private bleed = 0;
  private wound = 0;
  private avatarAt = 0;
  private volley = 0;
  private bait?: Point;
  private blink?: Point;
  private home = pos(0, 0);
  private seen = false;
  constructor(c: Combat, role: Role) {
    super(c, 'sonya', role, enemy(604, prisonNames.sonya, 777000), 'wing');
    this.pillars.push(...[-8, 8].map(x => ({ x, z: -6, r: 2.15 })));
  }
  protected setup() {
    this.avatar = this.bait = this.blink = undefined;
    Object.assign(this.boss, this.home);
    this.mark = this.role.job === 'cover' ? 4 : 75;
    this.fan = 20;
    this.strike = 15;
    this.barrage = 50;
    this.tickAt = 1;
    this.swing = 2;
    this.count = this.bleed = this.wound = this.avatarAt = this.volley = 0;
    this.seen = false;
  }
  protected begin() {
    if (this.role.job === 'focus') {
      this.boss.health = this.boss.maxHealth * 0.2;
      this.summon();
    }
  }
  private summon() {
    this.phase = 2;
    this.avatarAt = this.t;
    this.volley = this.t + 5;
    this.boss.incomingScale = 0.01;
    this.avatar = enemy(605, 'Avatar of Vengeance', 229000);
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
      if (Math.hypot(next.x, next.z) > 36.5 || this.pillars.some(a => distance(a, next) < a.r + 0.5)) break;
      Object.assign(p, next);
    }
  }
  protected tick(dt: number) {
    const p = this.player;
    if (!this.avatar) {
      this.c.damageUnit(this.boss, 3230 * dt);
      if (this.phase === 1 && this.boss.health <= this.boss.maxHealth * 0.2) this.summon();
    } else {
      const a = this.avatar;
      this.c.damageUnit(a, (this.tank ? 3660 : 3520) * dt);
      if (a.health <= 0) {
        this.review.burst = this.t - this.avatarAt;
        this.remove(a);
        this.avatar = undefined;
        this.boss.incomingScale = 1;
        this.phase = 3;
        this.onImpact(this.boss, 10, green);
      } else if (this.t >= this.volley) {
        this.volley += 5;
        const n = 2 + Math.floor((this.t - this.avatarAt - 5) / 3);
        const count = distance(p, a) <= 5 ? Math.ceil(n / 5) : Math.ceil(n / 2);
        this.hurt(count * 750, 'Shadow Spheres');
        this.onImpact(a, 5, purple);
      }
      if (this.avatar && this.t - this.avatarAt >= 60) this.hurt(100000, 'Avatar overload');
    }
    if (this.t >= this.fan - 3 && !this.blink) {
      this.blink = copy(p);
      Object.assign(this.boss, this.blink);
    }
    if (this.blink && this.t >= this.fan) {
      if (distance(p, this.blink) <= 7) {
        this.hurt(2120, 'Fan of Knives', true);
        this.bleed = this.t + 15;
        this.review.misses++;
      }
      this.onImpact(this.blink, 7, danger);
      Object.assign(this.boss, this.home);
      this.blink = undefined;
      this.fan += 70;
    }
    if (this.t >= this.barrage - 2.5 && !this.bait) this.bait = copy(p);
    if (this.bait && this.t >= this.barrage) {
      if (distance(p, this.bait) < 4.5) {
        this.hurt(2950, 'Shadow Barrage');
        this.push(this.bait, 5);
        this.review.misses++;
      }
      this.onImpact(this.bait, 4.5, purple);
      this.pools.push({ ...this.bait, r: 3.8, until: Infinity });
      this.bait = undefined;
      this.barrage += ++this.count % 3 ? 5 : 60;
    }
    if (this.t >= this.mark + 15) {
      this.review.attempts++;
      if (!this.seen) this.review.good++;
      this.seen = false;
      this.mark += 30;
    }
    if (this.tank && this.t >= this.swing) {
      this.swing = this.t + this.c.enemySwingTime(this.avatar ?? this.boss);
      this.c.enemySwingAtPlayer(this.avatar ?? this.boss, 1500);
    }
    if (this.tank && this.t >= this.strike) {
      this.strike += 22;
      this.wound = this.t + 8;
      this.hurt(1700, 'Shadow Strike');
      this.push(this.boss, 6);
      this.c.applyAura(p, { id: 'shadowStrikeWound', name: 'Shadow Strike', icon: 'ability_rogue_ambush', duration: 8, speed: 0.75, playerArmor: 0.05 });
    }
    if (this.t >= this.tickAt) {
      if (this.tickAt % 3 === 0 && this.t < this.bleed) this.hurt(1050, 'Fan of Knives', true);
      if (this.tickAt % 2 === 0 && this.t < this.wound) this.hurt(1100, 'Shadow Strike');
      if (this.t >= 40) this.hurt(125, 'Deepening Shadows');
      if (this.t >= this.mark) {
        for (const a of this.effigies) if (!this.blocked(a)) {
          this.hurt(730, 'Mark of the Raven');
          this.seen = true;
        }
      }
      this.tickAt++;
    }
  }
  protected draw() {
    for (const a of this.effigies) this.cue('beacon', a, 1, purple);
    this.title = this.phase === 3 ? 'Finish Sonya' : 'Fan of Knives · ' + time(this.fan - this.t);
    this.detail = this.tank ? 'Kick ' + time(this.strike - this.t) : 'Barrage ' + time(this.barrage - this.t);
    if (this.avatar) {
      this.cue('arrow', this.avatar, 5, gold);
      this.title = 'Avatar · ' + time(60 + this.avatarAt - this.t);
      this.detail = this.c.target !== this.avatar ? 'Switch to Avatar!' : 'Stack in gold · Spheres ' + time(this.volley - this.t);
      this.danger = this.c.target !== this.avatar || distance(this.player, this.avatar) > 5;
    }
    if (this.barrage - this.t < 10 && !this.bait) this.detail = 'Bait near edge · ' + time(this.barrage - this.t);
    if (this.mark - this.t <= 5) {
      const safe = this.effigies.every(a => this.blocked(a));
      this.detail = (safe ? 'Covered · Hold ' : 'Hide in gold! ') + time(this.mark > this.t ? this.mark - this.t : this.mark + 15 - this.t);
      this.danger = !safe;
      for (const a of this.cover) if (!this.avatar || a.x > 0) this.cue('arrow', a, 1.3, gold);
      for (const a of this.effigies) if (!this.blocked(a)) this.cue('beam', a, 0.09, this.t < this.mark ? gold : danger, this.player);
    }
    if (this.blink || this.bait) {
      const center = (this.blink ?? this.bait)!;
      const r = this.blink ? 7 : 4.5;
      this.cue('field', center, r, danger);
      this.title = (this.blink ? 'Fan · ' : 'Barrage · ') + time((this.blink ? this.fan : this.barrage) - this.t);
      this.danger = distance(this.player, center) <= r;
      if (this.danger) this.title += ' · Move!';
    }
  }
}

export function prisonFight(c: Combat, id: Exclude<PrisonId, 'umbrinoth'>, role: Role) {
  return id === 'ravus' ? new BondFight(c, role) : id === 'dellynar' ? new OrbFight(c, role) : new RavenFight(c, role);
}
