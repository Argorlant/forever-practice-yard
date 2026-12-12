// Barrow Deeps, ours. Generate the cave once per visit without consuming
// any combat rolls. Web spokes sag between their anchors on the rock.
import * as THREE from 'three';
import { DEN } from '../encounters/khalith';

export function spiderDen() {
  const root = new THREE.Group();
  let seed = 55;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tau = 2 * Math.PI, r = DEN.radius;
  const polar = (a: number, d: number, h = 0) => new THREE.Vector3(Math.sin(a) * d, h, Math.cos(a) * d);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(r + 6, 80), new THREE.MeshStandardMaterial({ color: 0x383047 }));
  floor.rotation.x = -Math.PI / 2;
  root.add(floor, new THREE.HemisphereLight(0xc4deff, 0x8853aa, 1.55));
  const stamp = new THREE.Object3D();
  function scatter(geometry: THREE.BufferGeometry, material: THREE.Material, n: number, place: (i: number) => number) {
    const batch = new THREE.InstancedMesh(geometry, material, n);
    const tint = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const color = place(i);
      stamp.updateMatrix();
      batch.setMatrixAt(i, stamp.matrix);
      batch.setColorAt(i, tint.setHex(color));
    }
    root.add(batch);
  }
  const stone = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  scatter(new THREE.DodecahedronGeometry(), stone, 340, i => {
    const wall = i < 72;
    stamp.position.copy(polar(i * tau / 72, wall ? r + 4 : 4 + 26 * Math.sqrt(rand()), wall ? 3 : -0.045));
    stamp.rotation.set(0, rand() * 3, 0);
    if (wall) stamp.scale.set(4 + 2 * rand(), 10 + rand() * 9, 4 + rand());
    else stamp.scale.set(0.3 + rand() * 2, 0.06 + rand() * 0.018, 0.3 + rand() * 1.2);
    return wall ? (i % 2 ? 0x302440 : 0x232139) : (i % 3 ? 0x423951 : 0x312c45);
  });
  scatter(new THREE.ConeGeometry(1, 1, 6), stone, 160, i => {
    const down = i % 2 === 0;
    stamp.position.copy(polar(i * tau / 160, r + rand() * 3, down ? 10 : 0));
    stamp.rotation.set(down ? Math.PI : 0, rand() * 3, rand() * 0.45);
    stamp.scale.set(1, 4 + rand() * 11, 1);
    return 0x453555;
  });
  scatter(new THREE.OctahedronGeometry(), new THREE.MeshStandardMaterial({ emissive: 0x0e665f }), 90, i => {
    const a = Math.floor(i / 5) * tau / 18;
    stamp.position.copy(polar(a + rand() * 0.095, r - 0.6 + rand(), 0.45));
    stamp.scale.set(0.35, 0.9 + rand() * 2.6, 0.35);
    stamp.rotation.set(rand() - 0.5, a, rand() - 0.5);
    return i % 2 ? 0x70ebca : 0x258cad;
  });
  const silk: THREE.Vector3[] = [];
  for (let i = 0; i < 14; i++) {
    const a = i * tau / 14;
    const center = polar(a, r - 2, 4 + rand() * 2);
    const anchors = Array.from({ length: 16 }, (_, j) =>
      polar(a + 0.235 * Math.cos(j * tau / 16), r + 0.6, Math.max(0, center.y + 7 * Math.sin(j * tau / 16))));
    for (let j = 0; j < anchors.length; j++) {
      const end = anchors[j], next = anchors[(j + 1) % anchors.length];
      silk.push(center, end);
      for (let k = 1; k <= 8; k++) {
        const p = center.clone().lerp(end, k / 9), q = center.clone().lerp(next, k / 9);
        const mid = p.clone().lerp(q, 0.5).lerp(center, 0.055);
        silk.push(p, mid, mid, q);
      }
    }
    // Strands trail from the walls towards the center of the nest.
    for (let j = 0; j < 6; j++) silk.push(polar(a, r, 0.08), polar(a + 0.44 * (rand() - 0.5), 5 + rand() * 15, 0.05));
  }
  root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(silk),
    new THREE.LineBasicMaterial({ color: 0xb6d4ff, transparent: true, opacity: 0.32 })));
  return root;
}
