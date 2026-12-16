import { slowSpells } from '../engine/slows';
import { average, type Assignment, type JobList } from './jobs';

export type KhalithJob = 'tank' | 'slow' | 'both' | 'kite';
export interface Split { arrax: number; khalith: number; cocoon: number }
export interface Sample extends Split { name: string; players: number }
export type KhalithRole = Assignment<KhalithJob, Sample>;

// split.json, 20 first kills. Exclude healers and samples below five players.
// These are whole-kill percentages, not a renormalization over two targets.
const sample = (name: string, players: number, arrax: number, khalith: number, cocoon = 0): Sample =>
  ({ name, players, arrax, khalith, cocoon });
const damage: Record<string, Sample> = {
  fury: sample('Fury Warrior', 11, 57, 42),
  subtlety: sample('Subtlety Rogue', 9, 38, 62),
  'paladin-ret': sample('Retribution Paladin', 13, 85, 14),
  'druid-cat': sample('Feral Druid', 12, 77, 22),
  'druid-balance': sample('Balance Druid', 5, 64, 34, 2),
  'hunter-mm': sample('Marksmanship Hunter', 9, 49, 49, 2),
  'hunter-bm': sample('Beast Mastery Hunter', 10, 51, 48),
  'warlock-affliction': sample('Affliction Warlock', 15, 44, 55),
  'mage-arcane': sample('Arcane Mage', 9, 62, 36, 2),
  'mage-frost': sample('Frost Mage', 5, 25, 74),
  'shaman-enhancement': sample('Enhancement Shaman', 12, 71, 28),
  'priest-shadow': sample('Shadow Priest', 7, 39, 61),
};
const tanks = [sample('Protection Warrior', 15, 87, 13), sample('Protection Paladin', 8, 94, 6)];
const raiders = ['fury', 'subtlety', 'paladin-ret', 'druid-cat', 'druid-balance', 'hunter-mm', 'hunter-bm',
  'warlock-affliction', 'mage-arcane', 'mage-frost', 'shaman-enhancement', 'priest-shadow'].map(id => damage[id]);

function mean(name: string, group: Sample[]) {
  return sample(name, group.reduce((n, s) => n + s.players, 0), average(group.map(s => s.arrax)),
    average(group.map(s => s.khalith)), average(group.map(s => s.cocoon)));
}
const tankMean = mean('Tank average', tanks);
const damageMean = mean('Damage spec average', raiders);

export function khalithRoleFor(spec: string, build: string | undefined, tank: boolean): KhalithRole {
  if (tank) return { job: 'tank', logs: spec === 'warrior' ? tanks[0] : spec === 'paladin-prot' ? tanks[1] : tankMean };
  const key = spec === 'warrior' && !build?.startsWith('arms') ? 'fury'
    : spec === 'rogue' && build === 'hemo-gs' ? 'subtlety' : spec;
  return { job: 'both', logs: damage[key] ?? damageMean };
}

export const khalithJobs: JobList<KhalithJob, Sample> = {
  choices: [
    { id: 'tank', name: 'Tank Arrax', for: 'tank', description: 'Keep Arrax in the middle. Save a defensive for Pierce.' },
    { id: 'both', name: 'Both spiders', for: 'either', description: 'Balance their health and break cocoons first.' },
    { id: 'slow', name: 'Slow Khalith', for: 'either', requires: slowSpells, description: 'Keep her slowed yourself. No backup slower.' },
    { id: 'kite', name: 'Practice kiting', for: 'either', description: 'Every Fixate is yours. Circle Arrax.' },
  ],
  // Wrapped, not passed as it is: the addon's Lua gives methods a self argument.
  defaultFor: (spec, build, tank) => khalithRoleFor(spec, build, tank),
  // Neither Fixate nor snare duties can be tied to specs in this export.
  // Give the damage-group baseline, explicitly labelled as such in the review.
  assign: (job, usual) => job === usual.job ? usual : { job, logs: job === 'tank' ? tankMean : damageMean },
};
