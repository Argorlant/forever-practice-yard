# Onyxia in WoW Forever, from Warcraft Logs

`src/encounters/onyxia.ts` takes its timers and its damage from these logs.

## Source

- **Boss sample:** 13 forty-player kills of Onyxia (zone 3001, encounter 251084) on forever.warcraftlogs.com, from December 9 and 10, 2026.
  - Nine were taken from the speed rankings, one in every six.
  - Four are recent, slower kills. Altogether they run from 414 s to 1022 s.
- **Raid sample:** 20 first kills, picked at random.
  - **Why a second sample:** speed-ranked kills are the fastest raids, and later kills are played to top the meters. Neither shows how a raid plays its first kill, which is what a player practices for. The fastest kills skipped the Lair Guards altogether.
  - **The pool:** 950 Onyxia logs from the raid's first 28 hours (December 9, 21:45 UTC, to December 11, 02:05 UTC).
    - That pool holds 342 distinct first kills. A first kill is the first in its log, or in its guild's history. A raid logged by several people counts once.
    - 236 of those kills came after at least one wipe. The 20 are drawn from these 236.
  - **What it matched:** the 20 match the boss sample on her timers and her hits.
  - **What it alone gives:** the raid's pace (phase lengths, how long adds live) and where each spec's damage goes.
- **Access:** Warcraft Logs' official API, with the owner's own client.
  - `node tools/wcl.mjs fight <report> <fight>` saves each kill to `downloads/wcl/fights/`, which git ignores because raw logs carry player names. The first kills are also in `downloads/wcl/first-kills/`.
  - `node tools/wcl_onyxia_stats.mjs <folder>` sums them up.
- **Notation:** numbers are medians, with the 10th to 90th percentiles in brackets. "Others" means raiders who were not tanking her.
- **Damage:** damage is what raiders took, after their armor and resistances. "Raw" is before mitigation.

Phases are set by her health, read from her casts. Phase two starts at 65 % and phase three at 40 %.

Forever's Onyxia is the Wrath-era fight at level 60, not Classic's. It adds Onyxian Lair Guards, Lava Eruption with the fears, Knock Away and a Deep Breath called "Breath".

## The fight

| | Logs |
|---|---|
| Health | 6,044,247. Whelps have 33,044 to 34,399 and Lair Guards 472,079. |
| Whole fight, first kills | 713 s [553, 946], over the 236 first kills after wipes |
| Phase one, first kills | 144 s [118, 152] (boss sample: 124 s) |
| Phase two, first kills | 286 s [216, 400] (boss sample: 217 s) |
| Phase three, first kills | 260 s [215, 379] (boss sample: 210 s) |
| Her melee on the tank | every 2.1 s; raw 8,166 [7,841, 9,310] |

## After the December hotfixes

Blizzard cut the raids' health and hits after these samples were taken. The yard now uses a third sample for what changed:
**20 first kills of December 19 to 22**, drawn the same way (seed 20261222, from 93 distinct first kills after a wipe in
300 logs, skipping guilds that had killed her before). All 20 have the health below. The three samples agree on her
timers, so those stay with the larger ones.

| | December 9 to 11 | December 19 to 22 |
|---|---|---|
| Health | 6,044,247 | **3,989,203** |
| Whelps, Lair Guards | 33,044 to 34,399, 472,079 | **23,131 to 24,079, 330,455** |
| Phases | 144, 286 and 260 s | **110 [93, 128], 190 [153, 240] and 173 s [121, 226]** |
| Her melee, raw | 8,226 [7,835, 9,466] | **5,868 [5,579, 7,105]** |
| Cleave on the tank | 2,878, raw 8,566 | **2,158 [1,802, 2,716], raw 6,271**. Others 4,409 [2,575, 5,254] |
| Knock Away on the tank | 2,760, raw 8,353 | **2,065 [1,731, 2,602], raw 5,917** |
| A guard's swing, raw | 2,752 on tanks | **2,255**. Lands for 687 [561, 839] on tanks, 721 [575, 944] on others |
| A guard's life | 102 s | **78 s [51, 104]** |
| A whelp's life | 44 s | **36 s [16, 84]** |
| First big wave after 40 % | 68 s [11, 154] | **40 s [10, 77]**: the same clock, over a shorter phase two |
| Fireball, Flame Breath, Deep Breath, Wing Buffet, Tail Sweep, Lava, Blast Nova, Ignite, whelp bites | | the same |

Eleven of the 20 had a Deep Breath in phase two, where 19 of 20 did before: it is shorter now. The yard still has one always.

Sections below keep the first two samples' numbers.

## Phase one

Her ground abilities stop at 65 %, within about 3 s.

| Ability | First | Every | Cast | Hits |
|---|---|---|---|---|
| Cleave | 6.1 s [3.8, 6.6] | 8.1 s [7.1, 11.1] | instant | tank 2,862 [2,411, 3,377], others 5,169 [3,552, 6,029] |
| Flame Breath | 18.6 s [15.4, 22.6] | 17.4 s [14.5, 21.9] | 2 s | tank 5,952 [5,209, 6,686], others 5,971 [4,008, 6,569] |
| Tail Sweep | 19.4 s [17, 20.6] | 18.3 s [16.9, 20.7] | instant | others 629 [489, 782] |
| Wing Buffet | 18 s [14, 20.4] | 24.3 s [18.2, 30.4] | 1 s | tank 1,443 [1,135, 1,872], others 3,416 [1,558, 3,659] |

## Phase two

### Fireballs

- **Timing:** the first one ends 28.5 s [27.7, 31.2] after 65 %. After that she casts them back to back: a 3 s cast, one every 3.0 s.
- **Per spot:** 6 [3, 10] from each spot. From the last fireball at one spot to the next fireball at a new spot takes 9.1 s [7.9, 13.5].
- **Spots:** 7 distinct hover spots per kill [3, 8].
- **Travel:** 0.7 s [0.5, 1.3] from the cast's end to the hit.
- **Damage:** others 3,354 [3,191, 3,559], tank 3,058.
- **Splash:** 2 players hit per fireball [1, 6]. The farthest splash lands about 8 yards from the first hit.

### Deep Breath ("Breath")

- **How rare:** about one move in eight: 40 Breaths in 304 moves over all 33 kills.
  - In the boss sample, 9 of the 13 kills had none.
  - 19 of the 20 first kills had at least one in phase two, because their phase two lasts longer.
- **Cast:** 5 s.
- **Hits:** each player is hit once, within 2.5 s of the cast: 4,822 [4,264, 5,841], raw 6,697.
- **Heated Ground:** cast 1.1 s after each Breath. It hurt no one.

### Whelps

- **First wave:** 11 or 12 whelps in every kill, 15 s [13, 19] after 65 %.
- **Later waves:** a big wave roughly every 107 s [96, 128], of 5 to 23 whelps, plus a few strays.
- **Per kill:** 58 whelps [32, 80] in first kills (boss sample: 43).
- **Life:** each lives 44 s [18, 89] from first to last hit in first kills (boss sample: 39 s).
- **Bite:** every 2.1 s. Others take 194 [101, 412], tanks 166 [93, 222]; raw 529.

### Onyxian Lair Guards

- **When:** two, 33.5 s [30.7, 39] after 65 %.
  - They came in all 20 first kills, though a few kills logged only one.
  - Only 9 of the 13 boss-sample kills had them; the fastest kills had none.
- **Life:** the raid kills one in 102 s [56, 199] in first kills (boss sample: 83 s).
- **Ignite Weapon:** right away, then every 23.1 s [22.3, 28].
- **Blast Nova:** first about 22 s after the guard comes, then every 41.3 s [35.2, 46.1].
  - 5 s cast, almost never interrupted (37 of 39 went off).
  - Hits about 3 players: others 2,824 [2,471, 3,177], raw 3,530.
- **Melee:** raw 2,697 on its tank.

## Phase three

The first ground ability comes 11.7 s [7.3, 28.4] after 40 %.

| Ability | First after 40 % | Every | Cast | Hits |
|---|---|---|---|---|
| Bellowing Roar | 11.7 s [7.3, 28.4] | 19.5 s [14.6, 37.6] | 1.5 s | fears about 24 of 40 for up to 4 s |
| Flame Breath | 30.6 s [18.5, 58.5] | 19.4 s [12.1, 37.6] | 2 s | as in phase one |
| Cleave | 21.9 s [14.8, 44.6] | 14.6 s [8.6, 32.4] | instant | as in phase one |
| Tail Sweep | 46.3 s [28.6, 54] | 21.8 s [12.2, 40.1] | instant | as in phase one |
| Knock Away | 37.1 s [25, 67.5] | 31.2 s [21.5, 51] | instant | tank 2,747 [2,323, 3,106], raw 8,198 |

**Lava Eruption** only comes in phase three, 0.8 s [0.5, 1.0] after each roar, while everyone flees.
- Each burst is over within 0.8 s and hits about 4 players.
- Others take 3,024 [2,268, 3,402] (raw 3,780 fire); tanks 2,382.

**Whelps** come back about 60 s [47, 73] after 40 %, in waves of 6 to 31.

## Raiders' health

Each player's maximum health comes from their casts in the first 30 s of 8 kills. Raid buffs and raid gear are included.

| Class | Not tanking | Tanking her |
|---|---|---|
| Druid | 5,868 | 12,653 |
| Hunter | 5,883 | |
| Mage | 5,020 | |
| Paladin | 6,516 | 10,306 |
| Priest | 5,277 | |
| Rogue | 6,203 | |
| Shaman | 5,995 | |
| Warlock | 6,244 | |
| Warrior | 7,734 | 10,709 |

The yard's sheets have neither raid buffs nor raid gear. In the fight you get your class's number, or your own health if it is higher.

## When she lifts off

At 65 % she stops her ground abilities but stays in reach. Her first fireball's cast starts 28.9 s [27.4, 29.9] after 65 % in the first kills.

The raid's melee swings on her after 65 % (white swings, ability 1), in the 20 first kills:
- **90 % of them land** within 16.5 s [14.4, 18.2].
- **The last one lands** around 20 s. In a few kills a lone swing comes later.
- **Per 5 s:** they keep their full rate for 15 s, fall off between 15 and 20 s, and stop.

The yard has her stand those 16.5 s, then fly 9 s to her first spot. The flight time is ours.

## Where each spec's damage goes, in first kills

Each spec's share of its damage on Onyxia, whelps and Lair Guards, over the 20 first kills. Pure healers are left out.

- **Phase one:** nearly everyone is on Onyxia, at 86–100 %. Protection Paladins are the exception, with 76 %.
- **Phase two's first 25 s:** most damage is still on her, because she has not yet started her fireballs (the first ends about 29 s after 65 %). Tanks and some melee turn to the first whelp wave.

The rest of phase two and phase three:

| Spec | Players | Phase two: Onyxia | Whelps | Guards | Phase three: Onyxia | Whelps |
|---|---|---|---|---|---|---|
| Affliction Warlock | 67 | 80 % | 8 % | 12 % | 86 % | 14 % |
| Demonology Warlock | 8 | 80 % | 12 % | 8 % | 53 % | 47 % |
| Shadow Priest | 33 | 73 % | 10 % | 18 % | 97 % | 3 % |
| Elemental Shaman | 10 | 71 % | 19 % | 10 % | 82 % | 18 % |
| Arcane Mage | 48 | 70 % | 18 % | 12 % | 71 % | 29 % |
| Marksmanship Hunter | 58 | 67 % | 16 % | 17 % | 86 % | 14 % |
| Balance Druid | 20 | 58 % | 27 % | 15 % | 78 % | 22 % |
| Fire Mage | 8 | 58 % | 12 % | 30 % | 75 % | 25 % |
| Frost Mage | 22 | 54 % | 28 % | 18 % | 79 % | 21 % |
| Beast Mastery Hunter | 24 | 50 % | 19 % | 31 % | 94 % | 6 % |
| Survival Hunter | 11 | 22 % | 49 % | 28 % | 71 % | 29 % |
| Subtlety Rogue | 24 | 14 % | 33 % | 53 % | 92 % | 8 % |
| Enhancement Shaman | 46 | 13 % | 42 % | 45 % | 73 % | 27 % |
| Assassination Rogue | 14 | 12 % | 39 % | 49 % | 93 % | 7 % |
| Feral Druid | 33 | 9 % | 43 % | 48 % | 80 % | 20 % |
| Retribution Paladin | 37 | 8 % | 48 % | 43 % | 67 % | 32 % |
| Combat Rogue | 30 | 7 % | 41 % | 52 % | 81 % | 19 % |
| Arms Warrior | 8 | 6 % | 59 % | 34 % | 77 % | 23 % |
| Fury Warrior | 58 | 5 % | 54 % | 41 % | 74 % | 26 % |
| Protection Warrior | 28 | 4 % | 60 % | 36 % | 80 % | 20 % |
| Protection Paladin | 26 | 3 % | 80 % | 17 % | 37 % | 63 % |
| Guardian Druid | 6 | 16 % | 27 % | 57 % | 84 % | 16 % |

## What the yard takes and what it adds

- **Taken from the logs:** the timers, cast times, damage, health (hers, her adds' and yours) and the raid's pace (each phase's health over its median length in first kills).
- **Its own:**
  - Cones and reaches.
  - The room and its cracks.
  - Which whelps get loose and come at you (two or three a wave), at a real whelp's health.
  - Ignite Weapon burning the guard's tank on its next two swings.
  - How often a fireball is at you: 12 %, where in the raid it is one in forty.
  - Blast Nova's reach: 10 m.
  - Your job by spec (`src/encounters/onyxia-jobs.ts`), drawn from the table above. Of the raid's help, only the numbers are the logs': the guard dies in about 78 s and the whelps the whelp tanks hold in about 36 s. That a loose whelp reaching you dies in about 5 s is ours.
- **Changed for practice:**
  - The Lair Guards always come. They did in the first kills, but not in the fastest ones.
  - At least one Deep Breath in each phase two. 19 of the 20 first kills had one.
