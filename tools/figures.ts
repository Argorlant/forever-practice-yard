import * as T from 'three';
import { figure, figureNames } from '../src/scene/hyjal-figures';
import { newUnit } from './figure-unit';
import { Summit, THEMES } from '../src/scene/summit';
import { Sentinel } from '../src/scene/deeps';
import { ONYXIA_LOOK, ProceduralDragon } from '../src/scene/dragon';
import type { EnemyView } from '../src/scene/enemy';
import { PrisonFigure } from '../src/scene/prison';
import { Spider } from '../src/scene/spider';
import { TrialFigure } from '../src/scene/trials';
import type { Unit } from '../src/engine/types';

/** The bosses of the other raids, for the menu's pictures. Onyxia is the site's own drawing, not a game file. */
const older: Record<string, (u: Unit) => EnemyView> = {
  onyxia: (u) => { const d = new ProceduralDragon(17, ONYXIA_LOOK); d.root.position.set(u.x, 0, u.z); d.root.rotation.y = u.facing; return { root: d.root, pickables: d.pickables, update: (dt: number, t: number) => d.update(dt, t) } as unknown as EnemyView; },
  chillhowl: (u) => new Sentinel(u, true), amethrax: (u) => new Sentinel(u, false),
  tangleclaw: (u) => new TrialFigure(u, 'idol'), well: (u) => new TrialFigure(u, 'well'), khalith: (u) => new Spider(u, 'khalith'),
  dellynar: (u) => new PrisonFigure(u, 'clock'), ravus: (u) => new PrisonFigure(u, 'sun'), sonya: (u) => new PrisonFigure(u, 'wing'), umbrinoth: (u) => new PrisonFigure(u, 'forge'),
};

const q = new URLSearchParams(location.search);
const portrait = q.get('portrait');
const names = portrait ? [portrait] : q.get('only')?.split(',') ?? figureNames;
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(Number(q.get('dpr') ?? 1));
r.setSize(innerWidth, innerHeight);
r.outputColorSpace = T.SRGBColorSpace;
r.toneMapping = T.ACESFilmicToneMapping;
document.body.append(r.domElement);
const scene = new T.Scene();
scene.background = new T.Color(portrait ? 0x1d1610 : 0x2a2622);
scene.add(new T.HemisphereLight(0x9fb3d9, 0x4a3a2c, 1.25));
const sun = new T.DirectionalLight(0xffd9a8, 2.3); sun.position.set(6, 10, 9); scene.add(sun);
const rim = new T.DirectionalLight(0x9fc0ff, 1.5); rim.position.set(-8, 7, -8); scene.add(rim);
const cols = Number(q.get('cols') ?? Math.ceil(Math.sqrt(names.length * 1.5))), gap = Number(q.get('gap') ?? 9);
const list = names.map((name, i) => {
  const unit = newUnit(i, ((i % cols) - (cols - 1) / 2) * gap, -Math.floor(i / cols) * gap, Number(q.get('turn') ?? 0.45));
  const f = older[name] ? older[name](unit) : figure(name, unit);
  scene.add(f.root);
  return f;
});
const rows = Math.ceil(names.length / cols);
const camera = new T.PerspectiveCamera(portrait ? 26 : 34, innerWidth / innerHeight, 0.1, 300);
const box = new T.Box3();
if (portrait) {
  for (const f of list) f.root.updateMatrixWorld(true), older[names[0]] ? box.setFromObject(f.root) : f.pickables.forEach((p) => box.expandByObject(p));
  const size = box.getSize(new T.Vector3()), at = box.getCenter(new T.Vector3());
  const zoom = Number(q.get('zoom') ?? 1), up = Number(q.get('up') ?? 0.62);
  const target = new T.Vector3(at.x + Number(q.get('dx') ?? 0), box.min.y + size.y * up, at.z);
  const d = Math.max(size.y * 0.62, size.x * 0.42) / Math.tan(13 * Math.PI / 180) / zoom;
  camera.position.set(target.x, target.y + d * 0.06, target.z + d);
  camera.lookAt(target);
} else {
  const w = cols * gap, d = Math.max(w / 2 / Math.tan(17 * Math.PI / 180) / camera.aspect, 16);
  camera.position.set(0, 9 + rows * 1.5, d + 4);
  camera.lookAt(0, 2.8, -(rows - 1) * gap / 2);
}
const room = q.get('room');
if (room) {
  const s = new Summit(THEMES[room]), l = s.light;
  scene.add(s.root);
  scene.fog = new T.Fog(l.fog, l.near, l.far);
  const h = scene.children.find((o) => o instanceof T.HemisphereLight) as T.HemisphereLight;
  h.color.setHex(l.hemi); h.groundColor.setHex(l.ground); h.intensity = l.hemiPower;
  sun.color.setHex(l.sun); sun.intensity = l.sunPower; sun.position.set(-16, 18, -20);
  rim.color.setHex(l.rim); rim.intensity = l.rimPower; rim.position.set(-12, 6, 30);
  camera.fov = 55; camera.updateProjectionMatrix();
  camera.position.set(3, 7.5, -21); camera.lookAt(0, 3.4, 4);
}
const start = Number(q.get('t') ?? 1.3);
document.getElementById('n')!.textContent = portrait ? '' : names.join(' · ');
for (let t = 0; t < start; t += 1 / 30) for (const f of list) f.update(1 / 30, t);
let last = performance.now(), t = start;
const loop = () => {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!portrait) { t += dt; for (const f of list) f.update(dt, t); }
  r.render(scene, camera);
  requestAnimationFrame(loop);
};
loop();
