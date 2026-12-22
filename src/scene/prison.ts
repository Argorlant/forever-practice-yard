import * as T from 'three';
import type { Unit } from '../engine/types';
import type { Cue, PrisonFight, Shape } from '../encounters/prison';
import type { EnemyView } from './enemy';
import { cavern, field, piece, stone } from './deeps';
import { forgeCue, forgeModel, forgePalette, isForge } from './forge';
import { ring } from './spider';

const tau = 2 * Math.PI;
const tint = { ...forgePalette, sun: 0xff743b, moon: 0xcd7bff, raider: 0xff6791, clock: 0x56fff6, wing: 0xd9a3ff, avatar: 0x8affb9 };
const light = (color: number) => new T.MeshBasicMaterial({ color });

export function prisonHall(f: PrisonFight) {
  const ice = f.id === 'dellynar';
  const forge = f.id === 'umbrinoth';
  const color = forge ? 0xb0f348 : ice ? 0x43daca : f.id === 'ravus' ? 0xec945c : 0xa87bff;
  const root = cavern(ice, { glow: color, floor: forge ? 0x273229 : ice ? 0x183840 : f.id === 'ravus' ? 0x422c3b : 0x26223b, rock: 0x222333 });
  const stonework = stone(0x363454), copper = stone(0xc1884f, 0x321900), accent = light(color);
  const post = new T.CylinderGeometry(0.84, 1, 1, 8), trim = new T.CylinderGeometry(1.08, 1.08, 0.32, 8);
  const crystal = new T.OctahedronGeometry();
  function column(x: number, z: number, radius: number, height: number) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.scale.set(radius, 1, radius);
    piece(g, post, stonework, 0, height / 2, 0, 1, height, 1);
    for (const y of [0.26, height - 0.5, height]) piece(g, trim, copper, 0, y, 0);
    piece(g, crystal, accent, 0, height + 1.15, 0, 0.48, 1.18, 0.48);
    for (let i = 0; i < 4; i++) {
      const a = tau * i / 4;
      piece(g, crystal, copper, 0.92 * Math.sin(a), height / 2, 0.92 * Math.cos(a), 0.13, 1.67, 0.13);
    }
    root.add(g);
  }
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16;
    column(41 * Math.sin(a), 41 * Math.cos(a), 2, 12);
    const arch = piece(root, new T.TorusGeometry(8.13, 0.64, 6, 16, Math.PI), stonework,
      40.2 * Math.sin(a + tau / 32), 10, 40.2 * Math.cos(a + tau / 32));
    arch.rotation.y = a + tau / 32;
  }
  for (const p of f.pillars) column(p.x, p.z, p.r, 6);
  return root;
}

// The training targets use a separate, replaceable model for each silhouette.
export class PrisonFigure implements EnemyView {
  readonly root = new T.Group();
  readonly pickables: T.Object3D[] = [];
  private body = new T.Group();
  private wheel = new T.Group();
  private selection: ReturnType<typeof ring>;
  private flares: T.Group[] = [];
  private recoil = 0;
  constructor(readonly unit: Unit, private shape: Shape) {
    const small = shape === 'raider', metal = stone(0xdf9e51, 0x452609), dark = stone(0x25213b, 0x0c0923);
    const gem = new T.OctahedronGeometry(), core = light(tint[shape]);
    const lacquer = stone(tint[shape], tint[shape]);
    lacquer.emissiveIntensity = 0.25;
    this.selection = ring(unit.radius + 0.33, 0xff6c32, 0.18);
    this.selection.position.y = 0.13;
    this.root.add(this.body, this.selection);
    const body = this.body;
    body.add(this.wheel);
    if (isForge(shape)) forgeModel(shape, body, this.wheel, this.flares);
    else if (small) {
      piece(body, new T.IcosahedronGeometry(), metal, 0, 2.34, 0, 0.49, 0.51, 0.49);
      piece(body, gem, lacquer, 0, 1.23, 0, 0.84, 1.2, 0.56);
      for (const s of [-1, 1]) piece(body, gem, dark, s * 0.71, 1.21, 0, 0.32, 0.76, 0.4).rotation.z = s * 0.28;
      piece(body, gem, core, 0, 1.5, -0.45, 0.29, 0.45, 0.29);
    } else {
      this.wheel.position.set(0, 4.1, 0.32);
      const clock = shape === 'clock', wings = shape === 'wing' || shape === 'avatar';
      const loop = (g: T.Group, r: number, thick: number, m: T.Material) =>
        piece(g, new T.TorusGeometry(r, thick, 6, 48), m, 0, 0, 0);
      loop(this.wheel, 2.35, 0.13, metal);
      loop(this.wheel, 2.13, 0.05, core);
      const count = clock ? 12 : 8;
      for (let i = 0; i < count; i++) {
        const a = i * tau / count;
        const spike = piece(this.wheel, gem, i % 2 ? metal : lacquer, 2.36 * Math.cos(a), 2.36 * Math.sin(a), 0,
          0.27, clock ? 0.58 : i % 2 ? 0.53 : 0.95, 0.31);
        spike.rotation.z = a - Math.PI / 2;
      }
      if (clock) {
        for (const s of [-1, 1]) {
          const glass = piece(body, new T.ConeGeometry(1.12, 1.61, 8), lacquer, 0, 4.1 + s * 0.84, -0.51);
          if (s > 0) glass.rotation.x = Math.PI;
          piece(body, new T.CylinderGeometry(1.49, 1.49, 0.25, 8), metal, 0, 4.1 + s * 1.71, -0.51);
          piece(body, gem, core, 1.53 * s, 4.1, -0.51, 0.16, 1.74, 0.16);
          piece(body, gem, dark, 1.77 * s, 1.55, 0, 0.5, 1.44, 0.61);
        }
        piece(body, gem, core, 0, 4.1, -0.53, 0.48, 0.45, 0.48);
      } else {
        piece(body, gem, dark, 0, 3.46, 0, 2.06, 3.17, 1.5);
        piece(body, gem, metal, 0, 4.3, -1, 1.42, 1.91, 0.85);
        piece(body, gem, lacquer, 0, 4.37, -1.44, 1.1, 1.47, 0.82);
        piece(body, gem, core, 0, 4.37, -2.04, 0.35, 0.92, 0.37);
        for (const s of [-1, 1]) {
          const fan = new T.Group();
          this.flares.push(fan);
          fan.position.set(1.12 * s, 4.02, 0);
          body.add(fan);
          const length = wings ? 6 : 3;
          for (let i = 0; i < length; i++) {
            const x = 0.62 + i * (wings ? 0.47 : 0.61);
            const blade = piece(fan, gem, i === length - 1 ? metal : i % 2 ? dark : lacquer,
              x * s, (i - 1) * (wings ? 0.56 : 0.8) - 0.3, 0.12 * i, 0.59, wings ? 2.26 : 1.65, 0.61);
            blade.rotation.z = -s * (wings ? 0.62 : 0.27);
          }
          piece(body, gem, metal, s * 0.78, 1.61, -0.14, 0.46, 1.33, 0.51).rotation.z = -s * 0.27;
        }
        if (shape === 'moon') this.wheel.rotation.y = 0.55;
        if (shape === 'avatar') body.scale.setScalar(1.18);
      }
    }
    body.traverse(o => { if (o instanceof T.Mesh) this.pickables.push(o); });
    this.update(0, 0);
  }
  get headPosition() { return new T.Vector3(this.unit.x, this.shape === 'forge' ? 9.1 : this.shape === 'guard' ? 4.6 : this.unit.radius < 1 ? 3 : 7.5, this.unit.z); }
  hit() { this.recoil = 0.14; }
  attack() { this.recoil = 0.24; }
  setSelected(on: boolean) { this.selection.visible = on; }
  update(dt: number, t: number) {
    this.root.visible = this.unit.health > 0;
    this.root.position.set(this.unit.x, 0, this.unit.z);
    this.recoil = Math.max(0, this.recoil - dt);
    this.body.rotation.x = -this.recoil;
    this.body.position.y = 0.27 + 0.19 * Math.sin(2 * t + this.unit.id);
    this.wheel.rotation.z = t * (this.shape === 'moon' ? -0.64 : 0.54);
    this.flares.forEach((a, i) => a.rotation.z = (i ? 1 : -1) * 0.16 * Math.sin(t * 2.2));
  }
}

export function marker(q: Cue) {
  const g = new T.Group();
  const mat = light(q.color);
  switch (q.sign) {
    case 'rain':
    case 'portal':
    case 'infernal':
    case 'slash': forgeCue(g, q, mat); break;
    case 'arrow':
      g.add(ring(q.r, q.color, 0.17));
      piece(g, new T.ConeGeometry(0.38, 0.84, 4), mat, 0, q.r >= 5 ? 9.8 : 3.6, 0).rotation.x = Math.PI;
      break;
    case 'cone': {
      const wedge = (r0: number, r1: number, opacity: number) => {
        const m = new T.Mesh(new T.RingGeometry(r0, r1, 40, 1, Math.PI / 2 - q.arc!, 2 * q.arc!),
          new T.MeshBasicMaterial({ color: q.color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }));
        // Drawn around +y, laid down it points along +z.
        m.rotation.x = Math.PI / 2;
        g.add(m);
      };
      wedge(0.05, q.r, 0.32);
      wedge(q.r - 0.16, q.r, 0.9);
      break;
    }
    case 'ring': g.add(ring(q.r, q.color, 0.12)); break;
    case 'field': g.add(field(q.r, q.color, 0.34)); break;
    case 'beam': piece(g, new T.CylinderGeometry(q.r, q.r, 1, 7), mat, 0, 0, 0); break;
    case 'ball':
      piece(g, new T.IcosahedronGeometry(q.r, 2), mat, 0, q.r + 0.2, 0);
      piece(g, new T.TorusGeometry(q.r * 1.22, 0.07, 6, 28), light(0xffffff), 0, q.r + 0.2, 0);
      break;
    case 'beacon':
    case 'image':
    case 'friend': {
      const s = q.r, high = q.sign !== 'friend';
      piece(g, new T.OctahedronGeometry(), stone(high ? 0x3c4684 : 0x487899, 0x113355), 0, 1.4 * s, 0, s, 1.53 * s, s);
      piece(g, new T.OctahedronGeometry(), mat, 0, s * 3.28, 0, s * 0.54, s * 0.73, s * 0.54);
      if (high) piece(g, new T.TorusGeometry(1.22, 0.09, 6, 20), mat, 0, 3, 0);
      break;
    }
  }
  return g;
}
