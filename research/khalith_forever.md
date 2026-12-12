# Khalith the Dreadspinner on Forever

Barrow Deeps, 10 players, December 2026. Run `node tools/wcl_khalith_stats.mjs` from the root with the local
`downloads/wcl/khalith` pack. It also accepts an alternate pack directory. No network access or credentials.
The guide references below are the pack's December 12 summaries of Method (M), Talents Forever (TF)
and Conquest Capped (CC). The latter was only partially reviewed by the pack's author.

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

All guides recommend circling Arrax and keeping Khalith slowed. M suggests a backup. CC gives 70% for
Crippling Poison. No enemy snare applications are exported. The practice uses the site's learned spell
and cast rules. Movement effects below are **ours**, except the poison strength and the durations of
generated spells from `src/specs/book.gen.json`. They apply only to units that opt in. Strongest wins.
The attack-speed reduction of Thunder Clap is separate.

| Trigger | Movement reduction and duration |
| --- | --- |
| Landed direct strikes | Hamstring 50% for 15 s, Wing Clip 50% for 10 s, Frost Shock 50% for 8 s |
| Direct spell damage | Frostbolt and Frostfire Bolt 40% for 9 s, Cone of Cold 60% for 8 s, Blast Wave 50% for 6 s |
| Channel | Mind Flay 50% until the channel ends or is interrupted. Improved Blizzard 20% per rank for 1.5 s after a tick |
| Learned controls | Concussive Shot 50% for 4 s, Curse of Exhaustion 30% for 12 s, Piercing Howl 50% for 6 s within the book's area |
| Coating | Cast Crippling Poison once, then landed melee weapon hits refresh 70% for 12 s. No hand selection or chance roll |
| Ground | Earthbind Totem 45 s and Frost Trap 60 s, 50% within 9 m of placement. Continuous while inside, no trap arming delay |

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
- No player maximum health in this pack. Reuse the level-60 class and tank medians from eight logged
  Onyxia kills, keeping higher gear health and using Warrior for Shaman tanks. See
  [Onyxia](onyxia_forever.md). Heal up to a quarter of maximum health every 1.5 s once missing 250.
  Pierce uses the observed landing rate and post-armor amounts. Blight uses post-mitigation samples.
  Player cooldowns and shields still apply. Melee uses raw swings through the yard's defenses.
- The 27 m cave, positions, obstacles, level 63 and 3,731 armor, visual warnings and paths are ours.
  Arrax follows at 3.5 m/s to 5 m reach. Each ordinary Fixate draws uniformly from the ten players,
  skipping anyone still trapped. Kiting practice waits for rescue before picking you again. Bots circle at 5.2 m/s,
  10 m from Arrax or 5 m for the tank. Khalith runs at 5.6 m/s, halved by the raid except on slow
  duty. A catch within 1.6 m commits to Gallows. A cocoon has 7,600 proxy HP, with a minimum half-second
  rescue time before player help. Only enraged Khalith attempts melee on a chased player, using
  Arrax's base swing as a proxy within 3 m.
- The review uses the whole-kill percentages in `split.json` without rescaling the logs. The script
  prints each spec and player count. Keep five or more players, excluding healers. Protection Warrior
  and Paladin put 87/13 and 94/6 on Arrax/Khalith. Damage examples include Frost Mage 25/74 and
  Retribution 85/14. Small or missing samples get equally weighted means of the eligible specs.
  The data do not identify who slowed or kited. Those drills explicitly show the damage-group baseline.
  Rounding and other targets can leave the reference short of 100%.
