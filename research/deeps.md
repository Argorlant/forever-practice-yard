# Barrow Deeps practice notes

Two solo movement drills, designed around the level-60 raid guides. The models are original geometric training constructs. The encounter engine has no dependency on the models or renderer. This change leaves the existing Onyxia and Khalith fights as they were in c691bd2.

## Chillhowl

[Method, Dec 10](https://www.method.gg/wow-forever/raids/the-barrow-deeps/chillhowl) describes a ten-second pull, a storm extending roughly 35 yards, a 20-yard impact and five-yard separation for the smaller hits. The drill uses 0.9144 m/yard. Overlapping a blue ally ring during the eruption adds splash damage. Tosses lock onto your position at the start of the warning to give a consistent solo dodge window. The storm pulls inward at 2.25 m/s. Move sideways or turn and run out before the red field resolves. Ice stays on the floor.

The training cycle is 48 s. Rime Slam at 4, 12, 21 and 29 s alternates after two hits per tank, with 2% additional damage per stack. Snowballs land at 8 and 25 s, spikes at 17 s, and Squall runs from 31 to 41 s. Smash practice skips straight to the first Squall and continues normally. The boss moves to the next of six rim positions after each smash.

## Amethrax

[Method, Dec 11](https://www.method.gg/wow-forever/raids/the-barrow-deeps/amethrax) describes the cast sequence, knockback, rotating tanks and the 15 s wound. [Mobalytics, Dec 15](https://mobalytics.gg/wow-forever/raids/amethrax-boss-guide) gives 50% extra breaker damage per stack. The drill uses a 90 degree cone reaching 12 yards. The gold marker shows the position for the assigned tank. Stand on the wall side for your turn, then move behind. Tank one takes breakers 1 and 3. Tank two takes 2. The training partner swaps automatically. No manual taunt or threat reset is simulated.

The training cycle is 54 s. Pulses at 5 and 12 s have five additional ticks each. Attunement at 17 s and Expulsion at 49 s create lasting eight-yard hazards. The construct travels clockwise along twelve rim positions. Breaker casts connect at 26, 35 and 44 s. Breaker practice starts inside the first frontal with 2.5 s to get clear.

## Scope and calibration

Local first-kill samples for these two encounters were unavailable. The clock, targeting frequency, damage, health, boss path, geometry, knockback, recovery and support are exercise settings. Each session has a simulated 3,300 raid DPS plus the player's damage. At 792,000 / 891,000 HP this yields about four or four and a half minutes without player damage. The assistant healer restores up to 22% every 1.6 seconds. Ally markers stand in for nearby raiders. Death brings up the review, including the finishing hit, failed positioning checks and seconds spent in hazards.

Use the role menu for targeted practice. The camera pulls back during each drill and restores the previous zoom when leaving. For a different visual, replace the Sentinel in src/deeps-view.ts. Leave src/encounters/deeps.ts responsible for hit detection, rotations, timing and health. Tests run through tools/engine_check.ts.
