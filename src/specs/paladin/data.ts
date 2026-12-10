// Every number the paladin uses, in one place. Sources and confidence for each
// value are in research/paladin_forever.json and research/paladin_forever.md:
//   confirmed   = Forever beta client data, Wowhead Forever, Blizzard or an in-game log
//   provisional = a sim choice with no Forever source yet
//   classic     = Forever says nothing; the sims keep Classic's value
import type { Stats } from '../../engine/types';
import { gearOptions, sheet } from '../gear';

/** A sheet with Champion of the Light's share of your Intellect as spell power: 60 % at 5/5, 36 % at 3/5. */
const champion = (id: 'paladin-ret' | 'paladin-shock', share: number): Stats => {
  const s = sheet(id);
  return { ...s, spellPower: Math.round((s.spellPower ?? 0) + share * ((gearOptions(id).mana - 1232) / 15)) };
};

/** WoWSims Forever's gear. */
export const RET_STATS = champion('paladin-ret', 0.6);
export const SHOCK_STATS = champion('paladin-shock', 0.36);
export const PROT_STATS = sheet('paladin-prot');

/**
 * Retribution: gs's ranked Ret sheet (Undead, modeled ilvl 65 gear), unbuffed.
 * Stats are gear + Agility + Strength; talents (Conviction, Precision) go on
 * top. Spell power already counts Champion of the Light (60 % of 200 Int: 30 %
 * from Oct 15, 60 % again since a server hotfix on Oct 21). gs re-geared Ret
 * toward Strength and crit after the patch; this is still the earlier Int and
 * spell power sheet.
 */
/** The older sims' Protection sheet, for the community build. */
export const GS_PROT_STATS: Stats = {
  attackPower: 600,
  crit: 20.5,       // gear + Agility (Conviction 2/3 adds 4 since Oct 30)
  hit: 14.4,        // gear (Precision adds 2)
  spellCrit: 20.6,
  spellPower: 250,
  mainHand: { name: 'One-handed sword', type: 'sword', min: 70, max: 105, speed: 1.8 },
  offHand: null,
  shield: true,
  tank: { health: 7000, armor: 8000, defense: 320, dodge: 6, parry: 7, block: 7, blockValue: 70 },
};

/** Shockadin: the ranked Ret gear with the 23/0/28 build, whose Champion of the Light is 3/5 since Oct 30. */
const BASE_MANA = 1512;

export const DATA = {
  gcd: 1.5,
  baseMana: BASE_MANA,
  normalizedSpeed: { oneHand: 2.4, twoHand: 3.3 },
  refund: 0.8,                // provisional: avoided Holy Strike refunds 80 %
  // Seals: 30 s, 1.5 s GCD, one at a time. Judgement does not use them up.
  sealDuration: 30,
  // Per hit, measured on 18 weapons (gs Oct 21): x1.2 per second of speed with a two-hander (0.12 of spell power);
  // one-handed x(0.85 - 0.17 x the speed below 2.0) (0.10 of spell power): 0.17, not gs's 0.2, from 41 segments of
  // Forever logs (WoWSims 933a712, EV-0059).
  sealOfRighteousness: { mana: 200, perSpeed: 18.8, twoHand: 1.2, oneHand: 0.85, oneHandSlow: 0.17, coeff2h: 0.12, coeff1h: 0.1 },
  sealOfCommand: { mana: 210, ppm: 7, icd: 1, weapon: 0.7, coeff: 0.203 },
  // Build 71309 (WoWSims 0bc8bf0): 29 + 0.082 of spell power a hit (was 35 + 0.1), and all of it becomes an absorb (was half).
  sealOfFury: { mana: 200, damage: 29, coeff: 0.082, absorb: 1, absorbDuration: 30 },
  judgement: { mana: Math.round(BASE_MANA * 0.06), cooldown: 10, range: 10 },
  judgementOfRighteousness: { min: 170, max: 186, coeff: 0.429 },   // Oct 15: an instant's coefficient (was 0.5)
  judgementOfCommand: { min: 169.5, max: 186.5, coeff: 0.429 },
  judgementOfFury: { min: 126, max: 137, coeff: 0.352, taunt: 4 },   // build 71309 (WoWSims 0bc8bf0, EV-0262): was 153-167 + 0.429
  judgementOfTheCrusader: 161, // Holy damage taken, scaled by each spell's coefficient
  holyStrike: { mana: 20, cooldown: 10, min: 81, max: 105, percent: 0.5, coeff: 0.429 * 0.5 },
  shieldsworn: { cooldown: 4 },   // Oct 30: Holy Strike -4 s, and it triggers Holy Shield and Shield Specialization
  consecration: { mana: 565, cooldown: 8, ticks: 8, all: 12, first4: 27, coeff: 0.042 },   // Oct 15: 0.042 per tick (was 0.095); ticks can crit (Oct 21)
  // Consecrated Ground: your Holy spells +5 % per point against the first 4 enemies in your Consecration, until 0.6 s after its last tick.
  consecratedGround: { perPoint: 0.05, targets: 4, duration: 8.6 },
  exorcism: { mana: 345, cooldown: 15, min: 474, max: 530, coeff: 0.429, range: 30 },
  // Rank 3, Wowhead Oct 30 (489-538, was 473-523). Champion of the Light cuts the cast 0.2 s per point (instant at 5/5).
  hammerOfWrath: { mana: 425, cooldown: 6, gcd: 1, cast: 1, min: 489, max: 538, coeff: 0.429, range: 30, threshold: 0.2 },
  // Rank 4 (WoWSims, build 70755); build 71309 lowers its block damage to 181 + 0.065 of spell power (WoWSims 0bc8bf0, was 221 + 0.08).
  holyShield: { mana: 240, cooldown: 10, duration: 10, block: 30, charges: 4, damage: 181, coeff: 0.065, threat: 1.2 },
  // Holy threat +90% (Oct 15), and all threat +80% on top since build 71309 (WoWSims 0bc8bf0; the yard never had its +33%).
  righteousFury: { mana: Math.round(BASE_MANA * 0.3), duration: 1800, holyThreat: 1.9, threat: 1.8 },
  improvedRighteousFury: 0.04,   // damage taken, a point (build 71309, was 3 %)
  templarsBulwark: { mana: 110, cooldown: 300, duration: 8, absorb: 1, forbearance: 60 },
  swiftJudgement: { cooldown: 60 },   // Oct 30: a second Judgement with its own 1 min cooldown, no mana
  holyShock: { mana: 325, cooldown: 10, min: 334, max: 362, coeff: 0.429, range: 20 },
  divineFavor: { mana: Math.round(BASE_MANA * 0.04), cooldown: 120 },
  layOnHands: { cooldown: 1200 },
  manaPotion: { min: 1350, max: 2250, cooldown: 120 },
  // Procs and passives
  vengeance: { duration: 30, stacks: 5 },
  // Oct 21 (Forever logs): 5 procs a minute from swings and melee specials; the dummy's debuff rolls spell hit.
  // Since Oct 30 it no longer raises your own attack power.
  vindication: { apPerRank: 68, duration: 30, ppm: 5 },
  // Oct 30: each landed swing stores a copy of your seal (15 s, up to 3); a swing with another seal releases them.
  unsealedWrath: { duration: 15, stacks: 3 },
  // Oct 15, Classic again: a block (at most once per 1.5 s) or a crit taken stores a charge, up to 4; your next swing fires them all.
  reckoning: { onBlock: 8, onCrit: 20, icd: 1.5, charges: 4 },
  redoubt: { chance: 10, block: 6, duration: 10, blocks: 5 },   // Oct 30: 10 %, +6 % block per point (was 4 %)
  shieldSpecialization: { manaPct: 0.04, icd: 3 },   // Oct 15: 4% (was 6%); 2 ranks (50/100 %) since Oct 30
  ironCreed: { duration: 6 },
  // Talents WoWSims' sheets leave out (WoWSims 0bc8bf0): Toughness +2 % of the armor from items a point, Anticipation +4
  // defense a point, Divine Strength +2 % Strength a point (2 attack power each).
  toughness: 0.02,
  anticipation: 4,
  divineStrength: 0.02,
  strengthAp: 2,
  // Mana
  spirit: 100,                 // provisional: Spirit regen 6.25 + Spi/8 per second outside the five-second rule
};
