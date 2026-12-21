// Solo challenge. Reference mechanics and training assumptions in research/umbrinoth.md.
import type { Combat } from '../engine/combat';
import type { Unit } from '../engine/types';
import type { Point } from './onyxia';
import { distance, yd } from './deeps';
import { PrisonFight, enemy, type Role } from './prison';

const gold = 0xffd35b, green = 0x93ff83, red = 0xff5134, cyan = 0x72deff, orange = 0xff9135;
export const slashRadius = 10 * yd;
export const slashAngle = Math.PI * 0.27;
const levels = [80, 60, 40, 20];
const spot = (p: Point) => ({ x: p.x, z: p.z });
const seconds = (t: number) => Math.max(0, t).toFixed(1) + 's';
type Kind = 'spark' | 'guard' | 'hound';
type Add = { kind: Kind; unit: Unit; attack: number; blink: number; lane: number; casts: number; destination?: Point };
type Mark = 'Doom' | 'Chaos';
type Infernal = Point & { until: number; pulse: number };
type Rain = Point & { start: number; left: number; tick: number };
const units = {
  spark: { name: 'Fel Imp', count: 4, hp: 5250, x: -7 },
  guard: { name: 'Enraged Felguard', count: 1, hp: 24000, x: -4.25 },
  hound: { name: 'Felhunter', count: 4, hp: 5600, x: 7 },
};

export class UmbrinothFight extends PrisonFight {
  readonly adds: Add[] = [];
  readonly infernals: Infernal[] = [];
  private portals: (Point & { until: number })[] = [];
  private nextId = 710;
  private slashNumber = 0;
  private vulnerable = 0;
  private slashAt = 0;
  private rainAt = 0;
  private markAt = 0;
  private nextMark: Mark = 'Doom';
  private markEnd = 0;
  private clearTime = 0;
  private flameAt = 0;
  private moveTo?: Point;
  private swing = 0;
  private caveAt = Infinity;
  private stunnedUntil = 0;
  private deadline = 510;
  private flash = 0;
  private feedback = '';
  mark?: Mark;
  rain?: Rain;
  constructor(c: Combat, role: Role) {
    super(c, 'umbrinoth', role, enemy(700, 'Umbrinoth', 2260000, 3.35), 'forge');
    const close = this.tank || role.job === 'doom' || role.job === 'chaos';
    this.startAt = { x: 0, z: close ? -5 : -15 };
  }
  private get stats() { return this.review.legion!; }
  get stack() { return { x: this.boss.x, z: this.boss.z - 5 }; }
  get assigned() { return this.tank || this.slashNumber % 2 === (this.role.job === 'second' ? 1 : 0); }
  get inFront() {
    const d = distance(this.boss, this.player);
    return d > 0 && d <= slashRadius && this.boss.z - this.player.z >= d * Math.cos(slashAngle);
  }
  private get allies() {
    const p = this.stack;
    return [p, { x: p.x - 1.7, z: p.z + 0.5 }, { x: p.x + 1.7, z: p.z + 0.5 }];
  }
  private clearOfRaid(p: Point, r: number) { return this.allies.every(a => distance(a, p) > r); }
  protected setup() {
    this.review.legion = { marks: 0, cleared: 0, rain: 0, waves: 0, kills: 0, enraged: false };
    Object.assign(this.boss, { x: 0, z: 0, facing: Math.PI });
    this.adds.length = this.infernals.length = this.portals.length = 0;
    this.mark = this.rain = this.moveTo = undefined;
    this.slashNumber = this.vulnerable = this.flash = this.markEnd = this.clearTime = this.stunnedUntil = 0;
    this.caveAt = Infinity;
    this.swing = 2;
    this.slashAt = 10;
    this.rainAt = 30;
    this.markAt = 10;
    this.nextMark = 'Doom';
    this.deadline = 510;
  }
  protected begin() {
    const job = this.role.job;
    if (job === 'doom' || job === 'chaos') {
      this.nextMark = job === 'doom' ? 'Doom' : 'Chaos';
      this.markAt = 0;
      this.startMark();
      this.slashAt = 16;
    }
    if (job === 'focus' || job === 'wave') {
      const last = job === 'focus';
      this.boss.health = Math.min(this.boss.health, this.boss.maxHealth * (last ? 0.2 : 0.8));
      this.deadline = last ? 100 : 410;
      this.phase = last ? 4 : 1;
      this.openWave();
    }
  }
  private notify(text: string) { this.feedback = text; this.flash = this.t + 2; }
  private startMark() {
    this.mark = this.nextMark;
    this.nextMark = this.mark === 'Doom' ? 'Chaos' : 'Doom';
    this.markEnd = this.markAt + 10;
    this.flameAt = this.markAt + 1;
    this.markAt += 40;
    this.clearTime = 0;
    this.stats.marks++;
  }
  private marks(dt: number) {
    if (this.t >= this.markAt) this.startMark();
    if (!this.mark) return;
    if (this.mark === 'Doom') {
      this.clearTime = this.clearOfRaid(this.player, 3 * yd) ? this.clearTime + dt : 0;
      if (this.clearTime >= 1 && this.t <= this.markEnd) {
        this.stats.cleared++;
        this.mark = undefined;
        this.onImpact(this.player, 3 * yd, green);
        this.notify('Doom dispelled');
      } else if (this.t >= this.markEnd) {
        this.mark = undefined;
        this.hurt(50000, 'Mark of Doom');
      }
    } else {
      if (this.t >= this.flameAt) {
        this.pools.push({ ...spot(this.player), starts: this.t + 0.5, until: this.t + 35, r: 1.8 });
        this.flameAt++;
      }
      if (this.t >= this.markEnd) {
        const safe = this.clearOfRaid(this.player, 10 * yd);
        if (safe) this.stats.cleared++;
        this.notify(safe ? 'Infernal clear · Move out' : 'Infernal too close!');
        this.infernals.push({ ...spot(this.player), until: this.t + 55, pulse: this.t + 3 });
        this.mark = undefined;
        if (!safe || this.pools.some(p => distance(this.stack, p) <= p.r + 1)) {
          this.moveTo = { x: this.boss.x >= 0 ? -12 : 12, z: -5 };
        }
      }
    }
  }
  private relocate(dt: number) {
    const p = this.moveTo;
    if (!p || (this.tank && distance(this.player, p) > 6)) return;
    const delta = p.x - this.boss.x;
    this.boss.x += Math.sign(delta) * Math.min(Math.abs(delta), dt * 5);
    if (Math.abs(p.x - this.boss.x) < 0.01) this.moveTo = undefined;
  }
  private slash() {
    const covered = this.inFront;
    const correct = covered === this.assigned;
    this.review.attempts++;
    if (correct) this.review.good++;
    if (covered) {
      this.hurt(8435 / 5 * (this.t < this.vulnerable ? 1.5 : 1), 'Infernal Slash');
      this.vulnerable = this.t + 20;
    } else if (this.assigned) {
      // A missed assignment strains the raid. A tank away from the group takes an unshared hit.
      this.hurt(this.tank ? 8435 : 2800, 'Unshared Slash');
    }
    this.onImpact(this.stack, 5, correct ? green : red);
    this.notify(correct ? 'Slash handled' : covered ? 'Wrong soak group!' : 'Missed your soak!');
    this.slashNumber++;
    this.slashAt += 19.8;
  }
  private weather() {
    if (!this.rain && this.t >= this.rainAt - 3) {
      this.rain = { ...spot(this.player), start: this.rainAt, tick: this.rainAt, left: 12 };
      this.rainAt += 30;
    }
    const r = this.rain;
    if (r && this.t >= r.tick) {
      if (distance(this.player, r) <= 6) {
        this.stats.rain++;
        this.hurt(422, 'Rain of Chaos');
      }
      r.tick += 0.5;
      if (!--r.left) this.rain = undefined;
    }
    for (let i = this.infernals.length - 1; i >= 0; i--) {
      const a = this.infernals[i];
      if (this.t >= a.until) this.infernals.splice(i, 1);
      else if (this.t >= a.pulse) {
        a.pulse += 3;
        this.onImpact(a, 10 * yd, orange);
        if (distance(this.player, a) <= 10 * yd) this.hurt(1718, 'Hellfire');
      }
    }
  }
  private summon(kind: Kind) {
    const spec = units[kind];
    const center = { x: this.boss.x + spec.x, z: kind === 'guard' ? -6 : 1.5 };
    this.portals.push({ ...center, until: this.t + 6 });
    for (let i = 0; i < spec.count; i++) {
      const u = enemy(this.nextId++, spec.name, spec.hp, kind === 'guard' ? 1.5 : 0.9);
      u.level = 61;
      u.armor = 1950;
      u.x = center.x + (i - (spec.count - 1) / 2) * 2.15;
      u.z = kind === 'guard' ? -7.6 : -2 - 2.2 * (i % 2);
      this.add(u, kind);
      this.adds.push({ kind, unit: u, lane: i, casts: 0, attack: this.t + 2 + i * 0.45, blink: this.t + 8 + 4 * i });
    }
  }
  private openWave() {
    const level = levels[this.phase - 1];
    this.stats.waves++;
    if (level === 80 || level === 20) this.summon('spark');
    if (level === 60 || level === 20) this.summon('guard');
    if (level === 40 || level === 20) this.summon('hound');
    if (level === 20) this.caveAt = this.t + 20;
    this.phase++;
    this.notify('Nether Tear · ' + level + '%');
  }
  private reinforcements(dt: number) {
    while (this.phase <= 4 && this.boss.health <= this.boss.maxHealth * levels[this.phase - 1] / 100) this.openWave();
    this.portals = this.portals.filter(p => p.until > this.t);
    for (const a of this.adds) {
      const u = a.unit;
      if (u.health <= 0) continue;
      if (a.kind === 'spark') {
        // Two imps blink at the trainee, two at simulated raiders on the flanks.
        if (!a.destination && this.t >= a.blink - 3)
          a.destination = a.lane % 2 ? { x: this.boss.x + (a.lane - 2) * 14, z: 3 } : spot(this.player);
        if (a.destination && this.t >= a.blink) {
          Object.assign(u, a.destination);
          this.onImpact(u, 10 * yd, red);
          if (distance(this.player, u) <= 10 * yd) this.hurt(2650, 'Phase Explosion');
          a.destination = undefined;
          a.blink += 25;
        }
      }
      if (this.t < a.attack) continue;
      if (a.kind === 'guard') {
        a.attack += 3;
        u.health = Math.min(u.maxHealth, u.health + 215);
        this.hurt(this.tank ? 650 : 310, 'Leeching Strike', true);
      } else {
        a.attack += a.kind === 'hound' ? 4 : 2.5;
        if (a.kind === 'hound') this.hurt(105, 'Felhunter', true);
        else if ((a.casts++ + a.lane) % 2 === 0) this.hurt(234, 'Fel Blast');
        else this.onImpact(this.allies[a.lane % 3], 1.4, orange);
      }
    }
    for (let i = this.adds.length - 1; i >= 0; i--) {
      if (this.adds[i].unit.health > 0) continue;
      this.remove(this.adds[i].unit);
      this.adds.splice(i, 1);
      this.stats.kills++;
    }
    const assist = this.adds.length && this.phase < 5 ? 520 : 0;
    if (assist) this.c.damageUnit(this.adds[0].unit, dt * assist);
    this.c.damageUnit(this.boss, dt * ((this.tank ? 4450 : 4250) - assist));
  }
  protected tick(dt: number) {
    if (this.stunnedUntil && this.t >= this.stunnedUntil) {
      this.c.cocooned = false;
      this.stunnedUntil = 0;
    }
    if (this.t >= this.caveAt) {
      this.caveAt = Infinity;
      this.c.encase('Cave In');
      this.stunnedUntil = this.t + 2;
      this.onImpact(this.boss, 30, gold);
    }
    this.stats.enraged = this.t >= this.deadline;
    if (this.t >= this.deadline + 10) { this.hurt(100000, 'Berserk'); return; }
    this.relocate(dt);
    if (this.t >= this.slashAt) this.slash();
    this.marks(dt);
    this.weather();
    this.reinforcements(dt);
    if (this.t >= this.swing) {
      const speed = (this.phase === 5 ? 1.15 : 1) * (this.stats.enraged ? 2.5 : 1);
      this.swing = this.t + this.c.enemySwingTime(this.boss) / speed;
      if (this.tank) this.c.enemySwingAtPlayer(this.boss, this.stats.enraged ? 1920 : 1420);
      else if (this.stats.enraged) this.hurt(1100, 'Berserk');
    }
  }
  protected draw() {
    const left = this.slashAt - this.t, safe = this.inFront === this.assigned;
    for (const a of this.allies) this.cue('friend', a, 0.55, cyan);
    for (const a of this.infernals) this.cue('infernal', a, 10 * yd, orange);
    for (const a of this.portals) this.cue('portal', a, 2, green);
    for (const a of this.adds) if (a.destination) this.cue('field', a.destination, 10 * yd, red);
    const deadline = Math.ceil(this.deadline - this.t);
    const remaining = Math.floor(deadline / 60) + ':' + String(deadline % 60).padStart(2, '0');
    const label = this.stats.enraged ? 'BERSERK' : 'Berserk ' + remaining;
    this.title = this.phase === 5 ? 'Burn boss · ' + label : 'Slash ' + seconds(left) + ' · ' + label;
    this.detail = this.t < this.flash ? this.feedback : this.phase === 5 ? 'Ignore adds' :
      this.adds.length ? 'Focus ' + this.adds[0].unit.name : 'Marks ' + seconds(this.markAt - this.t);
    if (this.adds.length && this.phase < 5) this.cue('arrow', this.adds[0].unit, 1.4, gold);
    if (this.rain) {
      const r = this.rain;
      this.cue('rain', r, 6, orange);
      if (distance(this.player, r) <= 6) {
        this.danger = true;
        this.detail = this.t < r.start ? 'Leave orange · ' + seconds(r.start - this.t) : 'Leave the rain!';
      }
    }
    if (this.adds.some(a => a.destination && distance(a.destination, this.player) <= 10 * yd)) {
      this.danger = true;
      this.detail = 'Leave red · Phase Explosion!';
    }
    if (this.infernals.some(a => distance(this.player, a) <= 10 * yd)) {
      this.detail = 'Leave Hellfire!';
      this.danger = true;
    }
    if (left <= 6 || !this.phase) {
      this.cue('slash', this.boss, slashRadius, this.assigned ? gold : red);
      if (this.assigned) this.cue('arrow', this.stack, 2.35, gold);
      this.title = (this.assigned ? 'Share in gold · ' : 'Avoid front · ') + seconds(left);
      if (!safe) this.danger = true;
    }
    if (this.moveTo) {
      this.cue('arrow', this.moveTo, 2.35, gold);
      this.detail = this.tank ? 'Move to fresh gold marker' : 'Follow the group';
    }
    if (this.mark) {
      const r = (this.mark === 'Chaos' ? 10 : 3) * yd;
      const clear = this.clearOfRaid(this.player, r);
      this.cue('ring', this.player, r, clear ? green : red);
      this.title = this.mark + ' · ' + seconds(this.markEnd - this.t);
      this.detail = this.mark === 'Chaos' ? 'Keep moving · Drop away from blue' :
        clear ? 'Hold for dispel' : 'Leave allies by 3 yd!';
      this.danger = !clear;
    }
    if (this.caveAt - this.t <= 4 || this.stunnedUntil) {
      this.title = this.stunnedUntil ? 'Stunned · ' + seconds(this.stunnedUntil - this.t) : 'Cave In · ' + seconds(this.caveAt - this.t);
      this.danger = true;
    }
  }
}
