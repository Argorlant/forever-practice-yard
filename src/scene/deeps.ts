import * as T from 'three';
import type { EnemyView } from './enemy';
import type { Unit } from '../engine/types';
import { ring } from './spider';

const tau = Math.PI * 2;
export function stone(color: number, glow = 0) {
  return new T.MeshStandardMaterial({ color, emissive: glow, metalness: 0.2, roughness: 0.55, flatShading: true });
}
export function piece(g: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number,
  w = 1, h = 1, d = 1) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  g.add(o);
  return o;
}

export function field(radius: number, color: number, intensity = 0.25) {
  const group = new T.Group();
  const edge = ring(radius, color, 0.12);
  const fill = piece(group, new T.CircleGeometry(radius, 80),
    new T.MeshBasicMaterial({ color, depthWrite: false, transparent: true, opacity: intensity }), 0, 0.043, 0);
  fill.rotation.x = -Math.PI / 2;
  edge.position.y = 0.055;
  group.add(edge);
  return group;
}

/** Deterministic rock formations and crystal clusters. No combat RNG. */
export function cavern(ice: boolean, palette?: { glow: number; floor: number; rock: number }) {
  const root = new T.Group();
  const hue = palette?.glow ?? (ice ? 0x58d6ff : 0xdc78ff);
  root.add(new T.HemisphereLight(ice ? 0xb6eaff : 0xe5c9ff, 0x544572, 1.8));
  const floor = piece(root, new T.CircleGeometry(55, 120), new T.MeshStandardMaterial({ color: palette?.floor ?? (ice ? 0x344962 : 0x403351), roughness: 0.94 }), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  for (const r of [12, 24, 27.7, 28.3, 37]) {
    const band = ring(r, hue, r === 37 ? 0.16 : 0.045);
    band.material.opacity = r === 37 ? 0.72 : 0.22;
    band.position.y = 0.012;
    root.add(band);
  }
  const tmp = new T.Object3D();
  let seed = 134;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function batch(geo: T.BufferGeometry, material: T.Material, count: number, layout: (i: number) => void) {
    const group = new T.InstancedMesh(geo, material, count);
    for (let i = 0; i < count; i++) {
      layout(i);
      tmp.updateMatrix();
      group.setMatrixAt(i, tmp.matrix);
      group.setColorAt(i, new T.Color().setScalar(0.5 + random() * 0.65));
    }
    root.add(group);
  }
  batch(new T.DodecahedronGeometry(), stone(palette?.rock ?? (ice ? 0x334869 : 0x473758)), 300, i => {
    const a = i * tau / 90, wall = i < 90, r = wall ? 51 : Math.sqrt(random()) * 38;
    tmp.position.set(Math.sin(a) * r, wall ? 4 : -0.14, Math.cos(a) * r);
    tmp.scale.set(wall ? 5 : 3, wall ? 10 + 13 * random() : 0.16, wall ? 5.8 : 2);
    tmp.rotation.set(0, a + random(), wall ? random() * 0.32 : 0);
  });
  batch(new T.OctahedronGeometry(), stone(hue, ice ? 0x0c435e : 0x401562), 144, i => {
    const a = Math.floor(i / 6) * tau / 24 + random() * 0.09;
    const r = 45.6 + random() * 1.9;
    tmp.position.set(Math.sin(a) * r, i % 6 === 0 ? 11 : 0.7, Math.cos(a) * r);
    tmp.scale.set(0.45 + random(), 2 + random() * 5, 0.8);
    tmp.rotation.set(0, a, random() - 0.5);
  });
  batch(new T.OctahedronGeometry(), stone(hue, 0x251734), 72, i => {
    const a = i * tau / 72;
    tmp.position.set(28 * Math.sin(a), 0.014, 28 * Math.cos(a));
    tmp.rotation.set(0, a, 0);
    tmp.scale.set(0.22, 0.02, i % 6 ? 0.1 : 0.95);
  });
  return root;
}

/** A pair of original practice constructs. The encounter only needs an EnemyView. */
export class Sentinel implements EnemyView {
  readonly root = new T.Group();
  readonly pickables: T.Object3D[] = [];
  private body = new T.Group();
  private arms: T.Group[] = [];
  private crown = new T.Group();
  private selection = ring(3.2, 0xff7252, 0.14);
  private pulse = 0;
  private recoil = 0;
  charging = false;
  moving = false;
  constructor(private unit: Unit, ice: boolean) {
    const ore = stone(ice ? 0x427698 : 0x745593);
    const deep = stone(ice ? 0x1a3552 : 0x341f4b);
    const light = stone(ice ? 0xc5edff : 0xc495ff, ice ? 0x224864 : 0x432378);
    const gold = stone(ice ? 0x98aec3 : 0xf2b564);
    const core = new T.MeshBasicMaterial({ color: ice ? 0x7cffff : 0xff9ffb });
    const rock = new T.DodecahedronGeometry(), gem = new T.OctahedronGeometry();
    const band = new T.CylinderGeometry(1, 0.91, 1, 8);
    const b = this.body;
    this.root.add(b, this.selection);
    const shadow = ring(2.65, 0x110d20, 2.65);
    shadow.material.opacity = 0.58;
    shadow.position.y = 0.02;
    this.root.add(shadow);
    piece(b, rock, deep, 0, 3.06, 0, 1.65, 1.73, 1.08);
    piece(b, gem, gold, 0, 3.35, 1, 0.77, 1.05, 0.36);
    piece(b, gem, core, 0, 3.35, 1.13, 0.58, 0.83, 0.36);
    piece(b, gem, gold, 0, 3.28, -1, 0.66, 1.21, 0.38);
    piece(b, gem, core, 0, 3.28, -1.19, 0.47, 0.9, 0.32);
    piece(b, rock, ore, 0, 4.95, 0.15, 0.9, 0.96, 0.8);
    piece(b, gem, deep, 0, 4.77, 0.76, 0.75, 0.67, 0.34);
    piece(b, gem, core, 0, 4.89, 1.04, 0.56, 0.12, 0.09);
    for (const s of [-1, 1]) {
      piece(b, rock, ore, s * 0.92, 3.65, 0.55, 0.89, 0.76, 0.61).rotation.z = s * 0.46;
      piece(b, gem, gold, s * 0.37, 5.12, 0.88, 0.5, 0.2, 0.19).rotation.z = s * 0.33;
      piece(b, gem, light, s * 0.72, 5.46, -0.04, 0.29, ice ? 1.17 : 0.7, 0.37).rotation.z = -s * 0.49;
      piece(b, rock, deep, s * 0.78, 1.49, 0, 0.69, 0.94, 0.7);
      piece(b, rock, ore, s * 0.95, 0.62, 0.15, 0.84, 0.67, 0.86);
      piece(b, band, gold, s * 0.86, 1.1, 0.07, 0.71, 0.25, 0.71);
      const arm = new T.Group();
      this.arms.push(arm);
      arm.position.set(s * 1.84, 4.1, 0);
      b.add(arm);
      piece(arm, rock, ore, 0, 0, 0, 1.15, 1, 1.04);
      piece(arm, rock, deep, s * 0.44, -1, 0.1, 0.64, 1, 0.75);
      piece(arm, band, gold, s * 0.66, -1.47, 0.28, 0.84, 0.31, 0.89);
      piece(arm, rock, ice ? light : ore, s * 0.72, -2.12, 0.39, 0.93, 1, 1);
      for (let j = -1; j < 2; j++) {
        piece(arm, gem, light, s * (0.36 + j * 0.36), 0.65, -0.26, 0.43,
          (ice ? 1.35 : 0.9) - j * 0.18, 0.52).rotation.z = -s * (0.53 + j * 0.27);
        piece(arm, rock, deep, s * 0.72 + j * 0.42, -2.58, 0.87, 0.26, 0.44, 0.39);
      }
    }
    b.add(this.crown);
    this.crown.position.set(0, 4.45, -0.73);
    if (!ice) piece(this.crown, new T.TorusGeometry(2.04, 0.088, 6, 48), gold, 0, 0, 0);
    const n = ice ? 9 : 12;
    for (let j = 0; j < n; j++) {
      const a = tau * j / n;
      piece(this.crown, gem, j % 3 ? light : core, Math.sin(a) * 2.05, Math.cos(a) * 2.05,
        0, 0.21, ice ? 0.79 : 0.42, 0.26).rotation.z = -a;
    }
    b.traverse(o => { if (o instanceof T.Mesh) { o.castShadow = true; this.pickables.push(o); } });
  }
  get headPosition() { return this.root.position.clone().setY(6.4); }
  setSelected(on: boolean) { this.selection.visible = on; }
  hit() { this.recoil = 1; }
  attack() { this.pulse = 1; }
  update(dt: number, t: number) {
    const b = this.unit;
    this.root.position.set(b.x, 0, b.z);
    this.root.rotation.y = b.facing;
    this.pulse = Math.max(0, this.pulse - dt * 1.9);
    this.recoil = Math.max(0, this.recoil - dt * 7);
    this.crown.rotation.z = t * 0.26;
    this.body.position.y = -0.055 + Math.sin(t * (this.moving ? 10 : 2.1)) * (this.moving ? 0.15 : 0.052);
    this.body.rotation.x = -this.recoil * 0.055 + this.pulse * 0.17;
    this.body.scale.y = b.health > 0 ? 1 : 0.16;
    this.arms.forEach((arm, i) => {
      const swing = this.moving ? 0.45 * Math.sin(9 * t + i * Math.PI) : 0.07 * Math.sin(2 * t + i);
      const angle = this.charging ? -2.35 : -0.19 - swing - Math.sin(this.pulse * Math.PI) * 1.16;
      arm.rotation.x += (angle - arm.rotation.x) * Math.min(1, dt * 9);
    });
  }
}
