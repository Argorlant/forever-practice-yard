# Vord'anaar Prison · first kills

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

## Del'lynar Songwood

[Encounter reference](https://umbralmarket.com/forever/guides/barrow-deeps/dellynar-songwood)

Two teams alternate. Intercept the moving orb in gold on the assigned turn. On the other team's turn, stay out of its path. The remaining soakers are simulated. They remove two of four charges on your turn and three on theirs. A failed intercept leaves two charges for the explosion. A second personal hit within 30 seconds is six times as strong. The tank role also has to hold the endpoint. The simulated second tank takes the next orb.

Four invulnerable images pulse in the blue rings. A purple rune requires five yards of separation. Teleport locations are deterministic. A four-second warning precedes impact and a six-second ground hazard. At 10% the exercise stops movement and casts for 12 seconds, then ends in victory. Orb practice advances the first pair of orbs.

## Sonya Darkhallow

[Encounter reference](https://umbralmarket.com/forever/guides/barrow-deeps/sonya-darkhallow)

Move out of the knife circle and bait the three barrage pools near the perimeter. The two pillars physically block the beams. Gold indicates cover. The line of sight check uses the actual segment between each emitter and the player. Tanks also receive a knockback, slow, armor penalty and periodic wound. The solo model omits the trap, random targets and manual tank swaps.

At 20% the boss takes 1% damage. Switch to the Avatar and get within five metres to share the incoming volleys. The gold cover point nearest the Avatar lets a melee player handle both mechanics. With simulated raid support, the 60-second practice deadline requires about 297 personal DPS on the Avatar, or 157 as the designated tank. After the shield falls, finish the original target. Raven practice starts with a short positioning window. Avatar practice skips to the target switch.

## Checks

The engine suite exercises shared health, the charm threshold, pool exposure, rotating orb assignments, Time Stop and recovery, both cover points, beam deaths, shield removal and tank displacement. The scripted runs choose positions directly and supply damage each step. They test the encounter rules independently of any particular rotation. Browser checks cover direct links, the target order, reset, review and switching encounters.
