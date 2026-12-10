// WoW Forever paladin talents and the builds the sims use. Order: WoWSims
// Forever's tree after the live hotfix of 30 October (Holy 17, Protection 17,
// Retribution 17). See research/paladin_forever.md → Talents and Builds.
import type { Binding, Stats } from '../../engine/types';
import { decodeTalents, talentSplit, talentSummary } from '../common';
import { gearOptions } from '../gear';
import { GS_PROT_STATS, PROT_STATS, RET_STATS, SHOCK_STATS } from './data';

const TREES = [
  ['spiritualFocus', 'divineStrength', 'healingLight', 'reverence', 'improvedSeals', 'purifyingPower', 'divineFavor', 'illumination',
    'holyConduit', 'divinePrecision', 'infusionOfLight', 'oathOfLight', 'consecratedGround', 'holyShock', 'boundlessLight', 'holyPower',
    'lightsVigil'],
  ['divineIntellect', 'redoubt', 'precision', 'guardiansFavor', 'sacredDuty', 'templarsBulwark', 'improvedHammerOfJustice',
    'shieldSpecialization', 'toughness', 'swiftJudgement', 'improvedRighteousFury', 'anticipation', 'stoicism', 'holyShield', 'reckoning',
    'ironCreed', 'shieldsworn'],
  ['deflection', 'benediction', 'improvedJudgement', 'conviction', 'sanctifiedJudgement', 'vindication', 'unyieldingFaith',
    'sealOfCommand', 'pursuitOfJustice', 'eyeForAnEye', 'sacredArbiter', 'twoHandedWeaponSpecialization', 'turnEvil', 'repentance',
    'vengeance', 'championOfTheLight', 'unsealedWrath'],
] as const;

export type TalentKey = (typeof TREES)[number][number];
export type Talents = Record<TalentKey, number>;

const NAMES: Record<TalentKey, string> = {
  spiritualFocus: 'Spiritual Focus', divineStrength: 'Divine Strength', healingLight: 'Healing Light', reverence: 'Reverence',
  improvedSeals: 'Improved Seals', purifyingPower: 'Purifying Power', divineFavor: 'Divine Favor', illumination: 'Illumination',
  holyConduit: 'Holy Conduit', divinePrecision: 'Divine Precision', infusionOfLight: 'Infusion of Light', oathOfLight: 'Oath of Light',
  consecratedGround: 'Consecrated Ground', holyShock: 'Holy Shock', boundlessLight: 'Boundless Light', holyPower: 'Holy Power',
  lightsVigil: "Light's Vigil",
  divineIntellect: 'Divine Intellect', redoubt: 'Redoubt', precision: 'Precision', guardiansFavor: "Guardian's Favor", sacredDuty: 'Sacred Duty',
  templarsBulwark: "Templar's Bulwark", improvedHammerOfJustice: 'Improved Hammer of Justice', shieldSpecialization: 'Shield Specialization',
  toughness: 'Toughness', swiftJudgement: 'Swift Judgement', improvedRighteousFury: 'Improved Righteous Fury', anticipation: 'Anticipation',
  stoicism: 'Stoicism', holyShield: 'Holy Shield', reckoning: 'Reckoning', ironCreed: 'Iron Creed', shieldsworn: 'Shieldsworn',
  deflection: 'Deflection', benediction: 'Benediction', improvedJudgement: 'Improved Judgement', conviction: 'Conviction',
  sanctifiedJudgement: 'Sanctified Judgement', vindication: 'Vindication', unyieldingFaith: 'Unyielding Faith', sealOfCommand: 'Seal of Command',
  pursuitOfJustice: 'Pursuit of Justice', eyeForAnEye: 'Eye for an Eye', sacredArbiter: 'Sacred Arbiter',
  twoHandedWeaponSpecialization: 'Two-Handed Weapon Specialization', turnEvil: 'Turn Evil', repentance: 'Repentance', vengeance: 'Vengeance',
  championOfTheLight: 'Champion of the Light', unsealedWrath: 'Unsealed Wrath',
};

const NEW_IN_FOREVER = new Set<TalentKey>(['improvedSeals', 'reverence', 'purifyingPower', 'infusionOfLight', 'divinePrecision',
  'oathOfLight', 'consecratedGround', 'boundlessLight', 'lightsVigil', 'sacredDuty', 'swiftJudgement', 'templarsBulwark', 'stoicism',
  'ironCreed', 'shieldsworn', 'holyConduit', 'sanctifiedJudgement', 'sacredArbiter', 'turnEvil', 'championOfTheLight', 'unsealedWrath']);

export type PaladinSpec = 'ret' | 'prot' | 'shock';

export interface Build {
  id: string;
  spec: PaladinSpec;
  name: string;
  talentString: string;
  source: string;
  stats: Stats;
  bar: Binding[];
  tank?: boolean;
  options?: Record<string, number>;
}

const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8',
  'KeyR', 'KeyF', 'KeyG', 'KeyT', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
const bar = (ids: (string | null)[]): Binding[] => KEYS.map((key, i) => ({ id: ids[i] ?? null, key }));

// Seal of Fury for the Unsealed Wrath twist with Seal of Righteousness (WoWSims 4269136).
const RET_BAR = bar(['holyStrike', 'judgement', 'sealOfCommand', 'sealOfRighteousness', 'consecration', 'hammerOfWrath', 'exorcism', 'manaPotion',
  'attack', 'layOnHands', 'sealOfFury']);
const PROT_BAR = bar(['holyStrike', 'judgement', 'holyShield', 'consecration', 'sealOfRighteousness', 'sealOfFury', 'righteousFury', 'templarsBulwark',
  'attack', 'swiftJudgement', 'hammerOfWrath', 'layOnHands', 'exorcism', 'manaPotion']);
const SHOCK_BAR = bar(['holyShock', 'holyStrike', 'judgement', 'sealOfCommand', 'divineFavor', 'consecration', 'exorcism', 'hammerOfWrath',
  'attack', 'sealOfRighteousness', 'manaPotion', 'layOnHands']);

export const WS = 'wowsims/forever';
/** A build with no equivalent in WoWSims Forever: it stays, for whoever practises it. */
const COMMUNITY = 'community, from gunba/wow-forever-sim, re-spent for the Oct 30 trees';
export const BUILDS: Build[] = [
  // WoWSims 4269136: Reverence's 2 points go into Precision 3/3.
  { id: 'ret', spec: 'ret', name: 'Retribution (Unsealed Wrath)', talentString: '050050002-503-05233011201301351', source: WS, stats: RET_STATS, bar: RET_BAR, options: { ...gearOptions('paladin-ret') } },
  // WoWSims 0bc8bf0's defaults.siml (7ffe5bc9a): the Holy tree empty, Toughness 3, Anticipation 5, Conviction 3, Sanctified Judgement 3.
  { id: 'prot', spec: 'prot', name: 'Protection', talentString: '-05302102313501531-50233000201', source: WS, stats: PROT_STATS, bar: PROT_BAR, tank: true, options: { ...gearOptions('paladin-prot') } },
  { id: 'prot-shieldsworn', spec: 'prot', name: 'Protection (Shieldsworn), deeper', talentString: '-55302102513501531-0522', source: COMMUNITY, stats: GS_PROT_STATS, bar: PROT_BAR, tank: true, options: { mana: 4000, spirit: 100, mp5: 0 } },
  { id: 'shockadin', spec: 'shock', name: 'Shockadin', talentString: '05025210221001--0523330110130035', source: WS, stats: SHOCK_STATS, bar: SHOCK_BAR, options: { ...gearOptions('paladin-shock') } },
];

export const buildsFor = (spec: PaladinSpec) => BUILDS.filter((b) => b.spec === spec);
export const buildLabel = (b: Build) => `${b.name} ${talentSplit(b.talentString)} (${b.source})`;

const cache = new Map<string, Talents>();
export function buildById(id: unknown, spec: PaladinSpec): Build {
  return BUILDS.find((b) => b.id === id && b.spec === spec) ?? buildsFor(spec)[0];
}
/** A build's talents, or your own (`custom`, a talent string from Settings → Edit talents). */
export function talentsFor(id: unknown, spec: PaladinSpec, custom?: unknown): Talents {
  const own = typeof custom === 'string' && custom ? custom : null;
  const string = own ?? buildById(id, spec).talentString;
  const key = own ? `custom:${own}` : buildById(id, spec).id;
  let t = cache.get(key);
  if (!t) cache.set(key, (t = decodeTalents(TREES, string)));
  return t;
}
export const summary = (t: Talents) => talentSummary(['Holy', 'Protection', 'Retribution'], TREES, NAMES, NEW_IN_FOREVER, t);
