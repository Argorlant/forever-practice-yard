// Every number the hunter uses, in one place. Sources and confidence for each
// value are in research/hunter_forever.json and research/hunter_forever.md:
//   confirmed   = Forever beta client data, Wowhead Forever, Blizzard or an in-game log
//   provisional = a sim choice with no Forever source yet
//   classic     = Forever says nothing; the sims keep Classic's value
import type { Stats, Weapon } from '../../engine/types';
import { sheet } from '../gear';

/** WoWSims Forever's P1 gear: a two-hander to shoot and weave with, and two weapons for melee Survival. */
export const RANGED_STATS = sheet('hunter-ranged');
export const MELEE_STATS = sheet('hunter-melee');
export const WEAVE_STATS = sheet('hunter-weave');

const RIFLE: Weapon = { name: 'Core Marksman Rifle', type: 'gun', min: 107, max: 200, speed: 2.5 };
const GLAIVE: Weapon = { name: 'Legionite Glaive', type: 'polearm', min: 138, max: 207, speed: 3.2, twoHand: true };

/**
 * Marksmanship and Beast Mastery: gs's UI default gear (real Forever items),
 * Troll, unbuffed. Crit and hit are gear + Agility; Lethal Attacks and
 * Surefooted go on top. Aspect of the Hawk, Trueshot Aura and Hunter's Mark
 * are auras. Mana is the research's round demo sheet (the real one is 2,355).
 */
export const GS_RANGED_STATS: Stats = {
  attackPower: 738,
  rangedAttackPower: 1001,
  crit: 10.2,
  hit: 5.9,
  spellCrit: 0,
  mainHand: GLAIVE,
  offHand: null,
  ranged: RIFLE,
  ammoDps: 17.5,      // Thorium arrows
  rangedHaste: 1.15,  // quiver
};

/** Survival (melee): two Ironwood Blades; Aspect of the Beast adds 110 AP in combat. */
export const GS_MELEE_STATS: Stats = {
  attackPower: 713,
  rangedAttackPower: 972,
  crit: 10.4,         // Savage Strikes adds 4 % to melee abilities, Lethal Attacks 5 % to everything
  hit: 6.9,           // gear (Surefooted adds 3)
  spellCrit: 0,
  mainHand: { name: 'Ironwood Blade', type: 'sword', min: 79, max: 148, speed: 2.4 },
  offHand: { name: 'Ironwood Blade', type: 'sword', min: 79, max: 148, speed: 2.4 },
  ranged: RIFLE,
  ammoDps: 17.5,
  rangedHaste: 1.15,
};

const BASE_MANA = 1720;

export const DATA = {
  gcd: 1.5,
  baseMana: BASE_MANA,
  normalizedRanged: 2.8,
  normalizedOneHand: 2.4,
  normalizedTwoHand: 3.3,
  refund: 0.8,                 // provisional: an avoided shot refunds 80 % of its mana
  aimedShot: { mana: 310, cast: 2, cooldown: 6, bonus: 359 },   // +9 a hit, as Multi-Shot (WoWSims, from logs)
  multiShot: { mana: Math.round(BASE_MANA * 0.139), cast: 0, cooldown: 6, targets: 3 },   // instant since client 70425 (gs; testers fire it on the move)
  // Rank 8: 196 and 10.5% of ranged attack power since build 71309 (WoWSims 0bc8bf0, EV-0068; was 280 and 15%).
  arcaneShot: { mana: Math.round(BASE_MANA * 0.11), cooldown: 6, damage: 196, rap: 0.105 },
  // Rank 8 (gs Oct 21): rank 9 is an Ahn'Qiraj book, and raids open on 9 December. RAP: 3 % a tick (both sims since Oct 28).
  serpentSting: { mana: 230, ticks: 5, period: 3, tick: 100, rap: 0.05 },
  sniperShot: { mana: 365, cast: 4, cooldown: 15, bonus: 590, range: 45 },
  huntersMark: { mana: 60, duration: 120, rap: 90 },   // rank 4: 90 since build 71309 (WoWSims 0bc8bf0; was 143)
  rapidFire: { mana: 100, cooldown: 300, duration: 15, haste: 0.4 },
  aspectOfTheHawk: { mana: 120, rap: 110 },   // rank 6, doubled by the November hotfix (rank 7 is an Ahn'Qiraj book)
  aspectOfTheBeast: { mana: 110, ap: 110 },
  trueshotAura: { mana: 425, rap: 90 },   // rank 5: 90 since build 71309 (WoWSims 0bc8bf0; was 100)
  // Lone Wolf: +15% damage with no pet out since build 71309 (WoWSims 0bc8bf0, row 415370; was 20%).
  loneWolf: 1.15,
  bestialWrath: { mana: Math.round(BASE_MANA * 0.12), cooldown: 120, duration: 18, damage: 1.5 },
  intimidation: { mana: Math.round(BASE_MANA * 0.08), cooldown: 60, window: 15 },
  // Hawks from combat logs (gs Oct 27): 80 % of your RAP as attack power (128.8 per DPS), a swing of 7.1-14.3 before Unleashed
  // Fury, your crit plus Ferocity's, your hit, on the white melee table.
  // Since the Nov 10 hotfix (WoWSims, from level 48 logs): 80% of your ranged attack power plus 7 and 14 a point of the
  // bow's dps; a swing of 0.185 of the creature dps over 2.5 sec, 22% either side, 60 attack power a point of dps, both
  // before Unleashed Fury 5/5 and Focused Fire 2/2. Arcane Shot and Summon Hawk cost 11% of base mana (build 70888).
  // 161a620: the dive flies 1 sec and the hawk comes with it; its swing is 0.153 of the creature DPS (15.37-24.05) and its
  // AP is 80% of (RAP + 14 x your main hand's DPS), or + 7 with no main hand: the bow no longer counts.
  // WoWSims 4269136: a hawk's crit is the pet's, your whole crit (the higher of melee and ranged) plus Ferocity, no longer half.
  // WoWSims 0bc8bf0: the dive is 81 plus 4% of RAP (build 71309; was 108 and 5%); the swing is 0.125 of the creature DPS, now
  // 72.54 (EV-0073, 287ab0a85: 15.07-23.58), and takes 2.5/112 of the hawk's AP, 131.38 a DPS before Unleashed Fury and
  // Focused Fire (f0bc8b8ac, the Dec 4 hotfix).
  summonHawk: { mana: Math.round(BASE_MANA * 0.11), cooldown: 6, dive: 81, diveRap: 0.04, flight: 1, duration: 18, max: 2, swing: 2.5, swingMin: 15.07, swingMax: 23.58, apShare: 0.8, weaponAp: 7, weaponApPerDps: 14, apPerDps: 131.38, critShare: 1 },
  raptorStrike: { mana: 100, cooldown: 6, bonus: 70 },
  mongooseBite: { mana: 65, cooldown: 5, bonus: 57, window: 10, dodgeWindow: 5 },
  // Its 8 s is a category cooldown shared with Aimed Shot and Multi-Shot (6 s): one timer (WoWSims 0bc8bf0, row 1317257).
  striderKick: { mana: Math.round(BASE_MANA * 0.0581), cooldown: 8 },
  wingClip: { mana: 80, damage: 50 },
  // Fire traps scale with 13 % of the higher of attack power and ranged attack power, fixed when placed (MythicSim in game, gs Oct 21).
  // A trap arms 0.8 s after it is placed, then springs at a point even in the next 0.4 s; about one in four (24%)
  // springs a 0.4 s check later (WoWSims 4269136). It takes a target within 5 yd when placed.
  immolationTrap: { mana: 245, cooldown: 30, total: 690, ticks: 5, period: 3, apShare: 0.13, radius: 5, arming: 0.8, check: 0.4, lateCheck: 0.24 },
  // Rank 3 (14317, its blast 14315 and ground effect 1334709, WoWSims 0bc8bf0 traps.go): 208-265 Fire plus 10% of RAP
  // (EV-0068) to every enemy within 10 yd, then 33 every 2 s for 20 s, no RAP. Arms and springs as Immolation Trap.
  explosiveTrap: { mana: 520, cooldown: 30, min: 208, max: 265, rap: 0.1, area: 10, tick: 33, ticks: 10, period: 2 },
  laceratingStrikes: { share: 0.4, ticks: 7, period: 3 },
  quickShots: { haste: 0.3, duration: 12 },
  manaPotion: { min: 1350, max: 2250, cooldown: 120 },
  // Pet's white swing: WoWSims 0bc8bf0 (pets.go, EV-0070, EV-0071). Its own attack power is 0.3 x 14 of the level 60 creature
  // DPS (72.54 since push 114836, 4f9dcac2b: 304.68), plus 10% of your higher attack power; the weapon is the rest of the
  // creature DPS over 2 s, 1.4 x 72.54 = 101.56, 20% either side; AP/14 x 2.0 on top, times speed / 2 for a Cat. Hunter Pet
  // Scaling takes 17% off the white swing only (autoAttack: push 114916, EV-0280). Claw and Bite are their rows' amounts, no
  // creature DPS. Happiness +25%, the Cat's and Raptor's family passive +10%.
  pet: {
    min: 81.25, max: 121.87, apBase: 304.68, apShare: 0.1, happiness: 1.25, family: 1.1, autoAttack: 0.83, // Cat or Raptor
    // Oct 15: pets have no crit of their own; they take yours (the higher of melee and ranged) plus Ferocity.
    // Autocast decides every 0.8 s, and waits two steps after a cast (WoWSims 4269136, from logs).
    // Focus caps at 100 (WoWSims 933a712, EV-0072: no pet logs more than 100).
    focusPerSecond: 10, focusCap: 100, autocastStep: 0.8, baseCrit: 0,
    claw: { focus: 25, min: 43, max: 59 }, bite: { focus: 35, cooldown: 10, min: 81, max: 99 },
    frenzy: { speed: 1.3, duration: 8 },
  },
  spirit: 71,
};
