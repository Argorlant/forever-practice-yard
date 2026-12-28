// What each raid boss does, for its page (tools/seo_pages.ts). The numbers are the medians the drills
// use, from first kills on Warcraft Logs (research/*.md); times are seconds or minutes from the pull.
export interface BossGuide {
  /** Two or three sentences: what decides the fight. */
  intro: string;
  health: string;
  /** Each ability: its name, when it comes, and what to do about it. */
  abilities: [name: string, when: string, what: string][];
}

export const BOSS_GUIDES: Record<string, BossGuide> = {
  onyxia: {
    intro: "Onyxia is a three-phase fight for 40 players. She stays on the ground until 65 % of her health, flies until 40 %, and lands again to fear the raid while lava bursts out of the cracks in the floor. WoW Forever uses a version close to the one from Wrath of the Lich King, not Classic's, so there are Lair Guards and Lava Eruption to learn.",
    health: '3,989,203; a Lair Guard has 330,455 and a whelp about 23,500',
    abilities: [
      ['Cleave and Flame Breath', 'Phases 1 and 3. Cleave about every 8 s, Flame Breath every 17 s', 'Both hit in front of her. Only the tank stands there; everyone else fights from her sides.'],
      ['Tail Sweep and Wing Buffet', 'Phase 1, from 18 s, every 18 to 24 s', 'The tail knocks back whoever is behind her. Her sides are the only safe place for melee.'],
      ['Fireball', 'Phase 2, from 28 s after she lifts off, one every 3 s', 'It splashes about 8 yards. Spread out so that it hits only its target.'],
      ['Whelps', 'Phase 2, 11 or 12 of them 15 s after lift-off, then big waves about every 107 s. Phase 3 has a wave too', 'A tank picks them up at the cave mouths and the raid cleaves them.'],
      ['Onyxian Lair Guards', 'Two, 34 s after lift-off', 'Each has its own tank. Blast Nova is a 5 s cast that hits for 2,800: step away from the guard.'],
      ['Deep Breath', 'Phase 2, a 5 s cast, once or not at all in most kills', 'She crosses the room for about 4,800. Leave her line as soon as the cast starts.'],
      ['Bellowing Roar and Lava Eruption', 'Phase 3, from 12 s after 40 %, about every 20 s', 'The roar fears most of the raid and lava bursts from the cracks a second later. Do not stand near a crack when she roars.'],
      ['Knock Away', 'Phase 3, about every 31 s', "The tank is thrown back, so keep a wall behind you."],
    ],
  },
  chillhowl: {
    intro: 'Chillhowl is the first boss of Barrow Deeps. Two tanks trade him because of Bitter Cold, and about every 50 seconds he pulls the raid in and smashes the floor: everyone has to be out of range when it lands.',
    health: '533,456',
    abilities: [
      ['Rime Slam', '10, 19, 29 and 46 s, and again after each smash', 'About 2,400 on the tank, more with each stack of Bitter Cold. The tanks take two slams each.'],
      ['Stalagmite Upheaval', '11, 22, 30 and 48 s', 'About 1,100 to those it hits. Keep some distance between players.'],
      ['Snowlder Toss', 'In pairs, from 16 s', 'About 3,500 where you were standing. Move as soon as he throws: you have a second and a half, twice.'],
      ['Frigid Squall', '38 s, then every 51 s', 'A blizzard that pulls everyone toward him for ten seconds. Run against it.'],
      ['Furious Smash', '49 s, then every 51 s', 'Lands at the end of the storm. Be more than 20 yards away.'],
    ],
  },
  tangleclaw: {
    intro: 'Elder Tangleclaw calls elemental totems in pairs. The raid leaves him, breaks the totems in order and comes back; at 30 % he calls all four at once. Damage on the totems decides the kill.',
    health: '514,404; the totems have from 19,600 to 24,400',
    abilities: [
      ['Two totems at a time', '15 s, 1:00, 1:52, then every 48 s', 'Two of the four elements. Fire first if it is up, then Wind.'],
      ['Fire Totem', 'With a pair', 'A Flame Nova hits the whole raid for about 425 every 3 s until it dies.'],
      ['Water Totem', 'With a pair', 'It locks someone in a prison of water, often the healer. Break the prison first.'],
      ['Earth Totem', 'With a pair', 'It calls Rumblers one after another. Someone gathers them and brings them to the boss to be cleaved.'],
      ['Wind Totem', 'With a pair', 'He swings faster and faster while it stands. The tank needs a defensive.'],
      ['Chain Lightning', '9 s, then every 14 s', 'About 1,700, and it jumps to anyone within 5 yards. Keep apart.'],
      ['Resurgence', 'At 30 % of his health', 'All four totems at once. Free the healer, then Fire and Wind.'],
    ],
  },
  khalith: {
    intro: 'Khalith fights beside a second spider, Arrax. Both have to die close together, and all through the fight Khalith fixates on a raider and chases them. If she catches you, you are wrapped in a cocoon until somebody cuts you out.',
    health: 'Arrax 462,964, Khalith 308,642',
    abilities: [
      ['Fixate', 'From the pull, about every 21 s, for 20 s', 'Khalith picks a raider, tanks included, and runs after them. Kite her in a circle around Arrax.'],
      ['Slows', 'All fight', 'She can be slowed, and it decides the chase. Agree on who keeps her slowed: poisons, Hamstring, Frost spells and the like.'],
      ['Coiled Gallows', 'When she reaches her target, a 4 s cast', 'The target hangs in a cocoon. Everyone breaks it at once. About half of the first kills never saw one.'],
      ['Dreadful Pierce', '13 s, then about every 15 s', "Arrax's blow to the tank. The tank keeps a defensive for it."],
      ['Ruinous Blight', '21 s, then every 25.5 s', 'About 1,700 and a poison on the raid. Cure it.'],
      ['Balance', 'All fight', 'Cleave both, or change target, so that neither is left alone for long.'],
    ],
  },
  well: {
    intro: 'The Well of Sorrow offers you power: abilities cost nothing and come faster with every stack, and every stack hurts more. The fight is about knowing when to give it back.',
    health: '842,098',
    abilities: [
      ['Power Overwhelming', '14 s, then every 30 s, on three players', 'Free casts and 3 % haste a stack, but it hurts you and those near you for 28 a stack every 3 s. Keep 8 yards away from others.'],
      ['Corrupted Tears', 'Three at 30 s, then every 40 s, about 10,000 health each', 'Kill them. Each leaves a green pool that clears your stacks; around 15 is a good moment to use one.'],
      ['Merciless Flood', '25 s, then every 28 s', 'About 1,150 on the whole raid. Be cleansed or healthy before it.'],
      ['Hydraulic Press', '18 s, then every 18 s', 'About 2,400 on the tank.'],
      ['Violent Swell', 'Only when nobody is in melee', 'The Well punishes the raid if its tank walks away. Tanks stay in reach.'],
    ],
  },
  amethrax: {
    intro: 'Amethrax covers his own room in crystals. The raid circles with him to keep clean floor, waits behind him for three Crystal Breakers, and two tanks share those three blows.',
    health: '685,872',
    abilities: [
      ['Geode Pulse', '8 and 20 s, then twice in each cycle of a minute', 'About 900 and a short burn on the whole raid.'],
      ['Unstable Amethyst', 'Where crystals grow', 'About 440 a second while you stand in it. Move clockwise, a little at a time.'],
      ['Crystal Breaker', '41, 51 and 61 s, then each minute', 'A cone in front of him that also knocks back. Everyone but the tank stays behind him, and the tank keeps a wall at their back.'],
      ['Jagged Wounds', 'From each Breaker, for 20 s', 'The next one hurts far more, so one tank takes the first and third and the other the second.'],
      ['Amethyst Expulsion', '64 s, then each minute', 'It ends the cycle; the next one starts from the new position.'],
    ],
  },
  dellynar: {
    intro: "Del'lynar Songwood is a fight about places. Two teams take turns soaking his orbs, and once a minute he and four images sweep across the room, leaving safe gaps between their lanes.",
    health: '666,820. He gives up at about 10 %, so the fight ends there',
    abilities: [
      ['Arcane Orb', '23 and 45 s, then two in each minute', 'Four or five players stand in the path. The second orb within 30 s hurts six times as much, so the teams alternate.'],
      ['Arcane Eruption', 'When an orb lands', 'Everyone who soaks makes it smaller for the rest. With only two soakers it hits for about 4,000.'],
      ['Inexorable Advance', '47 s, then each minute, in four blasts over ten seconds', 'About 3,100. The five of them come in lanes 22 yards apart: stand between two.'],
      ['Overflowing Mana', 'After each blast, for 6 s', 'The floor burns where they landed. Wait before you walk back.'],
      ['Runic Tempest', '27 s, then each minute, for 12 s', 'About 400 a second to the raid.'],
    ],
  },
  ravus: {
    intro: 'Ravus and Darlissa share one pool of health but must stay 30 yards apart, so the raid splits in two. Both sides carry marks away, and both have to free raiders who are charmed and walking to their death.',
    health: '582,991, shared',
    abilities: [
      ['Out With a Bang', '16 s, then every 30 s, two players', 'The marks explode 6 s later for about 1,800. Leave your allies, let it go off, and step out of the pool it leaves.'],
      ['Primal Attraction', '26 s, then every 40 s, two players', 'Charmed raiders walk toward the wrong side. Slow them and bring them down to half health to free them.'],
      ['Passion Nova', '21 s, then every 20.5 s, from each of them', 'About 1,000 within 30 yards. This is why the two never stand together.'],
      ['Ravish', '13 s, then every 13 s', 'About 2,600 on each tank.'],
    ],
  },
  sonya: {
    intro: 'Sonya Darkhallow spends a third of the fight hidden, throwing shadow barrages at the raid. In between, her raven effigies look for victims with beams that pillars stop. At 20 % she calls an Avatar that everyone turns to.',
    health: '799,954; the Avatar has 228,624',
    abilities: [
      ['Enveloping Shadows', '45 s, then about every 64 s', 'She cannot be hit for some twenty seconds and the raid takes damage all the while. Save your cooldowns for her return.'],
      ['Shadow Barrage', 'Three while she hides, six seconds apart', 'About 3,600 where you stand, and it leaves a pool. Lead all three to the edge, away from the pillars.'],
      ['Mark of the Raven', '34 and 59 s after she hides', 'Raven effigies aim beams: about 1,700 a second while they see you. Get behind a pillar and stay until the beams end.'],
      ['Fan of Knives', '22 s, then once a round', 'About 1,900 and a bleed within 7 yards. Melee step out.'],
      ['Forceful Kick and Shadow Strike', '16 and 32 s, then twice a round', 'The tank is thrown back, then struck for about 1,800.'],
      ['Avatar of Vengeance', 'At 20 %, about 3:20 into a first kill', 'Switch to it and stand together: its Shadow Spheres split among those they hit, and there are more of them every few seconds.'],
    ],
  },
  umbrinoth: {
    intro: 'Umbrinoth is the optional ninth boss of Barrow Deeps and its longest fight. The raid shares every slash in front of him, two marks go out at once, and a portal opens at each fifth of his health.',
    health: '2,257,202',
    abilities: [
      ['Infernal Slash', '12 s, then about every 20 s', 'Some 10,000 split among everyone in front of him. Most first kills put the whole raid there each time.'],
      ['Mark of Doom', '16 s, then about every 41 s', 'Whoever is marked leaves the group to be dispelled. The dispel itself hits for about 1,800.'],
      ['Mark of Chaos', 'With each Doom', 'You burn and an Infernal lands on you at the end. Drop it far from the group.'],
      ['Rain of Chaos', '31 s, then every 32 s', 'It falls on everyone for six seconds and cannot be dodged. Use a defensive.'],
      ['Portals', 'At 80, 60, 40 and 20 % of his health', 'Imps, a Felguard, Felhunters, and at the end all three. Kill the imps before they blink to you and explode.'],
      ['Cave In', 'In the last fifth', 'Falling rock on top of everything else. Keep your cooldowns for this part.'],
    ],
  },
  bandalar: {
    intro: "Bandalar opens Hyjal Summit. Every minute he calls eight Treants, roots part of the raid and marks three players. The Treants are more than a quarter of the raid's damage, so cleave matters.",
    health: '1,505,108; each Treant has 23,967',
    abilities: [
      ['Wild Slash', '14 s, then about every 20 s', 'About 4,400 in front of him. Only the tank stands there.'],
      ['Treants', 'Eight from 20 s, then each minute', 'A tank gathers them on him and the raid cleaves.'],
      ['Entangling Roots', '49 s, then each minute, five players', 'You cannot move until they are cleared.'],
      ["Heaven's Wrath", '52 s, then each minute, three players', 'Six seconds later it hits for about 2,200 around you. Be 10 yards from everyone.'],
      ['Thorns Aura', 'All fight', 'A little damage each time you strike him in melee.'],
    ],
  },
  gloomlurker: {
    intro: "Old Gloomlurker hides Horrors in the mist. While one lives, the whole raid suffers Writhing Agony, more than a third of all the damage in a first kill, so the fight is a race to each of them.",
    health: '1,428,900; a Horror has 39,416',
    abilities: [
      ['Beseech the Mists', '33 s, then every 44 s', 'A Horror rises somewhere in the mist. Run to it: raids kill it in about 18 s.'],
      ['Writhing Agony', 'While a Horror lives', 'About 310 on everyone every 3 s.'],
      ['Gruesome Wail', '18, 36, 56 and 78 s, and so on', 'About 1,000 to those near him.'],
      ['Mournful Blow', '35 s, then every 35 s', 'About 2,250 on the tank. The tanks trade after each one.'],
    ],
  },
  gharalis: {
    intro: 'Gharalis the Abyssal is a husk with Kathris inside. Burn the husk, hurt the ghost while she is out, and do it again; the fight ends when she flees at 40 %. The pool in the room cleans you, except when it boils.',
    health: 'Each husk 600,138. Kathris loses 60 % of 619,190',
    abilities: [
      ['Husk and ghost', 'The first husk lasts about 1:28, then Kathris is out for 30 s', 'Keep damage cooldowns for the ghost.'],
      ['Reeking Miasma', '14 s, then every 18 s, three players', 'About 310 every 2 s until you wash it off in the water.'],
      ['Boiling Scream', '14, 47 and 69 s', 'About 660 on the whole raid, then a burn for 30 s.'],
      ['Boiling Water', 'Now and then', 'The water burns while it boils. Wait for it to calm before you wash.'],
      ['Rotting Spit', 'Where the tank stands', 'Acid on the floor, about 880 a second. The tank walks him in a slow circle.'],
      ['Vicious Bite', '20 s, then every 21 s', 'About 2,500 and a bleed on the tank. Trade after it.'],
    ],
  },
  kathris: {
    intro: 'Kathris the Haunted starts at 40 % of her health, where she fled from Gharalis. She tears souls out of the raid, and each soul that reaches her hurts everybody.',
    health: 'About 1,435,000 left of 3,588,543',
    abilities: [
      ['Soul Rip', '47 s, then every 57 s, on five, then eight, then ten players', 'Leave your soul at the agreed spot and step away. It is born five seconds later.'],
      ['Fragmented Soul', 'After each Soul Rip, 9,258 health', 'Kill them before they reach her. One that arrives hits the raid for about 500.'],
      ['Shriek', 'About six times in a kill', 'Interrupt it. If it goes off: 3,070 to everyone and six seconds of silence.'],
      ['Haunt and Tortured Mind', '22 and 16 s, then about once a minute', 'About 610 on ten players and 1,330 on five.'],
      ['Shrouding Bolt', 'About five in a kill', 'About 5,600 on the tank. The tanks trade after it.'],
    ],
  },
  ancient: {
    intro: 'The Ancient of Decay is the shortest fight of Hyjal Summit, and it is all about floor. Fungi burst in waves, and the infected carry their patch to clean ground.',
    health: '1,027,826',
    abilities: [
      ['Mycosis', '12 s, then about every 12 s', 'About 200 a second until you drop it. Walk to the edge and leave the patch there.'],
      ['Fungi', '27 s, 1:18 and 2:10, for eight seconds each', 'Each bursts five seconds after it grows, for about 1,950. Step away from the ones near you.'],
      ['Rotting Breath', '16 s, then every 18 s', 'About 3,200 in front of him.'],
      ['Putrid Strike', '8 s, then every 14 s', 'About 3,900 on the tank.'],
    ],
  },
  battalion: {
    intro: 'The Time-Lost Battalion is three commanders who come one at a time and then again: Vaelorian, Basaltus and Astraea. Each leaves at about a third of its health and dies in the second round.',
    health: 'Vaelorian 485,826, Basaltus 528,693, Astraea 428,670',
    abilities: [
      ['Chaos Brand (Vaelorian)', '7 s, then every 16 s', 'You drop fire that burns for about 930 a second. Carry it away from the raid.'],
      ['Metamorphosis (Vaelorian)', '35 s', 'He throws Chaotic Attack every few seconds, 1,340 within 8 yards. Spread out.'],
      ['Boulder Toss (Basaltus)', 'In pairs, 14 s after he steps in', 'About 2,100 on the marked floor. Move twice.'],
      ['Avalanche Wave (Basaltus)', '28 s after he steps in', 'About 760 on everyone.'],
      ['Arcane Bloom (Astraea)', '10 s after she steps in', 'A bomb of five seconds, about 3,000. Take it away from the raid.'],
      ['Prismatic Aegis (Astraea)', '28 s after she steps in', 'A shield, with orbs that hit for about 2,000. Break it and dodge.'],
    ],
  },
  sylvestris: {
    intro: "Sylvestris Dusksong and her hippogryph Stormwraith share one pool of health. Elune's Grace protects one of them, and the raid hits the other. In every first kill we read, the blessing moved once and then ended.",
    health: '1,980,455, shared',
    abilities: [
      ["Elune's Grace", 'On Stormwraith from the pull, on Sylvestris from about 79 %, gone at 58 %', 'Hit the one without it: Sylvestris first, then Stormwraith.'],
      ['Rain of Arrows', '26 s, and again after she returns', 'About 1,400 a second. Leave the circle at once.'],
      ['Storm Leap', '13 s after the switch, then every 16 s', 'About 1,950 within 10 yards. Spread.'],
      ['Ricochet', '13 s, then every 11 s', 'About 900 on up to five players who stand close.'],
      ['Charged Shot', '18 s, then every 17 s', 'About 3,200 on her tank.'],
    ],
  },
  anara: {
    intro: 'Anara Chillwind is short and deadly: a typical first kill loses five raiders. Everything she does is about leaving the place you are in.',
    health: '1,159,124',
    abilities: [
      ['Lunar Mark and Umbral Mark', '14, 36 and 60 s, then 84 and 115 s, three players', 'Each leaves an area behind. Carry it to the edge, drop it and step out.'],
      ['Starfall', '21, 40 and 58 s', 'About 2,200 where a star lands. Watch your feet.'],
      ['Lunar Cascade', '70, 73 and 76 s', 'About 1,500 on everyone, three times in six seconds. Healers and defensives.'],
      ['Singularity', '2:22, for 15 s', 'A well pulls everyone in. Run against it: touching the well or a void costs about 2,800 each time. A third of the raids killed her first.'],
    ],
  },
  minderel: {
    intro: 'Elder Minderel stays out of reach while two huntresses fight for him. Kill both, control his druids and the bears, and then burn him each time he freezes.',
    health: 'Minderel 914,496, each huntress 251,486',
    abilities: [
      ['Huntresses', 'From the pull. The first dies at about 1:28, the second at 1:56', 'At half health they cast Lunar Rage: 2,450 within 12 yards, with five seconds to leave.'],
      ['Crystallize', 'When he steps in, then about every 45 s', 'He freezes for ten seconds. Save your burst for it.'],
      ['Bears', 'One a minute, from 1:07', 'It goes Berserk four seconds after it appears. Everyone turns to it; it dies in about 13 s.'],
      ['Druids of the Talon and Sentinels', 'Every 30 s and every 20 s', 'The slowest raids spent minutes on them. Kill the druids, then go back to the elder.'],
      ['Moonfire', '13 s after he steps in, then every 25 s', 'About 760 every 3 s on seven players.'],
      ['Cyclone', '12 s after he steps in, then every 44 s', 'It takes a raider out of the fight for a moment.'],
    ],
  },
  stillwind: {
    intro: 'Tracker Stillwind fights on a ledge with no railing and changes weapon every 46 seconds: fire, then frost. The frost half ends with wind strong enough to push you off.',
    health: '1,613,704',
    abilities: [
      ['Multi-Shot', '11 and 32 s of each fire part', 'A cone of arrows, about 900 each. Do not stand in front of him.'],
      ['Burning Blade', 'With fire', 'About 3,100 on the tank.'],
      ['Freezing Traps', '10 s after he takes frost', 'About 2,000 and you are frozen. Step off the marked floor.'],
      ['Howling Wind', '14 and 43 s after he takes frost', 'Three seconds of push, the second one harder. Stand well inside the ledge and run into it.'],
      ['Serrated Barb', '16, 62 and 83 s', 'About 2,100 on five players and a bleed.'],
      ['Enrage', 'At about 15 % of his health', 'Keep something for the end.'],
    ],
  },
  council: {
    intro: 'The Council of Thorns is four druids with one pool of health. You always want to hit one that is not covered by Barkskin, stop Tranquility, and stay out of the Hurricane.',
    health: '2,125,489, shared',
    abilities: [
      ['Barkskin (Elder Sendariel)', '11 s, then every 21 s, on an ally', 'It lasts 30 s. Change to another druid.'],
      ['Treants (Elder Sendariel)', 'Five at 16 s, then every 35 s', 'Cleave them down.'],
      ['Hurricane (Elder Sendariel)', '33 s, then every 49 s', 'About 1,100 every 3 s. Walk out of it.'],
      ['Tranquility (Mave Whisperwind)', '21 s, then every 22 s', 'Interrupt it every time: first kills stop it about thirteen times.'],
      ['Starsurge and Mass Insect Swarm (Lady Starsong)', '19 s, then every 24 s, and 46 s, then every 46 s', 'Starsurge hits one player for about 3,900.'],
      ['Mauls (Baelin Ashleaf)', 'As a bear, five from 41 s, six seconds apart', 'About 3,400 each on the tank, who needs a defensive. He stuns the tank after them, so the other one takes him.'],
    ],
  },
  nythus: {
    intro: 'Nythus the Dreambound is a fight to save him: he falls asleep for good at 10 % of his health. Brambles hold five raiders at a time, and the whole raid bleeds health from the first second.',
    health: '2,663,470; the last 10 % does not have to be done',
    abilities: [
      ['Rootbound Agony', 'All fight, every 2 s', 'About 160 on everyone: half of all the damage taken.'],
      ['Crushing Embrace', '30 s, then every 51 s, five players', 'About 1,200 every second and a half until the bramble (12,833 health) is cut. Cut them first.'],
      ['Emerald Lightning', '12 s, then every 17 s, two players', 'About 1,700 and it reaches those near you. Spread.'],
      ['Breath of Decay', '16 s, then every 18 s', 'About 4,500 in front of him. The tanks trade every two breaths.'],
      ['Unstable Dream', 'Once, at 57 s', 'Thirty seconds of haste for him, then he sleeps for ten: burn him.'],
    ],
  },
  wildking: {
    intro: 'The Wild King is the last boss of Hyjal Summit. He turns into a spider, a lizard and a raven in any order, calls spirits at 65 %, and from 39 % does all of it at once.',
    health: '2,389,121',
    abilities: [
      ['His forms', '24 s, 1:00, 1:45 and 2:21', 'The spider, the lizard and the raven come in any order, thirty seconds each.'],
      ['Spider', '16 s into the form', 'Five raiders are wrapped in Silken Tombs (10,694 health). Break them fast; Malignancy also hurts for about 880 every 3 s.'],
      ['Lizard', '9 to 27 s into the form', 'Savage Slam for about 2,300 twice, and Chain Lightning that jumps between raiders who stand close.'],
      ['Raven', '13 and 15 s into the form', 'Dire Laceration on the tank, about 2,400, and a Dreadful Screech that fears five.'],
      ['Convoke the Spirits', 'At about 65 % of his health', 'A spirit every eight seconds goes after a raider. Kill it (14,241 health) before it explodes for about 3,400.'],
      ['Wild Form', 'At about 39 %, a 15 s cast', 'Everything at once, with pools on the floor. Save cooldowns for it.'],
      ['Dreamfall', 'From the first form on, every 2 s', 'About 110 on everyone, almost half of the damage taken.'],
    ],
  },
};
