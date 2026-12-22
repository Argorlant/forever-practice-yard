// Every fight there is to practice, by raid: the start menu, the yard's own
// menu and the raid pages for search engines read this list. No game code here,
// so the first screen stays light.
export interface Boss {
  /** The encounter's id: in ?fight=, in the saved preferences and in the yard's menu. */
  id: string;
  name: string;
  /** What there is to practice, in a line. */
  blurb: string;
  /** How long the raid takes with nobody at your keyboard (first kills on Warcraft Logs). */
  time: string;
  /** Other places to start from. */
  starts?: { id: string; name: string }[];
}

export interface Raid {
  id: string;
  name: string;
  players: number;
  bosses: Boss[];
}

export const RAIDS: Raid[] = [
  {
    id: 'onyxias-lair', name: "Onyxia's Lair", players: 40, bosses: [
      { id: 'onyxia', name: 'Onyxia', time: '8:06', blurb: 'Stand at her sides, spread for fireballs, kill whelps and guards, and mind the cracks when she roars.',
        starts: [{ id: 'onyxia-p2', name: 'Phase 2' }, { id: 'onyxia-p3', name: 'Phase 3' }] },
    ],
  },
  {
    id: 'barrow-deeps', name: 'Barrow Deeps', players: 10, bosses: [
      { id: 'chillhowl', name: 'Chillhowl', time: '3:08', blurb: 'Dodge snowballs and run out of the storm before Furious Smash lands.' },
      { id: 'tangleclaw', name: 'Elder Tangleclaw', time: '4:11', blurb: 'Switch to each totem, break the healer free and gather Rumblers.' },
      { id: 'khalith', name: 'Khalith the Dreadspinner', time: '4:09', blurb: 'Two spiders to balance. Keep one slowed, or run from it.' },
      { id: 'well', name: 'Well of Sorrow', time: '3:31', blurb: 'Free casts that hurt more with each stack. Cleanse in time.' },
      { id: 'amethrax', name: 'Amethrax', time: '3:17', blurb: 'Follow the construct off its crystals and stay behind three Breakers.' },
      { id: 'dellynar', name: "Del'lynar Songwood", time: '3:48', blurb: 'Soak orbs in turns and slip between the lanes of his sweep.' },
      { id: 'ravus', name: 'Ravus and Darlissa', time: '3:37', blurb: 'One health pool, two sides. Drop your mark away and save the charmed.' },
      { id: 'sonya', name: 'Sonya Darkhallow', time: '5:04', blurb: 'Bait barrages while she hides, take cover from the beams, burn the Avatar.' },
      { id: 'umbrinoth', name: 'Umbrinoth', time: '8:15', blurb: 'The optional ninth boss: shared slashes, both marks and four portals.' },
    ],
  },
  {
    id: 'hyjal-summit', name: 'Hyjal Summit', players: 20, bosses: [
      { id: 'bandalar', name: 'Bandalar', time: '3:16', blurb: "Stay behind him, cleave the Treants, and carry Heaven's Wrath 10 yards from everyone." },
      { id: 'gloomlurker', name: 'Old Gloomlurker', time: '4:42', blurb: 'Run to every Horror in the mist and kill it before its Agony wears the raid down.' },
      { id: 'gharalis', name: 'Gharalis the Abyssal', time: '3:00', blurb: 'Burn the husk, then the ghost inside. Wash Miasma off in the water, but not while it boils.' },
      { id: 'kathris', name: 'Kathris the Haunted', time: '3:40', blurb: 'Leave your ripped soul on the marked spot, kill every soul and interrupt Shriek.' },
      { id: 'ancient', name: 'Ancient of Decay', time: '3:30', blurb: 'Carry Mycosis to clean ground and step away from bursting fungi.' },
      { id: 'battalion', name: 'Time-Lost Battalion', time: '4:30', blurb: 'Three commanders, twice. Dodge missiles, boulders and orbs, and carry fire and bombs away.' },
      { id: 'sylvestris', name: 'Sylvestris Dusksong', time: '3:45', blurb: "One health pool. Switch when Elune's Grace moves, leave the arrows and spread for Storm Leap." },
      { id: 'anara', name: 'Anara Chillwind', time: '2:30', blurb: 'Take each mark to the edge, dodge the stars and outrun Singularity.' },
      { id: 'minderel', name: 'Elder Minderel', time: '5:00', blurb: 'Two huntresses, bears in Berserk, then the elder: burn him while he is frozen.' },
      { id: 'stillwind', name: 'Tracker Stillwind', time: '3:50', blurb: 'Out of the arrow cone, off the traps and into the wind, on a ledge with no railing.' },
      { id: 'council', name: 'Council of Thorns', time: '5:00', blurb: 'Four druids, one health pool. Leave the one in Barkskin and get out of the Hurricane.' },
      { id: 'nythus', name: 'Nythus the Dreambound', time: '4:36', blurb: 'Cut raiders out of the brambles, spread for lightning and burn him while he sleeps.' },
      { id: 'wildking', name: 'The Wild King', time: '7:00', blurb: 'Spider, lizard, raven: break the tombs, kill the spirits, then outlast his Wild Form.' },
    ],
  },
];

export const bossById = (id: string): { boss: Boss; raid: Raid; start?: string } | null => {
  for (const raid of RAIDS) for (const boss of raid.bosses) {
    if (boss.id === id) return { boss, raid };
    const start = boss.starts?.find((s) => s.id === id);
    if (start) return { boss, raid, start: start.name };
  }
  return null;
};
