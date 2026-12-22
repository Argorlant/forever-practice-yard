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
];

export const bossById = (id: string): { boss: Boss; raid: Raid; start?: string } | null => {
  for (const raid of RAIDS) for (const boss of raid.bosses) {
    if (boss.id === id) return { boss, raid };
    const start = boss.starts?.find((s) => s.id === id);
    if (start) return { boss, raid, start: start.name };
  }
  return null;
};
