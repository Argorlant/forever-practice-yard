// The bosses of Hyjal Summit and what fights beside them, sculpted in code for
// this site. They take the idea of each boss from written guides (a bark-clad
// guardian, a rotting crocolisk, a ghost), not from the game's own models.
import * as T from 'three';
import { antler, beast, claws, eyes, humanoid, tail, type Joint, type Kit, type P3, type Sculpt } from './sculpt';

const BONE = 0xd9c9a0, LEAF = 0x5f8a34, MOSS = 0x4a6b2e, BARK = 0x5d4630, STEEL = 0x9aa7b5;

/** Thorny vine wound around a limb running down -y. */
export function vine(j: Joint, r: number, from: number, to: number, turns: number, color = 0x3f5a26, thorn = 0xc9b27a): void {
  const pts: P3[] = [], n = Math.ceil(turns * 7);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * turns * 2 * Math.PI, y = from + (to - from) * (i / n), w = r * (1 - 0.25 * (i / n));
    pts.push([Math.sin(a) * w, y, Math.cos(a) * w]);
    if (i % 2) j.limb(thorn, [Math.sin(a) * w, y, Math.cos(a) * w], [Math.sin(a) * (w + 0.3), y + 0.1, Math.cos(a) * (w + 0.3)], 0.06, 0, { sides: 4 });
  }
  j.horn(color, pts, 0.085, 0.05);
}
/** A mushroom growing along `up`. */
export function shroom(j: Joint, at: P3, size: number, cap: number, glow = false, rot: P3 = [0, 0, 0]): void {
  const g = new T.Euler(...rot), top = new T.Vector3(0, size * 0.9, 0).applyEuler(g);
  j.limb(0xcdbf9d, at, [at[0] + top.x, at[1] + top.y, at[2] + top.z], size * 0.17, size * 0.12, { sides: 5 });
  j.ball(cap, at[0] + top.x, at[1] + top.y, at[2] + top.z, size * 0.6, size * 0.32, size * 0.6, { rot, glow });
}
/** A cape or robe skirt in overlapping panels all the way around. */
export function skirt(j: Joint, color: number, dark: number, y: number, r: number, r2: number, length: number, n = 8, torn = 0.18): void {
  j.around(n, r, (x, z, a, i) => {
    const p = j.joint(x, y, z, 'cloth', 0, [0, 0, 0]);
    p.group.rotation.order = 'YXZ';
    p.group.rotation.y = a;
    p.sheet(i % 2 ? dark : color, 0, 0, 0, 2.5 * r * Math.sin(Math.PI / n) * 1.25, 2.5 * r2 * Math.sin(Math.PI / n) * 1.2, length, { curl: 0.05, torn, lean: r2 - r });
  });
}
export function hood(h: Joint, color: number, s: number, trim?: number): void {
  h.ball(color, 0, 0.26 * s, -0.12 * s, 0.56 * s, 0.6 * s, 0.56 * s);
  h.horn(color, [[-0.44 * s, -0.26 * s, 0.2 * s], [-0.45 * s, 0.35 * s, 0.34 * s], [0, 0.74 * s, 0.36 * s], [0.45 * s, 0.35 * s, 0.34 * s], [0.44 * s, -0.26 * s, 0.2 * s]], 0.13 * s, 0.13 * s);
  if (trim) h.horn(trim, [[-0.45 * s, -0.26 * s, 0.3 * s], [-0.46 * s, 0.35 * s, 0.43 * s], [0, 0.76 * s, 0.45 * s], [0.46 * s, 0.35 * s, 0.43 * s], [0.45 * s, -0.26 * s, 0.3 * s]], 0.045 * s, 0.045 * s);
}
/** Long pointed ears of the night elves. */
export function ears(h: Joint, skin: number, s: number): void {
  for (const x of [-1, 1]) h.horn(skin, [[x * 0.36 * s, 0.12 * s, 0], [x * 0.78 * s, 0.32 * s, -0.16 * s], [x * 1.2 * s, 0.66 * s, -0.34 * s]], 0.12 * s, 0.015, { sides: 4 });
}
/** A longbow held in a hand, upright. */
export function bow(f: Joint, wood: number, string: number, at: P3, size: number, glow = false): void {
  const g = f.joint(...at, undefined, 0, [0.42, 0, 0]);
  g.horn(wood, [[0, size, -0.12 * size], [0, 0.72 * size, 0.16 * size], [0, 0.3 * size, 0.3 * size], [0, 0, 0.24 * size], [0, -0.3 * size, 0.3 * size], [0, -0.72 * size, 0.16 * size], [0, -size, -0.12 * size]], 0.075 * size, 0.075 * size);
  for (const y of [-1, 1]) {
    g.gem(BONE, 0, y * 0.98 * size, -0.12 * size, 0.07 * size, 0.16 * size, 0.1 * size);
    g.gem(wood, 0, y * 0.55 * size, 0.3 * size, 0.06 * size, 0.24 * size, 0.09 * size);
  }
  g.limb(string, [0, size, -0.12 * size], [0, -size, -0.12 * size], 0.018 * size, 0.018 * size, { glow, sides: 4 });
}
/** Feathers fanned out from the joint along +-x: wings of ravens, owls and hippogryphs. */
export function plumes(k: Kit, from: Joint, at: P3, x: number, colors: number[], span: number, n: number, rest: number): Joint {
  const w = from.joint(...at, 'wing', x, [0.12, x * 0.25, x * rest]);
  w.limb(colors[0], [0, 0, 0], [x * span * 0.45, span * 0.16, -0.1 * span], 0.09 * span, 0.06 * span);
  w.limb(colors[0], [x * span * 0.45, span * 0.16, -0.1 * span], [x * span * 0.95, span * 0.02, -0.2 * span], 0.06 * span, 0.025 * span);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, px = x * span * (0.1 + 0.85 * u), py = span * (0.16 * Math.sin(Math.PI * Math.min(1, u * 1.6)) - 0.02);
    const len = span * (0.42 + 0.26 * u);
    w.gem(colors[i % colors.length], px + x * len * 0.18 * u, py - len * 0.5, -0.16 * span * u - 0.05 * (i % 2), 0.075 * span, len * 0.62, 0.03 * span, { rot: [0.05, 0, x * (0.12 + 0.42 * u)] });
  }
  for (let i = 0; i < n * 0.8; i++) {
    const u = (i + 0.5) / (n * 0.8);
    w.gem(colors[(i + 1) % colors.length], x * span * (0.08 + 0.8 * u), span * 0.03, 0.02 - 0.12 * span * u, 0.07 * span, 0.2 * span, 0.035 * span, { rot: [0, 0, x * 0.3 * u] });
  }
  k.stride = Math.max(k.stride, 1);
  return w;
}

// ------------------------------------------------------------------- 1
/** Bandalar: a druid grown into his mountain, antlers, bark plates and thorns. */
export const bandalar: Sculpt = (k) => {
  const skin = 0x7a5f45, bark = 0x4a3826;
  const m = humanoid(k, 7.6, skin, { bulk: 1.38, top: skin, pants: 0x3d3020, boots: bark, hunch: 0.2 });
  const s = 7.6 / 7, { chest, head, hips } = m;
  for (const [x, y, r] of [[-0.55, 1.45, 0.3], [0.55, 1.45, -0.3], [-0.42, 0.85, 0.12], [0.42, 0.85, -0.12], [0, 0.35, 0]] as const)
    chest.gem(bark, x * s, y * s, 0.78 * s, 0.52 * s, 0.4 * s, 0.24 * s, { rot: [-0.1, 0, r], rough: 0.12 });
  chest.gem(0xa6ff6e, 0, 1.12 * s, 0.98 * s, 0.17 * s, 0.32 * s, 0.12 * s, { glow: true });
  for (const x of [-1, 1]) {
    chest.ball(MOSS, x * 1.25 * s, 1.95 * s, -0.12 * s, 0.82 * s, 0.4 * s, 0.75 * s, { rough: 0.3 });
    for (let i = 0; i < 4; i++) chest.limb(bark, [x * (0.95 + 0.22 * i) * s, 2.05 * s, -0.25 * s], [x * (1.25 + 0.42 * i) * s, (2.95 - 0.3 * i) * s, -0.5 * s], 0.15 * s, 0, { sides: 5, rough: 0.1 });
    const mantle = chest.joint(x * 0.75 * s, 1.95 * s, -0.55 * s, 'cloth', 0, [0.22, 0, 0]);
    mantle.sheet(MOSS, 0, 0, 0, 1.6 * s, 1.9 * s, 3.6 * s, { torn: 0.3, curl: 0.1 });
  }
  eyes(head, 0xb7ff6a, 0.17 * s, 0.24 * s, 0.42 * s, 0.075 * s);
  head.gem(bark, 0, 0.44 * s, 0.36 * s, 0.42 * s, 0.13 * s, 0.16 * s);
  head.limb(skin, [0, 0.16 * s, 0.42 * s], [0, -0.02 * s, 0.56 * s], 0.08 * s, 0.1 * s, { sides: 5 });
  for (const x of [-1, 1]) antler(head, BONE, x, [x * 0.24 * s, 0.52 * s, -0.08 * s], 1.75 * s, 5, 0.085);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2;
    head.gem(i % 2 ? LEAF : 0x7b8f3a, a * 0.36 * s, (-0.42 - 0.34 * (1 - a * a)) * s, (0.4 - 0.12 * a * a) * s, 0.15 * s, 0.46 * s, 0.1 * s, { rot: [0.12, 0, a * 0.35] });
    head.gem(i % 2 ? 0x44602a : LEAF, a * 0.5 * s, 0.4 * s, (-0.38 + 0.1 * a * a) * s, 0.18 * s, 0.6 * s, 0.12 * s, { rot: [-0.35, 0, a * 0.5] });
  }
  for (let i = 0; i < 2; i++) {
    vine(m.arms[i], 0.42 * s, 0, -1.4 * s, 1.6);
    vine(m.fores[i], 0.33 * s, 0, -1.2 * s, 1.5);
    claws(m.fores[i], 0x2a2018, m.hand, 4, 0.95 * s, 0.09 * s, 0.4);
    m.shins[i].gem(bark, 0, -0.55 * s, 0.32 * s, 0.32 * s, 0.75 * s, 0.18 * s, { rough: 0.1 });
    for (const x of [-1, 0, 1]) m.shins[i].horn(bark, [[x * 0.2 * s, -1.6 * s, 0.3 * s], [x * 0.38 * s, -1.66 * s, 0.75 * s], [x * 0.5 * s, -1.72 * s, 1.1 * s]], 0.14 * s, 0.03);
  }
  skirt(hips, 0x55402a, 0x3f5a2a, 0.25 * s, 0.78 * s, 1.08 * s, 1.75 * s, 9, 0.35);
  hips.around(9, 0.86 * s, (x, z, a) => hips.gem(LEAF, x, 0.18 * s, z, 0.24 * s, 0.3 * s, 0.1 * s, { rot: [0, a, 0] }));
  k.rim = 0xa9d27a;
  k.height = 9.6;
};
/** A treant he wakes, or a sapling of the battalion. */
export const treant = (leaf = 0x5f8a34, wood = 0x6a4e33, eye = 0xffd35c): Sculpt => (k) => {
  const body = k.body.joint(0, 1.1, 0, 'chest');
  body.limb(wood, [0, -0.3, 0], [0, 1.9, -0.05], 0.62, 0.42, { rough: 0.14, sides: 8 });
  body.gem(0x1e140c, 0, 1.18, 0.42, 0.2, 0.12, 0.12);
  eyes(body, eye, 0.17, 1.5, 0.42, 0.075, -0.35);
  body.horn(wood, [[0, 1.42, 0.4], [0, 1.28, 0.62], [0, 1.2, 0.8]], 0.1, 0.03);
  for (const x of [-1, 1]) {
    const arm = body.joint(x * 0.45, 1.35, 0, 'arm', x, [0.1, 0, x * 0.5]);
    arm.limb(wood, [0, 0, 0], [0, -0.85, 0], 0.2, 0.14, { rough: 0.12 });
    const fore = arm.joint(0, -0.85, 0, 'fore', x, [-0.5, 0, 0]);
    fore.limb(wood, [0, 0, 0], [0, -0.75, 0], 0.15, 0.1, { rough: 0.12 });
    for (const a of [-0.4, 0, 0.4]) fore.horn(wood, [[0, -0.7, 0], [a * 0.5, -0.98, 0.08], [a, -1.2, 0.24]], 0.06, 0.01, { sides: 4 });
    const leg = k.body.joint(x * 0.3, 0.95, 0, 'leg', x);
    leg.limb(wood, [0, 0.1, 0], [x * 0.08, -0.85, 0.05], 0.27, 0.22, { rough: 0.12 });
    for (const a of [-0.5, 0.2, 0.9]) leg.horn(wood, [[x * 0.08, -0.7, 0.05], [x * 0.1 + a * 0.25, -0.86, 0.3], [x * 0.12 + a * 0.4, -0.92, 0.55]], 0.11, 0.02, { sides: 4 });
  }
  body.around(7, 0.42, (x, z, _a, i) => {
    body.horn(wood, [[x * 0.6, 1.8, z * 0.6], [x * 1.1, 2.3, z * 1.1], [x * 1.9, 2.75 + 0.12 * (i % 3), z * 1.9]], 0.1, 0.02, { sides: 4 });
    body.ball(i % 2 ? leaf : 0x7a9a3e, x * 1.8, 2.62 + 0.14 * (i % 3), z * 1.8, 0.46, 0.36, 0.46, { rough: 0.35 });
  });
  body.ball(leaf, 0, 2.95, 0, 0.62, 0.46, 0.62, { rough: 0.35 });
  k.height = 4.4;
  k.rim = 0x9cc46a;
  k.stride = 0.8;
};

// ------------------------------------------------------------------- 2
/** Old Gloomlurker: a hill of moss and mire on two long arms. */
export const gloomlurker: Sculpt = (k) => {
  const mud = 0x2f3d33, moss = 0x47633a, wet = 0x1e2a28;
  const chest = k.body.joint(0, 3.1, -0.2, 'chest', 0, [0.24, 0, 0]);
  chest.ball(mud, 0, 0.4, 0, 2.15, 2.05, 1.75, { rough: 0.16, sides: 2 });
  chest.ball(moss, 0, 1.55, -0.45, 1.95, 1.3, 1.5, { rough: 0.24, sides: 2 });
  chest.ball(wet, 0, -0.95, 0.25, 1.55, 1.1, 1.25, { rough: 0.14 });
  const head = chest.joint(0, 1.15, 1.55, 'head', 0, [-0.2, 0, 0]);
  head.ball(mud, 0, 0.1, 0, 0.92, 0.72, 0.72, { rough: 0.14 });
  head.ball(moss, 0, 0.55, -0.1, 0.95, 0.36, 0.72, { rough: 0.3 });
  head.gem(wet, 0, 0.26, 0.6, 0.78, 0.13, 0.2);
  eyes(head, 0x7dfff0, 0.32, 0.08, 0.7, 0.11, -0.2);
  eyes(head, 0x4fc9c0, 0.56, 0.26, 0.55, 0.05, -0.2);
  const jaw = head.joint(0, -0.35, 0.18, 'jaw');
  jaw.ball(mud, 0, -0.12, 0.22, 0.7, 0.26, 0.5, { rough: 0.15 });
  for (let i = 0; i < 6; i++) jaw.limb(BONE, [(-0.5 + 0.2 * i), 0.02, 0.6 - 0.08 * Math.abs(i - 2.5)], [(-0.5 + 0.2 * i), 0.32 + 0.12 * (i % 2), 0.68 - 0.08 * Math.abs(i - 2.5)], 0.075, 0, { sides: 4 });
  for (let i = 0; i < 9; i++) {
    const x = -0.8 + 0.2 * i;
    jaw.horn(i % 2 ? moss : 0x5d7a46, [[x, -0.2, 0.5 - 0.2 * Math.abs(x)], [x * 1.1, -0.8, 0.55 - 0.2 * Math.abs(x)], [x * 1.05, -1.35 - 0.35 * (i % 3), 0.42 - 0.2 * Math.abs(x)]], 0.1, 0.02, { sides: 4 });
  }
  // What grows on his back.
  for (const [x, y, z, r, cap, glow] of [[-0.7, 2.6, -0.9, 0.95, 0x57d9c8, true], [0.15, 2.85, -0.7, 1.25, 0x3fb9b2, true], [0.95, 2.45, -0.9, 0.8, 0x57d9c8, true],
    [-1.35, 2.05, -0.5, 0.6, 0x8a6a4a, false], [1.5, 1.9, -0.4, 0.62, 0x8a6a4a, false], [0.6, 2.7, 0.1, 0.5, 0x7a5c40, false]] as const)
    shroom(chest, [x, y - 0.25, z], r, cap, glow, [-0.25, 0, -x * 0.25]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, x = Math.sin(a) * 1.3, z = -0.8 + Math.cos(a) * 0.6;
    chest.horn(0x7d8a4c, [[x, 2.1, z], [x * 1.12, 3.0, z - 0.15], [x * 1.45, 3.7 + 0.3 * (i % 3), z - 0.1]], 0.05, 0.015, { sides: 4 });
    if (i % 2) chest.limb(0x5c3f28, [x * 1.3, 3.35, z - 0.12], [x * 1.42, 3.75, z - 0.1], 0.1, 0.09, { sides: 5 });
  }
  for (const x of [-1, 1]) {
    const arm = chest.joint(x * 1.9, 1.15, 0.2, 'arm', x, [-0.35, 0, x * 0.32]);
    arm.ball(moss, 0, 0.15, 0, 0.98, 0.85, 0.9, { rough: 0.28 });
    arm.limb(mud, [0, 0, 0], [0, -1.95, 0], 0.62, 0.45, { rough: 0.14, sides: 8 });
    const fore = arm.joint(0, -1.95, 0, 'fore', x, [-0.35, 0, -x * 0.3]);
    fore.limb(mud, [0, 0.1, 0], [0, -1.6, 0], 0.48, 0.66, { rough: 0.14, sides: 8 });
    fore.ball(wet, 0, -1.75, 0.05, 0.72, 0.55, 0.66, { rough: 0.16 });
    claws(fore, 0x8f8a63, [0, -1.95, 0.25], 4, 0.85, 0.14, 0.7);
    for (let i = 0; i < 5; i++) fore.horn(moss, [[(-0.4 + 0.2 * i), -0.2 - 0.2 * i, -0.35], [(-0.45 + 0.22 * i), -0.9 - 0.15 * i, -0.62], [(-0.4 + 0.2 * i), -1.5, -0.55]], 0.11, 0.02, { sides: 4 });
    const leg = k.body.joint(x * 0.95, 2.0, -0.35, 'leg', x, [0, 0, x * 0.1]);
    leg.limb(mud, [0, 0.3, 0], [0, -1.55, 0.1], 0.78, 0.62, { rough: 0.15, sides: 8 });
    leg.ball(wet, 0, -1.7, 0.35, 0.68, 0.36, 0.85, { rough: 0.16 });
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.6 + i * 0.16), m = chest.joint(Math.sin(a) * 1.75, 1.35, Math.cos(a) * 1.35 - 0.35, 'cloth');
    m.group.rotation.y = a;
    m.sheet(i % 2 ? moss : 0x35502f, 0, 0, 0, 1.2, 1.5, 2.9, { torn: 0.4 });
  }
  k.height = 7.4; k.rim = 0x79d8c9; k.rimPower = 0.45; k.stride = 1.8;
};
/** Mist-Forgotten Horror: mist with a face and too many arms. */
export const horror: Sculpt = (k) => {
  const mist = 0x86b8b4, deep = 0x2f5a5c;
  k.ghost = { color: 0x5fd6c8, opacity: 0.72 };
  k.hover = 0.35;
  const c = k.body.joint(0, 2.1, 0, 'chest', 0, [0.15, 0, 0]);
  c.ball(mist, 0, 0.5, 0, 0.85, 1.05, 0.68, { rough: 0.2, sides: 2 });
  c.limb(deep, [0, 0, 0], [0, -1.7, -0.6], 0.7, 0.08, { rough: 0.2 });
  const h = c.joint(0, 1.55, 0.3, 'head');
  h.ball(mist, 0, 0, 0, 0.48, 0.62, 0.45, { rough: 0.15 });
  h.gem(0x102022, 0, -0.32, 0.38, 0.2, 0.36, 0.14);
  eyes(h, 0xeaffd0, 0.19, 0.1, 0.42, 0.1, -0.5);
  for (const x of [-1, 1]) for (const n of [0, 1]) {
    const a = c.joint(x * 0.72, 0.95 - n * 0.55, 0, 'arm', x, [-0.7 - n * 0.3, 0, x * (0.55 + n * 0.25)]);
    a.limb(mist, [0, 0, 0], [0, -1.0, 0], 0.2, 0.12);
    const f = a.joint(0, -1.0, 0, 'fore', x, [-0.6, 0, 0]);
    f.limb(mist, [0, 0, 0], [0, -0.95, 0], 0.13, 0.08);
    claws(f, 0xd6fff2, [0, -0.9, 0], 3, 0.6, 0.06, 0.5);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 2 * Math.PI, m = c.joint(Math.sin(a) * 0.55, 0.1, Math.cos(a) * 0.45, 'cloth');
    m.group.rotation.y = a;
    m.sheet(i % 2 ? mist : deep, 0, 0, 0, 0.6, 0.9, 1.9, { torn: 0.5, lean: 0.2 });
  }
  k.height = 4.6; k.rim = 0xb8fff0; k.rimPower = 0.9;
};

// ------------------------------------------------------------------- 3
/** Gharalis the Abyssal: a crocolisk god, dead for a while, with a ghost inside. */
export const gharalis: Sculpt = (k) => {
  const hide = 0x55664a, dark = 0x36432f, rot = 0x7a6d45, belly = 0x8d8a63, soul = 0xb07dff;
  const b = beast(k, hide, { len: 4.6, leg: 1.05, girth: 1.35, paw: 0x2b2a20, thick: 1.35, belly, headAt: [0, 0.35, 1.7] });
  const { head, jaw, chest, rump } = b;
  head.ball(hide, 0, 0.12, 0.1, 0.92, 0.55, 0.85, { rough: 0.08 });
  head.limb(hide, [0, 0.08, 0.5], [0, -0.04, 3.1], 0.72, 0.4, { sides: 8, rough: 0.06 });
  head.ball(hide, 0, 0.12, 3.05, 0.42, 0.28, 0.32);
  for (const x of [-1, 1]) {
    head.ball(dark, x * 0.55, 0.5, 0.35, 0.3, 0.3, 0.34);
    head.gem(soul, x * 0.68, 0.52, 0.55, 0.14, 0.17, 0.14, { glow: true });
    head.gem(dark, x * 0.17, 0.36, 3.1, 0.1, 0.1, 0.13);
    for (let i = 0; i < 8; i++) {
      const z = 0.75 + i * 0.32, w = 0.62 - i * 0.034;
      head.limb(BONE, [x * w, -0.12, z], [x * (w + 0.04), -0.5 - 0.14 * (i % 2), z + 0.03], 0.085, 0, { sides: 4 });
      jaw.limb(BONE, [x * (w - 0.08), -0.05, z - 0.02], [x * (w - 0.02), 0.34 + 0.12 * ((i + 1) % 2), z + 0.05], 0.075, 0, { sides: 4 });
    }
  }
  jaw.limb(belly, [0, -0.3, 0.1], [0, -0.24, 2.8], 0.55, 0.32, { sides: 8, rough: 0.06 });
  jaw.ball(0x6e2f33, 0, -0.1, 1.3, 0.34, 0.09, 1.1);
  // Rows of plates down the back.
  for (let i = 0; i < 9; i++) for (const x of [-1, 0, 1]) {
    const z = 2.3 - i * 0.62, y = 2.42 - Math.abs(x) * 0.22 + (i < 3 ? 0.1 : 0);
    k.body.gem(i % 2 ? dark : 0x465437, x * 0.52, y, z, 0.24, 0.34 - Math.abs(x) * 0.08, 0.32, { rot: [-0.2, 0, -x * 0.3] });
  }
  // The flank that rotted away, ribs and all.
  k.body.ball(0x2a1f2e, 0.9, 1.75, -0.35, 0.5, 0.72, 1.15);
  for (let i = 0; i < 5; i++) {
    const z = 0.55 - i * 0.44;
    k.body.horn(BONE, [[0.55, 2.35, z], [1.32, 2.15, z - 0.04], [1.46, 1.6, z - 0.06], [1.1, 1.08, z]], 0.085, 0.05);
  }
  for (const [x, y, z] of [[1.05, 1.8, -0.2], [0.95, 1.55, -0.75], [1.0, 2.0, 0.25]] as const) k.body.ball(soul, x, y, z, 0.2, 0.2, 0.26, { glow: true });
  chest.ball(rot, -0.85, 0.55, 0.1, 0.55, 0.5, 0.65, { rough: 0.25 });
  rump.ball(rot, 0.4, 0.75, 0.2, 0.55, 0.4, 0.6, { rough: 0.25 });
  tail(rump, hide, [0, 0.05, -0.6], 7, 0.82, 0.98, 0.16, (j, i, r) => {
    j.gem(dark, 0, r * 0.95, -0.35, 0.1, 0.42 - i * 0.025, 0.36);
    if (i > 2 && i % 2) j.ball(BONE, 0, 0, -0.75, r * 0.95, r * 0.9, 0.1);
  });
  for (let i = 0; i < 5; i++) k.body.horn(0x3f6b46, [[-0.7 + 0.3 * i, 2.3, -1.2 + 0.7 * i], [-1.2 + 0.3 * i, 1.9, -1.2 + 0.7 * i], [-1.55 + 0.25 * i, 1.1, -1.1 + 0.7 * i]], 0.09, 0.02, { sides: 4 });
  k.height = 3.9; k.rim = 0x9fb67e; k.stride = 1.5;
};


// ------------------------------------------------------------------- 4
/** Kathris the Haunted: a drowned mourner in a torn gown. */
export const kathris: Sculpt = (k) => {
  const veil = 0xbfe9ea, gown = 0x6fa7b8, deep = 0x3a5a78;
  k.ghost = { color: 0x7fdcf0, opacity: 0.8 };
  k.hover = 0.55;
  const m = humanoid(k, 6.6, veil, { bulk: 0.8, legs: false, top: gown, pants: gown });
  const s = 6.6 / 7, { head, chest, hips } = m;
  head.gem(0x0c1a26, 0, -0.16 * s, 0.4 * s, 0.13 * s, 0.24 * s, 0.1 * s);
  eyes(head, 0xf4ffff, 0.17 * s, 0.2 * s, 0.4 * s, 0.09 * s, -0.4);
  for (const x of [-1, 1]) head.gem(0x0c1a26, x * 0.17 * s, 0.18 * s, 0.38 * s, 0.13 * s, 0.13 * s, 0.05 * s);
  // Hair adrift, as if under water.
  for (let i = 0; i < 15; i++) {
    const a = Math.PI * (0.45 + (i / 14) * 1.1), h = head.joint(Math.sin(a) * 0.3 * s, 0.45 * s, Math.cos(a) * 0.3 * s, 'cloth');
    const len = (1.7 + 0.8 * Math.abs(Math.sin(i * 2.3))) * s, ox = Math.sin(a), oz = Math.cos(a);
    h.horn(i % 3 ? 0xd9f7f4 : 0x9fd3dd, [[0, 0, 0], [ox * 0.45 * s, 0.32 * s, oz * 0.5 * s], [ox * 0.95 * s, -0.3 * len, oz * 0.9 * s - 0.2], [ox * 0.8 * s, -len, oz * 0.95 * s - 0.35 - 0.2 * (i % 2)]], 0.11 * s, 0.02, { sides: 4 });
  }
  skirt(hips, gown, deep, 0.3 * s, 0.55 * s, 1.35 * s, 3.5 * s, 9, 0.32);
  skirt(hips, 0x9fd0d8, 0x567e96, 0.35 * s, 0.6 * s, 1.05 * s, 1.8 * s, 7, 0.4);
  for (const x of [-1, 1]) {
    const cape = chest.joint(x * 0.55 * s, 1.75 * s, -0.4 * s, 'cloth', 0, [0.3, 0, x * 0.1]);
    cape.sheet(deep, 0, 0, 0, 1.0 * s, 1.5 * s, 4.2 * s, { torn: 0.35, lean: -0.5 });
    chest.gem(0xcfeff0, x * 0.95 * s, 1.72 * s, 0, 0.36 * s, 0.24 * s, 0.32 * s);
  }
  chest.gem(0xff6fb0, 0, 1.25 * s, 0.6 * s, 0.13 * s, 0.2 * s, 0.1 * s, { glow: true });
  for (let i = 0; i < 2; i++) {
    claws(m.fores[i], 0xe9ffff, m.hand, 5, 0.95 * s, 0.07 * s, 0.5);
    const f = m.fores[i].joint(0, -0.5 * s, -0.15 * s, 'cloth');
    f.sheet(gown, 0, 0, 0, 0.55 * s, 0.95 * s, 1.7 * s, { torn: 0.4 });
    // A drowned chain on each wrist.
    for (let c = 0; c < 6; c++) m.fores[i].add(new T.TorusGeometry(0.13 * s, 0.035 * s, 4, 8).rotateY(c % 2 ? Math.PI / 2 : 0).translate(0, (-1.25 - 0.2 * c) * s, -0.2 * s), 0x5d7582);
  }
  k.height = 7.2; k.rim = 0xd9ffff; k.rimPower = 1;
};
/** Fragmented Soul: a ghost copy of a raider. */
export const soul: Sculpt = (k) => {
  k.ghost = { color: 0x8fb6ff, opacity: 0.6 };
  k.hover = 0.2;
  const m = humanoid(k, 2.4, 0xbcd4ff, { bulk: 1.05, top: 0x8fa9e6, pants: 0x6f86c9 });
  const s = 2.4 / 7;
  eyes(m.head, 0xffffff, 0.17 * s, 0.2 * s, 0.42 * s, 0.1 * s);
  for (const x of [-1, 1]) m.chest.ball(0xa9c2f5, x * 1.1 * s, 1.75 * s, 0, 0.55 * s, 0.36 * s, 0.52 * s);
  skirt(m.hips, 0x9db8f2, 0x6f86c9, 0.2 * s, 0.7 * s, 1.1 * s, 2.3 * s, 6, 0.4);
  const cape = m.chest.joint(0, 1.7 * s, -0.55 * s, 'cloth', 0, [0.2, 0, 0]);
  cape.sheet(0x7f98dc, 0, 0, 0, 1.6 * s, 2.3 * s, 4 * s, { torn: 0.4 });
  k.rim = 0xe6f0ff; k.rimPower = 0.9;
};

// ------------------------------------------------------------------- 5
/** Ancient of Decay: a tree that never fell, eaten by what grows on it. */
export const ancient: Sculpt = (k) => {
  const wood = 0x5a4a3a, dead = 0x3c3129, fungus = 0xd98a3d, pale = 0xe6cf9a, spore = 0xffc65c;
  const trunk = k.body.joint(0, 2.7, 0, 'chest', 0, [0.06, 0, 0]);
  trunk.limb(wood, [0, -0.7, 0], [0.1, 2.0, 0], 1.35, 1.15, { rough: 0.13, sides: 10 });
  trunk.limb(wood, [0.1, 1.9, 0], [-0.1, 4.1, -0.15], 1.18, 0.72, { rough: 0.15, sides: 9 });
  trunk.around(10, 1.22, (x, z, _a, i) => trunk.horn(i % 2 ? dead : wood, [[x * 1.05, -0.8, z * 1.05], [x * 1.0, 0.7, z * 1.0], [x * 0.86, 2.2 + 0.4 * (i % 3), z * 0.86]], 0.2, 0.05, { sides: 4 }));
  // The face the rot left.
  trunk.gem(0x120c08, 0, 1.0, 1.08, 0.48, 0.62, 0.3);
  for (let i = 0; i < 6; i++) trunk.limb(dead, [-0.4 + 0.16 * i, i % 2 ? 1.45 : 0.55, 1.2], [-0.38 + 0.155 * i, i % 2 ? 1.02 : 0.98, 1.3], 0.085, 0, { sides: 4 });
  for (const x of [-1, 1]) {
    trunk.gem(0x120c08, x * 0.44, 1.95, 1.0, 0.3, 0.24, 0.24, { rot: [0, 0, x * 0.35] });
    trunk.gem(spore, x * 0.44, 1.93, 1.14, 0.14, 0.12, 0.1, { glow: true });
    trunk.horn(wood, [[x * 0.12, 2.12, 1.12], [x * 0.5, 2.36, 1.14], [x * 0.92, 2.42, 0.86]], 0.17, 0.07);
  }
  trunk.horn(wood, [[0, 1.85, 1.1], [0, 1.6, 1.45], [0.05, 1.42, 1.7]], 0.19, 0.08);
  // Dead crown.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * Math.PI, r = 0.5, x = Math.sin(a), z = Math.cos(a), up = 1.6 + 0.8 * Math.abs(Math.sin(i * 1.9));
    trunk.horn(i % 2 ? wood : dead, [[x * r, 3.8, z * r - 0.15], [x * 1.3, 4.5, z * 1.3 - 0.2], [x * 1.9, 4.6 + up * 0.6, z * 1.9 - 0.3], [x * 2.5, 4.7 + up, z * 2.3 - 0.4]], 0.27, 0.04);
    trunk.horn(dead, [[x * 1.5, 4.7, z * 1.5 - 0.2], [x * 2.2, 4.75, z * 1.7], [x * 2.7, 5.2, z * 1.6]], 0.12, 0.02, { sides: 4 });
    if (i % 2 === 0) for (const n of [0, 1, 2]) trunk.gem(n % 2 ? 0x8a5a2c : 0x6e4a26, x * (2.0 + 0.25 * n), 4.7 + up * (0.55 + 0.15 * n), z * (1.9 + 0.2 * n) - 0.2, 0.2, 0.28, 0.07, { rot: [n, a, 0.6] });
  }
  // Shelves of fungus and glowing puffballs.
  for (let i = 0; i < 13; i++) {
    const a = 0.75 + i * 1.13, y = -0.3 + (i % 7) * 0.58, r = 1.18 - y * 0.08;
    trunk.ball(i % 3 ? fungus : pale, Math.sin(a) * r, y, Math.cos(a) * r, 0.52 - 0.03 * (i % 4), 0.12, 0.44, { rot: [0.1, a, 0] });
    if (i % 3 === 0) trunk.ball(spore, Math.sin(a + 0.35) * r, y + 0.42, Math.cos(a + 0.35) * r, 0.19, 0.19, 0.19, { glow: true });
  }
  shroom(trunk, [-0.55, 3.9, 0.1], 1.0, fungus, false, [0.1, 0, 0.3]);
  shroom(trunk, [0.5, 3.85, -0.3], 1.3, 0xc46a2c, false, [-0.1, 0, -0.25]);
  shroom(trunk, [0.05, 4.0, 0.35], 0.65, spore, true, [0.25, 0, 0]);
  for (const x of [-1, 1]) {
    const arm = trunk.joint(x * 1.05, 2.75, 0, 'arm', x, [-0.2, 0, x * 0.5]);
    arm.ball(wood, 0, 0, 0, 0.7, 0.66, 0.66, { rough: 0.2 });
    arm.limb(wood, [0, 0, 0], [0, -2.0, 0], 0.48, 0.36, { rough: 0.16 });
    arm.ball(fungus, x * 0.35, -0.7, 0.1, 0.4, 0.1, 0.36);
    arm.horn(dead, [[0, -0.3, -0.3], [x * 0.5, 0.35, -0.6], [x * 0.7, 1.1, -0.7]], 0.16, 0.03, { sides: 4 });
    const fore = arm.joint(0, -2.0, 0, 'fore', x, [-0.5, 0, -x * 0.35]);
    fore.limb(wood, [0, 0.1, 0], [0, -1.75, 0], 0.38, 0.46, { rough: 0.18 });
    for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.5; fore.horn(dead, [[a * 0.3, -1.65, 0.05], [a * 0.65, -2.25, 0.16], [a * 0.8, -2.8, 0.5]], 0.15, 0.03, { sides: 4 }); }
    const moss = fore.joint(0, -0.6, 0, 'cloth');
    moss.sheet(0x6c7040, 0, 0, 0, 0.9, 1.1, 1.7, { torn: 0.5 });
    const leg = k.body.joint(x * 0.8, 2.15, 0, 'leg', x, [0, 0, x * 0.12]);
    leg.limb(wood, [0, 0.3, 0], [x * 0.12, -1.7, 0], 0.72, 0.62, { rough: 0.15, sides: 8 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI; leg.horn(dead, [[x * 0.12, -1.35, 0], [x * 0.12 + Math.sin(a) * 0.7, -1.85, Math.cos(a) * 0.7], [x * 0.12 + Math.sin(a) * 1.35, -2.1, Math.cos(a) * 1.35]], 0.25, 0.03, { sides: 4 }); }
    leg.ball(pale, x * 0.6, -0.7, 0.35, 0.35, 0.1, 0.32);
  }
  k.height = 9.4; k.rim = 0xe0b070; k.rimPower = 0.4; k.stride = 1.6;
};
/** A fungus about to burst. */
export const fungus: Sculpt = (k) => {
  const b = k.body.joint(0, 0, 0, 'chest');
  shroom(b, [0, 0, 0], 1.15, 0x9c6a38);
  shroom(b, [0.5, 0, 0.25], 0.65, 0xb98246, false, [0, 0, -0.25]);
  shroom(b, [-0.45, 0, 0.3], 0.55, 0xffc65c, true, [0.2, 0, 0.3]);
  k.height = 1.5; k.rim = 0xffd98a;
};

// ------------------------------------------------------------------- 6
/** Vaelorian: a demon hunter of a war long over. */
export const vaelorian: Sculpt = (k) => {
  const skin = 0x8a78a8, cloth = 0x3a2a52, fel = 0x9dff3c;
  const m = humanoid(k, 6.1, skin, { bulk: 1.02, top: skin, pants: cloth, boots: 0x2a2030, hunch: 0.16 });
  const s = 6.1 / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  head.box(0x5a1f2c, 0, 0.22 * s, 0.1 * s, 0.86 * s, 0.16 * s, 0.8 * s);
  eyes(head, fel, 0.17 * s, 0.22 * s, 0.5 * s, 0.05 * s, 0.1);
  for (const x of [-1, 1]) head.horn(0x2e2430, [[x * 0.25 * s, 0.5 * s, 0.12 * s], [x * 0.62 * s, 0.85 * s, -0.05 * s], [x * 0.75 * s, 1.4 * s, -0.4 * s], [x * 0.5 * s, 1.75 * s, -0.75 * s]], 0.14 * s, 0.02);
  for (let i = 0; i < 7; i++) {
    const h = head.joint((-0.3 + 0.1 * i) * s, 0.45 * s, -0.32 * s, 'cloth');
    h.horn(0x1f1a30, [[0, 0, 0], [0, -0.3 * s, -0.4 * s], [(-0.2 + 0.07 * i) * s, -1.6 * s, -0.5 * s]], 0.13 * s, 0.03, { sides: 4 });
  }
  for (const [x, y, r] of [[-0.45, 1.5, 0.7], [0.45, 1.5, -0.7], [-0.3, 0.9, -0.5], [0.3, 0.9, 0.5], [0, 0.55, 0]] as const) chest.gem(fel, x * s, y * s, 0.6 * s, 0.045 * s, 0.32 * s, 0.05 * s, { glow: true, rot: [0, 0, r] });
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) chest.limb(0x2e2430, [x * (0.9 + 0.18 * i) * s, 1.8 * s, 0], [x * (1.15 + 0.35 * i) * s, (2.5 - 0.22 * i) * s, -0.15 * s], 0.14 * s, 0, { sides: 5 });
  skirt(hips, cloth, 0x5a3f7a, 0.2 * s, 0.6 * s, 0.85 * s, 1.7 * s, 6, 0.35);
  hips.box(0xb08a3e, 0, 0.22 * s, 0, 1.4 * s, 0.2 * s, 1.05 * s);
  for (let i = 0; i < 2; i++) {
    const g = m.fores[i].joint(m.hand[0], m.hand[1], m.hand[2] + 0.1 * s, undefined, 0, [0.35, 0, 0]);
    // A warglaive: two crescents and a grip.
    for (const y of [-1, 1]) {
      g.horn(STEEL, [[0, y * 0.18 * s, 0.05 * s], [0, y * 0.75 * s, 0.32 * s], [0, y * 1.35 * s, 0.18 * s], [0, y * 1.75 * s, -0.4 * s]], 0.19 * s, 0.02, { sides: 4 });
      g.horn(fel, [[0, y * 0.35 * s, 0.26 * s], [0, y * 0.85 * s, 0.5 * s], [0, y * 1.4 * s, 0.3 * s], [0, y * 1.72 * s, -0.3 * s]], 0.05 * s, 0.01, { sides: 4, glow: true });
    }
    g.limb(0x5a3a22, [0, -0.25 * s, 0], [0, 0.25 * s, 0], 0.09 * s, 0.09 * s);
    m.fores[i].limb(0x4a3a5e, [0, -0.35 * s, 0], [0, -1.15 * s, 0], 0.3 * s, 0.26 * s);
  }
  timeLost(k, 6.6);
};
/** Bronze sand that still turns around the battalion. */
function timeLost(k: Kit, height: number): void {
  const ring = k.body.joint(0, 0.35, 0, 'spin', 1);
  ring.around(16, 1.75, (x, z, a, i) => ring.gem(0xffc861, x, 0.12 * (i % 3), z, 0.07, 0.07 + 0.05 * (i % 2), 0.16, { glow: true, rot: [0, a + 1.57, 0] }));
  k.height = height; k.rim = 0xffcf70; k.rimPower = 0.75;
}
/** Vaelorian in Metamorphosis: wings, horns and twice the shoulders. */
export const vaelorianDemon: Sculpt = (k) => {
  const skin = 0x3a2b4c, fel = 0x9dff3c;
  const m = humanoid(k, 8.2, skin, { bulk: 1.35, top: skin, pants: 0x241a30, boots: 0x1c1524, hunch: 0.26, headSize: 0.9 });
  const s = 8.2 / 7;
  eyes(m.head, fel, 0.17 * s, 0.2 * s, 0.4 * s, 0.09 * s);
  for (const x of [-1, 1]) {
    m.head.horn(0x15101c, [[x * 0.25 * s, 0.45 * s, 0], [x * 0.85 * s, 0.7 * s, 0], [x * 1.05 * s, 1.4 * s, 0.25 * s], [x * 0.75 * s, 1.95 * s, 0.6 * s]], 0.2 * s, 0.02);
    const w = m.chest.joint(x * 0.45 * s, 1.6 * s, -0.55 * s, 'wing', x, [0.1, x * 0.4, x * 0.1]);
    w.horn(skin, [[0, 0, 0], [x * 0.9 * s, 1.25 * s, -0.5 * s], [x * 2.0 * s, 1.7 * s, -0.6 * s]], 0.17 * s, 0.09 * s);
    for (let i = 0; i < 4; i++) {
      const a = 0.25 + i * 0.42, ex = 2.0 + Math.cos(a) * 1.9, ey = 1.7 - Math.sin(a) * 2.9;
      w.horn(skin, [[x * 2.0 * s, 1.7 * s, -0.6 * s], [x * (2.0 + ex) / 2 * s, (1.85 + ey) / 2 * s, -0.75 * s], [x * ex * s, ey * s, -0.55 * s]], 0.09 * s, 0.02, { sides: 4 });
      const b = 0.25 + (i + 1) * 0.42, fx = i === 3 ? 0.1 : 2.0 + Math.cos(b) * 1.9, fy = i === 3 ? -0.9 : 1.7 - Math.sin(b) * 2.9;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([x * 2.0 * s, 1.7 * s, -0.62 * s, x * ex * s, ey * s, -0.57 * s, x * ((ex + fx) / 2 - 0.15) * s, ((ey + fy) / 2 + 0.3) * s, -0.62 * s,
        x * 2.0 * s, 1.7 * s, -0.62 * s, x * ((ex + fx) / 2 - 0.15) * s, ((ey + fy) / 2 + 0.3) * s, -0.62 * s, x * fx * s, fy * s, -0.57 * s], 3));
      w.add(g, 0x5a2f6e);
    }
  }
  for (const [x, y, r] of [[-0.55, 1.5, 0.7], [0.55, 1.5, -0.7], [0, 0.8, 0]] as const) m.chest.gem(fel, x * s, y * s, 0.88 * s, 0.07 * s, 0.42 * s, 0.07 * s, { glow: true, rot: [0, 0, r] });
  for (let i = 0; i < 2; i++) claws(m.fores[i], fel, m.hand, 4, 1.1 * s, 0.1 * s, 0.45);
  skirt(m.hips, 0x2c2140, 0x5a3f7a, 0.2 * s, 0.75 * s, 1.0 * s, 1.5 * s, 7, 0.4);
  timeLost(k, 9);
};
/** Basaltus the Colossus: stones that agreed to be a giant. */
export const basaltus: Sculpt = (k) => {
  const rock = 0x6b6f7c, dark = 0x43464f, moss = 0x5a7240, core = 0xffb347;
  const chest = k.body.joint(0, 4.2, 0, 'chest', 0, [0.14, 0, 0]);
  const stoneAt = (j: Joint, x: number, y: number, z: number, w: number, h: number, d: number, c = rock) => j.add(new T.DodecahedronGeometry(1, 0).scale(w, h, d).rotateY(x * 2 + y).translate(x, y, z), c, { rough: 0.16 });
  stoneAt(chest, 0, 1.1, 0, 2.05, 1.45, 1.35);
  stoneAt(chest, 0, -0.35, 0.05, 1.3, 0.95, 1.0, dark);
  for (const x of [-1, 1]) stoneAt(chest, x * 0.8, 1.45, 0.75, 0.85, 0.75, 0.6);
  for (const [x, y, r, l] of [[-0.05, 1.3, 0.25, 0.7], [0.5, 0.75, -0.9, 0.5], [-0.55, 0.7, 0.9, 0.55], [0.1, 0.1, 0.2, 0.45]] as const) chest.gem(core, x, y, 1.3, 0.08, l, 0.09, { glow: true, rot: [0, 0, r] });
  const head = chest.joint(0, 2.55, 0.65, 'head', 0, [-0.1, 0, 0]);
  stoneAt(head, 0, 0.1, 0, 0.72, 0.62, 0.66);
  stoneAt(head, 0, -0.32, 0.22, 0.6, 0.34, 0.52, dark);
  head.gem(dark, 0, 0.36, 0.52, 0.66, 0.14, 0.2);
  eyes(head, core, 0.25, 0.15, 0.62, 0.1);
  chest.ball(moss, -0.6, 2.35, -0.35, 1.2, 0.35, 0.8, { rough: 0.35 });
  for (let i = 0; i < 6; i++) chest.gem(i % 2 ? dark : rock, -1.1 + i * 0.45, 2.35 + 0.3 * (i % 2), -0.95, 0.3, 0.85, 0.3, { rot: [-0.35, 0, 0.3 - 0.12 * i] });
  for (const x of [-1, 1]) {
    const arm = chest.joint(x * 2.15, 1.75, 0, 'arm', x, [0, 0, x * 0.16]);
    stoneAt(arm, 0, 0.15, 0, 1.05, 0.95, 0.95);
    if (x > 0) arm.ball(moss, 0, 0.95, 0, 0.75, 0.25, 0.65, { rough: 0.35 });
    stoneAt(arm, 0, -1.15, 0, 0.62, 0.85, 0.62, dark);
    const fore = arm.joint(0, -1.95, 0, 'fore', x, [-0.35, 0, 0]);
    fore.ball(core, 0, 0.1, 0, 0.32, 0.32, 0.32, { glow: true });
    stoneAt(fore, 0, -0.85, 0, 0.82, 1.05, 0.8);
    stoneAt(fore, 0, -2.0, 0.1, 0.95, 0.75, 0.9);
    for (const i of [-1, 0, 1]) stoneAt(fore, i * 0.5, -2.55, 0.35, 0.3, 0.36, 0.32, dark);
    const leg = k.body.joint(x * 0.95, 3.3, 0, 'leg', x);
    stoneAt(leg, 0, -0.4, 0, 0.82, 1.0, 0.8, dark);
    const shin = leg.joint(0, -1.45, 0, 'shin', x);
    shin.ball(core, 0, 0.05, 0.1, 0.26, 0.26, 0.26, { glow: true });
    stoneAt(shin, 0, -0.75, 0, 0.88, 0.95, 0.88);
    stoneAt(shin, 0, -1.55, 0.3, 0.9, 0.38, 1.15, dark);
  }
  stoneAt(k.body, 0, 3.5, 0, 1.15, 0.65, 0.95);
  timeLost(k, 8.4);
  k.stride = 2;
};
/** Astraea: an arcane caster and the prism she hides in. */
export const astraea: Sculpt = (k) => {
  const skin = 0xa9a3d6, robe = 0x2f4f9e, trim = 0xf0cf72, arcane = 0xc88bff;
  k.hover = 0.25;
  const m = humanoid(k, 6, skin, { bulk: 0.8, legs: false, top: robe, pants: robe });
  const s = 6 / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  eyes(head, 0xf3e0ff, 0.16 * s, 0.2 * s, 0.41 * s, 0.065 * s, 0.15);
  for (let i = 0; i < 9; i++) {
    const h = head.joint((-0.34 + 0.085 * i) * s, 0.5 * s, -0.22 * s, 'cloth'), x = -0.34 + 0.085 * i;
    h.horn(i % 2 ? 0xe6ecff : 0xbcc8f2, [[0, 0, 0], [x * 0.7 * s, -0.4 * s, -0.42 * s], [x * 1.1 * s, -2.0 * s, -0.45 * s]], 0.14 * s, 0.03, { sides: 4 });
  }
  head.ball(0xdfe6ff, 0, 0.42 * s, -0.08 * s, 0.44 * s, 0.32 * s, 0.44 * s);
  for (const x of [-1, 0, 1]) head.gem(trim, x * 0.22 * s, (0.72 - 0.12 * Math.abs(x)) * s, 0.24 * s, 0.07 * s, 0.3 * s, 0.06 * s, { rot: [0, 0, -x * 0.35] });
  head.gem(arcane, 0, 0.52 * s, 0.38 * s, 0.09 * s, 0.13 * s, 0.07 * s, { glow: true });
  skirt(hips, robe, 0x5b46b0, 0.3 * s, 0.55 * s, 1.35 * s, 3.55 * s, 10, 0.06);
  hips.box(trim, 0, 0.32 * s, 0, 1.1 * s, 0.16 * s, 0.85 * s);
  for (const x of [-1, 1]) {
    chest.ball(trim, x * 0.98 * s, 1.75 * s, 0, 0.42 * s, 0.24 * s, 0.38 * s);
    chest.gem(robe, x * 1.2 * s, 2.0 * s, 0, 0.16 * s, 0.5 * s, 0.3 * s, { rot: [0, 0, -x * 0.7] });
    const sash = hips.joint(x * 0.22 * s, 0.25 * s, 0.62 * s, 'cloth', 0, [-0.22, 0, 0]);
    sash.sheet(trim, 0, 0, 0, 0.22 * s, 0.3 * s, 2.6 * s);
  }
  for (const f of m.fores) {
    const sl = f.joint(0, -0.45 * s, -0.05 * s, 'cloth');
    sl.sheet(robe, 0, 0, -0.12 * s, 0.6 * s, 1.0 * s, 1.35 * s);
    f.ball(arcane, m.hand[0], m.hand[1] - 0.2 * s, m.hand[2] + 0.12 * s, 0.17 * s, 0.17 * s, 0.17 * s, { glow: true });
  }
  // Six prisms adrift around her.
  const orbit = k.body.joint(0, 3.6, 0, 'spin', 1);
  orbit.around(6, 1.95, (x, z, _a, i) => {
    const p = orbit.joint(x, 0.7 * Math.sin(i * 2.1), z, 'bob', i % 2 ? 1 : -1);
    p.gem([0xff8bd0, 0x8bd8ff, 0xc88bff][i % 3], 0, 0, 0, 0.17, 0.42, 0.17, { glow: true });
  });
  timeLost(k, 6.6);
};
/** A soldier of the battalion or a druid's huntress: night elf in light armor. */
export const nightElf = (o: { cloth: number; armor: number; hair: number; weapon: 'bow' | 'glaive' | 'staff'; h?: number }): Sculpt => (k) => {
  const h = o.h ?? 2.6, s = h / 7, skin = 0x9a86bd;
  const m = humanoid(k, h, skin, { bulk: 0.88, top: o.armor, pants: o.cloth, boots: 0x3a3048 });
  ears(m.head, skin, s);
  eyes(m.head, 0xe9f3ff, 0.16 * s, 0.2 * s, 0.42 * s, 0.075 * s);
  m.head.ball(o.hair, 0, 0.36 * s, -0.12 * s, 0.48 * s, 0.42 * s, 0.48 * s);
  for (let i = 0; i < 5; i++) m.head.horn(o.hair, [[(-0.24 + 0.12 * i) * s, 0.3 * s, -0.4 * s], [(-0.3 + 0.15 * i) * s, -0.5 * s, -0.62 * s], [(-0.26 + 0.13 * i) * s, -1.5 * s, -0.55 * s]], 0.15 * s, 0.03 * s, { sides: 4 });
  for (const x of [-1, 1]) m.chest.ball(0xb8c4d6, x * 1.0 * s, 1.72 * s, 0, 0.45 * s, 0.3 * s, 0.42 * s);
  skirt(m.hips, o.cloth, o.armor, 0.2 * s, 0.62 * s, 0.85 * s, 1.5 * s, 6, 0.12);
  const cape = m.chest.joint(0, 1.75 * s, -0.5 * s, 'cloth', 0, [0.18, 0, 0]);
  cape.sheet(o.cloth, 0, 0, 0, 1.5 * s, 2.1 * s, 3.9 * s, { torn: 0.12 });
  if (o.weapon === 'bow') bow(m.fores[1], 0x8a6a3a, 0xf3f0dc, m.hand, 2.1 * s);
  else if (o.weapon === 'staff') {
    const g = m.fores[0].joint(...m.hand, undefined, 0, [0.42, 0, 0]);
    g.limb(BARK, [0, -2.4 * s, 0], [0, 2.4 * s, 0], 0.1 * s, 0.08 * s);
    g.gem(0x8fe6ff, 0, 2.75 * s, 0, 0.24 * s, 0.4 * s, 0.24 * s, { glow: true });
  } else {
    const g = m.fores[0].joint(...m.hand, undefined, 0, [0.5, 0, 0]);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * Math.PI; g.horn(STEEL, [[0, 0, 0], [0, Math.cos(a) * 0.7 * s, Math.sin(a) * 0.7 * s], [0, Math.cos(a + 0.7) * 1.3 * s, Math.sin(a + 0.7) * 1.3 * s]], 0.2 * s, 0.02, { sides: 4 }); }
  }
  k.rim = 0xbfd0ff;
};
/** One of the raid. Small and quiet, so it does not compete with what you must see. */
export const raider = (cloth: number, metal: number, hair: number, weapon: 'staff' | 'blade' | 'bow'): Sculpt => (k) => {
  const h = 1.9, s = h / 7, skin = 0xb98d6c;
  const m = humanoid(k, h, skin, { bulk: 1.02, top: cloth, pants: weapon === 'staff' ? cloth : 0x3a342e, boots: 0x3a2c22, legs: weapon !== 'staff' });
  m.head.ball(hair, 0, 0.34 * s, -0.12 * s, 0.5 * s, 0.44 * s, 0.5 * s);
  for (const x of [-1, 1]) m.chest.ball(metal, x * 1.08 * s, 1.72 * s, 0, 0.56 * s, 0.38 * s, 0.52 * s);
  if (weapon === 'staff') skirt(m.hips, cloth, cloth, 0.3 * s, 0.66 * s, 1.1 * s, 3.4 * s, 6, 0.06);
  const g = m.fores[0].joint(...m.hand, undefined, 0, [weapon === 'blade' ? 1.25 : 0.42, 0, 0]);
  if (weapon === 'staff') { g.limb(BARK, [0, -2.2 * s, 0], [0, 2.4 * s, 0], 0.1 * s, 0.08 * s, { sides: 5 }); g.gem(metal, 0, 2.7 * s, 0, 0.22 * s, 0.36 * s, 0.22 * s, { glow: true }); }
  else if (weapon === 'blade') { g.limb(BARK, [0, -0.3 * s, 0], [0, 0.3 * s, 0], 0.1 * s, 0.1 * s, { sides: 5 }); g.gem(STEEL, 0, 1.6 * s, 0, 0.17 * s, 1.5 * s, 0.07 * s); g.box(metal, 0, 0.32 * s, 0, 0.7 * s, 0.12 * s, 0.16 * s); }
  else bow(m.fores[1], BARK, 0xe9e2d0, m.hand, 1.9 * s);
  k.rim = metal; k.rimPower = 0.25;
};
