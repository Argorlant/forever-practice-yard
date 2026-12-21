# Barrow Deeps · first-kill calibration

## Method for all eight encounters

Run `node tools/wcl_deeps_stats.mjs` with the offline December 18 pack, optionally followed by boss IDs.
The pack sampled 900 logs from Dec 10–18, removed duplicate raids and earlier guild kills, and shuffled
with seed 20261218. Each ten-player kill follows a wipe in its log except that the 15 ranked Umbrinoth
kills did not require wipes. There are 20 kills per fight except Sonya (17) and Umbrinoth (15).

Numbers are median [p10, p90], sorted index round((n − 1) × p). For each pull scale duration by
Dec 20–21 HP from the pack README divided by that pull's observed boss max HP. Keep add HP from the
latest observations available. The raid alone follows the scaled median. Player damage is additional.
For the clock, group completions less than 0.8 s apart as in timeline.txt and compare the nth group
across kills. A gap between individual casts can be inside a volley. Cast starts use the latest matching
caster and instance. Aura durations use FIFO by class where targets are ambiguous. Add lifetimes are
first to last observed hit, which can understate time alive.

Use positive hits with hitType other than zero, separate periodic damage and split melee by attacker.
In the tables, hits are after mitigation unless marked raw. The drill uses the median. hurtPlayer applies
stances, defensive effects and shields but no armor. Only raw melee goes through enemySwingAtPlayer
and the player's armor. Use the same Onyxia raid HP floors as Khalith. The pack has no healing stream.

Run with `--samples` to regenerate src/encounters/deeps-samples.ts. Each row comes from split.json,
at least five players per non-healer spec. Missing samples get the unweighted mean of eligible specs
in their role and their combined player count. Rounded percentages are never normalized. Selection
rules, targeting, fixed clocks, visual warnings, paths, healing and penalties are **ours**. The guide
links are the original drill references. The comparison tables below and in the other three notes use
the uncalibrated patch as the baseline.

## Chillhowl · 20 kills

[Method](https://www.method.gg/wow-forever/raids/the-barrow-deeps/chillhowl) gives the 35 yd storm,
20 yd impact and 5 yd separation. The 10 s storm plus 1 s cast agrees with 11 [11, 11] s to Smash.

| Item | Before | Now and evidence |
| --- | --- | --- |
| HP and pace | 792,000 at 3,300/s | 781,132 → 623,953 → 533,456. Scaled kill 187.92 [141.67, 218.53] s |
| Squall and Smash | 31 / 41 every 48 | 37.5 [33.2, 44] / 48.5 [44.2, 55], repeat 51 s. Smash 8,100 → 2,404 [2,214, 2,959], only eight landed |
| Slam | 4, 12, 21, 29 | 9.5, 19.2, 28.9, 46.4. After Smash +9.5, 19.2, 29, 49. 3,600 plus 2% per stack → 2,370 [1,793, 3,081] |
| Upheaval | 17 once, 1,450 and 2,300 overlap | 11.3, 21.5, 30.4, 47.6 then +11, 20.7, 30.5, 50.2 from Smash. 1,563 [1,219, 1,990] per landed hit (1,554 including zeros) |
| Toss | singles at 8, 25 for 2,900 | 15.9, 17.5 then +4, 5.5, 25.8, 27.3 from Smash. 157 short gaps of 1.5 [1.5, 1.5] s. 3,535 [3,535, 3,535] |
| Blizzard / Snowdrift | 420 / 1,900 each second | 605 [526, 756] / 1,237 [1,100, 1,416] every 2 s. Only one consecutive drift pair |
| Raw melee | 2,450 | 2,851 [2,528, 3,294]. Bitter Cold applications coincide with swings, so count swings as a proxy |

**Ours.** Take two Slams per tank. During Squall the assigned tank can take the fourth at range.
A missed handoff costs a Slam. Upheaval rolls 898 landed hits / (347 casts × 10 players) plus one
for crowding. Every Toss targets your last position, with 1.5 s to move. Six rim stops, 2.25 m/s
pull, lasting ice. Healing changes from 22% every 1.6 s to 900 (tank 2,000) every 1.5 s, 350 on ice.

## Amethrax · 20 kills

[Method](https://www.method.gg/wow-forever/raids/the-barrow-deeps/amethrax) gives the order, knockback
and tank rotation. Its 15 s wound is short. [Mobalytics](https://mobalytics.gg/wow-forever/raids/amethrax-boss-guide)
gives +50% per stack. Compare actual repeat hits within 20 s, which also reflect cooldowns.

| Item | Before | Now and evidence |
| --- | --- | --- |
| HP and pace | 891,000 at 3,300/s | All kills at 857,340, current 685,872. Scaled kill 196.88 [162.72, 225.60] s |
| Cycle | 54 s | 60.7 s. Attunement 17 → 33.3 [33.1, 35.4], Expulsion 49 → 63.7 [63.4, 64.1] |
| Pulse | 5 and 12, 1,600 + 5 × 280 | 7.8 and 19.9, then 72.2 and 84.4 repeating. 1,206 [1,072, 1,340] + 5 × 139 [124, 155] at 1 s. Skip the extra opener near 32 in 5/20 |
| Breaker | 26, 35, 44 for 4,600 × (1 + 0.5 × stacks) | 41.3, 51, 60.8. Pooled 5,070, fresh 4,776 [4,144, 5,506], repeat 6,262 [4,026, 7,015]. Missed handoff costs a fresh hit |
| Jagged Wounds | 15 s | 20 [20, 20.1] from last application to removal in 61 unique-class pairs. First tank can have two |
| Unstable / raw melee | 1,900 / 2,450 | 585 [515, 651] each second / 3,355 [3,197, 4,047] |

**Ours.** Keep the 2.5 s warning for the 1 s Breaker cast. Twelve rim stops, lasting 8 yd hazards,
90° front to 12 yd, tank one takes 1 and 3. Simulate taunts by position. Same healing as Chillhowl,
with the reduced heal inside crystals. Both single-target jobs use build role. The logs cannot assign
tank order. Practice starts on the first cone.
