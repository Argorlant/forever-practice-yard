import * as T from 'three';
import type { Unit } from './engine/types';
import type { ViewDeps } from './encounter-view';
import { poolRadius, trialJobs, type TrialFight, type TrialReview } from './encounters/trials';
import { cavern, field, piece, stone } from './scene/deeps';
import { release, ring } from './scene/spider';
import { TrialFigure } from './scene/trials';

export class TrialView {
  private root: T.Group;
  private status: HTMLElement;
  private oldZoom: number;
  private task: string;
  private figures = new Map<Unit, TrialFigure>();
  private pools = new T.Group();
  private priority = ring(1.58, 0xffdb47, 0.22);
  private pointer = new T.Mesh(new T.ConeGeometry(0.39, 0.69, 4), new T.MeshBasicMaterial({ color: 0xffda52 }));
  private warning = ring(2.9, 0xff693b, 0.26);
  constructor(private f: TrialFight, private d: ViewDeps<TrialReview>) {
    this.oldZoom = d.controls.camDist;
    d.controls.camDist = Math.max(14, this.oldZoom);
    this.root = cavern(f.well, f.well ? { glow: 0x55edd9, floor: 0x1b354c, rock: 0x153565 } :
      { glow: 0x9eef8e, floor: 0x3f453a, rock: 0x314339 });
    this.status = d.hud.encounterStatus();
    this.status.classList.add('trial-status');
    this.task = trialJobs(f.id).choices.find(j => j.id === f.role.job)!.description;
    for (const a of f.allies) {
      const ally = new T.Group();
      ally.position.set(a.x, 0, a.z);
      ally.add(ring(f.spread, 0x98d9ff, 0.08));
      piece(ally, new T.OctahedronGeometry(), stone(0x559fcc, 0x10365c), 0, 0.92, 0, 0.48, 0.96, 0.48);
      piece(ally, new T.IcosahedronGeometry(), stone(0xe2faff, 0x466991), 0, 1.95, 0, 0.31, 0.31, 0.31);
      this.root.add(ally);
    }
    if (f.tank && f.well) this.root.add(ring(6, 0xffd376, 0.1));
    this.pointer.rotation.x = Math.PI;
    this.root.add(this.priority, this.pointer, this.warning, this.pools);
    d.scene.add(this.root);
    f.onImpact = (p, radius, color) => {
      this.figures.get(f.boss)?.attack();
      d.vfx.wave(new T.Vector3(p.x, 0.27, p.z), radius, color, { flat: true, duration: 0.65 });
    };
    f.onEnd = result => { this.status.hidden = true; d.hud.setJob(null); d.onEnd(result); };
  }
  reset() {
    this.status.hidden = false;
    this.d.hud.setJob(this.task);
    this.update(0, 0);
  }
  dispose() {
    this.d.controls.camDist = this.oldZoom;
    this.status.remove();
    this.d.hud.setJob(null);
    this.d.enemies.length = 0;
    release(this.root);
  }
  private sync() {
    const f = this.f, enemies = this.d.enemies;
    for (const [unit, figure] of this.figures) {
      if (unit === f.boss || f.adds.some(a => a.unit === unit)) continue;
      release(figure.root);
      this.figures.delete(unit);
      const i = enemies.findIndex(e => e.unit === unit);
      if (i >= 0) enemies.splice(i, 1);
    }
    for (const { unit, kind } of [...f.adds, { unit: f.boss, kind: f.well ? 'well' as const : 'idol' as const }]) {
      if (this.figures.has(unit)) continue;
      const dummy = new TrialFigure(unit, kind);
      this.root.add(dummy.root);
      this.figures.set(unit, dummy);
      // Pick smaller targets first when projected over the boss.
      enemies.splice(Math.max(0, enemies.length - 1), 0, { dummy, unit });
    }
    while (this.pools.children.length > f.pools.length) release(this.pools.children[0]);
    while (this.pools.children.length < f.pools.length) {
      const pool = field(poolRadius, 0x39ff82, 0.54);
      const inner = ring(poolRadius * 0.67, 0xbaffab, 0.07);
      inner.position.y = 0.08;
      pool.add(inner);
      this.pools.add(pool);
    }
    f.pools.forEach((p, i) => this.pools.children[i].position.set(p.x, 0.04, p.z));
  }
  update(dt: number, time: number) {
    this.sync();
    const f = this.f, target = f.priority;
    for (const [unit, figure] of this.figures) {
      figure.setSelected(unit === this.d.combat.target);
      figure.update(dt, time);
    }
    this.priority.visible = this.pointer.visible = !!target;
    if (target) {
      this.priority.position.set(target.x, 0.08, target.z);
      this.pointer.position.set(target.x, 4.61 + 0.16 * Math.sin(time * 6), target.z);
    }
    const left = f.nextCast - f.t;
    this.warning.visible = !!f.phase && left <= (f.well ? 2 : 3);
    this.warning.material.opacity = 0.6 + 0.36 * Math.sin(time * 10);
    if (f.over) return;
    const cast = (f.well ? 'Flood' : 'Chain Lightning') + ' ' + Math.ceil(left) + 's';
    const notes: string[] = [];
    let action = 'First kills · Attack or use PULL 10';
    let danger = false;
    if (f.phase) {
      if (f.well) {
        action = 'Power ×' + f.stacks + ' · ' + cast + ' · Enrage ' + Math.max(0, Math.ceil(300 - f.t)) + 's';
        if (f.exposed) notes.push('Return to melee!');
        else if (f.tank && f.nextPress - f.t <= 4) notes.push('Press ' + Math.ceil(f.nextPress - f.t) + 's');
        if (f.nextPower - f.t <= 3) notes.push('Power in ' + Math.ceil(f.nextPower - f.t) + 's');
        if (f.stacks >= (f.role.job === 'focus' ? 5 : 15)) notes.push(f.pools.length ? 'Cleanse in green' : f.role.job === 'boss' ? 'Wait for green' : 'Kill a Tear');
        else if (f.stacks) notes.push('Free casts · +' + f.stacks * 3 + '% haste');
        danger = f.exposed || f.stacks >= 20 || left <= 2;
      } else {
        action = (target ? 'Focus ' + target.name : 'Attack Elder') + ' · ' + cast;
        if (f.wind) notes.push('Wind +' + f.wind * 10 + '%');
        if (f.phase === 2) notes.push('Resurgence');
        const pack = f.adds.filter(a => a.kind === 'rumble');
        if (pack.length) notes.push('Rumblers ' + (f.role.job === 'gather' ? pack.filter(a => a.gathered).length + '/' : '') + pack.length);
        if (f.nextWave - f.t <= 5) notes.push('Totems ' + Math.ceil(f.nextWave - f.t) + 's');
        danger = target?.name === 'Crushing Waters';
      }
      if (f.crowded) {
        notes.push(f.well ? 'Spread 8 yd!' : 'Spread 5 yd!');
        danger = true;
      }
    }
    const label = [action, notes.join(' · ')].filter(Boolean).join('\n');
    if (this.status.textContent !== label) this.status.textContent = label;
    this.status.classList.toggle('danger', danger);
    this.status.classList.toggle('engaged', !!f.phase);
  }
}
