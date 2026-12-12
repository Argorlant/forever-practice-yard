// Player max health is missing from some fight exports. The Onyxia sample
// has class medians over eight level-60 kills with raid buffs and raid gear.
import type { Combat } from '../engine/combat';

const RAID_HEALTH: Record<string, number> = {
  Druid: 5868, Hunter: 5883, Mage: 5020, Paladin: 6516, Priest: 5277, Rogue: 6203, Shaman: 5995, Warlock: 6244, Warrior: 7734,
};
const TANK_HEALTH: Record<string, number> = { Druid: 12653, Paladin: 10306, Warrior: 10709 };

/** Keep higher gear health. A shaman tank borrows the warriors' sample. */
export function raidHealth(c: Combat, tank: boolean): void {
  const cls = c.spec.className, p = c.player;
  const floor = tank ? TANK_HEALTH[cls] ?? TANK_HEALTH.Warrior : RAID_HEALTH[cls];
  if (floor && p.maxHealth < floor) p.maxHealth = p.health = floor;
}
