# Forever Rotations

Rotation and raid boss practice in the browser for **World of Warcraft: Forever**. You stand next to a
training dummy, or in front of a boss of Onyxia's Lair, Barrow Deeps or Hyjal Summit with a simulated raid, and play your class with real keybinds: energy, combo points, the global
cooldown, positional requirements, procs and auras follow the game rules, and a rotation panel
counts your hits and crits and reviews your habits. There is no DPS meter on purpose: until anyone has
played Forever at level 60, a DPS number would only mislead. It works with keyboard and mouse or on a phone.

**Play it online:** https://argorlant.github.io/forever-practice-yard/

Builds, gear and priority lists follow [WoWSims Forever](https://www.wowsims.com/forever/) as of 2 November 2026 (commit
`bac92db`; `npm run gear` works out the sheets, listed with their items in
[`research/wowsims_gear.md`](research/wowsims_gear.md); some numbers still come from the older sims): spells at the last trainer rank (the Ahn'Qiraj books need raids, which open on
9 December), raid buffs too; a boss without resistances resists no spell partly; the Mage's Frost tree without Piercing
Ice; Human Ruthless at 1 % and no Orc Savage in the race sheets. The live hotfix of October 30 rebuilt the Druid, Mage
and Paladin trees (and moved or renamed a Hunter and a Priest talent); the site's trees and their tooltips were read then
from Wowhead's WoW Forever calculator (`tools/wowhead_trees.mjs`, data in `research/wowhead/`), and they match WoWSims
Forever's talent order. The hotfixes of early November changed the Warrior, Shaman and Rogue trees again; those follow WoWSims
Forever (`tools/wowsims_trees.mjs`), with its numbers and rotations for Warrior, Shaman, Hunter, Rogue and Warlock, and
Druid's new numbers, its attack power scaling and the bear's threat (WoWSims at `0bc8bf0`, with its measurements from Forever combat logs). The Balance tree follows hotfix push 114344 of 25 November (Starlight Wrath, Moon and Stars, Dreamstate; Moonfury went into Moonkin Form). The class tuning of December follows WoWSims at `c366002`: the Warrior's (December 15 to 18: Mortal Strike at 150 %, Spearing Strike free and giving 15 rage, Enrage at 25 % after a critical strike, Iron Will in 3 points) with its Fury and Arms rotations and talents, and the Mage's damage (December 22). Gear and the other classes stay at `0bc8bf0`. Builds marked **community** have no equivalent there: they come from older sims, re-spent where the
trees changed, and stay for whoever practises them.
> **Speculative, built on the sims.** The talents,
> builds, rotations and numbers here follow the community sims ([WoWSims Forever](https://www.wowsims.com/forever/), our main source; the
> builds marked community and some older numbers come from [foreversim](https://github.com/laurencestokes/foreversim) and gunba's retired
> [wow-forever-sim](https://github.com/gunba/wow-forever-sim)) and our own reading of the beta, so they
> may not match the live game, and classes can still change as players reach level 60. Use it as a practice tool: learn a rotation's rhythm and get a feel for how a class might play at max
> level. That's why it shows no DPS: the damage in the floating combat text is only a rough guide. Spotted something wrong? Feedback is very welcome in the
> [issues](https://github.com/Argorlant/forever-practice-yard/issues).

The first class is the **Combat Rogue**, with WoW Forever's numbers and rules: smooth energy
regeneration (10 per second), the attack table measured on the beta, bleeds and poisons that
can crit, the Forever talent build (Hack and Slash, Flawless Execution) and Forever's ability
values. Every number and its source is in [`research/rogue_forever.md`](research/rogue_forever.md);
values marked provisional there are still unconfirmed for Forever.

Pick a talent build from the WoW Forever sims in Settings: Combat Sinister Strike,
Combat Backstab, Mutilate (Assassination and Combat), Subtlety Death Mark and Subtlety Backstab from WoWSims Forever, and older community builds.
Each build brings its talents, weapons, action bar and the sims' priority list for the "next
ability" glow (the rotation helper: the Helper button turns it off to play from memory). Raid options: keep Expose Armor up (when no warrior applies Sunder Armor) and
whether to use Thistle Tea.

The **Warrior** follows Forever's normalized rage: each landed white swing gives a fixed amount
from the weapon's speed (3.46 per second of speed one-handed, 4.5 two-handed, half off hand,
doubled on a crit; nothing for misses, dodges, parries or Heroic Strike swings). Builds: Fury dual
wield (also keeping Sunder Armor up), Arms two-hander, two-hand Bloodthirst and two Protection
builds. Stances, Heroic Strike and Cleave on the next swing, Slam's cast, Overpower and Revenge
windows, Execute below 20 % health, Flurry, Deep Wounds, Unbridled Wrath, Weaponmaster and the rest
are in. Sources in [`research/warrior_forever.md`](research/warrior_forever.md).

For **Protection** the dummy hits back (Settings → "The dummy attacks you"): it turns to face you
and rolls miss, dodge, parry, block, crit and crushing blows against your tank sheet, like the sims'
level 63 boss. Its hits give rage (the rule wowsims/forever fitted to Forever logs: 2.5 x (1 - 40 %) x the hit before
armor and blocks / 243.6 for a level 63 attacker), blocks and dodges open Revenge, and Shield Block works.
Your health is locked by default; unlock it to practice Shield Wall
and Last Stand. To practice Execute, start the dummy at 15 % health and lock it.

The **Druid** comes as three specs (sources in [`research/druid_forever.md`](research/druid_forever.md)):

- **Feral Cat** (`?class=druid-cat`): smooth energy, combo points and a 1.0 s GCD. Shifting Power is
  Forever's powershift: +40 energy for mana, without leaving Cat Form. Mana is a second bar, with
  options for the pool, its regeneration, Wolfshead Helm, Howling Idol and a lock. Omen of Clarity
  is baseline (2 procs per minute, 10 s cooldown). Blood Frenzy and Predatory Discipline (Ferocious Bite
  keeps the extra energy) are in, plus the Prowl → Ravage/Pounce opener and Rip and Rake ticks that can crit.
  Berserk and Improved Shifting Power are gone since Oct 30; Shifting Power has an 8 s cooldown.
- **Feral Bear** (`?class=druid-bear`): treated like Protection, so the dummy attacks you.
  Normalized rage (11.25 per landed swing, 22.5 on a crit), rage from hits taken, Natural Reaction
  on dodges, Lacerate stacks (a Feral talent since Oct 30), Primal Bite, Maul on the next swing, Enrage, Frenzied Regeneration,
  Barkskin, threat x1.5 and a Mighty Rage Potion.
- **Balance** (`?class=druid-balance`): the Wrath → Starfire → Starfire loop. Eclipse charges make
  Starfire faster; Nature's Grace gives haste on spell crits. Moonfire and Insect Swarm ticks can
  crit. Spells show visible projectiles. Mana follows the five-second rule (Spirit, Reflection, MP5,
  Innervate) and runs out, as it does in Forever. Judgement of Wisdom, Blessing of Wisdom and Mana
  Spring Totem are on by default; when Starfire is out of reach, the hint falls back to Wrath. The fight opens with
  two Wraths for Eclipse, and a Revelation charge goes on Starfire.

The **Paladin** comes as three specs (sources in [`research/paladin_forever.md`](research/paladin_forever.md)).
In WoW Forever, Judgement is off the global cooldown and keeps the seal; damage Judgements, seal procs and the new
baseline Holy Strike roll on the melee table:

- **Retribution** (`?class=paladin-ret`): a slow two-hander with Seal of Command (7 procs per minute, 1 s cooldown)
  and Seal of Righteousness. Since Oct 30 Unsealed Wrath replaces Twist of Light: each landed swing stores a copy
  of your seal (up to 3), and the first swing with another seal releases them, so the hint swings three times with
  Command and once with Righteousness. Vengeance and Vindication are in, and the review counts the released seals.
- **Protection** (`?class=paladin-prot`): the dummy attacks you. Righteous Fury (Holy threat x1.9), Holy Shield
  (+30 % block, 4 charges, Holy damage per block), Redoubt, Reckoning (up to 4 charges your next swing fires),
  Shield Specialization mana on blocks, Shieldsworn (Holy Strike every 6 s, triggering Holy Shield and Shield
  Specialization), Templar's Bulwark (an absorb shield) and Swift Judgement, a second Judgement since Oct 30.
- **Shockadin** (`?class=paladin-shock`): a melee paladin with Holy Shock on a 10 s cooldown, Divine Favor and
  Divine Precision: WoWSims Forever's 23/0/28 list. Light's Vigil only works on allies since Oct 30, so our Vigil builds are gone.

Exorcism needs an Undead or Demon dummy (Settings → Options); Hammer of Wrath works below 20 % health.

The **Hunter** comes as three specs (sources in [`research/hunter_forever.md`](research/hunter_forever.md)). Auto
Shot fires every weapon swing, divided by ranged haste (quiver, Quick Shots, Rapid Fire). Each shot has a 0.5 s windup in
which you must stand still; the HUD bar turns red during it. Ranged attacks work from 8 to 35 yards, and closer is the dead zone.
By default Auto Shot keeps firing while you cast (Forever's intent); Settings has the Classic rule, where a cast clips the shot:

The hunter carries a bow, gun or crossbow (Settings → Character → Ranged weapon): slung on the back, it comes out to aim and
fire while Auto Shot is on or a shot is cast, and the melee weapon is put away.

- **Marksmanship** (`?class=hunter-mm`): WoWSims Forever's petless Lone Wolf build (+20% damage), Aimed Shot (baseline, 2 s
  cast), Sniper Shot, Arcane Shot and Serpent Sting with ranged AP scaling, Mortal Shots. You start 12 yards back.
- **Beast Mastery** (`?class=hunter-bm`): a cat pet with its own swing timer and Focus (Bite on cooldown, Claw with
  spare Focus), up to two hawks from Summon Hawk, Bestial Wrath, Intimidation and Frenzy.
- **Survival** (`?class=hunter-sv`): a melee spec in Forever. Dual wield, Aspect of the Beast, Raptor Strike, Strider
  Kick, Mongoose Bite opened by Expose Prey on your own Hunter's Mark, Lacerating Strikes and Immolation Trap.

**Melee weaving** works on every hunter build: Auto Shot and the
melee swing of your two-handed glaive run on separate timers, and the distance decides which one fires. It is really
ranged weaving: use your ranged cooldowns at range, step in, press what you can, step back out. Rings on the ground mark
melee range and Auto Shot's minimum range on all of them. The weaving helper in Settings (off by default, on in the weave builds) adds a cue above the bar that says when to step in, which melee attack to press
(Raptor Strike first, off the global cooldown, then Strider Kick, Mongoose Bite, Immolation Trap and Wing Clip) and when to step out; weaving drops Aimed Shot for Arcane
Shot and Multi-Shot at range. A
third setting picks what a melee swing does to Auto Shot: Classic keeps the two timers separate (the default, assumed until it can be checked in the live game), the Forever
beta restarted Auto Shot (reported as a bug), Wrath links them both ways. The review counts weaves, the Auto Shot time they cost and
the net damage. WoWSims Forever's SV Weave build, in Settings, shoots from
12 yards and steps to 5 while the next Auto Shot is more than 1.5 s away, with no pet (WoWSims dropped its MM and BM weave builds: Beast Mastery
deals more shooting from range). SV Weave carries a two-hander for this;
melee Survival prefers two weapons for its white swings.

The **Priest** comes as two damage specs (sources in [`research/priest_forever.md`](research/priest_forever.md)); pure healers are out of scope:

- **Shadow** (`?class=priest-shadow`): Shadowform (+10% Shadow damage, half-cost Shadow spells, 2.0x Shadow crits)
  and personal Shadow Weaving stacks (+2% of your Shadow damage, 5 stacks). Mind Flay is a channel with one hit
  roll, channelled in full (Improved Mind Flay makes each tick stronger). Also Shadow Word: Pain, Devouring Plague
  (baseline, 24 s),
  and Shadow Word: Death, which costs you 10% of your health on a dummy (the health bar shows it).
- **Smite (experimental)** (`?class=priest-smite`): Holy Fire and Shadow Word: Pain for Power in Light, Smite, Penance (a
  channel with a bolt at 0, 1 and 2 s), Mind Blast, Power Infusion and Inner Focus. Judgement of the Crusader is
  on by default.

The **Mage** comes as three specs, with the sims' hybrids as builds (sources in [`research/mage_forever.md`](research/mage_forever.md)):

- **Arcane** (`?class=mage-arcane`): Arcane Blast stacks (15% of your Intellect as spell damage each, 15 s from the
  first, +175% to its own cost), Arcane Wrath, Arcane Missiles on Missile Barrage and as the filler (each missile rolls
  its own hit and crit; since Oct 21 they proc neither Clearcasting nor Missile Barrage), Arcane Power and Presence of Mind.
- **Fire** (`?class=mage-fire`): Heating Up (direct crits and every Fire Blast make the next Pyroblast up to 1.5 s), rolling Ignite, Fire Power,
  personal Fire Vulnerability from Scorch, Fire Blast and Combustion; Scorch, Fireball or Frostfire Bolt as the filler.
- **Frost** (`?class=mage-frost`): Frostbolt, Fingers of Frost charges for Ice Lance x3 and Shatter, Winter's Chill
  stacks (from Frostbolt and Fingers of Frost Ice Lances) for Cone of Cold within 10 yards, Ice Barrier and Frigid Power
  (+3% Frost damage each), and Arcane Missiles and Arcane Blast for the Arcane-Frost build.

Mage Armor and Arcane Meditation keep Spirit regen while casting; Evocation, Mana Ruby and potions are on the bar.

The **Warlock** comes as three specs (sources in [`research/warlock_forever.md`](research/warlock_forever.md)). In WoW Forever
Agony and Doom are Banes (one per target, apart from your Curse), Bane of Doom hits for 1742 + 4x spell power after 60 sec,
and Curse of the Elements covers every magic school. Life Tap turns health into mana; your health bar is shown and raid
healers keep up with you (each second they heal 20% of the health you are missing, in Settings):

- **Affliction** (`?class=warlock-affliction`): Corruption with Nightfall (Shadow Trance: an instant Shadow Bolt), Siphon
  Life, Immolate, Pandemic crits at 2.0x and a personal Improved Shadow Bolt debuff. Wrack and Drain Life are on the bar.
- **Demonology** (`?class=warlock-demonology`): Demonic Pact keeps your Demonic Sacrifice buff while another demon fights
  at your side (summoning the sacrificed one again cancels it). Demonic Brand from Searing Pain, Soul Link, Master
  Demonologist and Soul Fire during Decimation. The Succubus runs to the dummy; the Imp stays by you and throws Firebolts
  (both drawn on the character model with horns, wings and a tail).
- **Destruction** (`?class=warlock-destruction`): Shadow and Flame (Conflagrate and Shadowburn keep a +10% buff up for
  each school and keep Immolate burning), Incinerate as the filler; the DS/Ruin builds sacrifice a demon (the Imp in the
  sims) and cast Shadow Bolt, with no demon left at your side.

In Settings, every warlock picks the demon at their side (Succubus or Imp) and, with Demonic Sacrifice, the demon to give
up: Imp (+15% Shadow), Succubus (+15% Fire), Voidwalker (2% mana every 4 sec) or Felhunter (3% health every 4 sec).

**Pets** (the hunter's beast, the warlock's demon) work as in WoW: they wait at your side, run to the dummy at running speed
and only hit once they are in reach (melee, or 30 yards for the Imp). The pet bar has Attack, Follow and Stay, and the pet
mode is in Settings: Assist (default: it joins in when you use an attack), Defensive (only on your order or when something
hits you, the Classic default) or Passive (only on your order).

The **Shaman** comes as two specs and an experiment (sources in [`research/shaman_forever.md`](research/shaman_forever.md)).
Totems sit in four element slots (a new one replaces the old; Searing Totem attacks, buff totems last 5 min, a 1.0 s
global cooldown), Earth, Flame and Frost Shock share one cooldown, and Clearcasting makes the next damage spell free:

- **Elemental** (`?class=shaman-elemental`): Lightning Bolt (2.0 s), Chain Lightning on cooldown above 40% mana,
  Call of Thunder's crit, Lightning Mastery (0.5 s faster Lightning Bolt, Chain Lightning off cooldown), Lightning Overload copies and 2.0x crits from Elemental Fury. Mana runs out, as in the
  sims; the Stormcaller hybrids are builds of this spec.
- **Enhancement** (`?class=shaman-enhancement`): one two-hander (no dual wield in Forever) with Windfury Weapon (two extra
  attacks; it turns a raid Windfury Totem off for you) or Flametongue, Stormstrike's personal charge for your next Lightning
  Bolt or Earth Shock, Maelstrom Weapon (5 stacks: an instant, free Lightning Bolt), Flurry, Fire Nova around your Searing
  Totem and Rage of the Farseer. Weapon Mastery (+10%, disputed) is an option, off by default.
- **Off-tank (experimental)** (`?class=shaman-tank`): Forever has no tank shaman; this is our 17/34/0 proposal with
  Rockbiter, Lightning Shield orbs, Stoneskin Totem and Stormstrike resets on dodge and parry, against the attacking dummy.

Totems stand where you dropped them (a carved post per element, with a flame, stones, wings or an orb on top); Searing
Totem's bolts and Fire Nova's ring start from your Fire totem.

Channeled spells are part of the engine: cost and GCD at the start, ticks over time, interrupted by moving and
clipped by the next spell.

**Raid buffs and debuffs** add what the rest of the raid brings, when it changes how a rotation
plays. Pick them on the welcome screen or later in Settings:

- Buffs: Windfury Totem (20 % on main-hand attacks for an extra attack with +246 AP, 1.5 s
  cooldown; cats and bears too), Battle Shout, Blessing of Might, Leader of the Pack (melee and ranged crit), Moonkin Aura (spell crit),
  Blessing of Wisdom and Mana Spring Totem (in Forever both factions get paladin and shaman buffs), and a Shadow Priest's
  Dark Inspiration (+15% Spirit, on by default for Mage).
- Dummy debuffs: Judgement of Wisdom (mana back on your hits and direct spells), Sunder Armor, Faerie Fire, Curse of Recklessness, Curse of the Elements (in Forever +10% to every magic school),
  Demoralizing Shout and Thunder Clap.
- Cats and Balance start with Judgement of Wisdom, Blessing of Wisdom and Mana Spring Totem on:
  their mana runs out, as in Forever, and these are what a raid gives them.
- Armor debuffs in the same slot do not stack (Sunder and Expose Armor share one); different slots
  add up.

The first screen picks the class (WoW's class icons) and then a build, grouped by spec, with its three talent trees drawn
like the game's talent frame (hover a talent for what it does). `?class=warrior` opens a class directly; Settings shows the
current build's trees and links back to the first screen. `npm run talents` rebuilds the tree layouts from gunba's retired sim
(`tools/talent_layout.mjs`); `node tools/wowhead_trees.mjs` then lays the Oct 30 trees from Wowhead over them, and
`node tools/wowsims_trees.mjs` lays the November trees over those, and `npm run icons` fetches their icons (icons marked
`cdn:` stay on the image server).

**Your own talents.** In Settings, *Edit talents* turns the build's talent frame into a calculator: left click adds a
point, right click (or *Remove* on a touch screen) takes one back, under the game's rules (51 points, five per row,
prerequisites at full rank). Your talents replace the build's, which keeps its gear, action bar and priority list; the
priority list reads your talents, and abilities a talent unlocks get a button. *Copy link* shares the class, build and
talents (`?class=…&build=…&talents=…`).

**Start menu.** Nothing heavy loads until you have chosen: first the class (`?menu=<class>` lists its races and builds), then what
to practice (`?menu=<spec>&build=<id>`): your rotation on the dummies, or a raid boss. *Continue* on the first screen goes
back to the last thing you played, and *‹ Menu* in the yard returns to the choice. A link such as `?boss=kathris` keeps the boss
while you choose the class. `src/encounters/catalog.ts` lists the raids for the menu, the yard and the raid pages.

**Talent planner.** `?planner=<class>` (the *Talent planner* button on the first screen, or *Planner* on a build) is a
talent calculator for every class with the same rules, and it keeps the order you spend points in: the leveling order lists
the level each point comes at (one a level from 10, 51 at 60), and taking a point back moves the later points that needed
it until they fit again. The tooltips give each rank's text, what a talent needs, and what WoW Forever changed in it
(★ marks the talents new in Forever); a panel lists the new talents the build takes and the Classic talents the trees no
longer have. Start from one of the sims' builds (its order is made up: main tree from the top, then the others) or compare
with one (the other build's rank shows on every talent where they differ). The link (`?planner=<class>&o=…`) holds the
order, one letter per point; *Practise as …* opens practice with the nearest of the sims' builds (its gear and action bar)
and your talents. The notes come from the research sheets: `node tools/talent_notes.mjs` rebuilds
`src/ui/talent-notes.json`.

**Action bars and keys.** Up to four rows of 8 buttons (2 to 4 shown, in Settings or the Spellbook). Rows 3 and 4 start with
the build's abilities that have no other button (Charge and Intercept for a warrior, and what the Helper may ask for), row 3 on Shift+1-8. The Spellbook lists
the class's whole book to drag onto a button, under Rotation, Racial and More spells; dragging a button off the bar clears it.
Your race decides your racials (from WoWSims Forever), and the combat ones take an empty button by themselves. More spells stay off the bar until you
drag them there: their damage, heals and shields are real, with the client's level 60 numbers, crowd control says Immune against
a dummy, and the rest only run their timers (the tooltip says which). An ability from a talent has a button only on a build with that talent.
The Keys button turns on key binding: hover a
button and press a key or turn the mouse wheel (Backspace clears it). The wheel binds like in WoW: up and down are two
keys, Shift, Ctrl and Alt combine with them, and a bound direction no longer zooms the camera. In Settings, × unbinds any key, movement included, and a key does one thing,
as in WoW: binding it somewhere unbinds it elsewhere (bind A and D to strafe and they stop turning). Holding both mouse
buttons runs forward. As in WoW, a press in the last 0.4 s of a cast or the global cooldown is queued and goes off the
moment it ends. On-next-swing attacks (Heroic Strike, Cleave, Maul, Raptor Strike) keep a gold frame with a light
running around it from the press until the swing lands, and the button flashes when it does; as in Forever, pressing
one again does not cancel it.

**Spell effects.** Spells and blows have their own look: fire, frost, shadow, arcane, holy and nature missiles
with trails and impacts that show the crit, Lightning Bolt as a real bolt, arrows and gun tracers, weapon trails
(claws for cats and bears), Thunder Clap, shouts, Whirlwind, Consecration on the ground, light gathering in your
hands while you cast, the Drain Life and Mind Flay streams, and the auras you wear (Lightning Shield's orbs, Holy
Shield, Shadowform). It is all particles (`src/scene/vfx.ts`) driven by the engine's events (`src/combat-vfx.ts`).

**Published models and your own models.** The online site loads the owner's exported characters (with race and sex
selection), forms, companions, training dummy, training area and Onyxia's lair automatically. Alliance races practice
in Stormwind's Command Center courtyard; Horde races practice in Orgrimmar's Valley of Honor. Changing race changes
the area with it. Each faction keeps its own saved dummy position. Onyxia's lair and dragons arrive the first time you go to her or open Settings. The scene waits for the rest of its WoW models, showing how much has arrived and using the site's own if nothing arrives for 20 seconds, before its first
frame, and the fallback mannequin is loaded only if the character model is unavailable or switched off. Shared animation buffers and textures
avoid repeating the same data for every equipment set; the original exports are unchanged. Settings → "Your own models"
can replace these with personal files: your character, the druid's Cat and Bear Forms, the training dummy, the training area itself and Onyxia's lair. Export them with
[wow.export](https://github.com/Kruithne/wow.export), which reads your own game files (open your WoW folder in it), as
GLB from the arrow next to its Export button:
- **Your character:** the Characters tab (Item Sets equips a whole tier set), with Export animations ticked.
- **Cat and Bear Form:** the Models tab, `creature/druidcat/druidcat.m2` and `creature/druidbear/druidbear.m2` (Tauren:
  `druidcattauren.m2`, `druidbeartauren.m2`).
- **Training dummy:** `creature/object/woodendummy.m2`; it plays its own wounds when hit, a bigger one on a crit.
- **Training area:** a zone or a building. For a zone, Shift+click map tiles in the Maps tab (Goldshire is Azeroth 31, 49)
  and Export OBJ, then press Load a map folder… and pick wow.export's export folder (your browser may call it an
  upload; nothing leaves your computer). The terrain, its trees and props and its buildings with their furniture are
  placed as wow.export's Blender importer places them, trees and props drawn as instances; a whole city such as
  Stormwind is left out (too big for a browser), and only the files the zone uses are kept. For a building, an arena or
  a raid room, export a WMO from the Models tab as GLB, such as `stranglegladiatorarena.wmo` (the Gurubashi Arena).
  You walk on the ground and the floors (stairs and ramps too); where a building has none, such as an arena pit that is
  the map's ground, the grass stands in. In a place with its own ground, walls, cliffs, big drops and the end of its
  floors stop you, and the camera stays on your side of a wall. Walk to a spot and press Put the dummy here to set the
  dummies there.
- **Onyxia's lair:** `world/wmo/dungeon/kl_onyxiaslair/kl_onyxiaslair.wmo`, drawn for the Onyxia fight only: the training area
  stays around the dummies. Without it, the fight happens in your training area.

WoW's animation names (wow.export's "Run (ID 5 variation 0)", Attack1H, SpellCastDirected, AttackBow…, or their
AnimationData numbers) are matched to what you do; abilities with an animation of their own use it (Claw, Rake, Rip,
Ravage, Pounce, Maul, Swipe, Bash, Whirlwind, Shield Bash, Kick, the shouts and roars). Attacks and casts play on the
upper body while you run, wow.export's helmets and shoulder pads (left at the feet in its glTF) go back on their
attachment bones, models are turned to face forward, and Turn 90° fixes any other export. The files stay in your
browser (IndexedDB): imports by visitors are never uploaded or shared. The owner's published selection supplies the defaults.

**Models on your own computer (`npm run dev` only).** The development server can also read your wow.export folder:
`~/wow.export/yard-models.json` maps names to files in it. A slot's key draws that slot (`dummy`, `yard`, `onyxia-lair`,
`onyxia`, `onyxian-whelp`), and a few names cover what has no slot in Settings: a hunter's pet (`pet:hunter-bm`), a
warlock's demon (`minion:imp`), a totem (`totem:searingTotem`) and the raid at Onyxia (`raid:tank`, `raid:healer`,
`raid:whelpTank`). Your character goes per spec, talent tree and race (`hunter-bm@nightelf-f`, `warrior:Fury@human-m`), and
`@races:hunter` with `@default:hunter` fill a menu of races at the top right. A druid's forms go per race (`form-cat@tauren`, `form-bear@highorder`, plain `form-cat` for the
Night Elf). Night Elf and Tauren use the original SD Cat, Bear and Moonkin models. Skyborne keeps its HD Cat,
Bear, Moonkin and Travel models while its SD versions are unavailable. The Druid forms selector also previews
Dire Bear, Travel, Aquatic and Tree, pausing practice until you return to automatic. Moonkin in Balance follows
its actual ability and talent; Tree and Aquatic are model previews. A race with no model gets the available fallback. See
`research/druid_forms.md` for exact source IDs and preparation. A zone is `map:` and the folders holding
its files (`map:maps,world,tileset`). To update the online selection, run `npm run export:wow` (optionally followed by
`-- <export-folder>`), then build and deploy. This prepares `public/wow/manifest.json`, compressed model descriptions,
shared binary resources and map files. Ordinary builds use these prepared assets and do not read the machine's export folder.
The published map uses one compressed archive containing only its referenced models and textures; terrain textures are
prepared at the same 2048px size already used by the renderer. `npm run export:wow -- --maps-only` refreshes that archive
without reprocessing the character exports. `npm run export:wow -- --forms-only` publishes the druid form
keys from the local selection. Personal map anchors and rotation are kept when the hosted assets update.
The default faction areas are smaller selected WMO exports, prepared with
`node tools/prepare_training_area.mjs <export.glb> alliance` (or `horde`). See `research/training_areas.md` for source groups.

## Encounters

Choose a fight at the top right, then a job. **Auto** follows the first kills for your spec and build. The second
menu shows the jobs your current tank build and learned spells allow, including spells you haven't put on a bar.
Changing jobs starts the practice over. Each spec remembers a separate choice for each encounter. A lost talent
or a switch out of a tank build sends an unavailable choice back to Auto. The review compares percentages with
your spec when it did that job, otherwise with the average of the specs that did. The raid keeps fighting while
you work on a mechanic.

### Onyxia

The menu includes Onyxia as WoW Forever has her,
the Wrath-era fight at level 60, practiced alone (`src/encounters/onyxia.ts`): a simulated tank holds her (you hold her
yourself as a tank spec or build), a simulated healer heals you, whelp tanks hold the whelps and Lair Guards at the
caves, and the rest of the raid wears her down at the pace of a raid's first kill (about eight minutes), so you practice what happens
around your rotation. You fight with the health raiders of your class had there (raid buffs and gear), or yours if higher. "Onyxia: phase 2" and "Onyxia: phase 3" start the practice there.

**Your default job** comes from how raiders of your spec played the first kills (`src/encounters/onyxia-jobs.ts`).
A line at the top says what it is, and a gold ring on the floor marks where. In phase two:
- **Melee** (rogues, Fury and Arms, Enhancement, Retribution, Feral, Survival): the Lair Guard from the cave on your side, then
  the whelps there.
- **Mages and Balance:** Onyxia, and you sweep each whelp wave at your side's whelp tank.
- **Other casters and hunters:** Onyxia.
- **Protection Paladins:** your side's whelps come to you to hold.
- **Other tanks:** you hold your side's Lair Guard.

The raid fights beside you: the guard you are on dies in about 78 s, as in the logs, and whelps that get loose and reach
you die in a few seconds. In phase three everyone is on her; mages, Demonology warlocks and Protection Paladins take the
whelp wave too. The review shows where your damage went, in shares, beside raiders of your spec.
- **Phase 1:** Cleave, Wing Buffet and Flame Breath in front of her, Tail Sweep behind (it throws you aside): stand at
  her sides.
- **Phase 2 (65 %):** she stays in reach about 16 seconds, then flies; fireballs back to back from six spots (each splashes everyone within 8 yards: spread
  out), a wave of twelve whelps and more about every two minutes (a few get loose and bite you until the raid kills them), two
  Onyxian Lair Guards whose Blast Nova burns everyone near them (a red ring shows its reach), and now and then a Deep
  Breath: "Onyxia takes in a deep breath..." and the fire rolls across the room (a red band on the floor shows the
  line; at least one each phase two here).
- **Phase 3 (40 %):** she lands; Bellowing Roar makes you flee (Berserker Rage, Fear Ward and Will of the Forsaken stop
  it), and while everyone flees, Lava Eruption bursts from the floor's cracks: stand off them before she roars.

Pull with PULL or by hitting her. At the end a review says how often each mechanic hit you, with a tip for each, and no
damage numbers. Her timers and most of her hits come from 13 kills on forever.warcraftlogs.com (December 9 and 10,
2026), and 20 more matched them. The December hotfixes then took a third off her health and a quarter off her swings,
so those, her adds and the raid's pace come from 20 later ones (December 19 to 22): guilds' first kills, picked at random
after wipes, since speed-ranked and farm kills are played differently. The logs are read through Warcraft Logs' API with
`tools/wcl.mjs` and summed up by `tools/wcl_onyxia_stats.mjs` (`research/onyxia_forever.md`): medians, with the logs'
spread. What logs cannot tell (cones, reaches, where things
stand) is ours, and the code says so. The lair, Onyxia and her whelps are built in code;
with your own models (Settings → Your own models: `creature/dragon/dragononyxia.m2`, `creature/dragonwhelp/dragonwhelp.m2`
and, as Onyxia's lair, `world/wmo/dungeon/kl_onyxiaslair/kl_onyxiaslair.wmo`) it is her and her real lair, with her own
animations (asleep in her bed, Lift Off, Hover, Fly, DragonTail, EmoteRoar, Death).

### Khalith the Dreadspinner

In Barrow Deeps, pull with **PULL 10** or hit either spider. Tab or click to change targets. The gold ring marks
your priority. The big dark spider is Broodweaver Arrax. The orange one, Khalith, chases whoever has Fixate.
Watch the line to her target. When it's you, run around Arrax so the raid can hit both. If she catches you,
Coiled Gallows traps you until the raid breaks the cocoon. You can attack another raider's cocoon to help.

Unless you take **Slow Khalith**, the raid usually slows her by 50%. The slow can drop for two seconds.
Watch for **Full speed** when the blue ring disappears. You can cover the gap with your own slow.

- **Both spiders** is the damage default. Keep their health percentages close. If just one survives, Arrax goes
  Berserk or Khalith gains Enrage. Help the trapped raiders first.
- **Tank Arrax** is the tank default. Face Arrax and save a defensive for Dreadful Pierce. A simulated tank
  holds Arrax on the other jobs. Ruinous Blight hits everyone, then the healers cure its poison.
- **Slow Khalith** takes the raid's slower out. Keep the blue ring up with a learned slow. Look in Spellbook
  for options such as Earthbind Totem or Crippling Poison. Unslowed, she can outrun you. The review shows
  how long you kept her slowed. Rogues can pick Crippling Poison for either hand in Settings. Casting it
  from the spellbook replaces the off-hand poison until reset. Only landed hits with the coated weapon
  can trigger it.
- **Practice kiting** puts every Fixate on you. Try to finish without a catch.

The raid alone takes about 4 minutes 9 seconds. The review compares your split with 20 first kills. The logs
don't identify the assigned slower or kiter, so these two drills show the damage group's average.

The spiders are the site's own animated models, `public/models/arrax.glb` and `public/models/khalith.glb`, built from
simple shapes and colors with no game files. They load only for this fight. Settings → Your own models accepts an
animated GLB for each spider, and each import replaces only its own boss. In local development the keys `arrax` and
`khalith` in `yard-models.json` do the same. The rings, range checks and encounter timing stay the same. Silk, the
cave and the fallback spiders are drawn in code. See [the measurements and assumptions](research/khalith_forever.md)
and `tools/wcl_khalith_stats.mjs` for the offline analysis.

### Chillhowl

Spread five yards from the blue allies. Strafe out of **both** orange circles in each Snowlder Toss pair.
When Frigid Squall pulls you in, run past the red 20-yard ring and keep moving until Smash lands.
Follow the boss clockwise and leave the ice. Tanks trade after two Slams. **Smash practice** starts at Squall.

The raid takes about 3:08 alone. The review compares your target shares with first kills, including the
number of players behind the reference. See [the clock and measurements](research/deeps.md).
Run `node tools/wcl_deeps_stats.mjs` with the local pack for all eight encounters.

### Amethrax

After two Pulses, follow the construct clockwise away from the crystals. Stand behind it for all three
**Crystal Breakers** unless the gold marker sends you to the wall. The first tank takes 1 and 3, the
second takes 2. Jagged Wounds can still be active on the third hit. **Breaker practice** opens in the cone.

The raid takes about 3:17. See [the tank hits and timing](research/deeps.md#amethrax--20-kills).

### Elder Tangleclaw

Keep five yards from blue allies for Chain Lightning. Follow gold to break **Crushing Waters** and
focus totems, or stay on Elder if assigned. The main tank defends during Wind. On **Gather Rumblers**,
move within five yards to bring each pack back for cleave. The counter tracks how many are with you.
At 30% all four totems appear. **Resurgence practice** starts there. More pairs can follow.

The raid takes about 4:11. See [the totem and Rumbler measurements](research/trials.md).

### Well of Sorrow

**Power Overwhelming** gives free casts and stacking haste. Spread eight yards and watch the stack
counter. Each new stack hurts more. Cleave Corrupted Tears or stay on the Well as assigned, then
walk through a green pool before the next Flood. Tanks stay inside the gold ring. **Cleanse practice**
starts at five stacks with three Tears.

The raid takes about 3:31. See [the measurement per stack](research/trials.md#well-of-sorrow--20-kills).

### Ravus and Darlissa

The two bosses share health. Stay on your assigned side to avoid double Novas. When marked, move
15 yards away from blue allies within six seconds and leave the purple pool. Select the gold raider,
slow them and bring them to 50% before they reach the boss. **Charm practice** starts with a rescue.
Both tanks can choose either side and should defend for Ravish.

The raid takes about 3:37. See [the two clocks](research/prison.md#ravus-and-darlissa--20-kills).

### Del'lynar Songwood

Two teams take turns with the **Arcane Orbs**: stand in gold on yours and stay off the red line on theirs. A second orb
within 30 seconds hits six times as hard. In **Inexorable Advance** he and his four images line up and sweep the room in
four blasts. Stand between two lanes, or step behind the row that just went off. Keep away from the blue rings, and five
yards from allies with the rune. At 10% Time Stop ends the fight. **Orb practice** starts on the first cast.

The raid takes about 3:48. See [the teams and the sweep](research/prison.md#dellynar-songwood--20-kills).

### Sonya Darkhallow

Every 64 seconds she hides in the shadows for 22 and **nothing you do reaches her**. Use that time to drop the three
Shadow Barrages near the edge. When an effigy marks you, get behind a pillar before the beams open and stay ten seconds.
Leave the red circle when she jumps on you. At 20% switch to the **Avatar of Vengeance** and stack on it: each wave of
spheres is bigger than the last. Tanks brace for the kick and the bleed after it. **Raven practice** starts with the
beams and **Avatar practice** at 20%.

The raid takes about 5:04. See [her clock](research/prison.md#sonya-darkhallow--17-kills).

### Umbrinoth

The optional ninth boss, also reachable after a win against Sonya. **Share every Infernal Slash** in front of him. With
Doom, leave the group for the dispel. With Chaos, keep walking and drop the Infernal far from everyone. Rain of Chaos hits
all ten and cannot be dodged, so save a defensive. Portals open at 80, 60, 40 and 20%: kill the twelve imps before they
blow up. **Alternate slashes** trains two teams, and there are drills for each mark, the first portal and the last 20%.

The raid takes about 8:15. See [what 15 kills show](research/umbrinoth.md).

## Hyjal Summit

Thirteen fights for twenty players. The start menu shows how long the raid takes at each one with nobody at your keyboard:
the median of guilds' first kills after the December hotfixes. Those kills also give the timers, the hits, the adds' lives and
who usually does what; [`research/hyjal.md`](research/hyjal.md) has the numbers and says what is ours. Each fight has the
job of your role, the tank's side with trades, and drills that hand you one mechanic every time.

| Boss | What you practice |
| --- | --- |
| Bandalar | Stay behind him, cleave the Treants, carry Heaven's Wrath 10 yards from everyone |
| Old Gloomlurker | Find each Horror in the mist and kill it before its Agony wears the raid down |
| Gharalis the Abyssal | Burn the husk, then the ghost inside; wash Reeking Miasma off in the water, not while it boils |
| Kathris the Haunted | Leave your ripped soul on the gold spot, stop the souls that fly to her, interrupt Shriek |
| Ancient of Decay | Carry Mycosis to clean ground, step away from fungi about to burst |
| Time-Lost Battalion | Three commanders in turn, twice: spread, dodge boulders and orbs, carry fire and bombs away |
| Sylvestris Dusksong | One health pool for her and Stormwraith: switch when Elune's Grace moves |
| Anara Chillwind | Take each mark to the edge, dodge Starfall, keep out of the well |
| Elder Minderel | Two huntresses at once, bears in Berserk, then the elder |
| Tracker Stillwind | Fire and frost in turns: out of the arrow cone, off the traps, into the wind, on a ledge with no railing |
| Council of Thorns | Four druids, one health pool: leave the one in Barkskin, get out of the Hurricane, interrupt Tranquility |
| Nythus the Dreambound | Cut raiders out of the brambles, spread for lightning, burn him while he sleeps |
| The Wild King | Spider, lizard and raven, then Wild Form: break the tombs and kill the spirits |

The bosses, the raid and the rooms are sculpted in code (`src/scene/sculpt.ts`, `hyjal-bosses.ts`, `hyjal-peaks.ts`,
`summit.ts`); no game files are involved. `tools/figures.html` shows any of them on the dev server.

The engine is shared, so more specs plug in as data.

## Run it

```bash
npm install
npm run dev
```

Then open http://127.0.0.1:5180.

- `npm run build`: type-checks and builds the static site into `dist/`, then `npm run seo` (`tools/seo_pages.ts`) writes
  one page per spec (`dist/<spec>/`: its rotation, builds and a link into the practice), one per raid (`dist/raids/<raid>/`),
  one per boss (`dist/raids/<raid>/<boss>/`: its abilities with their timers, from `tools/boss_guides.ts`, and the jobs of the fight), the
  first screen as text inside `dist/index.html` (`src/ui/home.ts`) and `dist/sitemap.xml` for search engines. `tools/seo_dates.json` keeps the
  day each page last changed: commit it with the change.
- `npm run export:wow`: prepares the owner's `~/wow.export/yard-models.json` selection in `public/wow/` for publication.
- `npm test`: plays the suggested rotation headless for 5 minutes and prints DPS and a breakdown.
- `npm run model -- <folder>`: rebuilds `public/models/human.glb` from the Quaternius downloads (or set `QUATERNIUS_DIR`; default `./downloads`).
- `npm run icons`: downloads the ability icons into `public/icons` (names in `src/ui/wow-icons.json`,
  taken from Wowhead's WoW Forever tooltips) and the dummy portrait into `src/ui/icons.gen.ts`.

## How it is built

| Folder | What lives there |
| --- | --- |
| `src/engine` | The combat engine, shared by every class: event clock, smooth regeneration, GCD and spell queue, casts, cooldowns, auras, dual-wield auto attacks, attack and spell tables, armor, the attacking dummy, raid buffs and debuffs (`raid.ts`). |
| `src/specs/<class>` | One class (`rogue`, `warrior`, `druid`, `paladin`, `hunter`, `priest`, `mage`, `warlock`, `shaman`): `data.ts` holds every number with its source; `talents.ts` the sims' builds; the spec files define abilities, procs and the priority list. |
| `src/scene` | The 3D scene (three.js): world, dummy, character, WoW-style controls and spell effects; `custom-model.ts`, `custom-place.ts` and `wow-map.ts` draw models, places and zones of your own (wired in `src/own-model.ts`). |
| `src/encounters` | Boss encounters: their rules, without drawing (`onyxia.ts`), and your job by spec (`onyxia-jobs.ts`, `hyjal-jobs.ts`); `src/encounter-view.ts` and `src/prison-view.ts` draw them (`scene/dragon.ts`, `scene/lair.ts`, `scene/hyjal-figures.ts`, `scene/summit.ts`). Hyjal Summit's fights share `hyjal.ts`. |
| `src/ui` | HUD, action bar, floating combat text, rotation panel and settings; the first screen (`picker.ts`) and the talent planner (`planner.ts`). |
| `research` | Sourced notes on each spec's WoW Forever mechanics. |

### Adding a spec

1. Create `src/specs/<class>/data.ts` with the attack rules, default stats and ability numbers.
2. Create `src/specs/<class>/index.ts` exporting a `Spec`: abilities (`use` gets the engine),
   `prepare` (talents and procs), `suggest` (priority list) and the default action bar.
3. Add it to `SPECS` in `src/specs/index.ts`; it appears in the class picker in Settings.

## Credits

- Inspired by the practice tools at [miao.tips/practice](https://www.miao.tips/practice): the feral practice by Elspeth
  (elspethbado), where the idea for this site came from, and the hunter practice by Neteyes.
- Character model and animations: [Quaternius](https://quaternius.com), Universal Animation
  Library 1 and 2 (CC0).
- Onyxia and her whelps (`public/models/onyxia.glb`, the black texture) and the swords and shields
  (`public/models/weapons.glb`): [Cethiel's Dragon 3D](https://opengameart.org/content/cethiels-dragon-3d) and
  [Cethiel's Weapons 3D](https://opengameart.org/content/cethiels-weapons-3d) by Cethiel and Drummyfish (CC0),
  exported from their .blend files to glTF (the dragon's actions renamed Stand, Walk, AttackUnarmed and Death;
  the weapons normalized: swords grip at the origin and blade along +Y, shields face along +Z, one unit long)
  with `tools/blender_dragon.py` and `tools/blender_weapons.py`.
- Ability icons © Blizzard Entertainment, used so the buttons look as they do in the game. Spellbook icons that are not in
  `public/icons` load in your browser from Wowhead's image server (wow.zamimg.com).
- Published wow.export character, creature and environment assets © Blizzard Entertainment; these game assets are not covered by the code's MIT license.
- Dummy portrait: [game-icons.net](https://game-icons.net) by Lorc (CC BY 3.0).
- Floors of your own places: [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT).
- Combat formulas and racials follow [WoWSims Forever](https://www.wowsims.com/forever/)
  ([source](https://github.com/wowsims/forever), MIT), our main source. Builds marked community and some older numbers come from
  [foreversim](https://github.com/laurencestokes/foreversim) and the retired
  [wow-forever-sim](https://github.com/gunba/wow-forever-sim), both built on [WoWSims Classic](https://github.com/wowsims/classic) (MIT).
- The rest of each class's spellbook (`tools/spellbook.mjs`): a roster kept by hand, with its numbers from foreversim's client
  spell table and its icon names from wow-forever-sim.

## Support

It is free and fan-made, and it stays complete for everyone. If it helped your rotation, you can buy me a
coffee on Ko-fi: [ko-fi.com/argorlant](https://ko-fi.com/argorlant) (or directly on PayPal:
[paypal.me/argorlant](https://paypal.me/argorlant)).

## License

The code is MIT licensed (see [LICENSE](LICENSE)). The ability icons, the character model and the dummy portrait keep
their own terms (above).

Fan-made practice tool. Not affiliated with or endorsed by Blizzard Entertainment. World of
Warcraft is a trademark of Blizzard Entertainment, Inc.
