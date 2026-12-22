// The upper half of Hyjal Summit, sculpted in code: from the moonlit archer to
// the Wild King and the beasts he turns into.
import * as T from 'three';
import { antler, beast, claws, eyes, humanoid, tail, type Joint, type Kit, type P3, type Sculpt } from './sculpt';
import { bow, ears, hood, plumes, skirt, vine } from './hyjal-bosses';

const BONE = 0xd9c9a0, STEEL = 0x9aa7b5, BARK = 0x5d4630, LEAF = 0x5f8a34;

/** A jagged spark between two points. */
function bolt(j: Joint, a: P3, b: P3, r: number, color: number, seed = 1): void {
  let from = a;
  const n = 4;
  for (let i = 1; i <= n; i++) {
    const u = i / n, w = i === n ? 0 : 0.22;
    const to: P3 = [a[0] + (b[0] - a[0]) * u + w * Math.sin(seed * 5 + i * 4), a[1] + (b[1] - a[1]) * u + w * Math.cos(seed * 7 + i * 3), a[2] + (b[2] - a[2]) * u + w * Math.sin(seed * 3 + i * 6)];
    j.limb(color, from, to, r * (1.15 - u * 0.6), r * (0.95 - u * 0.6), { glow: true, sides: 4 });
    from = to;
  }
}
/** Hooked or straight beak, opening with the jaw joint. */
function beak(head: Joint, color: number, z: number, size: number, hook = 0.5): Joint {
  head.horn(color, [[0, 0.1 * size, z], [0, 0.12 * size, z + 0.55 * size], [0, -0.05 * size, z + 1.0 * size], [0, -hook * size, z + 1.1 * size]], 0.3 * size, 0.02, { sides: 6 });
  const jaw = head.joint(0, -0.12 * size, z, 'jaw');
  jaw.horn(color, [[0, 0, 0], [0, -0.03 * size, 0.45 * size], [0, 0.02 * size, 0.85 * size]], 0.19 * size, 0.02, { sides: 5 });
  return jaw;
}

// ------------------------------------------------------------------- 7
/** Sylvestris Dusksong: an archer in the colors of dusk, moon at her back. */
export const sylvestris: Sculpt = (k) => {
  const skin = 0xb59ad6, cloak = 0x4b2f73, leather = 0x7a4a6a, gold = 0xe7c36a;
  const m = humanoid(k, 5.9, skin, { bulk: 0.88, top: leather, pants: 0x352448, boots: 0x5a3550 });
  const s = 5.9 / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  eyes(head, 0xfff2c4, 0.16 * s, 0.2 * s, 0.42 * s, 0.065 * s, 0.2);
  hood(head, cloak, 1.02 * s, gold);
  for (const x of [-1, 1]) head.horn(0xf0e6ff, [[x * 0.3 * s, 0.1 * s, 0.32 * s], [x * 0.4 * s, -0.5 * s, 0.42 * s], [x * 0.36 * s, -1.4 * s, 0.5 * s]], 0.11 * s, 0.03, { sides: 4 });
  for (const x of [-1, 1]) {
    chest.gem(gold, x * 1.02 * s, 1.72 * s, 0.05 * s, 0.46 * s, 0.2 * s, 0.4 * s, { rot: [0, 0, -x * 0.35] });
    chest.gem(cloak, x * 1.2 * s, 1.95 * s, 0, 0.5 * s, 0.18 * s, 0.36 * s, { rot: [0, 0, -x * 0.5] });
  }
  chest.gem(gold, 0, 1.2 * s, 0.6 * s, 0.14 * s, 0.24 * s, 0.08 * s);
  const cape = chest.joint(0, 1.8 * s, -0.5 * s, 'cloth', 0, [0.2, 0, 0]);
  cape.sheet(cloak, 0, 0, 0, 1.7 * s, 2.9 * s, 4.7 * s, { torn: 0.12, curl: 0.12 });
  cape.sheet(0x6d4aa0, 0, 0, -0.06, 1.2 * s, 2.0 * s, 3.4 * s, { torn: 0.2, curl: 0.1 });
  skirt(hips, 0x5a3b86, leather, 0.22 * s, 0.6 * s, 0.9 * s, 1.75 * s, 7, 0.14);
  hips.box(gold, 0, 0.25 * s, 0, 1.25 * s, 0.13 * s, 0.95 * s);
  // Quiver.
  chest.limb(0x4a2f22, [0.5 * s, 0.4 * s, -0.75 * s], [-0.35 * s, 2.0 * s, -0.8 * s], 0.24 * s, 0.27 * s);
  for (let i = 0; i < 5; i++) chest.limb(i % 2 ? 0xe8dcff : gold, [(-0.38 + 0.05 * i) * s, 1.9 * s, (-0.88 + 0.05 * (i % 3)) * s], [(-0.66 + 0.09 * i) * s, 2.6 * s, (-0.9 + 0.06 * (i % 3)) * s], 0.06 * s, 0.09 * s, { sides: 4 });
  bow(m.fores[1], 0xc9a24e, 0xe9d0ff, m.hand, 2.35 * s, true);
  m.fores[0].limb(leather, [0, -0.35 * s, 0], [0, -1.15 * s, 0], 0.27 * s, 0.23 * s);
  // The moon she fights under.
  const moon = chest.joint(0, 2.6 * s, -1.15 * s, 'bob', 0);
  moon.group.rotation.y = 0;
  moon.horn(0xfff0c0, [[0.35 * s, 1.15 * s, 0], [-0.75 * s, 0.7 * s, 0], [-0.98 * s, 0, 0], [-0.75 * s, -0.7 * s, 0], [0.35 * s, -1.15 * s, 0]], 0.03, 0.03, { glow: true, sides: 4 });
  k.height = 6.8; k.rim = 0xd9b8ff; k.rimPower = 0.65;
};
/** Stormwraith: a hippogryph of storm cloud. */
export const stormwraith: Sculpt = (k) => {
  const cloud = 0x54749c, dark = 0x2c3e63, light = 0xb9e8ff, spark = 0xfff6a8;
  const b = beast(k, cloud, { len: 2.7, leg: 1.75, girth: 0.92, headAt: [0, 1.75, 1.25] });
  const { head, chest, rump, neck } = b;
  head.ball(cloud, 0, 0.1, 0.05, 0.5, 0.5, 0.6);
  beak(head, 0xe6d9a0, 0.45, 0.62, 0.35);
  eyes(head, spark, 0.33, 0.2, 0.42, 0.1, 0.35);
  for (const x of [-1, 1]) {
    antler(head, 0xcfe4f5, x, [x * 0.2, 0.45, -0.1], 1.05, 4, 0.07);
    for (let i = 0; i < 4; i++) head.gem(i % 2 ? dark : light, x * 0.32, 0.3 - 0.12 * i, -0.35 - 0.12 * i, 0.09, 0.5, 0.14, { rot: [-1.1, 0, x * 0.3] });
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, v = i / 14;
    neck.gem(i % 2 ? dark : 0x7c9cc4, Math.sin(a) * 0.5, 0.15 + v * 1.25, 0.1 + v * 0.75 + Math.cos(a) * 0.4, 0.17, 0.46, 0.1, { rot: [0.5, a, 0] });
  }
  const wings = [-1, 1].map((x) => plumes(k, chest, [x * 0.65, 0.75, -0.2], x, [dark, 0x6e8fbc, cloud, light], 3.9, 13, 0.42));
  wings.forEach((w, i) => { const x = i ? 1 : -1; bolt(w, [x * 0.5, 0.35, 0.1], [x * 3.4, 0.1, -0.5], 0.055, spark, i + 1); });
  const fan = rump.joint(0, 0.2, -0.75, 'tail');
  for (let i = -3; i <= 3; i++) fan.gem(i % 2 ? light : dark, i * 0.26, -0.15, -1.0, 0.16, 0.06, 1.25, { rot: [0.18, i * 0.2, 0] });
  for (let i = 0; i < 4; i++) {
    const f = i < 2;
    b.shins[i].horn(0xd8cfa0, [[0, -0.62, 0.05], [0, -0.85, 0.3], [0, -0.98, 0.55]], 0.09, 0.02, { sides: 4 });
    if (f) for (const x of [-0.16, 0.16]) b.shins[i].horn(0xd8cfa0, [[x, -0.62, 0.05], [x * 1.6, -0.85, 0.28], [x * 2, -0.98, 0.5]], 0.08, 0.02, { sides: 4 });
  }
  bolt(k.body, [-0.7, 2.9, 0.9], [0.6, 2.2, -1.2], 0.06, spark, 3);
  bolt(k.body, [0.7, 2.7, 0.7], [-0.5, 1.9, -1.0], 0.05, spark, 5);
  k.height = 5.5; k.rim = 0x9fe0ff; k.rimPower = 1.1; k.stride = 1.7;
};

// ------------------------------------------------------------------- 8
/** Anara Chillwind: half full moon, half its shadow. */
export const anara: Sculpt = (k) => {
  const skin = 0xc3b8e8, day = 0xdfe9ff, night = 0x3b2766, silver = 0xb9c8e6, lunar = 0xbfe6ff, umbral = 0xb45cff;
  k.hover = 0.2;
  const m = humanoid(k, 6.2, skin, { bulk: 0.82, legs: false, top: day, pants: day });
  const s = 6.2 / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  eyes(head, 0xffffff, 0.16 * s, 0.2 * s, 0.42 * s, 0.07 * s, 0.15);
  head.ball(0xf4f7ff, 0, 0.4 * s, -0.1 * s, 0.46 * s, 0.36 * s, 0.46 * s);
  for (let i = 0; i < 11; i++) {
    const x = -0.4 + 0.08 * i, h = head.joint(x * s, 0.42 * s, -0.26 * s, 'cloth');
    h.horn(i < 5 ? 0x4a357e : 0xf4f7ff, [[0, 0, 0], [x * 0.6 * s, -0.5 * s, -0.4 * s], [x * 1.2 * s, -2.7 * s, -0.5 * s]], 0.13 * s, 0.03, { sides: 4 });
  }
  // Crescent crown.
  head.horn(silver, [[-0.5 * s, 1.35 * s, 0.1 * s], [-0.52 * s, 0.85 * s, 0.24 * s], [0, 0.55 * s, 0.4 * s], [0.52 * s, 0.85 * s, 0.24 * s], [0.5 * s, 1.35 * s, 0.1 * s]], 0.09 * s, 0.03);
  head.gem(lunar, 0, 0.62 * s, 0.46 * s, 0.1 * s, 0.15 * s, 0.07 * s, { glow: true });
  // The gown: light on her left, dark on her right.
  hips.around(12, 0.55 * s, (x, z, a) => {
    const p = hips.joint(x, 0.3 * s, z, 'cloth');
    p.group.rotation.y = a;
    p.sheet(x > 0.02 ? day : x < -0.02 ? night : 0x8c86c6, 0, 0, 0, 0.42 * s, 0.98 * s, 3.65 * s, { lean: 0.85 * s, torn: 0.08, curl: 0.03 });
  });
  hips.box(silver, 0, 0.3 * s, 0, 1.1 * s, 0.14 * s, 0.85 * s);
  chest.ball(night, -0.42 * s, 1.28 * s, 0.06 * s, 0.58 * s, 0.68 * s, 0.6 * s);
  for (const x of [-1, 1]) {
    chest.horn(silver, [[x * 0.6 * s, 1.75 * s, 0.35 * s], [x * 1.25 * s, 2.0 * s, 0.1 * s], [x * 1.65 * s, 2.55 * s, -0.25 * s]], 0.17 * s, 0.03);
    const cape = chest.joint(x * 0.55 * s, 1.8 * s, -0.45 * s, 'cloth', 0, [0.25, 0, x * 0.12]);
    cape.sheet(x > 0 ? 0xbfd2f7 : 0x4a2f86, 0, 0, 0, 1.0 * s, 1.7 * s, 4.7 * s, { torn: 0.1, lean: -0.3 });
  }
  m.fores.forEach((f, i) => {
    const c = i ? lunar : umbral, sl = f.joint(0, -0.4 * s, 0, 'cloth');
    sl.sheet(i ? day : night, 0, 0, -0.12 * s, 0.6 * s, 1.1 * s, 1.6 * s);
    f.ball(c, m.hand[0], m.hand[1] - 0.35 * s, m.hand[2] + 0.2 * s, 0.24 * s, 0.24 * s, 0.24 * s, { glow: true });
  });
  // The two moons behind her head.
  const disc = chest.joint(0, 2.55 * s, -1.0 * s, 'bob', 0);
  disc.add(new T.CircleGeometry(1.5 * s, 28, Math.PI / 2, Math.PI), umbral, { glow: true });
  disc.add(new T.CircleGeometry(1.5 * s, 28, -Math.PI / 2, Math.PI), 0xeaf6ff, { glow: true });
  disc.add(new T.CircleGeometry(1.22 * s, 28, Math.PI / 2, Math.PI).translate(0, 0, 0.02), 0x2a1650, { glow: true });
  disc.add(new T.CircleGeometry(1.22 * s, 28, -Math.PI / 2, Math.PI).translate(0, 0, 0.02), 0x9fc6ee, { glow: true });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI; disc.gem(silver, Math.sin(a) * 1.72 * s, Math.cos(a) * 1.72 * s, 0, 0.07 * s, (i % 3 ? 0.17 : 0.4) * s, 0.05 * s, { rot: [0, 0, -a] }); }
  k.height = 7.6; k.rim = 0xcfe0ff; k.rimPower = 0.6;
};

// ------------------------------------------------------------------- 9
/** Elder Minderel: an archdruid who stayed too long under the moon. */
export const minderel: Sculpt = (k) => {
  const skin = 0x8f86b8, robe = 0x2f5a5e, feather = 0x7a5a3c, moon = 0xaee4ff;
  const m = humanoid(k, 6.7, skin, { bulk: 1.05, top: robe, pants: robe, legs: false, hunch: 0.2 });
  const s = 6.7 / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  eyes(head, moon, 0.16 * s, 0.2 * s, 0.42 * s, 0.075 * s, 0.2);
  for (const x of [-1, 1]) {
    antler(head, 0xc7b48c, x, [x * 0.22 * s, 0.5 * s, -0.05 * s], 1.2 * s, 4, 0.08);
    head.horn(0xe4ecf2, [[x * 0.1 * s, 0.34 * s, 0.42 * s], [x * 0.34 * s, 0.36 * s, 0.42 * s], [x * 0.66 * s, 0.2 * s, 0.3 * s]], 0.08 * s, 0.02, { sides: 4 });
  }
  head.ball(0xdfe8ee, 0, 0.36 * s, -0.14 * s, 0.45 * s, 0.38 * s, 0.44 * s);
  const beard = head.joint(0, -0.2 * s, 0.32 * s, 'cloth', 0, [-0.15, 0, 0]);
  for (let i = 0; i < 7; i++) { const x = (-0.3 + 0.1 * i) * s; beard.horn(i % 2 ? 0xdfe8ee : 0xc2d0da, [[x, 0, 0], [x * 1.15, -0.8 * s, 0.14 * s], [x * 0.6, (-1.9 + 0.35 * Math.abs(i - 3) * 0.6) * s, 0.12 * s]], 0.14 * s, 0.02, { sides: 4 }); }
  // Feathered mantle, three rows.
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) {
    const a = Math.PI * (0.32 + (i / 12) * 1.36), r = (1.0 + 0.2 * row) * s;
    chest.gem((i + row) % 3 ? feather : 0xb08a5a, Math.sin(a) * r * 1.05, (1.85 - 0.42 * row) * s, Math.cos(a) * r * 0.75, 0.2 * s, 0.6 * s, 0.07 * s, { rot: [0.35, a, 0] });
  }
  const cape = chest.joint(0, 1.5 * s, -0.75 * s, 'cloth', 0, [0.16, 0, 0]);
  cape.sheet(0x5a4230, 0, 0, 0, 2.0 * s, 3.1 * s, 4.7 * s, { torn: 0.35, curl: 0.15 });
  skirt(hips, robe, 0x23474e, 0.3 * s, 0.66 * s, 1.3 * s, 3.55 * s, 10, 0.12);
  const front = hips.joint(0, 0.3 * s, 0.72 * s, 'cloth', 0, [-0.2, 0, 0]);
  front.sheet(0xc9b27a, 0, 0, 0, 0.5 * s, 0.7 * s, 3.1 * s, { torn: 0.1 });
  for (let i = 0; i < 4; i++) front.gem(moon, 0, (-0.6 - 0.65 * i) * s, (0.1 + 0.05 * i) * s, 0.09 * s, 0.16 * s, 0.05 * s, { glow: true });
  // Staff with a moon hung in its crook.
  const g = m.fores[0].joint(...m.hand, undefined, 0, [0.38, 0, 0]);
  g.horn(BARK, [[0, -3.0 * s, 0], [0.06 * s, 0, 0], [0, 2.6 * s, 0], [0.5 * s, 3.5 * s, 0], [1.05 * s, 3.1 * s, 0], [0.85 * s, 2.5 * s, 0]], 0.12 * s, 0.05 * s, { rough: 0.02 });
  g.ball(moon, 0.55 * s, 2.85 * s, 0, 0.32 * s, 0.32 * s, 0.32 * s, { glow: true });
  vine(m.fores[1], 0.3 * s, 0, -1.2 * s, 1.4, LEAF, 0x9fd0e0);
  k.height = 8; k.rim = 0xa8dcff; k.rimPower = 0.55;
};
/** Ala'ro, the polar bear god, or a Druid of the Claw as a brown bear. */
export const bear = (o: { fur: number; dark: number; marks?: number; size?: number }): Sculpt => (k) => {
  const z = o.size ?? 1;
  const b = beast(k, o.fur, { len: 2.5 * z, leg: 1.0 * z, girth: 1.02 * z, paw: 0x2a2622, hump: 0.75, thick: 1.4, paws: o.dark, headAt: [0, 0.35 * z, 1.75 * z] });
  const { head, jaw } = b;
  head.ball(o.fur, 0, 0.1 * z, 0, 0.62 * z, 0.56 * z, 0.58 * z, { rough: 0.06 });
  head.limb(o.fur, [0, 0.02 * z, 0.35 * z], [0, -0.06 * z, 0.98 * z], 0.36 * z, 0.24 * z);
  head.ball(0x1c1a1a, 0, 0.05 * z, 1.0 * z, 0.13 * z, 0.1 * z, 0.09 * z);
  jaw.limb(o.dark, [0, -0.08 * z, 0.15 * z], [0, -0.1 * z, 0.78 * z], 0.26 * z, 0.16 * z);
  for (const x of [-1, 1]) {
    head.ball(o.fur, x * 0.42 * z, 0.52 * z, -0.1 * z, 0.2 * z, 0.22 * z, 0.12 * z);
    head.limb(BONE, [x * 0.16 * z, -0.12 * z, 0.86 * z], [x * 0.17 * z, -0.38 * z, 0.9 * z], 0.055 * z, 0, { sides: 4 });
    jaw.limb(BONE, [x * 0.12 * z, -0.02 * z, 0.7 * z], [x * 0.12 * z, 0.18 * z, 0.74 * z], 0.045 * z, 0, { sides: 4 });
  }
  eyes(head, o.marks ?? 0xffc050, 0.24 * z, 0.2 * z, 0.47 * z, 0.07 * z, 0.3);
  // Shaggy ruff.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 2 * Math.PI, r = 0.92 * z;
    b.chest.gem(i % 2 ? o.fur : o.dark, Math.sin(a) * r, Math.cos(a) * r, 0.55 * z, 0.17 * z, 0.42 * z, 0.16 * z, { rot: [-0.7, 0, -a] });
    if (i % 2) b.rump.gem(o.fur, Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.85, -0.45 * z, 0.16 * z, 0.38 * z, 0.14 * z, { rot: [0.8, 0, -a] });
  }
  if (o.marks) for (const x of [-1, 1]) {
    b.chest.horn(o.marks, [[x * 0.98 * z, 0.75 * z, 0.2 * z], [x * 1.12 * z, 0.3 * z, 0.45 * z], [x * 1.08 * z, -0.1 * z, 0.2 * z], [x * 1.06 * z, 0.15 * z, -0.1 * z]], 0.045 * z, 0.045 * z, { glow: true, sides: 4 });
    b.rump.horn(o.marks, [[x * 0.92 * z, 0.5 * z, 0.3 * z], [x * 1.02 * z, 0.2 * z, 0], [x * 0.96 * z, -0.2 * z, 0.2 * z]], 0.04 * z, 0.04 * z, { glow: true, sides: 4 });
  }
  k.height = 3.3 * z; k.rim = o.marks ?? 0xc9b08a; k.rimPower = 0.5; k.stride = 1.2 * z;
};

// ------------------------------------------------------------------ 10
/** Tracker Stillwind: furs, a longbow, two blades and a snow owl. */
export const stillwind: Sculpt = (k) => {
  const skin = 0x8fa4c9, fur = 0xe6edf4, hide = 0x4d5f78, leather = 0x6a5240, frost = 0x9fe9ff;
  const m = humanoid(k, 6.4, skin, { bulk: 1.05, top: hide, pants: 0x3a4a5e, boots: leather, hunch: 0.12 });
  const s = 6.4 / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  eyes(head, frost, 0.16 * s, 0.2 * s, 0.42 * s, 0.075 * s, 0.25);
  hood(head, hide, 1.05 * s, fur);
  head.ball(0x3a4a5e, 0, -0.12 * s, 0.24 * s, 0.34 * s, 0.22 * s, 0.26 * s);
  // Fur collar and a pelt over one shoulder.
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * Math.PI; chest.gem(i % 2 ? fur : 0xbfcbd8, Math.sin(a) * 0.98 * s, (1.88 + 0.07 * (i % 3)) * s, Math.cos(a) * 0.68 * s, 0.22 * s, 0.34 * s, 0.2 * s, { rot: [0.5, a, 0] }); }
  const pelt = chest.joint(0, 1.7 * s, -0.55 * s, 'cloth', 0, [0.17, 0, 0]);
  pelt.sheet(0x9fb0c2, 0, 0, 0, 1.9 * s, 2.6 * s, 4.4 * s, { torn: 0.4, curl: 0.12 });
  pelt.sheet(fur, 0, 0, -0.08, 1.5 * s, 1.9 * s, 2.6 * s, { torn: 0.5, curl: 0.1 });
  chest.limb(leather, [-0.75 * s, 1.75 * s, 0.35 * s], [0.6 * s, 0.1 * s, 0.6 * s], 0.09 * s, 0.09 * s, { sides: 4 });
  for (let i = 0; i < 4; i++) chest.limb(BONE, [(-0.4 + 0.27 * i) * s, (1.35 - 0.33 * i) * s, 0.68 * s], [(-0.42 + 0.27 * i) * s, (1.05 - 0.33 * i) * s, 0.74 * s], 0.055 * s, 0, { sides: 4 });
  skirt(hips, 0x4f6078, leather, 0.22 * s, 0.7 * s, 0.95 * s, 1.55 * s, 7, 0.3);
  hips.box(leather, 0, 0.25 * s, 0, 1.45 * s, 0.2 * s, 1.1 * s);
  for (let i = 0; i < 2; i++) {
    m.fores[i].limb(leather, [0, -0.3 * s, 0], [0, -1.15 * s, 0], 0.31 * s, 0.27 * s);
    for (let f = 0; f < 6; f++) { const a = (f / 6) * 2 * Math.PI; m.fores[i].gem(fur, Math.sin(a) * 0.27 * s, -0.25 * s, Math.cos(a) * 0.27 * s, 0.11 * s, 0.17 * s, 0.11 * s); m.shins[i].gem(fur, Math.sin(a) * 0.3 * s, -0.2 * s, Math.cos(a) * 0.3 * s, 0.13 * s, 0.2 * s, 0.13 * s); }
  }
  bow(m.fores[1], 0x7a94ad, frost, m.hand, 2.3 * s, true);
  const blade = m.fores[0].joint(...m.hand, undefined, 0, [1.15, 0, 0]);
  blade.limb(leather, [0, -0.3 * s, 0], [0, 0.25 * s, 0], 0.08 * s, 0.08 * s);
  blade.horn(STEEL, [[0, 0.25 * s, 0], [0, 1.0 * s, 0.05 * s], [0, 1.9 * s, -0.25 * s]], 0.17 * s, 0.02, { sides: 4 });
  blade.horn(frost, [[0.05 * s, 0.35 * s, 0.12 * s], [0.05 * s, 1.0 * s, 0.17 * s], [0.03 * s, 1.75 * s, -0.12 * s]], 0.035 * s, 0.01, { sides: 4, glow: true });
  chest.limb(0x54402f, [0.45 * s, 0.3 * s, -0.85 * s], [-0.45 * s, 1.95 * s, -0.95 * s], 0.25 * s, 0.28 * s);
  for (let i = 0; i < 5; i++) chest.limb(i % 2 ? fur : frost, [(-0.45 + 0.05 * i) * s, 1.85 * s, -1.0 * s], [(-0.75 + 0.1 * i) * s, 2.5 * s, -1.05 * s], 0.05 * s, 0.09 * s, { sides: 4 });
  // The owl.
  const owl = chest.joint(1.15 * s, 1.95 * s, 0.05 * s, 'head');
  owl.ball(fur, 0, 0.35 * s, 0, 0.27 * s, 0.4 * s, 0.25 * s);
  owl.ball(fur, 0, 0.78 * s, 0.05 * s, 0.24 * s, 0.22 * s, 0.22 * s);
  eyes(owl, 0xffd23a, 0.1 * s, 0.8 * s, 0.24 * s, 0.05 * s, 0);
  owl.limb(0x3a3a3a, [0, 0.74 * s, 0.24 * s], [0, 0.64 * s, 0.33 * s], 0.045 * s, 0, { sides: 4 });
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) owl.gem(i % 2 ? 0xc6d2de : fur, x * 0.25 * s, (0.3 - 0.1 * i) * s, (-0.02 - 0.1 * i) * s, 0.06 * s, 0.36 * s, 0.16 * s, { rot: [0.25, 0, x * 0.12] });
  k.height = 7; k.rim = 0xc9ecff; k.rimPower = 0.65;
};

// ------------------------------------------------------------------ 11
/** Elder Sendariel in bear form, wrapped in thorns. */
export const sendariel: Sculpt = (k) => {
  bear({ fur: 0x5a4632, dark: 0x3a2c20, marks: 0x9dff5a, size: 1.32 })(k);
  thorns(k, 1.32);
};
function thorns(k: Kit, z: number): void {
  for (let i = 0; i < 5; i++) {
    const w = 1.0 * z, at = (0.9 - 0.55 * i) * z, y = 1.55 * z;
    const pts: P3[] = [];
    for (let n = 0; n <= 8; n++) { const a = -1.9 + (n / 8) * 3.8; pts.push([Math.sin(a) * w * 1.08, y + Math.cos(a) * w * 1.02, at + 0.25 * Math.sin(n * 1.2)]); }
    k.body.horn(0x3b4f24, pts, 0.09 * z, 0.06 * z);
    pts.forEach((p, n) => { if (n % 2) k.body.limb(BONE, p, [p[0] * 1.3, y + (p[1] - y) * 1.35, p[2] + 0.05], 0.07 * z, 0, { sides: 4 }); });
  }
}
/** Lady Starsong as a moonkin. */
export const starsong: Sculpt = (k) => {
  const down = 0x5b62a8, dark = 0x343a72, star = 0xffe7a0;
  const m = humanoid(k, 5.6, down, { bulk: 1.35, headSize: 1.25, hunch: 0.22, neck: false });
  const s = 5.6 / 7, { head, chest } = m;
  chest.ball(down, 0, 0.7 * s, 0.05 * s, 1.25 * s, 1.5 * s, 1.05 * s, { rough: 0.05 });
  for (let row = 0; row < 5; row++) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI + row * 0.26, y = (1.75 - 0.5 * row) * s, r = (0.95 + 0.28 * Math.sin((row + 1) * 0.7)) * s;
    chest.gem((i + row) % 2 ? down : row % 2 ? dark : 0x7a82c8, Math.sin(a) * r * 1.12, y, Math.cos(a) * r, 0.2 * s, 0.42 * s, 0.1 * s, { rot: [0.35, a, 0] });
  }
  eyes(head, star, 0.24 * s, 0.24 * s, 0.5 * s, 0.13 * s, 0.15);
  beak(head, 0xd9a94a, 0.42 * s, 0.5 * s, 0.4);
  for (const x of [-1, 1]) {
    antler(head, BONE, x, [x * 0.28 * s, 0.55 * s, 0], 1.35 * s, 4, 0.085);
    for (let i = 0; i < 4; i++) head.gem(i % 2 ? dark : 0x9aa2e0, x * (0.42 + 0.07 * i) * s, (0.35 - 0.16 * i) * s, (-0.05 - 0.1 * i) * s, 0.09 * s, 0.48 * s, 0.16 * s, { rot: [-0.5, 0, -x * 0.5] });
  }
  m.arms.forEach((arm, n) => {
    const x = n ? 1 : -1;
    for (let i = 0; i < 6; i++) arm.gem(i % 2 ? dark : 0x7a82c8, x * 0.28 * s, (-0.1 - 0.25 * i) * s, -0.15 * s, 0.1 * s, 0.55 * s, 0.24 * s, { rot: [0.25, 0, x * 0.25] });
    for (let i = 0; i < 5; i++) m.fores[n].gem(i % 2 ? down : dark, x * 0.22 * s, (-0.1 - 0.25 * i) * s, -0.2 * s, 0.09 * s, 0.6 * s, 0.24 * s, { rot: [0.35, 0, x * 0.2] });
    claws(m.fores[n], 0xd9a94a, m.hand, 3, 0.7 * s, 0.09 * s, 0.4);
    claws(m.shins[n], 0xd9a94a, [0, -1.35 * s, 0.35 * s], 3, 0.45 * s, 0.1 * s, 0.6);
  });
  const orbit = chest.joint(0, 1.0 * s, 0, 'spin', 1);
  orbit.around(5, 2.1 * s, (x, z, _a, i) => orbit.gem(star, x, 0.35 * Math.sin(i * 2.4), z, 0.14, 0.2, 0.14, { glow: true }));
  k.height = 6.9; k.rim = 0xc6ccff; k.rimPower = 0.6;
};
/** Baelin Ashleaf: a druid of thorns with bark for armor and a seed in his hand. */
export const ashleaf: Sculpt = (k) => {
  const skin = 0x9c86bb, coat = 0x5d3a22, ember = 0xffa03c;
  const m = humanoid(k, 5.8, skin, { bulk: 0.95, top: coat, pants: 0x3a2a1c, boots: BARK });
  const s = 5.8 / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  eyes(head, ember, 0.16 * s, 0.2 * s, 0.42 * s, 0.075 * s);
  head.ball(0xb0482a, 0, 0.36 * s, -0.12 * s, 0.46 * s, 0.36 * s, 0.46 * s);
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2; head.gem([0xd0662a, 0xe59a3a, 0xa83a22][i % 3], a * 0.5 * s, (0.62 - 0.2 * a * a) * s, (-0.12 - 0.12 * (i % 2)) * s, 0.13 * s, 0.44 * s, 0.09 * s, { rot: [-0.3, 0, -a * 0.8] }); }
  for (const x of [-1, 1]) {
    chest.ball(BARK, x * 1.05 * s, 1.75 * s, 0, 0.6 * s, 0.42 * s, 0.55 * s, { rough: 0.2 });
    for (let i = 0; i < 4; i++) chest.horn(BARK, [[x * (0.9 + 0.14 * i) * s, 1.95 * s, -0.1 * s], [x * (1.15 + 0.22 * i) * s, (2.4 - 0.1 * i) * s, -0.2 * s], [x * (1.25 + 0.34 * i) * s, (2.85 - 0.28 * i) * s, -0.05 * s]], 0.1 * s, 0.015, { sides: 4 });
    const c = chest.joint(x * 0.5 * s, 1.7 * s, -0.5 * s, 'cloth', 0, [0.2, 0, 0]);
    c.sheet(0x8a4a26, 0, 0, 0, 1.1 * s, 1.5 * s, 3.9 * s, { torn: 0.35 });
  }
  skirt(hips, coat, 0x9a5a2a, 0.25 * s, 0.6 * s, 1.0 * s, 2.3 * s, 8, 0.35);
  m.arms.forEach((a, i) => { vine(a, 0.32 * s, 0, -1.3 * s, 1.3, 0x5a4a22); vine(m.fores[i], 0.26 * s, 0, -1.1 * s, 1.2, 0x5a4a22); });
  m.fores[1].ball(ember, m.hand[0], m.hand[1] - 0.35 * s, m.hand[2] + 0.15 * s, 0.22 * s, 0.3 * s, 0.22 * s, { glow: true });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * Math.PI; m.fores[1].gem(LEAF, m.hand[0] + Math.sin(a) * 0.26 * s, m.hand[1] - 0.18 * s, m.hand[2] + (0.15 + Math.cos(a) * 0.26) * s, 0.08 * s, 0.3 * s, 0.05 * s, { rot: [0, a, 0.4] }); }
  k.height = 6.6; k.rim = 0xffc27a; k.rimPower = 0.5;
};
/** Mave Whisperwind: the healer, more willow than elf. */
export const whisperwind: Sculpt = (k) => {
  const skin = 0xa7c89a, gown = 0xe4f0d4, green = 0x6fae5c, light = 0xc9ffb0;
  k.hover = 0.12;
  const m = humanoid(k, 5.8, skin, { bulk: 0.8, legs: false, top: gown, pants: gown });
  const s = 5.8 / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  eyes(head, light, 0.16 * s, 0.2 * s, 0.42 * s, 0.07 * s, 0.1);
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * (0.4 + (i / 13) * 1.2), h = head.joint(Math.sin(a) * 0.3 * s, 0.5 * s, Math.cos(a) * 0.32 * s, 'cloth'), ox = Math.sin(a), oz = Math.cos(a);
    const len = (2.0 + 0.6 * (i % 3)) * s;
    h.horn(0x4f8a44, [[0, 0, 0], [ox * 0.55 * s, 0.25 * s, oz * 0.6 * s], [ox * 0.85 * s, -0.4 * len, oz * 0.85 * s], [ox * 0.8 * s, -len, oz * 0.8 * s]], 0.06 * s, 0.02, { sides: 4 });
    for (let n = 1; n < 6; n++) h.gem(n % 2 ? green : 0x9ad07a, ox * 0.84 * s, -len * (n / 5.5) + 0.15 * s, oz * 0.84 * s, 0.11 * s, 0.24 * s, 0.05 * s, { rot: [0.2 * n, a, 0.4] });
  }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * Math.PI; head.gem(i % 2 ? 0xffffff : 0xffd9ec, Math.sin(a) * 0.42 * s, 0.6 * s, Math.cos(a) * 0.42 * s, 0.14 * s, 0.09 * s, 0.14 * s); }
  skirt(hips, gown, 0xb9d8a4, 0.3 * s, 0.52 * s, 1.25 * s, 3.4 * s, 10, 0.18);
  hips.around(10, 0.62 * s, (x, z, a) => hips.gem(green, x, 0.24 * s, z, 0.17 * s, 0.26 * s, 0.07 * s, { rot: [0, a, 0] }));
  for (const x of [-1, 1]) {
    chest.gem(green, x * 0.95 * s, 1.8 * s, 0, 0.42 * s, 0.17 * s, 0.34 * s, { rot: [0, 0, -x * 0.3] });
    const c = chest.joint(x * 0.45 * s, 1.75 * s, -0.42 * s, 'cloth', 0, [0.24, 0, 0]);
    c.sheet(0x9ccf8a, 0, 0, 0, 0.8 * s, 1.3 * s, 4.3 * s, { torn: 0.2 });
  }
  const g = m.fores[0].joint(...m.hand, undefined, 0, [0.42, 0, 0]);
  g.horn(0x7a5a3a, [[0, -2.5 * s, 0], [0, 0.5 * s, 0], [0.1 * s, 2.3 * s, 0], [-0.25 * s, 2.9 * s, 0]], 0.09 * s, 0.04 * s);
  g.gem(light, 0.02 * s, 3.0 * s, 0.05 * s, 0.22 * s, 0.36 * s, 0.22 * s, { glow: true });
  for (const x of [-1, 1]) g.gem(green, x * 0.35 * s, 2.7 * s, 0, 0.3 * s, 0.12 * s, 0.06 * s, { rot: [0, 0, x * 0.7] });
  k.height = 6.6; k.rim = 0xd6ffc2; k.rimPower = 0.6;
};

// ------------------------------------------------------------------ 12
/** A Crushing Bramble holding a raider. */
export const bramble: Sculpt = (k) => {
  const b = k.body.joint(0, 0, 0, 'chest');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * Math.PI, pts: P3[] = [];
    for (let n = 0; n <= 5; n++) { const v = n / 5, r = 1.15 * Math.sin(Math.PI * (0.16 + 0.8 * v)); pts.push([Math.sin(a + v * 2.2) * r, v * 2.7, Math.cos(a + v * 2.2) * r]); }
    b.horn(i % 2 ? 0x2f5a2a : 0x4a3a22, pts, 0.17, 0.05);
    pts.forEach((p, n) => { if (n) b.limb(0xc6d88a, p, [p[0] * 1.45, p[1] + 0.12, p[2] * 1.45], 0.07, 0, { sides: 4 }); });
  }
  b.ball(0x7dffa0, 0, 1.35, 0, 0.34, 0.6, 0.34, { glow: true });
  k.height = 2.9; k.rim = 0x8dffa8; k.rimPower = 0.8;
};

// ------------------------------------------------------------------ 13
/** Valdrus Blackthorne: crown, raven mantle and too much of three gods. */
const king = (wild: boolean): Sculpt => (k) => {
  const skin = 0x7f6a9e, armor = 0x2f2a3a, gold = 0xc99a4a, green = 0x9dff6a, storm = 0x8fe0ff;
  const h = wild ? 9 : 7.8;
  const m = humanoid(k, h, skin, { bulk: 1.28, top: armor, pants: 0x241f2c, boots: 0x3a2f26, hunch: wild ? 0.28 : 0.14 });
  const s = h / 7, { head, chest, hips } = m;
  ears(head, skin, s);
  eyes(head, wild ? storm : green, 0.17 * s, 0.2 * s, 0.42 * s, 0.085 * s, 0.35);
  for (const x of [-1, 1]) antler(head, wild ? 0x6a5a8a : 0x8a6f4a, x, [x * 0.24 * s, 0.5 * s, -0.05 * s], 2.0 * s, 6, 0.09);
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.4; head.gem(gold, Math.sin(a) * 0.45 * s, (0.62 + 0.12 * (i % 2)) * s, Math.cos(a) * 0.45 * s, 0.09 * s, 0.3 * s, 0.05 * s, { rot: [0, a, 0] }); }
  for (let i = 0; i < 7; i++) { const x = (-0.27 + 0.09 * i) * s; head.horn(0x1e1828, [[x, -0.25 * s, 0.3 * s], [x * 1.2, -0.9 * s, 0.42 * s], [x * 0.7, (-1.55 + 0.1 * Math.abs(i - 3)) * s, 0.34 * s]], 0.13 * s, 0.02, { sides: 4 }); }
  for (const [x, y, r] of [[-0.48, 1.45, 0.3], [0.48, 1.45, -0.3], [0, 0.8, 0]] as const) chest.gem(gold, x * s, y * s, 0.76 * s, 0.4 * s, 0.32 * s, 0.14 * s, { rot: [0, 0, r] });
  chest.gem(green, 0, 1.15 * s, 0.95 * s, 0.13 * s, 0.24 * s, 0.1 * s, { glow: true });
  // Raven feathers over the shoulders, and the cloak.
  for (let row = 0; row < 3; row++) for (let i = 0; i < 15; i++) {
    const a = Math.PI * (0.3 + (i / 14) * 1.4), r = (1.25 + 0.2 * row) * s;
    chest.gem((i + row) % 3 ? 0x1f1a2e : 0x3d3560, Math.sin(a) * r * 1.08, (2.05 - 0.42 * row) * s, Math.cos(a) * r * 0.72, 0.21 * s, 0.7 * s, 0.07 * s, { rot: [0.45, a, 0] });
  }
  const cape = chest.joint(0, 1.6 * s, -0.85 * s, 'cloth', 0, [0.18, 0, 0]);
  cape.sheet(0x2a2340, 0, 0, 0, 2.4 * s, 3.7 * s, 4.9 * s, { torn: 0.4, curl: 0.18 });
  skirt(hips, 0x352c4a, 0x574a2a, 0.25 * s, 0.82 * s, 1.1 * s, 1.95 * s, 8, 0.25);
  hips.box(gold, 0, 0.28 * s, 0, 1.75 * s, 0.24 * s, 1.35 * s);
  hips.ball(BONE, 0, 0.3 * s, 0.72 * s, 0.24 * s, 0.28 * s, 0.16 * s);
  // Lizard scales down one arm, thorns on the other.
  for (let i = 0; i < 6; i++) { m.arms[0].gem(0x3f7f7a, -0.28 * s, (-0.1 - 0.24 * i) * s, 0, 0.18 * s, 0.26 * s, 0.24 * s, { rot: [0, 0, 0.5] }); m.fores[0].gem(0x4f9a90, -0.24 * s, (-0.1 - 0.2 * i) * s, 0, 0.14 * s, 0.24 * s, 0.2 * s, { rot: [0, 0, 0.5] }); }
  vine(m.fores[1], 0.36 * s, 0, -1.2 * s, 1.5, 0x3b4f24);
  for (const f of m.fores) claws(f, 0x1a1620, m.hand, 4, 0.85 * s, 0.09 * s, 0.42);
  // The spider's legs, folded behind him: open in Wild Form.
  for (const x of [-1, 1]) for (let i = 0; i < (wild ? 4 : 2); i++) {
    const l = chest.joint(x * 0.5 * s, (1.3 - 0.22 * i) * s, -0.6 * s, 'wing', x, [0, 0, 0]);
    const o = (wild ? 1.5 + 0.28 * i : 0.9) * s, y = (1.6 - 0.75 * i) * s;
    l.horn(0x241a30, [[0, 0, 0], [x * o * 0.8, y + 0.7 * s, -0.5 * s], [x * o * 1.5, y * 0.8, 0.1 * s], [x * o * 1.75, y - 1.5 * s, 0.75 * s]], 0.17 * s, 0.02);
    l.ball(0xb45cff, x * o * 0.8, y + 0.7 * s, -0.5 * s, 0.13 * s, 0.13 * s, 0.13 * s, { glow: true });
  }
  if (wild) {
    for (const x of [-1, 1]) plumes(k, chest, [x * 0.55 * s, 1.55 * s, -0.8 * s], x, [0x1b1728, 0x2f2850, 0x443a72], 3.6 * s, 11, 0.55);
    tail(hips, 0x3f7f7a, [0, 0.05 * s, -0.55 * s], 6, 0.72 * s, 0.42 * s, 0.3, (j, _i, r) => j.gem(storm, 0, r * 0.95, -0.3 * s, 0.06 * s, 0.3 * s, 0.2 * s, { glow: true }));
    bolt(chest, [-1.6 * s, 2.3 * s, 0], [1.6 * s, 2.5 * s, -0.2 * s], 0.06 * s, storm, 2);
    bolt(chest, [-0.9 * s, 0.2 * s, 0.8 * s], [0.8 * s, 1.7 * s, 0.95 * s], 0.05 * s, storm, 4);
  }
  k.height = wild ? 11 : 9.8; k.rim = wild ? 0xa8e8ff : 0xb9a0ff; k.rimPower = 0.65;
};
export const wildKing = king(false);
export const wildForm = king(true);
/** Spider Form. */
export const kingSpider: Sculpt = (k) => {
  const shell = 0x2b2038, hair = 0x4a3860, poison = 0x9dff4a;
  const b = k.body.joint(0, 2.2, 0.6, 'chest');
  b.ball(shell, 0, 0, 0, 1.15, 0.8, 1.2, { rough: 0.07 });
  const ab = b.joint(0, 0.35, -1.0, 'tail');
  ab.ball(shell, 0, 0.65, -1.7, 1.95, 1.6, 2.15, { rough: 0.06, sides: 2 });
  for (let i = 0; i < 5; i++) ab.gem(poison, 0, 2.25 - 0.16 * i * i * 0.4, -0.75 - 0.6 * i, 0.34 - 0.04 * i, 0.08, 0.2, { glow: true, rot: [0.18 * i, 0, 0] });
  for (let i = 0; i < 26; i++) { const a = i * 2.4, v = (i / 26) * 2 - 1, r = Math.sqrt(1 - v * v); ab.limb(hair, [Math.sin(a) * r * 1.8, 0.65 + Math.abs(Math.cos(a)) * r * 1.45, -1.7 + v * 2.0], [Math.sin(a) * r * 2.35, 0.85 + Math.abs(Math.cos(a)) * r * 1.95, -1.9 + v * 2.35], 0.07, 0, { sides: 4 }); }
  const head = b.joint(0, 0.1, 1.15, 'head');
  head.ball(shell, 0, 0, 0.15, 0.7, 0.55, 0.6, { rough: 0.08 });
  for (const [x, y, z, r] of [[0.2, 0.28, 0.62, 0.13], [0.42, 0.38, 0.4, 0.1], [0.14, 0.06, 0.74, 0.08], [0.36, 0.12, 0.62, 0.07]] as const) for (const q of [-1, 1]) head.ball(poison, q * x, y, z, r, r, r, { glow: true });
  for (const x of [-1, 1]) {
    head.horn(0x15101c, [[x * 0.26, -0.15, 0.55], [x * 0.34, -0.5, 0.95], [x * 0.2, -1.05, 0.85]], 0.19, 0.02);
    antler(head, 0x6a5a8a, x, [x * 0.22, 0.45, 0], 1.05, 4, 0.08);
    for (let i = 0; i < 4; i++) {
      const a = 0.55 + i * 0.62, l = b.joint(x * 0.85, 0.05, 0.75 - 0.5 * i, 'leg', i % 2 ? x : -x);
      const ox = Math.sin(a) * x, oz = Math.cos(a), R = 3.3;
      l.horn(shell, [[0, 0, 0], [ox * R * 0.42, 1.75, oz * R * 0.42], [ox * R * 0.72, 1.35, oz * R * 0.72], [ox * R, -2.2, oz * R]], 0.27, 0.04);
      l.ball(hair, ox * R * 0.55, 1.72, oz * R * 0.55, 0.26, 0.26, 0.26);
      for (let n = 0; n < 3; n++) l.limb(hair, [ox * R * (0.78 + 0.07 * n), 0.8 - 0.85 * n, oz * R * (0.78 + 0.07 * n)], [ox * R * (0.92 + 0.08 * n), 1.0 - 0.85 * n, oz * R * (0.92 + 0.08 * n)], 0.06, 0, { sides: 4 });
    }
  }
  k.height = 5.2; k.rim = 0xb98cff; k.rimPower = 0.7; k.stride = 1.6;
};
/** Thunder Lizard Form. */
export const kingLizard: Sculpt = (k) => {
  const scale = 0x2f6f78, dark = 0x1f4550, belly = 0xb7b07a, storm = 0x9ff0ff;
  const b = beast(k, scale, { len: 4.0, leg: 1.6, girth: 1.4, paw: 0x222b2c, thick: 1.5, belly, headAt: [0, 0.75, 1.9] });
  const { head, jaw, rump } = b;
  head.ball(scale, 0, 0.15, 0.1, 0.82, 0.68, 0.85, { rough: 0.07 });
  head.limb(scale, [0, 0.1, 0.6], [0, -0.1, 1.75], 0.62, 0.42, { sides: 8 });
  head.horn(BONE, [[0, 0.35, 1.45], [0, 0.85, 1.75], [0, 1.4, 1.75]], 0.2, 0.02);
  jaw.limb(belly, [0, -0.25, 0.2], [0, -0.3, 1.5], 0.48, 0.3, { sides: 8 });
  for (const x of [-1, 1]) {
    eyes(head, storm, 0.55, 0.36, 0.72, 0.12, 0.3);
    head.horn(BONE, [[x * 0.5, 0.55, -0.1], [x * 1.05, 0.95, -0.2], [x * 1.25, 1.5, 0.25]], 0.21, 0.02);
    antler(head, 0x6a5a8a, x, [x * 0.2, 0.7, -0.35], 0.95, 3, 0.09);
    for (let i = 0; i < 5; i++) { head.limb(BONE, [x * (0.5 - 0.03 * i), -0.18, 0.75 + 0.22 * i], [x * (0.52 - 0.03 * i), -0.45, 0.78 + 0.22 * i], 0.065, 0, { sides: 4 }); }
  }
  // Sails of lightning down the spine.
  for (let i = 0; i < 9; i++) {
    const z = 2.2 - i * 0.58, big = 0.75 + 0.6 * Math.sin((i / 8) * Math.PI);
    k.body.gem(i % 2 ? dark : 0x3f8f98, 0, 3.35 + big * 0.4, z, 0.13, big, 0.34, { rot: [-0.25, 0, 0] });
    k.body.gem(storm, 0, 3.5 + big * 0.85, z - 0.12, 0.07, big * 0.4, 0.12, { glow: true, rot: [-0.25, 0, 0] });
    for (const x of [-1, 1]) k.body.gem(dark, x * 0.85, 2.85, z, 0.22, 0.3, 0.28, { rot: [0, 0, -x * 0.6] });
  }
  bolt(k.body, [-1.2, 3.0, 1.5], [1.1, 3.4, -1.0], 0.07, storm, 2);
  tail(rump, scale, [0, 0.1, -0.8], 7, 0.75, 0.95, 0.2, (j, i, r) => { j.gem(i % 2 ? dark : storm, 0, r, -0.35, 0.09, 0.45 - 0.04 * i, 0.24, { glow: !(i % 2) }); });
  k.height = 5.2; k.rim = 0x9ff0ff; k.rimPower = 0.8; k.stride = 1.7;
};
/** Dread Raven Form. */
export const kingRaven: Sculpt = (k) => {
  const black = 0x1d1a2a, blue = 0x3a3a6a, sheen = 0x5a5aa0, eye = 0xff5a5a;
  k.hover = 0.6;
  const b = k.body.joint(0, 3.0, 0, 'chest', 0, [-0.35, 0, 0]);
  b.ball(black, 0, 0, 0, 1.15, 1.1, 1.85, { rough: 0.06, sides: 2 });
  for (let i = 0; i < 34; i++) { const a = i * 2.4, v = (i / 34) * 2 - 1, r = Math.sqrt(1 - v * v * 0.8); b.gem([black, blue, sheen][i % 3], Math.sin(a) * r * 1.12, Math.cos(a) * r * 1.08, v * 1.7, 0.24, 0.14, 0.55, { rot: [0.25, 0, -a] }); }
  const neck = b.joint(0, 0.7, 1.25, undefined, 0, [0.35, 0, 0]);
  neck.limb(black, [0, -0.3, -0.2], [0, 0.85, 0.55], 0.75, 0.5, { rough: 0.05 });
  for (let i = 0; i < 12; i++) { const a = i * 2.4; neck.gem(i % 2 ? blue : black, Math.sin(a) * 0.6, 0.1 + 0.06 * i, 0.15 + Math.cos(a) * 0.5, 0.17, 0.42, 0.1, { rot: [0.5, a, 0] }); }
  const head = neck.joint(0, 1.05, 0.7, 'head');
  head.ball(black, 0, 0, 0, 0.55, 0.5, 0.65);
  beak(head, 0x5a5048, 0.45, 1.15, 0.28);
  eyes(head, eye, 0.36, 0.14, 0.42, 0.11, 0.4);
  for (const x of [-1, 1]) {
    antler(head, 0x6a5a8a, x, [x * 0.2, 0.42, -0.1], 1.1, 4, 0.08);
    plumes(k, b, [x * 0.8, 0.55, 0.45], x, [black, blue, 0x26233a, sheen], 5.4, 15, 0.38);
    const leg = b.joint(x * 0.5, -0.8, -0.2, undefined, 0, [0.35, 0, 0]);
    leg.limb(black, [0, 0.2, 0], [0, -0.8, 0], 0.36, 0.2);
    leg.limb(0x5a5048, [0, -0.75, 0], [0, -1.5, 0.15], 0.12, 0.1);
    for (const a of [-0.5, 0, 0.5]) leg.horn(0x5a5048, [[0, -1.45, 0.15], [a * 0.5, -1.75, 0.5], [a * 0.8, -2.1, 0.6]], 0.1, 0.02, { sides: 4 });
  }
  const fan = b.joint(0, 0.1, -1.6, 'tail');
  for (let i = -3; i <= 3; i++) fan.gem(i % 2 ? blue : black, i * 0.3, 0, -1.1, 0.22, 0.05, 1.4, { rot: [0.1, i * 0.18, 0] });
  k.height = 6.2; k.rim = 0x9a9aff; k.rimPower = 0.75;
};
/** Silken Tomb with someone inside. */
export const tomb: Sculpt = (k) => {
  const silk = 0xe9e6dc, b = k.body.joint(0, 0, 0, 'chest');
  b.ball(silk, 0, 1.15, 0, 0.72, 1.2, 0.68, { rough: 0.07, sides: 2 });
  for (let i = 0; i < 7; i++) { const y = 0.3 + 0.28 * i, r = 0.78 * Math.sin(Math.PI * (y / 2.35)); const pts: P3[] = []; for (let n = 0; n <= 8; n++) { const a = (n / 8) * 2 * Math.PI; pts.push([Math.sin(a) * r, y + 0.12 * Math.sin(a + i), Math.cos(a) * r]); } b.horn(0xffffff, pts, 0.045, 0.045, { sides: 4 }); }
  b.around(6, 1, (x, z) => b.horn(silk, [[x * 0.5, 0.5, z * 0.5], [x * 1.1, 0.2, z * 1.1], [x * 1.7, 0.02, z * 1.7]], 0.07, 0.02, { sides: 4 }));
  k.height = 2.6; k.rim = 0xffffff; k.rimPower = 0.5;
};
/** Wild Spirit: a stag of green light that wants one of you. */
export const spirit: Sculpt = (k) => {
  k.ghost = { color: 0x7dffb0, opacity: 0.62 };
  const b = beast(k, 0x9fffc8, { len: 1.6, leg: 1.15, girth: 0.52, headAt: [0, 1.05, 0.95] });
  b.head.ball(0x9fffc8, 0, 0.05, 0.1, 0.24, 0.25, 0.34);
  b.head.limb(0x9fffc8, [0, 0, 0.25], [0, -0.1, 0.68], 0.17, 0.1);
  eyes(b.head, 0xffffff, 0.17, 0.1, 0.3, 0.06);
  for (const x of [-1, 1]) antler(b.head, 0xe0fff0, x, [x * 0.12, 0.22, 0], 1.0, 4, 0.07);
  for (let i = 0; i < 5; i++) { const m = b.rump.joint((-0.3 + 0.15 * i), 0.1, -0.35, 'cloth', 0, [0.9, 0, 0]); m.sheet(0xc9ffe0, 0, 0, 0, 0.25, 0.35, 1.3, { torn: 0.5 }); }
  k.height = 3.5; k.rim = 0xe6fff2; k.rimPower = 1; k.stride = 1.1;
};

/** Nythus the Dreambound: a green dragon asleep on his feet, sewn to his own nightmare. */
export const nythus: Sculpt = (k) => {
  const scale = 0x2f7a4c, dark = 0x1d4c36, belly = 0xb3b56c, night = 0x5a2f86, dream = 0xd58bff, leaf = 0x7dff9c;
  const b = beast(k, scale, { len: 4.4, leg: 2.0, girth: 1.45, paw: 0xd8cc9a, thick: 1.15, belly, headAt: [0, 0.4, 1.2] });
  const { chest, rump, legs } = b;
  // The neck climbs in five pieces from the stump the body gives it.
  let n = b.neck.joint(0, 0.35, 0.75, 'tail', 0, [-0.62, 0, 0]);
  const rise = [0.16, 0.2, 0.24, 0.32, 0.38];
  rise.forEach((bend, i) => {
    const r = 0.86 - i * 0.09;
    n.limb(scale, [0, 0, -0.12], [0, 0, 0.95], r, r - 0.09, { sides: 8, rough: 0.04 });
    n.limb(belly, [0, -r * 0.42, -0.1], [0, -r * 0.42, 0.92], r * 0.7, (r - 0.09) * 0.7, { sides: 6 });
    n.gem(i % 2 ? dark : night, 0, r * 0.98, 0.35, 0.09, 0.46, 0.34, { rot: [-0.45, 0, 0] });
    if (i < rise.length - 1) n = n.joint(0, 0, 0.88, 'tail', 0, [bend, 0, 0]);
  });
  const head = n.joint(0, 0.1, 1.0, 'head', 0, [0.32, 0, 0]);
  head.ball(scale, 0, 0.08, 0.1, 0.62, 0.5, 0.72, { rough: 0.06 });
  head.limb(scale, [0, 0.06, 0.45], [0, -0.1, 1.6], 0.48, 0.27, { sides: 8 });
  head.ball(dark, 0, 0.02, 1.58, 0.29, 0.2, 0.24);
  const jaw = head.joint(0, -0.2, 0.2, 'jaw');
  jaw.limb(belly, [0, -0.08, 0], [0, -0.1, 1.22], 0.36, 0.18, { sides: 7 });
  for (const x of [-1, 1]) {
    eyes(head, dream, 0.42, 0.24, 0.52, 0.11, 0.3);
    head.horn(BONE, [[x * 0.34, 0.4, -0.2], [x * 0.72, 0.75, -0.75], [x * 0.78, 0.85, -1.4], [x * 0.55, 1.2, -1.9]], 0.19, 0.02);
    head.horn(BONE, [[x * 0.48, 0.1, -0.1], [x * 0.88, 0.1, -0.5], [x * 1.05, 0.25, -0.95]], 0.12, 0.02);
    head.gem(dark, x * 0.22, 0.16, 1.55, 0.08, 0.1, 0.13);
    for (let i = 0; i < 6; i++) { head.limb(BONE, [x * (0.38 - 0.03 * i), -0.1, 0.6 + 0.17 * i], [x * (0.4 - 0.03 * i), -0.34 - 0.08 * (i % 2), 0.62 + 0.17 * i], 0.05, 0, { sides: 4 }); }
    // Wings half open, the skin between the fingers torn by the dream.
    const w = chest.joint(x * 0.75, 0.95, -0.35, 'wing', x, [0.05, x * 0.45, x * 0.22]);
    w.horn(scale, [[0, 0, 0], [x * 1.2, 1.25, -0.5], [x * 2.6, 2.1, -0.7]], 0.27, 0.15);
    const tips: P3[] = [[x * 6.3, 2.5, -1.2], [x * 6.0, 0.7, -1.7], [x * 4.6, -0.7, -2.1], [x * 2.7, -1.1, -2.3], [x * 0.4, -0.5, -2.0]];
    const wrist: P3 = [x * 2.6, 2.1, -0.7];
    tips.forEach((p, i) => {
      if (i < 4) w.horn(i ? dark : scale, [wrist, [(wrist[0] + p[0]) / 2, (wrist[1] + p[1]) / 2 + 0.3, (wrist[2] + p[2]) / 2], p], 0.13 - 0.015 * i, 0.03, { sides: 5 });
      if (i === tips.length - 1) return;
      const q = tips[i + 1], mid: P3 = [(p[0] + q[0]) / 2 * 0.93 + wrist[0] * 0.07, (p[1] + q[1]) / 2 * 0.86 + wrist[1] * 0.14, (p[2] + q[2]) / 2];
      const inner: P3 = [(wrist[0] + mid[0]) / 2, (wrist[1] + mid[1]) / 2, (wrist[2] + mid[2]) / 2 - 0.12];
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([...wrist, ...p, ...inner, ...p, ...mid, ...inner, ...inner, ...mid, ...q, ...wrist, ...inner, ...q], 3));
      w.add(g, i % 2 ? night : 0x6a3f9a);
    });
    w.horn(BONE, [wrist, [x * 2.75, 2.6, -0.45], [x * 2.7, 2.95, -0.1]], 0.1, 0.01, { sides: 4 });
    // Eyes of the nightmare along his flank.
    for (let i = 0; i < 4; i++) k.body.ball(dream, x * (1.12 - 0.05 * i), 2.9 - 0.12 * (i % 2), 1.0 - 0.75 * i, 0.07, 0.12, 0.17, { glow: true });
  }
  for (let i = 0; i < 9; i++) k.body.gem(i % 2 ? dark : night, 0, 4.15 - 0.06 * Math.abs(i - 3), 2.0 - i * 0.55, 0.1, 0.5 + 0.12 * Math.sin(i), 0.34, { rot: [-0.45, 0, 0] });
  tail(rump, scale, [0, 0.05, -0.9], 9, 0.82, 0.95, 0.2, (j, i, r) => {
    j.gem(i % 2 ? dark : night, 0, r * 0.95, -0.4, 0.08, 0.42 - 0.03 * i, 0.3, { rot: [-0.4, 0, 0] });
    if (i === 8) for (const x of [-1, 1]) j.gem(night, x * 0.3, 0, -0.9, 0.42, 0.05, 0.5, { rot: [0, x * 0.6, 0] });
  });
  // Brambles out of the ground hold him: over the back and around the legs.
  for (let i = 0; i < 4; i++) {
    const z = 1.7 - i * 1.15, s = i % 2 ? 1 : -1, pts: P3[] = [[s * 2.6, 0, z + 0.4], [s * 2.0, 2.4, z], [0, 4.45, z - 0.2], [-s * 1.8, 2.6, z - 0.3], [-s * 2.3, 0, z - 0.7]];
    k.body.horn(0x4a3a24, pts, 0.17, 0.11);
    for (let t = 0; t < 12; t++) {
      const u = t / 11 * 4, a = pts[Math.min(3, Math.floor(u))], c = pts[Math.min(4, Math.floor(u) + 1)], f = u - Math.floor(u);
      const p: P3 = [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f + 0.15, a[2] + (c[2] - a[2]) * f];
      k.body.limb(t % 3 ? 0xbfae74 : leaf, p, [p[0] * 1.14, p[1] + 0.4, p[2] + 0.18 * (t % 2 ? 1 : -1)], 0.075, 0, { sides: 4, glow: t % 3 === 0 });
    }
  }
  legs.forEach((l) => vine(l, 0.62, 0.1, -1.4, 1.3, 0x4a3a24, 0xbfae74));
  k.height = 6.6; k.rim = 0x9dffc0; k.rimPower = 0.65; k.stride = 1.8;
};
