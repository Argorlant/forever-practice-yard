import * as THREE from 'three';
import type { ViewDeps } from './encounter-view';
import { DEN, type KhalithFight, type KhalithReview } from './encounters/khalith';
import { khalithJobs } from './encounters/khalith-jobs';
import type { Unit } from './engine/types';
import { Character } from './scene/character';
import { spiderDen } from './scene/den';
import type { ModelSource } from './scene/custom-model';
import { release, ring, Spider, type SpiderBoss, yardSpider } from './scene/spider';

export class KhalithView {
  private den = spiderDen();
  private figures = new Map<Unit, Spider>();
  private tank = new Character();
  private runner = new Character();
  private mark = ring(1, 0xffd24f);
  private frost = ring(1.85, 0x67dfff, 0.16);
  private beacon = ring(1, 0xff4754);
  private line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xff7068 }));
  private status: HTMLElement;
  private disposed = false;
  private swing = 0;
  private revision = { arrax: 0, khalith: 0 };

  constructor(private fight: KhalithFight, private d: ViewDeps<KhalithReview>) {
    const f = fight;
    this.status = d.hud.encounterStatus();
    this.line.frustumCulled = false;
    this.den.add(this.line, this.beacon, this.mark, this.frost);
    d.scene.add(this.den);
    this.add(f.boss, 'arrax');
    this.add(f.khalith, 'khalith');
    if (f.tankBot) {
      this.tank.root.position.set(DEN.tank.x, 0, DEN.tank.z);
      this.tank.root.rotation.y = Math.PI;
      this.dress(this.tank);
    }
    this.dress(this.runner);
    const say = (s: string) => d.hud.bossSay(s, 'emote');
    f.on('swing', u => this.figures.get(u)?.attack());
    f.on('pierce', casting => {
      if (!casting) this.figures.get(f.boss)?.attack();
    });
    f.on('gallows', () => this.figures.get(f.khalith)?.cast());
    f.on('blight', () => {
      this.figures.get(f.boss)?.cast();
      d.vfx.wave(new THREE.Vector3(f.boss.x, 0.6, f.boss.z), DEN.radius, 0x96ef46, { flat: true, duration: 0.85 });
      say('Ruinous Blight!');
    });
    f.on('fixate', target => { if (target.you) say('Khalith is chasing you! Run!'); });
    f.on('cocoon', x => {
      this.add(x.unit, 'silk');
      say(x.you ? 'Trapped! The raid is breaking you out.' : 'Free ' + x.target + ' from Coiled Gallows!');
    });
    f.on('free', x => this.remove(x.unit));
    f.on('frenzy', effect => say(effect === 'Berserk' ? 'Arrax goes berserk!' : 'Khalith enrages!'));
    f.on('end', review => {
      this.status.hidden = true;
      d.hud.setJob(null);
      d.onEnd(review);
    });
  }

  async setSpider(kind: SpiderBoss, source: ModelSource | null, turns: number): Promise<void> {
    const revision = ++this.revision[kind];
    const selected = source ?? await yardSpider(kind);
    if (this.disposed || revision !== this.revision[kind]) return;
    const unit = kind === 'arrax' ? this.fight.boss : this.fight.khalith;
    this.figures.get(unit)?.setModel(selected, source ? turns : 0);
  }

  private dress(body: Character): void {
    // Same free figure as the yard. Custom raid models are for Onyxia.
    const tank = body === this.tank;
    void body.load(this.d.modelUrl, tank ? this.d.whelpTankLook : this.d.healerLook).then(() => {
      if (this.disposed) return;
      if (tank) body.setWeapons('sword', null, { shield: true });
      else body.setWeapons('mace', null);
      this.d.scene.add(body.root);
    }).catch(() => { /* The target ring and line still work without a figure. */ });
  }

  private add(unit: Unit, kind: 'arrax' | 'khalith' | 'silk') {
    const dummy = new Spider(unit, kind);
    this.den.add(dummy.root);
    this.figures.set(unit, dummy);
    this.d.enemies.push({ dummy, unit });
  }

  private remove(u: Unit) {
    const body = this.figures.get(u);
    body?.dispose();
    this.figures.delete(u);
    const i = this.d.enemies.findIndex(e => e.unit === u);
    if (i >= 0) this.d.enemies.splice(i, 1);
  }

  reset(): void {
    const f = this.fight;
    for (const u of this.figures.keys()) if (!f.bosses.includes(u)) this.remove(u);
    this.status.hidden = false;
    const task = khalithJobs.choices.find(j => j.id === f.role.job)!;
    this.d.hud.setJob(task.name + ' · ' + task.description);
    this.update(0, 0);
  }

  dispose(): void {
    this.disposed = true;
    this.status.remove();
    this.d.hud.setJob(null);
    this.d.enemies.length = 0;
    this.tank.root.removeFromParent();
    this.runner.root.removeFromParent();
    for (const body of this.figures.values()) body.dispose();
    this.figures.clear();
    release(this.den);
  }

  update(dt: number, t: number): void {
    const f = this.fight, a = f.boss, k = f.khalith, target = f.fixate;
    for (const [u, body] of this.figures) {
      body.setSelected(u === this.d.combat.target && u.health > 0);
      body.update(dt, t);
    }
    if (f.tankBot) {
      const tank = f.tankPoint;
      this.tank.root.position.set(tank.x, 0, tank.z);
      this.tank.root.rotation.y = Math.atan2(a.x - tank.x, a.z - tank.z);
      this.tank.setLocomotion(target?.tank ? 'run' : f.phase && a.health > 0 ? 'ready' : 'idle', target?.tank ? 5.2 : 0);
      if (f.phase && a.health > 0 && (this.swing -= dt) <= 0) { this.tank.swing(); this.swing = 2; }
      this.tank.update(dt);
    }

    this.line.visible = this.beacon.visible = !!target && !f.over;
    this.runner.root.visible = !!target && !target.you && !target.tank;
    if (target) {
      const p = target.point, pos = this.runner.root.position;
      const attr = this.line.geometry.attributes.position;
      attr.setXYZ(0, k.x, 1.1, k.z);
      attr.setXYZ(1, p.x, 1.2, p.z);
      attr.needsUpdate = true;
      this.line.material.color.setHex(target.you ? 0xff384d : 0xffad7e);
      this.beacon.position.set(p.x, 0.08, p.z);
      this.beacon.scale.setScalar(1 + 0.1 * Math.sin(t * 7));
      if (this.runner.root.visible) {
        const moving = pos.x !== p.x || pos.z !== p.z;
        if (moving) this.runner.root.rotation.y = Math.atan2(p.x - pos.x, p.z - pos.z);
        pos.set(p.x, 0, p.z);
        this.runner.setLocomotion(moving ? 'run' : 'ready', moving ? 5.2 : 0);
        this.runner.update(dt);
      }
    }
    const slow = Math.round(100 * (1 - f.speed));
    this.frost.visible = slow > 0 && k.health > 0 && f.phase > 0 && !f.over;
    this.frost.position.set(k.x, 0.07, k.z);
    this.frost.material.opacity = 0.68 + 0.3 * Math.sin(t * 4);

    // For split duty, mark the spider behind on damage. For a rescue, mark the silk.
    const hp = (u: Unit) => u.health / u.maxHealth;
    const priority = f.role.job === 'tank' ? a : f.role.job === 'both' ? f.cocoons[0]?.unit ?? (hp(a) + 1e-7 >= hp(k) ? a : k) : k;
    this.mark.visible = priority.health > 0 && !f.over;
    this.mark.position.set(priority.x, 0.065, priority.z);
    this.mark.scale.setScalar((priority === a ? 4 : priority === k ? 2.55 : 1.2) + 0.06 * Math.sin(t * 5));

    const fullSpeed = k.health > 0 && f.phase > 0 && !f.over && f.role.job !== 'slow' && slow === 0;
    const info = [`Arrax ${Math.ceil(hp(a) * 100)}%   ·   Khalith ${Math.ceil(hp(k) * 100)}%` +
      (this.frost.visible ? `   ·   Slowed ${slow}%` : fullSpeed ? '   ·   Full speed' : '')];
    const actions: string[] = [];
    const cast = (name: string, at: number, length: number) => {
      if (at - f.t <= length) actions.push(name + ' ' + Math.max(0, at - f.t).toFixed(1) + 's');
    };
    if (f.phase && !target && f.fixateAt - f.t <= 1 && !this.d.combat.cocooned) cast('Fixate', f.fixateAt, 1);
    if (target) actions.push('Fixate: ' + target.name);
    if (f.gallowsAt !== null) cast('Coiled Gallows', f.gallowsAt, 4);
    cast('Dreadful Pierce', f.pierceAt, 2);
    // Blight has no logged wind-up. This is a warning, not a cast bar.
    cast('Blight incoming', f.blightAt, 2);
    if (f.poisonUntil > f.t) actions.push('Poisoned');
    if (this.d.combat.cocooned) actions.push('Trapped in silk');
    if (f.berserk || f.enraged) actions.push(f.berserk ? 'Berserk' : 'Enrage');
    if (actions.length) info.push(actions.join('   ·   '));
    const text = info.join('\n');
    if (this.status.textContent !== text) this.status.textContent = text;
    this.status.classList.toggle('danger', !!target?.you || this.d.combat.cocooned);
  }
}
