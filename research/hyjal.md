# Hyjal Summit · first-kill calibration

Thirteen fights for twenty players, on Normal. [Method.gg](https://www.method.gg/wow-forever/raids/hyjal-summit) and
[Umbral Market](https://umbralmarket.com/forever/guides/hyjal-summit) say what each mechanic is. The logs give the
numbers. Whatever comes from neither is marked **ours**.

## Method

Twenty kills a boss from Warcraft Logs, December 19 to 22, all after the December hotfixes. Logs come from 12-hour
windows. In each one the first kill after a wipe counts, drawn at random with seed 20261222. A raid logged twice counts
once, and a guild that had killed the boss before is skipped. Bandalar and Sylvestris fall at the first try so often
that 14 of their 20 kills had no wipe in the log; those guilds had no earlier kill either.

`node tools/wcl_hyjal_stats.mjs <boss> ...` prints the numbers from the saved kills, and `--samples` the damage split by
spec that `src/encounters/deeps-samples.ts` keeps. Numbers are median [p10, p90].

- **Clock.** Casts less than 0.8 s apart are one event. The nth event is compared across kills, never the median gap:
  a gap mixes volleys with rounds. In fights with phases the clock starts with the phase.
- **Pace.** How long each tenth of the health lasted, scaled so that the tenths add up to the median kill. The simulated
  raid alone follows it, and your damage is extra: you finish a little earlier.
- **Hits** are what landed on damage dealers, after their mitigation, and on tanks for what only tanks take. Nine of
  the twenty players of each kill were read hit by hit.
- **Stability.** Splitting each boss's kills by date, the enemies' health is the same and no hit changed, apart from
  melee, which depends on the tank's class.

**Ours in every fight.** Healing, tuned so that playing well wins with room to spare and ignoring the mechanics usually
kills you. Where things land around you, how early a warning shows, how often a mark picks you. The drills that give you
one mechanic every time. The bosses, the rooms and the raiders are our own sculptures.

**Your job** is what your spec did in these kills, by where its damage went:

| Boss | Default job | Because |
| --- | --- | --- |
| Bandalar | Stay on him: Subtlety, Assassination, Feral. The rest take a Treant of each wave | 91 to 99 % on him, against 52 to 83 % |
| Old Gloomlurker | Stay on him: Subtlety, Assassination. The rest go to the Horrors | 93 and 95 % on him, others about 80 % |
| Elder Minderel | Stay on the elder: Rogues, Feral, Retribution, Enhancement. The rest kill his druids too | 12 to 33 % on adds, against 36 to 56 % |
| Council of Thorns | Treants: the three Mages. The rest follow the bark | 38 to 54 % on Treants, others 1 to 33 % |
| The Wild King | Stay on him: melee and Survival. The rest kill every other spirit | 2 to 10 % on spirits, against 16 to 33 % |

## Bandalar

| Item | Now and evidence |
| --- | --- |
| Health and pace | 1,505,108. 187.5 [161.8, 242.5] s |
| Wild Slash | 14.2 [11.8, 15.4] s, then about every 20.5. 1 s cast, 4,570 [3,764, 5,377], on tanks 4,355 |
| Entangling Roots, Heaven's Wrath | 48.9 and 51.6, both +60.7. Five rooted, three marked, 6 s fuse, 2,222 [1,897, 2,582] |
| Treants | Eight from 20.5, 1.2 s apart, +60.7. 23,967 health each, 28 % of the raid's damage |
| Thorns Aura | 74 [61, 86] each time you hit him in melee |

**Ours.** One Treant of each wave is yours. The other tank brings them to his side.

## Old Gloomlurker

| Item | Now and evidence |
| --- | --- |
| Health and pace | 1,428,900. 241.1 [169.5, 307.5] s |
| Beseech the Mists | 33.4 [33.3, 34.2], +43.7. A Horror of 39,416 health lives 18 s from its rise |
| Writhing Agony | 309 [264, 351] on everyone every 3 s while a Horror lives: 36 % of the raid's damage taken |
| Gruesome Wail | 18.2, 36.4, 55.8, 77.7, 101.3… 1,030 [858, 1,218] on whoever is near, tanks 550 |
| Mournful Blow | 35.2, +35.2. 2,254 on the tank |

**Ours.** Where each Horror rises. The Foglurker belongs to the other tank.

## Gharalis the Abyssal

| Item | Now and evidence |
| --- | --- |
| Order | Husk 88 [67, 106] s, Kathris out for 29.5 [27.6, 30], second husk 81 [63, 88], Kathris again until 40 % 23.6 s later. She flees at 222.8 [165, 262] s |
| Health | Each husk 600,138. Kathris loses 60 % of 619,190. Two of twenty raids needed a third husk |
| Boiling Scream | 14, 46.9, 68.7 in the first husk. 657 [532, 788], then 108 every 2 s for 30 s |
| Reeking Miasma | 14.4, +18.2, three players. 312 [268, 353] every 2 s until the water washes it off |
| Rotting Spit | 1,954 on the spot, the acid 884 [712, 1,057] each second |
| Vicious Bite | 20.5, +20.8. 2,486 on the tank and a bleed of 247 |

**Ours.** When the water boils: the raids were rarely in it. Hits on the second husk count a fifth more, as its
81 seconds ask.

## Kathris the Haunted

| Item | Now and evidence |
| --- | --- |
| Health and pace | 3,588,543 and she starts at 40 %, the health she fled with. 211.2 [178.8, 259.4] s |
| Soul Tether, Soul Rip | 46.6 [39.4, 54.9], +57. Five ripped, then eight, then ten. The souls are born 5 s later |
| Fragmented Soul | 9,258 health, lives 8.4 [4.9, 12.7] s. One that arrives costs the raid Malady, 507 [412, 605] |
| Shriek | Six [5, 9] begun a kill, nearly all interrupted. 3,070 and 6 s of silence when it lands |
| Haunt, Tortured Mind | 22.1, +57, 610 [470, 801] on ten. 15.8, +61, 1,332 [947, 1,872] on five |
| Shrouding Bolt | Five [4, 8] a kill, 5,602 on the tank |

**Ours.** The marked spot is where the raid leaves its souls; how fast the souls fly.

## Ancient of Decay

| Item | Now and evidence |
| --- | --- |
| Health and pace | 1,027,826. 139.6 [116.4, 219.9] s |
| Fungi | Waves at 26.9, 78.2 and 129.5: for eight seconds, three to six more each second. They burst after 5 s for 1,947 [1,565, 2,740] |
| Mycosis | 12.1 [9.7, 13.6], about +12. 198 each second until you drop it |
| Rotting Breath | 15.8, +18.2. 3,163 |
| Putrid Strike | 8.4, +14.1. 3,913 [3,269, 4,345] on the tank |

**Ours.** The size of a fungus's burst, and that Mycosis leaves its patch where you step out of it.

## Time-Lost Battalion

| Item | Now and evidence |
| --- | --- |
| Health | Vaelorian 485,826, Basaltus 528,693, Astraea 428,670 |
| Order | Vaelorian, Basaltus, Astraea to about a third, then the same three until they die. 279 [220, 317] s |
| First round | Vaelorian 50.5 [43.2, 66.4] s. Basaltus steps in 11.8 s before he leaves, Astraea 9.2 s before Basaltus does |
| Return | Vaelorian 5.1 s before Astraea leaves, 35.6 s to kill him. Basaltus 7.4 s later, 23.5 s. Astraea 7.1 s later, 34.3 s |
| Vaelorian | Chaos Brand 7.2, +16, its fire 928 a second. Metamorphosis 35.3, then Chaotic Attack every 3.6 s, 1,340 in 8 yards |
| Basaltus | Boulders in pairs 2.5 s apart from 13.8, 2,124. Avalanche Wave 27.7, 757 on everyone |
| Astraea | Phasic Rend on the tank; when it ends it hits everyone for 702. Arcane Bloom 9.8, 5 s, 2,977. Prismatic Aegis 28.1, orbs of 2,012 |

Chaotic Attack comes only in Metamorphosis.

**Ours.** Half the damage into Astraea goes to her shield while it lasts. The troops belong to the other tank.

## Sylvestris Dusksong

| Item | Now and evidence |
| --- | --- |
| Health and pace | One pool of 1,980,455. 227.4 [186.5, 281.5] s |
| Elune's Grace | On Stormwraith from the pull. It moves to Sylvestris at 78.7 % (46.3 [40.2, 55.8] s) and ends at 58.5 % |
| Storm Leap | 12.9 s after the switch, +16.3. 1,954 within 10 yards |
| Lightning Aura | 170 [144, 193] every 2.5 s near Stormwraith once neither is blessed |
| Rain of Arrows | 25.6, then 23 s after her return. 1,404 a second |
| Ricochet, Charged Shot | 12.9, +11, 897 on up to five. 18.3, +17, 3,197 on her tank |

In all twenty kills the blessing moved once and then was gone.

## Anara Chillwind

| Item | Now and evidence |
| --- | --- |
| Health and pace | 1,159,124. 169.3 [118.5, 200.3] s, and the deadliest of the easy fights: five [2, 10] deaths |
| Lunar Mark, Umbral Mark | 13.7, 36.3, 60.5 and 83.6, 115.1. Three players. 703 a second, 1,202 every 3 s |
| Starfall | 20.7, 39.7, 57.9. 2,228 |
| Lunar Cascade | 70.1, 73.1, 76.1. 1,491 on everyone |
| Singularity | 142.3, for 15 s, 120 a second. Touching a void or the well is Gravity Well, 2,813 each time |

Seven of twenty raids killed her before Singularity. The list comes back after 142.4 s.

## Elder Minderel

| Item | Now and evidence |
| --- | --- |
| Health | Huntresses 251,486 each, Minderel 914,496 |
| Huntresses | One dies at 88.5 [65, 102] s, the other at 116 [97, 150]. Lunar Rage at half health: 5 s cast, 2,446 in 12 yards |
| Minderel | Hurt from his first Crystallize, 184.4 [140, 355] s. From there 190.3 [144, 293] s |
| Crystallize | 0, 41.3, 86.3, 131.3… frozen for 10 s |
| Moonfire, Cyclone | 13.3, +25.5, 758 every 3 s on seven. 12.1, +43.7 |
| Adds | Sentinels every 20 s, Druids of the Talon every 30, a bear every 60 from 66.5. Berserk 4 s after it appears, dead in 13.2 [8.5, 23.9] |

The kills took 411 [303, 565] s. The drill adds up the median of each part, 375 s: the slowest raids spent minutes on
adds before turning to him.

## Tracker Stillwind

| Item | Now and evidence |
| --- | --- |
| Health and pace | 1,613,704. 224.3 [178.5, 249.9] s |
| His weapons | Fire from the pull, frost at 45.8, fire at 91.8, frost at 137.4, fire at 183.3. Enrage at 14.5 % |
| Fire | Multi-Shot 11.2 and 31.7, 901 an arrow. Burning Blade 3,112 |
| Frost | Traps 9.6 s after the change, 1,998 and frozen. Howling Wind 14 s and 43 s after it: 3 s of push, then a harder one |
| Serrated Barb | 16.4, 62.3, 82.9… 2,095 on five, then 842 every 3 s |

**Ours.** How hard the wind pushes. The ledge is 45 m wide on every side.

## Council of Thorns

| Item | Now and evidence |
| --- | --- |
| Health and pace | One pool of 2,125,489. 297.2 [237, 345] s |
| Elder Sendariel | Barkskin 10.9, +20.7, 30 s, on an ally or a Treant, never on herself. Five Treants from 15.8, +35.2. Hurricane 33.3, +48.6, 1,097 every 3 s |
| Lady Starsong | Starsurge 18.9, +23.6, 3,862. Mass Insect Swarm 46.3, +46.2 |
| Mave Whisperwind | Tranquility begun from 20.6, +21.8. Interrupted 12.7 times a kill |
| Baelin Ashleaf | Cat, then bear at 36, every 70.4 s. Five Mauls from 40.7, 6 s apart, 3,357. Stuns the tank at 66 |

The guide swaps two of them. In the logs Ashleaf is the cat and bear, and Sendariel has the Treants, the Hurricane and
Barkskin. The logs do not name whom Barkskin covers.

**Ours.** The order in which you change druid. An uninterrupted Tranquility heals 3 % of the pool.

## Nythus the Dreambound

| Item | Now and evidence |
| --- | --- |
| Health and pace | 2,663,470, and he falls asleep for good at 10 %. 253.5 [215, 274] s |
| Rootbound Agony | 158 [124, 182] on everyone every 2 s, all fight: half of all damage taken |
| Crushing Embrace | 30.3, +51. Five held; each bramble 12,833 health, cut in 8.2 [5.6, 11.5] s, 1,203 every 1.5 s |
| Emerald Lightning | 11.7, +16.8, on two. 1,719 [1,376, 2,171] |
| Breath of Decay | 16.5, +18.2. 4,466 on the tank |
| Unstable Dream | Once, at 57. Thirty seconds of haste, then he sleeps for ten |

## The Wild King

| Item | Now and evidence |
| --- | --- |
| Health and pace | 2,389,121. 308.3 [270, 372] s |
| Forms | 23.6, 60, 104.8, 141.3. Spider, lizard and raven in any order, 30 s each |
| Spider | Five Silken Tombs 15.6 s in, 10,694 health, broken in 8.3 [5.1, 11.9] s. Malignancy 880 every 3 s |
| Lizard | Savage Slam 14.6 and 25.4, 2,300. Chain Lightning 9.1, 17, 26.7 |
| Raven | Dire Laceration 12.8, 2,369 on the tank. Dreadful Screech 15.2, five feared |
| Convoke the Spirits | At 64.8 %. A spirit every 8.1 s, 14,241 health, lives 9.6 [5.5, 15.5] s. It detonates for 3,436, 2.4 times a kill |
| Wild Form | At 38.9 [37.3, 40] %, 15 s cast. Everything at once, and Assimilation leaves pools |
| Dreamfall | 114 on everyone every 2 s from the first form: 45 % of the damage taken |
| Cosmic Wrath | Only between forms, on the tank. 4,690 |

Chain Lightning lands for 4,098 on damage dealers but hits each of them about once every two fights, so the drill
rolls it rarely.

**Ours.** The pools' places. A Chain Lightning with a raider beside you costs 15 % more.

## Not in the drill

Astral Bulwark (Anara), Faerie Fire, Debilitate and Enfeeble (Minderel), Chilling Blade (Stillwind), Empowering Roar
(Council). The Ventings that follow Anara's marks are missing too: the drill has only the three after Singularity.
