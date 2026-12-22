// The rooms of Hyjal Summit, built in code: one painted floor, a sky and a ring
// of scenery per boss, all merged, with a few drifting motes. Nothing in them
// blocks the way unless the fight says so.
import * as T from 'three';
import { Joint, Kit, type P3 } from './sculpt';
import { shroom } from './hyjal-bosses';
import { seeded, type Ambience } from './world';

type Rnd = () => number;
export interface Theme {
  /** Floor color by distance from the middle (m), angle and a stable random number per tile. */
  floor: (r: number, a: number, n: number) => number;
  /** What lies past the edge of the floor. */
  beyond: number;
  /** The floor ends in a drop this deep, or in water. */
  edge: 'cliff' | 'water' | 'ground';
  radius: number;
  sky: [number, number];
  stars?: number;
  moon?: { color: number; size: number; at: P3 };
  light: Ambience;
  props: (j: Joint, rnd: Rnd) => void;
  motes: { color: number; n: number; size: number; fall: number; drift: number };
}

const TAU = 2 * Math.PI;
const mix = (a: number, b: number, k: number) => new T.Color(a).lerp(new T.Color(b), Math.max(0, Math.min(1, k))).getHex();
const spot = (r: number, a: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
/** Patches of something else on the ground, -1 to 1. */
const wave = (r: number, a: number) => {
  const [x, z] = spot(r, a);
  return Math.sin(x * 0.31 + 1.7 * Math.sin(z * 0.19 + 1)) * Math.cos(z * 0.34 + 1.4 * Math.sin(x * 0.17));
};

/** A great tree's trunk with roots, no crown in sight. */
function trunk(j: Joint, rnd: Rnd, x: number, z: number, r: number, h: number, bark: number, moss: number): void {
  j.limb(bark, [x, -1, z], [x + (rnd() - 0.5) * 3, h, z + (rnd() - 0.5) * 3], r, r * 0.55, { rough: 0.12, sides: 9 });
  for (let i = 0; i < 6; i++) {
    const [dx, dz] = spot(1, i / 6 * TAU + rnd());
    j.horn(i % 2 ? bark : moss, [[x + dx * r * 0.6, r * 1.5, z + dz * r * 0.6], [x + dx * r * 1.4, r * 0.45, z + dz * r * 1.4], [x + dx * r * 2.5, -0.2, z + dz * r * 2.5]], r * 0.34, 0.08);
  }
}
function pine(j: Joint, rnd: Rnd, x: number, z: number, h: number, green: number, snow?: number): void {
  j.limb(0x4a3524, [x, 0, z], [x, h * 0.35, z], h * 0.045, h * 0.035, { sides: 5 });
  for (let i = 0; i < 4; i++) {
    const y = h * (0.22 + 0.2 * i), r = h * (0.24 - 0.05 * i);
    j.limb(green, [x, y, z], [x, y + h * 0.3, z], r, 0.02, { sides: 7, rough: 0.14 });
    if (snow) j.limb(snow, [x + rnd() * 0.1, y + h * 0.1, z], [x, y + h * 0.31, z], r * 0.66, 0.02, { sides: 7, rough: 0.2 });
  }
}
function column(j: Joint, x: number, z: number, h: number, r: number, stone: number, trim: number, broken: boolean, moss?: number): void {
  const top = broken ? h * 0.55 : h;
  for (let i = 0; i < Math.ceil(top / 1.8); i++) j.limb(stone, [x, i * 1.8, z], [x, Math.min(top, i * 1.8 + 1.72), z], r * (1 - 0.01 * i), r * (0.99 - 0.01 * i), { sides: 10, rough: broken ? 0.05 : 0.015 });
  j.limb(trim, [x, 0, z], [x, 0.55, z], r * 1.4, r * 1.25, { sides: 10 });
  if (!broken) { j.limb(trim, [x, top, z], [x, top + 0.6, z], r * 1.15, r * 1.5, { sides: 10 }); }
  if (moss) j.ball(moss, x, top + (broken ? 0 : 0.6), z, r * 1.2, 0.3, r * 1.2, { rough: 0.4 });
}
const rock = (j: Joint, rnd: Rnd, x: number, y: number, z: number, s: number, color: number) =>
  j.add(new T.DodecahedronGeometry(1, 0).scale(s * (0.8 + rnd() * 0.6), s * (0.7 + rnd() * 0.8), s * (0.8 + rnd() * 0.6)).rotateY(rnd() * 6).translate(x, y, z), color, { rough: 0.12 });
const crystal = (j: Joint, rnd: Rnd, x: number, y: number, z: number, s: number, color: number, glow = false) => {
  for (let i = 0; i < 4; i++) j.gem(color, x + (rnd() - 0.5) * s, y + s * (0.3 + rnd() * 0.5), z + (rnd() - 0.5) * s, s * 0.26, s * (0.7 + rnd() * 0.8), s * 0.26, { rot: [(rnd() - 0.5) * 0.8, rnd() * 3, (rnd() - 0.5) * 0.8], glow });
};
/** Something every so often around the edge. */
function ringOf(n: number, r: number, rnd: Rnd, each: (x: number, z: number, a: number, i: number) => void, wobble = 0): void {
  for (let i = 0; i < n; i++) { const a = (i + (rnd() - 0.5) * wobble) / n * TAU; const [x, z] = spot(r + (rnd() - 0.5) * wobble * 4, a); each(x, z, a, i); }
}
/** Flagstones: rings of slabs with darker joints. */
const slabs = (r: number, a: number, n: number, light: number, dark: number, ringEvery = 3.4) => {
  const row = Math.floor(r / ringEvery), seam = r % ringEvery < 0.55;
  const count = Math.max(6, Math.round(row * 6)), side = ((a / TAU) * count + row * 0.5) % 1 < 0.06;
  return seam || (side && r > ringEvery) ? mix(dark, light, 0.18) : mix(dark, light, 0.62 + 0.38 * n);
};

const night = (fog: number, near: number, far: number, hemi: number, ground: number, power = 1.15): Ambience => ({ fog, near, far, hemi, ground, hemiPower: power, sun: 0xcfdcff, sunPower: 1.7, rim: 0x9fc0ff, rimPower: 1.3 });

export const THEMES: Record<string, Theme> = {
  // The Rootspire: a round platform high in the World Tree's roots.
  bandalar: {
    floor: (r, a, n) => r > 34 ? mix(0x4e6b34, 0x6e8a44, n) : Math.abs(r - 20) < 0.7 || Math.abs(r - 9) < 0.5 ? 0xa9c06a : mix(slabs(r, a, n, 0x9a9078, 0x5c5546), 0x5f7d3a, wave(r, a) > 0.45 ? 0.75 : 0.05),
    beyond: 0x31452a, edge: 'cliff', radius: 41, sky: [0x5c8fa6, 0xe6d9a0],
    light: { fog: 0x9fae84, near: 45, far: 170, hemi: 0xd6ecc8, ground: 0x4a4a2c, hemiPower: 1.35, sun: 0xffe2a6, sunPower: 2.5, rim: 0xffc27a, rimPower: 1.2 },
    props: (j, rnd) => {
      ringOf(9, 47, rnd, (x, z, a, i) => {
        const [bx, bz] = spot(60, a + 0.25), h = 15 + 9 * rnd();
        j.horn(i % 2 ? 0x6b5236 : 0x5a442c, [[bx, -26, bz], [x * 1.04, -4, z * 1.04], [x, h * 0.6, z], [x * 0.84, h, z * 0.84], [x * 0.62, h * 1.12, z * 0.62]], 2.6, 0.5, { sides: 8 });
        for (let k = 0; k < 4; k++) j.ball(k % 2 ? 0x6f9a3e : 0x5a8234, x * (0.7 + 0.08 * k), h * (1.1 + 0.03 * k), z * (0.7 + 0.08 * k), 3.4, 2, 3.4, { rough: 0.35 });
      });
      ringOf(26, 40.5, rnd, (x, z, _a, i) => i % 3 ? j.ball(0x5f8a34, x, 0.3, z, 1.1 + rnd(), 0.7, 1.1, { rough: 0.35 }) : rock(j, rnd, x, 0.3, z, 1.2, 0x8a8270), 0.6);
    },
    motes: { color: 0xc9e07a, n: 90, size: 0.16, fall: 0.7, drift: 1.2 },
  },
  // Mire and mist; you see little past 30 yards.
  gloomlurker: {
    floor: (r, a, n) => wave(r * 1.3, a) > 0.3 ? mix(0x223a3a, 0x2e5553, n) : mix(0x2f3a28, 0x4a5636, n),
    beyond: 0x1c2a28, edge: 'ground', radius: 44, sky: [0x24413f, 0x4f7a74],
    light: { fog: 0x3d6460, near: 17, far: 58, hemi: 0x9fd6cc, ground: 0x23302a, hemiPower: 1.25, sun: 0xbfe6d6, sunPower: 1.4, rim: 0x7fe0d0, rimPower: 1.4 },
    props: (j, rnd) => {
      ringOf(13, 39, rnd, (x, z) => trunk(j, rnd, x, z, 1.7 + rnd() * 1.5, 22, 0x33402f, 0x4a6b3a), 0.9);
      ringOf(22, 31, rnd, (x, z, _a, i) => i % 2 ? shroom(j, [x, 0, z], 1 + rnd() * 1.4, i % 4 === 1 ? 0x57d9c8 : 0x7a5c40, i % 4 === 1) : rock(j, rnd, x, 0.1, z, 0.9, 0x44503c), 1);
      ringOf(40, 26, rnd, (x, z) => { for (let k = 0; k < 3; k++) j.horn(0x71824a, [[x + k * 0.2, 0, z], [x + k * 0.25, 0.8, z + 0.1], [x + k * 0.4, 1.4 + rnd(), z + 0.3]], 0.05, 0.01, { sides: 4 }); }, 1);
    },
    motes: { color: 0xbff5e6, n: 130, size: 0.3, fall: 0.1, drift: 1.6 },
  },
  // Gharalis' stone island: water all around washes the miasma off.
  gharalis: {
    floor: (r, a, n) => r > 24 ? mix(0x1f4a55, 0x2f6a72, n) : r > 22.6 ? 0x3b4a44 : mix(slabs(r, a, n, 0x7e8876, 0x3f4a44), 0x4b6b45, wave(r, a) > 0.35 ? 0.7 : 0),
    beyond: 0x1d4550, edge: 'water', radius: 43, sky: [0x1f3c4e, 0x6f9a92],
    light: { fog: 0x35595c, near: 28, far: 95, hemi: 0xb6e0d8, ground: 0x2c4038, hemiPower: 1.25, sun: 0xe2f0d0, sunPower: 1.8, rim: 0xb07dff, rimPower: 1.1 },
    props: (j, rnd) => {
      for (let i = 0; i < 4; i++) {
        const [x, z] = spot(20.5, (i + 0.5) / 4 * TAU);
        j.limb(0x6e7a6c, [x, 0, z], [x, 1.7, z], 0.75, 0.5, { sides: 8 });
        j.limb(0x8a9684, [x, 1.7, z], [x, 2.0, z], 0.85, 0.95, { sides: 8 });
        j.ball(0xc9f4ff, x, 2.5, z, 0.5, 0.5, 0.5, { glow: true });
      }
      ringOf(12, 41, rnd, (x, z) => trunk(j, rnd, x, z, 1.5 + rnd(), 18, 0x3d4a38, 0x55703c), 0.8);
      ringOf(18, 31, rnd, (x, z, _a, i) => i % 3 ? j.gem(0x6aa35a, x, 0.05, z, 0.9 + rnd() * 0.6, 0.05, 0.8 + rnd() * 0.5) : rock(j, rnd, x, -0.1, z, 1.3, 0x56645a), 1);
    },
    motes: { color: 0xd6b8ff, n: 60, size: 0.2, fall: -0.25, drift: 0.9 },
  },
  // Where Kathris went: a burial glade under a cold moon.
  kathris: {
    floor: (r, a, n) => Math.abs(r - 15) < 0.45 || Math.abs(r - 28) < 0.45 ? 0x5fa8c4 : mix(0x26303f, 0x3d4a5c, n * 0.8 + (wave(r, a) > 0.2 ? 0.2 : 0)),
    beyond: 0x182130, edge: 'ground', radius: 44, sky: [0x0d1626, 0x35506e], stars: 260, moon: { color: 0xdcecff, size: 11, at: [-70, 62, 120] },
    light: night(0x24384c, 20, 90, 0x9fc4ea, 0x2a3040),
    props: (j, rnd) => {
      ringOf(26, 33, rnd, (x, z, a, i) => {
        if (i % 4 === 0) { column(j, x, z, 7, 0.75, 0x67748a, 0x8595ac, i % 8 === 0, 0x3f5a4a); return; }
        j.box(0x6c7788, x, 0.8, z, 1.1, 1.7, 0.32, { rot: [(rnd() - 0.5) * 0.25, a, (rnd() - 0.5) * 0.2] });
        j.ball(0x6c7788, x, 1.65, z, 0.55, 0.5, 0.17, { rot: [0, a, 0] });
        if (i % 3 === 0) j.gem(0x7fe6ff, x + 0.9, 0.35, z, 0.13, 0.3, 0.13, { glow: true });
      }, 0.5);
      ringOf(14, 42, rnd, (x, z) => trunk(j, rnd, x, z, 1.1 + rnd(), 17, 0x2b3040, 0x33483f), 0.9);
    },
    motes: { color: 0xa8e8ff, n: 90, size: 0.18, fall: -0.4, drift: 0.8 },
  },
  // Everything here is being eaten.
  ancient: {
    floor: (r, a, n) => wave(r, a) > 0.5 ? mix(0x8a5a2c, 0xa8743a, n) : mix(0x3f3524, 0x5c4c30, n),
    beyond: 0x2a2318, edge: 'ground', radius: 44, sky: [0x4a3a26, 0xb88a4a],
    light: { fog: 0x7a5c36, near: 24, far: 85, hemi: 0xf0d6a0, ground: 0x3f301e, hemiPower: 1.25, sun: 0xffcf8a, sunPower: 2.1, rim: 0xffa85a, rimPower: 1.2 },
    props: (j, rnd) => {
      ringOf(13, 41, rnd, (x, z, _a, i) => { trunk(j, rnd, x, z, 1.6 + rnd() * 1.2, i % 3 ? 16 : 5, 0x4a3b2c, 0x6c6a34); shroom(j, [x * 0.94, 2.5 + rnd() * 3, z * 0.94], 1.2, 0xd98a3d); }, 0.8);
      ringOf(24, 33, rnd, (x, z, _a, i) => shroom(j, [x, 0, z], 0.8 + rnd() * 2.2, [0xc46a2c, 0xe6cf9a, 0xffc65c][i % 3], i % 3 === 2, [0, 0, (rnd() - 0.5) * 0.4]), 1);
    },
    motes: { color: 0xffd98a, n: 160, size: 0.17, fall: -0.2, drift: 1.1 },
  },
  // Ruins where a war did not end.
  battalion: {
    floor: (r, a, n) => Math.abs(r - 14) < 0.5 || Math.abs(r - 26) < 0.5 ? 0xc9a04a : mix(slabs(r, a, n, 0x8f8a9c, 0x4a475a), 0x4f6a4a, wave(r, a) > 0.6 ? 0.7 : 0),
    beyond: 0x2b2a3a, edge: 'ground', radius: 44, sky: [0x1a1a34, 0x7a5a6a], stars: 160, moon: { color: 0xffe6b8, size: 9, at: [60, 70, 120] },
    light: { ...night(0x4a4258, 32, 115, 0xc9c0e6, 0x3c3340, 1.2), sun: 0xffe0b0, rim: 0xffc861 },
    props: (j, rnd) => {
      ringOf(16, 35, rnd, (x, z, a, i) => {
        column(j, x, z, 10, 1.05, 0x9a95ab, 0xb9b3c9, i % 3 === 1, i % 3 === 1 ? 0x55704a : undefined);
        if (i % 3 === 2) {
          const [nx, nz] = spot(35, a + TAU / 16);
          j.limb(0x9a95ab, [x, 10.9, z], [nx, 10.9, nz], 0.55, 0.55, { sides: 4 });
        }
      });
      ringOf(10, 39, rnd, (x, z, a, i) => {
        j.limb(0x6b4a2a, [x, 0, z], [x, 7, z], 0.13, 0.1, { sides: 5 });
        j.sheet(i % 2 ? 0x4a3f8a : 0x2f5a86, x, 6.6, z, 1.9, 1.7, 3.6, { torn: 0.35, rot: [0, a + Math.PI, 0] });
        j.gem(0xe9f0ff, x * 0.995, 5.2, z * 0.995, 0.35, 0.5, 0.1, { rot: [0, a, 0] });
      }, 0.3);
      ringOf(12, 30, rnd, (x, z) => { j.limb(0x9aa7b5, [x, 0, z], [x + rnd() - 0.5, 1.6, z + rnd() - 0.5], 0.09, 0.07, { sides: 4 }); rock(j, rnd, x + 1, 0, z + 1, 0.7, 0x7a7688); }, 1);
    },
    motes: { color: 0xffcf70, n: 140, size: 0.13, fall: -0.5, drift: 1.4 },
  },
  // A moonwell glade at dusk, a storm coming in.
  sylvestris: {
    floor: (r, a, n) => r < 5.5 ? (r > 4.7 ? 0xb9a6d6 : mix(0x6d5a96, 0x8a74b8, n)) : Math.abs(r - 22) < 0.5 ? 0xa58ad0 : mix(0x3a4a44, 0x566a52, n * 0.8 + (wave(r, a) > 0.3 ? 0.25 : 0)),
    beyond: 0x2a2e44, edge: 'ground', radius: 44, sky: [0x231a48, 0xc4688a], stars: 140, moon: { color: 0xffe9c9, size: 13, at: [30, 64, 130] },
    light: { fog: 0x6a4a78, near: 34, far: 120, hemi: 0xd8c0f0, ground: 0x34384a, hemiPower: 1.25, sun: 0xffc9b0, sunPower: 2, rim: 0xd89aff, rimPower: 1.4 },
    props: (j, rnd) => {
      ringOf(11, 38, rnd, (x, z) => {
        const h = 9 + rnd() * 5;
        j.horn(0x4f4466, [[x, 0, z], [x * 1.02, h * 0.5, z * 1.02], [x * 0.95, h, z * 0.95]], 0.9, 0.4, { sides: 7 });
        for (let k = 0; k < 5; k++) j.ball([0x7a4f9a, 0x9a62b0, 0x5f3f86][k % 3], x * 0.95 + (rnd() - 0.5) * 6, h + (rnd() - 0.3) * 3, z * 0.95 + (rnd() - 0.5) * 6, 2.4, 1.6, 2.4, { rough: 0.35 });
      }, 0.7);
      ringOf(8, 28, rnd, (x, z, a) => {
        j.limb(0xb0a0cc, [x, 0, z], [x, 2.4, z], 0.3, 0.22, { sides: 6 });
        j.horn(0xd8caf0, [[x + 0.5 * Math.cos(a), 3.5, z - 0.5 * Math.sin(a)], [x - 0.35 * Math.cos(a), 3.2, z + 0.35 * Math.sin(a)], [x - 0.35 * Math.cos(a), 2.7, z + 0.35 * Math.sin(a)], [x + 0.5 * Math.cos(a), 2.4, z - 0.5 * Math.sin(a)]], 0.05, 0.05, { glow: true });
      });
    },
    motes: { color: 0xe9c0ff, n: 110, size: 0.17, fall: 0.5, drift: 1.8 },
  },
  // An observatory: the moon's phases around the floor.
  anara: {
    floor: (r, a, n) => {
      const phase = Math.floor(a / TAU * 8), cx = spot(26, (phase + 0.5) / 8 * TAU), here = spot(r, a), d = Math.hypot(here[0] - cx[0], here[1] - cx[1]);
      if (d < 3.6) return ((here[0] - cx[0]) * Math.cos((phase + 0.5) / 8 * TAU) - (here[1] - cx[1]) * Math.sin((phase + 0.5) / 8 * TAU)) > (phase - 3.5) * 0.95 ? 0xdcecff : 0x3a2866;
      if (r < 7) return Math.sin(a) > 0 ? mix(0xaec4ee, 0xd6e4ff, n) : mix(0x35245e, 0x4b3480, n);
      return Math.abs(r - 7.3) < 0.5 || Math.abs(r - 20.5) < 0.45 || Math.abs(r - 31.5) < 0.45 ? 0xb9c8e6 : slabs(r, a, n, 0x5a6590, 0x2f365a);
    },
    beyond: 0x151a34, edge: 'cliff', radius: 41, sky: [0x080b1e, 0x3a3f7a], stars: 700, moon: { color: 0xf2f8ff, size: 20, at: [0, 78, 130] },
    light: night(0x272e58, 45, 170, 0xc0d0ff, 0x30345a, 1.3),
    props: (j, rnd) => {
      ringOf(12, 38.5, rnd, (x, z, a, i) => {
        column(j, x, z, 8.5, 0.8, 0xaab6d8, 0xd2dcf2, false);
        j.ball(i % 2 ? 0xdff0ff : 0x9a4fff, x, 10.3, z, 0.75, 0.75, 0.75, { glow: true });
        const [nx, nz] = spot(38.5, a + TAU / 12);
        if (i % 3) j.horn(0xaab6d8, [[x, 9, z], [(x + nx) / 2 * 1.02, 10.6, (z + nz) / 2 * 1.02], [nx, 9, nz]], 0.3, 0.3);
      });
      for (let i = 0; i < 14; i++) { const [x, z] = spot(52 + rnd() * 25, rnd() * TAU); rock(j, rnd, x, -8 + rnd() * 24, z, 2 + rnd() * 3, 0x3f4670); }
    },
    motes: { color: 0xdfeaff, n: 120, size: 0.14, fall: 0.3, drift: 0.5 },
  },
  // A frozen lake with Ala'ro's ice in the middle.
  minderel: {
    floor: (r, a, n) => r > 31 ? mix(0x2a6a8c, 0x3f88a8, n) : r > 29.6 ? 0xe6f4ff : wave(r, a) > 0.42 ? mix(0xe9f4ff, 0xffffff, n) : mix(0x9cc9de, 0xbfe2f0, n),
    beyond: 0x215a7a, edge: 'water', radius: 44, sky: [0x3f6f9a, 0xd8e9f4],
    light: { fog: 0xa9c9de, near: 40, far: 130, hemi: 0xe6f4ff, ground: 0x5a7a8c, hemiPower: 1.1, sun: 0xfff0d8, sunPower: 1.7, rim: 0x9fdcff, rimPower: 1.1 },
    props: (j, rnd) => {
      ringOf(12, 30.5, rnd, (x, z, _a, i) => crystal(j, rnd, x, 0, z, 1.4 + rnd() * 1.6, i % 2 ? 0x9fd8f0 : 0xd2f0ff), 0.8);
      for (const s of [-1, 1]) { j.limb(0xd6ecf8, [s * 37, -0.5, 6], [s * 37, 1.6, 6], 5, 4.4, { sides: 9, rough: 0.06 }); crystal(j, rnd, s * 39, 1.6, 8, 2.4, 0x8fd0f0); }
      ringOf(26, 54, rnd, (x, z) => pine(j, rnd, x, z, 9 + rnd() * 8, 0x35594e, 0xeef6ff), 0.9);
      ringOf(9, 78, rnd, (x, z) => j.limb(0x7f95ab, [x, -4, z], [x, 26 + rnd() * 22, z], 20, 0.5, { sides: 6, rough: 0.14 }), 0.8);
    },
    motes: { color: 0xffffff, n: 190, size: 0.14, fall: 1.3, drift: 1.2 },
  },
  // A ledge in the Southern Peaks. The wind wants you off it.
  stillwind: {
    floor: (r, a, n) => r > 32.5 ? mix(0x8fa3b5, 0xb6c6d4, n) : wave(r * 1.2, a) > 0.1 ? mix(0xdbe7f0, 0xf6fbff, n) : mix(0x8b9aa8, 0xaebccb, n),
    beyond: 0x6f8598, edge: 'cliff', radius: 36, sky: [0x3a5a80, 0xc9d8e6],
    light: { fog: 0xa3b8cc, near: 30, far: 120, hemi: 0xdcebff, ground: 0x5c6c7e, hemiPower: 1.1, sun: 0xfff2e0, sunPower: 1.7, rim: 0xbfe0ff, rimPower: 1.2 },
    props: (j, rnd) => {
      ringOf(20, 34.5, rnd, (x, z, _a, i) => { if (i % 5 !== 2) rock(j, rnd, x, 0.2, z, 1 + rnd() * 1.4, i % 2 ? 0x8697a8 : 0xe3edf5); }, 0.6);
      ringOf(11, 74, rnd, (x, z) => { const h = 20 + rnd() * 34, w = 13 + rnd() * 9; j.limb(0x66798c, [x, -34, z], [x, h, z], w, 0.6, { sides: 6, rough: 0.12 }); j.limb(0xf2f8ff, [x, h * 0.45, z], [x, h + 0.6, z], w * 0.4, 0.5, { sides: 6, rough: 0.16 }); }, 0.9);
      ringOf(5, 31, rnd, (x, z, a) => {
        j.limb(0x5a4430, [x, 0, z], [x, 5, z], 0.13, 0.09, { sides: 5 });
        j.sheet(0x8a3f4a, x, 4.8, z, 0.7, 0.35, 3, { torn: 0.5, rot: [1.1, a, 0] });
      }, 0.4);
      for (const s of [-1, 1]) pine(j, rnd, s * 29, 14, 8, 0x3a5a54, 0xf4faff);
    },
    motes: { color: 0xffffff, n: 260, size: 0.13, fall: 1.6, drift: 5 },
  },
  // The Emerald Antechamber: a green hall, a ramp to the door.
  council: {
    floor: (r, a, n) => Math.abs(r - 11) < 0.5 || Math.abs(r - 24) < 0.5 ? 0x8fe08a : (r < 24 && Math.abs(((a / TAU) * 8) % 1 - 0.5) < 0.05) ? 0x6fbf6a : slabs(r, a, n, 0x567a5a, 0x26402f),
    beyond: 0x16261c, edge: 'ground', radius: 44, sky: [0x0f241a, 0x2f6a44],
    light: { fog: 0x2a5238, near: 34, far: 115, hemi: 0xb6f0c0, ground: 0x2a4030, hemiPower: 1.25, sun: 0xe6ffd0, sunPower: 1.9, rim: 0x7dffa0, rimPower: 1.2 },
    props: (j, rnd) => {
      ringOf(14, 38, rnd, (x, z, a, i) => {
        j.horn(0x5a4a30, [[x, 0, z], [x * 1.02, 8, z * 1.02], [x * 0.86, 16, z * 0.86], [x * 0.35, 21, z * 0.35]], 1.6, 0.4, { sides: 7 });
        j.horn(0x4f7a3a, [[x * 0.97, 0, z * 0.97], [x * 0.99, 5, z * 0.99], [x * 0.9, 13, z * 0.9]], 0.4, 0.1);
        if (i % 2) crystal(j, rnd, x * 0.92, 0, z * 0.92, 1.8, 0x6fffa0, true);
        const [nx, nz] = spot(41, a + TAU / 28);
        j.box(0x2f4a38, nx, 5, nz, 17.5, 11, 1, { rot: [0, a + TAU / 28, 0] });
      });
    },
    motes: { color: 0xa8ffb0, n: 120, size: 0.16, fall: -0.35, drift: 0.8 },
  },
  // Nythus' dream: islands of green over nothing.
  nythus: {
    floor: (r, a, n) => wave(r, a) > 0.55 ? mix(0x4a2f7a, 0x7a4fb0, n) : r > 36 ? mix(0x2f6a4a, 0x4f9a62, n) : mix(0x23523c, 0x3f8a58, n),
    beyond: 0x1a1236, edge: 'cliff', radius: 41, sky: [0x170f38, 0x3fae86], stars: 420, moon: { color: 0xc98bff, size: 15, at: [-50, 70, 120] },
    light: { fog: 0x2f5a62, near: 40, far: 150, hemi: 0xb8ffd8, ground: 0x3a2a5a, hemiPower: 1.25, sun: 0xd8ffd0, sunPower: 1.9, rim: 0xc77dff, rimPower: 1.7 },
    props: (j, rnd) => {
      ringOf(16, 39, rnd, (x, z, _a, i) => {
        const h = 3 + rnd() * 6;
        j.horn(i % 2 ? 0x3b2f24 : 0x2f5a34, [[x * 1.05, -2, z * 1.05], [x, h * 0.7, z], [x * 0.9, h, z * 0.9], [x * 0.83, h * 0.55, z * 0.83]], 0.75, 0.08, { sides: 6 });
        for (let k = 0; k < 4; k++) j.limb(0xb9c98a, [x * (1.0 - 0.03 * k), h * (0.5 + 0.12 * k), z * (1.0 - 0.03 * k)], [x * (0.93 - 0.03 * k), h * (0.6 + 0.12 * k) + 0.7, z * (0.93 - 0.03 * k)], 0.13, 0, { sides: 4 });
      }, 0.8);
      for (let i = 0; i < 12; i++) {
        const [x, z] = spot(56 + rnd() * 30, i / 12 * TAU + rnd() * 0.4), y = -6 + rnd() * 22, s = 3 + rnd() * 4;
        j.limb(0x3a2f4a, [x, y - s * 1.7, z], [x, y, z], 0.4, s, { sides: 7, rough: 0.16 });
        j.ball(0x4fa862, x, y, z, s, s * 0.35, s, { rough: 0.3 });
        crystal(j, rnd, x, y + 0.4, z, 1.5, i % 2 ? 0xc77dff : 0x7dffb8, true);
      }
    },
    motes: { color: 0xc8ffd8, n: 170, size: 0.2, fall: -0.45, drift: 1.1 },
  },
  // The Wild King's seat: three gods look on.
  wildking: {
    floor: (r, a, n) => {
      if (r < 6.5) return r > 5.8 ? 0xc99a4a : mix(0x3f2f52, 0x5a4478, n);
      const arm = ((a / TAU) * 3) % 1;
      if (Math.abs(arm - 0.5) < 0.6 / r + 0.012 && r < 32) return [0xa46aff, 0x7fe6ff, 0xff7a7a][Math.floor((a / TAU) * 3) % 3];
      return Math.abs(r - 32.4) < 0.5 ? 0xc99a4a : mix(slabs(r, a, n, 0x6a6078, 0x322c40), 0x3f5a34, wave(r, a) > 0.5 ? 0.8 : 0);
    },
    beyond: 0x1d1a2a, edge: 'ground', radius: 44, sky: [0x14102a, 0x6a3f6a], stars: 260, moon: { color: 0xffd9b0, size: 12, at: [45, 75, 120] },
    light: { ...night(0x3c3050, 36, 125, 0xd0c0f0, 0x363044, 1.25), sun: 0xffe0c0, rim: 0xb48aff },
    props: (j, rnd) => {
      ringOf(12, 40, rnd, (x, z, _a, i) => {
        const h = 11 + rnd() * 8;
        j.horn(i % 2 ? 0x4a3a30 : 0x3a3028, [[x * 1.12, -1, z * 1.12], [x, h * 0.6, z], [x * 0.85, h, z * 0.85], [x * 0.6, h * 1.25, z * 0.6]], 1.7, 0.2, { sides: 7 });
        for (let k = 0; k < 5; k++) j.limb(0xb9a888, [x * (1 - 0.035 * k), h * (0.55 + 0.1 * k), z * (1 - 0.035 * k)], [x * (0.88 - 0.035 * k), h * (0.65 + 0.1 * k) + 0.8, z * (0.88 - 0.035 * k)], 0.22, 0, { sides: 4 });
      }, 0.4);
      // The throne, behind him.
      j.box(0x4a4058, 0, 1.2, 36.5, 7, 2.4, 5);
      for (let i = -4; i <= 4; i++) j.horn(0x5a4636, [[i * 0.75, 2, 38.5], [i * 0.95, 6, 38.8], [i * 1.7, 10 - Math.abs(i) * 0.7, 38.2]], 0.42, 0.05);
      // Spider, lizard and raven, each on its plinth.
      for (const [n, a] of [[0, 0.5], [1, 1.5], [2, 2.5]] as const) {
        const [x, z] = spot(35, a / 3 * TAU), c = [0xa46aff, 0x7fe6ff, 0xff7a7a][n];
        j.limb(0x6a6078, [x, 0, z], [x, 3, z], 2, 1.6, { sides: 8 });
        j.ball(0x4f4662, x, 4.6, z, 1.3, 1.1, 1.3, { rough: 0.14 });
        if (n === 0) for (let k = 0; k < 8; k++) { const [dx, dz] = spot(1, k / 8 * TAU); j.horn(0x4f4662, [[x, 4.7, z], [x + dx * 1.8, 6.1, z + dz * 1.8], [x + dx * 2.6, 3.2, z + dz * 2.6]], 0.22, 0.04); }
        if (n === 1) for (let k = 0; k < 5; k++) j.gem(0x4f4662, x, 6 + 0.2 * k, z - 1 + 0.5 * k, 0.15, 1, 0.35);
        if (n === 2) for (const s of [-1, 1]) for (let k = 0; k < 5; k++) j.gem(0x4f4662, x + s * (1 + 0.55 * k) * Math.cos(a / 3 * TAU), 5.6 - 0.1 * k, z - s * (1 + 0.55 * k) * Math.sin(a / 3 * TAU), 0.3, 1.4, 0.2);
        for (const s of [-0.4, 0.4]) j.gem(c, x * 0.965 + s * Math.cos(a / 3 * TAU), 4.9, z * 0.965 - s * Math.sin(a / 3 * TAU), 0.2, 0.2, 0.2, { glow: true });
      }
    },
    motes: { color: 0xd8b8ff, n: 120, size: 0.17, fall: 0.4, drift: 1 },
  },
};

export class Summit {
  readonly root = new T.Group();
  readonly light: Ambience;
  private motes: T.Points;
  private seed: Float32Array;
  constructor(private theme: Theme) {
    const rnd = seeded(4711);
    this.light = theme.light;
    this.root.add(this.floor(rnd), this.sky(rnd));
    const kit = new Kit(), scenery: T.Object3D[] = [];
    theme.props(kit.body, rnd);
    kit.body.bake(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: T.DoubleSide }), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), scenery);
    this.root.add(kit.body.group);
    const n = theme.motes.n;
    this.seed = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) this.seed[i] = rnd();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    this.motes = new T.Points(g, new T.PointsMaterial({ color: theme.motes.color, size: theme.motes.size, transparent: true, opacity: 0.8, depthWrite: false }));
    this.motes.frustumCulled = false;
    this.root.add(this.motes);
    this.update(0);
  }
  private floor(rnd: Rnd): T.Object3D {
    const { radius, floor, edge, beyond } = this.theme, g = new T.Group();
    const geo = new T.RingGeometry(0.01, radius, 120, Math.round(radius * 1.15)).toNonIndexed();
    const p = geo.attributes.position, c = new Float32Array(p.count * 3), color = new T.Color();
    // RingGeometry lies in x, y; laid flat its y becomes -z.
    // Two triangles to a tile, one color.
    for (let i = 0; i < p.count; i += 6) {
      let x = 0, z = 0;
      for (let k = 0; k < 6; k++) { x += p.getX(i + k) / 6; z -= p.getY(i + k) / 6; }
      const a = (Math.atan2(x, z) + TAU) % TAU;
      color.setHex(floor(Math.hypot(x, z), a, rnd()));
      for (let k = 0; k < 6; k++) c.set([color.r, color.g, color.b], (i + k) * 3);
    }
    geo.setAttribute('color', new T.BufferAttribute(c, 3));
    const top = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
    top.rotation.x = -Math.PI / 2;
    top.receiveShadow = true;
    g.add(top);
    const side = new T.MeshStandardMaterial({ color: beyond, roughness: 0.95, flatShading: true });
    if (edge === 'cliff') {
      const cliff = new T.Mesh(new T.CylinderGeometry(radius, radius * 0.45, 34, 48, 5, true), side);
      const q = cliff.geometry.attributes.position;
      for (let i = 0; i < q.count; i++) if (q.getY(i) < 16.9) { const k = 1 + 0.09 * Math.sin(i * 12.9); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); }
      cliff.geometry.computeVertexNormals();
      cliff.position.y = -17;
      g.add(cliff);
    } else {
      const far = new T.Mesh(new T.RingGeometry(radius - 0.5, 260, 64, 1), side);
      far.rotation.x = -Math.PI / 2;
      far.position.y = -0.06;
      g.add(far);
    }
    return g;
  }
  private sky(rnd: Rnd): T.Object3D {
    const { sky, stars, moon } = this.theme, g = new T.Group();
    const geo = new T.SphereGeometry(240, 32, 20), p = geo.attributes.position, c = new Float32Array(p.count * 3);
    const top = new T.Color(sky[0]), low = new T.Color(sky[1]), col = new T.Color();
    for (let i = 0; i < p.count; i++) { col.copy(low).lerp(top, Math.min(1, Math.max(0, p.getY(i) / 240 * 1.5 + 0.06))); c.set([col.r, col.g, col.b], i * 3); }
    geo.setAttribute('color', new T.BufferAttribute(c, 3));
    g.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })));
    if (stars) {
      const at = new Float32Array(stars * 3);
      for (let i = 0; i < stars; i++) { const [x, z] = spot(1, rnd() * TAU), y = 0.08 + rnd() * 0.92, r = Math.sqrt(1 - y * y); at.set([x * r * 230, y * 230, z * r * 230], i * 3); }
      const s = new T.BufferGeometry();
      s.setAttribute('position', new T.BufferAttribute(at, 3));
      g.add(new T.Points(s, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false })));
    }
    if (moon) {
      for (const [r, o] of [[1.9, 0.08], [1.35, 0.14], [1, 1]] as const) {
        const m = new T.Mesh(new T.CircleGeometry(moon.size * r, 40), new T.MeshBasicMaterial({ color: moon.color, transparent: true, opacity: o, fog: false, depthWrite: false }));
        m.position.set(...moon.at);
        m.lookAt(0, 0, 0);
        g.add(m);
      }
    }
    g.traverse((o) => { o.renderOrder = -10; o.frustumCulled = false; });
    return g;
  }
  update(t: number): void {
    const p = this.motes.geometry.attributes.position as T.BufferAttribute, m = this.theme.motes, s = this.seed;
    for (let i = 0; i < p.count; i++) {
      const a = s[i * 3], b = s[i * 3 + 1], c = s[i * 3 + 2];
      const y = ((b * 14 - t * m.fall * (0.6 + 0.8 * c)) % 14 + 14) % 14;
      p.setXYZ(i, (((a * 70 + t * m.drift * (0.4 + b)) % 70) + 70) % 70 - 35, y, c * 70 - 35 + 1.2 * Math.sin(t * 0.6 + i));
    }
    p.needsUpdate = true;
  }
}
