// Every number the druid uses, in one place. Sources and confidence for each
// value are in research/druid_forever.json and research/druid_forever.md:
//   confirmed   = Forever beta client data, Wowhead Forever, Blizzard or an in-game log
//   provisional = a sim choice with no Forever source yet
//   classic     = Forever says nothing; the sims keep Classic's value
import type { Stats } from '../../engine/types';
import { sheet } from '../gear';

/** WoWSims Forever's gear. The sheets marked GS are the older sims', for the community builds. */
export const CAT_STATS = sheet('druid-cat');
export const BEAR_STATS = sheet('druid-bear');
// Since 0bc8bf0 each feral page has a Hybrid set of its own: tank pieces, with Idol of Ferocity (cat) or Brutality (bear).
export const HYBRID_CAT_STATS = sheet('druid-hybrid');
export const HYBRID_BEAR_STATS = sheet('druid-bear-hybrid');
export const BALANCE_STATS = sheet('druid-balance');

/**
 * Cat: gunba's UI default (Night Elf), unbuffed. In Forever a form swings
 * with your weapon's DPS: a cat every 1.0 s for weapon DPS + AP/14, so the
 * "weapon" here is the Mithril Warhammer's DPS (32.6) at a 1.0 s swing.
 * AP is the cat sheet; crit is Agility + gear (talents are added on top).
 */
export const GS_CAT_STATS: Stats = {
  attackPower: 829,
  crit: 16.3,   // 0.9 base + Agility 257 / 20 + 2.5 gear
  hit: 3.9,     // gear (Nature's Reach adds 4 %)
  spellCrit: 0,
  mainHand: { name: 'Cat attack (Mithril Warhammer, 32.6 DPS)', type: 'fist', min: 26, max: 39.1, speed: 1 },
  offHand: null,
};

/**
 * Bear: the research's round demo sheet from gunba's ranked gear (hypothetical).
 * A bear swings every 2.5 s for weapon DPS x 2.5 + AP/14 x 2.5.
 */
export const GS_BEAR_STATS: Stats = {
  attackPower: 900,
  crit: 16,     // Agility + gear (Sharpened Claws and Leader of the Pack are added on top)
  hit: 6,
  spellCrit: 0,
  mainHand: { name: 'Bear attack (two-hand mace, 61.6 DPS)', type: 'mace', min: 123, max: 185, speed: 2.5 },
  offHand: null,
  tank: { health: 6500, armor: 7000, defense: 300, dodge: 17, parry: 0, block: 0, blockValue: 0 },
};

export const DATA = {
  // Cat
  catGcd: 1,
  catRefund: 0.8,           // provisional: builders refund 80 % when avoided
  shred: { cost: 60, bonus: 80, percent: 2 },
  claw: { cost: 45, bonus: 115, percent: 1.4 },
  // Attack power shares: gs's fit to beta logs (provisional); foreversim uses 5 % on both.
  rake: { cost: 40, initial: 76, tick: 42, ticks: 3, period: 3, apInitial: 0.065, apTick: 0.065 },   // WoWSims, from Nov 7-8 logs
  rip: { cost: 30, tick: 19, tickPerCp: 31.9, apPerCp: 0.0114, ticks: 6, period: 2 },
  // Rank 4 (gs Oct 21): rank 5 is an Ahn'Qiraj book, and raids open on 9 December.
  ferociousBite: { cost: 35, min: 56, max: 118, perCp: 160, apPerCp: 0.037, perEnergy: 3.1 },
  shiftingPower: { mana: 684, energy: 40, cooldown: 8 },   // 8 s since the Oct 30 hotfix (16 s, 8 with Improved Shifting Power 2/2)
  faerieFire: { cooldown: 6, armor: 505, duration: 40, mana: 115 },
  ravage: { cost: 60, bonus: 98, percent: 4.35 },
  pounce: { cost: 50, total: 186, apTick: 0.025, ticks: 6, period: 3, stun: 2 },
  prowl: { cooldown: 10, speed: 0.7 },
  cower: { cost: 20, cooldown: 10, threat: -1200 },
  dash: { cooldown: 300, duration: 15, speed: 1.6 },
  poised: { energy: 10 },
  thistleTea: { energy: 100, cooldown: 300 },
  manaPotion: { min: 1350, max: 2250, cooldown: 120 },
  omen: { ppm: 2, icd: 10 },          // provisional: 2 procs per minute (fs), 10 s internal cooldown
  judgementOfWisdom: { chance: 50, mana: 59 },
  catThreat: 0.71,
  // Idol of Ferocity: Claw and Rake cost 2 Energy less (27851, on their shared class flag).
  idolOfFerocity: { energy: 2 },
  // Talents the sheets leave out (WoWSims 933a712). Heart of the Wild per point: Intellect +2 %, Cat Form Strength +2 %,
  // Bear and Dire Bear Form Stamina +4 % (17003). Predatory Strikes: 50 % of your level per point as attack power in
  // Cat, Bear and Dire Bear Form (16972). Strength is 2 attack power, Stamina 15 health (WoWSims f56d0f214, the Dec 1
  // hotfix), Intellect 15 mana and 0.0167 % spell crit (the gear tool's druid rates).
  heartOfTheWild: { intellect: 0.02, strength: 0.02, stamina: 0.04 },
  predatoryStrikes: { levelShare: 0.5, level: 60 },
  perAttribute: { strengthAp: 2, staminaHealth: 15, intellectMana: 15, intellectSpellCrit: 0.0167 },
  // Dodge in every form, 2 % a point: Feral Swiftness (17002) and Natural Reaction (417051, since build 71309).
  feralSwiftness: { dodge: 2 },
  naturalReaction: { dodge: 2 },
  // Thick Hide per point: 1 base armor per level and 1 per defense skill above 300 (2/3 before build 71309, curve
  // 16929), base armor that Dire Bear Form multiplies by 4.6 as it does the gear's (WoWSims 0bc8bf0 applyThickHide).
  thickHide: { perLevel: 1, perDefense: 1, level: 60, direBear: 4.6 },
  // Bear
  bearGcd: 1.5,
  bearRagePerSwing: 3.46 * 2.5 * 1.3, // confirmed: 11.25 per landed swing (the two-hand rate at a 2.5 s swing)
  bearCritFactor: 2,                   // +100 % since 8 Oct
  // Threat multiples of the Dec 4 class tuning (WoWSims 0bc8bf0; Maul measured in EV-0268, the others in EV-0034).
  maul: { cost: 15, bonus: 128, threat: 1.2 },
  primalBite: { cost: 20, cooldown: 6, bonus: 77, threat: 2.1 },
  // The hit is 20 % of weapon damage per stack since build 71309 (was 10 %); the hit threatens x1.5, the ticks x2.3.
  lacerate: { cost: 15, tick: 15, period: 3, duration: 15, stacks: 5, hitPerStack: 0.2, threat: 1.5, tickThreat: 2.3 },
  swipe: { cost: 20, base: 83, apRatio: 0.03, targets: 3, threat: 1.75 },
  // Idol of Brutality: Maul and Swipe cost 2 rage less (28855, on their shared class flag).
  idolOfBrutality: { rage: 2 },
  demoralizingRoar: { cost: 10, apReduction: 204, duration: 30, threat: 100 },
  enrage: { now: 10, perSecond: 2, duration: 10, cooldown: 60 },
  frenziedRegeneration: { cooldown: 180, duration: 10, ragePerSecond: 10 },
  barkskin: { cooldown: 60, duration: 15, damageTaken: 0.8 },
  bash: { cost: 10, cooldown: 60, duration: 4 },
  feralCharge: { cost: 5, cooldown: 15, minRange: 8, maxRange: 25 },
  bearThreat: 2.15,   // +115 % since the November notes (Blessing of Salvation is gone)
  // Balance
  spellGcd: 1.5,
  wrath: { mana: 120, cast: 2, min: 92, max: 102, coeff: 0.571, eclipseCharges: 2 },
  starfire: { mana: 315, cast: 3.5, min: 438, max: 517, coeff: 1 },   // rank 6 (gs Oct 21): rank 7 is an Ahn'Qiraj book
  moonfire: { mana: 375, min: 128, max: 151, coeff: 0.15, tick: 60, tickCoeff: 0.13, ticks: 4, period: 3 },
  insectSwarm: { mana: 160, tick: 31, tickCoeff: 0.158, ticks: 6, period: 2 },
  innervate: { mana: 62, cooldown: 360, duration: 20, regen: 5 },
  // Since push 114344 the form carries +10 % Arcane and Nature damage, Moonfury's old bonus (WoWSims 4269136).
  moonkinForm: { mana: 435, crit: 3, damage: 0.1 },
  naturesGrace: { haste: 0.1, gcd: 0.9, duration: 3 },
  // Push 114344: Eclipse also gives Wrath +7/13/20 % crit, always on while talented (WoWSims 4269136).
  eclipse: { maxCharges: 4, duration: 15, wrathCrit: [0, 7, 13, 20] },
  // Starlight Wrath per point: 0.1 s off Wrath and Starfire, 10 % off Wrath's mana.
  starlightWrath: { cast: 0.1, mana: 0.1 },
  spellMiss: 17,
};
