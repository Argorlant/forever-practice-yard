# Barrow Deeps · target switches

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

## Well of Sorrow

[Method encounter guide](https://www.method.gg/wow-forever/raids/the-barrow-deeps/well-of-sorrow) and [Blizzard hotfix notes](https://worldofwarcraft.blizzard.com/en-us/news/24315281/wow-forever-hotfixes-november-16-2026)

The trainee always gets Power. Each stack adds 3% haste and increases the pulse. Base resource costs are waived while empowered. Cooldowns and ability prerequisites still apply. Nearby blue allies represent the 8-yard splash check, with extra incoming damage standing in for raid damage. Three Tears attack every two seconds and leave one green area per location. Crossing an area while empowered consumes it and clears Power. Extra pools at the same spot merge. Cleanse practice starts with three Tears and five stacks.

Power grows every 4 seconds and returns 6 seconds after a cleanse. Waves repeat every 44 seconds, Flood every 28 and the tank hit every 18. In tank practice, moving outside the gold melee ring triggers Swell every quarter second. Other roles have a simulated tank. The 300-second enrage is modeled as lethal damage. Raid support alone falls 70,000 damage short at the deadline. Spend time attacking the boss while empowered.
