import * as T from 'three';
import { slashAngle } from '../encounters/umbrinoth';
import type { Cue, Shape } from '../encounters/prison';
import { piece, stone } from './deeps';
import { ring } from './spider';

const tau = 2 * Math.PI;
const shine = (color: number) => new T.MeshBasicMaterial({ color });
export const forgePalette = { forge: 0xafff47, spark: 0xff922b, hound: 0xca8aff, guard: 0xff434f };
export function isForge(shape: Shape): shape is keyof typeof forgePalette { return shape in forgePalette; }

// A floating furnace in an articulated basalt frame. Each construct owns its resources.
export function forgeModel(shape: keyof typeof forgePalette, body: T.Group, wheel: T.Group, arms: T.Group[]) {
  const rock = new T.DodecahedronGeometry(), shard = new T.OctahedronGeometry();
  const obsidian = stone(0x242536, 0x080913), bronze = stone(0xcf8340, 0x48230d);
  const heat = shine(forgePalette[shape]), white = shine(0xf8ffcc), shell = stone(0x3b4a48, 0x0c1611);
  if (shape === 'forge') {
    wheel.position.set(0, 4.74, -1.8);
    piece(body, rock, obsidian, 0, 4.08, 0, 2.63, 2.94, 1.85);
    piece(body, rock, bronze, 0, 4.66, -0.68, 2.4, 2.22, 1.5);
    piece(body, rock, shell, 0, 4.7, -0.9, 2.19, 2.04, 1.42);
    piece(wheel, new T.TorusGeometry(1.37, 0.19, 8, 24), bronze, 0, 0, -0.43);
    piece(wheel, new T.TorusGeometry(1.15, 0.066, 6, 36), heat, 0, 0, -0.49);
    piece(body, shard, heat, 0, 4.73, -2.38, 0.83, 1.1, 0.58);
    piece(body, shard, white, 0, 4.73, -2.79, 0.41, 0.78, 0.29);
    for (let i = 0; i < 12; i++) {
      const a = tau * i / 12;
      piece(wheel, shard, i % 3 ? obsidian : heat, 1.59 * Math.sin(a), 1.59 * Math.cos(a), -0.48,
        0.27, i % 3 ? 0.48 : 0.65, 0.18).rotation.z = -a;
    }
    for (let i = 0; i < 3; i++) {
      const r = 1.66 - i * 0.29;
      piece(body, new T.CylinderGeometry(r, r - 0.21, 0.51, 8), i === 0 ? bronze : obsidian, 0, 2.61 - i * 0.69, 0);
      piece(body, new T.CylinderGeometry(r - 0.2, r - 0.24, 0.16, 8), heat, 0, 2.3 - i * 0.69, 0);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = s * (0.77 + i * 1.06), y = 6.47 - i * 0.34;
        piece(body, shard, bronze, x, y, 0.3, 0.78, 1.6, 0.74).rotation.z = -s * (0.32 + 0.25 * i);
        piece(body, shard, heat, x * 1.21, y + 1.35, 0.25, 0.37, 1.17, 0.41).rotation.z = -s * (0.38 + 0.15 * i);
      }
      const arm = new T.Group();
      arm.position.set(s * 3.13, 4.72, 0.12);
      body.add(arm);
      arms.push(arm);
      piece(arm, rock, bronze, 0, 0, 0, 1.52, 1.39, 1.32);
      piece(arm, rock, shell, s * 0.13, 0.04, -0.35, 1.4, 1.19, 1.31);
      piece(arm, shard, heat, s * 0.14, 0.07, -1.5, 0.38, 0.68, 0.34);
      piece(arm, rock, obsidian, s * 0.65, -1.62, -0.62, 0.94, 1.08, 1.02);
      piece(arm, rock, bronze, s * 0.76, -2.27, -1.31, 1.12, 0.69, 1.12);
      for (let i = 0; i < 3; i++)
        piece(arm, shard, shell, s * (0.23 + 0.52 * i), -2.97, -1.56, 0.41, 0.99, 0.65).rotation.x = 0.33;
    }
    return;
  }
  if (shape === 'spark') {
    piece(body, rock, obsidian, 0, 1.35, 0, 0.83, 0.84, 0.8);
    piece(body, shard, heat, 0, 1.39, -0.56, 0.62, 0.58, 0.45);
    for (const s of [-1, 1]) piece(body, shard, bronze, s * 0.72, 1.99, 0, 0.26, 0.76, 0.31).rotation.z = -s * 0.62;
    piece(body, shard, heat, 0, 0.62, 0, 0.26, 0.63, 0.26);
  } else if (shape === 'hound') {
    piece(body, rock, shell, 0, 0.82, 0, 0.81, 0.68, 1.31);
    piece(body, rock, obsidian, 0, 0.87, -0.96, 0.83, 0.68, 0.68);
    for (const s of [-1, 1]) {
      piece(body, shard, heat, s * 0.36, 1, -1.5, 0.3, 0.18, 0.19);
      piece(body, shard, heat, s * 0.47, 1.47, 0.26, 0.19, 0.78, 0.32).rotation.x = 0.55;
      for (const z of [-0.65, 0.68]) piece(body, shard, bronze, s * 0.68, 0.41, z, 0.28, 0.57, 0.36);
    }
  } else {
    piece(body, rock, obsidian, 0, 2.1, 0, 1.42, 2.12, 1.26);
    piece(body, shard, bronze, 0, 2.57, -1.05, 1.17, 1.68, 0.53);
    piece(body, shard, heat, 0, 2.57, -1.4, 0.57, 1.08, 0.42);
    for (const s of [-1, 1]) piece(body, shard, shell, s * 1.48, 2.14, 0, 0.63, 2.27, 0.86).rotation.z = -s * 0.21;
  }
}

export function forgeCue(g: T.Group, q: Cue, mat: T.MeshBasicMaterial) {
  if (q.sign === 'slash') {
    const from = Math.PI / 2 - slashAngle, length = slashAngle * 2;
    const paint = new T.MeshBasicMaterial({ color: q.color, transparent: true, opacity: 0.34, depthWrite: false });
    piece(g, new T.CircleGeometry(q.r, 48, from, length), paint, 0, 0.035, 0).rotation.x = -Math.PI / 2;
    piece(g, new T.RingGeometry(q.r - 0.14, q.r, 48, 1, from, length), mat, 0, 0.04, 0).rotation.x = -Math.PI / 2;
    for (const s of [-1, 1]) piece(g, new T.BoxGeometry(0.11, 0.02, q.r), mat,
      s * q.r * Math.sin(slashAngle) / 2, 0.05, -q.r * Math.cos(slashAngle) / 2).rotation.y = -s * slashAngle;
  } else if (q.sign === 'rain') {
    // No circle on the floor: it hits everyone wherever they stand.
    const rock = new T.OctahedronGeometry();
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 13) * q.r;
      piece(g, rock, mat, r * Math.cos(a), i / 2, r * Math.sin(a), 0.13, 0.52, 0.13).rotation.z = 0.25;
    }
  } else if (q.sign === 'portal') {
    piece(g, new T.TorusGeometry(q.r, 0.19, 6, 28), mat, 0, q.r + 0.2, 0);
    piece(g, new T.CircleGeometry(q.r, 30), new T.MeshBasicMaterial({ color: 0x73ee53, opacity: 0.35,
      transparent: true, depthWrite: false, side: T.DoubleSide }), 0, q.r + 0.2, 0);
  } else {
    g.add(ring(q.r, q.color, 0.19));
    const rock = new T.DodecahedronGeometry(), basalt = stone(0x422537, 0x500d00);
    for (let i = 0; i < 3; i++) {
      piece(g, rock, basalt, 0, 1 + i * 1.17, 0, 1.15, 0.83, 1.16);
      piece(g, rock, mat, 0, 1.61 + i * 1.17, 0, 0.98, 0.35, 0.99);
    }
  }
}
