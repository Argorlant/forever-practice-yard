import * as T from 'three';
import type { ViewDeps } from './encounter-view';
import { cone, deepsJobs, type DeepsFight, type DeepsReview, smash, splash, storm, yd } from './encounters/deeps';
import { cavern, field, Sentinel } from './scene/deeps';
import { release, ring } from './scene/spider';

function shard(color: number) {
  return new T.Mesh(new T.OctahedronGeometry(), new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.34 }));
}

export class DeepsView {
  private root: T.Group;
  private sentinel: Sentinel;
  private status: HTMLElement;
  private trail = new T.Group();
  private marker = ring(1.6, 0xffda57, 0.22);
  private stormRing = ring(storm, 0x97e5ff, 0.24);
  private danger = field(smash, 0xff5036);
  private arc = new T.Mesh(new T.CircleGeometry(cone, 48, -Math.PI * 0.75, Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xff492e, opacity: 0.52, transparent: true, depthWrite: false }));
  private impacts = [field(splash, 0xff753a), field(splash, 0xff753a)];
  private allies = [ring(splash, 0x83ceff, 0.07), ring(splash, 0x83ceff, 0.07)];
  private shots = [shard(0xd3faff), shard(0xd3faff)];
  private hint = shard(0xffc955);
  private task: string;
  private oldZoom: number;
  private tank = new T.Group();
  constructor(private f: DeepsFight, private d: ViewDeps<DeepsReview>) {
    this.oldZoom = d.controls.camDist;
    d.controls.camDist = Math.max(14, this.oldZoom);
    this.root = cavern(f.ice);
    this.status = d.hud.encounterStatus();
    this.sentinel = new Sentinel(f.boss, f.ice);
    this.arc.rotation.x = -Math.PI / 2;
    this.arc.position.y = 0.072;
    this.sentinel.root.add(this.arc);
    this.marker.position.y = 0.1;
    this.stormRing.position.y = 0.08;
    this.hint.scale.set(0.31, 0.62, 0.31);
    this.root.add(this.sentinel.root, this.danger, this.marker, this.hint, this.stormRing, this.trail,
      ...this.impacts, ...this.shots, ...this.allies, this.tank);
    for (const ally of [...this.allies, this.tank]) {
      const body = shard(ally === this.tank ? 0xffbb56 : 0x7eddf5);
      body.position.y = 0.82;
      body.scale.set(0.45, 0.95, 0.45);
      const head = shard(0xf1e3cc);
      head.position.y = 1.9;
      head.scale.setScalar(0.31);
      const pawn = new T.Group();
      pawn.add(body, head);
      if (ally !== this.tank) pawn.rotation.x = Math.PI / 2;
      ally.add(pawn);
    }
    d.scene.add(this.root);
    d.enemies.push({ dummy: this.sentinel, unit: f.boss });
    this.task = deepsJobs(f.id).choices.find(j => j.id === f.role.job)!.description;
    f.onImpact = name => {
      this.sentinel.attack();
      if (name === 'Swing') return;
      const b = f.boss;
      const points = f.markers.length ? f.markers : [b];
      for (const p of points) d.vfx.wave(new T.Vector3(p.x, 0.38, p.z),
        f.markers.length ? splash : name === 'Furious Smash' ? smash : name === 'Geode Pulse' ? 38 : 6,
        f.ice ? 0x91deff : 0xeb91ff, { flat: true, duration: 0.62 });
    };
    f.onEnd = result => { this.status.hidden = true; d.hud.setJob(null); d.onEnd(result); };
  }
  reset() {
    this.status.hidden = false;
    this.d.hud.setJob(this.task);
    for (const child of [...this.trail.children]) release(child);
    this.update(0, 0);
  }
  dispose() {
    this.d.controls.camDist = this.oldZoom;
    this.status.remove();
    this.d.hud.setJob(null);
    this.d.enemies.length = 0;
    release(this.root);
  }
  update(dt: number, time: number) {
    const f = this.f, b = f.boss, name = f.next[1];
    this.sentinel.moving = f.moving;
    this.sentinel.charging = f.casting;
    this.sentinel.setSelected(b === this.d.combat.target && b.health > 0);
    this.sentinel.update(dt, time);
    this.arc.visible = f.casting && name === 'Crystal Breaker';
    this.danger.visible = this.stormRing.visible = f.pulling;
    this.danger.position.set(b.x, 0.028, b.z);
    this.stormRing.position.set(b.x, 0.095, b.z);
    while (this.trail.children.length < f.zones.length) {
      const z = f.zones[this.trail.children.length];
      const pool = field(z.r, f.ice ? 0x41bfff : 0xe257ff, 0.39);
      pool.position.set(z.x, 0, z.z);
      for (let j = 0; j < 7; j++) {
        const m = shard(f.ice ? 0x93ddff : 0xcc72ff);
        const r = f.ice ? z.r * 0.88 : 1.5;
        m.position.set(Math.cos(j * 2.4) * r, 0.14, Math.sin(j * 2.4) * r);
        m.scale.set(0.78, f.ice ? 0.72 : 3 + j / 2, 0.78);
        m.rotation.set(j * 0.09, j, 0.4);
        pool.add(m);
      }
      this.trail.add(pool);
    }
    this.tank.visible = !!f.phase && !f.yourTurn && !f.pulling;
    this.tank.position.set(b.x + 4.8 * Math.sin(b.facing), 0, b.z + 4.8 * Math.cos(b.facing));
    this.allies.forEach((a, i) => {
      a.visible = f.ice;
      a.position.set(f.allies[i].x, 0.06, f.allies[i].z);
      const p = f.markers[i], m = this.impacts[i], shot = this.shots[i];
      m.visible = shot.visible = !!p;
      if (!p) return;
      m.position.set(p.x, 0.05, p.z);
      const k = 1 - f.left / f.next[2];
      const toss = name === 'Snowlder Toss';
      shot.scale.set(0.71, toss ? 0.71 : 1.32, 0.71);
      shot.rotation.y = time * 6;
      shot.position.set(b.x + k * (p.x - b.x), toss ? (1 - k) * (5 + k * 24) : 0.26, b.z + k * (p.z - b.z));
    });
    const spot = f.spot;
    this.marker.visible = this.hint.visible = !!f.phase && !!f.tank && !f.pulling;
    this.marker.position.set(spot.x, 0.1, spot.z);
    this.hint.position.set(spot.x, 1.7 + Math.sin(time * 5) * 0.2, spot.z);
    if (f.over) return;
    const countdown = f.left.toFixed(1) + 's';
    let action = !f.phase ? 'First kills · Hit the boss or use PULL 10' : name + '  ' + countdown;
    let danger = false;
    const notes: string[] = [];
    if (f.tank && !f.pulling) {
      notes.push(f.yourTurn ? 'Gold ring · Take front' : 'Swap · Move behind');
      if (f.casting && f.next[3] && !f.correct) danger = true;
    }
    if (f.stacks) notes.push(f.ice ? 'Bitter Cold ×' + f.stacks :
      'Jagged Wounds ×' + f.stacks + ' · ' + Math.ceil(f.woundUntil - f.t) + 's');
    if (f.pulling) {
      action = 'Frigid Squall → Smash  ' + f.smashIn.toFixed(1) + 's';
      danger = f.gap <= smash;
      notes.push((danger ? 'Run out! ' : 'Hold outside! ') + (f.gap / yd).toFixed(1) + ' / 20 yd');
    } else if (f.casting && name === 'Snowlder Toss') notes.push('Leave the orange circle!');
    else if (f.casting && name === 'Stalagmite Upheaval') notes.push('Spread 5 yd from allies');
    else if (this.arc.visible && !f.yourTurn) { notes.push(f.correct ? 'Safe · Stay behind' : 'Clear the cone!'); danger = !f.correct; }
    else if (f.moving) notes.push('Follow clockwise');
    if (f.danger) { notes.push(f.ice ? 'Leave the ice!' : 'Leave the crystal!'); danger = true; }
    const label = [action, notes.join(' · ')].filter(Boolean).join('\n');
    if (label !== this.status.textContent) this.status.textContent = label;
    this.status.classList.toggle('danger', danger);
  }
}
