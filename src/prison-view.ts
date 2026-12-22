import * as T from 'three';
import type { ViewDeps } from './encounter-view';
import type { Unit } from './engine/types';
import { SummitFight } from './encounters/hyjal';
import { summitJobs } from './encounters/hyjal-jobs';
import { prisonJobs, type PrisonFight, type PrisonId, type PrisonReview } from './encounters/prison';
import { figure, raider, type Figurine } from './scene/hyjal-figures';
import { marker, PrisonFigure, prisonHall } from './scene/prison';
import { Summit, THEMES } from './scene/summit';
import type { Ambience } from './scene/world';
import { release } from './scene/spider';

const up = new T.Vector3(0, 1, 0);
/** A burst of light where a boss changes shape. */
function flash(d: ViewDeps<PrisonReview>, u: Unit) { d.vfx.wave(new T.Vector3(u.x, 0.4, u.z), 7, 0xd8b8ff, { flat: true, duration: 0.7 }); }
export class PrisonView {
  private root: T.Group;
  private status: HTMLElement;
  private task: string;
  private oldZoom: number;
  private figures = new Map<Unit, Figurine>();
  /** Which sculpted figure stands for a unit now: some bosses change shape. */
  private worn = new Map<Unit, string>();
  private summit: Summit | null = null;
  private raiders: Figurine[] = [];
  /** Whoever holds the boss when it is not you. */
  private tank: Figurine | null = null;
  /** The room's own light, if it has one. */
  readonly light: Ambience | null = null;
  private markers = new Map<string, T.Group>();
  constructor(private f: PrisonFight, private d: ViewDeps<PrisonReview>) {
    this.oldZoom = d.controls.camDist;
    d.controls.camDist = Math.max(f.id === 'ravus' ? 21 : 19, this.oldZoom);
    d.controls.snapZoom();
    if (f instanceof SummitFight) {
      this.summit = new Summit(THEMES[f.summit]);
      this.light = this.summit.light;
      this.root = this.summit.root;
    } else this.root = prisonHall(f);
    d.scene.add(this.root);
    this.status = d.hud.encounterStatus();
    this.status.classList.add('trial-status');
    this.task = (f instanceof SummitFight ? summitJobs(f.summit) : prisonJobs(f.id as PrisonId)).choices.find(j => j.id === f.role.job)!.description;
    f.onImpact = (p, r, color) => {
      this.figures.get(f instanceof SummitFight ? f.assignedBoss : f.boss)?.attack();
      if (r > 0.1) d.vfx.wave(new T.Vector3(p.x, 0.28, p.z), r, color, { flat: true, duration: 0.55 });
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
  /** The raid: a raider at each place, turned to the boss, walking when the place moves. */
  private crowd(f: SummitFight, dt: number, time: number) {
    while (this.raiders.length < f.raiders.length) {
      const r = raider(this.raiders.length);
      this.raiders.push(r);
      this.root.add(r.root);
    }
    this.raiders.forEach((r, i) => {
      const to = f.raiders[i];
      r.root.visible = !!to;
      if (!to) return;
      const u = r.unit!, dx = to.x - u.x, dz = to.z - u.z, gap = Math.hypot(dx, dz), step = 6.4 * dt;
      if (gap > 20 || !dt || gap <= step) { u.x = to.x; u.z = to.z; }
      else { u.x += dx * step / gap; u.z += dz * step / gap; }
      const face = gap > 0.6 ? Math.atan2(dx, dz) : Math.atan2(f.assignedBoss.x - u.x, f.assignedBoss.z - u.z);
      u.facing = face;
      if (f.phase && !f.over && Math.random() < dt * 0.5) r.attack();
      r.update(dt, time);
      r.root.visible = true;
    });
    const held = f.tanked;
    if (!this.tank) { this.tank = raider(0); this.root.add(this.tank.root); }
    this.tank.root.visible = !!held;
    if (!held) return;
    const u = this.tank.unit!, reach = held.radius + 1.7, to = { x: held.x + reach * Math.sin(held.facing), z: held.z + reach * Math.cos(held.facing) }, gap = Math.hypot(to.x - u.x, to.z - u.z), step = 7 * dt;
    if (gap > 20 || !dt || gap <= step) { u.x = to.x; u.z = to.z; } else { u.x += (to.x - u.x) * step / gap; u.z += (to.z - u.z) * step / gap; }
    u.facing = Math.atan2(held.x - u.x, held.z - u.z);
    if (f.phase && !f.over && Math.random() < dt * 0.6) this.tank.attack();
    this.tank.update(dt, time);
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
    for (const { unit, shape, figure: name } of f.figures) {
      let dummy = this.figures.get(unit);
      if (dummy && name && this.worn.get(unit) !== name) {
        // Another form: the new figure takes the old one's place in the Tab order.
        const next = figure(name, unit), entry = enemies.find(e => e.unit === unit);
        release(dummy.root);
        this.root.add(next.root);
        this.figures.set(unit, next);
        this.worn.set(unit, name);
        if (entry) entry.dummy = next;
        flash(this.d, unit);
        dummy = next;
      }
      if (!dummy) {
        dummy = name ? figure(name, unit) : new PrisonFigure(unit, shape);
        if (name) this.worn.set(unit, name);
        this.root.add(dummy.root);
        this.figures.set(unit, dummy);
        // Put each rescue immediately after its boss in the Tab order.
        if (shape === 'raider' && !name) {
          const i = enemies.findIndex(e => f.bosses.includes(e.unit) && e.unit.x * unit.x > 0);
          enemies.splice(i + 1, 0, { unit, dummy });
        }
        else enemies.push({ unit, dummy });
      }
      if (f instanceof SummitFight) dummy.casting = !!f.casting(unit);
      dummy.setSelected(unit === this.d.combat.target);
      dummy.update(dt, time);
    }
  }
  update(dt: number, time: number) {
    this.sync(dt, time);
    const f = this.f;
    this.summit?.update(time);
    if (f instanceof SummitFight) this.crowd(f, dt, time);
    for (const g of this.markers.values()) g.visible = false;
    const serial = new Map<string, number>();
    for (const q of f.cues) {
      if (this.summit && q.sign === 'friend') continue;
      // Ground that grows keeps one marker a size: whole tenths of a meter.
      const type = [q.sign, Math.round(q.r * 10) / 10, q.color, q.arc ?? 0].join('/');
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
      if (q.sign === 'cone' && q.end) g.rotation.y = Math.atan2(q.end.x - q.x, q.end.z - q.z);
      else if (q.end) {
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
