// Every number the mage uses, in one place. Sources and confidence for each
// value are in research/mage_forever.json and research/mage_forever.md:
//   confirmed   = Forever beta client data, Wowhead Forever, Blizzard or an in-game log
//   provisional = a sim choice with no Forever source yet
//   classic     = Forever says nothing; the sims keep Classic's value
import type { Stats } from '../../engine/types';
import { sheet } from '../gear';

/**
 * WoWSims Forever's pre-raid sets, one per tree since c5b3805: Arcane (worn by its Arcane, Arcane Fire and FFB builds),
 * Fire and Frost. The sheets below are the older sims', for the community builds.
 */
export const MAGE_STATS = sheet('mage');
export const MAGE_FIRE_STATS = sheet('mage-fire');
export const MAGE_FROST_STATS = sheet('mage-frost');

const SAGEBLADE = { name: 'Sageblade', type: 'sword' as const, min: 58, max: 109, speed: 1.8 };

/**
 * gs's UI default gear (real Forever items), Orc, unbuffed. Spell crit is
 * base + Intellect + gear + the Bloodvine set (Orc Savage's +1 % is gone at
 * launch, Oct 26; talents go on top: Arcane Instability, Arcane Impact,
 * Critical Mass, Incineration).
 */
export const ARCANE_STATS: Stats = {
  attackPower: 100, crit: 5, hit: 7.9, spellCrit: 11.2,
  spellPower: 192, spellPowerBySchool: { arcane: 13 },
  mainHand: SAGEBLADE, offHand: null, health: 2230,
};
export const FIRE_STATS: Stats = {
  attackPower: 100, crit: 5, hit: 6.9, spellCrit: 10.9,
  spellPower: 192, spellPowerBySchool: { fire: 52 },
  mainHand: { name: 'Searing Golden Blade', type: 'dagger', min: 58, max: 109, speed: 1.8 }, offHand: null, health: 2090,
};
export const FROST_STATS: Stats = {
  attackPower: 100, crit: 5, hit: 7.9, spellCrit: 10.9,
  spellPower: 192, spellPowerBySchool: { frost: 13 },
  mainHand: SAGEBLADE, offHand: null, health: 2230,
};

const BASE_MANA = 1213;

export const DATA = {
  gcd: 1.5,
  baseMana: BASE_MANA,
  spellMiss: 17,
  // Trainer ranks since Oct 21 (gs): Frostbolt 11, Fireball 12 and Arcane Missiles 8 are Ahn'Qiraj books, and raids open on 9 December.
  frostbolt: { mana: 260, cast: 3, min: 382, max: 413, coeff: 0.814, speed: 28 },   // rank 10
  // Dec 22 hotfix (WoWSims c366002): the direct damage of Fireball +13%, Pyroblast +11%, Scorch +12%, Fire Blast +9%, Arcane Missiles
  // +13%, Arcane Blast +14% and Arcane Wrath +19%; coefficients and burns as they were.
  fireball: { mana: 395, cast: 3.5, min: 448, max: 572, coeff: 1, dot: 14, dotTicks: 4, dotPeriod: 2, speed: 24 },   // rank 11
  scorch: { mana: 150, cast: 1.5, min: 186, max: 219, coeff: 0.429 },
  fireBlast: { mana: 340, cooldown: 8, min: 454, max: 533, coeff: 0.429, range: 20 },
  pyroblast: { mana: 440, cast: 6, min: 577, max: 717, coeff: 1, dot: 53, dotCoeff: 0.15, dotTicks: 4, dotPeriod: 3, range: 35 },
  arcaneMissiles: { mana: 595, duration: 5, missiles: 5, damage: 197, coeff: 0.286 },   // rank 7
  // Oct 15 redesign (gs arcane_blast.go): 1.5 s cast, damage and coefficient -40%; each cast adds a stack (4, 15 s from
  // the first, not refreshed, not spent) worth a share of your Intellect as spell damage. Live hotfix of Oct 30 (Wowhead): 12 % of
  // Intellect a stack (was 15 %), +100 % cost a stack (was 175 %), 18 s (was 15 s).
  arcaneBlast: { manaPct: 0.15, perStack: 1, cast: 1.5, min: 249, max: 289, coeff: 0.429, stacks: 4, duration: 18, intPerStack: 0.12 },
  // Oct 15, Arcane 16-point talent, rank 4 (gs): as if you had 5% of your maximum mana more spell damage; 6 s cooldown.
  arcaneWrath: { mana: 395, cast: 3.5, cooldown: 6, min: 483, max: 591, coeff: 1, maxManaPct: 0.05 },
  // Ice Lance vs Frozen (Fingers of Frost): +300 % (x4) and an 8 s cooldown since the Oct 30 hotfix (x3 and none before).
  // Coefficient provisional: gs 0.10, fs 0.143.
  iceLance: { mana: 160, min: 136, max: 161, coeff: 0.115, frozen: 4, cooldown: 8 },  // coeff measured in game (WoWSims 4269136)
  // Rank 5 (gs frost_area.go): 10 yd; Improved Cone of Cold +12/23/35%. Winter's Chill feeds it since Oct 15.
  coneOfCold: { mana: 555, min: 328, max: 358, coeff: 0.129, cooldown: 10, range: 10, improved: [0, 0.12, 0.23, 0.35] },
  frostfireBolt: { mana: 370, cast: 3, min: 270, max: 314, coeff: 0.814, dot: 19, dotTicks: 3, dotPeriod: 3 },
  presenceOfMind: { cooldown: 180 },
  arcanePower: { cooldown: 180, duration: 15, damage: 0.3, cost: 0.3 },
  combustion: { cooldown: 180, perHit: 10, crits: 3 },
  coldSnap: { cooldown: 600 },
  evocation: { cooldown: 480, duration: 8, regen: 16 },
  manaRuby: { min: 1000, max: 1200, cooldown: 120 },
  manaPotion: { min: 1350, max: 2250, cooldown: 120 },
  clearcasting: { duration: 15, icd: 1 },
  // Oct 15: a 2-point talent; per point, Arcane Blast 20%, Arcane Wrath/Fireball/Frostbolt/Frostfire 10%. Arcane Missiles no longer proc it (Oct 21).
  missileBarrage: { duration: 15, arcaneBlast: 20, other: 10 },
  heatingUp: { stacks: 3, duration: 20, cut: 0.25 },
  ignite: { duration: 4, ticks: 2 },
  fireVulnerability: { stacks: 5, duration: 30, perStack: 0.03 },
  // Server hotfix (gs Oct 21): 20% per point from a landed Frostbolt or Fingers of Frost Ice Lance; stacks to the talent's rank,
  // each +5% damage and +0.07 spell power coefficient on your next Cone of Cold, which spends them.
  wintersChill: { duration: 15, chance: 20, coneBonus: 0.2, coneCoeff: 0.07 },   // +20 % a stack since the Oct 30 hotfix (was 5 %)
  // Oct 30 hotfix (Wowhead): Frigid Power +15 % Frost damage for 1 min, +5 % more while the shield holds (a dummy never breaks it).
  iceBarrier: { mana: 480, cooldown: 30, duration: 60, frost: 0.05, frigid: 0.15 },   // rank 4
  // Oct 15: 1/2/3% Fire damage per point for each of your Fire effects on the target (Ignite, Fire Vulnerability, Fireball and Pyroblast burns), up to 4.
  firePower: { perEffect: 0.01, maxEffects: 4 },
  // Improved Fire Blast (Wake of Fire's slot since Oct 15): -1/-2 s cooldown, +8/15 yd range.
  improvedFireBlast: { cooldown: [0, 1, 2], range: [0, 8, 15] },
  // Mana is 933 + 15 x Intellect (research/mage_forever.json): Arcane Blast's stacks read Intellect from the mana pool.
  intellect: { manaAtZero: 933, manaPerPoint: 15 },
  fingersOfFrost: { chance: 15, duration: 15 },
  mageArmorShare: 0.5,
  spirit: 142,
  mp5: 9,
};
