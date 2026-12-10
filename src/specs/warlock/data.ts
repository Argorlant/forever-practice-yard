// Every number the warlock uses, in one place. Sources and confidence for each
// value are in research/warlock_forever.json and research/warlock_forever.md:
//   confirmed   = Forever beta client data, Wowhead Forever, Blizzard or an in-game log
//   provisional = a sim choice with no Forever source yet
//   classic     = Forever says nothing; the sims keep Classic's value
import type { Stats } from '../../engine/types';
import { sheet } from '../gear';

const SAGEBLADE = { name: 'Sageblade', type: 'sword' as const, min: 58, max: 109, speed: 1.8 };

/**
 * gs's UI default gear (real Forever items), Orc, unbuffed, with the
 * Spellstone (+21 Shadow: Shadow only since the Oct 21 database, both sims). Hit is gear only (Suppression adds 1 %
 * per point); spell crit is gear and Intellect (Malevolence adds Shadow crit).
 */
/** WoWSims Forever's gear, one set per build, with Demonic Knowledge's +60 spell power on the Demonic Pact sheets. */
export const AFFLICTION_STATS = sheet('warlock-affliction');
export const WRACK_STATS = sheet('warlock-wrack');
export const DESTRUCTION_STATS = sheet('warlock-destruction');
const PACT_SHEET = sheet('warlock-pact');
const PACT_FIRE_SHEET = sheet('warlock-pact-fire');
export const PACT_STATS: Stats = { ...PACT_SHEET, spellPower: (PACT_SHEET.spellPower ?? 0) + 60 };
export const PACT_FIRE_STATS: Stats = { ...PACT_FIRE_SHEET, spellPower: (PACT_FIRE_SHEET.spellPower ?? 0) + 60 };

/** The older sims' sheet, for the community DS/Ruin builds. */
export const RUIN_STATS: Stats = {
  attackPower: 100, crit: 5, hit: 7.9, spellCrit: 10.9,      // launch racials (Oct 26): no Orc Savage; Command +5 % demon damage
  spellPower: 189, spellPowerBySchool: { shadow: 36 },
  mainHand: SAGEBLADE, offHand: null, health: 2559,
};

const BASE_MANA = 1373;

export const DATA = {
  gcd: 1.5,
  baseMana: BASE_MANA,
  spellMiss: 17,
  // Trainer ranks since Oct 21 (gs): Shadow Bolt 10, Immolate 8 and Corruption 7 are Ahn'Qiraj books, and raids open on 9 December.
  shadowBolt: { mana: 370, cast: 3, min: 237, max: 265, coeff: 0.857, speed: 20 },   // rank 9
  immolate: { mana: 370, cast: 2, direct: 146, coeff: 0.2, tick: 52, tickCoeff: 0.13, ticks: 5, period: 3 },   // rank 7
  corruption: { mana: 290, cast: 2, tick: 57, coeff: 0.2, ticks: 6, period: 3 },   // rank 6
  baneOfAgony: { mana: 215, ticks: 12, period: 2, blocks: [23, 46, 69], coeff: 0.133 },
  baneOfDoom: { mana: 300, cooldown: 60, delay: 60, damage: 1742, coeff: 4 },
  curseOfTheElements: { mana: 200, duration: 300 },
  siphonLife: { mana: 365, ticks: 10, period: 3, tick: 41, coeff: 0.05 },
  drainLife: { mana: 300, duration: 5, ticks: 5, tick: 51, coeff: 0.1 },
  wrack: { mana: 200, duration: 6, ticks: 6, tick: 60.2, coeff: 0.2002, speedup: 1 },   // build 70888: 25.2 + 1.75 per level; the DoTs tick 100% faster
  searingPain: { mana: 168, cast: 1.5, min: 107, max: 126, coeff: 0.429 },
  soulFire: { mana: 335, cast: 6, cooldown: 60, min: 390, max: 487, coeff: 1 },
  incinerate: { mana: 325, cast: 2.5, min: 201, max: 233, coeff: 0.714, immolateBonus: 0.25 },
  conflagrate: { mana: 255, cooldown: 10, min: 251, max: 313, coeff: 0.429 },
  shadowburn: { mana: 365, cooldown: 15, min: 258, max: 288, coeff: 0.429 },
  deathCoil: { mana: 600, cooldown: 120, damage: 460, coeff: 0.214 },
  lifeTap: { base: 424 },
  amplifyCurse: { cooldown: 180, duration: 30, bonus: 0.5 },
  improvedShadowBolt: { duration: 12 },
  shadowTrance: { duration: 10 },
  shadowAndFlame: { duration: 20 },
  // damage: +3% a point to Shadow Bolt's and Searing Pain's direct damage at any target health (WoWSims 933a712, EV-0232).
  decimation: { threshold: 0.35, duration: 10, damage: 0.03 },
  demonicSacrifice: { damage: 1.15, voidMana: 0.02, voidPeriod: 4, felhunterHealth: 0.03 },
  soulLink: 1.03,
  manaPotion: { min: 1350, max: 2250, cooldown: 120 },
  // The Succubus' swing is WoWSims 0bc8bf0's Sayaad (pets.go): 0.698 of the level 60 creature dps over 2 s (72.54 since push
  // 114836, 4f9dcac2b: 101.27 a swing), 21.5% either side, plus its own 186 attack power and 17% of your spell damage (the
  // better of Shadow and Fire), /14 over the 2 s swing. Warlock Pet Scaling takes 17% off its white swings (push 114916,
  // EV-0280); Lash of Pain, Firebolt and Demonic Brand keep theirs. Its crit is your spell crit, as its spells'.
  pet: {
    swing: 2, swingMin: 79.5, swingMax: 123.04, apBase: 186, apShare: 0.17, autoAttack: 0.83, spShare: 0.1, command: 1.05,
    lashOfPain: { cooldown: 12, damage: 50, coeff: 0.429 },
    firebolt: { cast: 2, gap: 0.2, min: 41.5, max: 46.5, coeff: 0.571 },
    brand: { min: 65, max: 68, coeff: 0.078 },
  },
  healingShare: 20,        // our choice: raid healers keep up, healing 20 % of your missing health per second
  spirit: 132,
  mp5: 9,
};
