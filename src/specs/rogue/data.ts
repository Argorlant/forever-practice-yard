// Every number the rogue uses, in one place. Sources and confidence for each
// value are in research/rogue_forever.json and research/rogue_forever.md:
//   confirmed  = Forever beta client data, Wowhead Forever or Blizzard
//   provisional = a sim choice with no Forever source yet
//   classic    = Forever says nothing; the sims keep Classic's value
import type { AttackRules, Stats } from '../../engine/types';
import { sheet } from '../gear';

/** WoWSims Forever's gear, one set per way of fighting. */
export const COMBAT_STATS = sheet('rogue-combat');
export const BACKSTAB_STATS = sheet('rogue-backstab');
export const MUTILATE_STATS = sheet('rogue-mutilate');
export const HEMO_STATS = sheet('rogue-hemo');

/** Attack table against a level 63 boss. Measured on the beta (magey) unless noted. */
export const RULES: AttackRules = {
  specialMiss: 8,           // confirmed: measured 7.63 %; hit suppression is gone in Forever
  spellMiss: 17,            // classic: poisons roll the spell table vs +3
  dualWieldMiss: 27,        // classic: 8 % + 19 % dual-wield penalty
  dodge: 6.5,               // confirmed: measured 6.47 %
  parryFromFront: 14,       // confirmed: measured 14.31 %, only from the front
  glanceChance: 40,         // confirmed: measured 40.15 %
  glanceMin: 0.55,          // classic / provisional: the beta shows ~75 % on average (reported as a bug)
  glanceMax: 0.75,
  critSuppression: 4.8,     // confirmed: 3 % skill + 1.8 % aura vs +3
  critMultiplier: 2,        // classic
  spellCritMultiplier: 1.5, // classic
  offHandMultiplier: 0.5,   // classic
};

/** gunba's raid-buffed test character (Human, PvP swords), without the talent crit. */
export const RAID_STATS: Stats = {
  attackPower: 1263,
  crit: 27.9,
  hit: 7,
  spellCrit: 4,
  mainHand: { name: "Premier High Warlord's Blade", type: 'sword', min: 109, max: 165, speed: 2.9 },
  offHand: { name: "Premier High Warlord's Quickblade", type: 'sword', min: 68, max: 102, speed: 1.8 },
};

export const NORMALIZED_SPEED = { dagger: 1.7, oneHand: 2.4 };

export const DATA = {
  gcd: 1,
  builderRefund: 0.8,     // provisional: 80 % of the paid cost when a builder misses
  finisherRefund: 0.8,    // 80 % of the paid cost, Boot Knife's discount taken, when a finisher is avoided (WoWSims 0bc8bf0, EV-0263); points are kept (confirmed)
  stealthSpeed: 0.7,      // confirmed: -30 %
  sprintSpeed: 1.7,       // confirmed: +70 %
  relentlessEnergy: 25,
  sinisterStrike: { cost: 45, bonus: 68 },
  // Trainer ranks since Oct 21 (both sims): Backstab 9, Eviscerate 9 and Deadly Poison V are Ahn'Qiraj books, and raids open on 9 December.
  backstab: { cost: 60, percent: 1.5, bonus: 140 },  // rank 8 (rank 9's tooltip says "plus 150"; Classic said 225)
  // Rank 8 since build 71309: 107 +-50 % and 168 a point; the AP share follows the raise, 0.029 x 1.113 (WoWSims 0bc8bf0, EV-0086).
  eviscerate: { cost: 35, min: 53.5, max: 160.5, perCp: 168, apPerCp: 0.029 * 1.113 },
  sliceAndDice: { cost: 25, base: 6, perCp: 3, haste: 0.3 },
  // Rank 6 since build 71309: 41 + 5.58 a point a tick; the AP shares follow the raise, x 1.175 (WoWSims 0bc8bf0, EV-0086).
  rupture: { cost: 25, tick: 41, tickPerCp: 5.58, apPerTick: [0.01, 0.02, 0.03, 0.03, 0.03].map((x) => x * 1.175), period: 2 },
  exposeArmor: { cost: 25, perCp: 450, duration: 30 },
  kidneyShot: { cost: 25, cooldown: 20 },
  garrote: { cost: 50, tick: 109, apPerTick: 0.0291 * 1.185, ticks: 6, period: 3 },  // rank 6 since build 71309; AP share 0.0291 x 1.185 (WoWSims 0bc8bf0, EV-0086)
  ambush: { cost: 60, percent: 2.5, bonus: 116 },
  cheapShot: { cost: 60, duration: 4 },
  kick: { cost: 25, cooldown: 10, damage: 80 },
  gouge: { cost: 45, cooldown: 10, duration: 4, damage: 75 },
  feint: { cost: 20, cooldown: 10 },
  evasion: { cooldown: 300, duration: 15 },
  sprint: { cooldown: 300, duration: 15 },
  vanish: { cooldown: 300 },
  stealth: { cooldown: 10 },
  bladeFlurry: { cost: 25, cooldown: 120, duration: 15, haste: 0.2 },
  adrenalineRush: { cooldown: 300, duration: 15 },
  coldBlood: { cooldown: 180 },
  thistleTea: { energy: 100, cooldown: 300 },
  // WoWSims Forever 09ff1b3, Crippling Poison II: coating 11202, on-hit debuff 11201.
  cripplingPoison: { cast: 3, chance: 30, slow: 0.7, duration: 12 },
  instantPoison: { chance: 20, min: 91.3, max: 120.7, ap: 0.01 * 1.205 },   // VI since build 71309: 106 +-13.8 %; AP share x 1.205 (WoWSims 0bc8bf0, EV-0086)
  // Deadly Poison IV, 24 a tick since build 71309; AP per tick and stack 0.0089 x 24/18 (WoWSims 0bc8bf0, EV-0086).
  deadlyPoison: { chance: 30, tick: 24, ap: 0.0089 * 24 / 18, ticks: 4, period: 3, duration: 12, maxStacks: 5 },
  hackAndSlashIcd: 0.2,
  mutilate: { cost: 60, bonus: 88, percent: 1, poisonedBonus: 0.5 },   // rank 3 since build 71309: 100 % weapon damage, +50 % on a poisoned target (WoWSims 0bc8bf0)
  hemorrhage: { cost: 35, percent: 1.45, daggerPercent: 2.1, duration: 15, bleedBonus: 0.4 },   // since build 71309 (WoWSims 0bc8bf0)
  ghostlyStrike: { cost: 40, cooldown: 20, percent: 1.25, daggerPercent: 1.8, duration: 7 },
  premeditation: { cooldown: 120, window: 20 },
  preparation: { cooldown: 600 },
  // A passive since November: your Shank raises poison damage and the chance to apply them.
  venom: { duration: 6, damage: 0.3, chance: 20 },
  // Rank 2. Always hits; the weapon share is of the off-hand's damage at half. An off-hand strike since WoWSims c5b3805:
  // Dual Wield Specialization, Hack and Slash and the off hand's poison reach it. Boot Knife's points come with a 10 sec
  // buff that takes 10 Energy off the next finisher (WoWSims 0bc8bf0, EV-0263).
  shank: { cost: 5, cooldown: 10, weapon: 0.5, energy: 25, flashEnergy: 3, flashCooldown: 0.4, bootKnifeChance: 20, bootKnifePoints: 2, bootKnifeEnergy: 10, bootKnifeDuration: 10 },
  // Rank 4. WoWSims reads the rates from the tooltip: no row states them. The limit takes Coup de Grace's factor and
  // then 1.5 (WoWSims 0bc8bf0: deathMarkCapCoup).
  deathMark: { cost: 25, cooldown: 10, duration: 6, perPoint: 0.12, capBase: 156, capPerPoint: 245, capAp: 0.04, capCoup: 1.5 },
  coupDeGrace: [0, 0.07, 0.13, 0.2],
  poised: { energy: 10, composure: 5 },
  bloodSplatter: { ruptureTicks: 3, garroteTicks: 3 },   // +6 s and +9 s
  sealFate: [0, 33, 66, 100],
  sealFateIcd: 0.5,
};
