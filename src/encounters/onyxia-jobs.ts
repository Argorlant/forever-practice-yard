// Your job at Onyxia, by spec and build, as raiders of that spec did it in the
// 20 first kills on forever.warcraftlogs.com (research/onyxia_forever.md):
// which share of their damage went to Onyxia, the whelps and the Lair Guards,
// after she lifted off in phase two and in phase three. First kills only:
// speed-ranked and farm kills are played differently.

import { average, type Assignment, type JobList } from './jobs';

/**
 * What you do in phase two:
 * - `guard`: melee; the Lair Guard from the cave on your side, then the whelps there.
 * - `onyxia`: you stay on her.
 * - `aoe`: on her, and you sweep each whelp wave at your side's whelp tank.
 * - `whelpTank`: your side's whelps come to you; you hold them while the raid's area damage kills them.
 * - `guardTank`: the Lair Guard from your side's cave comes to you; you hold it while the raid kills it.
 */
export type Job = 'guard' | 'onyxia' | 'aoe' | 'whelpTank' | 'guardTank';

export interface Role extends Assignment<Job, SpecShare> {
  /** Phase three's whelp wave is yours too: you sweep it, or (a whelp tank) it comes to you. */
  p3Whelps: boolean;
}

export interface SpecShare {
  /** As the logs name the spec, e.g. "Combat Rogue". */
  name: string;
  /** Players of the spec over the 20 kills. */
  players: number;
  /** Phase two after she lifts off: share of damage to Onyxia, whelps and Lair Guards (percent). */
  p2: { ony: number; whelp: number; guard: number };
  /** Phase three: Onyxia and whelps. */
  p3: { ony: number; whelp: number };
}

const share = (name: string, players: number, p2: [number, number, number], p3: [number, number]): SpecShare =>
  ({ name, players, p2: { ony: p2[0], whelp: p2[1], guard: p2[2] }, p3: { ony: p3[0], whelp: p3[1] } });

/** The logs, spec by spec (players; phase two after lift-off: Onyxia, whelps, guards; phase three: Onyxia, whelps). */
const LOGS = {
  affliction: share('Affliction Warlock', 67, [80, 8, 12], [86, 14]),
  demonology: share('Demonology Warlock', 8, [80, 12, 8], [53, 47]),
  shadow: share('Shadow Priest', 33, [73, 10, 18], [97, 3]),
  elemental: share('Elemental Shaman', 10, [71, 19, 10], [82, 18]),
  arcane: share('Arcane Mage', 48, [70, 18, 12], [71, 29]),
  marksmanship: share('Marksmanship Hunter', 58, [67, 16, 17], [86, 14]),
  balance: share('Balance Druid', 20, [58, 27, 15], [78, 22]),
  fire: share('Fire Mage', 8, [58, 12, 30], [75, 25]),
  frost: share('Frost Mage', 22, [54, 28, 18], [79, 21]),
  beastMastery: share('Beast Mastery Hunter', 24, [50, 19, 31], [94, 6]),
  survival: share('Survival Hunter', 11, [22, 49, 28], [71, 29]),
  subtlety: share('Subtlety Rogue', 24, [14, 33, 53], [92, 8]),
  enhancement: share('Enhancement Shaman', 46, [13, 42, 45], [73, 27]),
  assassination: share('Assassination Rogue', 14, [12, 39, 49], [93, 7]),
  feral: share('Feral Druid', 33, [9, 43, 48], [80, 20]),
  retribution: share('Retribution Paladin', 37, [8, 48, 43], [67, 32]),
  combat: share('Combat Rogue', 30, [7, 41, 52], [81, 19]),
  arms: share('Arms Warrior', 8, [6, 59, 34], [77, 23]),
  fury: share('Fury Warrior', 58, [5, 54, 41], [74, 26]),
  protWarrior: share('Protection Warrior', 28, [4, 60, 36], [80, 20]),
  protPaladin: share('Protection Paladin', 26, [3, 80, 17], [37, 63]),
  guardian: share('Guardian Druid', 6, [16, 27, 57], [84, 16]),
};

/** Your job from your spec, your build and whether you tank. */
export function roleFor(specId: string, build: string | undefined, tank: boolean): Role {
  const role = (job: Job, logs: SpecShare | null, p3Whelps = false): Role => ({ job, logs, p3Whelps });
  const b = build ?? '';
  switch (specId) {
    case 'rogue':
      return role('guard', b.startsWith('combat') ? LOGS.combat : b === 'hemo-gs' ? LOGS.subtlety : LOGS.assassination);
    case 'warrior':
      if (tank) return role('guardTank', LOGS.protWarrior);
      return role('guard', b.startsWith('arms') ? LOGS.arms : LOGS.fury);
    case 'druid-cat': return role('guard', LOGS.feral);
    case 'druid-bear': return role('guardTank', LOGS.guardian);
    case 'druid-balance': return role('aoe', LOGS.balance);
    case 'paladin-ret': return role('guard', LOGS.retribution);
    case 'paladin-prot': return role('whelpTank', LOGS.protPaladin, true);
    // A holy paladin's spells: the logs' holy paladins heal, so no comparison.
    case 'paladin-shock': return role('onyxia', null);
    case 'hunter-bm': return role('onyxia', LOGS.beastMastery);
    case 'hunter-mm': return role('onyxia', LOGS.marksmanship);
    case 'hunter-sv': return role('guard', LOGS.survival);
    case 'priest-shadow': return role('onyxia', LOGS.shadow);
    // Smite: the logs' discipline and holy priests heal.
    case 'priest-smite': return role('onyxia', null);
    case 'mage-arcane': return role('aoe', LOGS.arcane, true);
    case 'mage-fire': return role('aoe', LOGS.fire, true);
    case 'mage-frost': return role('aoe', LOGS.frost, true);
    case 'warlock-affliction': return role('onyxia', LOGS.affliction);
    case 'warlock-demonology': return role('onyxia', LOGS.demonology, true);
    // Two destruction warlocks in the 20 kills: too few to compare.
    case 'warlock-destruction': return role('onyxia', null);
    case 'shaman-elemental': return role('onyxia', LOGS.elemental);
    case 'shaman-enhancement': return role('guard', LOGS.enhancement);
    // No shaman tanks in the logs.
    case 'shaman-tank': return role('guardTank', null);
    default: return role(tank ? 'guardTank' : 'onyxia', null);
  }
}

const groups: Record<Job, SpecShare[]> = {
  guard: [LOGS.combat, LOGS.assassination, LOGS.subtlety, LOGS.arms, LOGS.fury, LOGS.feral, LOGS.retribution, LOGS.survival, LOGS.enhancement],
  aoe: [LOGS.balance, LOGS.arcane, LOGS.fire, LOGS.frost],
  onyxia: [LOGS.affliction, LOGS.demonology, LOGS.shadow, LOGS.elemental, LOGS.marksmanship, LOGS.beastMastery],
  guardTank: [LOGS.guardian, LOGS.protWarrior],
  whelpTank: [LOGS.protPaladin],
};

export function jobAverage(job: Job): SpecShare {
  const group = groups[job];
  return share('Job average', group.reduce((s, g) => s + g.players, 0),
    [average(group.map(g => g.p2.ony)), average(group.map(g => g.p2.whelp)), average(group.map(g => g.p2.guard))],
    [average(group.map(g => g.p3.ony)), average(group.map(g => g.p3.whelp))]);
}

export const onyxiaJobs: JobList<Job, SpecShare, Role> = {
  choices: [
    { id: 'guard', name: 'Lair Guard', description: 'Kill your guard, then help with the whelps.', for: 'damage' },
    { id: 'onyxia', name: 'Onyxia', description: 'Stay on Onyxia through lift-off and landing.', for: 'damage' },
    { id: 'aoe', name: 'Sweep whelps', description: 'Attack Onyxia and sweep waves at the whelp tank.', for: 'damage' },
    { id: 'whelpTank', name: 'Tank whelps', description: 'Hold the whelps from your cave in both waves and tank Onyxia on the ground.', for: 'tank' },
    { id: 'guardTank', name: 'Tank a guard', description: 'Hold your Lair Guard and tank Onyxia on the ground.', for: 'tank' },
  ],
  // Wrapped, not passed as it is: the addon's Lua gives methods a self argument.
  defaultFor: (spec, build, tank) => roleFor(spec, build, tank),
  // Keep even the original null comparison in the event stream. The review
  // supplies the group average for specs without a logged sample.
  assign: (job, usual) => job === usual.job ? usual : {
    job, logs: jobAverage(job), p3Whelps: job === 'aoe' || job === 'whelpTank',
  },
};
