import * as T from 'three';
import type { ViewDeps } from './encounter-view';
import type { Unit } from './engine/types';
import { prisonJobs, type PrisonFight, type PrisonReview } from './encounters/prison';
import { marker, PrisonFigure, prisonHall } from './scene/prison';
import { release } from './scene/spider';

const up = new T.Vector3(0, 1, 0);
export class PrisonView {
  private root: T.Group;
  private status: HTMLElement;
  private task: string;
  private oldZoom: number;
  private figures = new Map<Unit, PrisonFigure>();
  private markers = new Map<string, T.Group>();
  constructor(private f: PrisonFight, private d: ViewDeps<PrisonReview>) {
    this.oldZoom = d.controls.camDist;
    d.controls.camDist = Math.max(f.id === 'ravus' ? 21 : 19, this.oldZoom);
    d.controls.snapZoom();
    this.root = prisonHall(f);
    d.scene.add(this.root);
    this.status = d.hud.encounterStatus();
    this.status.classList.add('trial-status');
    this.task = prisonJobs(f.id).choices.find(j => j.id === f.role.job)!.description;
    f.onImpact = (p, r, color) => {
      this.figures.get(f.boss)?.attack();
      d.vfx.wave(new T.Vector3(p.x, 0.28, p.z), r, color, { flat: true, duration: 0.55 });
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
  private sync(dt: number, time: number) {
    const f = this.f, enemies = this.d.enemies;
    for (const [unit, figure] of this.figures) {
      if (f.figures.some(a => a.unit === unit)) continue;
      release(figure.root);
      this.figures.delete(unit);
      const i = enemies.findIndex(e => e.unit === unit);
      if (i >= 0) enemies.splice(i, 1);
    }
    for (const { unit, shape } of f.figures) {
      let dummy = this.figures.get(unit);
      if (!dummy) {
        dummy = new PrisonFigure(unit, shape);
        this.root.add(dummy.root);
        this.figures.set(unit, dummy);
        // Put each rescue immediately after its boss in the Tab order.
        if (shape === 'raider') {
          const i = enemies.findIndex(e => f.bosses.includes(e.unit) && e.unit.x * unit.x > 0);
          enemies.splice(i + 1, 0, { unit, dummy });
        }
        else enemies.push({ unit, dummy });
      }
      dummy.setSelected(unit === this.d.combat.target);
      dummy.update(dt, time);
    }
  }
  update(dt: number, time: number) {
    this.sync(dt, time);
    const f = this.f;
    for (const g of this.markers.values()) g.visible = false;
    const serial = new Map<string, number>();
    for (const q of f.cues) {
      const type = [q.sign, q.r, q.color].join('/');
      const n = serial.get(type) ?? 0;
      serial.set(type, n + 1);
      const key = type + '/' + n;
      let g = this.markers.get(key);
      if (!g) {
        g = marker(q);
        this.markers.set(key, g);
        this.root.add(g);
      }
      g.visible = true;
      g.position.set(q.x, 0.045, q.z);
      if (q.end) {
        const dir = new T.Vector3(q.end.x - q.x, 0, q.end.z - q.z);
        g.position.addScaledVector(dir, 0.5);
        g.position.y = q.r === 0.16 ? 0.24 : 1.48;
        g.scale.y = dir.length();
        if (g.scale.y) g.quaternion.setFromUnitVectors(up, dir.normalize());
      }
      if (q.sign === 'rain') {
        for (let i = 0; i < g.children.length; i++) g.children[i].position.y = 8 - ((time * 11 + i * 3.7) % 8);
      }
      if (q.sign === 'ball' || q.sign === 'arrow') g.rotation.y = time * 2;
    }
    if (f.over) return;
    const label = [f.title, f.detail].filter(Boolean).join('\n');
    if (this.status.textContent !== label) this.status.textContent = label;
    this.status.classList.toggle('danger', f.danger);
    this.status.classList.toggle('engaged', !!f.phase);
  }
}
