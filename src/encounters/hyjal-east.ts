// Hyjal Summit, the first five: Bandalar, Old Gloomlurker, Gharalis, Kathris and
// the Ancient of Decay. Health, clocks, hits and lives are medians of first kills
// on Warcraft Logs after the December hotfixes (research/hyjal.md). Ours: where
// things land, warnings, healing, and how often a mark picks you.
import type { Combat } from '../engine/combat';
import type { Hit, Unit } from '../engine/types';
import { SummitFight, angle, at, blue, distance, gold, green, orange, polar, purple, seconds, yd } from './hyjal';
import type { Point } from './onyxia';
import { enemy, type Role } from './prison';

// ------------------------------------------------------------------ Bandalar
const BANDALAR = {
  kills: 20, hp: 1505108, tenths: [21.2, 15.1, 21.4, 20.1, 16.6, 19.5, 20, 19.5, 17.4, 16.7],
  slash: [14.2, 33.2, 53.2, 72.5, 93.2, 113.8, 133.6, 154, 174.5, 193.3], slashGap: 20.5, slashHit: 4570, slashTank: 4355,
  // Five rooted, then three marked, with the roots still on some of them.
  roots: [48.9, 109.7, 170.4], wrath: [51.6, 112.3, 173.1], minute: 60.7, wrathHit: 2222, fuse: 6,
  waves: [20.5, 81.2, 142], waveCount: 8, waveStep: 1.25, treantHp: 24000, treantLife: 33, treantHit: 1201, thorns: 75, swing: 3267,
};
export class BandalarFight extends SummitFight {
  protected kills = BANDALAR.kills;
  protected labels = ['Bandalar', 'Treants'];
  protected heals = { damage: 900, tank: 2100, pool: 200 };
  private thorned = 0;
  constructor(c: Combat, role: Role) { super(c, 'bandalar', role, enemy(701, 'Bandalar', BANDALAR.hp, 2.2), 'bandalar'); }
  protected open(): void {
    const n = BANDALAR, drill = this.role.job === 'mark';
    this.swingHit = n.swing;
    this.thorned = 0;
    this.timed('Wild Slash', n.slash, n.slashGap, 1, () => {}, { hint: this.tank ? 'Wild Slash soon: keep him turned away' : 'Wild Slash soon: stay behind him', begin: () => {
      const b = this.boss;
      this.spot({ name: 'Wild Slash', x: b.x, z: b.z, r: 15 * yd, at: this.t + 1, hit: this.tank ? n.slashTank / 0.9 : n.slashHit, arc: 0.6, dir: b.facing, color: orange, counts: !this.tank,
        land: (inside) => { if (!this.tank && inside) this.tally('Out of Wild Slash', false, 'Stay behind Bandalar. Only his tank stands in front.'); } });
    } });
    this.timed('Entangling Roots', n.roots, n.minute, 3, () => { if (!this.tank && !this.mark && this.chosen(0.25, '')) this.root(2.7); }, { show: false });
    this.timed("Heaven's Wrath", drill ? [15, 33, 51.6, 72, 92, 112.4, 133, 153, 173] : n.wrath, drill ? 20 : n.minute, 2, () => this.wrath());
    this.clock('Force of Nature', n.waves, n.minute, () => this.wake(), { hint: this.tank ? 'Treants soon: gather them on him' : 'Treants soon: the tanks bring them to him' });
  }
  private wrath(): void {
    const n = BANDALAR, r = 10 * yd, mine = !this.tank && !this.mark && this.chosen(0.4);
    if (mine) this.mark = { name: "Heaven's Wrath", r, at: this.t + n.fuse, color: gold, hint: "Heaven's Wrath on you! Run 10 yards from everyone",
      done: (clear) => {
        this.hurt(clear ? n.wrathHit : n.wrathHit * 2, "Heaven's Wrath");
        this.onImpact(this.player, r, gold);
        this.tally("Heaven's Wrath carried away", clear, 'Start walking the moment the ring appears. You have 6 seconds.');
      } };
    for (let k = mine ? 1 : 0; k < 3; k += 2) {
      const i = this.raider(true), out = polar(30, angle(this.boss, this.raiders[i]) + k * 0.3);
      this.send(i, out, n.fuse + 1.5);
      this.spot({ name: "Heaven's Wrath", ...out, r, at: this.t + n.fuse, hit: n.wrathHit, color: gold, on: this.raiders[i],
        land: (inside) => { if (!mine) this.tally("Clear of others' Wrath", !inside, 'A marked raider needs 10 yards of room too.'); } });
    }
  }
  private wake(): void {
    const n = BANDALAR, from = 2 * Math.PI * this.c.random();
    for (let i = 0; i < n.waveCount; i++) {
      // The other tank brings them to his side, where cleaves hit both. One is yours:
      // most specs gave the Treants a quarter to a third of their damage.
      const side = polar(2.8, this.boss.facing + Math.PI + (i % 4 - 1.5) * 0.6, this.boss);
      this.spawn('treant', 'treant', 'Treant', n.treantHp, polar(27, from + i * 2.4), { speed: 5.2, slowable: true, radius: 0.9, life: n.treantLife + i, from: 5 + i * n.waveStep, yours: this.role.job !== 'boss' && i < 1,
        goal: () => side, swing: this.tank ? { hit: n.treantHit, every: 6, at: this.t + 8 + i * 0.75 } : undefined });
    }
  }
  /** Thorns Aura: every melee swing or strike on him costs you health. */
  protected struck(h: Hit): void {
    if (h.target !== this.boss || h.periodic || h.spell || h.ranged) return;
    if (!h.white && !h.weaponStrike) return;
    this.thorned++;
    this.hurt(BANDALAR.thorns, 'Thorns Aura');
  }
  protected act(dt: number): void { this.pace(this.boss, BANDALAR.tenths, dt); this.face(this.boss); }
  protected status(): string { const k = this.mobs.length; return k ? k + (k === 1 ? ' Treant' : ' Treants') + ' awake' : 'Bandalar'; }
  protected extra(): [string, string, string | null][] { return this.thorned ? [['Hits you took from Thorns Aura', String(this.thorned), null]] : []; }
}

// ------------------------------------------------------------ Old Gloomlurker
const GLOOM = {
  kills: 20, hp: 1428900, tenths: [28.2, 24.1, 24.4, 25, 22.5, 24.8, 25.1, 26.5, 21.8, 18.5],
  horrors: [33.4, 77.1, 120.8, 164.5, 208, 252], horrorGap: 43.7, horrorHp: 39416, horrorLife: 18.3, agony: 309, agonyEvery: 3,
  wail: [18.2, 36.4, 55.8, 77.7, 101.3, 115.4, 146.8, 165.6, 183, 203.3, 222, 241], wailGap: 19.4, wailHit: 1030, wailTank: 550,
  blow: [35.2, 70.5, 105.7, 141.4, 176.8, 212, 247], blowGap: 35.2, blowTank: 2254, fogHp: 120000, fogPace: 380, swing: 3453,
};
export class GloomlurkerFight extends SummitFight {
  protected kills = GLOOM.kills;
  protected labels = ['Gloomlurker', 'Horrors', 'Foglurker'];
  protected heals = { damage: 850, tank: 2000, pool: 200 };
  constructor(c: Combat, role: Role) { super(c, 'gloomlurker', role, enemy(702, 'Old Gloomlurker', GLOOM.hp, 2.6), 'gloomlurker'); }
  protected column(u: Unit): number { return u === this.boss ? 0 : u.name === 'Foglurker' ? 2 : 1; }
  protected open(): void {
    const n = GLOOM;
    this.swingHit = n.swing;
    this.timed('Beseech the Mists', n.horrors, n.horrorGap, 3, () => this.horror(), { hint: this.role.job === 'damage' ? 'A Horror is about to rise. Get ready to run to it' : undefined });
    this.clock('Gruesome Wail', n.wail, n.wailGap, () => {
      this.blast('Gruesome Wail', this.tank ? n.wailTank / 0.9 : n.wailHit, this.boss, 30 * yd, true, purple);
    });
    // One Foglurker comes early and stays: the other tank keeps it beside him.
    this.clock('foglurker', [6], Infinity, () => this.spawn('fog', 'foglurker', 'Foglurker', n.fogHp, polar(26, 1.2), { speed: 4, radius: 1, from: 6, assist: n.fogPace, yours: false, goal: () => at(4.6, 1.2) }), { show: false });
    if (this.tank) this.clock('Mournful Blow', n.blow, n.blowGap, () => {
      if (!this.holds) return;
      this.strike('Mournful Blow', n.blowTank);
      this.knock(this.boss, 9);
      this.trade(n.blowGap - 2);
    }, { hint: 'Mournful Blow soon: it throws you back and wipes your threat' });
  }
  private horror(): void {
    const n = GLOOM, where = this.anywhere(20, 27);
    this.spawn('horror', 'horror', 'Mist-Forgotten Horror', n.horrorHp, where, { radius: 1.3, life: n.horrorLife, from: 5, yours: this.role.job !== 'boss',
      gone: (m, killed) => { if (this.role.job === 'damage') this.tally('Horrors down in ' + Math.round(n.horrorLife) + 's', killed && this.t - m.born <= n.horrorLife + 0.1, 'Run as soon as it rises. Its Agony hits the raid until it dies.'); } });
  }
  protected act(dt: number): void {
    this.pace(this.boss, GLOOM.tenths, dt);
    this.face(this.boss);
    // Writhing Agony, from every Horror alive, on everyone.
    const up = this.of('horror');
    for (const m of up) if (Math.floor((this.t - m.born) / GLOOM.agonyEvery) > Math.floor((this.t - dt - m.born) / GLOOM.agonyEvery)) this.hurt(GLOOM.agony, 'Writhing Agony');
    if (up.length && this.role.job === 'damage') this.say('Kill the Horror, then back to Gloomlurker');
  }
  protected status(): string { const k = this.of('horror').length; return k ? (k === 1 ? 'A Horror' : k + ' Horrors') + ' in the mist' : 'Old Gloomlurker'; }
}

// ------------------------------------------------------- Gharalis the Abyssal
const GHARALIS = {
  kills: 20, hp: 600138,
  // The second one died in 81 seconds taking a fifth more.
  husks: [88, 97], ghost: 619190, out: 29.5,
  // The raid's 60 % of Kathris over the 29.5 and 23.6 seconds she was out.
  ghostRate: 0.0113, weak: 1.2,
  // Clocks from the start of each husk.
  scream: [[14, 46.9, 68.7], [7.4, 38, 61.9]], screamGap: 25, screamHit: 657, screamTick: 108, screamEvery: 2, screamFor: 30,
  miasma: [[14.4, 32.5, 50.7, 68.9], [4.4, 25.1, 44.5, 61.1, 75.9]], miasmaGap: 18, miasmaHit: 312,
  spit: [[11.4, 17.8, 27.9, 33.3, 40.1, 44, 49.7, 55.1, 61.1, 66.5, 74.3, 80], [8.4, 20.4, 27.4, 35, 43.3, 50.5, 58.5, 68.4, 75.3]], spitGap: 6, spitHit: 1954, acid: 884, acidFor: 25,
  bite: [[20.5, 41.2, 61.8, 82], [5.6, 27.2, 47.9, 70.2]], biteGap: 21.5, biteTank: 2486, bleedTank: 245, swing: 3425, ghostSwing: 4097,
  // The water boils about once a husk (ours: the raid was rarely in it to say when).
  boil: 48, boilFor: 8, boilHit: 2150,
};
export const SHORE = 22.6;
export class GharalisFight extends SummitFight {
  readonly ghost = enemy(711, 'Kathris', GHARALIS.ghost, 1.2);
  protected kills = GHARALIS.kills;
  protected labels = ['Gharalis', 'Kathris'];
  protected heals = { damage: 1150, tank: 2300, pool: 200 };
  protected victory = ' · Kathris flees';
  /** 1 husk, 2 ghost, 3 husk again, 4 ghost… */
  stage = 1;
  private until = 0;
  private boiling = 0;
  private scald = 0;
  constructor(c: Combat, role: Role) {
    super(c, 'gharalis', role, enemy(703, 'Gharalis the Abyssal', GHARALIS.hp, 2.6), 'gharalis');
    this.bosses.push(this.ghost);
  }
  protected get edge(): number { return 26; }
  get out(): boolean { return this.stage % 2 === 0; }
  get assignedBoss(): Unit { return this.out ? this.ghost : this.boss; }
  protected get beaten(): boolean { return this.ghost.health <= this.ghost.maxHealth * 0.4; }
  protected column(u: Unit): number { return u === this.ghost ? 1 : 0; }
  get obstacles() { return this.out ? [{ x: this.ghost.x, z: this.ghost.z, r: 1 }] : [{ x: this.boss.x, z: this.boss.z, r: 2.4 }]; }
  protected open(): void {
    this.stage = 1;
    this.until = this.boiling = this.scald = 0;
    this.husk();
  }
  /** Each husk starts his list from the top. */
  private husk(): void {
    const n = GHARALIS, k = this.stage === 1 ? 0 : 1, drill = this.role.job === 'mark', list = (l: number[]) => l.map((t) => this.t + t);
    this.clocks = [];
    this.swingHit = n.swing;
    this.timed('Boiling Scream', list(n.scream[k]), n.screamGap, 2, () => { this.blast('Boiling Scream', n.screamHit, this.boss, Infinity, true); this.dot('Boiling Scream', n.screamTick, n.screamEvery, n.screamFor, true); });
    this.clock('Reeking Miasma', list(n.miasma[k]), n.miasmaGap, () => { if (!this.tank && !this.mark && (drill || this.c.random() < 0.35)) this.miasma(); });
    this.clock('Boiling Water', [this.t + n.boil], 90, () => { this.boiling = this.t + 2 + n.boilFor; }, { hint: 'The water is about to boil. Stay on the stone' });
    this.timed('Rotting Spit', list(n.spit[k]), n.spitGap, 2.5, () => {}, { show: false, begin: () => {
      const p = this.near(5), far = Math.sqrt(p.x * p.x + p.z * p.z), q = far > SHORE - 3 ? at(p.x * (SHORE - 3) / far, p.z * (SHORE - 3) / far) : p, near = distance(q, this.player) < 3.4;
      this.spot({ name: 'Rotting Spit', ...q, r: 3.4, at: this.t + 2.5, hit: n.spitHit, color: green, land: (inside) => {
        if (near || inside) this.tally('Out of Rotting Spit', !inside, 'Leave the green circle before the acid lands.');
        this.zone({ name: 'the acid', x: q.x, z: q.z, r: 3.4, color: green, until: this.t + n.acidFor, hit: n.acid, every: 1 });
      } });
    } });
    if (this.tank) this.clock('Vicious Bite', list(n.bite[k]), n.biteGap, () => {
      if (!this.holds) return;
      this.strike('Vicious Bite', n.biteTank);
      this.dot('Vicious Bite', n.bleedTank / 0.9, 1, 20, true);
      this.trade(n.biteGap - 1.5);
    }, { hint: 'Vicious Bite soon: the other tank takes him after it' });
  }
  private miasma(): void {
    const n = GHARALIS, p = this.player, start = this.t, far = Math.sqrt(p.x * p.x + p.z * p.z), goal = far > 3 ? at(p.x * 24.2 / far, p.z * 24.2 / far) : at(0, -24.2);
    this.mark = { name: 'Reeking Miasma', r: 5, at: this.t + 30, color: green, hint: 'Reeking Miasma! Wash it off in the water', goal, every: 2, next: this.t + 2,
      tick: () => this.hurt(n.miasmaHit, 'Reeking Miasma'),
      release: () => distance(at(0, 0), this.player) > SHORE + 0.3,
      done: () => { this.tally('Miasma washed off in 8s', this.t - start <= 8, 'Run straight for the nearest water. The raid took 8 seconds.'); this.onImpact(this.player, 2, blue); } };
  }
  protected act(dt: number): void {
    const n = GHARALIS, p = this.player;
    if (!this.out) {
      this.raid(this.boss, 1, n.husks[this.stage === 1 ? 0 : 1], dt);
      this.face(this.boss);
      if (this.boss.health <= 0) this.swap();
    } else {
      this.c.damageUnit(this.ghost, n.ghostRate * this.ghost.maxHealth * dt);
      this.face(this.ghost);
      if (this.t >= this.until) this.swap();
    }
    const wet = distance(at(0, 0), p) > SHORE, bubbling = this.t < this.boiling - n.boilFor;
    if (wet && !bubbling && this.t < this.boiling && this.t >= this.scald) { this.scald = this.t + 0.5; this.review.ground += 0.5; this.hurt(n.boilHit, 'Boiling Water', true); }
    if (this.t < this.boiling) this.say(bubbling ? 'The water starts to bubble. Out of it!' : 'The water is boiling. Stay on the stone', wet);
  }
  private swap(): void {
    this.stage++;
    this.spots.length = 0;
    this.swingAt = this.t + 2;
    if (this.out) {
      this.clocks = [];
      this.until = this.t + GHARALIS.out;
      this.ghost.x = this.boss.x; this.ghost.z = this.boss.z + (this.tank ? 0 : 3);
      this.ghost.facing = this.boss.facing;
      this.enter(this.ghost, 'kathris');
      this.swingHit = GHARALIS.ghostSwing;
      this.onImpact(this.ghost, 9, purple);
      this.aim(this.ghost);
    } else {
      this.leave(this.ghost);
      this.boss.auras.clear();
      this.boss.health = this.boss.maxHealth;
      // Unstable Possession: the second husk takes more.
      this.boss.incomingScale = GHARALIS.weak;
      this.husk();
      this.onImpact(this.boss, 9, purple);
      this.aim(this.boss);
    }
  }
  protected status(): string {
    const left = Math.round(100 * this.ghost.health / this.ghost.maxHealth);
    if (this.out) return 'Kathris is out · ' + seconds(this.until - this.t) + ' · ' + left + '%, flees at 40%';
    return this.stage === 1 ? 'The husk' : 'The husk again · Kathris at ' + left + '%';
  }
}

// ------------------------------------------------------- Kathris the Haunted
const KATHRIS = {
  // She comes with the 40 % she fled with.
  kills: 20, hp: 3588543, from: 0.4, tenths: [9, 9, 9, 9, 9, 9, 41.2, 56.2, 56.7, 57.1],
  // Soul Tether ends as Soul Rip lands: five seconds later the souls are born and fly to her.
  tether: [46.6, 103.3, 160.8, 218], tetherGap: 57.1, ripFor: 5, souls: [5, 8, 10], soulHp: 9258, soulSpeed: 0.95, puddle: 649, malady: 508, maladyFor: 5,
  shriek: [7.2, 28.1, 77.4, 128.9, 158.7, 194.1], shriekDrill: [8.7, 29.9, 62, 79.1, 95.7, 120, 146, 176, 204], shriekGap: 39, shriekHit: 3070, silence: 6,
  haunt: [22.1, 81.2, 137.3, 195.2], hauntGap: 57, hauntHit: 610, mind: [15.8, 87, 146.9, 205.6], mindGap: 61, mindHit: 1332,
  bolt: [6.4, 33.1, 92, 136.1, 176.4, 202.8], boltGap: 41, boltTank: 5602, boltTwice: 8281, swing: 4847,
};
export class KathrisFight extends SummitFight {
  protected kills = KATHRIS.kills;
  protected labels = ['Kathris', 'Souls'];
  protected heals = { damage: 1050, tank: 2200, pool: 200 };
  private set = 0;
  constructor(c: Combat, role: Role) { super(c, 'kathris', role, enemy(704, 'Kathris the Haunted', KATHRIS.hp, 1.2), 'kathris'); }
  protected open(): void {
    const n = KATHRIS, mark = this.role.job === 'mark', kick = this.role.job === 'kick';
    this.boss.health = Math.round(n.hp * n.from);
    this.swingHit = n.swing;
    this.set = 0;
    this.timed('Soul Tether', mark ? [20, 60, 104.5, 146, 188] : n.tether, mark ? 42 : n.tetherGap, 3, () => this.rip(), { lead: 4, hint: 'Soul Tether soon: the marked go to the gold spot', begin: () => {
      this.spot({ name: 'Soul Tether', x: this.boss.x, z: this.boss.z, r: 3.1, at: this.t + 3, hit: 0, color: purple, counts: false, land: (inside) => {
        if (this.tank) return;
        if (distance(this.boss, this.player) < 7) this.tally('Clear of the Tether fear', !inside, 'She fears whoever stands inside her. Hit her from the edge of your reach.');
        if (inside) this.fear(3);
      } });
    } });
    this.timed('Shriek', kick ? n.shriekDrill : n.shriek, n.shriekGap, 2, () => {
      this.hurt(n.shriekHit, 'Shriek');
      this.stun(n.silence, 'Silenced by Shriek');
      this.onImpact(this.boss, 26, purple);
    }, { kicked: () => {}, show: kick, hint: kick ? 'Shriek soon: hold your interrupt' : undefined });
    this.timed('Haunt', n.haunt, n.hauntGap, 1.5, () => { this.onImpact(this.boss, 26, purple); this.dot('Haunt', n.hauntHit, 1, 5); });
    this.clock('Tortured Mind', n.mind, n.mindGap, () => { if (this.chosen(0.25, '')) this.hurt(n.mindHit, 'Tortured Mind'); }, { show: false });
    if (this.tank) {
      let last = -99;
      this.timed('Shrouding Bolt', n.bolt, n.boltGap, 1.5, () => { this.strike('Shrouding Bolt', this.t - last < 15 ? n.boltTwice : n.boltTank, false); last = this.t; this.trade(n.boltGap - 2); }, { when: () => this.holds, hint: 'Shrouding Bolt soon: the other tank takes her after it' });
    }
  }
  private rip(): void {
    const n = KATHRIS, count = n.souls[Math.min(this.set, n.souls.length - 1)], side = this.set % 2 ? -1 : 1, place = at(13 * side, this.tank ? 9 : -9), mine = !this.tank && this.chosen(0.5);
    this.set++;
    if (mine) this.mark = { name: 'Soul Rip', r: 0, at: this.t + n.ripFor, color: purple, hint: 'Soul Rip! Take it to the gold spot', goal: place,
      done: () => {
        this.tally('Soul left on the gold spot', distance(place, this.player) <= 4.5, 'Go to the arrow at once, then step out of the puddle.');
        this.soul({ x: this.player.x, z: this.player.z }, 0);
      } };
    for (let i = 0; i < 2; i++) this.send(this.raider(), polar(2, i * 2.5, place), n.ripFor + 2);
    this.clock('souls', [this.t + n.ripFor], Infinity, () => { this.stop('souls'); for (let i = mine ? 1 : 0; i < count; i++) this.soul(polar(1 + 2.4 * this.c.random(), i * 2.39, place), i); }, { show: false });
  }
  private soul(where: Point, i: number): void {
    const n = KATHRIS;
    if (i < 4) this.zone({ name: 'the puddle', x: where.x, z: where.z, r: 2.1, color: purple, until: this.t + 8, starts: this.t + 1, hit: n.puddle, every: 1 });
    // One dies after another; the last ones are close to her when the raid gets to them.
    this.spawn('soul', 'soul', 'Fragmented Soul', n.soulHp, where, { speed: n.soulSpeed, radius: 0.7, from: 1.5 + 0.7 * i, life: 6 + 0.95 * i, reach: 3, goal: () => this.boss,
      arrive: (m) => { this.tally('Souls stopped before Kathris', false, 'Souls first: each one that reaches her burns the whole raid.'); this.dot('Malady', n.malady, 1, n.maladyFor); this.onImpact(this.boss, 20, purple); this.dismiss(m, false); },
      gone: (_m, killed) => { if (killed) this.tally('Souls stopped before Kathris', true, ''); } });
  }
  protected act(dt: number): void {
    this.pace(this.boss, KATHRIS.tenths, dt);
    this.face(this.boss);
    if (this.mobs.length && !this.tank) this.say('The souls are flying to her! Kill them all', true);
  }
  protected status(): string { const k = this.mobs.length; return k ? k + (k === 1 ? ' soul' : ' souls') + ' left' : 'Kathris'; }
}

// --------------------------------------------------------- Ancient of Decay
const ANCIENT = {
  kills: 20, hp: 1027826, tenths: [15.2, 11.6, 15.3, 13.9, 12.6, 13.7, 16.9, 14.4, 13, 12.9],
  mycosis: [12.1, 25.1, 37.9, 50.8, 60.1, 73.9, 90.7, 103.2, 111.7, 122.6, 141], mycosisGap: 12.1, mycosisHit: 198, patch: 600,
  // Fungi come in waves: for eight seconds, three to six more each second.
  waves: [26.9, 78.2, 129.5], waveGap: 51.3, fuse: 5, sporeHit: 1947, sporeR: 4.6, sporeEvery: 3,
  breath: [15.8, 34.8, 53.4, 71.5, 89.5, 107.8, 125, 148], breathGap: 18.2, breathHit: 3163, breathTank: 3139,
  strike: [8.4, 27.3, 40.5, 52.9, 67.3, 87.5, 101.2, 112.9, 134.2, 145.8], strikeGap: 14.1, strikeTank: 3913, swing: 4579, every: 3.1,
};
export class AncientFight extends SummitFight {
  protected kills = ANCIENT.kills;
  protected labels = ['Ancient of Decay'];
  protected heals = { damage: 900, tank: 2300, pool: 150 };
  private slot = 0;
  private spored = 0;
  constructor(c: Combat, role: Role) { super(c, 'ancient', role, enemy(705, 'Ancient of Decay', ANCIENT.hp, 2.6), 'ancient'); }
  protected open(): void {
    const n = ANCIENT, drill = this.role.job === 'mark';
    this.swingHit = n.swing;
    this.c.enemyAttacks.speed = n.every;
    this.slot = this.spored = 0;
    this.clock('Mycosis', n.mycosis, n.mycosisGap, (i) => {
      if (!this.tank && !this.mark && this.chosen(0.3)) this.infect();
      if (i % 2) return;
      const k = this.raider(true), out = this.edgeSpot();
      this.send(k, out, 8);
      this.patch(out, 8);
    }, { show: drill });
    this.clock('Fungi', n.waves, n.waveGap, () => {
      for (let i = 0; i < 8; i++) this.clock('fungus ' + i, [this.t + 0.05 + i], Infinity, () => {
        this.stop('fungus ' + i);
        for (let k = 0; k < 2; k++) { const p = this.near(k ? 14 : 6); this.fungus(distance(p, this.boss) < 3.4 ? polar(4.6, angle(this.boss, p), this.boss) : p); }
      }, { show: false });
    }, { lead: 4, hint: 'Fungi soon: they burst 5 seconds after they sprout' });
    this.clock('Rotting Breath', n.breath, n.breathGap, () => {
      const b = this.boss;
      this.cast(b, 'Rotting Breath', 1.2, () => {});
      this.spot({ name: 'Rotting Breath', x: b.x, z: b.z, r: 15 * yd, at: this.t + 1.2, hit: this.tank ? n.breathTank / 0.9 : n.breathHit, arc: 0.6, dir: b.facing, color: green, counts: !this.tank,
        land: (inside) => { if (inside && !this.tank) this.tally('Out of Rotting Breath', false, 'Stay behind him.'); } });
    }, { hint: this.tank ? 'Rotting Breath soon: keep him turned away' : undefined });
    if (this.tank) this.clock('Putrid Strike', n.strike, n.strikeGap, () => { if (this.holds && distance(this.boss, this.player) < 7) this.strike('Putrid Strike', n.strikeTank); });
  }
  /** Clean ground, one place after another round the edge. */
  private edgeSpot(): Point { this.slot++; return polar(30, (this.tank ? 0 : Math.PI) + (this.slot % 2 ? 1 : -1) * (0.25 + 0.17 * this.slot)); }
  private fungus(p: Point): void {
    const n = ANCIENT, near = distance(p, this.player) < n.sporeR;
    const m = this.spawn('fungus', 'fungus', 'Fungus', 9999999, p, { radius: 0.4, assist: 0, yours: false });
    // It is scenery with a fuse: nothing to hit.
    this.c.targets = this.c.targets.filter((u) => u !== m.unit);
    this.spot({ name: 'Spore Explosion', ...p, r: n.sporeR, at: this.t + n.fuse, hit: 0, color: orange, land: (inside) => {
      this.dismiss(m, false);
      if (inside && this.t >= this.spored) { this.spored = this.t + n.sporeEvery; this.hurt(n.sporeHit, 'Spore Explosion'); }
      if (near || inside) this.tally('Clear of Spore Explosion', !inside, 'You have 5 seconds from the moment the ring appears.');
    } });
  }
  private patch(p: Point, wait: number): void { this.zone({ name: 'the mushrooms', x: p.x, z: p.z, r: 2.8, color: green, starts: this.t + wait, until: Infinity, hit: ANCIENT.patch, every: 1 }); }
  private infect(): void {
    const n = ANCIENT, goal = this.edgeSpot(), start = this.t;
    this.mark = { name: 'Mycosis', r: 7, at: this.t + 30, color: green, hint: 'Mycosis! Walk it to clean ground at the edge', goal, every: 1, next: this.t + 1,
      tick: () => this.hurt(n.mycosisHit, 'Mycosis'),
      release: () => this.nearest >= 7 && (distance(at(0, 0), this.player) > 22 || this.t - start > 15),
      done: () => { this.tally('Mycosis dropped at the edge in 8s', this.t - start <= 8, 'Go out at once. The dispel comes when you are clear of the raid.'); this.patch({ x: this.player.x, z: this.player.z }, 2); this.say('Dispelled. Step off the mushrooms!'); } };
  }
  protected act(dt: number): void { this.pace(this.boss, ANCIENT.tenths, dt); this.face(this.boss); }
  protected status(): string { return 'Ancient of Decay'; }
}
