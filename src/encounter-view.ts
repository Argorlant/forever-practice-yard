// The Onyxia encounter on screen (the rules are in src/encounters/onyxia.ts):
// her and the whelps (built in code, or models of the player's own), the Lair
// Guards, the lair, the simulated tank and healer, Flame Breath, Cleave, Wing
// Buffet, the fireballs and their splash, the Deep Breath's fire with its
// warning on the floor, Blast Nova's reach, the lava, her yells and emotes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Combat } from './engine/combat';
import type { CharacterLook, Unit } from './engine/types';
import { CRACKS, FIRE_LINGERS, ROOM, type Guard, type OnyxiaFight, type Point, type Review, type Whelp } from './encounters/onyxia';
import { Character } from './scene/character';
import type { Controls } from './scene/controls';
import { ModelSource, type CustomModel } from './scene/custom-model';
import { GUARD_LOOK, ModelDragon, ONYXIA_LOOK, ProceduralDragon, WHELP_LOOK, type DragonFigure, type DragonPose } from './scene/dragon';
import type { EnemyView } from './scene/enemy';
import { Lair } from './scene/lair';
import type { Vfx } from './scene/vfx';
import type { Floaters } from './ui/floaters';
import type { Hud } from './ui/hud';

export interface ViewDeps<R = Review> {
  scene: THREE.Scene;
  camera: THREE.Camera;
  vfx: Vfx;
  hud: Hud;
  floaters: Floaters;
  controls: Controls;
  combat: Combat;
  /** The yard's list of what it fights: targeting, clicks and floating text read it. */
  enemies: { dummy: EnemyView; unit: Unit }[];
  modelUrl: string;
  /** The tank's look, or null when you are the tank. */
  tankLook: CharacterLook | null;
  /** The whelp tanks' look, at the caves. */
  whelpTankLook: CharacterLook;
  healerLook: CharacterLook;
  /** `npm run dev`: a model of yours for someone in the raid, else they are dressed in code. */
  raidModel?(role: 'tank' | 'healer' | 'whelpTank'): Promise<CustomModel | null>;
  playerPos(): THREE.Vector3;
  /** The floor's height at (x, z): flat in the built-in lair, the place's own floors in yours. */
  groundAt(x: number, z: number): number;
  /** The fight is over: show the review. */
  onEnd(review: R): void;
}

/** What the view asks of a body in the raid: the character dressed in code, or a model of yours. */
type RaidBody = Pick<Character, 'root' | 'swing' | 'setLocomotion' | 'update' | 'play'>;

/** Her model is thirty yards long: drawn at this share of it to fit the room (ours). */
const ONYXIA_SCALE = 0.55;
/** The dragon built in code: Onyxia's length and a whelp's, in meters. */
const ONYXIA_LENGTH = 17;
const WHELP_LENGTH = 2.2;
/** A Lair Guard, built in code (ours). */
const GUARD_LENGTH = 4.5;
/** A fireball's splash, drawn where it lands (8 yards, as in onyxia.ts). */
const SPLASH = 7.3;

const v3 = (p: Point, y = 0) => new THREE.Vector3(p.x, y, p.z);

export class OnyxiaView {
  readonly lair = new Lair();
  private boss: DragonFigure;
  private whelps = new Map<Whelp, DragonFigure>();
  private guards = new Map<Guard, DragonFigure>();
  /** Blast Nova's reach on the floor around a guard while it casts (a practice aid; WoW shows the cast only). */
  private novaRings = new Map<Guard, THREE.Mesh>();
  /** Where your job is: a gold ring on the floor there (a practice aid), following a unit if it is one. */
  private jobMark: THREE.Mesh;
  private jobAt: Point | null = null;
  private tank: RaidBody | null = null;
  /** The whelp tanks at the caves, holding the whelps their groups kill. */
  private whelpTanks: { body: RaidBody; swing: number; clap: number }[] = [];
  private healer: RaidBody = new Character();
  private gone = false;
  private stripe: THREE.Mesh | null = null;
  private deepBreath: { from: Point; to: Point; start: number; end: number; laid: number } | null = null;
  private breathFire = 0;
  private landings: { at: number; pos: () => THREE.Vector3; splash: boolean }[] = [];
  private shake = 0;
  private t = 0;
  private lastPose = '';
  private tankSwing = 0;
  private healerCast = 0;
  private sources: { onyxia: ModelSource | null; whelp: ModelSource | null } = { onyxia: null, whelp: null };
  /**
   * The yard's own dragon for her and the whelps: Cethiel's Dragon 3D by Cethiel and Drummyfish (CC0,
   * opengameart.org), black, in public/models/onyxia.glb. Until it loads (or if it fails), the dragons built in code.
   */
  private dragon: { source: ModelSource; length: number; height: number } | null = null;

  constructor(private fight: OnyxiaFight, private d: ViewDeps) {
    d.scene.add(this.lair.root);
    this.jobMark = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.6, 48),
      new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.jobMark.rotation.x = -Math.PI / 2;
    this.jobMark.visible = false;
    d.scene.add(this.jobMark);
    this.boss = this.newBoss();
    new GLTFLoader().loadAsync(d.modelUrl.replace(/[^/]*$/, 'onyxia.glb')).then((gltf) => {
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const std = m.material as THREE.MeshStandardMaterial;
        std.roughness = 0.85;
        std.metalness = 0;
      });
      const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
      this.dragon = { source: new ModelSource(gltf.scene, gltf.animations, false, []), length: size.z, height: size.y };
      this.rebuild(!this.sources.onyxia, !this.sources.whelp);
    }).catch(() => { /* the dragons built in code stay */ });
    this.dress('healer', d.healerLook, (c) => c.setWeapons('mace', null), (b) => { this.healer = b; });
    if (d.tankLook) {
      this.tank = new Character();
      this.dress('tank', d.tankLook, (c) => c.setWeapons('sword', null, { shield: true }), (b) => { this.tank = b; });
    }
    for (let i = 0; i < ROOM.holders.length; i++) {
      const holder = { body: new Character() as RaidBody, swing: i * 0.7, clap: 2 + i * 2.5 };
      this.whelpTanks.push(holder);
      this.dress('whelpTank', d.whelpTankLook, (c) => c.setWeapons('axe', null, { shield: true }), (b) => { holder.body = b; });
    }
    this.listen();
    this.syncEnemies();
  }

  /** Someone in the raid: a model of yours, else the character dressed in code. The fight goes on without the drawing if neither loads. */
  private async dress(role: 'tank' | 'healer' | 'whelpTank', look: CharacterLook, arm: (c: Character) => void, use: (b: RaidBody) => void): Promise<void> {
    try {
      const model = await this.d.raidModel?.(role);
      if (this.gone) { model?.dispose(); return; }
      if (model) {
        model.root.visible = true;
        use(model);
        this.d.scene.add(model.root);
        return;
      }
      const c = new Character();
      use(c);
      await c.load(this.d.modelUrl, look);
      if (this.gone) return;
      arm(c);
      this.d.scene.add(c.root);
    } catch { /* see above */ }
  }

  /** Models of the player's own for her and the whelps (null: the yard's dragon). */
  setSources(onyxia: ModelSource | null, whelp: ModelSource | null): void {
    this.sources = { onyxia, whelp };
    this.rebuild(true, true);
  }

  private rebuild(boss: boolean, whelps: boolean): void {
    // A model that lands after you left for another fight must not bring her with it.
    if (this.gone) return;
    if (boss) {
      this.boss.dispose();
      this.boss = this.newBoss();
      this.lastPose = '';
    }
    if (whelps) {
      for (const [w, fig] of this.whelps) {
        fig.dispose();
        this.whelps.set(w, this.newWhelp());
      }
    }
    this.syncEnemies();
  }

  /** The yard's dragon at a length in meters (CustomModel sizes a model under 4.5 units tall as yards). */
  private ownDragon(length: number, ring: number, whelp: boolean): DragonFigure | null {
    const dr = this.dragon;
    if (!dr) return null;
    const units = dr.height > 0.4 && dr.height < 4.5 ? 0.9144 : 1.85 / dr.height;
    return new ModelDragon(dr.source.figure(0, length / (dr.length * units)), ring, whelp);
  }

  private newBoss(): DragonFigure {
    const src = this.sources.onyxia;
    const fig = src ? new ModelDragon(src.figure(src.defaultTurns, ONYXIA_SCALE), 5)
      : this.ownDragon(ONYXIA_LENGTH, 5, false) ?? new ProceduralDragon(ONYXIA_LENGTH, ONYXIA_LOOK);
    this.d.scene.add(fig.root);
    return fig;
  }

  private newWhelp(): DragonFigure {
    const src = this.sources.whelp;
    const fig = src ? new ModelDragon(src.figure(src.defaultTurns), 0.9, true)
      : this.ownDragon(WHELP_LENGTH, 0.9, true) ?? new ProceduralDragon(WHELP_LENGTH, WHELP_LOOK);
    this.d.scene.add(fig.root);
    return fig;
  }

  /** A Lair Guard: always built in code, in its own colors. */
  private newGuard(): DragonFigure {
    const fig = new ProceduralDragon(GUARD_LENGTH, GUARD_LOOK);
    this.d.scene.add(fig.root);
    return fig;
  }

  /** The yard's list: her, then the whelps and the guards. */
  private syncEnemies(): void {
    const list = this.d.enemies;
    list.length = 0;
    list.push({ dummy: this.boss, unit: this.fight.boss });
    for (const [w, fig] of this.whelps) list.push({ dummy: fig, unit: w.unit });
    for (const [g, fig] of this.guards) list.push({ dummy: fig, unit: g.unit });
  }

  private listen(): void {
    const { hud, vfx, floaters, controls } = this.d;
    const f = this.fight;
    f.on('yell', (text) => hud.bossSay(text, 'yell', 'Onyxia'));
    f.on('emote', (text) => hud.bossSay(text, 'emote'));
    f.on('breath', ({ windup }) => {
      if (windup) this.boss.act('breath');
      else this.breathFire = 1.1;
    });
    f.on('cleave', () => {
      this.boss.act('bite');
      const b = f.boss;
      vfx.wave(new THREE.Vector3(b.x + Math.sin(b.facing) * 9, 0.3, b.z + Math.cos(b.facing) * 9), 5, 0xd8d0c0, { flat: true, opacity: 0.45, duration: 0.35 });
    });
    f.on('wingBuffet', ({ windup }) => {
      if (windup) { this.boss.act('liftoff'); return; }
      const b = f.boss;
      vfx.wave(new THREE.Vector3(b.x + Math.sin(b.facing) * 12, 0.3, b.z + Math.cos(b.facing) * 12), 10, 0xb8a080, { flat: true, opacity: 0.4 });
    });
    f.on('knockAway', () => this.boss.act('bite'));
    f.on('tailSweep', () => {
      this.boss.act('tail');
      const b = f.boss;
      vfx.wave(new THREE.Vector3(b.x - Math.sin(b.facing) * 9, 0.2, b.z - Math.cos(b.facing) * 9), 7, 0xb8a080, { flat: true, opacity: 0.5 });
    });
    f.on('fireballCast', () => this.boss.act('spitFly'));
    f.on('fireball', ({ flight, atYou, at }) => {
      const target = atYou ? () => this.d.playerPos().add(new THREE.Vector3(0, 1, 0)) : () => v3(at, 0.3);
      vfx.missile({ style: 'fire', from: this.boss.mouth(), to: target, duration: flight, size: 0.8 });
      this.landings.push({ at: this.t + flight, pos: target, splash: true });
    });
    f.on('deepBreath', (b) => {
      if (b.warn) this.warnStripe(b.from, b.to);
      else this.deepBreath = { from: b.from, to: b.to, start: this.t, end: this.t + b.duration, laid: 0 };
    });
    f.on('whelps', (list) => {
      for (const w of list) {
        const fig = this.newWhelp();
        fig.root.position.set(w.unit.x, 0, w.unit.z);
        this.whelps.set(w, fig);
        vfx.flash(new THREE.Vector3(w.unit.x, 1.2, w.unit.z), 0x9a5cff, 1.5, 0.4);
      }
      this.syncEnemies();
    });
    f.on('bite', (w) => this.whelps.get(w)?.act('bite'));
    f.on('guards', (list) => {
      for (const g of list) {
        const fig = this.newGuard();
        fig.root.position.set(g.unit.x, 0, g.unit.z);
        fig.setPose('ground');
        this.guards.set(g, fig);
        vfx.flash(new THREE.Vector3(g.unit.x, 1.5, g.unit.z), 0xff7a30, 2.2, 0.5);
      }
      this.syncEnemies();
    });
    f.on('guardSwing', (g) => this.guards.get(g)?.act('bite'));
    f.on('ignite', (g) => vfx.flash(new THREE.Vector3(g.unit.x, 1.6, g.unit.z), 0xff6a18, 1.4, 0.35));
    f.on('blastNova', ({ guard, windup, radius }) => {
      this.clearRing(guard);
      if (windup) {
        this.guards.get(guard)?.act('roar');
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(radius - 0.35, radius, 64),
          new THREE.MeshBasicMaterial({ color: 0xff4a10, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        this.d.scene.add(ring);
        this.novaRings.set(guard, ring);
      } else if (radius > 0) {
        vfx.nova(this.floor(guard.unit.x, guard.unit.z), radius, 'fire');
        vfx.flash(new THREE.Vector3(guard.unit.x, 1.5, guard.unit.z), 0xffa040, 3, 0.4);
      }
    });
    f.on('roar', ({ windup }) => {
      if (windup) { this.boss.act('roar'); return; }
      this.shake = 0.9;
    });
    f.on('lava', (on) => {
      this.lair.setLava(on);
      if (!on) return;
      for (const [a, b] of CRACKS) {
        const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 2.5));
        for (let i = 0; i <= n; i++) {
          const k = i / n;
          vfx.ground(this.floor(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k), 1.6, 'fire', 1.5);
        }
      }
    });
    f.on('knockback', (p) => controls.throw(p.x, p.z));
    f.on('fear', (s) => {
      controls.flee(s);
      floaters.note('Feared', this.d.playerPos().add(new THREE.Vector3(0, 2.2, 0)), 'ft-avoid');
    });
    f.on('heal', (n) => {
      this.healerCast = 1.2;
      this.healer.play('cast');
      const at = this.d.playerPos();
      floaters.note(`+${n}`, at.clone().add(new THREE.Vector3(0.4, 1.9, 0)), 'ft-nature');
      vfx.buff(at, [0x9af060, 0xe8ff9a, 0xffffff]);
    });
    f.on('job', ({ text, at }) => {
      hud.setJob(text);
      this.jobAt = at;
    });
    f.on('end', (review) => {
      hud.setJob(null);
      this.jobAt = null;
      this.d.onEnd(review);
    });
  }

  /** The Deep Breath's warning: a dark red band along her line across the room (a practice aid; WoW has the emote only). */
  private warnStripe(from: Point, to: Point): void {
    this.clearStripe();
    const len = Math.hypot(to.x - from.x, to.z - from.z);
    const geo = new THREE.PlaneGeometry(14, len);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff3010, transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.atan2(to.x - from.x, to.z - from.z);
    m.position.set((from.x + to.x) / 2, 0.06, (from.z + to.z) / 2);
    this.d.scene.add(m);
    this.stripe = m;
  }

  private clearStripe(): void {
    if (!this.stripe) return;
    this.stripe.removeFromParent();
    this.stripe.geometry.dispose();
    (this.stripe.material as THREE.Material).dispose();
    this.stripe = null;
  }

  private clearRing(g: Guard): void {
    const ring = this.novaRings.get(g);
    if (!ring) return;
    ring.removeFromParent();
    ring.geometry.dispose();
    (ring.material as THREE.Material).dispose();
    this.novaRings.delete(g);
  }

  /** A point on the floor. */
  private floor(x: number, z: number): THREE.Vector3 { return new THREE.Vector3(x, this.d.groundAt(x, z), z); }

  /** Asleep in her bed again: no whelps or guards, no fire, the lava down. */
  reset(): void {
    for (const fig of this.whelps.values()) fig.dispose();
    this.whelps.clear();
    for (const g of [...this.novaRings.keys()]) this.clearRing(g);
    for (const fig of this.guards.values()) fig.dispose();
    this.guards.clear();
    this.clearStripe();
    this.deepBreath = null;
    this.breathFire = 0;
    this.landings = [];
    this.lair.setLava(false);
    this.lastPose = '';
    this.jobAt = null;
    this.jobMark.visible = false;
    this.d.hud.setJob(null);
    this.syncEnemies();
  }

  update(dt: number, t: number): void {
    this.t += dt;
    const f = this.fight;
    const b = f.boss;
    const { vfx } = this.d;

    // Her: where the fight has her, in the pose it says, on the floor under her (or above it, flying).
    this.boss.root.position.set(b.x, this.d.groundAt(b.x, b.z) + (b.altitude ?? 0), b.z);
    this.boss.root.rotation.y = b.facing;
    const moving = !!f.flight && f.t >= f.flight.start;
    // At 65 % she stands a while before she lifts off.
    const pose: DragonPose = f.pose === 'asleep' ? 'asleep' : f.pose === 'dead' ? 'dead'
      : f.pose === 'ground' || (f.pose === 'takeoff' && !moving) ? 'ground' : f.pose === 'flying' && moving ? 'fly' : 'hover';
    const key = `${f.pose}:${pose}`;
    if (key !== this.lastPose) {
      if (key === 'takeoff:hover') this.boss.act('liftoff');
      if (f.pose === 'ground' && this.lastPose.startsWith('landing')) this.boss.act('land');
      this.boss.setPose(pose);
      this.lastPose = key;
    }
    this.boss.update(dt, t);

    // Whelps: flying at you, biting, falling dead; gone with the fight's list.
    const you = this.d.playerPos();
    let changed = false;
    for (const [w, fig] of this.whelps) {
      if (!f.whelps.includes(w)) {
        fig.dispose();
        this.whelps.delete(w);
        changed = true;
        continue;
      }
      const u = w.unit;
      const dead = u.health <= 0;
      const hover = fig instanceof ProceduralDragon ? 1.3 : 0;
      fig.root.position.set(u.x, this.d.groundAt(u.x, u.z) + (dead ? 0 : hover + Math.sin(t * 5 + u.id) * 0.12), u.z);
      fig.root.rotation.y = u.facing;
      fig.setPose(dead ? 'dead' : Math.hypot(you.x - u.x, you.z - u.z) > 1.8 ? 'fly' : 'hover');
      fig.update(dt, t);
    }
    // Lair Guards: walking to their whelp tank, fighting there, dropping dead; Blast Nova's reach glowing as they cast.
    for (const [g, fig] of this.guards) {
      if (!f.guards.includes(g)) {
        this.clearRing(g);
        fig.dispose();
        this.guards.delete(g);
        changed = true;
        continue;
      }
      const u = g.unit;
      fig.root.position.set(u.x, this.d.groundAt(u.x, u.z), u.z);
      fig.root.rotation.y = u.facing;
      fig.setPose(u.health <= 0 ? 'dead' : 'ground');
      fig.update(dt, t);
      const ring = this.novaRings.get(g);
      if (ring) {
        ring.position.set(u.x, this.d.groundAt(u.x, u.z) + 0.07, u.z);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.min(0.55, mat.opacity + dt * 0.3) * (0.75 + 0.25 * Math.sin(t * 9));
        vfx.castGlow(new THREE.Vector3(u.x, 2.2, u.z), 'fire', dt);
      }
    }
    if (changed) this.syncEnemies();

    // The tank holds her nose to the wall; the healer watches you.
    if (this.tank) {
      const tk = this.tank;
      tk.root.position.set(ROOM.tank.x, this.d.groundAt(ROOM.tank.x, ROOM.tank.z), ROOM.tank.z);
      tk.root.rotation.y = Math.atan2(b.x - ROOM.tank.x, b.z - ROOM.tank.z);
      const fighting = f.pose === 'ground';
      tk.setLocomotion(fighting ? 'ready' : 'idle', 0);
      if (fighting && (this.tankSwing -= dt) <= 0) { this.tankSwing = 2; tk.swing(); }
      tk.update(dt);
    }
    // The whelp tanks: swinging and Thunder Clapping while they hold whelps, facing the room otherwise.
    this.whelpTanks.forEach((wt, i) => {
      const h = ROOM.holders[i];
      const held = [
        ...f.guards.filter((g) => g.holder === i && g.unit.health > 0 && Math.hypot(g.unit.x - h.x, g.unit.z - h.z) < 4).map((g) => g.unit),
        ...f.whelps.filter((w) => w.holder === i && w.unit.health > 0 && Math.hypot(w.unit.x - h.x, w.unit.z - h.z) < 3).map((w) => w.unit),
      ];
      wt.body.root.position.set(h.x, this.d.groundAt(h.x, h.z), h.z);
      const look = held[0] ?? { x: 0, z: 0 };
      wt.body.root.rotation.y = Math.atan2(look.x - h.x, look.z - h.z);
      wt.body.setLocomotion(held.length ? 'ready' : 'idle', 0);
      if (held.length) {
        if ((wt.swing -= dt) <= 0) { wt.swing = 1.6; wt.body.swing(); }
        if ((wt.clap -= dt) <= 0) { wt.clap = 5; vfx.thunderClap(this.floor(h.x, h.z), 6); }
      }
      wt.body.update(dt);
    });
    this.healer.root.position.set(ROOM.healer.x, this.d.groundAt(ROOM.healer.x, ROOM.healer.z), ROOM.healer.z);
    this.healer.root.rotation.y = Math.atan2(you.x - ROOM.healer.x, you.z - ROOM.healer.z);
    this.healerCast -= dt;
    this.healer.setLocomotion(this.healerCast > 0 ? 'cast' : f.phase ? 'ready' : 'idle', 0);
    this.healer.update(dt);

    // Flame Breath: a cone of fire from her mouth for a second, setting the floor ablaze in front of her.
    if (this.breathFire > 0) {
      const before = this.breathFire;
      this.breathFire -= dt;
      const mouth = this.boss.mouth();
      for (let i = 0; i < 6; i++) {
        const a = b.facing + (Math.random() - 0.5) * 1.4;
        const reach = 10 + Math.random() * 20;
        vfx.stream(mouth, new THREE.Vector3(b.x + Math.sin(a) * reach, 0.4, b.z + Math.cos(a) * reach), [0xffd27a, 0xff9a28, 0xff5a10], dt, 26);
      }
      // A patch of burning floor every tenth of a second, farther out as the blast goes on.
      if (Math.floor(before * 10) !== Math.floor(this.breathFire * 10)) {
        const a = b.facing + (Math.random() - 0.5) * 1.3;
        const reach = 8 + (1.1 - this.breathFire) * 20;
        vfx.ground(this.floor(b.x + Math.sin(a) * reach, b.z + Math.cos(a) * reach), 3 + reach * 0.12, 'fire', 1.2);
      }
    }

    // Fireballs landing.
    this.landings = this.landings.filter((l) => {
      if (this.t < l.at) return true;
      const p = l.pos();
      vfx.impact(p, 'fire', { crit: true });
      vfx.ground(this.floor(p.x, p.z), 2.2, 'fire', 1.6);
      // The splash: everyone this close burns too.
      if (l.splash) vfx.wave(this.floor(p.x, p.z).add(new THREE.Vector3(0, 0.15, 0)), SPLASH, 0xff6a20, { flat: true, opacity: 0.35, duration: 0.5 });
      return false;
    });

    // The Deep Breath: the warning band fades in; then the fire rolls along it and stays a while.
    if (this.stripe) {
      const mat = this.stripe.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.3, mat.opacity + dt * 0.25) * (0.8 + 0.2 * Math.sin(t * 10));
    }
    const db = this.deepBreath;
    if (db) {
      const k = Math.min(1, (this.t - db.start) / (db.end - db.start));
      const len = Math.hypot(db.to.x - db.from.x, db.to.z - db.from.z);
      const front = { x: db.from.x + (db.to.x - db.from.x) * k, z: db.from.z + (db.to.z - db.from.z) * k };
      while (db.laid < k * len) {
        const s = db.laid / len;
        vfx.ground(this.floor(db.from.x + (db.to.x - db.from.x) * s, db.from.z + (db.to.z - db.from.z) * s), 7, 'fire', FIRE_LINGERS);
        db.laid += 2.4;
      }
      if (k < 1) vfx.stream(this.boss.mouth(), v3(front, 0.3), [0xffd27a, 0xff7a18, 0xff4a08], dt, 30);
      if (this.t > db.end + FIRE_LINGERS) { this.deepBreath = null; this.clearStripe(); }
    }

    // Your job's place, pulsing.
    const at = this.jobAt;
    // A unit's mark goes as it dies; the fight tells the next job.
    this.jobMark.visible = !!at && ((at as Partial<Unit>).health ?? 1) > 0;
    if (at && this.jobMark.visible) {
      this.jobMark.position.set(at.x, this.d.groundAt(at.x, at.z) + 0.09, at.z);
      const k = 1 + 0.12 * Math.sin(t * 4);
      this.jobMark.scale.set(k, k, 1);
    }

    // Bellowing Roar shakes the room.
    if (this.shake > 0) {
      this.shake -= dt;
      const s = this.shake * 0.25;
      this.d.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s));
    }
    this.lair.update(dt, t);
  }

  dispose(): void {
    this.gone = true;
    this.reset();
    this.boss.dispose();
    this.lair.dispose();
    this.tank?.root.removeFromParent();
    for (const wt of this.whelpTanks) wt.body.root.removeFromParent();
    this.healer.root.removeFromParent();
    this.jobMark.removeFromParent();
    this.jobMark.geometry.dispose();
    (this.jobMark.material as THREE.Material).dispose();
    this.d.enemies.length = 0;
  }
}
