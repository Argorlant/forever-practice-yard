// A role is the assignment for this pull. Each encounter keeps its own
// comparison columns (e.g. a split by phase, or one for the whole fight).
import type { Combat } from '../engine/combat';

export interface JobDefinition<J extends string> {
  id: J;
  name: string;
  description: string;
  for: 'tank' | 'damage' | 'either';
  /** Any one learned spell qualifies, even when it has no button. */
  requires?: readonly string[];
}

export interface Assignment<J extends string, L> {
  job: J;
  logs: L | null;
}

export interface JobList<J extends string, L, R extends Assignment<J, L> = Assignment<J, L>> {
  choices: JobDefinition<J>[];
  defaultFor(spec: string, build: string | undefined, tank: boolean): R;
  assign(job: J, usual: R): R;
}

export function tankBuild(c: Combat): boolean {
  return !!c.spec.tank || !!c.spec.builds?.find(b => b.id === c.options.build)?.tank;
}

export function jobsFor<J extends string, L, R extends Assignment<J, L>>(list: JobList<J, L, R>, c: Combat, saved?: string) {
  const build = c.options.build as string | undefined;
  const tank = tankBuild(c);
  const choices = list.choices.filter(j =>
    (j.for === 'either' || (j.for === 'tank') === tank) &&
    (!j.requires || j.requires.some(id => {
      const a = c.ability(id);
      return !!a && (!a.learned || a.learned(c)) && (!a.race || a.race.includes(c.race.split('-')[0]));
    })));
  const usual = list.defaultFor(c.spec.id, build, tank);
  const selected = choices.find(j => j.id === saved);
  // An ineligible override (e.g. after changing talents) never bypasses the filter.
  const role = list.assign(selected?.id ?? usual.job, usual);
  return { choices, usual: usual.job, selected: selected?.id ?? '', role };
}

/** Each eligible spec counts once. The logs give rounded percentages. */
export function average(values: number[]): number {
  return Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
}
