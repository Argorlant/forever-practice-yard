// Onyxia as WoW Forever has her, practiced alone: the Wrath-era fight at level
// 60 (Lair Guards in phase two, Lava Eruption with the fears in phase three),
// with a simulated tank, healer and whelp tanks, and the rest of the raid as
// steady damage on her. Her timers and what her hits did come from 13 kills on
// forever.warcraftlogs.com of December 9 and 10, 2026, and 20 more matched them.
// The raid's pace (how long each phase lasts, how long the adds live) comes only
// from those 20: first kills picked at random, after wipes, since speed-ranked
// and farm kills are played differently (tools/wcl.mjs and
// tools/wcl_onyxia_stats.mjs; research/onyxia_forever.md has the numbers): the
// median, with the logs' 10th to 90th percentiles as the spread. Damage is what
// raiders took after their armor and resistances, since nothing here mitigates
// it. What logs cannot tell (reaches, cones, where things stand, which whelps
// get loose) is ours, and the comments say so. Your job in the raid comes from
// your spec, as raiders of it played the first kills (./onyxia-jobs.ts): the
// guards, the whelps or her, with the raid's damage alongside yours. Meters from
// the room's center, her bed; she faces +Z, where the tank holds her. No drawing
// here: the yard's view reads the state and listens to the events
// (src/encounter-view.ts).
import { raidHealth } from './raid';
import type { Combat } from '../engine/combat';
import type { Hit, Unit } from '../engine/types';
import type { Job, Role, SpecShare } from './onyxia-jobs';

export interface Point { x: number; z: number }

export interface Whelp {
  unit: Unit;
  /** Its next bite. */
  swingAt: number;
  diedAt: number | null;
  /** Held by the whelp tank at this cave (ROOM.holders), or null: it comes at you (loose, or yours to hold). */
  holder: number | null;
  /** The raid's damage on it each second once it is where it is going. */
  raid: number;
}

/** An Onyxian Lair Guard: out of a cave in phase two, held by that cave's whelp tank (or by you) while the raid kills it. */
export interface Guard {
  unit: Unit;
  /** The whelp tank (ROOM.holders) that holds it, or null: you hold it. */
  holder: number | null;
  swingAt: number;
  /** Its next Blast Nova starts then; while it casts, `novaEnd` is when it goes off. */
  novaAt: number;
  novaEnd: number | null;
  igniteAt: number;
  /** Swings still to burn from its last Ignite Weapon. */
  burns: number;
  diedAt: number | null;
}

/** Where your damage went, by phase (two counts from 25 s after 65 %, as the logs' table): Onyxia, whelps, guards. */
export interface Share { ony: number; whelp: number; guard: number }

export type Pose = 'asleep' | 'ground' | 'takeoff' | 'flying' | 'landing' | 'dead';

/** What can hit you, as the review counts it. */
export type Mechanic = 'flameBreath' | 'cleave' | 'wingBuffet' | 'knockAway' | 'tailSweep' | 'deepBreath'
  | 'fireball' | 'fireballSplash' | 'blastNova' | 'lava';

export interface Review extends Record<Mechanic, number> {
  won: boolean;
  time: number;
  phase: number;
  /** The phase the practice started at. */
  from: number;
  /** You held her: her front is your place, and what hits you there is no mistake. */
  tank: boolean;
  fears: number;
  whelpsSpawned: number;
  whelpsKilled: number;
  /** Whelps that got loose and came at you, and how many of those you killed. */
  whelpsAtYou: number;
  whelpsAtYouKilled: number;
  whelpBites: number;
  /** Your job, and raiders of your spec in the logs. */
  job: Job;
  logs: SpecShare | null;
  /** Where your damage went in phase two (after she lifted off) and phase three. */
  share: Record<2 | 3, Share>;
  /** Whelps that came to you to hold (a whelp tank), and swings of the Lair Guard you held. */
  whelpsHeld: number;
  guardSwings: number;
}

interface Events {
  yell: string;
  emote: string;
  phase: number;
  /** Flame Breath: `windup` as she rears up (two seconds), then the fire. */
  breath: { windup: boolean };
  cleave: void;
  /** Wing Buffet: `windup` (a second), then the gust in front of her. */
  wingBuffet: { windup: boolean };
  /** Knock Away: her tank flies back (you, if you hold her). */
  knockAway: void;
  tailSweep: void;
  /** She starts a fireball (three seconds)... */
  fireballCast: void;
  /** ...and it leaves her mouth, landing in `flight` seconds: on you, or on someone else in the raid. */
  fireball: { flight: number; atYou: boolean; at: Point };
  /** Deep Breath: the warning as she breathes in, then her flight across with the fire behind her. */
  deepBreath: { from: Point; to: Point; warn: boolean; duration: number };
  whelps: Whelp[];
  bite: Whelp;
  guards: Guard[];
  guardSwing: Guard;
  /** A guard's Blast Nova: `windup` for five seconds, then the blast, `radius` meters around it. */
  blastNova: { guard: Guard; windup: boolean; radius: number };
  /** Ignite Weapon: the guard's swings burn its tank. */
  ignite: Guard;
  /** Bellowing Roar: `windup` (a second and a half), then the fear. */
  roar: { windup: boolean };
  lava: boolean;
  /** Tail Sweep and Knock Away throw you: where to, in meters. */
  knockback: Point;
  /** You run in terror for this long. */
  fear: number;
  heal: number;
  /** Your job now, and where it is (a spot, or the unit to follow), or null. */
  job: { text: string; at: Point | null };
  end: Review;
}

/** The room (ours, sized for the practice): walls, the whelps' caves, where the tank and healer stand, where you start. */
export const ROOM = {
  radius: 44,
  caves: [{ x: 41, z: 2 }, { x: -41, z: 2 }] as Point[],
  tank: { x: 0, z: 11 },
  /** Where the whelp tanks hold the whelps and the Lair Guards, at each cave's mouth. */
  holders: [{ x: 35, z: 2 }, { x: -35, z: 2 }] as Point[],
  healer: { x: -16, z: -24 },
  start: { x: -20, z: 1 },
  /** Where she hovers in phase two: six spots around the room. */
  hover: 22,
  altitude: 12,
};

/** The floor's cracks (ours, drawn by the view): lava erupts from them with each fear. Segments in meters. */
export const CRACKS: [Point, Point][] = ([
  [{ x: 11, z: 14 }, { x: 19, z: 24 }], [{ x: -12, z: 15 }, { x: -21, z: 22 }],
  [{ x: 16, z: 2 }, { x: 28, z: 6 }], [{ x: -17, z: -3 }, { x: -29, z: -1 }],
  [{ x: 12, z: -14 }, { x: 22, z: -21 }], [{ x: -10, z: -15 }, { x: -17, z: -26 }],
  [{ x: 2, z: -18 }, { x: -3, z: -30 }], [{ x: 4, z: 18 }, { x: 0, z: 29 }],
  [{ x: 22, z: 12 }, { x: 30, z: 15 }], [{ x: -23, z: 10 }, { x: -30, z: 13 }],
  [{ x: 24, z: -9 }, { x: 31, z: -14 }], [{ x: -24, z: -12 }, { x: -29, z: -18 }],
] as [Point, Point][]).map(([a, b]) => [{ x: a.x * 1.3, z: a.z * 1.3 }, { x: b.x * 1.3, z: b.z * 1.3 }]);

/** The logs' 10th percentile, median and 90th percentile. */
type Range = readonly [number, number, number];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** A draw between the 10th and 90th percentiles, half of them on each side of the median. */
const spread = ([p10, med, p90]: Range) => (Math.random() < 0.5 ? rand(p10, med) : rand(med, p90));

// Her health in the logs since the December hotfixes (forty players; she opened with 6,044,247), and the raid's
// damage on her in each phase: the health the phase takes (65 % to 40 % to none) over its median length in 20
// first kills of December 19 to 22 (110, 190 and 173 seconds), less your share as one of forty. Your own damage
// comes on top.
const HEALTH = 3_989_203;
const RAID_DPS: Record<number, number> = {
  1: ((0.35 * HEALTH) / 109.8) * (39 / 40),
  2: ((0.25 * HEALTH) / 190.4) * (39 / 40),
  3: ((0.4 * HEALTH) / 173.2) * (39 / 40),
};
// Logs: the ground abilities stop at 65 %, the fireballs at 40 %.
const PHASE_2 = 0.65;
const PHASE_3 = 0.4;
/** Her health when the practice starts at each phase. */
const START: Record<1 | 2 | 3, number> = { 1: 1, 2: PHASE_2, 3: PHASE_3 };

/** Cast times in the logs (begin to end), in seconds. */
const CAST = { flameBreath: 2, wingBuffet: 1, roar: 1.5, fireball: 3, deepBreath: 5, blastNova: 5 };

type GroundMove = 'cleave' | 'flameBreath' | 'tailSweep' | 'wingBuffet' | 'knockAway' | 'roar';
const CAST_OF: Partial<Record<GroundMove, number>> = { flameBreath: CAST.flameBreath, wingBuffet: CAST.wingBuffet, roar: CAST.roar };
/**
 * On the ground: when each ability goes off, the first after the phase starts (65 % or 40 %), then between uses.
 * Lists, not objects: she checks them in this order in every build of the yard (the addon's Lua has no key order).
 */
const GROUND: Record<1 | 3, [GroundMove, { first: Range; every: Range }][]> = {
  1: [
    ['cleave', { first: [3.8, 6.1, 6.6], every: [7.1, 8.1, 11.1] }],
    ['flameBreath', { first: [15.4, 18.6, 22.6], every: [14.5, 17.4, 21.9] }],
    ['tailSweep', { first: [17, 19.4, 20.6], every: [16.9, 18.3, 20.7] }],
    ['wingBuffet', { first: [14, 18, 20.4], every: [18.2, 24.3, 30.4] }],
  ],
  // In phase three the fears scatter the raid and her uses spread out.
  3: [
    ['roar', { first: [7.3, 11.7, 28.4], every: [14.6, 19.5, 37.6] }],
    ['cleave', { first: [14.8, 21.9, 44.6], every: [8.6, 14.6, 32.4] }],
    ['flameBreath', { first: [18.5, 30.6, 58.5], every: [12.1, 19.4, 37.6] }],
    ['tailSweep', { first: [28.6, 46.3, 54], every: [12.2, 21.8, 40.1] }],
    ['knockAway', { first: [25, 37.1, 67.5], every: [21.5, 31.2, 51] }],
  ],
};

/**
 * What each hit did to raiders, tanking or not (logs, after armor and resistances). Cleave, Knock Away and the
 * guards' swings are from after the hotfixes, which cut them by a quarter or more and left the rest alone.
 */
const HIT: Record<Blow, { tank: Range; other: Range }> = {
  flameBreath: { tank: [5209, 5952, 6686], other: [4008, 5971, 6569] },
  cleave: { tank: [1802, 2158, 2716], other: [2575, 4409, 5254] },
  wingBuffet: { tank: [1135, 1443, 1872], other: [1558, 3416, 3659] },
  knockAway: { tank: [1731, 2065, 2602], other: [1731, 2065, 2602] },
  // The logs have the sweep on a tank once: the same for all.
  tailSweep: { tank: [489, 629, 782], other: [489, 629, 782] },
  fireball: { tank: [2802, 3058, 3312], other: [3191, 3354, 3559] },
  fireballSplash: { tank: [2802, 3058, 3312], other: [3191, 3354, 3559] },
  deepBreath: { tank: [4264, 4822, 5841], other: [4264, 4822, 5841] },
  lava: { tank: [2041, 2382, 3402], other: [2268, 3024, 3402] },
  blastNova: { tank: [1906, 2471, 3177], other: [2471, 2824, 3177] },
  whelp: { tank: [93, 166, 222], other: [101, 194, 412] },
  // A Lair Guard's swing and Ignite Weapon's burn, on whoever holds it.
  guard: { tank: [561, 687, 839], other: [575, 721, 944] },
  ignite: { tank: [1649, 1935, 2227], other: [1484, 1979, 2475] },
};
type Blow = Mechanic | 'whelp' | 'guard' | 'ignite';
const PHYSICAL = new Set<Blow>(['cleave', 'wingBuffet', 'knockAway', 'tailSweep', 'whelp', 'guard']);
const NAME: Record<Blow, string> = {
  flameBreath: 'Flame Breath', cleave: 'Cleave', wingBuffet: 'Wing Buffet', knockAway: 'Knock Away', tailSweep: 'Tail Sweep',
  deepBreath: 'Deep Breath', fireball: 'Fireball', fireballSplash: 'Fireball', blastNova: 'Blast Nova', lava: 'Lava Eruption',
  whelp: 'Onyxian Whelp', guard: 'Onyxian Lair Guard', ignite: 'Ignite Weapon',
};

/**
 * At 65 % she stops her ground abilities but stays in reach: in the first kills nine in ten of the raid's swings
 * on her after 65 % land within 16.5 s [14.4, 18.2], and none after about 20 s. Then she lifts off (ours: nine
 * seconds to her first spot).
 */
const LIFT_OFF: Range = [14.4, 16.5, 18.2];
const LIFT_FLIGHT = 9;
// Phase two (logs): the first fireball starts 28.5 s after 65 % (a three-second cast); then one every three
// seconds, about six from a spot, and nine seconds from the last at one spot to the first at the next.
const FIRST_FIREBALL: Range = [27.7, 28.5, 31.2];
const FIREBALLS_PER_SPOT: Range = [3, 6, 10];
const SPOT_GAP: Range = [7.9, 9.1, 13.5];
/** From her mouth to the target (logs: the cast's end to the hit). */
const FIREBALL_FLIGHT: Range = [0.5, 0.7, 1.3];
/** Ours: how often a fireball is at you. In the raid it is one in forty; here you are the one practicing. */
const FIREBALL_AT_YOU = 0.12;
/** It splashes everyone within 8 yards of where it lands (logs: the farthest splash near 8 yards). */
const FIREBALL_SPLASH = 7.3;
/**
 * Deep Breath: about one move in eight (logs: 40 in 304 moves over 33 kills). 19 of the 20 first kills had
 * one in phase two, so here there is always at least one: if none by 50 %, her next move is one.
 */
const BREATH_CHANCE = 0.13;
/** Ours: her flight across while she breathes (the logs' hits come within 2.5 s of the cast). */
const BREATH_FLIGHT = 3;
/** Seconds the Deep Breath's fire stays on the floor after it passes: Heated Ground, which hurt no one in the logs. */
export const FIRE_LINGERS = 2;

// Whelps (logs): a wave about 15 s after 65 %, then about every 107 s; in phase three a wave about 40 s after
// 40 % (since the hotfixes: phase two is shorter, so the same clock falls earlier in phase three). Twelve in the first (11 or 12 in every kill); ten after (ours, from waves of 5 to 23).
const WHELP_WAVES = { p2: [13, 15, 19] as Range, p3: [9.9, 40.4, 76.6] as Range, every: [96, 107, 128] as Range };
const WHELP_HEALTH = 24_079;
/** Ours: the raid kills a whelp that got loose and reached you in about five seconds; yours speeds that up. */
const LOOSE_RAID = WHELP_HEALTH / 5;
/** The whelp groups' area damage on each whelp their tank holds: it lives about 36 s, as in the first kills. */
const WHELP_AOE = WHELP_HEALTH / 36.2;
/** A whelp bites every 2.1 seconds (logs). */
const WHELP_SWING = 2.1;

/**
 * Onyxian Lair Guards (logs): two, one from each cave, about 33 s after 65 % (in all 20 first kills; the
 * fastest kills had none). The raid kills one in about 78 s. Ignite Weapon at once and every 23 s; the first Blast Nova
 * starts about 22 s after it comes, then every 41 s.
 */
const GUARD = {
  at: [30.7, 33.5, 39] as Range,
  health: 330_455,
  raidDps: (330_455 / 78.4) * (39 / 40),
  firstNova: [20.3, 22.2, 24] as Range,
  nova: [35.2, 41.3, 46.1] as Range,
  ignite: [22.3, 23.1, 28] as Range,
  /** Ours: Blast Nova's reach. */
  radius: 10,
  /** Ours: Ignite Weapon burns its tank on the next two swings. */
  burns: 2,
};

/** Bellowing Roar's fear lasts four seconds (logs: the longest the fear stays). */
const FEAR = 4;
/** Lava Eruption: the cracks erupt 0.5 to 1 s after the roar, while everyone flees (logs). */
const LAVA_AFTER: Range = [0.5, 0.8, 1];
/** How long it can catch you (logs: each burst within 0.8 s), and how long the view shows it (ours). */
const LAVA_BURNS = 0.6;
const LAVA_SHOWS = 1.5;

const deg = Math.PI / 180;

/** A distance on the floor, as the addon's Lua computes it, to the last bit (Math.hypot can differ in it). */
const dist = (dx: number, dz: number) => Math.sqrt(dx * dx + dz * dz);

/** 0 to n − 1 in a random order, each order as likely (Fisher–Yates). */
function shuffled(n: number): number[] {
  const order: number[] = [];
  for (let i = 0; i < n; i++) order.push(i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const k = order[i];
    order[i] = order[j];
    order[j] = k;
  }
  return order;
}

/** Is p within `half` radians of the direction `facing` from `from`, and within `range`? */
function inCone(from: Point, facing: number, p: Point, half: number, range: number): boolean {
  const dx = p.x - from.x, dz = p.z - from.z;
  const d = dist(dx, dz);
  if (d > range) return false;
  if (d < 0.01) return true;
  const cos = (dx * Math.sin(facing) + dz * Math.cos(facing)) / d;
  return cos >= Math.cos(half);
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x, vz = b.z - a.z;
  const len2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / len2));
  return dist(p.x - (a.x + vx * t), p.z - (a.z + vz * t));
}

const spotOf = (i: number): Point => {
  const a = (((i % 6) + 6) % 6) * 60 * deg;
  return { x: Math.sin(a) * ROOM.hover, z: Math.cos(a) * ROOM.hover };
};

export class OnyxiaFight {
  readonly room = ROOM;
  readonly startAt = ROOM.start;
  get bosses(): Unit[] { return [this.boss]; }
  get obstacles() {
    const standing = this.pose === 'ground' || this.pose === 'asleep' || this.pose === 'dead'
      || (this.pose === 'takeoff' && (this.boss.altitude ?? 0) < 1);
    return standing ? [{ x: this.boss.x, z: this.boss.z, r: 4 }] : [];
  }
  /** In the yard a tank also takes her normal swings on a ground pull. */
  pull(): void {
    this.start();
    if (!this.tankBot && this.pose === 'ground') this.combat.enemyAttacks.on = true;
  }

  readonly boss: Unit;
  whelps: Whelp[] = [];
  guards: Guard[] = [];
  pose: Pose = 'asleep';
  phase = 0;
  /** Seconds since the pull. */
  t = 0;
  /** Phase two: the spot she hovers at (0 to 5) and her flight between spots. */
  spot = 3;
  flight: { from: Point; to: Point; start: number; end: number; alt: [number, number] } | null = null;
  /** The Deep Breath's fire: it rolls from her spot to the far wall. */
  fire: { from: Point; to: Point; start: number; end: number } | null = null;
  review: Review;
  over = false;

  private listeners = new Map<string, Set<(d: never) => void>>();
  private next: Record<string, number> = {};
  /** The ground ability she is casting, and when it goes off. */
  private casting: { move: GroundMove; end: number } | null = null;
  /** Phase two: the fireball she is casting goes off then; how many she has thrown from this spot, of how many. */
  private fireballEnd: number | null = null;
  private fireballs = 0;
  private fireballsHere = 0;
  private landings: { at: Point; atYou: boolean; lands: number }[] = [];
  private breaths = 0;
  private breathHit = false;
  private firstWave = true;
  private lavaUntil = -1;
  private lavaBurnsUntil = -1;
  private lavaHit = false;
  private healAt = 0;
  /** When her health crossed 40 %: phase three's timers count from then. */
  private p3At: number | null = null;
  /** When phase two began (65 %), and when she lifts off. */
  private p2At: number | null = null;
  liftAt: number | null = null;
  /** The cave on your side of the room (0 east, 1 west), set as phase two (or the practice) starts. */
  side: 0 | 1 = 1;
  /** Your job, as last told. */
  private told = '';
  private toldAt: Point | null = null;
  readonly role: Role;

  /**
   * `tankBot`: a simulated tank holds her (you are not a tank). `from`: the phase the practice starts at.
   * `role`: your job (./onyxia-jobs.ts); without one, on her, or holding a Lair Guard if you tank.
   */
  constructor(private combat: Combat, readonly tankBot: boolean, readonly from: 1 | 2 | 3 = 1, role?: Role) {
    this.role = role ?? { job: tankBot ? 'onyxia' : 'guardTank', p3Whelps: false, logs: null };
    this.boss = {
      id: 100, name: 'Onyxia', level: 63, health: HEALTH, maxHealth: HEALTH, armor: 3731,
      auras: new Map(), x: 0, z: 0, facing: 0, radius: 5, stayDead: true,
    };
    this.review = this.emptyReview();
  }

  emptyReview(): Review {
    const none = (): Share => ({ ony: 0, whelp: 0, guard: 0 });
    return {
      won: false, time: 0, phase: 0, from: this.from, tank: !this.tankBot,
      flameBreath: 0, cleave: 0, wingBuffet: 0, knockAway: 0, tailSweep: 0, deepBreath: 0, fireball: 0, fireballSplash: 0,
      blastNova: 0, lava: 0, fears: 0, whelpsSpawned: 0, whelpsKilled: 0, whelpsAtYou: 0, whelpsAtYouKilled: 0, whelpBites: 0,
      job: this.role.job, logs: this.role.logs, share: { 2: none(), 3: none() }, whelpsHeld: 0, guardSwings: 0,
    };
  }

  on<K extends keyof Events>(type: K, fn: (d: Events[K]) => void): void {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(fn as (d: never) => void);
  }
  private emit<K extends keyof Events>(type: K, data: Events[K]): void {
    this.listeners.get(type)?.forEach((fn) => (fn as (d: Events[K]) => void)(data));
  }

  /** Everything the player can target: her, the whelps and the guards still alive (or just dead). */
  get units(): Unit[] { return [this.boss, ...this.whelps.map((w) => w.unit), ...this.guards.map((g) => g.unit)]; }

  /** Asleep in her bed again, at the health the practice starts with, no whelps, no guards. */
  reset(): void {
    Object.assign(this.boss, { health: Math.round(HEALTH * START[this.from]), x: 0, z: 0, facing: 0, altitude: 0 });
    this.boss.auras.clear();
    this.whelps = [];
    this.guards = [];
    this.pose = 'asleep';
    this.phase = 0;
    this.t = 0;
    this.spot = 3;
    this.flight = this.fire = null;
    this.review = this.emptyReview();
    this.over = false;
    this.next = {};
    this.casting = null;
    this.fireballEnd = null;
    this.fireballs = 0;
    this.landings = [];
    this.breaths = 0;
    this.firstWave = true;
    this.lavaUntil = this.lavaBurnsUntil = -1;
    this.p3At = this.p2At = this.liftAt = null;
    this.told = '';
    this.toldAt = null;
    this.combat.targets = this.units;
    raidHealth(this.combat, !this.tankBot);
  }

  /** The pull: she wakes up and the tank takes her; a practice from phase two has her take off at once. */
  start(): void {
    if (this.phase) return;
    this.healAt = 0;
    this.side = this.combat.player.x >= 0 ? 0 : 1;
    if (this.from === 2) {
      this.phase = 1;
      this.takeOff();
      return;
    }
    this.pose = 'ground';
    if (this.from === 3) {
      this.phase = 3;
      this.p3At = 0;
      this.emit('yell', "It seems you'll need another lesson, mortals!");
      this.emit('phase', 3);
      this.groundTimers(3, 0);
      this.next.whelps = spread(WHELP_WAVES.p3);
      return;
    }
    this.phase = 1;
    this.emit('yell', 'How fortuitous. Usually, I must leave my lair in order to feed.');
    this.emit('phase', 1);
    this.groundTimers(1, 0);
  }

  /** The ground abilities' first uses, counted from `since`. */
  private groundTimers(phase: 1 | 3, since: number): void {
    for (const [move, timer] of GROUND[phase]) this.next[move] = since + spread(timer.first);
  }

  private get you(): Point { return { x: this.combat.player.x, z: this.combat.player.z }; }

  private hurt(what: Mechanic): void {
    this.review[what]++;
    this.hit(what);
  }
  private hit(what: Blow): void {
    const amount = spread(HIT[what][this.tankBot ? 'other' : 'tank']);
    this.combat.hurtPlayer(Math.round(amount), NAME[what], PHYSICAL.has(what) ? 'physical' : 'magic');
  }

  update(dt: number): void {
    if (!this.phase || this.over) return;
    this.t += dt;
    const c = this.combat;
    const b = this.boss;
    const you = this.you;
    if (c.player.health <= 0) { this.finish(false); return; }

    // The rest of the raid wears her down, flying or not (logs: her health keeps falling as she takes off and lands).
    if (b.health > 0) c.damageUnit(b, RAID_DPS[this.phase] * dt);
    if (b.health <= 0) { this.pose = 'dead'; this.finish(true); return; }

    const pct = b.health / b.maxHealth;
    if (this.phase === 1 && pct <= PHASE_2) this.takeOff();
    else if (this.phase === 2 && pct <= PHASE_3) {
      this.p3At ??= this.t;
      // She lands once she is done moving.
      if (this.pose === 'flying' && !this.flight) this.land();
    }

    this.moveBoss(dt);
    if (this.pose === 'ground') this.groundPhase(you);
    if (this.pose === 'flying' && this.phase === 2 && this.p3At === null) this.airPhase();
    this.fireballsLand(you);
    this.burn(you);
    this.lava(you);
    this.waves();
    this.moveWhelps(dt, you);
    this.moveGuards(dt, you);
    this.healer();
    this.tell();
  }

  /** Your damage, as the yard's engine deals it: where it went, for the review (her, a whelp or a guard). */
  noteDamage(h: Hit): void {
    if (!this.phase || this.over || h.amount <= 0) return;
    // Phase two from 25 s after 65 %, as the logs' table; phase three from the landing.
    const ph = this.phase === 3 ? 3 : this.phase === 2 && this.p2At !== null && this.t >= this.p2At + 25 ? 2 : 0;
    if (ph === 0) return;
    const u = h.target;
    const kind = u === this.boss ? 'ony' : this.guards.some((g) => g.unit === u) ? 'guard' : this.whelps.some((w) => w.unit === u) ? 'whelp' : null;
    if (kind) this.review.share[ph][kind] += h.amount;
  }

  // ------------------------------------------------------------ your job
  /** Your job now, in a line, and where (the view marks it): it changes with the phase and the adds. */
  private duty(): { text: string; at: Point | null } {
    const side = this.side;
    const cave = ['east', 'west'][side];
    const holder = ROOM.holders[side];
    const job = this.role.job;
    const mine = this.guards.find((g) => this.guardSide(g) === side && g.unit.health > 0);
    const whelpsAt = (h: number | null) => this.whelps.some((w) => w.holder === h && w.unit.health > 0);
    const yourWhelps = this.whelps.some((w) => w.holder === null && w.raid === WHELP_AOE && w.unit.health > 0);
    if (this.phase === 1) {
      return this.tankBot ? { text: 'Onyxia. Stand at her sides: her breath and Cleave reach the front, her tail the back.', at: null }
        : { text: 'hold Onyxia, her head away from the raid.', at: null };
    }
    if (this.phase === 2) {
      if (job === 'whelpTank') return { text: `hold the whelps from the ${cave} cave on you, at its mouth.`, at: holder };
      if (this.liftAt === null || this.t < this.liftAt) return { text: 'Onyxia, while she lifts off: she is still in reach.', at: null };
      if (job === 'guard' || job === 'guardTank') {
        const hold = job === 'guardTank';
        if (mine) return { text: hold ? `hold the Lair Guard from the ${cave} cave, and step out of its Blast Nova.` : `the Lair Guard from the ${cave} cave.`, at: mine.unit };
        if (this.next.guards !== undefined) return { text: hold ? `the ${cave} cave: its Lair Guard comes out soon. Pick it up.` : `the whelps at the ${cave} whelp tank, until the Lair Guards come.`, at: hold ? ROOM.caves[side] : holder };
        return { text: `the whelps at the ${cave} whelp tank.`, at: holder };
      }
      if (job === 'aoe' && whelpsAt(side)) return { text: `Onyxia, and sweep the whelps at the ${cave} whelp tank.`, at: holder };
      return { text: 'Onyxia. Spread out: her fireballs splash.', at: null };
    }
    // Phase three.
    if (this.role.p3Whelps && job === 'whelpTank' && yourWhelps) return { text: 'hold Onyxia, and the whelps that come to you.', at: null };
    if (!this.tankBot) return { text: 'hold Onyxia again: she lands in the middle.', at: null };
    if (this.role.p3Whelps && whelpsAt(side)) return { text: `Onyxia, and sweep the whelps at the ${cave} whelp tank.`, at: holder };
    return { text: 'Onyxia. Off the cracks before she roars.', at: null };
  }

  /** Which cave a guard came from. */
  private guardSide(g: Guard): number { return g.unit.id - 900; }

  private tell(): void {
    if (!this.phase || this.over) return;
    const d = this.duty();
    if (d.text === this.told && d.at === this.toldAt) return;
    this.told = d.text;
    this.toldAt = d.at;
    this.emit('job', d);
  }

  // ------------------------------------------------------------ phases
  /** Phases one and three: what she does on the ground, each on its own timer; the cast ones one at a time. */
  private groundPhase(you: Point): void {
    const t = this.t;
    if (this.casting && t >= this.casting.end) {
      const move = this.casting.move;
      this.casting = null;
      this.resolve(move, you);
    }
    for (const [move, timer] of GROUND[this.phase as 1 | 3]) {
      const due = this.next[move];
      if (due === undefined) continue;
      const cast = CAST_OF[move] ?? 0;
      if (t < due - cast) continue;
      if (cast) {
        // One cast at a time: this one waits for the other to go off.
        if (this.casting) continue;
        this.casting = { move, end: t + cast };
        this.next[move] = t + cast + spread(timer.every);
        if (move === 'flameBreath') this.emit('breath', { windup: true });
        else if (move === 'wingBuffet') this.emit('wingBuffet', { windup: true });
        else if (move === 'roar') this.emit('roar', { windup: true });
      } else {
        this.next[move] = t + spread(timer.every);
        this.resolve(move, you);
      }
    }
  }

  /** A ground ability goes off. The cones and reaches are ours. */
  private resolve(move: GroundMove, you: Point): void {
    const b = this.boss;
    switch (move) {
      case 'flameBreath':
        this.emit('breath', { windup: false });
        if (inCone(b, b.facing, you, 42 * deg, 32)) this.hurt('flameBreath');
        break;
      case 'cleave':
        this.emit('cleave', undefined);
        if (inCone(b, b.facing, you, 50 * deg, 16)) this.hurt('cleave');
        break;
      case 'wingBuffet':
        this.emit('wingBuffet', { windup: false });
        if (inCone(b, b.facing, you, 60 * deg, 22)) this.hurt('wingBuffet');
        break;
      case 'knockAway':
        this.emit('knockAway', undefined);
        // Her tank: you only if you hold her. Thrown back 8 meters (ours).
        if (!this.tankBot && inCone(b, b.facing, you, 50 * deg, 16)) {
          this.hurt('knockAway');
          const d = dist(you.x - b.x, you.z - b.z) || 1;
          this.emit('knockback', { x: ((you.x - b.x) / d) * 8, z: ((you.z - b.z) / d) * 8 });
        }
        break;
      case 'tailSweep':
        this.emit('tailSweep', undefined);
        // Behind her, 15 meters (ours): thrown sideways (her right or left, whichever you were on) and a little back, 11 meters.
        if (inCone(b, b.facing + Math.PI, you, 50 * deg, 15)) {
          this.hurt('tailSweep');
          const side = Math.sign((you.x - b.x) * Math.cos(b.facing) - (you.z - b.z) * Math.sin(b.facing)) || 1;
          const sx = Math.cos(b.facing) * side, sz = -Math.sin(b.facing) * side;
          const bx = -Math.sin(b.facing) * 0.4, bz = -Math.cos(b.facing) * 0.4;
          this.emit('knockback', { x: (sx + bx) * 11, z: (sz + bz) * 11 });
        }
        break;
      case 'roar':
        this.roar();
        break;
    }
  }

  /** Bellowing Roar: everyone flees for four seconds, and the cracks erupt while they do. */
  private roar(): void {
    this.emit('roar', { windup: false });
    const c = this.combat;
    const immune = ['berserkerRage', 'fearWard', 'willOfTheForsaken'].some((id) => c.player.auras.has(id));
    if (!immune) {
      this.review.fears++;
      c.fearedUntil = c.t + FEAR;
      this.emit('fear', FEAR);
    }
    this.next.lava = this.t + spread(LAVA_AFTER);
  }

  /** Lava Eruption: anyone on a crack as it erupts, once. */
  private lava(you: Point): void {
    if (this.next.lava !== undefined && this.t >= this.next.lava) {
      delete this.next.lava;
      this.lavaUntil = this.t + LAVA_SHOWS;
      this.lavaBurnsUntil = this.t + LAVA_BURNS;
      this.lavaHit = false;
      this.emit('lava', true);
    }
    if (this.lavaUntil < 0) return;
    if (this.t >= this.lavaUntil) {
      this.lavaUntil = -1;
      this.emit('lava', false);
      return;
    }
    // Ours: a crack catches you within 1.8 meters.
    if (!this.lavaHit && this.t < this.lavaBurnsUntil && CRACKS.some(([a, b]) => distToSegment(you, a, b) < 1.8)) {
      this.lavaHit = true;
      this.hurt('lava');
    }
  }

  /** At 65 %: she leaves the tank, lifts off and flies to her first spot; whelps pour out, then the Lair Guards. */
  private takeOff(): void {
    const t = this.t;
    this.phase = 2;
    this.emit('yell', "This meaningless exertion bores me. I'll incinerate you all from above!");
    this.emit('phase', 2);
    this.pose = 'takeoff';
    this.casting = null;
    this.spot = 3;
    this.p2At = t;
    this.side = this.combat.player.x >= 0 ? 0 : 1;
    // She stays in reach a while, then flies to her first spot.
    this.liftAt = t + spread(LIFT_OFF);
    this.flight = { from: { x: this.boss.x, z: this.boss.z }, to: spotOf(3), start: this.liftAt, end: this.liftAt + LIFT_FLIGHT, alt: [0, ROOM.altitude] };
    this.combat.enemyAttacks.on = false;
    this.next = {
      // The time the first one goes off: its cast starts FIRST_FIREBALL after 65 %.
      fireball: t + spread(FIRST_FIREBALL) + CAST.fireball,
      whelps: t + spread(WHELP_WAVES.p2),
      guards: t + spread(GUARD.at),
    };
    this.fireballs = 0;
    this.fireballsHere = Math.round(spread(FIREBALLS_PER_SPOT));
    this.breaths = 0;
  }

  /** Phase two: fireballs back to back from where she hovers; then she moves on. */
  private airPhase(): void {
    const t = this.t;
    if (this.flight) return;
    if (this.fireballEnd === null) {
      if (t < this.next.fireball - CAST.fireball) return;
      this.fireballEnd = Math.max(this.next.fireball, t + CAST.fireball);
      this.emit('fireballCast', undefined);
      return;
    }
    if (t < this.fireballEnd) return;
    this.fireballEnd = null;
    this.throwFireball();
    if (++this.fireballs < this.fireballsHere) {
      this.next.fireball = t + CAST.fireball;
      return;
    }
    this.moveOn();
  }

  /** A fireball: at you now and then (ours), else at someone in the raid around the room, where it may splash you. */
  private throwFireball(): void {
    const atYou = Math.random() < FIREBALL_AT_YOU;
    const a = rand(0, Math.PI * 2), r = rand(6, 26);
    const at = atYou ? this.you : { x: Math.sin(a) * r, z: Math.cos(a) * r };
    const flight = spread(FIREBALL_FLIGHT);
    this.emit('fireball', { flight, atYou, at });
    this.landings.push({ at, atYou, lands: this.t + flight });
  }

  private fireballsLand(you: Point): void {
    if (!this.landings.length) return;
    this.landings = this.landings.filter((l) => {
      if (this.t < l.lands) return true;
      if (l.atYou) this.hurt('fireball');
      else if (dist(you.x - l.at.x, you.z - l.at.z) <= FIREBALL_SPLASH) this.hurt('fireballSplash');
      return false;
    });
  }

  /** To the next spot, either way round; now and then a Deep Breath across the room. */
  private moveOn(): void {
    const t = this.t;
    const from = spotOf(this.spot);
    this.fireballs = 0;
    this.fireballsHere = Math.max(1, Math.round(spread(FIREBALLS_PER_SPOT)));
    const pct = this.boss.health / this.boss.maxHealth;
    if ((!this.breaths && pct <= 0.5) || Math.random() < BREATH_CHANCE) {
      // The emote as she breathes in where she hovers (five seconds); then she flies across, the fire behind her to the far wall.
      this.breaths++;
      const to = spotOf(this.spot + 3);
      const wall = { x: (to.x / ROOM.hover) * ROOM.radius, z: (to.z / ROOM.hover) * ROOM.radius };
      this.emit('emote', 'Onyxia takes in a deep breath...');
      this.emit('deepBreath', { from, to: wall, warn: true, duration: CAST.deepBreath });
      const go = t + CAST.deepBreath;
      this.spot += 3;
      this.flight = { from, to, start: go, end: go + BREATH_FLIGHT, alt: [ROOM.altitude, ROOM.altitude] };
      this.fire = { from, to: wall, start: go, end: go + (BREATH_FLIGHT * (ROOM.radius + ROOM.hover)) / (2 * ROOM.hover) };
      this.breathHit = false;
      this.next.breathGo = go;
    } else {
      // The logs' nine seconds from the last fireball to the next are the flight and the next cast.
      this.spot += Math.random() < 0.5 ? 1 : -1;
      const gap = spread(SPOT_GAP);
      this.flight = { from, to: spotOf(this.spot), start: t, end: t + gap - CAST.fireball, alt: [ROOM.altitude, ROOM.altitude] };
    }
    this.next.fireball = this.flight.end + CAST.fireball;
  }

  /** Once below 40 % and done moving: she lands in the middle of the room and the tank takes her back. */
  private land(): void {
    const since = this.p3At ?? this.t;
    this.phase = 3;
    this.emit('yell', "It seems you'll need another lesson, mortals!");
    this.emit('phase', 3);
    this.pose = 'landing';
    this.fireballEnd = null;
    this.flight = { from: { x: this.boss.x, z: this.boss.z }, to: { x: 0, z: 0 }, start: this.t, end: this.t + 4, alt: [ROOM.altitude, 0] };
    this.next = { whelps: since + spread(WHELP_WAVES.p3) };
    this.groundTimers(3, since);
  }

  private moveBoss(dt: number): void {
    const b = this.boss;
    const f = this.flight;
    if (this.next.breathGo !== undefined && this.t >= this.next.breathGo) {
      delete this.next.breathGo;
      this.emit('deepBreath', { from: this.fire!.from, to: this.fire!.to, warn: false, duration: this.fire!.end - this.fire!.start });
    }
    if (f && this.t >= f.start) {
      const k = Math.min(1, (this.t - f.start) / (f.end - f.start));
      const s = k * k * (3 - 2 * k);
      b.x = f.from.x + (f.to.x - f.from.x) * s;
      b.z = f.from.z + (f.to.z - f.from.z) * s;
      b.altitude = f.alt[0] + (f.alt[1] - f.alt[0]) * s;
      const dx = f.to.x - f.from.x, dz = f.to.z - f.from.z;
      if (dist(dx, dz) > 0.5) b.facing = Math.atan2(dx, dz);
      if (k >= 1) {
        this.flight = null;
        if (this.pose === 'takeoff') this.pose = 'flying';
        if (this.pose === 'landing') {
          this.pose = 'ground';
          b.altitude = 0;
          if (!this.tankBot) this.combat.enemyAttacks.on = true;
        }
      }
    }
    if (this.pose === 'flying' && !f) {
      // Hovering: she faces the middle of the room.
      b.facing = Math.atan2(-b.x, -b.z);
    }
    if (this.pose === 'ground') {
      // The tank holds her facing the north wall; with you tanking, she turns to you.
      const want = this.tankBot ? Math.atan2(ROOM.tank.x - b.x, ROOM.tank.z - b.z)
        : Math.atan2(this.combat.player.x - b.x, this.combat.player.z - b.z);
      let d = want - b.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      b.facing += Math.sign(d) * Math.min(Math.abs(d), 1.4 * dt);
    }
  }

  /** The Deep Breath's fire: its front burns you once as it passes (logs: one hit each, nothing after). 14 meters wide (ours). */
  private burn(you: Point): void {
    const f = this.fire;
    if (!f || this.t < f.start) return;
    const k = (this.t - f.start) / (f.end - f.start);
    if (k > 1 + FIRE_LINGERS / (f.end - f.start)) { this.fire = null; return; }
    if (this.breathHit || k > 1) return;
    const len = dist(f.to.x - f.from.x, f.to.z - f.from.z);
    const ux = (f.to.x - f.from.x) / len, uz = (f.to.z - f.from.z) / len;
    const along = (you.x - f.from.x) * ux + (you.z - f.from.z) * uz;
    const across = Math.abs((you.x - f.from.x) * uz - (you.z - f.from.z) * ux);
    const front = k * len;
    if (across < 7 && along <= front && along >= front - 6) {
      this.breathHit = true;
      this.hurt('deepBreath');
    }
  }

  // ------------------------------------------------------------ adds
  private waves(): void {
    const t = this.t;
    if (this.next.whelps !== undefined && t >= this.next.whelps) {
      this.spawnWhelps(this.firstWave ? 12 : 10, this.firstWave ? 3 : 2);
      this.firstWave = false;
      this.next.whelps = t + spread(WHELP_WAVES.every);
    }
    if (this.next.guards !== undefined && t >= this.next.guards) {
      delete this.next.guards;
      this.spawnGuards();
    }
  }

  /**
   * `n` whelps from both caves, for their cave's whelp tank. `loose` of them (ours) come at you instead, and the
   * raid kills them in a few seconds. Holding whelps yourself, your side's all come to you.
   */
  private spawnWhelps(n: number, loose: number): void {
    const list: Whelp[] = [];
    const yours = this.role.job === 'whelpTank' && (this.phase === 2 || this.role.p3Whelps);
    const order = shuffled(n);
    const atYou = new Set(yours ? [] : order.slice(0, loose));
    for (let i = 0; i < n; i++) {
      const side = i % 2;
      const cave = ROOM.caves[side];
      const unit: Unit = {
        id: 200 + this.review.whelpsSpawned, name: 'Onyxian Whelp', level: 60,
        // The armor is ours.
        health: WHELP_HEALTH, maxHealth: WHELP_HEALTH, armor: 1200, auras: new Map(),
        x: cave.x + rand(-2, 2), z: cave.z + rand(-3, 3), facing: 0, radius: 0.7, stayDead: true,
      };
      const held = yours && side === this.side;
      const w: Whelp = {
        unit, swingAt: this.t + rand(0.5, 1.5), diedAt: null,
        holder: atYou.has(i) || held ? null : side, raid: atYou.has(i) ? LOOSE_RAID : WHELP_AOE,
      };
      this.whelps.push(w);
      list.push(w);
      this.review.whelpsSpawned++;
      if (atYou.has(i)) this.review.whelpsAtYou++;
      if (held) this.review.whelpsHeld++;
    }
    this.combat.targets = this.units;
    this.emit('whelps', list);
  }

  /** The two Lair Guards, one out of each cave, for that cave's whelp tank; holding a guard yourself, your side's comes to you. */
  private spawnGuards(): void {
    const t = this.t;
    const list: Guard[] = ROOM.caves.map((cave, side) => ({
      unit: {
        id: 900 + side, name: 'Onyxian Lair Guard', level: 62, health: GUARD.health, maxHealth: GUARD.health,
        // The armor is ours.
        armor: 3400, auras: new Map(), x: cave.x, z: cave.z, facing: 0, radius: 1.5, stayDead: true,
      },
      holder: this.role.job === 'guardTank' && side === this.side ? null : side,
      swingAt: t + 2, novaAt: t + spread(GUARD.firstNova), novaEnd: null,
      igniteAt: t + rand(0.5, 1.5), burns: 0, diedAt: null,
    }));
    this.guards.push(...list);
    this.combat.targets = this.units;
    this.emit('guards', list);
  }

  /** Where a guard stands: in front of its whelp tank, toward the room (ours). */
  static guardSpot(holder: number): Point {
    const h = ROOM.holders[holder];
    return { x: h.x - Math.sign(h.x) * 2.8, z: h.z };
  }

  /**
   * Whelps fly at whoever they are after: the loose ones at you, biting; the others at their whelp tank,
   * whose group's area damage wears them down. The dead ones fall and go.
   */
  private moveWhelps(dt: number, you: Point): void {
    let changed = false;
    for (const w of this.whelps) {
      const u = w.unit;
      if (u.health <= 0) {
        if (w.diedAt === null) {
          w.diedAt = this.t;
          this.review.whelpsKilled++;
          if (w.holder === null && w.raid === LOOSE_RAID) this.review.whelpsAtYouKilled++;
        }
        continue;
      }
      // Around their tank they spread out a little, each at its own spot.
      const goal = w.holder === null ? you : {
        x: ROOM.holders[w.holder].x + Math.sin(u.id * 2.4) * 1.6,
        z: ROOM.holders[w.holder].z + Math.cos(u.id * 2.4) * 1.6,
      };
      const dx = goal.x - u.x, dz = goal.z - u.z;
      const d = dist(dx, dz);
      const reach = w.holder === null ? 1.4 : 0.3;
      // A step lands it at `reach`, give or take the last bit: within a micrometer it has arrived.
      if (d > reach + 1e-6) {
        // Ours: they fly at a run (6 m/s).
        const step = Math.min(d - reach, 6 * dt);
        u.x += (dx / d) * step;
        u.z += (dz / d) * step;
        u.facing = Math.atan2(dx, dz);
      } else if (w.holder !== null) {
        const h = ROOM.holders[w.holder];
        u.facing = Math.atan2(h.x - u.x, h.z - u.z);
        this.combat.damageUnit(u, w.raid * dt);
        if (this.t >= w.swingAt) { w.swingAt = this.t + WHELP_SWING; this.emit('bite', w); }
      } else {
        // At you: the raid's damage on it (a loose one dies in seconds; ones you hold, to the raid's area damage).
        this.combat.damageUnit(u, w.raid * dt);
        if (u.health > 0 && this.t >= w.swingAt) {
          w.swingAt = this.t + WHELP_SWING;
          this.review.whelpBites++;
          this.hit('whelp');
          this.emit('bite', w);
        }
      }
    }
    // The dead go after three seconds.
    const before = this.whelps.length;
    this.whelps = this.whelps.filter((w) => w.diedAt === null || this.t - w.diedAt < 3);
    if (this.whelps.length !== before) changed = true;
    if (changed) this.retarget();
  }

  /** The guards walk to their whelp tank (or to you, holding one); held there, the raid kills them while they cast. */
  private moveGuards(dt: number, you: Point): void {
    if (!this.guards.length) return;
    const t = this.t;
    for (const g of this.guards) {
      const u = g.unit;
      if (u.health <= 0) {
        g.diedAt ??= t;
        if (g.novaEnd !== null) {
          g.novaEnd = null;
          this.emit('blastNova', { guard: g, windup: false, radius: 0 });
        }
        continue;
      }
      // Yours follows you, a step away, and stands still while it casts.
      const spot = g.holder === null ? you : OnyxiaFight.guardSpot(g.holder);
      const reach = g.holder === null ? 2 : 0.3;
      const dx = spot.x - u.x, dz = spot.z - u.z;
      const d = dist(dx, dz);
      if (d > reach && g.novaEnd === null) {
        // Ours: they walk (4 m/s).
        const step = Math.min(d - reach * 0.5, 4 * dt);
        u.x += (dx / d) * step;
        u.z += (dz / d) * step;
        u.facing = Math.atan2(dx, dz);
        if (g.holder !== null) continue;
      }
      const h = g.holder === null ? you : ROOM.holders[g.holder];
      if (g.novaEnd === null) u.facing = Math.atan2(h.x - u.x, h.z - u.z);
      this.combat.damageUnit(u, GUARD.raidDps * dt);
      if (t >= g.swingAt) {
        g.swingAt = t + 2;
        this.emit('guardSwing', g);
        // On you, in reach: its swing, burning while Ignite Weapon lasts.
        if (g.holder === null && d <= reach + 1 && g.novaEnd === null) {
          this.review.guardSwings++;
          this.hit('guard');
          if (g.burns > 0) { g.burns--; this.hit('ignite'); }
        }
      }
      if (t >= g.igniteAt) {
        g.igniteAt = t + spread(GUARD.ignite);
        g.burns = GUARD.burns;
        this.emit('ignite', g);
      }
      if (g.novaEnd === null && t >= g.novaAt) {
        g.novaEnd = t + CAST.blastNova;
        g.novaAt += spread(GUARD.nova);
        this.emit('blastNova', { guard: g, windup: true, radius: GUARD.radius });
      } else if (g.novaEnd !== null && t >= g.novaEnd) {
        g.novaEnd = null;
        this.emit('blastNova', { guard: g, windup: false, radius: GUARD.radius });
        if (dist(you.x - u.x, you.z - u.z) <= GUARD.radius) this.hurt('blastNova');
      }
    }
    const before = this.guards.length;
    this.guards = this.guards.filter((g) => g.diedAt === null || t - g.diedAt < 3);
    if (this.guards.length !== before) this.retarget();
  }

  private retarget(): void {
    this.combat.targets = this.units;
    if (this.combat.target && !this.combat.targets.includes(this.combat.target)) this.combat.target = null;
  }

  /** The healer: a heal when you are missing enough health (ours: a quarter of your health every 1.5 seconds). */
  private healer(): void {
    const p = this.combat.player;
    if (this.t < this.healAt || p.health <= 0) return;
    const missing = p.maxHealth - p.health;
    if (missing < 250) return;
    this.healAt = this.t + 1.5;
    const n = Math.round(Math.min(missing, p.maxHealth * 0.25 + rand(0, 120)));
    this.combat.healPlayer(n);
    this.emit('heal', n);
  }

  private finish(won: boolean): void {
    if (this.over) return;
    this.over = true;
    this.review.won = won;
    this.review.time = this.t;
    this.review.phase = this.phase;
    this.combat.enemyAttacks.on = false;
    this.combat.fearedUntil = -Infinity;
    // A win: the raid finishes the whelps and guards still standing.
    if (won) {
      for (const w of this.whelps) {
        if (w.unit.health <= 0) continue;
        w.unit.health = 0;
        w.diedAt = this.t;
        this.review.whelpsKilled++;
      }
      for (const g of this.guards) if (g.unit.health > 0) { g.unit.health = 0; g.diedAt = this.t; }
    }
    if (!won) this.emit('yell', 'Learn your place, mortal!');
    this.emit('end', this.review);
  }
}
