# Vord'anaar Prison · first kills

Runic Tempest, Shadow Sphere and the Avatar's melee [changed with the hotfixes](deeps.md#hits-after-the-december-hotfixes).
See [method and sample selection](deeps.md). Run `node tools/wcl_deeps_stats.mjs ravus dellynar sonya`.
Use whole-kill percentages even in a short drill, with the same spec baseline after a job change.

## Ravus and Darlissa · 20 kills

[Guide](https://umbralmarket.com/forever/guides/barrow-deeps/ravus-and-darlissa) for the shared pool,
30 yd novas, 15 yd isolation, charm slows and 50% rescue threshold. Raw Nova is 1,191 [1,191, 1,191].
Time the two bosses separately. Pooling casts would mix one boss's recurrence with their short offsets.

| Item | Before | Now and evidence |
| --- | --- | --- |
| Shared HP | 584,000 at 2,160/s | 971,652 → 582,991, scaled kill 216.6 [181.6, 264.5] s |
| Bang | explode at 16 then +30 for 2,000 or 4,100 | Two marks 15.8 [15.5, 16.1], +30.4. Explosion +6 [6, 6.1], 1,823 [1,823, 2,049]. Double near allies (**ours**) |
| Discharge | 859 each second | 651 [569, 813] every 1 s. Observed exposure 1.3 [0.4, 2.4] s |
| Attraction | 20 then +40 | 25.5 [25.2, 25.9], +40.2. Two victims, duration 12.5 [8.4, 19] |
| Nova | simultaneous 20 then +20, 2,000 | Ravus 20.6 [18.8, 22.3], Darlissa 21.3 [19.2, 22.7], +20.5. 985 [833, 1,191] after mitigation, 2 s cast |
| Ravish | 13 then +13, 6,350 before armor | 13.3 [11.1, 14.9] / 14.2 [11.8, 14.9], +13.4. 2,623 [2,161, 3,265] after armor |
| Raw melee | absent | 1,909 [1,562, 2,593] / 1,887 [1,543, 3,132] |

**Ours.** Pick the larger share. Guardian defaults right, all other eligible specs left. Each side
changes initial target, facing, raider, rescue return and tank attacks. Charm practice still starts
immediately on Ravus. Park bosses 30 m apart. Always mark the trainee and a raider on the far side.
Use 6,000 proxy raider HP. Other side assistance 520 → 240/s for a 12.5 s rescue. Assigned 155/s
for both roles (tank previously 315), speed 1.35 → 0.83 m/s, failed rescue costs 3,750. Heal
950 (tank 1,900) every 1.5 s, 200 in pools, previously 22/27% per 1.55 s.

## Del'lynar Songwood · 20 kills

[Guide](https://umbralmarket.com/forever/guides/barrow-deeps/dellynar-songwood) for two orb teams, the 10 yd blasts,
the 8 yd rings, the 5 yd rune, the 6 s of mana on the floor and the sixfold second orb.

**The teams are real.** An orb is soaked by 4 [4, 5] players. The median overlap with the orb before is none, with the
one before that all of them. The logs do not say which spec soaks when, so the job is a choice.

**Inexorable Advance is a sweep.** The casts carry places. The boss and his four images stand five abreast, 21.8 yd
apart, and cross the room in four blasts at 0, 5.2, 7.7 and 10.3 s. They start at the wall and stop one row past the
middle. In 71 sweeps every direction came up. Only 12 blasts in 20 kills hit anyone: the gaps between lanes are safe.

| Item | Before | Now and evidence |
| --- | --- | --- |
| HP and pace | 805,000 at 3,080/s | 833,525 → 666,820. Time Stop at 215.6 [183.7, 260] s at today's health, 9.5 [7.2, 9.9] %, over 12 s later |
| Orbs | 20, 40 every 60 | 22.9 [22.6, 24], 44.8 [44.2, 45.9], then 84, 105.6, 144.5, 166.4, 204.5, 227. 3.5 s cast, eruption 1.6 [0.8, 2.5] s later |
| Soak | 780, 4,680 the second time | 926 [835, 949]. Five second orbs within 30 s landed for 5,580 [5,478, 6,224], six times as much. The raw amount hides it |
| Eruption | 1,920 a charge | Four or five soakers 1,340 [1,191, 2,010], three 2,679 [2,381, 2,977], two 4,019: one more share for each one missing |
| Advance | one blast at 48 then +60, 2,820 | Four from 47.4 [46.5, 53.4], +60.8. 3,080 [1,185, 3,306] |
| Overflowing Mana | 625 each 0.5 s at once | 663 [360, 755] each 0.5 s, first 1.2 [0.9, 3.1] s after a blast |
| Runic Tempest | 18 then +60, 395 | 26.6 [25.5, 27] then +60, 12 s, 527 [392, 747] each second |
| Cascade / raw melee | 1,250 / 1,850 | 1,245 [1,083, 1,392] every 2 s / 2,484 [2,000, 2,615] |

**Ours.** The first row shows 4 s ahead, the next ones as soon as the last goes off. Where the images stand before the
first sweep. He stays where a sweep leaves him. The rune is always yours. Heal 700 (tank 1,700) every 1.5 s, 200 in the
mana. Orb practice starts on the first cast.

## Sonya Darkhallow · 17 kills

[Guide](https://umbralmarket.com/forever/guides/barrow-deeps/sonya-darkhallow) for the pillars, the 7 yd knives, the
barrage pools and stacking on the Avatar.

**Everything hangs from Enveloping Shadows.** Median gaps between casts of one spell hide it. Measured from each call,
the clock holds within a second:

| After the call | Seconds |
| --- | --- |
| Shadow Barrage | 7.3 [7.2, 7.3], 13.3 [13.3, 13.4], 19.4 [19.3, 19.5] |
| An effigy picks someone | 33.7 [33.6, 33.9], 59.2 [59, 61.2]. Beams open 3 [3, 3.2] s later, last seen 9.2 [4.4, 13] s |
| Forceful Kick | 38.1 [37.5, 38.7], 59.3 [58.2, 59.5]. Shadow Strike 1.2 s later |
| Fan of Knives | 44.1 [43.3, 44.2] |
| Next call | 64.4 [59.5, 73.7] |

**In the shadows she cannot be hit.** She lost 2 [1, 2.9] % of her health in those 19 s, about what damage over time
does, and never swung in 51 of them. The original drill let you attack her all along.

| Item | Before | Now and evidence |
| --- | --- | --- |
| HP and pace | 777,000 at 3,230/s | 799,954. Avatar at 201.4 [193.7, 224.5] s and 20.1 [17.8, 21.4] %, dead 57.8 [53, 61.9] s later, kill 304.2 [281.7, 335.6] s |
| Before the first call | knives 20, strike 15 | Knives 21.5, kicks 16.2 and 31.9, first call 45.2 [40.6, 50.2] |
| Deepening Shadows | 125 each second from 40 to the end | 141 [127, 145] each second for 22 s, from 1.7 s after each call |
| Beams | 15 s every 30 from both effigies, 730 each | 10 s. One effigy in the first round, both after. 1,665 [1,412, 1,778] each second, once however many see you |
| Knives | every 70, 2,120 and 1,050 | 1,855 [1,416, 2,177], then 1,246 every 3 s for 15 s. After the Avatar 16.8, then +30.3 |
| Kick and Strike | 1,700 at once every 22 | 471, then 1,823 [1,592, 2,055] and 1,083 every 2 s for 14 s. After the Avatar 10.3, then +20.7 |
| Barrage | three 5 s apart, then +60, 2,950 | 3,563 [3,056, 3,621], 3 s cast, only in the shadows |
| Shadow Pool | 469 | 464 to 515 |
| Avatar | 229,000, wipe at 60 s | 228,624. The longest lived 68.4 s, so 60 is no limit |
| Shadow Spheres | every 5 s, 750 | 0, 1, 3, 4, 7, 9, 10, 12, 15, 16 and 17 casts in each 5 s from its birth. 561 [351, 723] a hit |
| Raw melee | 1,500 | Sonya 3,455 [3,180, 4,140], Avatar 1,807 [1,806, 2,244] |

Trap of Night (8 kills, 6 s) is left out: it is rare and only holds whoever steps on it.

**Ours.** She vanishes for 22 s, the length of Deepening Shadows. Knives show 3 s ahead against a 1 s jump in the logs.
Knives and barrages pick you, except when they land while the beams hold you behind a pillar: a pool on the only cover
would end the fight. Spheres come every 2.5 s and one more every 6 s. Eight on the Avatar split them, two if you stand
apart. Past 70 s the Avatar wipes you. Heal 950 (tank 2,600) every 1.5 s, 200 in a pool.

## Checks

The engine suite covers shared health, the charm threshold, pools, both orb teams, a second orb, the sweep's clock and
its safe gaps, Time Stop, the shadows, both cover points, beam deaths, the Avatar's shield, the kick and the pace of each
idle fight. Scripted runs pick the positions and add damage by hand, so they do not depend on any rotation.
