# Umbrinoth · 15 ranked kills

See [method and sample selection](deeps.md). Run `node tools/wcl_deeps_stats.mjs umbrinoth`. These are all the kills
ranked on Warcraft Logs on 18 December, one per guild, and a wipe before was not required.

The [encounter notes](https://umbralmarket.com/forever/guides/barrow-deeps/umbrinoth) and
[Icy Veins](https://www.icy-veins.com/wow-forever/umbrinoth-boss-guide/) describe the optional ninth boss, the 10 yd
front, both marks and the portals. The menu gives immediate access, and so does a win against Sonya. The entrance is
skipped. `?drill=umbrinoth&practice=` takes `doom`, `chaos`, `wave` or `focus`.

## What the logs changed

**Most raids share every slash.** Ten of the fifteen put nearly everyone in front each time. One used two teams of five
or six, one left it to two tanks, and three let the tank take a third to a half of them alone. A slash does 10,047
[10,040, 10,048] before mitigation, split among those hit, so more people only makes it smaller. The original drill had
two teams. They stay as a choice.

**Nobody dodges Rain of Chaos.** All ten players took all twelve ticks in every one of the 225 rains. The original drill
drew a circle to run out of. Now it lands on you and asks for a defensive.

**Doom goes to the tank.** 85 of its 152 hits were on whoever was tanking, against 10 of 61 Chaos marks.

| Item | Before | Now and evidence |
| --- | --- | --- |
| HP and pace | 2,260,000 at 4,250/s | 2,257,202. Portals at 89 [84.9, 91.6], 197.5 [186.1, 203.4], 299.6 [294.1, 319] and 396.2 [389.6, 428.4] s, kill 495.4 [470.9, 514.8] s. A pace for each fifth of his health |
| Slash | 10 then +19.8, 1,687, half again within 20 s | The nth cast's median, 12.1 to 502.8. 1,116 [1,004, 1,675] with nine in front. The amount does not grow |
| Marks | 10 then +40, Doom or Chaos | 15.6 [15.4, 16], 56.1, 100.8 to 480.6, both at once on two players |
| Doom | no damage when cleared | Dispelled 2.8 [1.3, 5.4] s in, and that hits for 1,817 [1,419, 2,221] |
| Chaos fire | 625 each second | 228 [171, 276] each second |
| Rain | 422 a tick in a 6 m circle every 30 | 334 [278, 418] twice a second for 6 s, from 30.8 [30.6, 32], +31.6 |
| Imps | 4 with 5,250, blink from 8 s | 12 with 21,525. 10 [0, 12] explosions a kill, 56.7 [37.8, 89.2] s after their portal, 2,178 [1,728, 2,583] |
| Fel Blast | 234, half of them on you | 171 [83, 218], each imp every 2.5 s, over seven or eight players |
| Felguard | 24,000, 310 or 650 every 3 s and a heal | 75,499. Raids kept him off everyone: 27 blows in 15 kills, 2,784 on tanks |
| Felhunters | 4 with 5,600, 105 | 4 with 33,283, 32 a bite |
| Hellfire | 1,718 | 1,595, nine hits in all |
| Last fifth | Cave In 20 s in | 28.2 [21, 31.9] s in. Swings from 2 to 1.7 s |
| Raw melee | 1,420 | 4,874 |

Raids left 8 [7, 11] Infernals a kill for 12 Chaos marks. The logs do not say why the others left none.

## Ours

- The tank carries every Doom and the raid steps away from him. Others are marked every second time, Doom and Chaos in
  turn. The two mark drills give you theirs every time. A slash you miss while carrying a mark does not count.
- Another raider's Infernal lands ten seconds after each Chaos. Every other one lands by the group, which moves. The
  logs moved him four or five times a kill.
- The healer waits until you are 3 yd from the others to dispel Doom, and after 10 s it kills you (guide).
- The raid starts on a wave after 10 s and clears it in 105 (imps), 56 (Felguard) or 75 s (Felhunters), near the adds'
  logged lives of 60, 56 and 73 s from the first hit. That cleave comes on top of the boss's pace.
- Every other imp blinks to you. The Felguard strikes a tank every 25 s.
- Berserk at 8:30 comes from the guide. No kill ran past 521.4 s and it never shows as a cast.
- Specs with under a tenth of their damage on adds stay on him (Subtlety). Heal 950 (tank 2,700) every 1.5 s, 200 in fire.
