import type { Combat } from '../engine/combat';
import type { Hit, Unit } from '../engine/types';
import type { Assignment, JobList } from './jobs';
import type { Point } from './onyxia';
import { raidHealth } from './raid';
import { distance, yd } from './deeps';

export const trials = { tangleclaw: 'Elder Tangleclaw', well: 'Well of Sorrow' };
type Id = keyof typeof trials;
type Job = 'damage' | 'tank' | 'focus';
export function trialJobs(id: Id): JobList<Job, null> {
  const well = id === 'well';
  return {
    choices: [
      { id: 'damage', name: 'Damage', for: 'damage', description: well
        ? 'Cleave Tears. Step into green to clear high stacks.' : 'Switch to the gold marker. Keep 5 yd from allies.' },
      { id: 'tank', name: 'Tank', for: 'tank', description: well
        ? 'Stay in melee. Clear stacks in green before Flood.' : 'Defend during Wind. Kill Earth to clear Rumblers.' },
      { id: 'focus', name: well ? 'Cleanse practice' : 'Resurgence practice', for: 'either', description: well
        ? 'Start at 5 stacks. Kill a Tear and step into green.' : 'Start at 30%. Free the healer, then focus Fire and Wind.' },
    ],
    defaultFor: (_spec, _build, tank) => ({ job: tank ? 'tank' : 'damage', logs: null }),
    assign: job => ({ job, logs: null }),
  };
}
export interface TrialReview {
  trial: Id; job: Job; time: number; won: boolean; damage: number; cause: string;
  totems: number; rescues: number; priorityDamage: number; addDamage: number;
  splashes: number; cleanses: number; peak: number; tears: number; swells: number;
}
const elements = ['Fire', 'Wind', 'Water', 'Earth'] as const;
type Element = typeof elements[number];
export type Kind = Element | 'bubble' | 'rumble' | 'tear';
interface Add { kind: Kind; unit: Unit; next: number }
const power = 'powerOverwhelming';
export const poolRadius = 1.65;
export class TrialFight {
  readonly room = { radius: 38 };
  readonly boss: Unit;
  readonly bosses: Unit[];
  readonly startAt: Point;
  readonly well: boolean;
  readonly tank: boolean;
  readonly adds: Add[] = [];
  readonly pools: Point[] = [];
  readonly allies: Point[];
  readonly spread: number;
  review!: TrialReview;
  t = 0;
  phase = 0;
  over = false;
  stacks = 0;
  wind = 0;
  nextCast = 0;
  nextWave = 0;
  private nextId = 510;
  private nextStack = 0;
  private nextSwing = 0;
  nextPress = 0;
  private nextSwell = 0;
  private nextTick = 0;
  private healAt = 0;
  private flame = 0;
  onEnd = (_result: TrialReview) => {};
  onImpact = (_point: Point, _radius: number, _color: number) => {};

  constructor(private c: Combat, readonly id: Id, readonly role: Assignment<Job, null>) {
    this.well = id === 'well';
    this.tank = role.job === 'tank';
    this.startAt = { x: 0, z: this.tank ? -5 : -15 };
    this.allies = [-1, 1].map(s => ({ x: s * (this.well ? 10 : 7), z: -11 }));
    this.spread = (this.well ? 8 : 5) * yd;
    const hp = this.well ? 1120000 : 960000;
    this.boss = { id: this.well ? 502 : 501, name: trials[id], level: 63, armor: 3731, health: hp,
      maxHealth: hp, radius: 2.6, facing: Math.PI, x: 0, z: 0, auras: new Map(), stayDead: true };
    this.bosses = [this.boss];
  }
  get obstacles() { return [{ x: 0, z: 0, r: 1.8 }]; }
  get crowded() { return this.allies.some(a => distance(a, this.c.player) < this.spread); }
  get exposed() { return this.well && this.tank && distance(this.boss, this.c.player) > 6; }
  get priority() {
    if (this.well) return this.stacks >= 5 && !this.pools.length ? this.find('tear')?.unit : undefined;
    for (const k of ['bubble', ...elements] as const) {
      const add = this.find(k);
      if (add) return add.unit;
    }
  }
  private find(k: Kind) { return this.adds.find(a => a.kind === k && a.unit.health > 0); }
  reset() {
    const c = this.c, b = this.boss;
    this.setPower(0);
    this.adds.length = this.pools.length = 0;
    this.over = false;
    this.phase = this.t = this.flame = this.wind = this.healAt = this.nextSwell = 0;
    this.nextWave = this.well ? 9 : 5;
    this.nextCast = this.well ? 23 : 11;
    this.nextStack = 3;
    this.nextSwing = 2;
    this.nextPress = 13;
    this.nextTick = 1;
    b.health = b.maxHealth;
    b.facing = Math.PI;
    b.auras.clear();
    c.cocooned = c.enemyAttacks.on = false;
    c.enemyAttacks.speed = 2;
    c.encounter = true;
    c.targets = [b];
    c.target = b;
    c.applyRaid('debuff');
    raidHealth(c, this.tank);
    this.review = { trial: this.id, job: this.role.job, won: false, time: 0, cause: '', damage: 0,
      totems: 0, rescues: 0, priorityDamage: 0, addDamage: 0, splashes: 0, cleanses: 0, peak: 0, tears: 0, swells: 0 };
  }
  pull() {
    if (this.phase || this.over) return;
    this.phase = 1;
    this.boss.facing = this.tank ? Math.PI : 0;
    if (this.role.job !== 'focus') return;
    if (this.well) {
      this.setPower(5);
      this.nextStack = 4;
      this.nextWave = 0;
      this.summonTears();
    } else {
      this.boss.health = Math.min(this.boss.health, this.boss.maxHealth * 0.3);
      this.resurge();
    }
  }
  noteDamage(h: Hit) {
    if (!this.phase || this.over || h.amount <= 0) return;
    this.review.damage += h.amount;
    if (!this.well && h.target !== this.boss) {
      this.review.addDamage += h.amount;
      // Damage events arrive after health is subtracted, including a killing blow.
      const first = (['bubble', ...elements] as const)
        .map(k => this.adds.find(a => a.kind === k && (a.unit.health > 0 || a.unit === h.target)))
        .find(Boolean);
      if (first?.unit === h.target) this.review.priorityDamage += h.amount;
    }
  }
  private spawn(kind: Kind, name: string, p: Point, hp: number, delay: number, totem = false) {
    const unit: Unit = { x: p.x, z: p.z, id: this.nextId++, level: 60, name, radius: 1, health: hp, maxHealth: hp,
      armor: 1300, facing: Math.PI, stayDead: true, auras: new Map(), focusedOnly: totem };
    this.adds.push({ kind, unit, next: this.t + delay });
    this.c.targets.push(unit);
  }
  private reap() {
    if (!this.find('Earth')) for (const a of this.adds) if (a.kind === 'rumble') this.c.damageUnit(a.unit, a.unit.health);
    for (let i = this.adds.length - 1; i >= 0; i--) {
      const { unit, kind } = this.adds[i];
      if (unit.health > 0) continue;
      this.adds.splice(i, 1);
      this.c.targets = this.c.targets.filter(u => u !== unit);
      if (this.c.target === unit) this.c.target = this.boss;
      if (kind === 'tear') {
        this.review.tears++;
        if (!this.pools.some(p => distance(p, unit) < 1)) this.pools.push({ x: unit.x, z: unit.z });
      } else if (kind === 'bubble') this.review.rescues++;
      else if (kind !== 'rumble') this.review.totems++;
      if (kind === 'Wind') this.wind = 0;
      if (kind === 'Fire') this.flame = 0;
    }
  }
  private totem(k: Element) {
    const live = this.find(k);
    if (live) { live.unit.health = live.unit.maxHealth; return; }
    const index = elements.indexOf(k);
    this.spawn(k, k + ' Totem', { x: (index % 2 ? 1 : -1) * (index < 2 ? 4.6 : 7), z: index < 2 ? -3 : 2.5 },
      6400, k === 'Water' ? 5 : 3, true);
  }
  private resurge() {
    this.phase = 2;
    this.nextWave = Infinity;
    for (const k of elements) this.totem(k);
    this.onImpact(this.boss, 10, 0xffcf55);
  }
  private hurt(amount: number, name: string, physical = false) {
    if (this.c.player.health <= 0) return;
    this.c.hurtPlayer(Math.round(amount), name, physical ? 'physical' : 'magic');
    if (this.c.player.health <= 0) this.review.cause = name;
  }
  private elder(dt: number) {
    const c = this.c, b = this.boss;
    if (this.phase === 1 && b.health <= b.maxHealth * 0.3) this.resurge();
    if (this.t >= this.nextWave) {
      const candidates = [...elements];
      for (let i = 0; i < 2; i++) this.totem(candidates.splice(Math.floor(c.random() * candidates.length), 1)[0]);
      this.nextWave += 36;
    }
    if (this.t >= this.nextCast) {
      this.nextCast += 13;
      if (this.crowded) this.review.splashes++;
      this.hurt(this.crowded ? 3100 : 800, 'Chain Lightning');
      this.onImpact(c.player, this.spread, 0xa4ddff);
    }
    if (this.t >= this.nextSwing) {
      if (this.find('Wind')) this.wind++;
      this.nextSwing = this.t + c.enemySwingTime(b) / (1 + this.wind * 0.1);
      if (this.tank) c.enemySwingAtPlayer(b, 1850);
    }
    for (const a of this.adds) {
      if (this.t < a.next) continue;
      switch (a.kind) {
        case 'Fire':
          a.next += 3;
          this.hurt(780 * (1 + 0.2 * this.flame++), 'Flame Nova');
          this.onImpact(a.unit, 18, 0xff6430);
          break;
        case 'Water':
          a.next += 16;
          if (!this.find('bubble')) this.spawn('bubble', 'Crushing Waters', { x: 0, z: -7 }, 2300, 1);
          break;
        case 'Earth': {
          a.next += 9;
          const n = this.adds.filter(v => v.kind === 'rumble').length;
          if (n < 4) this.spawn('rumble', 'Raging Rumbler', { x: 2.6 - 1.7 * n, z: 3.4 }, 3000, 2);
          break;
        }
        case 'rumble':
          a.next += 2;
          this.hurt(this.tank ? 310 : 135, 'Raging Rumbler', true);
          break;
      }
    }
    // Other raiders switch with you. A trapped healer interrupts automatic healing.
    const focus = this.priority;
    c.damageUnit(focus ?? b, (focus && !this.tank ? 410 : 470) * dt);
  }
  private setPower(n: number) {
    this.stacks = n;
    if (!n) { this.c.removeAura(this.c.player, power); return; }
    this.review.peak = Math.max(this.review.peak, n);
    this.c.applyAura(this.c.player, { id: power, name: 'Power Overwhelming', icon: 'spell_shadow_shadowworddominate',
      stacks: n, duration: Infinity, haste: n * 0.03, rangedHaste: n * 0.03, castHaste: n * 0.03, freeCasts: true });
  }
  private summonTears() {
    this.nextWave += 44;
    for (const x of [-4, 0, 4]) {
      const p = { x, z: x ? -2 : -4.5 };
      if (!this.adds.some(a => distance(a.unit, p) < 1)) this.spawn('tear', 'Corrupted Tear', p, 5300, 2);
    }
  }
  private wellTick(dt: number) {
    const c = this.c;
    if (this.t >= this.nextWave) this.summonTears();
    if (this.t >= this.nextStack) {
      this.setPower(this.stacks + 1);
      this.nextStack = this.t + 4;
    }
    const pool = this.pools.findIndex(p => distance(c.player, p) <= poolRadius);
    if (this.stacks && pool >= 0) {
      this.pools.splice(pool, 1);
      this.review.cleanses++;
      this.setPower(0);
      this.nextStack = this.t + 6;
      this.onImpact(c.player, 4, 0x66ffad);
    }
    if (this.t >= this.nextTick) {
      this.nextTick++;
      if (this.stacks) {
        if (this.crowded) this.review.splashes++;
        this.hurt(this.stacks * (this.crowded ? 170 : 105), 'Power Overwhelming');
      }
    }
    if (this.t >= this.nextCast) {
      this.nextCast += 28;
      this.hurt(2750, 'Merciless Flood');
      this.onImpact(this.boss, 38, 0x469bff);
    }
    if (this.tank && this.t >= this.nextPress) {
      this.nextPress += 18;
      this.hurt(3400, 'Hydraulic Press', true);
    }
    if (this.exposed && this.t + 1e-7 >= this.nextSwell) {
      this.nextSwell = this.t + 0.25;
      this.hurt(880, 'Violent Swell');
      this.review.swells++;
    }
    for (const a of this.adds) {
      if (this.t >= a.next) {
        a.next += 2;
        this.hurt(260, 'Corrupted Tear', true);
      }
      c.damageUnit(a.unit, dt * 410);
    }
    if (this.t + 1e-7 >= 300) this.hurt(100000, 'Enrage');
  }
  update(dt: number) {
    if (!this.phase || this.over || dt <= 0) return;
    this.t += dt;
    const c = this.c, p = c.player, b = this.boss;
    if (p.health <= 0) return this.finish(false);
    this.reap();
    c.damageUnit(b, (this.well ? 3500 : 3150) * dt);
    if (b.health <= 0) return this.finish(true);
    if (this.well) this.wellTick(dt);
    else this.elder(dt);
    this.reap();
    if (p.health <= 0) return this.finish(false);
    if (this.t >= this.healAt && !this.find('bubble') && p.health < p.maxHealth - 150) {
      c.healPlayer(Math.min(p.maxHealth - p.health, Math.round(p.maxHealth * (this.tank ? 0.25 : 0.22))));
      this.healAt = this.t + 1.6;
    }
  }
  private finish(won: boolean) {
    this.over = true;
    this.setPower(0);
    this.review.won = won;
    this.review.time = this.t;
    if (!won && !this.review.cause) this.review.cause = 'Melee';
    this.onEnd(this.review);
  }
}
