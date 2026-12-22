# Khalith the Dreadspinner on Forever

Barrow Deeps, 10 players, December 2026. Run `node tools/wcl_khalith_stats.mjs` from the root with the local
`downloads/wcl/khalith` pack. It also accepts an alternate pack directory. No network access or credentials.
The guide references below are the pack's December 12 summaries of Method (M), Talents Forever (TF)
and Conquest Capped (CC). The latter was only partially reviewed by the pack's author.

## After the December hotfixes

The fight now uses **20 first kills of December 19 to 22** (seed 20261222, from 46 distinct first kills after a wipe in 300
logs). `node tools/wcl_khalith_stats.mjs` reads them. Pass `downloads/wcl/khalith` for the first sample, which the
sections below describe. The per-spec split still comes from that one.

| | December 11 and 12 | December 19 to 22 |
| --- | --- | --- |
| Arrax and Khalith | 514,404 and 342,936 | **462,964 and 308,642** |
| Kill | 258.2 [217.6, 299.7] s | **248.9 [183.3, 293] s**. A tenth less health, but slower raids |
| Dreadful Pierce, raw | 11,164 | **7,815**. 2,660 [2,413, 2,929] on the tank. 198 of 307 landed, every 14.6 [13.3, 17] s |
| Ruinous Blight, raw | 2,512 | **1,922**. 1,730 [1,537, 1,922] on others, 1,557 [1,272, 1,730] on the tank |
| Blight tick, raw | 412 | **263**. 237 [210, 263] and 213 [174, 263] |
| Poison lasts | 2.1 [0.4, 8.2] s | **3.3 [0.5, 14] s**: it hurts less and raids cure it later |
| Arrax's melee, raw | 2,691 [2,558, 3,262] | 3,142 [2,578, 3,292] |
| Coiled Gallows | 25 casts in 12 of 20 kills | 22 in 9 of 20. With you running, the yard has 11 in 8 of 20 |
| Fixate, casts, first times, Blight's 25.5 s | | the same |

## Sample and method

The pack sampled 30 of 363 distinct first kills after wipes, seed 20261212, and exported the first 20 usable
ones. All 20 are December 11–12, after the December 10 hotfix. Both bosses have constant maximum health
in all 20. No phase changes. Arrax has 514,404 and Khalith 342,936, exactly TF's 1.5 ratio. Kill time
is **258.2 [217.6, 299.7] s**. The last hit on Arrax precedes the end by 0.2 [0, 6.8] s.

Numbers below are medians [p10, p90], picking sorted index round((n − 1) × p). Counts are per kill including
zeros. First times are conditional on a cast. Intervals pool adjacent completions within each fight.
Pair a completion with the most recent matching start. Treat the most frequent target of Arrax melee
attempts as that pull's main tank. Damage samples use positive landed hits, with periodic hits separate.
The export gives debuff targets by class only. Pair applications and removals in arrival order within a
class and fight. For timing the cure, use only classes with a single player to avoid ambiguous matches.

| Mechanic | Count | First completion (s) | Interval (s) | Cast (s) |
| --- | --- | --- | --- | --- |
| Fixate | 13 [11, 15] | 1 [1, 1] | 21 [15, 21.3] | 1 [1, 1] |
| Coiled Gallows | 1 [0, 3] | 178.5 [28.1, 238.9] | 26.7 [7.2, 181.7] | 4 [4, 4] |
| Dreadful Pierce | 16 [14, 19] | 12.8 [12.6, 13.2] | 15.3 [13.4, 17] | 2 [2, 2] |
| Ruinous Blight | 10 [8, 11] | 20.5 [20.4, 20.9] | 25.5 [25.4, 26] | instant |
| Arrax melee | 122 [110, 139] | 1.1 [0.9, 1.5] | 2 [1.4, 2.4] | — |

## Chasing, trapping and slowing

M's 20 seconds matches Fixate durations of 20 [5.6, 20] across 259 pairs, 20 [6.3, 20] for 129
single-class pairs. TF's ten casts is low. A catch cuts the chase short. From Gallows completion to
the next Fixate the gap is 1.8 [1.4, 9.1] s in 24 pairs. The 25 completed Gallows occur in 12/20 kills,
2 [1, 3] when present. They are occasional, between M's constant threat and TF's single sighting.
All casts take four seconds, against CC's three. The 22 attackable cocoons have first-to-last-hit spans
of 7.6 [0, 17.5] s. A zero can mean a single hit. We follow M's captured player interpretation.
The export cannot establish a persistent contact trap.

Fixate **can pick the tank**. In 153 casts where the tank was the only player of their class, 13 targeted
that class. In all 265 casts, 39 went to the tank's class against an expectation of 37.7 if each player
were equally likely. Every class appears. The script computes expected counts using each actual roster
and number of casts. For example, druids have 45 against 44.6 expected, warriors 40 against 34.9 and
warlocks 16 against 21.4. Class-only targets cannot establish independent draws or rule out repeat protection.

### Movement and Coiled Gallows check

All three guides recommend circling Arrax and keeping Khalith slowed. M suggests a backup. No enemy
snare applications or unimpeded pursuit speeds are exported. **Ours** is 110% of the player's forward
run speed (7 yd/s in the yard, 6.4008 m/s), giving Khalith 7.04088 m/s. The simulated slower halves
this to 3.52044 m/s except on slow duty. The strongest effect wins. Attack speed stays separate.

**Ours** also includes a 7.5% chance per 30 s window of one 2 s lapse in the raid slow.
The start is uniform in the first 28 s of the window. This allows a catch partway through a
chase without forcing a lapse on every pull. The midpoint of the 5-10% trial range is a practice
setting. The logs cannot tell us whether a given catch was caused by a missed slow. A player's
snare can cover the gap. Slow duty has no simulated slower at any time.

Count completed casts, including those on simulated raiders. Run `npm test` for two sets of 20 default
Fury pulls, seeds 20261212 through 20261231, 0.05 s steps, actual health and no player attacks.
The second run circles Arrax at a 16 m radius at full speed during each personal Fixate. Run
`node tools/wcl_khalith_stats.mjs` for the log histogram.

| Sample | Kills with Gallows | Completions | Range when present |
| --- | ---: | ---: | ---: |
| Logged first kills | 12/20 | 25 | 1-4 |
| Both spiders, player stationary | 17/20 | 49 | 1-6 |
| Both spiders, player runs on Fixate | 12/20 | 18 | 1-3 |

The logs have five kills with one cast, two with two, four with three and one with four. The quoted
1-3 is p10-p90 when present. Both drills above are extremes.

The 500-pull melee test in `npm test` uses a separate reaction clock. **Ours** is a 0.5-1.5 s delay,
then running along the safer tangent while widening the circle from 4 to 8 m around Arrax.
It produced 594 completed casts in 6,621 Fixates (9.0%, or 23.76 casts per 20 kills), compared
with 25 in 265 (9.4%) in the logs. More simulated kills had a cocoon (340/500, 68% vs 60%).
Of the completed casts, 179/594 (30%) started at least 5 s after Fixate vs 10/25 (40%) in the
logs. This five-second threshold is ours for comparing late catches. Measure to the start of
the cast so the four-second cast time does not count as pursuit.

### Spell sources

Base effects come from [WoWSims Forever's spell table at 09ff1b3](https://github.com/wowsims/forever/blob/09ff1b358ce507215275f1a429d74ef9694b6c68/sim/core/spelldata/spells_auto_gen.go)
and the site's `src/specs/book.gen.json` and class data. The table lists spell IDs for reproducibility.

| Spell | Movement reduction and duration | Source IDs |
| --- | --- | --- |
| Hamstring III | 50% for 15 s. Rank I is 40%. The site's 45 damage matches III. | 7373, 1715 |
| Wing Clip III | 60% for 10 s | 14268 |
| Frost Shock IV | 50% for 8 s | 10473 |
| Frostbolt X and Frostfire Bolt III | 40% for 9 s on direct hits | 10181, 1237313 |
| Cone of Cold V | 40% for 6 s | 10161 |
| Blast Wave V and Piercing Howl | 50% for 6 s | 13021, 12323 |
| Mind Flay VI | 50% for the channel, up to 3 s | 18807 |
| Improved Blizzard | 15/30/40% for 1.5 s after a tick | 11185, 12484 and `src/ui/talent-notes.json` |
| Concussive Shot | 50% for 4 s | 5116 |
| Curse of Exhaustion | 30% for 12 s | 18223 |
| Crippling Poison II | 70% for 12 s, consistent with CC | 11202, 11201 |
| Earthbind Totem | 45 s totem, 10 yd radius, 50% for 5 s per application | 2484, 3600 |
| Frost Trap | 60 s to trigger, then a 30 s patch slowing by 60% within 10 yd | 13809, 13810 |

Permafrost adds 3/7/10 percentage points and 11/22/33% duration to chills per the site's talent notes.
**Ours** are the timing of Earthbind pulses (immediate, then every 5 s), the trap's entry check every
0.1 s and using its patch radius to trigger it.

The [WoWSims Rogue](https://github.com/wowsims/forever/blob/09ff1b358ce507215275f1a429d74ef9694b6c68/sim/rogue/poisons.go)
rolls on landed melee hits of the weapon carrying the imbue. Its custom handlers cover Instant and
Deadly. The **30%** Crippling base chance comes from the spell table, not from copying Deadly's chance.
Use the site's Rogue poison path for Improved Poisons (+2 points per rank), Venom (+20 points while
active) and spell resistance. Each weapon has one poison slot. A new coating stops that hand applying
the old poison, although a previous debuff can finish ticking. **Ours** is the convenience action in the
spellbook. The 3 s coating cast (11202) replaces the off-hand slot until reset. Settings can equip
Crippling on either hand.

## Arrax and the healers

| Hit | Before mitigation | After mitigation, main tank | Other players |
| --- | --- | --- | --- |
| Melee | 2,691 [2,558, 3,262] on tank | 911 [756, 1,265] | 945 [685, 1,531] |
| Dreadful Pierce | 11,164 [11,164, 11,164] | 3,813 [3,228, 4,264] | 3,482 [1,775, 4,382] |
| Ruinous Blight | 2,512 [2,512, 2,512] | 2,035 [1,662, 2,261] | 2,261 [1,758, 2,512] |
| Blight tick | 412 [412, 412] | 334 [272, 371] | 371 [329, 412] |

Pierce landed 218/328 times, 197 on the inferred tank and 21 on others. The pack's preliminary 3,482
matches those 21, so use 3,813 for the tank. The raw value exceeds TF/CC's 9,370. CC's cadence agrees.
TF gives 11–13 casts and 9% of damage taken. We get 16 and 12.29% [8.67, 14.10].
M warns of Pierce and Blight together. Their independent clocks allow that overlap.

Blight reaches 10 [9, 10] players after 0.7 [0.3, 1.2] s. TF gives 6–8 casts and 61% of damage taken,
against 10 and 65.61% [59.2, 67.64]. The guides' 2,110 and 375 are closer to mitigated amounts than raw.
The 561 consecutive tick gaps within applications are 3 [3, 3] s, as the guides say. Duration to removal
is **2.1 [0.4, 8.2] s** in 971 single-class pairs and 2 [0.5, 7.3] in 1,825 pairs overall. We could not
reproduce the preliminary 1.6 s. Removals do not identify a dispeller. We use the observed duration as
a proxy for cures, so the guide's full 15 s is outside the modeled range. The kill sample cannot test
the guides' claims about causes of wipes.

## Other units and open questions

- **Fungal Abomination and Fungal Brute** stay out. Abomination has 109,939 HP in 18 kills and Brute
  80,927 in 17. At least one casts in every kill. They cast Curative Spores 24 [5, 30] and 16 [8, 26]
  times when present, respectively, 40 [5, 54] combined. All 661 casts target Environment. For the
  658 with positions, their distance from the latest recorded spider cast position is 206 [159, 239]
  yards. Positions are asynchronous, so this is evidence of separation, not an exact range. There are
  zero matching player hits or debuffs. The pack has no healing events or ground recipients. We cannot
  identify a heal, its recipient or its amount. The guides describe a two-spider fight and the pack
  reports under 2% of damage on fungi. There is no supported interaction to simulate.
- **Reckless Swings** appears in 12 kills, 125 applications, all warrior to warrior. Duration 3.5
  [2.4, 6.7] s in 124 pairs. It matches the warrior's own talent in `src/specs/warrior/index.ts`.
- **Binding Webs** has no match in casts, player debuffs, hits or damage taken. The webs are decorative.
  TF's 30% floor slow is unconfirmed.
- **Enrage and Berserk**. One Enrage, 0.7 s before the kill. Zero Berserks and zero direct Khalith
  hits, despite the guide's melee description. Use M's modifiers as provisional rules. When Khalith
  dies, Arrax attacks 2.5 times as fast with +500 damage. When Arrax dies, Khalith attacks six times
  as fast with +50. No evidence for CC's five-minute timeout.

## Practice choices (ours)

- Start both at logged HP. A constant 60/40 background split removes both over 258.2 s without player
  input. Player damage is additional. After one dies the raid focuses the survivor. Use uniform draws
  within equally likely lower and upper halves of the logged ranges for variable timers and hits.
- In all 20 exports, only enemy casts contain `maxHp`. Player hits have damage, mitigation and
  sometimes overkill. A killing blow minus overkill gives remaining health immediately before that
  blow, not maximum health. Deaths, auras and class rosters cannot supply it either. We therefore
  use the level-60 class and tank medians from eight 40-player Onyxia kills as a proxy for this
  10-player raid. Buffs and gear can differ. Keep higher gear health and use Warrior for Shaman tanks. See
  [Onyxia](onyxia_forever.md). Heal up to a quarter of maximum health every 1.5 s once missing 250.
  Pierce uses the observed landing rate and post-armor amounts. Blight uses post-mitigation samples.
  Player cooldowns and shields still apply. Melee uses raw swings through the yard's defenses.
- The 27 m cave, positions, obstacles, level 63 and 3,731 armor, visual warnings and paths are ours.
  Arrax follows at 3.5 m/s to 5 m reach. Each ordinary Fixate draws uniformly from the ten players,
  skipping anyone still trapped. Kiting practice waits for rescue before picking you again. Bots circle at 5.2 m/s,
  10 m from Arrax or 5 m for the tank. The pursuit speed and raid slow are described above. A catch within 1.6 m commits to Gallows. A cocoon has 7,600 proxy HP, with a minimum half-second
  rescue time before player help. Only enraged Khalith attempts melee on a chased player, using
  Arrax's base swing as a proxy within 3 m.
- The review uses the whole-kill percentages in `split.json` without rescaling the logs. The script
  prints each spec and player count. Keep five or more players, excluding healers. Protection Warrior
  and Paladin put 87/13 and 94/6 on Arrax/Khalith. Damage examples include Frost Mage 25/74 and
  Retribution 85/14. Small or missing samples get equally weighted means of the eligible specs.
  The data do not identify who slowed or kited. Those drills explicitly show the damage-group baseline.
  Rounding and other targets can leave the reference short of 100%.
