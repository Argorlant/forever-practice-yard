import { samples } from './deeps-samples';
import { average } from './jobs';

export interface Reference {
  name: string;
  players: number;
  values: number[];
}

const names: Record<string, string> = {
  prot: 'Protection Warrior', 'paladin-prot': 'Protection Paladin', 'druid-bear': 'Guardian Druid',
  fury: 'Fury Warrior', combat: 'Combat Rogue', assassination: 'Assassination Rogue', subtlety: 'Subtlety Rogue',
  'druid-cat': 'Feral Druid', 'druid-balance': 'Balance Druid', 'hunter-bm': 'Beast Mastery Hunter',
  'hunter-mm': 'Marksmanship Hunter', 'hunter-sv': 'Survival Hunter', 'mage-arcane': 'Arcane Mage',
  'mage-fire': 'Fire Mage', 'paladin-ret': 'Retribution Paladin', 'priest-shadow': 'Shadow Priest',
  'shaman-enhancement': 'Enhancement Shaman', 'warlock-affliction': 'Affliction Warlock',
  arms: 'Arms Warrior', 'mage-frost': 'Frost Mage', 'shaman-elemental': 'Elemental Shaman',
  'warlock-destruction': 'Destruction Warlock', 'warlock-demonology': 'Demonology Warlock',
};

export function reference(id: string, spec: string, build: string | undefined, tank: boolean): Reference {
  const key = spec === 'warrior' ? tank ? 'prot' : build?.startsWith('arms') ? 'arms' : 'fury'
    : spec === 'rogue' ? build?.startsWith('hemo') ? 'subtlety' : build === 'mutilate-gs' ? 'assassination' : 'combat'
    : spec;
  // Keep the same baseline when the trainee chooses another assignment.
  const rows = samples[id].filter(row => ['prot', 'paladin-prot', 'druid-bear'].includes(row[0]) === tank);
  const exact = rows.find(row => row[0] === key);
  if (exact) return { name: names[key], players: exact[1], values: exact.slice(2) as number[] };
  return {
    name: tank ? 'Tank average' : 'Damage spec average',
    players: rows.reduce((n, row) => n + row[1], 0),
    values: rows[0].slice(2).map((_, i) => average(rows.map(row => row[i + 2] as number))),
  };
}
