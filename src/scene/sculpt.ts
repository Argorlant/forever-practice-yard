// A small sculpting kit for the bosses drawn in code (original figures, no game
// files): tapered limbs, blobs, horns, sheets of cloth and glowing parts, hung on
// joints that breathe, walk, cast and strike. Every joint bakes its parts into
// one mesh with painted faces, so a boss of 200 pieces costs a dozen draws.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Unit } from '../engine/types';
import type { EnemyView } from './enemy';
import { ring } from './spider';

export type P3 = [number, number, number];
export interface Paint {
  /** Lit from inside: eyes, runes, embers. */
  glow?: boolean;
  /** Uneven surface, as a share of its size. */
  rough?: number;
  rot?: P3;
  /** Faces around; more is rounder. */
  sides?: number;
}
type Role = 'arm' | 'fore' | 'leg' | 'shin' | 'wing' | 'tail' | 'head' | 'jaw' | 'cloth' | 'spin' | 'bob' | 'chest';

const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Moves each corner a little, the same for corners that share a place, so nothing tears. */
function roughen(g: T.BufferGeometry, amount: number): void {
  const p = g.attributes.position;
  g.computeBoundingSphere();
  const size = (g.boundingSphere?.radius ?? 1) * amount;
  for (let i = 0; i < p.count; i++) {
    const x = +p.getX(i).toFixed(3), y = +p.getY(i).toFixed(3), z = +p.getZ(i).toFixed(3);
    p.setXYZ(i, x + (hash(x, y, z) - 0.5) * size, y + (hash(y, z, x) - 0.5) * size, z + (hash(z, x, y) - 0.5) * size);
  }
}

export class Joint {
  readonly group = new T.Group();
  readonly children: Joint[] = [];
  private solid: T.BufferGeometry[] = [];
  private lit: T.BufferGeometry[] = [];
  constructor(readonly kit: Kit, x = 0, y = 0, z = 0) { this.group.position.set(x, y, z); }

  joint(x: number, y: number, z: number, role?: Role, side = 0, rest?: P3): Joint {
    const j = new Joint(this.kit, x, y, z);
    if (rest) j.group.rotation.set(...rest);
    this.group.add(j.group);
    this.children.push(j);
    if (role) this.kit.moving.push({ role, side, group: j.group, rest: j.group.rotation.clone(), at: j.group.position.clone(), n: this.kit.moving.length });
    return j;
  }

  /** Paints and files a shape already in the joint's own space. */
  add(geo: T.BufferGeometry, color: number, paint: Paint = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (paint.rough) roughen(g, paint.rough);
    for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
    g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal;
    const base = new T.Color(color), c = new T.Color();
    const out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) {
      const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      // Undersides darker, tops lighter, and no two faces quite alike.
      const shade = paint.glow ? 0.92 + 0.16 * hash(cx, cy, cz) : 0.8 + 0.2 * n.getY(i) + 0.3 * hash(cx, cy, cz);
      c.copy(base).multiplyScalar(shade);
      for (let k = 0; k < 3; k++) out.set([c.r, c.g, c.b], (i + k) * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(out, 3));
    (paint.glow ? this.lit : this.solid).push(g);
    return this;
  }
  private place(g: T.BufferGeometry, x: number, y: number, z: number, rot?: P3): T.BufferGeometry {
    const m = new T.Matrix4();
    if (rot) m.makeRotationFromEuler(new T.Euler(...rot));
    return g.applyMatrix4(m.setPosition(x, y, z));
  }
  /** A rounded mass. */
  ball(color: number, x: number, y: number, z: number, w: number, h = w, d = w, paint: Paint = {}): this {
    const g = new T.IcosahedronGeometry(1, paint.sides ?? 1).scale(w, h, d);
    if (paint.rough) { roughen(g, paint.rough); paint = { ...paint, rough: 0 }; }
    return this.add(this.place(g, x, y, z, paint.rot), color, paint);
  }
  /** A crystal or a plate: eight faces. */
  gem(color: number, x: number, y: number, z: number, w: number, h = w, d = w, paint: Paint = {}): this {
    return this.add(this.place(new T.OctahedronGeometry().scale(w, h, d), x, y, z, paint.rot), color, paint);
  }
  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, paint: Paint = {}): this {
    return this.add(this.place(new T.BoxGeometry(w, h, d, 2, 2, 2), x, y, z, paint.rot), color, paint);
  }
  /** From a to b, thick r1 to r2: arms, trunks, spikes (r2 = 0). */
  limb(color: number, a: P3, b: P3, r1: number, r2 = r1, paint: Paint = {}): this {
    const from = new T.Vector3(...a), dir = new T.Vector3(...b).sub(from), len = dir.length();
    const g = new T.CylinderGeometry(Math.max(r2, 0.001), r1, len, paint.sides ?? 7, Math.max(1, Math.round(len / (r1 * 1.6))));
    if (paint.rough) { roughen(g, paint.rough); paint = { ...paint, rough: 0 }; }
    g.translate(0, len / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())).translate(...a);
    return this.add(g, color, paint);
  }
  /** A bent horn, branch, vine or strand through the points, thinning from r1 to r2. */
  horn(color: number, points: P3[], r1: number, r2 = 0.02, paint: Paint = {}): this {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const along = Math.max(4, points.length * 4), sides = paint.sides ?? 5;
    const g = new T.TubeGeometry(curve, along, 1, sides, false);
    const p = g.attributes.position, center = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i <= along; i++) {
      curve.getPointAt(i / along, center);
      const r = r1 + (r2 - r1) * (i / along);
      for (let s = 0; s <= sides; s++) {
        const n = i * (sides + 1) + s;
        v.fromBufferAttribute(p, n).sub(center).multiplyScalar(r).add(center);
        p.setXYZ(n, v.x, v.y, v.z);
      }
    }
    return this.add(g, color, paint);
  }
  /** A hanging sheet, top edge at the joint: capes, robes, moss. `curl` bends its sides back; `torn` ragged hems. */
  sheet(color: number, x: number, y: number, z: number, top: number, bottom: number, length: number,
    o: { curl?: number; torn?: number; lean?: number; rot?: P3; glow?: boolean } = {}): this {
    const cols = 8, rows = 6;
    const g = new T.PlaneGeometry(1, 1, cols, rows);
    const p = g.attributes.position;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const i = r * (cols + 1) + c, u = c / cols - 0.5, v = r / rows;
      const w = top + (bottom - top) * v;
      const hem = r === rows ? (o.torn ?? 0) * (c % 2 ? 1 : 0.15) * (0.6 + 0.8 * hash(c, length, top)) : 0;
      p.setXYZ(i, u * w, -length * v + hem * length, -(o.curl ?? 0) * 4 * u * u + (o.lean ?? 0) * v * v + 0.06 * Math.sin(c * 2.4) * v * w);
    }
    return this.add(this.place(g, x, y, z, o.rot), color, { glow: o.glow });
  }
  /** Points spaced on a circle around the joint's upright axis. */
  around(n: number, r: number, each: (x: number, z: number, angle: number, i: number) => void, from = 0): this {
    for (let i = 0; i < n; i++) { const a = from + (i / n) * 2 * Math.PI; each(Math.sin(a) * r, Math.cos(a) * r, a, i); }
    return this;
  }

  /** Turns the filed shapes into meshes. */
  bake(solid: T.Material, lit: T.Material, out: T.Object3D[]): void {
    for (const [list, mat] of [[this.solid, solid], [this.lit, lit]] as const) {
      if (!list.length) continue;
      const g = mergeGeometries(list)!;
      for (const x of list) x.dispose();
      list.length = 0;
      const m = new T.Mesh(g, mat);
      this.group.add(m);
      out.push(m);
    }
    for (const c of this.children) c.bake(solid, lit, out);
  }
}

interface Moving { role: Role; side: number; group: T.Group; rest: T.Euler; at: T.Vector3; n: number }

export class Kit {
  readonly moving: Moving[] = [];
  readonly body = new Joint(this);
  /** Above the ground when at rest, bobbing: ghosts. */
  hover = 0;
  /** Top of the head, for damage numbers. */
  height = 6;
  /** See-through, and its color. */
  ghost: { color: number; opacity: number } | null = null;
  /** Light on its outline. */
  rim = 0x8fb4d8;
  rimPower = 0.5;
  /** Meters per step of the walk. */
  stride = 1.6;
}

export type Sculpt = (k: Kit) => void;

/** Standard paint with a rim light, so a dark boss still reads against a dark room. */
function solidPaint(k: Kit): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78, metalness: 0.05, side: T.DoubleSide });
  if (k.ghost) {
    m.transparent = true;
    m.opacity = k.ghost.opacity;
    m.emissive.setHex(k.ghost.color);
    m.emissiveIntensity = 0.32;
  }
  const rim = new T.Color(k.rim), power = k.rimPower;
  m.onBeforeCompile = (s) => {
    s.uniforms.rimColor = { value: rim.clone().multiplyScalar(power) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimColor;')
      .replace('#include <opaque_fragment>', 'outgoingLight += rimColor * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.6);\n#include <opaque_fragment>');
  };
  return m;
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** A sculpted figure as the yard's fights need it. Models face +z. */
export class Creature implements EnemyView {
  readonly root = new T.Group();
  readonly pickables: T.Object3D[] = [];
  private kit = new Kit();
  private selection: ReturnType<typeof ring>;
  private recoil = 0;
  private strike = 0;
  private cast = 0;
  private walked = 0;
  private pace = 0;
  private fall = 0;
  private last = new T.Vector3();
  private turn: number | null = null;
  /** Both arms up while it casts; the fight's view sets it. */
  casting = false;
  constructor(readonly unit: Unit, sculpt: Sculpt, readonly scale = 1) {
    const k = this.kit;
    sculpt(k);
    const lit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: !!k.ghost, opacity: k.ghost ? 0.95 : 1 });
    k.body.bake(solidPaint(k), lit, this.pickables);
    k.body.group.scale.setScalar(scale);
    this.selection = ring(unit.radius + 0.4, 0xff4a2c, 0.16);
    this.selection.position.y = 0.06;
    this.selection.visible = false;
    this.root.add(k.body.group, this.selection);
    this.last.set(unit.x, 0, unit.z);
    this.update(0, 0);
  }
  get headPosition() { return new T.Vector3(this.unit.x, this.kit.height * this.scale + 0.6, this.unit.z); }
  hit(_from: T.Vector3, strength = 1) { this.recoil = Math.min(0.2, 0.1 + 0.05 * strength); }
  attack() { if (this.strike <= 0) this.strike = 0.65; }
  setSelected(on: boolean) { this.selection.visible = on && this.unit.health > 0; }
  update(dt: number, t: number) {
    const u = this.unit, k = this.kit, b = k.body.group;
    // Down it goes, then out of the way.
    this.fall = u.health > 0 ? 0 : Math.min(1.6, this.fall + dt);
    this.root.visible = this.fall < 1.6;
    if (this.fall) this.selection.visible = false;
    this.root.position.set(u.x, 0, u.z);
    if (this.turn === null || dt <= 0) this.turn = u.facing;
    const gap = Math.atan2(Math.sin(u.facing - this.turn), Math.cos(u.facing - this.turn));
    this.turn += gap * Math.min(1, dt * 9);
    b.rotation.y = this.turn;
    const moved = Math.hypot(u.x - this.last.x, u.z - this.last.z);
    this.last.set(u.x, 0, u.z);
    if (moved < 3) this.walked += moved / (k.stride * this.scale) * Math.PI;
    this.pace += ((dt > 0 && moved / dt > 0.3 && moved < 3 ? 1 : 0) - this.pace) * Math.min(1, dt * 8);
    this.recoil = Math.max(0, this.recoil - dt);
    this.strike = Math.max(0, this.strike - dt);
    this.cast += ((this.casting ? 1 : 0) - this.cast) * Math.min(1, dt * 7);
    const id = u.id * 1.7, breath = Math.sin(t * 1.7 + id);
    const s = this.strike ? 1 - this.strike / 0.65 : 0;
    // Wind up, then down hard.
    const swing = s ? (s < 0.4 ? -1.5 * ease(s / 0.4) : -1.5 + 2.4 * ease(Math.min(1, (s - 0.4) / 0.25)) - (s > 0.65 ? 0.9 * ease((s - 0.65) / 0.35) : 0)) : 0;
    b.position.y = (k.hover ? k.hover + 0.16 * Math.sin(t * 1.3 + id) : Math.abs(Math.sin(this.walked)) * 0.07 * this.pace) * this.scale;
    b.rotation.x = -this.recoil * 0.5 + (s > 0.4 && s < 0.9 ? 0.1 : 0) + (this.fall ? -1.35 * ease(Math.min(1, this.fall / 0.9)) : 0);
    if (this.fall) b.position.y -= 0.8 * this.fall;
    for (const m of k.moving) {
      const g = m.group, r = m.rest, w = Math.sin(this.walked + (m.side > 0 ? Math.PI : 0)) * this.pace;
      switch (m.role) {
        case 'arm':
          g.rotation.x = r.x + w * 0.4 + breath * 0.03 + (m.side < 0 || s === 0 ? swing : swing * 0.35) - this.cast * 1.9;
          g.rotation.z = r.z + m.side * (0.03 * breath + this.cast * 0.45);
          break;
        case 'fore': g.rotation.x = r.x + swing * 0.25 - this.cast * 0.3 + 0.03 * Math.sin(t * 1.4 + m.n); break;
        case 'leg': g.rotation.x = r.x - w * 0.6; break;
        case 'shin': g.rotation.x = r.x + Math.max(0, w) * 0.8; break;
        case 'chest': g.rotation.x = r.x + 0.02 * breath - this.cast * 0.12; g.scale.setScalar(1 + 0.012 * breath); break;
        case 'head': g.rotation.x = r.x + 0.05 * Math.sin(t * 0.9 + id) - this.cast * 0.25; g.rotation.y = r.y + 0.12 * Math.sin(t * 0.53 + id); break;
        case 'jaw': g.rotation.x = r.x + 0.06 + 0.04 * breath + (s ? 0.5 * Math.sin(Math.PI * s) : 0) + this.cast * 0.45; break;
        case 'wing': g.rotation.z = r.z + m.side * (0.12 * Math.sin(t * 2.1 + id) + this.cast * 0.35 + 0.3 * Math.sin(this.walked) * this.pace); break;
        case 'tail': g.rotation.y = r.y + 0.09 * Math.sin(t * 1.6 - m.n * 0.55) + (s ? 0.12 * Math.sin(s * 6 - m.n * 0.3) : 0); break;
        case 'cloth': g.rotation.x = r.x + 0.06 * Math.sin(t * 1.9 + m.n * 1.3) + 0.35 * this.pace * (r.x < 0 ? -1 : 1) * 0.6; g.rotation.z = r.z + 0.04 * Math.sin(t * 1.3 + m.n); break;
        case 'spin': g.rotation.y = r.y + t * (m.side || 1) * 0.8; break;
        case 'bob': g.position.y = m.at.y + 0.13 * Math.sin(t * 1.8 + m.n * 1.9); g.rotation.y = r.y + t * 0.5 * (m.side || 1); break;
      }
    }
  }
}

// ------------------------------------------------------------ shared bodies

export interface Humanoid {
  hips: Joint; chest: Joint; head: Joint;
  arms: Joint[]; fores: Joint[]; legs: Joint[]; shins: Joint[];
  /** Hands, in the space of `fores`. */
  hand: P3;
  h: number;
}

/** Two legs, two arms and a head, `h` tall and as heavy as `bulk`. Side -1 is its right hand. */
export function humanoid(k: Kit, h: number, skin: number, o: {
  bulk?: number; legs?: boolean; top?: number; pants?: number; boots?: number; hunch?: number; headSize?: number; neck?: boolean;
} = {}): Humanoid {
  const b = o.bulk ?? 1, top = o.top ?? skin, pants = o.pants ?? skin, boots = o.boots ?? pants;
  const s = h / 7, legs = o.legs !== false;
  const hips = k.body.joint(0, 3.35 * s, 0);
  const chest = hips.joint(0, 0.3 * s, 0, 'chest', 0, [o.hunch ?? 0.05, 0, 0]);
  hips.ball(pants, 0, 0.05 * s, 0, 0.72 * s * b, 0.48 * s, 0.52 * s * b);
  chest.limb(top, [0, -0.1 * s, 0], [0, 0.95 * s, 0.02 * s], 0.58 * s * b, 0.74 * s * b, { sides: 8 });
  chest.ball(top, 0, 1.35 * s, 0.05 * s, 0.98 * s * b, 0.66 * s, 0.62 * s * b);
  for (const x of [-1, 1]) chest.ball(top, x * 0.42 * s * b, 1.35 * s, 0.38 * s * b, 0.46 * s * b, 0.36 * s, 0.24 * s * b);
  if (o.neck !== false) chest.limb(skin, [0, 1.7 * s, 0], [0, 2.15 * s, 0.1 * s], 0.32 * s * b, 0.25 * s);
  const head = chest.joint(0, 2.3 * s, 0.14 * s, 'head', 0, [-(o.hunch ?? 0.05), 0, 0]);
  const hs = (o.headSize ?? 1) * s;
  head.ball(skin, 0, 0.18 * hs, 0, 0.4 * hs, 0.5 * hs, 0.45 * hs);
  head.ball(skin, 0, -0.1 * hs, 0.14 * hs, 0.27 * hs, 0.26 * hs, 0.28 * hs);
  const arms: Joint[] = [], fores: Joint[] = [], legJ: Joint[] = [], shins: Joint[] = [];
  const hand: P3 = [0, -1.5 * s, 0.05 * s];
  for (const x of [-1, 1]) {
    const arm = chest.joint(x * 1.02 * s * b, 1.42 * s, 0, 'arm', x, [0.05, 0, x * 0.2]);
    arm.ball(top, 0, 0, 0, 0.42 * s * b, 0.42 * s * b, 0.4 * s * b);
    arm.limb(skin, [0, 0, 0], [0, -1.4 * s, 0], 0.34 * s * b, 0.25 * s * b);
    const fore = arm.joint(0, -1.4 * s, 0, 'fore', x, [-0.42, 0, -x * 0.06]);
    fore.limb(skin, [0, 0.08 * s, 0], [0, -1.28 * s, 0], 0.27 * s * b, 0.18 * s * b);
    fore.ball(skin, ...hand, 0.2 * s * b, 0.26 * s * b, 0.22 * s * b);
    arms.push(arm); fores.push(fore);
    if (!legs) continue;
    const leg = hips.joint(x * 0.42 * s * b, -0.05 * s, 0, 'leg', x, [-0.05, 0, x * 0.06]);
    leg.limb(pants, [0, 0.1 * s, 0], [0, -1.55 * s, 0], 0.42 * s * b, 0.29 * s * b);
    const shin = leg.joint(0, -1.55 * s, 0, 'shin', x, [0.1, 0, -x * 0.03]);
    shin.limb(boots, [0, 0.08 * s, 0], [0, -1.55 * s, -0.05 * s], 0.32 * s * b, 0.21 * s * b);
    shin.ball(boots, 0, -1.62 * s, 0.2 * s, 0.24 * s * b, 0.17 * s, 0.46 * s * b);
    legJ.push(leg); shins.push(shin);
  }
  k.height = h;
  k.stride = 0.3 * h;
  return { hips, chest, head, arms, fores, legs: legJ, shins, hand, h };
}

/** Eyes on a face looking along +z. */
export function eyes(j: Joint, color: number, x: number, y: number, z: number, size: number, slant = 0.25): void {
  for (const s of [-1, 1]) j.gem(color, s * x, y, z, size * 1.5, size * 0.72, size * 0.6, { glow: true, rot: [0, 0, s * slant] });
}

/** Claws at the end of an arm, `n` of them, `len` long. */
export function claws(j: Joint, color: number, at: P3, n: number, len: number, r: number, spread = 0.35): void {
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n - 1) - 0.5) * 2 * spread;
    j.horn(color, [at, [at[0] + Math.sin(a) * len * 0.5, at[1] - len * 0.55, at[2] + len * 0.18], [at[0] + Math.sin(a) * len * 0.8, at[1] - len, at[2] + len * 0.42]], r, 0.01, { sides: 4 });
  }
}

/** One antler from the joint's origin: a beam with tines. `x` -1 or 1. */
export function antler(j: Joint, color: number, x: number, at: P3, size: number, tines = 4, r = 0.09): void {
  const p = (u: number, v: number, w: number): P3 => [at[0] + x * u * size, at[1] + v * size, at[2] + w * size];
  j.horn(color, [p(0, 0, 0), p(0.45, 0.35, -0.2), p(0.72, 0.95, -0.25), p(0.6, 1.6, 0.05)], r * size, 0.02 * size);
  for (let i = 0; i < tines; i++) {
    const v = 0.3 + (i / tines) * 1.05, u = 0.42 + 0.3 * Math.sin(v * 1.6);
    j.horn(color, [p(u, v, -0.22), p(u + 0.14, v + 0.2, 0.1), p(u + 0.1, v + 0.52, 0.26)], r * 0.62 * size, 0.012 * size, { sides: 4 });
  }
}

export interface Beast { chest: Joint; rump: Joint; neck: Joint; head: Joint; jaw: Joint; tail: Joint[]; legs: Joint[]; shins: Joint[] }

/** Four legs. `len` shoulder to hip, `leg` to the belly, `girth` of the chest. */
export function beast(k: Kit, hide: number, o: { len: number; leg: number; girth: number; paw?: number; paws?: number; hump?: number; headAt?: P3; belly?: number; thick?: number }): Beast {
  const { len, leg, girth } = o, thick = o.thick ?? 1;
  const chest = k.body.joint(0, leg + girth * 0.55, len * 0.42, 'chest');
  const rump = k.body.joint(0, leg + girth * 0.5, -len * 0.48);
  k.body.limb(hide, [0, leg + girth * 0.55, len * 0.42], [0, leg + girth * 0.52, -len * 0.48], girth * 0.92, girth * 0.78, { sides: 9, rough: 0.05 });
  chest.ball(hide, 0, 0, 0, girth * 0.98, girth * 1.05, girth * 1.02, { rough: 0.05 });
  rump.ball(hide, 0, 0, 0, girth * 0.88, girth * 0.95, girth * 0.95, { rough: 0.05 });
  if (o.hump) chest.ball(hide, 0, girth * 0.62, -girth * 0.2, girth * 0.72, girth * o.hump, girth * 0.85, { rough: 0.08 });
  if (o.belly) k.body.ball(o.belly, 0, leg + girth * 0.18, 0, girth * 0.72, girth * 0.5, len * 0.55);
  const legs: Joint[] = [], shins: Joint[] = [];
  for (const front of [true, false]) for (const x of [-1, 1]) {
    const j = k.body.joint(x * girth * 0.66, leg + girth * 0.35, front ? len * 0.42 : -len * 0.5, 'leg', front ? x : -x);
    j.ball(hide, 0, 0, 0, girth * 0.4 * thick, girth * 0.62, girth * 0.52);
    j.limb(hide, [0, 0, 0], [0, -leg * 0.62 - girth * 0.1, front ? 0.05 * leg : -0.16 * leg], girth * 0.36 * thick, girth * 0.23 * thick);
    const shin = j.joint(0, -leg * 0.62 - girth * 0.1, front ? 0.05 * leg : -0.16 * leg, 'shin', front ? x : -x);
    const drop = leg * 0.38 + girth * 0.25;
    shin.limb(hide, [0, 0.05, 0], [0, -drop + 0.1, front ? 0 : 0.1 * leg], girth * 0.23 * thick, girth * 0.17 * thick);
    shin.ball(o.paws ?? hide, 0, -drop + girth * 0.1, girth * 0.12 + (front ? 0 : 0.1 * leg), girth * 0.25 * thick, girth * 0.13, girth * 0.34 * thick);
    if (o.paw) for (const c of [-1, 0, 1]) shin.horn(o.paw, [[c * girth * 0.12 * thick, -drop + girth * 0.14, girth * 0.36], [c * girth * 0.14 * thick, -drop + girth * 0.13, girth * 0.52], [c * girth * 0.14 * thick, -drop + 0.03, girth * 0.6]], girth * 0.05, 0.01, { sides: 4 });
    legs.push(j); shins.push(shin);
  }
  const at = o.headAt ?? [0, girth * 0.75, girth * 1.1];
  const neck = chest.joint(0, girth * 0.1, girth * 0.35);
  neck.limb(hide, [0, 0, 0], [at[0], at[1] - girth * 0.1, at[2] - girth * 0.35], girth * 0.72, girth * 0.48, { sides: 8, rough: 0.05 });
  const head = neck.joint(at[0], at[1] - girth * 0.1, at[2] - girth * 0.35, 'head');
  const jaw = head.joint(0, -girth * 0.12, girth * 0.12, 'jaw');
  k.stride = leg * 1.1;
  k.height = leg + girth * 2;
  return { chest, rump, neck, head, jaw, tail: [], legs, shins };
}

/** A chain of tail joints behind `from`, each a tapered piece. */
export function tail(from: Joint, color: number, at: P3, n: number, len: number, r: number, droop = 0.12, each?: (j: Joint, i: number, r: number, len: number) => void): Joint[] {
  const out: Joint[] = [];
  let j = from;
  for (let i = 0; i < n; i++) {
    const a = r * (1 - i / n), b = r * (1 - (i + 1) / n);
    j = j.joint(...(i ? [0, 0, -len] as P3 : at), 'tail', 0, [i ? droop * (i % 3 === 2 ? -0.5 : 1) * 0.3 : -droop, 0, 0]);
    j.limb(color, [0, 0, 0.1], [0, 0, -len], a, Math.max(b, 0.03), { sides: 7 });
    each?.(j, i, a, len);
    out.push(j);
  }
  return out;
}
