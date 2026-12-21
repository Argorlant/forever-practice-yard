// Both spiders share a rig, but not a silhouette: Arrax has a high, heavy
// shell. The smaller hunter has a long banded abdomen and a low stance.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ModelSource, type CustomModel } from './custom-model';
import type { EnemyView } from './enemy';
import type { Unit } from '../engine/types';

export type SpiderBoss = 'arrax' | 'khalith';
const defaults = new Map<SpiderBoss, Promise<ModelSource | null>>();

/** One immutable source per boss. Only load it if the player has no other model enabled. */
export function yardSpider(kind: SpiderBoss): Promise<ModelSource | null> {
  let source = defaults.get(kind);
  if (!source) {
    source = new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${kind}.glb`)
      .then(g => new ModelSource(g.scene, g.animations, false, []))
      .catch(() => { defaults.delete(kind); return null; });
    defaults.set(kind, source);
  }
  return source;
}

const up = new THREE.Vector3(0, 1, 0);
export function ring(radius: number, color: number, width = 0.1) {
  const m = new THREE.Mesh(new THREE.RingGeometry(radius - width, radius, 64),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  return m;
}

export function release(root: THREE.Object3D): void {
  const materials = new Set<THREE.Material>();
  const geometry = new Set<THREE.BufferGeometry>();
  root.traverse(o => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
      geometry.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
    }
  });
  geometry.forEach(g => g.dispose());
  materials.forEach(m => m.dispose());
  root.removeFromParent();
}

export class Spider implements EnemyView {
  readonly root = new THREE.Group();
  readonly pickables: THREE.Object3D[] = [];
  private body = new THREE.Group();
  private legs: THREE.Group[] = [];
  private selection: ReturnType<typeof ring>;
  private recoil = 0;
  private lunge = 0;
  private stride = 0;
  private size: number;
  private model: CustomModel | null = null;
  private dead = false;
  private reacting = 0;
  private height = 2.5;

  constructor(readonly unit: Unit, kind: 'arrax' | 'khalith' | 'silk') {
    const heavy = kind === 'arrax';
    this.size = heavy ? 1.95 : kind === 'silk' ? 1 : 0.91;
    this.root.scale.setScalar(this.size);
    this.selection = ring(kind === 'silk' ? 1 : 2.12, 0xff5434);
    this.selection.visible = false;
    const shadow = ring(kind === 'silk' ? 0.86 : 1.8, 0x09051a, kind === 'silk' ? 0.86 : 1.8);
    shadow.position.y = 0.014;
    shadow.material.opacity = 0.46;
    this.root.add(this.body, this.selection, shadow);
    const sphere = new THREE.SphereGeometry(1, 16, 12);
    const shell = new THREE.MeshStandardMaterial({ color: heavy ? 0x111219 : 0xfa680c, roughness: 0.32, metalness: 0.16 });
    const chitin = new THREE.MeshStandardMaterial({ color: heavy ? 0x08090e : 0x943008, roughness: 0.46 });
    const blaze = new THREE.MeshStandardMaterial({ color: heavy ? 0x515260 : 0xffbe54, emissive: heavy ? 0x0c0f18 : 0xba3904 });
    const glow = new THREE.MeshBasicMaterial({ color: heavy ? 0x97ffdc : 0xffed82 });
    const ball = (parent: THREE.Object3D, m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const b = new THREE.Mesh(sphere, m);
      b.position.set(x, y, z);
      b.scale.set(w, h, d);
      parent.add(b);
      return b;
    };
    if (kind === 'silk') {
      const silk = new THREE.MeshStandardMaterial({ color: 0xb9ccf3, emissive: 0x343754 });
      ball(this.body, silk, 0, 1.15, 0, 0.78, 1.35, 0.78);
      const strand = new THREE.TorusGeometry(0.83, 0.035, 5, 28);
      for (let i = 0; i < 14; i++) {
        const wrap = new THREE.Mesh(strand, new THREE.MeshBasicMaterial({ color: 0xe4f7ff }));
        wrap.position.y = 1.15;
        wrap.scale.y = 1.56;
        wrap.rotation.set(0.35 * Math.sin(i), i * 2.4, 0.27 * Math.cos(i));
        this.body.add(wrap);
      }
    } else {
      const limb = (parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, base: number, tip: number, m: THREE.Material) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(tip, base, a.distanceTo(b), 7), m);
        rod.position.lerpVectors(a, b, 0.5);
        rod.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
        parent.add(rod);
      };
      const h = heavy ? 1.15 : 0.8;
      ball(this.body, shell, 0, h + 0.35, -0.87, heavy ? 1 : 0.68, heavy ? 1.02 : 0.72, 1.22);
      ball(this.body, chitin, 0, h, 0.24, 0.77, 0.68, 0.9);
      ball(this.body, shell, 0, h, 0.97, 0.65, 0.58, 0.58);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const stripe = ball(this.body, blaze, side * (heavy ? 0.51 : 0.35), h + (heavy ? 1.09 : 0.87) - 0.08 * Math.abs(i - 1),
            -0.43 - i * 0.45, heavy ? 0.49 : 0.34, 0.11, 0.13);
          stripe.rotation.set(0, side * 0.44, -side * 0.68);
          ball(this.body, glow, side * (0.17 + i * 0.17), h + 0.06 + i * 0.075, 1.51 - i * i * 0.055,
            0.13 - i * 0.027, 0.12 - i * 0.023, 0.09);
        }
        const fang = new THREE.Vector3(side * 0.42, h - 0.4, 1.68);
        limb(this.body, new THREE.Vector3(side * 0.28, h - 0.12, 1.35), fang, 0.17, 0.12, chitin);
        limb(this.body, fang, new THREE.Vector3(side * 0.21, h - 0.73, 1.73), 0.12, 0, blaze);
        for (let i = 0; i < 4; i++) {
          const leg = new THREE.Group();
          this.legs.push(leg);
          this.body.add(leg);
          leg.position.set(side * 0.36, h, 0.65 - 0.39 * i);
          const z = 1.5 - i;
          const knee = new THREE.Vector3(side * (1.53 - z * z * 0.18), h * 0.86, z * 0.87);
          const ankle = new THREE.Vector3(side * (1.97 - z * z * 0.2), 0, z * 1.04);
          const foot = new THREE.Vector3(side * (2.14 - z * z * 0.28), -h, z * 1.11);
          limb(leg, new THREE.Vector3(), knee, 0.18, 0.1, shell);
          ball(leg, blaze, knee.x, knee.y, knee.z, 0.145, 0.18, 0.145);
          limb(leg, knee, ankle, 0.13, 0.095, chitin);
          limb(leg, ankle, foot, 0.105, 0.008, shell);
        }
      }
    }
    this.body.traverse(o => { if (o instanceof THREE.Mesh) this.pickables.push(o); });
    this.root.position.set(unit.x, 0, unit.z);
  }

  /** Replace only the figure. Keep the unit, ring and target, including during a chase. */
  setModel(source: ModelSource | null, turns = 0): void {
    this.model?.dispose();
    this.model = null;
    this.pickables.length = 0;
    this.height = 2.5;
    this.dead = false;
    this.reacting = 0;
    if (source) {
      // A low, wide spider is already Y-up. Fit by leg span, independent of export units.
      const figure = source.figure(turns, 1, true);
      const box = new THREE.Box3().setFromObject(figure.root, true);
      const size = box.getSize(new THREE.Vector3());
      const span = Math.max(size.x, size.z);
      if (Number.isFinite(span) && span > 0 && size.y > 0) {
        const scale = 4.4 / span;
        figure.root.scale.setScalar(scale);
        figure.root.position.y = -box.min.y * scale;
        this.height = size.y * scale + 0.15;
        this.root.add(figure.root);
        this.model = figure;
      } else figure.dispose();
    }
    this.body.visible = !this.model;
    (this.model?.root ?? this.body).traverse(o => { if (o instanceof THREE.Mesh) this.pickables.push(o); });
    this.update(0, 0);
  }

  dispose(): void {
    // ModelSource owns the shared meshes, so detach this copy before releasing the den.
    this.model?.dispose();
    release(this.root);
  }

  get headPosition() { return this.root.position.clone().setY(this.size * this.height); }
  setSelected(on: boolean) { this.selection.visible = on; }
  hit() {
    this.recoil = 1;
    if (!this.dead && this.reacting <= 0 && this.model?.playNamed(['combatwound', 'wound'], 1.1)) this.reacting = 0.45;
  }
  attack() {
    this.lunge = 1;
    if (!this.dead && this.model?.playNamed(['attackunarmed', 'attack1h', 'attack2h', 'attack'])) this.reacting = 0.7;
  }
  cast() {
    if (!this.dead && this.model?.playNamed(['spellcastdirected', 'spellcastomni', 'spellcast'])) this.reacting = 1.2;
  }
  update(dt: number, t: number) {
    const u = this.unit;
    const d = Math.hypot(u.x - this.root.position.x, u.z - this.root.position.z);
    const alive = u.health > 0;
    this.root.position.set(u.x, 0, u.z);
    this.root.rotation.y = u.facing;
    this.recoil = Math.max(0, this.recoil - dt * 6);
    this.lunge = Math.max(0, this.lunge - dt * 3);
    if (this.model) {
      const m = this.model;
      this.reacting = Math.max(0, this.reacting - dt);
      if (!alive && !this.dead) {
        if (!m.playNamed(['death', 'dead'], 1, true)) m.root.scale.y *= 0.21;
      } else if (alive && this.dead) {
        m.release();
        m.root.scale.y = m.root.scale.x;
        this.reacting = 0;
      }
      this.dead = !alive;
      const speed = alive && dt > 0 ? d / dt : 0;
      m.setLocomotion(speed > 0.01 ? (m.has('run') ? 'run' : 'walk') : 'idle', speed);
      m.update(dt);
      return;
    }
    this.stride += d * 2.9;
    this.body.scale.y = alive ? 1 : 0.21;
    this.body.position.y = 0.025 * Math.sin(t * 3);
    this.body.position.z = 0.42 * Math.sin(this.lunge * Math.PI) - this.recoil * 0.09;
    this.legs.forEach((leg, i) => {
      const beat = this.stride + (i + (i < 4 ? 0 : 1)) * Math.PI;
      leg.rotation.y = alive ? Math.sin(beat) * 0.24 : 0;
      leg.position.y = (this.size > 1.5 ? 1.15 : 0.8) + (d > 0 ? 0.25 * Math.max(0, Math.cos(beat)) : 0);
    });
  }
}
