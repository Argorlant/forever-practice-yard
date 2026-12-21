# Barrow Deeps solo practice · target switches and resource management

These drills use original procedural figures. Their rules are in src/encounters/trials.ts, separate from rendering in src/scene/trials.ts and src/trials-view.ts. Targeting, resource costs, player health and damage use the existing combat engine. The exercises simulate raid support. They do not replay combat logs. Health, clocks, healing, damage, positions and simplified penalties below are practice parameters.

## Elder Tangleclaw

[Method encounter guide](https://www.method.gg/wow-forever/raids/the-barrow-deeps/elder-tangleclaw)

Keep outside the blue 5-yard rings. Each chain checks the player against two fixed allies, with a single extra damage penalty for overlap. Tab or click to switch targets. Gold highlights the healer's prison first, then fire, wind, water and earth. Unselected totems ignore direct hits. Periodic damage continues. The raid assists on the highest priority target. A trapped healer temporarily stops healing. The water prison is always assigned to the simulated healer. Fire pulses gain 20% per hit. Wind adds 10% attack speed per swing and resets on destruction. Earth supports up to four attackers, removed with the totem.

The first pair appears after 5 seconds. A new pair rolls every 36 seconds until 30% health, when all four appear and any remaining totems refill. Resurgence practice opens at that threshold. The tank takes melee hits on a fixed threat assignment. The other role has a simulated tank. The review separates raid kills from the player's own damage on priority adds.

## Well of Sorrow

[Method encounter guide](https://www.method.gg/wow-forever/raids/the-barrow-deeps/well-of-sorrow) and [Blizzard hotfix notes](https://worldofwarcraft.blizzard.com/en-us/news/24315281/wow-forever-hotfixes-november-16-2026)

The trainee always gets Power. Each stack adds 3% haste and increases the pulse. Base resource costs are waived while empowered. Cooldowns and ability prerequisites still apply. Nearby blue allies represent the 8-yard splash check, with extra incoming damage standing in for raid damage. Three Tears attack every two seconds and leave one green area per location. Crossing an area while empowered consumes it and clears Power. Extra pools at the same spot merge. Cleanse practice starts with three Tears and five stacks.

Power grows every 4 seconds and returns 6 seconds after a cleanse. Waves repeat every 44 seconds, Flood every 28 and the tank hit every 18. In tank practice, moving outside the gold melee ring triggers Swell every quarter second. Other roles have a simulated tank. The 300-second enrage is modeled as lethal damage. Raid support alone falls 70,000 damage short at the deadline. Spend time attacking the boss while empowered.
