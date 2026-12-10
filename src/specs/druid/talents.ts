// WoW Forever druid talents and the builds the sims use. Order: the trees after
// the live hotfix of 30 October (Balance 16, Feral Combat 20, Restoration 16), the
// same as WoWSims Forever's, whose presets come first; Balance's talents as hotfix
// push 114344 reworked them (WoWSims 4269136). See research/druid_forever.md →
// Talents and Builds.
import type { Binding, Stats } from '../../engine/types';
import { decodeTalents, talentSplit, talentSummary } from '../common';
import { gearOptions } from '../gear';
import { BALANCE_STATS, BEAR_STATS, CAT_STATS, GS_BEAR_STATS, GS_CAT_STATS, HYBRID_BEAR_STATS, HYBRID_CAT_STATS } from './data';

const TREES = [
  ['starlightWrath', 'genesis', 'moonglow', 'moonAndStars', 'naturesMajesty', 'naturesReach', 'improvedEntanglingRoots',
    'naturesSplendor', 'insectSwarm', 'vengeance', 'improvedStarfire', 'overgrowth', 'naturesGrace', 'eclipse', 'dreamstate', 'moonkinForm'],
  ['ferocity', 'furor', 'feralSwiftness', 'feralInstinct', 'brutalImpact', 'thickHide', 'shreddingAttacks', 'savageFury',
    'feralCharge', 'sharpenedClaws', 'predatoryStrikes', 'lacerate', 'predatoryDiscipline', 'bloodFrenzy', 'leaderOfThePack',
    'naturalInstinct', 'rendAndTear', 'naturalReaction', 'primalBite', 'shiftingPower'],
  ['naturesFocus', 'heartOfTheWild', 'naturalist', 'reflection', 'naturalShapeshifter', 'subtlety', 'giftOfNature', 'bloom',
    'tranquilSpirit', 'improvedRejuvenation', 'swiftmend', 'naturesSwiftness', 'livingSpirit', 'improvedTranquility', 'improvedRegrowth', 'wildGrowth'],
] as const;

export type TalentKey = (typeof TREES)[number][number];
export type Talents = Record<TalentKey, number>;

const NAMES: Record<TalentKey, string> = {
  starlightWrath: 'Starlight Wrath', genesis: 'Genesis', moonglow: 'Moonglow', moonAndStars: 'Moon and Stars',
  naturesMajesty: "Nature's Majesty", naturesReach: "Nature's Reach", improvedEntanglingRoots: 'Improved Entangling Roots',
  naturesSplendor: "Nature's Splendor", insectSwarm: 'Insect Swarm', vengeance: 'Vengeance', improvedStarfire: 'Improved Starfire',
  overgrowth: 'Overgrowth', naturesGrace: "Nature's Grace", eclipse: 'Eclipse', dreamstate: 'Dreamstate', moonkinForm: 'Moonkin Form',
  ferocity: 'Ferocity', heartOfTheWild: 'Heart of the Wild', feralSwiftness: 'Feral Swiftness', feralInstinct: 'Feral Instinct',
  brutalImpact: 'Brutal Impact', thickHide: 'Thick Hide', shreddingAttacks: 'Shredding Attacks', savageFury: 'Savage Fury',
  feralCharge: 'Feral Charge', sharpenedClaws: 'Sharpened Claws', shiftingPower: 'Shifting Power', primalBite: 'Primal Bite',
  predatoryStrikes: 'Predatory Strikes', lacerate: 'Lacerate', predatoryDiscipline: 'Predatory Discipline', bloodFrenzy: 'Blood Frenzy',
  leaderOfThePack: 'Leader of the Pack', naturalInstinct: 'Natural Instinct', naturalReaction: 'Natural Reaction',
  rendAndTear: 'Rend and Tear',
  naturesFocus: "Nature's Focus", furor: 'Furor', naturalist: 'Naturalist', subtlety: 'Subtlety', naturalShapeshifter: 'Natural Shapeshifter',
  reflection: 'Reflection', giftOfNature: 'Gift of Nature', bloom: 'Bloom', tranquilSpirit: 'Tranquil Spirit',
  improvedRejuvenation: 'Improved Rejuvenation', swiftmend: 'Swiftmend', naturesSwiftness: "Nature's Swiftness", livingSpirit: 'Living Spirit',
  improvedTranquility: 'Improved Tranquility', improvedRegrowth: 'Improved Regrowth', wildGrowth: 'Wild Growth',
};

const NEW_IN_FOREVER = new Set<TalentKey>(['genesis', 'naturesMajesty', 'naturesSplendor', 'overgrowth', 'eclipse', 'dreamstate', 'shiftingPower',
  'primalBite', 'lacerate', 'predatoryDiscipline', 'naturalInstinct', 'naturalReaction', 'rendAndTear', 'bloom',
  'livingSpirit', 'wildGrowth']);

export type DruidSpec = 'cat' | 'bear' | 'balance';

export interface Build {
  id: string;
  spec: DruidSpec;
  name: string;
  talentString: string;
  source: string;
  stats: Stats;
  bar: Binding[];
  tank?: boolean;
  options?: Record<string, number | boolean>;
}

const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8',
  'KeyR', 'KeyF', 'KeyG', 'KeyT', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
const bar = (ids: (string | null)[]): Binding[] => ids.map((id, i) => ({ id, key: KEYS[i] }));

const CAT_BAR = bar(['shred', 'claw', 'rake', 'rip', 'ferociousBite', 'shiftingPower', 'faerieFire', null,
  'prowl', 'ravage', 'pounce', 'cower', 'manaPotion', 'thistleTea', 'dash', 'attack']);
const BEAR_BAR = bar(['primalBite', 'lacerate', 'maul', 'swipe', 'demoralizingRoar', 'faerieFire', 'druidEnrage', null,
  'attack', 'frenziedRegeneration', 'barkskin', 'bash', 'feralCharge', 'growl', 'ragePotion', null]);
const BALANCE_BAR = bar(['wrath', 'starfire', 'moonfire', 'insectSwarm', 'faerieFire', 'innervate', 'moonkinForm', 'barkskin',
  'manaPotion', null, null, null, null, null, null, null]);

export const WS = 'wowsims/forever';
/** Builds with no equivalent in WoWSims Forever: they stay, for whoever practises them, re-spent for the Oct 30 trees. */
const COMMUNITY = 'community, from gunba/wow-forever-sim, re-spent for the Oct 30 trees';
export const BUILDS: Build[] = [
  // WoWSims 0bc8bf0's Cat set: no Wolfshead Helm, and Idol of the Dream in the relic slot.
  { id: 'cat', spec: 'cat', name: 'Feral Cat', talentString: '050021-53200032123012125001-055', source: WS, stats: CAT_STATS, bar: CAT_BAR,
    options: { mana: gearOptions('druid-cat').mana, wolfshead: false, howlingIdol: false, idolOfTheDream: true, idolOfFerocity: false } },
  // Its Hybrid set (0bc8bf0): tank pieces and Idol of Ferocity, which turns on the list's Ferocity Hybrid tuning.
  { id: 'hybrid-cat', spec: 'cat', name: 'Hybrid', talentString: '050012-50230302123110125011-055', source: WS, stats: HYBRID_CAT_STATS, bar: CAT_BAR,
    options: { mana: gearOptions('druid-hybrid').mana, wolfshead: false, howlingIdol: false, idolOfTheDream: false, idolOfFerocity: true } },
  { id: 'cat-feral', spec: 'cat', name: 'Feral, deeper (Natural Shapeshifter)', talentString: '-55220132023012125011-05503', source: COMMUNITY, stats: GS_CAT_STATS, bar: CAT_BAR, options: { mana: 3000 } },
  // WoWSims 0bc8bf0's Default build (47793950a): the Bear talents on the Bear set, no Wolfshead Helm, Idol of Brutality.
  { id: 'bear', spec: 'bear', name: 'Bear tank', talentString: '-50230332123110125511-055', source: WS, stats: BEAR_STATS, bar: BEAR_BAR, tank: true,
    options: { wolfshead: false, idolOfBrutality: true } },
  { id: 'hybrid-bear', spec: 'bear', name: 'Hybrid', talentString: '050012-50230302123110125011-055', source: WS, stats: HYBRID_BEAR_STATS, bar: BEAR_BAR, tank: true,
    options: { wolfshead: false, idolOfBrutality: true } },
  { id: 'bear-deep', spec: 'bear', name: 'Bear tank, deeper', talentString: '01-5502233212310212551-05', source: COMMUNITY, stats: GS_BEAR_STATS, bar: BEAR_BAR, tank: true },
  // WoWSims 933a712's default build (defaults.siml, 46c53a2e6): Dreamstate 2, Heart of the Wild 5 and no Subtlety since
  // 4269136's. The community Balance build it now nearly matches is retired: a saved choice of it opens this one.
  { id: 'moonkin', spec: 'balance', name: 'Moonkin', talentString: '5532220115001321--5553', source: WS, stats: BALANCE_STATS, bar: BALANCE_BAR, options: { ...gearOptions('druid-balance') } },
];

export const buildsFor = (spec: DruidSpec) => BUILDS.filter((b) => b.spec === spec);
export const buildLabel = (b: Build) => `${b.name} ${talentSplit(b.talentString)} (${b.source})`;

const cache = new Map<string, Talents>();
export function buildById(id: unknown, spec: DruidSpec): Build {
  return BUILDS.find((b) => b.id === id && b.spec === spec) ?? buildsFor(spec)[0];
}
/** A build's talents, or your own (`custom`, a talent string from Settings → Edit talents). */
export function talentsFor(id: unknown, spec: DruidSpec, custom?: unknown): Talents {
  const own = typeof custom === 'string' && custom ? custom : null;
  const string = own ?? buildById(id, spec).talentString;
  const key = own ? `custom:${own}` : buildById(id, spec).id;
  let t = cache.get(key);
  if (!t) cache.set(key, (t = decodeTalents(TREES, string)));
  return t;
}
export const summary = (t: Talents) => talentSummary(['Balance', 'Feral Combat', 'Restoration'], TREES, NAMES, NEW_IN_FOREVER, t);
