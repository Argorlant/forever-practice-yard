// Only moving, snareable enemies opt in. Attack speed (Thunder Clap) is separate.
// WoWSims Forever 09ff1b3, spells_auto_gen.go. See research/khalith_forever.md.
import type { Combat } from './combat';
import type { Hit, Unit } from './types';

const strikes: Record<string, [number, number]> = {
  hamstring: [0.5, 15], wingClip: [0.6, 10], frostShock: [0.5, 8],
  blastWave: [0.5, 6],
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
}

/** Permafrost and Improved Blizzard ranks from the site's talent notes. */
export function chill(c: Combat, u: Unit, id: string, permafrost: number, blizzard = 0): void {
  const fraction = blizzard ? [0, 0.15, 0.30, 0.40][blizzard] : 0.4;
  const duration = blizzard ? 1.5 : id === 'coneOfCold' ? 6 : 9;
  snare(c, u, id, fraction + [0, 0.03, 0.07, 0.10][permafrost], duration * (1 + 0.11 * permafrost));
}

/** Strongest wins. A triggered Frost Trap applies only inside its patch. */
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
