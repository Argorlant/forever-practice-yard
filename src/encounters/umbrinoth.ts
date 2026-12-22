// Clocks and hits of the 15 ranked kills, see research/umbrinoth.md. Ours: targets,
// paths, warnings, healing and what the simulated raid does.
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
// `clear` is ours: the raid starts on a wave after 10 s and takes this long over it, which
// lands near the adds' logged lives (60, 56 and 73 s) and leaves some imps to blow up.
const units = {
  spark: { name: 'Fel Imp', count: 12, hp: 21525, x: -8, clear: 105 },
  guard: { name: 'Enraged Felguard', count: 1, hp: 75499, x: -4.25, clear: 56 },
  hound: { name: 'Felhunter', count: 4, hp: 33283, x: 7, clear: 75 },
};
// Medians of the nth cast. His other casts push a slash back from its 18.2 s, so no single gap fits.
const slashes = [12.1, 38.9, 56.9, 75.3, 103.1, 120.5, 138.7, 164.4, 183.7, 203.1, 229.9, 248.1, 268.1, 291.2, 310.6,
  330.5, 354.4, 373.8, 393.3, 418.6, 435.6, 456.3, 479.7, 502.8];
const markTimes = [15.6, 56.1, 100.8, 140.9, 181.7, 228.1, 268.2, 308.4, 354.5, 394.5, 434.8, 480.6];
/** Every slash did 10,047 before armor and shields, split among those in front. Nine of ten stood there. */
const slashTotal = 10047;
/** How long each fifth of his health took: to the portals at 80, 60, 40 and 20 %, then to his death. */
const fifths = [89, 108.5, 102.1, 96.6, 99.2];
const nth = (list: number[], i: number, gap: number) =>
  i < list.length ? list[i] : list[list.length - 1] + (i - list.length + 1) * gap;

export class UmbrinothFight extends PrisonFight {
  readonly adds: Add[] = [];
  readonly infernals: Infernal[] = [];
  private portals: (Point & { until: number })[] = [];
  private nextId = 710;
  private slashNumber = 0;
  private slashShift = 0;
  private slashAt = 0;
  private rainAt = 0;
  private raining = 0;
  private rainTick = 0;
  private markIndex = 0;
  private markShift = 0;
  private markAt = 0;
  private landing = 0;
  private assist = 0;
  private assistAt = 0;
  protected pool = { name: 'Mark of Chaos', hit: 228, every: 1 };
  // The tank took 755 a second in the logs, twice any other boss's.
  protected heals = { damage: 950, tank: 2700, pool: 200 };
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
  constructor(c: Combat, role: Role) {
    super(c, 'umbrinoth', role, enemy(700, 'Umbrinoth', 2257202, 3.35), 'forge');
    const close = this.tank || role.job === 'doom' || role.job === 'chaos';
    this.startAt = { x: 0, z: close ? -5 : -15 };
  }
  private get stats() { return this.review.legion!; }
  get stack() { return { x: this.boss.x, z: this.boss.z - 5 }; }
  get assigned() { return this.role.job !== 'second' || this.slashNumber % 2 === 0; }
  /** The adds are yours to hit, unless your job is to stay on him or it is the last fifth. */
  get priority() { return this.role.job !== 'boss' && this.phase < 5 && this.adds.length ? this.adds[0].unit : undefined; }
  protected column(u: Unit) {
    const add = u === this.boss ? undefined : this.adds.find(a => a.unit === u);
    return !add ? 0 : add.kind === 'spark' ? 1 : add.kind === 'guard' ? 2 : 3;
  }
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
    this.review.legion = { marks: 0, cleared: 0, waves: 0, kills: 0, enraged: false };
    Object.assign(this.boss, { x: 0, z: 0, facing: Math.PI });
    this.adds.length = this.infernals.length = this.portals.length = 0;
    this.mark = this.moveTo = undefined;
    this.slashNumber = this.slashShift = this.markIndex = this.markShift = this.raining = this.rainTick = 0;
    this.assist = this.assistAt = this.landing = this.flash = this.markEnd = this.clearTime = this.stunnedUntil = 0;
    this.caveAt = Infinity;
    this.swing = 2;
    this.slashAt = slashes[0];
    this.rainAt = 30.8;
    this.markAt = markTimes[0];
    this.nextMark = 'Doom';
    this.deadline = 510;
  }
  protected begin() {
    const job = this.role.job;
    if (job === 'doom' || job === 'chaos') {
      this.nextMark = job === 'doom' ? 'Doom' : 'Chaos';
      this.markAt = 0;
      this.markShift = -markTimes[0];
      this.startMark();
      this.slashShift = 4;
      this.slashAt = slashes[0] + this.slashShift;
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
  /**
   * Doom and Chaos come together, on two raiders. In the logs Doom took the tank in most kills and Chaos hardly
   * ever did. Ours: the tank gets every Doom; others are marked every second time, turn about; the two mark
   * drills give you theirs each time.
   */
  private startMark() {
    const job = this.role.job, drill = job === 'doom' || job === 'chaos';
    const yours = drill || this.tank || this.markIndex % 2 === 0;
    this.markEnd = this.markAt + 10;
    if (yours) {
      this.mark = this.tank ? 'Doom' : this.nextMark;
      if (!drill) this.nextMark = this.nextMark === 'Doom' ? 'Chaos' : 'Doom';
      this.flameAt = this.markAt + 1;
      this.clearTime = 0;
      this.stats.marks++;
    }
    // Someone else runs with Chaos: their Infernal lands ten seconds later.
    this.landing = this.mark === 'Chaos' ? 0 : this.markEnd;
    this.markAt = nth(markTimes, ++this.markIndex, 40.2) + this.markShift;
  }
  private marks(dt: number) {
    if (this.t >= this.markAt) this.startMark();
    if (this.landing && this.t >= this.landing) this.land();
    if (!this.mark) return;
    if (this.mark === 'Doom') {
      // Dispelled 3 s in at the median, and the dispel itself hits. Ours: the raid steps away from a marked
      // tank; for anyone else the healer waits until you are clear of the others.
      this.clearTime = this.tank || this.clearOfRaid(this.player, 3 * yd) ? this.clearTime + dt : 0;
      if (this.clearTime >= 1 && this.t >= this.markEnd - 7.2 && this.t <= this.markEnd) {
        this.stats.cleared++;
        this.mark = undefined;
        this.hurt(1817, 'Mark of Doom');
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
        if (!safe || this.pools.some(p => distance(this.stack, p) <= p.r + 1)) this.moveOn();
      }
    }
  }
  /** A raider's Infernal: every other one lands beside the group, which moves. The logs moved him four or five times. */
  private land() {
    const near = this.markIndex % 2 === 0, side = this.boss.x >= 0 ? 1 : -1;
    this.infernals.push({ x: near ? this.boss.x + side * 7 : -side * 24, z: near ? -8 : 20, until: this.landing + 55, pulse: this.landing + 6 });
    this.landing = 0;
    if (near) this.moveOn();
  }
  private moveOn() { this.moveTo = { x: this.boss.x >= 0 ? -12 : 12, z: -5 }; }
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
    const team = this.role.job === 'second' ? 5 : 9;
    // Carrying a mark away from the group is the right call: that slash does not count.
    const away = !!this.mark && !this.tank && !covered;
    if (!away) this.review.attempts++;
    if (correct && !away) this.review.good++;
    if (covered) this.hurt(slashTotal / team, 'Infernal Slash');
    // Ours: a missed share strains the raid. A tank away from the group takes it alone.
    else if (this.assigned && !away) this.hurt(this.tank ? slashTotal : 2800, 'Unshared Slash');
    this.onImpact(this.stack, 5, correct || away ? green : red);
    if (!away) this.notify(correct ? 'Slash handled' : covered ? 'Wrong soak group!' : 'Missed your soak!');
    this.slashAt = nth(slashes, ++this.slashNumber, 20.7) + this.slashShift;
  }
  private weather() {
    // All ten took all twelve ticks in every kill: there is nowhere to go, only a defensive to press.
    if (this.t >= this.rainAt) {
      this.raining = 12;
      this.rainTick = this.rainAt;
      this.rainAt += 31.6;
    }
    if (this.raining && this.t >= this.rainTick) {
      this.hurt(334, 'Rain of Chaos');
      this.rainTick += 0.5;
      this.raining--;
    }
    for (let i = this.infernals.length - 1; i >= 0; i--) {
      const a = this.infernals[i];
      if (this.t >= a.until) this.infernals.splice(i, 1);
      else if (this.t >= a.pulse) {
        a.pulse += 3;
        this.onImpact(a, 10 * yd, orange);
        if (distance(this.player, a) <= 10 * yd) this.hurt(1595, 'Hellfire');
      }
    }
  }
  private summon(kind: Kind) {
    const spec = units[kind];
    const center = { x: this.boss.x + spec.x, z: kind === 'guard' ? -6 : 1.5 };
    this.portals.push({ ...center, until: this.t + 6 });
    this.assist = Math.max(this.assist, spec.count * spec.hp / spec.clear);
    this.assistAt = this.t + 10;
    for (let i = 0; i < spec.count; i++) {
      const u = enemy(this.nextId++, spec.name, spec.hp, kind === 'guard' ? 1.5 : 0.9);
      u.level = 61;
      u.armor = 1950;
      const row = kind === 'spark' ? Math.floor(i / 4) : i % 2;
      const across = kind === 'spark' ? i % 4 - 1.5 : i - (spec.count - 1) / 2;
      u.x = center.x + across * 2.15;
      u.z = kind === 'guard' ? -7.6 : -2 - 2.2 * row;
      this.add(u, kind);
      this.adds.push({ kind, unit: u, lane: i, casts: 0, attack: this.t + 7 + i * 0.2, blink: this.t + 38 + 4 * (spec.count - 1 - i) });
    }
  }
  private openWave() {
    const level = levels[this.phase - 1];
    this.stats.waves++;
    if (level === 80 || level === 20) this.summon('spark');
    if (level === 60 || level === 20) this.summon('guard');
    if (level === 40 || level === 20) this.summon('hound');
    if (level === 20) this.caveAt = this.t + 28.2;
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
        // Left alive too long they blink and blow up. Every other one picks you, the rest raiders on the flanks.
        if (!a.destination && this.t >= a.blink - 3)
          a.destination = a.lane % 2 ? { x: this.boss.x + (a.lane % 4 - 2) * 14, z: 3 } : spot(this.player);
        if (a.destination && this.t >= a.blink) {
          Object.assign(u, a.destination);
          this.onImpact(u, 10 * yd, red);
          if (distance(this.player, u) <= 10 * yd) this.hurt(2178, 'Phase Explosion');
          a.destination = undefined;
          a.blink += 60;
        }
      }
      if (this.t < a.attack) continue;
      if (a.kind === 'guard') {
        // He was kept off everyone: 27 blows in the 15 kills. Ours: one each 25 s for the tank who holds him.
        a.attack += 25;
        if (this.tank) this.hurt(2784, 'Strike', true);
      } else if (a.kind === 'hound') {
        a.attack += 2;
        if (this.tank) this.hurt(32, 'Felhunter', true);
      } else {
        // Two and a half seconds an imp, over the seven or eight they pick from.
        a.attack += 2.5;
        if ((a.casts++ + a.lane) % 8 === 0) this.hurt(171, 'Fel Blast');
        else if (a.lane % 4 === 0) this.onImpact(this.allies[a.lane % 3], 1.4, orange);
      }
    }
    for (let i = this.adds.length - 1; i >= 0; i--) {
      if (this.adds[i].unit.health > 0) continue;
      this.remove(this.adds[i].unit);
      this.adds.splice(i, 1);
      this.stats.kills++;
    }
    // Their cleave comes on top: his health sets the clock, a fifth at a time.
    if (this.adds.length && this.t >= this.assistAt) this.c.damageUnit(this.adds[0].unit, dt * this.assist);
    this.c.damageUnit(this.boss, dt * this.boss.maxHealth / 5 / fifths[Math.min(this.phase, 5) - 1]);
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
      // Might of the Legion: 2 s swings became 1.7 s.
      const speed = (this.phase === 5 ? 1.18 : 1) * (this.stats.enraged ? 2.5 : 1);
      this.swing = this.t + this.c.enemySwingTime(this.boss) / speed;
      if (this.tank && distance(this.player, this.boss) <= 8) this.c.enemySwingAtPlayer(this.boss, 4874);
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
      this.priority ? 'Adds up · ' + this.priority.name : 'Marks ' + seconds(this.markAt - this.t);
    if (this.priority) this.cue('arrow', this.priority, 1.4, gold);
    if (this.raining) this.cue('rain', this.player, 6, orange);
    if (this.raining || this.rainAt - this.t <= 3)
      this.detail = this.raining ? 'Rain of Chaos · Hits everyone' : 'Rain of Chaos ' + seconds(this.rainAt - this.t) + ' · Defensive';
    if (this.adds.some(a => a.destination && distance(a.destination, this.player) <= 10 * yd)) {
      this.danger = true;
      this.detail = 'Leave red · Phase Explosion!';
    }
    if (this.infernals.some(a => distance(this.player, a) <= 10 * yd)) {
      this.detail = 'Leave Hellfire!';
      this.danger = true;
    }
    if ((left <= 6 || !this.phase) && (this.tank || !this.mark)) {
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
      const clear = this.tank || this.clearOfRaid(this.player, r);
      this.cue('ring', this.player, r, clear ? green : red);
      this.title = this.mark + ' · ' + seconds(this.markEnd - this.t);
      this.detail = this.mark === 'Chaos' ? 'Keep moving · Drop away from blue' :
        this.tank ? 'Hold him · The dispel hits you' : clear ? 'Hold for dispel' : 'Leave allies by 3 yd!';
      this.danger = !clear;
    }
    if (this.caveAt - this.t <= 4 || this.stunnedUntil) {
      this.title = this.stunnedUntil ? 'Stunned · ' + seconds(this.stunnedUntil - this.t) : 'Cave In · ' + seconds(this.caveAt - this.t);
      this.danger = true;
    }
  }
}
