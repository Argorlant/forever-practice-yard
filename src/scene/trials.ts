import * as T from 'three';
import type { EnemyView } from './enemy';
import type { Unit } from '../engine/types';
import type { Kind } from '../encounters/trials';
import { piece, stone } from './deeps';
import { ring } from './spider';

const tau = Math.PI * 2;
type Shape = Kind | 'idol' | 'well';
const colors = { Fire: 0xff4822, Wind: 0x83ffcd, Earth: 0xffba48, Water: 0x319dff };
function glow(color: number) { return new T.MeshBasicMaterial({ color }); }
function branch(parent: T.Group, a: number[], b: number[], r: number, mat: T.Material) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b);
  const m = piece(parent, new T.CylinderGeometry(r * 0.4, r, start.distanceTo(end), 7), mat, 0, 0, 0);
  m.position.lerpVectors(start, end, 0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
}

/** Floating wooden guardian and an orrery of water. No encounter logic in the models. */
export class TrialFigure implements EnemyView {
  readonly root = new T.Group();
  readonly pickables: T.Object3D[] = [];
  private body = new T.Group();
  private orbit = new T.Group();
  private mark: ReturnType<typeof ring>;
  private height: number;
  private pulse = 0;
  constructor(private u: Unit, private shape: Shape) {
    const body = this.body, gold = stone(0xf3aa43, 0x482409), dark = stone(0x192330), wood = stone(0x733924);
    const gem = new T.OctahedronGeometry(), rock = new T.DodecahedronGeometry();
    const pearl = new T.SphereGeometry(1, 18, 12);
    this.mark = ring(u.radius + 0.26, 0xff6845, 0.16);
    this.mark.position.y = 0.12;
    this.root.add(body, this.mark, this.orbit);
    this.height = 3.3;
    if (shape === 'idol') {
      this.height = 7.4;
      const jade = stone(0x1f9680, 0x063832), eyes = glow(0xbaff92);
      piece(body, rock, wood, 0, 3.65, 0, 2.05, 2.48, 1.45);
      piece(body, gem, gold, 0, 3.74, -1.26, 0.48, 1.2, 0.55);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          piece(body, gem, i === 1 ? gold : jade, s * (1.56 - i * 0.35), 3.48 - i * 0.76, -0.88,
            0.58, 1.2, 0.64).rotation.z = -s * 0.45;
          piece(body, gem, jade, s * (1.85 + i * 0.45), 5.35 + i * 0.43, -0.06, 0.42, 0.96, 0.34).rotation.z = -s * 1.07;
          piece(body, gem, wood, s * (2.43 + 0.36 * i), 1.66 + i * 0.13, -0.58, 0.31, 0.87, 0.41).rotation.z = s * 0.23;
        }
        piece(body, rock, jade, s * 2.74, 2.55, -0.27, 0.88, 0.87, 0.91);
        piece(body, gem, gold, s * 2.74, 2.64, -1.05, 0.42, 0.56, 0.2);
        for (const [z, w, h, mat] of [[-1.3, 0.95, 0.62, dark], [-1.6, 0.65, 0.28, eyes]] as const)
          piece(body, gem, mat, s * 0.85, 4.08, z, w, h, 0.32).rotation.z = s * 0.35;
        branch(body, [s, 4.9, 0], [s * 3.3, 6.6, 0], 0.47, wood);
        branch(body, [s * 2.95, 6.35, 0], [s * 3, 7.77, 0.5], 0.22, gold);
        branch(body, [s * 2.15, 5.74, 0], [s * 1.74, 7.31, 0.25], 0.29, wood);
        branch(body, [s * 2.9, 6.36, 0], [s * 4.4, 6.92, 0], 0.23, wood);
      }
      piece(body, gem, jade, 0, 5.61, -1, 1.02, 1.59, 0.81);
      piece(body, gem, eyes, 0, 5.67, -1.68, 0.39, 0.73, 0.26);
      for (let i = 0; i < 8; i++) {
        const a = i * tau / 8;
        piece(this.orbit, gem, eyes, Math.cos(a) * 2.1, 0.62, Math.sin(a) * 2.1, 0.13, 0.34, 0.13);
      }
    } else if (shape === 'well') {
      this.height = 6.4;
      const deep = stone(0x164799, 0x081e68), foam = glow(0x89ffff);
      piece(body, new T.CylinderGeometry(2.8, 2.38, 0.84, 24), dark, 0, 0.42, 0);
      for (const y of [0.32, 0.87]) piece(body, new T.TorusGeometry(2.69, 0.14, 6, 40), gold, 0, y, 0).rotation.x = Math.PI / 2;
      piece(body, new T.CylinderGeometry(2.55, 2.55, 0.2, 32), deep, 0, 0.93, 0);
      piece(body, pearl, deep, 0, 3.85, 0, 1.48, 1.62, 1.48);
      piece(body, pearl, foam, 0, 3.85, -1.13, 0.83, 0.83, 0.49);
      piece(body, gem, dark, 0, 3.85, -1.61, 0.26, 0.66, 0.13);
      for (let i = 0; i < 3; i++) {
        const a = tau * i / 3;
        const points = Array.from({ length: 21 }, (_, j) => {
          const r = 1.9 - Math.sin(j * Math.PI / 20);
          return new T.Vector3(Math.cos(a + j / 4) * r, 1 + j * 0.25, Math.sin(a + j / 4) * r);
        });
        piece(this.orbit, new T.TubeGeometry(new T.CatmullRomCurve3(points), 40, 0.16, 7, false),
          stone(0x22b8d9, 0x06658f), 0, 0, 0);
        piece(this.orbit, pearl, foam, ...points[20].toArray(), 0.26, 0.26, 0.26);
      }
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10;
        piece(body, gem, gold, 2.68 * Math.sin(a), 0.86, 2.68 * Math.cos(a), 0.39, 0.65, 0.39);
      }
    } else if (shape === 'tear' || shape === 'bubble') {
      const bubble = shape === 'bubble';
      const skin = new T.MeshPhongMaterial({ color: bubble ? 0x63f6ff : 0x984bff, emissive: bubble ? 0x08688d : 0x431296,
        transparent: true, opacity: bubble ? 0.44 : 0.86, depthWrite: false, shininess: 100 });
      piece(body, pearl, skin, 0, 1.4, 0, 1.06, 1.14, 1.06);
      if (bubble) {
        for (const a of [0, Math.PI / 2]) piece(body, new T.BoxGeometry(0.3, 1.25, 0.25), glow(0xc5fff3), 0, 1.4, -0.92).rotation.z = a;
      } else {
        piece(body, new T.ConeGeometry(0.95, 1.92, 18), skin, 0, 2.8, 0);
        for (const s of [-1, 1]) piece(body, gem, glow(0xffe0ff), s * 0.37, 1.45, -0.96, 0.27, 0.22, 0.15).rotation.z = s * 0.42;
      }
    } else if (shape === 'rumble') {
      piece(body, rock, wood, 0, 0.78, 0, 0.86, 0.72, 0.82);
      piece(body, gem, gold, 0, 0.92, -0.69, 0.6, 0.22, 0.16);
      // Keep all twelve independently targetable below the totem crowns.
      body.scale.setScalar(0.55);
      this.height = 0.88;
    } else {
      const tint = glow(colors[shape]);
      piece(body, new T.CylinderGeometry(0.59, 0.81, 1.95, 6), wood, 0, 1, 0);
      for (const y of [0.28, 1.6, 2]) piece(body, new T.CylinderGeometry(0.85, 0.85, 0.15, 8), gold, 0, y, 0);
      piece(body, gem, tint, 0, 1, -0.71, 0.31, 0.51, 0.24);
      const crown = shape === 'Earth' ? rock : shape === 'Water' ? pearl : gem;
      piece(this.orbit, crown, tint, 0, 2.97, 0, 0.64, 0.8, 0.64);
      for (const s of [-1, 1]) piece(body, gem, shape === 'Wind' ? tint : dark, s * 0.87, 2.27, 0, 0.33, 0.85, 0.37).rotation.z = -s * 0.58;
      this.height = 4;
    }
    for (const g of [this.body, this.orbit]) g.traverse(o => { if (o instanceof T.Mesh) this.pickables.push(o); });
    this.update(0, 0);
  }
  get headPosition() { return new T.Vector3(this.u.x, this.height, this.u.z); }
  setSelected(on: boolean) { this.mark.visible = on; }
  hit() { this.pulse = 0.15; }
  attack() { this.pulse = 0.28; }
  update(dt: number, t: number) {
    this.pulse = Math.max(0, this.pulse - dt);
    this.root.visible = this.u.health > 0;
    this.root.position.set(this.u.x, 0, this.u.z);
    this.body.rotation.x = -this.pulse * 0.58;
    this.orbit.rotation.y = t * (this.shape === 'well' ? 1.25 : 0.66);
    const wave = Math.sin(t * 2.8 + this.u.id);
    this.orbit.position.y = wave * 0.11;
    if (['idol', 'tear', 'bubble'].includes(this.shape)) this.body.position.y = wave * 0.15;
  }
}
