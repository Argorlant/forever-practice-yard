# Umbrinoth · optional raid drill

[Encounter notes based on public kill reports](https://umbralmarket.com/forever/guides/barrow-deeps/umbrinoth) describe the optional encounter after Sonya, the front split, marks, portal order and final burn. [Icy Veins](https://www.icy-veins.com/wow-forever/umbrinoth-boss-guide/) also identifies this as the ninth encounter. The simulator provides immediate access from the menu and a shortcut after a Sonya win. It skips the resurrection and entrance sequence.

## How to practice

Select a job, then start with an attack or PULL 10. Both DPS assignments rotate through the front cone. Gold means share the hit. Red means move out of the front. The tank shares each hit. The marker represents the group. Damage from nearby allies is simulated. Under Marks of the Legion, leave the blue allies. Keep walking during Chaos and stay out of Hellfire. Tab or click to switch to adds. At 20% save the remaining damage for the boss. The review counts correct slash turns, safe marks, rain hits, time in fire and portal kills.

The query parameter practice accepts doom, chaos, wave and focus for immediate entry into the two marks, the first portal and the last 20%. Reset repeats the current setup.

## Solo assumptions

The existing engine handles ability costs, movement, damage and armor. Original furnace and shard constructs are built by src/scene/forge.ts. The state machine is in src/encounters/umbrinoth.ts. Timing and raid damage are estimates for the exercise. There are no log or model downloads.

- The boss has 2.26 million health. The normal Berserk clock is 510 seconds plus a ten-second failure window. Portal and final-phase starts use 410 and 100 seconds. Background raid damage is 4,250 per second, or 4,450 for tanks. Until 20% the raid redirects 520 per second to the first remaining add.
- The front hit checks a ten-yard sector. Hits within 20 seconds increase the next hit by half. Missing a required share carries a personal penalty. Rain locks onto a spot three seconds early and checks twelve half-second ticks.
- Instead of selecting two other players, the drill alternates the two marks on the trainee. A simulated healer dispels Doom after one second outside three yards of the blue group. Chaos drops ten patches, each with half a second to leave before damage. The resulting Infernal stays for 55 seconds. The group moves if the marker is covered. Tanks lead the move.
- Portals at 80%, 60% and 40% release four imps, one guard and four hounds respectively. All three groups appear at 20%. Imp attacks are split between the trainee and allies. Guard hits restore health. The exercise does not require a specific class stun.
- The final phase adds attack speed, a four-second warning and a two-second Cave In stun. A victory ends on boss death. Post-kill effects and quest items are outside the exercise.

## Validation

The engine checks inject positions and damage independently of rotation to exercise both damage assignments and tank. They also cover early entry, Doom death, fire expiry, twelve rain ticks, portal thresholds, target cleanup, stun release, Berserk and reset. Browser checks exercise the optional button, keyboard targeting, retries, encounter changes and direct entry.
