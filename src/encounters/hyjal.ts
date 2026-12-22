// What the thirteen fights of Hyjal Summit share: clocks taken from the logs,
// casts you can see coming, circles and cones on the floor, marks to carry away,
// adds with a goal, interrupts, pushes, and a review the fight writes itself.
// Sources: research/hyjal.md. The add-on compiles this too, so lists stay ordered.
import type { Combat } from '../engine/combat';
import type { Hit, Unit } from '../engine/types';
import { unitSpeed } from '../engine/slows';
import { distance, yd } from './deeps';
import { interrupts, summitJobs, summitNames, type SummitId } from './hyjal-jobs';
import type { Point } from './onyxia';
import { PrisonFight, enemy, type Role } from './prison';

export const gold = 0xffce43, red = 0xff4b40, blue = 0x56e8ff, purple = 0xbe55ff, green = 0x68ffab, orange = 0xff9135, white = 0xf2f6ff;
export const at = (x: number, z: number): Point => ({ x, z });
export const seconds = (t: number) => Math.max(0, t).toFixed(1) + 's';
export const polar = (r: number, a: number, from: Point = { x: 0, z: 0 }): Point => at(from.x + r * Math.sin(a), from.z + r * Math.cos(a));
export const angle = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z);
export const between = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Something about to land: a circle, or a cone when it has an `arc` (half its width, radians). */
export interface Spot extends Point {
  name: string; r: number; at: number; color: number;
  hit: number; physical?: boolean;
  arc?: number; dir?: number;
  /** Moves with you until it lands. */
  follows?: boolean;
  /** Moves with someone else until it lands. */
  on?: Point;
  /** Counted in the review only if it was yours to dodge. */
  counts: boolean;
  land?: (inside: boolean, s: Spot) => void;
  /** Damage each second while it lasts, for channels. */
  every?: number; until?: number;
}
/** Ground that stays: acid, fire, a hurricane. */
export interface Zone extends Point {
  name: string; r: number; color: number; until: number; starts?: number;
  hit: number; every: number; grow?: number;
}
/** On you, and it goes off. */
export interface Mark { name: string; r: number; at: number; color: number; done: (clear: boolean) => void; hint: string; tick?: () => void; every?: number; next?: number; goal?: Point; release?: () => boolean }
export interface Mob {
  kind: string; unit: Unit; speed: number; born: number;
  /** Raid damage a second on it, from `from` seconds after it appears. */
  assist: number; from: number;
  goal?: (m: Mob) => Point | null;
  reach?: number; arrive?: (m: Mob) => void;
  gone?: (m: Mob, killed: boolean) => void;
  /** Melee on you while you hold it. */
  swing?: { hit: number; every: number; at: number };
  yours: boolean;
}
interface Clock { owner?: Unit; name: string; at: number; list: number[]; gap: number; n: number; run: (n: number) => void; show: boolean; lead?: { seconds: number; hint: string } }
interface Casting { unit: Unit; name: string; from: number; at: number; done: () => void; kicked?: () => void; mine: boolean }
/** Damage over time on you, until it runs out or someone removes it. */
interface Dot { name: string; hit: number; every: number; next: number; until: number; physical: boolean }
interface Tally { label: string; good: number; of: number; tip: string }

export abstract class SummitFight extends PrisonFight {
  readonly spots: Spot[] = [];
  readonly zones: Zone[] = [];
  readonly mobs: Mob[] = [];
  readonly casts: Casting[] = [];
  mark: Mark | null = null;
  /** Where the raid stands. The view draws a raider at each. */
  raiders: Point[] = [];
  /** You have the boss (a tank trades it away). */
  holds = true;
  readonly dots: Dot[] = [];
  protected clocks: Clock[] = [];
  protected tallies: Tally[] = [];
  protected nextUnit = 900;
  protected swingAt = 0;
  protected swingHit = 0;
  protected held = '';
  protected hint = '';
  protected urgent = false;
  private freeAt = 0;
  private tradeAt = 0;
  private ready: number[] = [];
  private push: { x: number; z: number; until: number } | null = null;
  private rooted: { x: number; z: number; until: number } | null = null;
  private away: { i: number; home: Point; until: number }[] = [];
  private burns: { name: string; next: number; seen: number }[] = [];

  protected constructor(c: Combat, readonly summit: SummitId, role: Role, boss: Unit, protected figure: string) {
    super(c, summit, role, boss, 'sun');
    this.startAt = this.tank ? at(0, -6) : at(0, -14);
    this.raiders = this.ring();
  }

  /** Whom the other tank holds, for the view: nobody while you have the boss. */
  get tanked(): Unit | null { const u = this.assignedBoss; return (this.tank && this.holds) || u.health <= 0 || !this.figures.some((f) => f.unit === u) ? null : u; }

  // --------------------------------------------------- for the bosses to use
  /** Melee at his back and a loose arc behind them. */
  protected ring(center: Point = this.boss): Point[] {
    // He looks at the tank: at you if you are one, else to the far side. The raid is behind him.
    const back = this.tank ? 0 : Math.PI, list: Point[] = [];
    for (const a of [0.6, -0.6, 1.15, -1.15]) list.push(polar(4.4, back + a, center));
    for (const a of [0.42, -0.42, 0.9, -0.9]) list.push(polar(18.5, back + a, center));
    return list;
  }
  protected clock(name: string, list: number[], gap: number, run: (n: number) => void, o: { show?: boolean; lead?: number; hint?: string } = {}): Clock {
    const k: Clock = { name, at: list.length ? list[0] : Infinity, list, gap, n: 0, run, show: o.show !== false };
    if (o.hint) k.lead = { seconds: o.lead ?? 3, hint: o.hint };
    this.clocks.push(k);
    return k;
  }
  /** A cast on a clock. The list has the seconds each cast ends, as the logs give them. */
  protected timed(name: string, ends: number[], gap: number, length: number, done: (n: number) => void, o: { unit?: () => Unit; when?: () => boolean; begin?: () => void; kicked?: () => void; show?: boolean; lead?: number; hint?: string } = {}): Clock {
    return this.clock(name, ends.map((t) => Math.max(0.1, t - length)), gap, (n) => {
      if (o.when && !o.when()) return;
      this.cast(o.unit ? o.unit() : this.assignedBoss, name, length, () => done(n), o.kicked);
      o.begin?.();
    }, o);
  }
  /** A blow for the tank who has the boss: what landed on tanks in the logs, before Defensive Stance's tenth. */
  protected strike(name: string, landed: number, physical = true): void { this.onImpact(this.assignedBoss, 0.01, white); this.hurt(landed / 0.9, name, physical); }
  /** The clocks of one enemy go with it. */
  protected silence(owner: Unit): void { this.clocks = this.clocks.filter((k) => k.owner !== owner); }
  protected stop(name: string): void { this.clocks = this.clocks.filter((k) => k.name !== name); }
  /** Push every clock that is still to come. */
  protected delay(name: string, by: number): void { for (const k of this.clocks) if (k.name === name) { k.at += by; k.list = k.list.map((t) => t + by); } }
  protected say(hint: string, urgent = false): void { if (!this.urgent || urgent) { this.hint = hint; this.urgent = this.urgent || urgent; } }

  protected cast(unit: Unit, name: string, length: number, done: () => void, kicked?: () => void): void {
    this.casts.push({ unit, name, from: this.t, at: this.t + length, done, kicked, mine: this.role.job === 'kick' });
  }
  casting(unit: Unit): Casting | undefined { return this.casts.find((k) => k.unit === unit); }
  protected spot(s: Omit<Spot, 'color' | 'counts'> & { color?: number; counts?: boolean }): Spot {
    const full: Spot = { ...s, color: s.color ?? red, counts: s.counts ?? true };
    this.spots.push(full);
    return full;
  }
  protected zone(z: Zone): Zone { this.zones.push(z); return z; }
  inside(s: Spot, p: Point): boolean {
    const d = distance(s, p);
    return d <= s.r && (s.arc === undefined || d < 0.5 || between(angle(s, p), s.dir ?? 0) <= s.arc);
  }
  protected tally(label: string, good: boolean, tip: string): void {
    let row = this.tallies.find((x) => x.label === label);
    if (!row) { row = { label, good: 0, of: 0, tip }; this.tallies.push(row); }
    row.of++;
    this.review.attempts++;
    if (good) { row.good++; this.review.good++; } else this.review.misses++;
  }
  /** The nearest raider, in meters. */
  get nearest(): number { let d = Infinity; for (const p of this.raiders) d = Math.min(d, distance(p, this.player)); return d; }
  /** Somewhere near you a raider could have been standing. */
  protected near(r: number): Point {
    const a = 2 * Math.PI * this.c.random(), p = polar(r * Math.sqrt(this.c.random()), a, this.player), far = Math.sqrt(p.x * p.x + p.z * p.z);
    const max = this.room.radius - 3;
    return far > max ? at(p.x * max / far, p.z * max / far) : p;
  }
  protected anywhere(min: number, max: number): Point { return polar(min + (max - min) * this.c.random(), 2 * Math.PI * this.c.random()); }
  protected stun(length: number, why: string): void {
    this.held = why;
    this.freeAt = Math.max(this.freeAt, this.t + length);
    this.c.encase(why);
  }
  protected free(): void { this.freeAt = 0; this.held = ''; this.c.cocooned = false; }
  get stunned(): boolean { return this.held !== ''; }
  protected root(length: number): void { this.rooted = { x: this.player.x, z: this.player.z, until: this.t + length }; }
  get isRooted(): boolean { return this.rooted !== null; }
  protected dot(name: string, hit: number, every: number, length: number, physical = false): void {
    for (let i = this.dots.length - 1; i >= 0; i--) if (this.dots[i].name === name) this.dots.splice(i, 1);
    this.dots.push({ name, hit, every, next: this.t + every, until: this.t + length + 0.05, physical });
  }
  protected cure(name: string): void { for (let i = this.dots.length - 1; i >= 0; i--) if (this.dots[i].name === name) this.dots.splice(i, 1); }
  /** The whole raid takes it, and so do you if you are within `r` of its source. */
  protected blast(name: string, hit: number, from: Point = this.boss, r = Infinity, physical = false, color = orange): boolean {
    this.onImpact(from, r === Infinity ? 24 : Math.min(r, 30), color);
    if (distance(from, this.player) > r) return false;
    this.hurt(hit, name, physical);
    return true;
  }
  /** Is it you this time? Always for the job that practices it. */
  protected chosen(chance: number, job: string = 'mark'): boolean { return this.role.job === job || this.c.random() < chance; }
  /** One of the raid who stands there on their own feet. */
  protected raider(ranged = false): number { const from = ranged ? 4 : 0; return from + Math.floor(this.c.random() * (this.raiders.length - from)); }
  /** A raider walks off with something and comes back later. */
  protected send(i: number, to: Point, length: number): void {
    if (this.away.some((x) => x.i === i)) return;
    this.away.push({ i, home: this.raiders[i], until: this.t + length });
    this.raiders[i] = to;
  }
  /** Everyone takes up new places. */
  protected gather(center: Point): void { this.away = []; this.raiders = this.ring(center); }
  /** Another enemy steps into the fight, or out of it, and keeps its health. */
  protected enter(unit: Unit, figure: string): void {
    if (this.figures.some((f) => f.unit === unit)) return;
    this.figures.push({ unit, shape: 'raider', figure });
    this.c.targets.push(unit);
  }
  protected leave(unit: Unit): void {
    const health = unit.health;
    if (!this.figures.some((f) => f.unit === unit)) return;
    this.remove(unit);
    unit.health = health;
  }
  protected wear(unit: Unit, figure: string): void { for (const f of this.figures) if (f.unit === unit) f.figure = figure; }
  protected aim(unit: Unit): void { if (this.c.target === unit) return; this.c.target = unit; if (this.phase) this.c.startAutoAttack(); }
  protected fear(length: number): void { this.c.fearedUntil = this.c.t + length; }
  /** Carried `d` meters away from a point (or along an angle) in half a second. */
  protected knock(from: Point | number, d: number): void {
    const a = typeof from === 'number' ? from : angle(from, this.player);
    this.push = { x: Math.sin(a) * d / 0.5, z: Math.cos(a) * d / 0.5, until: this.t + 0.5 };
  }
  /** Moves you by this much this tick (wind, a pull). */
  protected drift(x: number, z: number): void {
    const p = this.player;
    p.x += x; p.z += z;
    const far = Math.sqrt(p.x * p.x + p.z * p.z), max = this.edge;
    if (far > max) { p.x *= max / far; p.z *= max / far; }
  }
  /** How far out you can be pushed. */
  protected get edge() { return this.room.radius - 1; }
  /** The other tank has him for a while. */
  protected trade(length: number): void { if (this.tank) { this.holds = false; this.tradeAt = this.t + length; } }
  protected walk(u: Point, to: Point, step: number): boolean {
    const d = distance(u, to);
    if (d <= step) { u.x = to.x; u.z = to.z; return true; }
    u.x += (to.x - u.x) * step / d; u.z += (to.z - u.z) * step / d;
    return false;
  }

  protected spawn(kind: string, figure: string, name: string, hp: number, where: Point, o: Partial<Omit<Mob, 'kind' | 'unit' | 'born'>> & { radius?: number; slowable?: boolean; life?: number } = {}): Mob {
    const unit = enemy(this.nextUnit++, name, hp, o.radius ?? 1);
    unit.x = where.x; unit.z = where.z;
    unit.level = 62;
    unit.slowable = o.slowable ?? false;
    unit.facing = angle(where, this.player);
    // `life`: the seconds it lasted in the logs with the whole raid on it.
    const from = o.from ?? 1.5;
    const m: Mob = { kind, unit, born: this.t, speed: o.speed ?? 0, assist: o.assist ?? (o.life ? hp / Math.max(1, o.life - from) : 0), from,
      goal: o.goal, reach: o.reach, arrive: o.arrive, gone: o.gone, swing: o.swing, yours: o.yours ?? true };
    this.mobs.push(m);
    this.figures.push({ unit, shape: 'raider', figure });
    this.c.targets.push(unit);
    return m;
  }
  protected dismiss(m: Mob, killed: boolean): void {
    const i = this.mobs.indexOf(m);
    if (i < 0) return;
    this.mobs.splice(i, 1);
    for (let k = this.casts.length - 1; k >= 0; k--) if (this.casts[k].unit === m.unit) this.casts.splice(k, 1);
    const target = this.c.target === m.unit;
    this.remove(m.unit);
    if (target) { this.c.target = this.priority ?? this.assignedBoss; if (this.c.target.health > 0) this.c.startAutoAttack(); }
    m.gone?.(m, killed);
  }
  of(kind: string): Mob[] { return this.mobs.filter((m) => m.kind === kind); }
  /** What your job says to hit now, when it is not the boss: gold marks it. */
  get priority(): Unit | undefined { return this.role.job === 'boss' || this.tank ? undefined : this.mobs.filter((m) => m.yours).map((m) => m.unit)[0]; }
  /** Raid damage on whoever it is working on: `share` of the fight's health takes this long. */
  protected raid(u: Unit, share: number, length: number, dt: number): void {
    this.c.damageUnit(u, share * u.maxHealth / length * (u.incomingScale ?? 1) * dt);
  }
  /** From tables of the time each tenth of its health took, top first. */
  protected pace(u: Unit, tenths: number[], dt: number): void {
    const i = Math.min(tenths.length - 1, Math.max(0, Math.floor((1 - u.health / u.maxHealth) * tenths.length)));
    this.raid(u, 1 / tenths.length, tenths[i], dt);
  }
  /** Straight to a later part of the fight. */
  protected skip(to: number): void {
    this.t = to;
    for (const k of this.clocks) while (k.at < to) { k.n++; k.at = k.n < k.list.length ? k.list[k.n] : k.at + k.gap; }
    this.swingAt = to + 2;
  }
  protected face(u: Unit): void { if (!this.casting(u)) u.facing = this.tank && this.holds ? angle(u, this.player) : u.facing; }

  // ------------------------------------------------------------ the machine
  protected abstract open(): void;
  protected abstract act(dt: number): void;
  protected abstract status(): string;
  protected column(u: Unit): number { return u === this.boss ? 0 : 1; }
  /** The columns of the comparison with the logs. */
  protected labels = ['Boss', 'Adds'];
  /** How many first kills the numbers come from. */
  protected kills = 20;

  protected setup(): void {
    this.spots.length = this.zones.length = this.mobs.length = this.casts.length = 0;
    this.clocks = [];
    this.tallies = [];
    this.mark = null;
    this.push = this.rooted = null;
    this.away = [];
    this.burns = [];
    this.dots.length = 0;
    this.holds = true;
    this.held = this.hint = '';
    this.urgent = false;
    this.freeAt = this.tradeAt = 0;
    this.nextUnit = 900;
    this.swingAt = 2;
    this.ready = interrupts.map(() => 0);
    this.figures[0].figure = this.figure;
    this.open();
    this.raiders = this.ring();
  }
  noteDamage(h: Hit): void {
    super.noteDamage(h);
    if (this.phase && !this.over && h.amount > 0) this.struck(h);
  }
  /** You hit something: thorns answer here. */
  protected struck(_h: Hit): void {}

  private kicks(): void {
    let used = false;
    for (let i = 0; i < interrupts.length; i++) {
      const left = this.c.ability(interrupts[i]) ? this.c.cooldownLeft(interrupts[i]).left : 0;
      if (left > this.ready[i] + 0.2) used = true;
      this.ready[i] = left;
    }
    if (!used) return;
    const k = this.casts.find((x) => x.kicked !== undefined && x.unit === this.c.target);
    if (!k) return;
    this.casts.splice(this.casts.indexOf(k), 1);
    this.tally(k.name + ' interrupted', true, 'Use your interrupt before the cast ends.');
    k.kicked?.();
  }

  protected tick(dt: number): void {
    const p = this.player;
    if (this.held !== '' && this.t >= this.freeAt) this.free();
    if (!this.holds && this.t >= this.tradeAt) this.holds = true;
    if (this.push) {
      this.drift(this.push.x * dt, this.push.z * dt);
      if (this.t >= this.push.until) this.push = null;
    }
    if (this.rooted) {
      if (this.t >= this.rooted.until) this.rooted = null;
      else { p.x = this.rooted.x; p.z = this.rooted.z; }
    }
    for (let i = this.away.length - 1; i >= 0; i--) if (this.t >= this.away[i].until) { this.raiders[this.away[i].i] = this.away[i].home; this.away.splice(i, 1); }
    for (let i = this.dots.length - 1; i >= 0; i--) {
      const d = this.dots[i];
      if (d.next > d.until) { this.dots.splice(i, 1); continue; }
      if (this.t >= d.next) { d.next += d.every; this.hurt(d.hit, d.name, d.physical); }
    }
    this.kicks();
    for (const k of [...this.clocks]) if (this.t >= k.at && this.clocks.indexOf(k) >= 0) {
      const n = k.n++;
      k.at = k.n < k.list.length ? k.list[k.n] : k.at + k.gap;
      k.run(n);
    }
    for (let i = this.casts.length - 1; i >= 0; i--) {
      const k = this.casts[i];
      if (k.unit.health <= 0) { this.casts.splice(i, 1); continue; }
      // Someone else's interrupt: late enough for you to have done it.
      if (k.kicked && !k.mine && this.t >= k.from + 0.7 * (k.at - k.from)) { this.casts.splice(i, 1); k.kicked(); continue; }
      if (this.t < k.at) continue;
      this.casts.splice(i, 1);
      if (k.kicked && k.mine) this.tally(k.name + ' interrupted', false, 'Use your interrupt before the cast ends.');
      k.done();
    }
    this.act(dt);
    if (this.over) return;
    for (let i = this.spots.length - 1; i >= 0; i--) {
      const s = this.spots[i];
      if (s.follows) { s.x = p.x; s.z = p.z; }
      else if (s.on) { s.x = s.on.x; s.z = s.on.z; }
      if (this.t < s.at) continue;
      const inside = this.inside(s, p) && p.health > 0;
      if (s.until !== undefined && s.every !== undefined) {
        // A channel: a hit every so often until it ends.
        if (inside) this.hurt(s.hit, s.name, s.physical);
        s.at += s.every;
        if (inside) s.counts = true;
        if (s.at <= s.until) continue;
      } else if (inside && s.hit > 0) this.hurt(s.hit, s.name, s.physical);
      this.spots.splice(i, 1);
      if (s.arc === undefined) this.onImpact(s, s.r, s.color);
      s.land?.(inside, s);
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (this.t >= z.until) { this.zones.splice(i, 1); continue; }
      if (z.grow) z.r += z.grow * dt;
      if (this.t < (z.starts ?? 0) || distance(z, p) > z.r) continue;
      // Two pools of the same thing burn like one.
      let b = this.burns.find((x) => x.name === z.name);
      if (!b) { b = { name: z.name, next: 0, seen: -1 }; this.burns.push(b); }
      if (b.seen !== this.t) { b.seen = this.t; this.review.ground += dt; }
      if (this.t >= b.next) { b.next = this.t + z.every; this.hurt(z.hit, z.name); }
    }
    const k = this.mark;
    if (k) {
      if (k.tick && k.every && this.t >= (k.next ?? 0)) { k.next = this.t + k.every; k.tick(); }
      if (this.t >= k.at || k.release?.()) { this.mark = null; k.done(this.nearest >= k.r); }
    }
    for (const m of [...this.mobs]) {
      const u = m.unit;
      if (u.health > 0 && this.t >= m.born + m.from) this.c.damageUnit(u, m.assist * (u.incomingScale ?? 1) * dt);
      if (u.health <= 0) { this.dismiss(m, true); continue; }
      const goal = m.goal?.(m);
      if (goal) {
        if (distance(u, goal) > 0.3) u.facing = angle(u, goal);
        if (distance(u, goal) <= (m.reach ?? 0.4)) { if (m.arrive) { m.arrive(m); if (this.mobs.indexOf(m) < 0) continue; } }
        else if (m.speed > 0) this.walk(u, goal, m.speed * unitSpeed(this.c, u) * dt);
      }
      if (m.swing && this.t >= m.swing.at && distance(u, p) <= 5) { m.swing.at = this.t + m.swing.every; this.c.enemySwingAtPlayer(u, m.swing.hit); }
    }
    const b = this.assignedBoss;
    if (this.tank && this.holds && this.swingHit > 0 && b.health > 0 && this.t >= this.swingAt && distance(p, b) <= 7) {
      this.swingAt = this.t + this.c.enemySwingTime(b);
      this.onImpact(b, 0.01, white);
      this.c.enemySwingAtPlayer(b, this.swingHit);
    }
    if (p.health <= 0) this.review.cause = this.review.cause || 'Melee';
  }
  /** Held or stunned here, you can still be healed. */
  protected get unreachable(): boolean { return false; }
  /** In something that hurts. */
  protected get soaked(): boolean { return this.zones.some((z) => this.t >= (z.starts ?? 0) && distance(z, this.player) <= z.r); }

  protected draw(): void {
    const p = this.player;
    for (const z of this.zones) this.cue('field', z, z.r, z.color);
    for (const s of this.spots) {
      if (s.arc !== undefined) this.cues.push({ sign: 'cone', x: s.x, z: s.z, r: s.r, color: s.color, arc: s.arc, end: polar(1, s.dir ?? 0, s) });
      else this.cue(s.follows ? 'ring' : 'field', s, s.r, s.color);
    }
    for (const r of this.raiders) this.cue('friend', r, 0.6, blue);
    const first = this.priority;
    if (first && first !== this.boss) this.cue('arrow', first, first.radius + 0.5, gold);
    if (this.mark) {
      const clear = this.nearest >= this.mark.r;
      this.cue('ring', p, this.mark.r, clear ? green : red);
      if (this.mark.goal) { this.cue('arrow', this.mark.goal, 1.6, gold); }
    }
    this.title = this.status();
    const cast = this.casts.length ? this.casts[this.casts.length - 1] : undefined;
    if (cast) this.title = cast.name + ' · ' + seconds(cast.at - this.t);
    else {
      let next: Clock | undefined;
      for (const k of this.clocks) if (k.show && k.at < Infinity && (!next || k.at < next.at)) next = k;
      if (next && next.at - this.t < 12) this.title += (this.title ? ' · ' : '') + next.name + ' ' + seconds(next.at - this.t);
    }
    this.detail = this.hint;
    this.danger = this.urgent;
    this.hint = '';
    this.urgent = false;
    for (const k of this.clocks) if (k.lead && k.at - this.t <= k.lead.seconds && !this.detail) this.detail = k.lead.hint;
    if (cast?.kicked && cast.mine) { this.detail = this.c.target === cast.unit ? 'Interrupt now!' : 'Target ' + cast.unit.name + ' and interrupt!'; this.danger = true; }
    if (this.mark) {
      const clear = this.nearest >= this.mark.r;
      this.detail = this.mark.hint + ' ' + seconds(this.mark.at - this.t);
      this.danger = !clear;
    }
    const hot = this.spots.find((s) => this.inside(s, p) && !s.follows);
    if (hot) { this.detail = 'Move out! ' + hot.name + ' ' + seconds(hot.at - this.t); this.danger = true; }
    if (this.soaked) { const z = this.zones.find((q) => this.t >= (q.starts ?? 0) && distance(q, p) <= q.r); this.detail = 'Leave ' + (z?.name ?? 'it') + '!'; this.danger = true; }
    if (this.rooted) { this.detail = 'Rooted · ' + seconds(this.rooted.until - this.t); this.danger = true; }
    if (this.held !== '') { this.detail = this.held + ' · ' + seconds(this.freeAt - this.t); this.danger = true; }
    if (this.tank && !this.holds && !this.danger) this.detail = 'The other tank has the boss · Yours again ' + seconds(this.tradeAt - this.t);
  }
  protected finish(won: boolean): void {
    const c = this.c;
    c.fearedUntil = -Infinity;
    this.held = '';
    const r = this.review, task = summitJobs(this.summit).choices.find((j) => j.id === this.role.job)!;
    const rows: [string, string, string | null][] = this.tallies.map((x) => [x.label, x.good + ' / ' + x.of, x.good === x.of ? null : x.tip]);
    rows.push(['Time in harmful ground', r.ground.toFixed(1) + 's', r.ground > 2 ? 'Walk out as soon as the floor changes color.' : null]);
    if (!won) rows.push(['Last hit', r.cause || 'Melee', null]);
    for (const x of this.extra()) rows.push(x);
    r.script = { title: summitNames[this.summit] + (won ? this.victory : ' · Wipe'), labels: this.labels, task: task.name + ' · ' + task.description, rows,
      notes: [this.kills + ' first kills on Warcraft Logs, after the December hotfixes. The raid, its healing and where things land are simulated.'] };
    super.finish(won);
  }
  protected victory = ' defeated';
  protected extra(): [string, string, string | null][] { return []; }
}
export { yd, distance };
