// Only moving, snareable enemies opt in. Attack speed (Thunder Clap) is separate.
// The kill export has no enemy debuffs. Strengths and hand-coded durations
// are ours for practice, except the guide's 70% poison and book durations.
import type { Combat } from './combat';
import type { Hit, Unit } from './types';

const strikes: Record<string, [number, number]> = {
  hamstring: [0.5, 15], wingClip: [0.5, 10], frostShock: [0.5, 8],
  frostbolt: [0.4, 9], frostfireBolt: [0.4, 9], coneOfCold: [0.6, 8], blastWave: [0.5, 6],
};

export const slowSpells = [
  'hamstring', 'wingClip', 'frostShock', 'frostbolt', 'frostfireBolt', 'coneOfCold', 'blastWave',
  'mindFlay', 'cripplingPoison', 'concussiveShot', 'curseOfExhaustion', 'earthbindTotem', 'frostTrap', 'piercingHowl',
];

export function snare(c: Combat, u: Unit, id: string, fraction: number, duration: number): void {
  const a = c.ability(id);
  if (!u.slowable || !a || u.health <= 0) return;
  // Separate from a DoT with the same source, e.g. Frostfire Bolt.
  c.applyAura(u, { id: 'snare-' + id, name: a.name, icon: a.icon, duration, speed: 1 - fraction });
}

export function slowOnHit(c: Combat, h: Hit): void {
  if (!h.target.slowable || h.periodic || h.amount <= 0) return;
  const slow = strikes[h.source];
  if (slow) snare(c, h.target, h.source, slow[0], slow[1]);
  const poison = c.player.auras.get('cripplingPoison');
  if (poison && (h.white || h.weaponStrike) && !h.ranged) {
    snare(c, h.target, poison.id, 0.7, 12);
  }
}

/** Strongest wins. Leaving a totem's field or replacing it ends its effect. */
export function unitSpeed(c: Combat, u: Unit): number {
  if (!u.slowable) return 1;
  let speed = 1;
  for (const a of u.auras.values()) if (a.speed !== undefined) speed = Math.min(speed, a.speed);
  for (const a of c.player.auras.values()) {
    const zone = a.slowField;
    if (!zone) continue;
    const dx = u.x - zone.x, dz = u.z - zone.z;
    if (dx * dx + dz * dz <= zone.radius * zone.radius) speed = Math.min(speed, zone.speed);
  }
  return speed;
}
