// The fights of Hyjal Summit and the jobs you can take in each.
import type { Reference } from './deeps-logs';
import { reference } from './deeps-logs';
import { samples } from './deeps-samples';
import type { JobDefinition, JobList } from './jobs';

export const summitNames = {
  bandalar: 'Bandalar', gloomlurker: 'Old Gloomlurker', gharalis: 'Gharalis the Abyssal', kathris: 'Kathris the Haunted',
  ancient: 'Ancient of Decay', battalion: 'Time-Lost Battalion', sylvestris: 'Sylvestris Dusksong', anara: 'Anara Chillwind',
  minderel: 'Elder Minderel', stillwind: 'Tracker Stillwind', council: 'Council of Thorns', nythus: 'Nythus the Dreambound', wildking: 'The Wild King',
};
export type SummitId = keyof typeof summitNames;
/** In the raid's order. A list, so the addon's Lua can read it. */
export const SUMMIT: SummitId[] = ['bandalar', 'gloomlurker', 'gharalis', 'kathris', 'ancient', 'battalion', 'sylvestris', 'anara', 'minderel', 'stillwind', 'council', 'nythus', 'wildking'];
export function isSummit(id: string | null): id is SummitId {
  return id !== null && SUMMIT.indexOf(id as SummitId) >= 0;
}
/** `drill` jobs start with their mechanic and see it more often; `kick` owns the interrupts. */
export type SummitJob = 'damage' | 'tank' | 'boss' | 'kick' | 'mark' | 'adds' | 'trap' | 'late';

/** Any of these stops a cast. */
export const interrupts = ['kick', 'pummel', 'shieldBash', 'earthShock', 'counterspell', 'silence', 'spellLock', 'silencingShot', 'feralCharge'];

const job = (id: SummitJob, name: string, description: string, forWhom: JobDefinition<SummitJob>['for'] = 'damage', requires?: readonly string[]): JobDefinition<SummitJob> =>
  ({ id, name, description, for: forWhom, requires });

const choices: Record<SummitId, JobDefinition<SummitJob>[]> = {
  bandalar: [
    job('damage', 'Boss and Treants', 'Stay behind him. Cleave the Treants the tank brings to him.'),
    job('boss', 'Stay on Bandalar', 'Hit only him. The others deal with the Treants.'),
    job('mark', "Practice Heaven's Wrath", 'You are marked every time. Run 10 yards from everyone before it goes off.'),
    job('tank', 'Tank him', 'Keep him turned away from the raid and gather the Treants on him.', 'tank'),
  ],
  gloomlurker: [
    job('damage', 'Horror first', 'Run to every Horror and kill it: it drains the raid while it lives.'),
    job('boss', 'Stay on Gloomlurker', 'Hit only him. The other group kills the Horrors in the mist.'),
    job('tank', 'Tank him', 'Hold him in the middle, far from the Horrors. Trade with the other tank after Mournful Blow.', 'tank'),
  ],
  gharalis: [
    job('damage', 'Husk and ghost', 'Burn the husk, then Kathris while she is out. Wash Reeking Miasma off in the water.'),
    job('mark', 'Practice Reeking Miasma', 'You carry every Miasma. Into the water and back.'),
    job('tank', 'Tank him', 'Drag him in a slow circle so the acid stays behind. Trade after Vicious Bite.', 'tank'),
  ],
  kathris: [
    job('damage', 'Souls first', 'Carry Soul Rip to the gold spot, then kill the souls before they reach her.'),
    job('kick', 'Interrupt Shriek', 'Every Shriek is yours. Keep an interrupt ready.', 'either', interrupts),
    job('mark', 'Practice Soul Rip', 'You are ripped in every set. Leave the soul on the gold spot and step out.'),
    job('tank', 'Tank her', 'Trade with the other tank after every Shrouding Bolt.', 'tank'),
  ],
  ancient: [
    job('damage', 'On the Ancient', 'Step away from fungi about to burst. Carry Mycosis to the edge.'),
    job('mark', 'Practice Mycosis', 'You are infected every time. Walk it to clean ground at the edge.'),
    job('tank', 'Tank him', 'Face him away from the raid. Step out of fungi without turning him.', 'tank'),
  ],
  battalion: [
    job('damage', 'On the active commander', 'Follow gold from one commander to the next. Spread, and carry fire and bombs away.'),
    job('mark', 'Practice brand and bomb', 'Every Chaos Brand and Arcane Bloom is on you. Carry them away from the raid.'),
    job('tank', 'Tank the commanders', 'Pick up each commander as it steps in. Turn Basaltus away from the raid.', 'tank'),
  ],
  sylvestris: [
    job('damage', 'Follow the blessing', "Sylvestris to 80%, then Stormwraith. Leave the arrows, and spread for Storm Leap."),
    job('tank', 'Tank Stormwraith', 'Hold the hippogryph away from the archers while the raid switches.', 'tank'),
  ],
  anara: [
    job('damage', 'On Anara', 'Dodge the stars. Carry each mark to the edge and step out of what it leaves.'),
    job('mark', 'Practice the marks', 'Every Lunar and Umbral Mark is on you. To the edge, and out.'),
    job('late', 'Practice Singularity', 'Start just before the well opens. Run against the pull.'),
    job('tank', 'Tank her', 'Hold her in the middle. Mind the stars at your feet.', 'tank'),
  ],
  minderel: [
    job('damage', 'Adds and Minderel', 'Follow gold: each huntress, every bear, his Druids of the Talon, then the elder.'),
    job('boss', 'Stay on the elder', 'Each huntress, every bear, then only Minderel. Others kill his druids.'),
    job('late', 'Practice Minderel', 'Start when he can be hurt. Burn him while he is frozen.'),
    job('tank', 'Tank the adds', 'Take the huntresses, then keep away from a bear in Berserk.', 'tank'),
  ],
  stillwind: [
    job('damage', 'On Stillwind', 'Leave the arrow cone, step off the traps and lean into the wind.'),
    job('late', 'Practice the wind', 'Start with the frost: traps, a push, and a harder push.'),
    job('tank', 'Tank him', 'Face him away. Trade after Pierce Armor.', 'tank'),
  ],
  council: [
    job('damage', 'Follow the bark', 'Hit the gold druid. Switch when Barkskin covers it, and leave the Hurricane.'),
    job('adds', 'Kill the Treants', 'The gold Treant of every wave is yours; splash the others. Then back to the druids.'),
    job('kick', 'Interrupt Tranquility', 'Mave Whisperwind is yours: stop every Tranquility.', 'either', interrupts),
    job('tank', 'Tank Ashleaf', 'Cat, then bear: save cooldowns for his five Mauls. The other tank takes him while you are stunned.', 'tank'),
  ],
  nythus: [
    job('damage', 'Brambles first', 'Cut the raiders free, the gold bramble first. Spread for lightning, burn him while he sleeps.'),
    job('trap', 'Practice being held', 'The brambles take you every time. Be ready the moment you are free.'),
    job('tank', 'Tank him', 'Face him away from the raid. Trade every two breaths.', 'tank'),
  ],
  wildking: [
    job('damage', 'King, tombs and spirits', 'Break the tombs, kill each spirit before it reaches its target, then back to the King.'),
    job('boss', 'Stay on the King', 'Break the tombs, and kill only the spirit that wants you.'),
    job('mark', 'Practice the spirits', 'Every Wild Spirit wants you. Run it past the King and kill it.'),
    job('late', 'Practice Wild Form', 'Start at 40%: pools, fears and lightning until he falls.'),
    job('tank', 'Tank him', 'Stand apart from the raid. Trade after Dire Laceration.', 'tank'),
  ],
};

export function summitJobs(id: SummitId): JobList<SummitJob, Reference> {
  return {
    choices: choices[id],
    defaultFor: (spec, build, tank) => ({ job: tank ? 'tank' : usual(id, spec, build), logs: samples[id] ? reference(id, spec, build, tank) : null }),
    assign: (j, u) => ({ job: j, logs: u.logs }),
  };
}

/** What raiders of your spec mostly did in the first kills, from where their damage went (percent by enemy). */
const habits: Partial<Record<SummitId, (share: number[]) => SummitJob>> = {
  bandalar: (share) => share[0] >= 90 ? 'boss' : 'damage',
  gloomlurker: (share) => share[0] >= 88 ? 'boss' : 'damage',
  minderel: (share) => share[2] < 35 ? 'boss' : 'damage',
  council: (share) => share[4] >= 35 ? 'adds' : 'damage',
  wildking: (share) => share[2] < 15 ? 'boss' : 'damage',
};
function usual(id: SummitId, spec: string, build: string | undefined): SummitJob {
  const habit = habits[id];
  return habit && samples[id] ? habit(reference(id, spec, build, false).values) : 'damage';
}
