import type { Combat } from '../engine/combat';
import type { Hit, Unit } from '../engine/types';
import type { Assignment, JobList } from './jobs';
import type { Point } from './onyxia';
import { reference, type Reference } from './deeps-logs';
import { raidHealth } from './raid';
import { distance, yd } from './deeps';

export const trials = { tangleclaw: 'Elder Tangleclaw', well: 'Well of Sorrow' };
type Id = keyof typeof trials;
type Job = 'damage' | 'tank' | 'focus' | 'boss' | 'gather';
export function trialJobs(id: Id): JobList<Job, Reference> {
  const well = id === 'well';
  return {
    choices: [
      { id: 'damage', name: well ? 'Cleave Tears' : 'Break totems', for: 'damage', description: well
        ? 'Cleave Tears. Step into green to clear high stacks.' : 'Switch to the gold marker. Keep 5 yd from allies.' },
      { id: 'tank', name: 'Tank', for: 'tank', description: well
        ? 'Stay in melee. Cleave Tears and clear Power before Flood.' : 'Hold Elder. Defend during Wind and help break totems.' },
      ...(well ? [
        { id: 'boss' as const, name: 'Stay on the Well', for: 'damage' as const, description: 'Focus the Well. Use green pools to clear high Power.' },
      ] : [
        { id: 'boss' as const, name: 'Stay on Elder', for: 'damage' as const, description: 'Keep attacking Elder. Spread for Lightning.' },
        { id: 'gather' as const, name: 'Gather Rumblers', for: 'tank' as const, description: 'Move within 5 yd of gold Rumblers. Bring them to Elder and cleave.' },
      ]),
      { id: 'focus', name: well ? 'Cleanse practice' : 'Resurgence practice', for: 'either', description: well
        ? 'Start at 5 stacks. Kill a Tear and step into green.' : 'Start at 30%. Free the healer, then focus Fire and Wind.' },
    ],
    defaultFor: (spec, build, tank) => {
      const logs = reference(id, spec, build, tank);
      // Ours: separate the two low-totem specs (6–9%) and the tank
      // putting 37% into Rumblers from the other tanks (10–14%).
      const job = tank ? !well && logs.values[2] >= 30 ? 'gather' : 'tank'
        : logs.values[1] < (well ? 10 : 15) ? 'boss' : 'damage';
      return { job, logs };
    },
    assign: (job, usual) => ({ job, logs: usual.logs }),
  };
}
export interface TrialReview extends Assignment<Job, Reference> {
  trial: Id; share: number[]; gathered: number; rumblers: number; time: number; won: boolean; damage: number; cause: string;
  totems: number; rescues: number; priorityDamage: number; addDamage: number;
  splashes: number; cleanses: number; peak: number; tears: number; swells: number;
}
const elements = ['Fire', 'Wind', 'Water', 'Earth'] as const;
type Element = typeof elements[number];
export type Kind = Element | 'bubble' | 'rumble' | 'tear';
interface Add { kind: Kind; unit: Unit; next: number; gathered?: boolean; slot: number }
const power = 'powerOverwhelming';
const pressTimes = [18, 36.3, 54.6, 75.2, 93, 111.2, 128.8, 148.2, 168.4, 186.8, 204];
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
  nextPower = 0;
  // Slot zero is the trainee, 1 and 2 are the blue allies. Ours: assume
  // all other players are safely spread and cleanse after the median duration.
  readonly carriers: { slot: number; stacks: number; next: number; until: number }[] = [];
  private press = 0;
  private nextSwing = 0;
  nextPress = 0;
  private nextSwell = 0;
  private healAt = 0;
  private pairs = 0;
  private wave = 0;
  onEnd = (_result: TrialReview) => {};
  onImpact = (_point: Point, _radius: number, _color: number) => {};

  constructor(private c: Combat, readonly id: Id, readonly role: Assignment<Job, Reference>) {
    this.well = id === 'well';
    this.tank = role.job === 'tank' || role.job === 'gather';
    this.startAt = { x: 0, z: this.tank ? -5 : -15 };
    this.allies = [-1, 1].map(s => ({ x: s * (this.well ? 10 : 7), z: -11 }));
    this.spread = (this.well ? 8 : 5) * yd;
    const hp = this.well ? 842098 : 514404;
    this.boss = { id: this.well ? 502 : 501, name: trials[id], level: 63, armor: 3731, health: hp,
      maxHealth: hp, radius: 2.6, facing: Math.PI, x: 0, z: 0, auras: new Map(), stayDead: true };
    this.bosses = [this.boss];
  }
  get obstacles() { return [{ x: 0, z: 0, r: 1.8 }]; }
  get crowded() { return this.allies.some(a => distance(a, this.c.player) < this.spread); }
  get exposed() { return this.well && this.tank && distance(this.boss, this.c.player) > 6; }
  get priority() {
    if (this.well) return this.role.job === 'boss' ? this.boss : this.find('tear')?.unit;
    if (this.role.job === 'boss') return this.boss;
    if (this.role.job === 'gather') {
      const loose = this.adds.find(a => a.kind === 'rumble' && !a.gathered);
      return loose?.unit ?? this.find('rumble')?.unit ?? this.boss;
    }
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
    this.phase = this.t = this.wave = this.pairs = this.wind = this.healAt = this.nextSwell = 0;
    this.nextWave = this.well ? 30.3 : 14.5;
    this.nextCast = this.well ? 24.9 : 9;
    this.nextPower = 13.7;
    this.carriers.length = this.press = 0;
    this.nextSwing = 2;
    this.nextPress = 18;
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
    this.nextId = 510;
    this.review = { trial: this.id, ...this.role, share: this.well ? [0, 0] : [0, 0, 0, 0], gathered: 0, rumblers: 0, won: false, time: 0, cause: '', damage: 0,
      totems: 0, rescues: 0, priorityDamage: 0, addDamage: 0, splashes: 0, cleanses: 0, peak: 0, tears: 0, swells: 0 };
  }
  pull() {
    if (this.phase || this.over) return;
    this.phase = 1;
    this.boss.facing = this.tank ? Math.PI : 0;
    if (this.role.job !== 'focus') return;
    if (this.well) {
      this.empower(5);
      this.nextPower = 30.4;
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
    const kind = this.adds.find(a => a.unit === h.target)?.kind;
    const column = h.target === this.boss ? 0 : kind === 'rumble' ? 2 : kind === 'bubble' ? 3 : 1;
    this.review.share[column] += h.amount;
    if (!this.well && h.target !== this.boss) {
      this.review.addDamage += h.amount;
      // Damage events arrive after health is subtracted, including a killing blow.
      const first = (['bubble', ...elements] as const)
        .map(k => this.adds.find(a => a.kind === k && (a.unit.health > 0 || a.unit === h.target)))
        .find(Boolean);
      if (this.role.job === 'gather' ? kind === 'rumble' : first?.unit === h.target) this.review.priorityDamage += h.amount;
    }
  }
  private spawn(kind: Kind, name: string, p: Point, hp: number, delay: number, totem = false) {
    const unit: Unit = { x: p.x, z: p.z, id: this.nextId++, level: 60, name, radius: 1, health: hp, maxHealth: hp,
      armor: 1300, facing: Math.PI, stayDead: true, auras: new Map(), focusedOnly: totem };
    this.adds.push({ kind, unit, next: this.t + delay, slot: 0 });
    this.c.targets.push(unit);
  }
  private reap() {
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
    }
  }
  private totem(k: Element, resurgence = false) {
    // Only Earth and Wind expose max HP. Ours: use Wind for Fire and Water.
    const delay = k === 'Fire' ? 6.6 : k === 'Earth' ? 3.6 : 4.9;
    if (k === 'Earth') this.pairs = resurgence ? 6 : 4;
    const live = this.find(k);
    if (live) { live.unit.health = live.unit.maxHealth; live.next = this.t + delay; return; }
    const index = elements.indexOf(k);
    this.spawn(k, k + ' Totem', { x: (index % 2 ? 1 : -1) * (index < 2 ? 4.6 : 7), z: index < 2 ? -3 : 2.5 },
      k === 'Earth' ? 19643 : 24444, delay, true);
  }
  private resurge() {
    this.phase = 2;
    this.nextWave = this.t + 63.1;
    for (const k of elements) this.totem(k, true);
    this.onImpact(this.boss, 10, 0xffcf55);
  }
  private hurt(amount: number, name: string, physical = false) {
    if (this.c.player.health <= 0) return;
    this.c.hurtPlayer(Math.round(amount), name, physical ? 'physical' : 'magic');
    if (this.c.player.health <= 0) this.review.cause = name;
  }
  // Ours: four pairs per ordinary Earth and six at Resurgence. Logs show
  // 29 [24, 35] per kill. They keep fighting after Earth dies.
  private pair() {
    for (let i = 0; i < 2; i++) {
      const slot = this.review.rumblers++ % 12;
      const angle = slot * Math.PI / 6;
      this.spawn('rumble', 'Raging Rumbler', { x: 5 + Math.sin(angle) * 2, z: 4 + Math.cos(angle) * 2 }, 3000, 1.5);
      const a = this.adds[this.adds.length - 1];
      a.slot = slot;
      a.unit.radius = 0.55;
    }
  }
  private elder(dt: number) {
    const c = this.c, b = this.boss;
    if (this.phase === 1 && b.health <= b.maxHealth * 0.3) this.resurge();
    if (this.t + 1e-7 >= this.nextWave) {
      const candidates = [...elements];
      for (let i = 0; i < 2; i++) this.totem(candidates.splice(Math.floor(c.random() * candidates.length), 1)[0]);
      this.wave++;
      this.nextWave = this.phase === 2 ? this.nextWave + 45.9
        : this.wave === 1 ? 59.8 : this.wave === 2 ? 111.9 : this.nextWave + 48;
    }
    if (this.t + 1e-7 >= this.nextCast) {
      this.nextCast += 14;
      if (this.crowded) this.review.splashes++;
      if (this.crowded || c.random() < 0.1) this.hurt(2160, 'Chain Lightning');
      this.onImpact(c.player, this.spread, 0xa4ddff);
    }
    if (this.t >= this.nextSwing) {
      if (this.find('Wind')) this.wind++;
      this.nextSwing = this.t + c.enemySwingTime(b) / (1 + this.wind * 0.1);
      if (this.role.job === 'tank') c.enemySwingAtPlayer(b, 3007);
    }
    // Independent raid rates from first-to-last hit medians. A player
    // shortening one lifetime should not stop damage on every other target.
    for (const a of this.adds) {
      const u = a.unit;
      const life = a.kind === 'Fire' ? 10.6 : a.kind === 'Wind' ? 14.1 : a.kind === 'Water' ? 15.1
        : a.kind === 'Earth' ? 17 : a.kind === 'rumble' ? 16.3 : 5.5;
      c.damageUnit(u, dt * u.maxHealth / life);
      if (u.health <= 0) continue;
      if (a.kind === 'rumble') {
        const gather = this.role.job === 'gather';
        if (!a.gathered && gather && distance(u, c.player) <= 5 * yd) {
          a.gathered = true;
          this.review.gathered++;
        }
        if (!gather || a.gathered) {
          // Ours: form a low ring around the off-tank, leaving the boss clear.
          const tank = gather ? c.player : { x: 0, z: 5 };
          const k = Math.min(1, 3 * dt);
          u.x += (tank.x + Math.sin(a.slot * Math.PI / 6) * 2 - u.x) * k;
          u.z += (tank.z + Math.cos(a.slot * Math.PI / 6) * 2 - u.z) * k;
        }
      }
      if (this.t + 1e-7 < a.next) continue;
      switch (a.kind) {
        case 'Fire':
          a.next += 3;
          this.hurt(538, 'Flame Nova');
          this.onImpact(u, 18, 0xff6430);
          break;
        case 'Water':
          a.next += 16;
          if (!this.find('bubble')) this.spawn('bubble', 'Crushing Waters', { x: 0, z: -7 }, 2300, 1.5);
          break;
        case 'Earth':
          a.next += 2.5;
          if (this.pairs > 0) { this.pairs--; this.pair(); }
          break;
        case 'rumble':
          a.next += 1.5;
          if (a.gathered) c.enemySwingAtPlayer(u, 365);
          break;
      }
    }
  }
  private setPower(n: number) {
    this.stacks = n;
    if (n === 0) { this.c.removeAura(this.c.player, power); return; }
    this.review.peak = Math.max(this.review.peak, n);
    this.c.applyAura(this.c.player, { id: power, name: 'Power Overwhelming', icon: 'spell_shadow_shadowworddominate',
      stacks: n, duration: Infinity, haste: n * 0.03, rangedHaste: n * 0.03, castHaste: n * 0.03, freeCasts: true });
  }
  private summonTears() {
    this.nextWave += 40.2;
    for (const x of [-4, 0, 4]) {
      const p = { x, z: x ? -2 : -4.5 };
      if (!this.adds.some(a => distance(a.unit, p) < 1)) this.spawn('tear', 'Corrupted Tear', p, 9999, 2);
    }
  }
  private empower(initial: number) {
    // Three new carriers per cast. Prefer a free trainee, never restart
    // an existing stack sequence when the next application lands.
    let left = 3;
    for (let slot = 0; slot < 10 && left > 0; slot++) {
      if (this.carriers.some(a => a.slot === slot)) continue;
      this.carriers.push({ slot, stacks: initial, next: this.t + 3, until: slot === 0 ? Infinity : this.t + 55.9 });
      this.pulse(slot, initial);
      left--;
    }
  }
  private pulse(slot: number, stacks: number) {
    // 4,107 unambiguous self hits: 41 per stack, including the application.
    if (slot === 0) {
      this.setPower(stacks);
      if (this.crowded) this.review.splashes++;
      this.hurt(41 * stacks, 'Power Overwhelming');
    } else if (slot <= this.allies.length && distance(this.allies[slot - 1], this.c.player) < this.spread) {
      this.hurt(41 * stacks, 'Power Overwhelming');
    }
  }
  private wellTick(dt: number) {
    const c = this.c;
    if (this.t + 1e-7 >= this.nextWave) this.summonTears();
    for (let i = this.carriers.length - 1; i >= 0; i--) {
      const a = this.carriers[i];
      if (a.until <= this.t) this.carriers.splice(i, 1);
      else if (this.t + 1e-7 >= a.next) {
        a.next += 3;
        this.pulse(a.slot, ++a.stacks);
      }
    }
    if (this.t + 1e-7 >= this.nextPower) {
      this.empower(1);
      this.nextPower += 30.4;
    }
    const pool = this.pools.findIndex(p => distance(c.player, p) <= poolRadius);
    if (this.stacks > 0 && pool >= 0) {
      this.pools.splice(pool, 1);
      this.carriers.splice(this.carriers.findIndex(a => a.slot === 0), 1);
      this.review.cleanses++;
      this.setPower(0);
      this.onImpact(c.player, 4, 0x66ffad);
    }
    if (this.t + 1e-7 >= this.nextCast) {
      this.nextCast += 28;
      this.hurt(1522, 'Merciless Flood');
      this.onImpact(this.boss, 38, 0x469bff);
    }
    if (this.tank && this.t + 1e-7 >= this.nextPress) {
      // The fourth and eighth presses slip behind other mechanics.
      this.nextPress = pressTimes[++this.press] ?? this.nextPress + 18;
      this.hurt(2412, 'Hydraulic Press', true);
    }
    if (this.exposed && this.t + 1e-7 >= this.nextSwell) {
      this.nextSwell = this.t + 7.3;
      this.hurt(1105, 'Violent Swell');
      this.review.swells++;
    }
    if (this.tank && !this.exposed && this.t >= this.nextSwing) {
      this.nextSwing = this.t + c.enemySwingTime(this.boss);
      c.enemySwingAtPlayer(this.boss, 2457);
    }
    for (const a of this.adds) {
      if (this.t >= a.next) {
        a.next += 2;
        if (this.tank) c.enemySwingAtPlayer(a.unit, 1167);
      }
      c.damageUnit(a.unit, dt * a.unit.maxHealth / 17.3);
    }
    // Guide only. The longest kill in this pack ended at 238.7 s.
    if (this.t + 1e-7 >= 300) this.hurt(100000, 'Enrage');
  }
  update(dt: number) {
    if (!this.phase || this.over || dt <= 0) return;
    this.t += dt;
    const c = this.c, p = c.player, b = this.boss;
    if (p.health <= 0) return this.finish(false);
    this.reap();
    c.damageUnit(b, b.maxHealth / (this.well ? 210.7 : 251.3) * dt);
    if (b.health <= 0) return this.finish(true);
    if (this.well) this.wellTick(dt);
    else this.elder(dt);
    this.reap();
    if (p.health <= 0) return this.finish(false);
    if (!this.well && this.t >= this.healAt && p.health < p.maxHealth - 150) {
      // Ours: a trapped healer loses 687 per tick of support. Reserve
      // healing for the tank even while the raid is breaking the prison.
      const heal = this.tank ? 2600 : 1100;
      c.healPlayer(this.crowded ? 0 : heal - (this.find('bubble') ? 687 : 0));
      this.healAt = this.t + 1.5;
    } else if (this.well && this.t >= this.healAt && p.health < p.maxHealth - 150) {
      // Ours: support tapers off above 20 stacks. Cleanse before the
      // observed median peak of 32. Leaving melee costs the tank support.
      const scale = Math.max(0, Math.min(1, (32 - this.stacks) / 12));
      if (!this.exposed) c.healPlayer(Math.round((this.tank ? 2350 : 750) * scale));
      this.healAt = this.t + 1.5;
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
