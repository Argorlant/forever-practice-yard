# Barrow Deeps · target switches

Hits here are the first kills'. The drills use [today's, after the hotfixes](deeps.md#hits-after-the-december-hotfixes).
See [sample and method](deeps.md) and run `node tools/wcl_deeps_stats.mjs tangleclaw well`.

## Elder Tangleclaw · 20 kills

[Method](https://www.method.gg/wow-forever/raids/the-barrow-deeps/elder-tangleclaw) supplies the 5 yd
separation, elemental roles and 30% transition. Resurgence was cast at 29.6 [28.1, 29.9]% remaining.
The guide-based cutoff missed later summons in 18 kills.

| Item | Before | Now and evidence |
| --- | --- | --- |
| Elder | 960,000 at 3,150 plus 410–470/s when free | 571,560 → 514,404. Scaled kill 251.3 [169.47, 300.2] s, independent of add assistance |
| Pairs | 5 then every 36 s, stop at 30% | 14.5 [13.4, 14.9], 59.8 [58.5, 62.7], 111.9 [102.3, 116], then +48. After Resurgence +63.1 [60.7, 67.8], then +45.9 [43.8, 47.3] |
| Totems | 6,400 each | Earth 24,444 → 19,643, Wind 24,444. Fire and Water borrow Wind (**ours**). Raid lifetimes Fire 10.6, Wind 14.1, Water 15.1, Earth 17 s |
| Chain | 11 then +13, 800 / 3,100 | 9 [7.9, 9.2] then +14, cast 3. 2,160 [1,738, 2,441], 1 [1, 4] landed per cast |
| Raw melee | 1,850 | 3,007 [2,632, 3,673] |
| Fire | +3 then every 3 for 780 with 20% ramp | +6.6 [6.6, 6.7] then every 3 for pooled 538 [403, 728]. No second ramp |
| Water | +5, healing stops | +4.9 [3.3, 5.2], 687 [515, 687] per 1.5 s on victim, prison hit span 5.5 [2.7, 10.8] |
| Earth | +3 then one every 9, cap 4, die with totem | Call +3.6 [3.6, 4]. 29 [24, 35] Rumblers, 16.3 [2.4, 40.8] s. Peak 12 [8, 13] by overlapping first/last hits, also 12 by melee instance spans (pack summary 11) |
| Rumbler hit | 310 / 135 every 2 s | Raw 365 [296, 381] every 1.5 [1.5, 1.8] s on the gathering tank, 116 [44, 246] landed |

**Ours.** Four pairs 2.5 s apart, six at Resurgence. Small figures form a ring after pickup within 5 yd.
A simulated off-tank gathers outside that job. Keep 3,000 Rumbler and 2,300 prison proxy HP, two random
distinct elements, 16 s water retry, 10% Wind speed per swing, one target in ten for Chain or a guaranteed
bounce near allies. Heal 1,100 (tank 2,600) every 1.5 s in place of 22/25% every 1.6, subtract the
prisoner's tick while trapped and withhold support during stacking mistakes.

Prioritize Waters then Fire, Wind, Water and Earth. Below 15% on totems, stay on Elder (Affliction,
Shadow). Tank with at least 30% on Rumblers gets pickup duty (Protection Paladin). These cutoffs
separate observed groups and are ours. Resurgence practice starts with all four at 30%.

## Well of Sorrow · 20 kills

[Method](https://www.method.gg/wow-forever/raids/the-barrow-deeps/well-of-sorrow) and the original
[hotfix reference](https://worldofwarcraft.blizzard.com/en-us/news/24315281/wow-forever-hotfixes-november-16-2026)
inform free casts, 3% haste per stack, 8 yd spread, green cleanses and tank range. The 300 s enrage
is guide only. The longest kill lasted 238.7 s.

**Power is 41 per stack.** Restrict to a class represented once in its raid. Match a landed self hit
to exactly one application or stack increase of that class within 0.11 s. Exclude splash. In 4,107
pairs the ratio is 41 [33.20, 45.14] after mitigation, 41 [36.85, 45.13] raw. At 1/5/10/20/30,
medians are 41/205/410/820/1,230. The pooled hit of 407 [82, 916] mixes different stacks.
All 138 casts had three applications. 3,878 unique-class intervals give 3 [3, 3] s. Peak stacks
per kill are 32 [25, 44], extremes 25–59. Damage is on the carriers and nearby players.

| Item | Before | Now and evidence |
| --- | --- | --- |
| Well | 1,120,000 at 3,500/s | 842,098. Kill 210.7 [172.5, 231.4] s |
| Power | first stack at 3, +4, returns after 6. 105 or 170 per stack each second | 13.7 [13, 13.9], repeat 30.4. 3 s cast. First hit on application, then 41 × stacks every 3 s |
| Three Tears | 5,300 at 9 then +44, 410/s assistance | 11,110 → 9,999 at 30.3 [30.1, 30.7] then +40.2. Raid lifetime 17.3 [10.5, 28.4] |
| Flood | 23 then +28 for 2,750 | 24.9 [22.6, 26.6] then +28 for 1,522 [1,240, 1,855], 2 s cast |
| Press | 13 then +18 for 3,400 | 18, 36.3, 54.6, 75.2, 93, 111.2, 128.8, 148.2, 168.4, 186.8, 204 from timeline, +18 thereafter. 2,412 [1,939, 3,014] |
| Swell | 880 every 0.25 s | 1,105 [892, 1,116]. Only two casts, 7.3 s apart in one kill |
| Raw melee | no boss, Tears 260 on everyone | Boss 2,457 [2,112, 2,743], Tears 1,167 [948, 1,207] every 2 s on tank |

**Ours.** Choose three free slots out of ten, trainee first. Other carriers clear after the 55.9 s FIFO
median. Two blue allies can splash. One green pool per location consumes the trainee's stacks. Cleanse
practice starts at five with three Tears. Recommend cleansing at 15. Replace 22/25% per 1.6 s with
750 (tank 2,350) per 1.5 s, falling linearly from full at 20 to zero at 32, none outside tank range.
Below 10% on Tears stay on the Well, otherwise cleave them. Both tank specs meet the cleave cutoff.
