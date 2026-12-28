import { UmbrinothFight } from '../src/encounters/umbrinoth';
import { BondFight, OrbFight, RavenFight, prisonJobs, type PrisonFight, type PrisonId } from '../src/encounters/prison';
import { summitFight } from '../src/encounters/hyjal-fights';
import { SUMMIT, summitJobs, type SummitId } from '../src/encounters/hyjal-jobs';
import { BattalionFight, SylvestrisFight } from '../src/encounters/hyjal-peaks';
import { CouncilFight } from '../src/encounters/hyjal-summit';
import { TrialFight, trialJobs } from '../src/encounters/trials';
// Headless check of the combat engine: plays the suggested rotation against
// one dummy for 5 minutes, several times, and prints DPS and a breakdown.
// Usage: npm test
import { Combat, RUN } from '../src/engine/combat';
import type { Binding, Spec, Unit } from '../src/engine/types';
import { druidBalance, druidBear, druidCat } from '../src/specs/druid';
import { hunterBm, hunterMm, hunterSv } from '../src/specs/hunter';
import { mageArcane, mageFire, mageFrost } from '../src/specs/mage';
import { paladinProt, paladinRet, paladinShock } from '../src/specs/paladin';
import { priestShadow, priestSmite } from '../src/specs/priest';
import { rogue } from '../src/specs/rogue';
import { shamanElemental, shamanEnhancement, shamanTank } from '../src/specs/shaman';
import { warlockAffliction, warlockDemonology, warlockDestruction } from '../src/specs/warlock';
import { warrior } from '../src/specs/warrior';
import { SPECS } from '../src/specs';
import { classKey, decode, pointsPerTree, treesOf } from '../src/ui/talents-data';
import { isOldSheet } from '../src/specs/gear';
import { addMissing, dropMissing, expandBar, fillExtraRows, slotShown } from '../src/ui/bars';
import { Controls } from '../src/scene/controls';
import * as THREE from 'three';
import {
  canAdd, canRemove, decodeOrder, defaultOrder, encode, encodeOrder, isValid, levelFor, parseTalents, pointsOf, repairOrder,
} from '../src/ui/talent-rules';
import { animKey } from '../src/scene/custom-model';
import { CRACKS, OnyxiaFight, ROOM, type Guard, type Whelp } from '../src/encounters/onyxia';
import { onyxiaJobs, roleFor, type Role } from '../src/encounters/onyxia-jobs';
import { jobsFor } from '../src/encounters/jobs';
import { DeepsFight, deepsJobs, smash } from '../src/encounters/deeps';
import { KhalithFight } from '../src/encounters/khalith';
import { khalithJobs, type KhalithJob } from '../src/encounters/khalith-jobs';
import { snare } from '../src/engine/slows';
import { holyDamage } from '../src/specs/paladin/core';
import { petFocusRate, state as hunterState } from '../src/specs/hunter/core';
import { spellHitChance } from '../src/specs/shaman/core';
import { DATA as D_ROGUE } from '../src/specs/rogue/data';
import { DATA as D_PAL } from '../src/specs/paladin/data';
import { DATA as D_DRUID } from '../src/specs/druid/data';
import * as druidTalents from '../src/specs/druid/talents';
import * as hunterTalents from '../src/specs/hunter/talents';
import * as mageTalents from '../src/specs/mage/talents';
import * as paladinTalents from '../src/specs/paladin/talents';
import * as priestTalents from '../src/specs/priest/talents';
import * as rogueTalents from '../src/specs/rogue/talents';
import * as shamanTalents from '../src/specs/shaman/talents';
import * as warlockTalents from '../src/specs/warlock/talents';
import * as warriorTalents from '../src/specs/warrior/talents';

function run(spec: Spec, seconds: number, seed: number, stats = spec.stats, options: Record<string, number | boolean | string> = {}) {
  let s = seed;
  const c = new Combat(spec, options);
  c.stats = structuredClone(stats);
  c.random = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const dummy: Unit = {
    id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731,
    auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5,
  };
  c.targets = [dummy];
  c.target = dummy;
  c.player.x = 0; c.player.z = -2; c.player.facing = 0;
  c.reset();
  let sndUp = 0, energyWasted = 0, hasteTime = 0;
  const swings = { main: 0, off: 0 };
  const used: Record<string, number> = {};
  c.on('swing', ({ hand }) => swings[hand]++);
  c.on('ability', ({ id }) => { used[id] = (used[id] ?? 0) + 1; });
  const dt = 0.05;
  for (let t = 0; t < seconds; t += dt) {
    // A player who presses the glow when the cast ends (pressing during a cast would queue a stale choice).
    const id = c.casting ? null : spec.suggest?.(c);
    if (id) c.use(id);
    const before = c.player.resource;
    c.update(dt);
    hasteTime += c.haste() * dt;
    if (before + 1e-9 >= c.player.maxResource && c.player.resource >= c.player.maxResource) energyWasted += dt;
    if (c.aura(c.player, 'sliceAndDice')) sndUp += dt;
  }
  // Swings the weapon speeds allow; extra attacks may add a few more.
  const expected = { main: hasteTime / c.stats.mainHand.speed, off: c.stats.offHand ? hasteTime / c.stats.offHand.speed : 0 };
  return { c, dps: c.dps(), sndUptime: sndUp / seconds, cappedTime: energyWasted, swings, expected, used };
}

const spec = rogue;
const runs = [1, 2, 3, 4, 5].map((seed) => run(spec, 300, seed * 7919));
const dps = runs.map((r) => r.dps);
const mean = dps.reduce((a, b) => a + b, 0) / dps.length;
console.log(`${spec.className} ${spec.specName}: ${mean.toFixed(1)} DPS (runs: ${dps.map((d) => d.toFixed(0)).join(', ')})`);
console.log(`Slice and Dice uptime ${(runs[0].sndUptime * 100).toFixed(1)}%, time at full energy ${runs[0].cappedTime.toFixed(1)} s`);
const m = runs[0].c.meter;
for (const row of [...m.rows.values()].sort((a, b) => b.total - a.total)) {
  const attempts = row.hits + row.misses;
  console.log(`  ${row.name.padEnd(26)} ${String(Math.round(row.total)).padStart(8)}  ${((row.total / m.total) * 100).toFixed(1).padStart(5)}%  ` +
    `n=${attempts}  crit ${(row.hits ? (row.crits / row.hits) * 100 : 0).toFixed(1)}%  miss/dodge ${(attempts ? (row.misses / attempts) * 100 : 0).toFixed(1)}%` +
    (row.glances ? `  glance ${((row.glances / attempts) * 100).toFixed(1)}%` : ''));
}
console.log('Rotation review:');
for (const r of spec.review?.(runs[0].c) ?? []) console.log(`  ${r.label.padEnd(30)} ${r.value}`);
for (const preset of spec.presets ?? []) {
  const r = [1, 2, 3].map((seed) => run(spec, 300, seed * 104729, preset.stats).dps);
  console.log(`Preset "${preset.name}": ${(r.reduce((a, b) => a + b, 0) / r.length).toFixed(1)} DPS`);
}

const failures: string[] = [];
const currentSealOf = (c: Combat) => ['sealOfRighteousness', 'sealOfCommand', 'sealOfFury'].find((s) => c.aura(c.player, s)) ?? null;

// Every talent build plays its own priority list without errors.
console.log('Builds (5 min, own gear, priority list):');
const MUST_USE: Record<string, string[]> = {
  combat: ['sinisterStrike', 'shank', 'eviscerate', 'sliceAndDice', 'bladeFlurry', 'adrenalineRush'],
  combatVenom: ['sinisterStrike', 'shank', 'eviscerate', 'sliceAndDice', 'bladeFlurry'],
  backstab: ['backstab', 'shank', 'eviscerate', 'sliceAndDice'],
  mutilate: ['mutilate', 'shank', 'eviscerate', 'sliceAndDice'],
  // Both take Improved Ambush since WoWSims 4269136.
  hemorrhage: ['hemorrhage', 'shank', 'deathMark', 'ghostlyStrike', 'garrote', 'rupture', 'sliceAndDice', 'premeditation'],
  // WoWSims' Hemo Seal Fate (161a620): Seal Fate and Cold Blood instead of Death Mark, so Eviscerate finishes.
  hemoSealFate: ['hemorrhage', 'ghostlyStrike', 'rupture', 'eviscerate', 'sliceAndDice', 'premeditation', 'coldBlood'],
};
for (const b of spec.builds ?? []) {
  const options = { ...(spec.defaultOptions ?? {}), build: b.id, ...(b.options ?? {}) };
  const r = run(spec, 300, 4242, b.stats, options);
  const rotation = b.id === 'combat-venom' ? 'combatVenom' : b.id === 'hemo-sf' ? 'hemoSealFate' : rogueTalents.buildById(b.id).rotation;
  const missing = MUST_USE[rotation].filter((id) => !r.used[id]);
  const review = (spec.review?.(r.c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
  console.log(`  ${b.label.padEnd(48)} ${r.dps.toFixed(0).padStart(4)} DPS  ${review}`);
  if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
  if (!(r.dps > 100)) failures.push(`${b.label}: ${r.dps.toFixed(0)} DPS`);
}

// Expose Armor duty: the priority list keeps it up.
{
  const r = run(spec, 300, 99, spec.stats, { ...(spec.defaultOptions ?? {}), exposeArmorDuty: true });
  const k = r.c.counters;
  const up = (k['uptime:target:exposeArmor'] ?? 0) / (k.combatTime ?? 1);
  console.log(`Expose Armor duty with the default build: ${Math.round(up * 100)}% uptime, ${r.dps.toFixed(0)} DPS`);
  if (up < 0.8) failures.push(`Expose Armor uptime on duty only ${Math.round(up * 100)}%`);
}
if (!(mean > 100 && mean < 5000)) failures.push(`DPS ${mean.toFixed(0)} out of the plausible range`);
// The practice counters must agree with what the run measured directly.
{
  const k = runs[0].c.counters;
  const uptime = (k['uptime:sliceAndDice'] ?? 0) / (k.combatTime ?? 1);
  if (Math.abs(uptime - runs[0].sndUptime) > 0.03) failures.push(`Slice and Dice uptime counter ${uptime.toFixed(3)} vs measured ${runs[0].sndUptime.toFixed(3)}`);
  if (!(k.hackAndSlash > 0)) failures.push('no Hack and Slash procs in 5 minutes with a sword');
}
for (const r of runs) {
  if (r.swings.main < r.expected.main * 0.97 || r.swings.main > r.expected.main * 1.15) {
    failures.push(`main-hand swings ${r.swings.main}, expected about ${r.expected.main.toFixed(0)}`);
  }
  if (Math.abs(r.swings.off - r.expected.off) > r.expected.off * 0.03 + 1) {
    failures.push(`off-hand swings ${r.swings.off}, expected about ${r.expected.off.toFixed(0)}`);
  }
}

// Energy regenerates smoothly at 10 per second (WoW Forever), not in ticks.
{
  const c = new Combat(spec);
  c.player.resource = 0;
  c.update(0.35);
  if (Math.abs(c.player.resource - 3.5) > 1e-6) failures.push(`energy after 0.35 s is ${c.player.resource}, expected 3.5`);
  c.applyAura(c.player, { id: 'rush', name: 'Rush', icon: 'adrenalineRush', duration: 1, regen: 2 });
  c.update(2);
  if (Math.abs(c.player.resource - (3.5 + 20 + 10)) > 1e-6) failures.push(`energy with a 1 s doubling aura is ${c.player.resource}, expected 33.5`);
}

// Warrior: every build plays its own priority list for 5 minutes.
console.log('Warrior builds (5 min, own gear, priority list):');
const WARRIOR_MUST_USE: Record<string, string[]> = {
  'fury-dw': ['bloodthirst', 'whirlwind', 'heroicStrike', 'battleShout', 'recklessSwings', 'spearingStrike'],
  'fury-sunder': ['bloodthirst', 'sunderArmor'],
  'arms-2h': ['mortalStrike', 'overpower', 'rend', 'slam', 'spearingStrike', 'recklessSwings'],
  'fury-2h': ['bloodthirst', 'whirlwind', 'heroicStrike', 'overpower'],
  prot: ['shieldSlam', 'revenge', 'shieldBlock', 'sunderArmor', 'thunderClap'],
  'prot-offensive': ['shieldSlam', 'revenge', 'shieldBlock', 'sunderArmor'],
  'prot-deep': ['shieldSlam', 'revenge', 'shieldBlock'],
};
for (const b of warrior.builds ?? []) {
  let s = 4242;
  const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}), build: b.id, ...(b.options ?? {}) });
  c.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  c.stats = structuredClone(b.stats);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: Math.PI, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  // Tanks stand in front of the dummy; damage dealers behind it.
  c.player.x = 0; c.player.z = 2; c.player.facing = Math.PI;
  if (!b.tank) { dummy.facing = 0; c.player.z = -2; c.player.facing = 0; }
  c.reset();
  if (b.tank) c.enemyAttacks = { ...c.enemyAttacks, on: true };
  const used: Record<string, number> = {};
  c.on('ability', ({ id }) => { used[id] = (used[id] ?? 0) + 1; });
  let rage = 0;
  for (let t = 0; t < 300; t += 0.05) {
    const id = warrior.suggest?.(c);
    if (id) c.use(id);
    c.update(0.05);
    rage += c.player.resource * 0.05;
  }
  const missing = (WARRIOR_MUST_USE[b.id] ?? []).filter((id) => !used[id]);
  const review = (warrior.review?.(c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
  console.log(`  ${b.label.padEnd(58)} ${c.dps().toFixed(0).padStart(4)} DPS ${c.tps().toFixed(0).padStart(4)} TPS  avg rage ${(rage / 300).toFixed(0)}  ${review}`);
  if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
  if (!(c.dps() > 100)) failures.push(`${b.label}: ${c.dps().toFixed(0)} DPS`);
}
// Bloodrage before the pull: its rage does not decay while it ticks (reported: it stopped at 9 out of combat), and in
// Forever it does not put you in combat, so Charge still works (Bloodrage -> Battle Shout -> Charge).
{
  const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}) });
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.player.z = -20;
  c.reset();
  c.use('bloodrage');
  for (let t = 0; t < 10.5; t += 0.05) c.update(0.05);
  const rage = c.player.resource;
  console.log(`Bloodrage before the pull: ${rage.toFixed(1)} rage after 10 s, in combat: ${c.player.inCombat}`);
  if (rage < 19) failures.push(`Bloodrage before the pull left ${rage.toFixed(1)} rage, expected 20`);
  if (c.player.inCombat || !c.ability('charge')?.usable?.(c)) failures.push('Bloodrage before the pull blocked Charge');
}
// Execute phase: a Fury warrior at 15 % health executes.
{
  const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}) });
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.player.z = -2;
  c.startHealth = 0.15;
  c.healthLocked = true;
  c.reset();
  const used: Record<string, number> = {};
  c.on('ability', ({ id }) => { used[id] = (used[id] ?? 0) + 1; });
  for (let t = 0; t < 60; t += 0.05) { const id = warrior.suggest?.(c); if (id) c.use(id); c.update(0.05); }
  console.log(`Execute phase (60 s): ${used.execute ?? 0} Executes, ${used.heroicStrike ?? 0} Heroic Strikes`);
  if (!(used.execute > 5)) failures.push('Fury did not Execute in the execute phase');
  if (used.heroicStrike) failures.push('Heroic Strike used in the execute phase');
}
// Normalized rage: a main-hand 2.4 sword gives 3.46 x 2.4 rage per landed white hit, x2 on a crit.
{
  const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}) });
  c.stats = structuredClone(warrior.stats);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.reset();
  c.player.inCombat = true;
  const before = c.player.resource;
  c.deal({ target: dummy, source: 'melee_mh', outcome: 'hit', school: 'physical', amount: 100, white: true, hand: 'main', weaponStrike: true });
  const gain = c.player.resource - before;
  const perHit = 3.46 * c.stats.mainHand.speed;
  if (Math.abs(gain - perHit) > 1.01) failures.push(`main-hand rage per hit ${gain.toFixed(2)}, expected ${perHit.toFixed(2)} (+1 with Unbridled Wrath)`);
}

// The attacking dummy: swing rhythm, avoidance table and locked health.
{
  let s = 777;
  const c = new Combat(spec);
  c.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  c.stats.tank = { health: 9000, armor: 8000, defense: 440, dodge: 10, parry: 10, block: 20, blockValue: 150 };
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: Math.PI, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  // Face the dummy from its front, so parry and block apply.
  c.player.x = 0; c.player.z = 2; c.player.facing = Math.PI;
  c.reset();
  c.enemyAttacks = { ...c.enemyAttacks, on: true, speed: 2, damage: 3000 };
  const seen: Record<string, number> = {};
  c.on('incoming', (i) => { seen[i.outcome] = (seen[i.outcome] ?? 0) + 1; });
  for (let t = 0; t < 600; t += 0.05) c.update(0.05);
  const n = Object.values(seen).reduce((a, b) => a + b, 0);
  const pct = (k: string) => ((seen[k] ?? 0) / n) * 100;
  console.log(`Attacking dummy: ${n} swings in 10 min; ` + Object.keys(seen).map((k) => `${k} ${pct(k).toFixed(1)}%`).join(', '));
  if (Math.abs(n - 300) > 3) failures.push(`attacking dummy swung ${n} times in 10 min at 2 s, expected 300`);
  if (Math.abs(pct('block') - 19.4) > 5) failures.push(`block ${pct('block').toFixed(1)}%, expected about 19.4%`);
  if ((seen.crit ?? 0) > 0) failures.push('a defense-capped tank (440) took crits');
  if (c.player.health !== c.player.maxHealth) failures.push('locked health dropped');
}

// ------------------------------------------------------------------ druid
/** Plays a spec's priority list; tanks stand in front of an attacking dummy, the others behind it. */
function play(sp: Spec, opts: { build?: string; seconds?: number; seed?: number; raid?: string[]; options?: Record<string, number | boolean | string>; distance?: number; targets?: number; executeAfter?: number; onSuggest?: (id: string, c: Combat) => void; onStart?: (c: Combat) => void } = {}) {
  let s = opts.seed ?? 4242;
  const b = sp.builds?.find((x) => x.id === opts.build);
  const c = new Combat(sp, { ...(sp.defaultOptions ?? {}), ...(opts.build ? { build: opts.build } : {}), ...(b?.options ?? {}), ...(opts.options ?? {}) });
  c.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  c.stats = structuredClone(b?.stats ?? sp.stats);
  c.raid = new Set(opts.raid ?? sp.defaultRaid ?? []);
  const tank = b?.tank ?? !!sp.tank;
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: tank ? Math.PI : 0, radius: 0.5 };
  c.targets = [dummy, ...Array.from({ length: (opts.targets ?? 1) - 1 }, (_, i) => ({ ...dummy, id: i + 1, x: i % 2 ? -1.5 : 1.5, auras: new Map() }))];
  c.target = dummy;
  c.player.x = 0; c.player.z = tank ? 2 : opts.distance ? -opts.distance * 0.9144 : sp.startDistance ? -sp.startDistance * 0.9144 : -2; c.player.facing = tank ? Math.PI : 0;
  // As in Settings: specs that show health play with it unlocked.
  c.playerHealthLocked = !sp.showHealth;
  c.reset();
  if (tank) c.enemyAttacks = { ...c.enemyAttacks, on: true, damage: sp.tankDamage ?? 3000 };
  const used: Record<string, number> = {};
  c.on('ability', ({ id }) => { used[id] = (used[id] ?? 0) + 1; });
  opts.onStart?.(c);
  const seconds = opts.seconds ?? 300;
  for (let t = 0; t < seconds; t += 0.05) {
    // A player who presses the glow when the cast ends (pressing during a cast would queue a stale choice).
    if (opts.executeAfter !== undefined && t >= opts.executeAfter) dummy.health = 0.1 * dummy.maxHealth;
    const id = c.casting ? null : sp.suggest?.(c);
    if (id) opts.onSuggest?.(id, c);
    if (id) c.use(id);
    c.update(0.05);
  }
  return { c, used, dummy };
}

console.log('Druid builds (5 min, own gear, priority list, default raid buffs):');
const DRUID_MUST_USE: Record<string, string[]> = {
  cat: ['prowl', 'ravage', 'shred', 'rip', 'ferociousBite', 'shiftingPower', 'faerieFire'],
  'cat-feral': ['shred', 'rip', 'ferociousBite', 'shiftingPower'],
  bear: ['primalBite', 'lacerate', 'maul', 'demoralizingRoar', 'faerieFire', 'druidEnrage'],
  // The Hybrid Claws when it pays (WoWSims 161a620), and Shreds only on Clearcasting.
  'hybrid-cat': ['claw', 'shred', 'rip', 'rake', 'shiftingPower'],
  'hybrid-bear': ['primalBite', 'lacerate', 'demoralizingRoar'],
  moonkin: ['wrath', 'starfire', 'moonfire', 'insectSwarm'],
};
for (const sp of [druidCat, druidBear, druidBalance]) {
  for (const b of sp.builds ?? []) {
    const r = play(sp, { build: b.id });
    const missing = (DRUID_MUST_USE[b.id] ?? []).filter((id) => !r.used[id]);
    const review = (sp.review?.(r.c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
    console.log(`  ${b.label.padEnd(58)} ${r.c.dps().toFixed(0).padStart(4)} DPS${sp.tank || r.c.enemyAttacks.on ? ` ${r.c.tps().toFixed(0).padStart(4)} TPS` : ''}  ${review}`);
    if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
    if (!(r.c.dps() > 100)) failures.push(`${b.label}: ${r.c.dps().toFixed(0)} DPS`);
  }
}
// The cat with real mana: Shifting Power stops when the mana runs out; Judgement of Wisdom gives some back.
{
  const r = play(druidCat, { build: 'cat', options: { lockMana: false } });
  const k = r.c.counters;
  if (!r.c.player.auras.has('blessingOfWisdom') || !r.c.player.auras.has('manaSpring')) failures.push('the cat starts without Blessing of Wisdom or Mana Spring Totem');
  console.log(`Cat with mana (3,000, Judgement of Wisdom, Blessing of Wisdom, Mana Spring): ${k.shiftingPower ?? 0} Shifting Powers, ${Math.round(k.manaOnHit ?? 0)} mana from Judgement, ${Math.round(k.potionMana ?? 0)} from potions`);
  if (!(k.manaOnHit > 1000)) failures.push('Judgement of Wisdom gave the cat almost no mana');
  if (r.c.player.mana < 0) failures.push(`cat mana went negative: ${r.c.player.mana}`);
  const locked = play(druidCat, { build: 'cat', options: { lockMana: true } });
  // Since Oct 27 Shifting Power waits for 50 energy, so mana may no longer be what limits it.
  if ((locked.c.counters.shiftingPower ?? 0) < (k.shiftingPower ?? 0)) failures.push('locked mana allowed fewer Shifting Powers');
  const omenPerMin = ((k.clearcasting ?? 0) / ((k.combatTime ?? 1) / 60));
  if (omenPerMin < 0.8 || omenPerMin > 3) failures.push(`cat Clearcasting ${omenPerMin.toFixed(2)} per minute, expected under 2 (10 s cooldown)`);
}
// Bear rage: 11.25 per landed white swing, 22.5 on a crit, nothing from a dodge.
{
  // Talents with Blood Frenzy 1/2 (WoWSims' bear build of 161a620; the 0bc8bf0 one has none).
  const c = new Combat(druidBear, { ...(druidBear.defaultOptions ?? {}), talents: '050022-5023030212310112501-055' });
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.reset();
  c.random = () => 0.99;
  const hit = (outcome: 'hit' | 'crit' | 'dodge') => {
    const before = c.player.resource;
    c.deal({ target: dummy, source: 'melee_mh', outcome, school: 'physical', amount: outcome === 'dodge' ? 0 : 100, white: true, hand: 'main', weaponStrike: true });
    return c.player.resource - before;
  };
  const [h, cr, d] = [hit('hit'), hit('crit'), hit('dodge')];
  // WoWSims' bear build (161a620) has Blood Frenzy 1/2: half of its crits also give 5 rage.
  c.random = () => 0.01;
  const crProc = hit('crit');
  if (Math.abs(h - 11.245) > 0.01 || Math.abs(cr - 22.49) > 0.02 || Math.abs(crProc - (22.49 + 5)) > 0.02 || d !== 0) {
    failures.push(`bear rage per swing ${h.toFixed(2)} / crit ${cr.toFixed(2)} or ${crProc.toFixed(2)} / dodge ${d}, expected 11.25 / 22.5 or 27.5 with Blood Frenzy / 0`);
  }
}
// Rage from hits taken: unmitigated damage (crit x2, crushing x1.5, armor and Barkskin ignored); a dodge gives none.
{
  let s = 31337;
  const c = new Combat(druidBear, { ...(druidBear.defaultOptions ?? {}) });
  c.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  c.stats = structuredClone(druidBear.stats);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: Math.PI, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.player.z = 2; c.player.facing = Math.PI;
  c.reset();
  c.enemyAttacks = { ...c.enemyAttacks, on: true };
  c.applyAura(c.player, { id: 'barkskin', name: 'Barkskin', icon: 'barkskin', duration: Infinity, damageTaken: 0.8 });
  const bad: string[] = [];
  let crit = 0, crush = 0, hit = 0, nCrit = 0, nCrush = 0, nHit = 0;
  c.on('incoming', (i) => {
    if (i.outcome === 'dodge' || i.outcome === 'miss') { if (i.raw !== 0) bad.push(`a ${i.outcome} would give rage (raw ${i.raw})`); return; }
    if (i.amount >= i.raw) bad.push(`${i.outcome}: rage from ${i.raw}, but the damage after armor is ${i.amount}`);
    if (i.outcome === 'crit') { crit += i.raw; nCrit++; }
    if (i.outcome === 'crush') { crush += i.raw; nCrush++; }
    if (i.outcome === 'hit') { hit += i.raw; nHit++; }
  });
  // Rage from a dodge: only Natural Reaction's 5.
  let dodgeRage = 0;
  c.onIncoming.push((i) => { if (i.outcome === 'dodge') dodgeRage = Math.max(dodgeRage, c.player.resource); });
  for (let t = 0; t < 600; t += 0.05) { c.player.resource = 0; c.update(0.05); }
  if (dodgeRage > 5 + 1e-9) bad.push(`a dodge gave ${dodgeRage} rage, expected Natural Reaction's 5 at most`);
  const ratio = (a: number, n: number) => a / Math.max(1, n) / (hit / Math.max(1, nHit));
  console.log(`Hits taken (raw, for rage): crit x${ratio(crit, nCrit).toFixed(2)}, crushing x${ratio(crush, nCrush).toFixed(2)} a normal hit; ${bad.length} problems`);
  if (bad.length) failures.push(...bad.slice(0, 3));
  if (Math.abs(ratio(crit, nCrit) - 2) > 0.15 || Math.abs(ratio(crush, nCrush) - 1.5) > 0.12) failures.push('crit or crushing rage is not x2 / x1.5 of a normal hit');
}
// Balance: Wrath 1.5 s, Starfire 3.0 s and 2.5 s with an Eclipse charge; most Starfires use one.
{
  const form = new Combat(druidBalance, { ...druidBalance.defaultOptions, build: 'moonkin' });
  if (druidBalance.form?.(form) !== 'moonkin') failures.push('The Moonkin talent starts in its visible form');
  form.use('moonkinForm');
  if (druidBalance.form?.(form) !== null) failures.push('Leaving Moonkin returns to the humanoid');
  form.update(2);
  form.use('moonkinForm');
  if (druidBalance.form?.(form) !== 'moonkin') failures.push('Entering Moonkin restores its visible form');
  const r = play(druidBalance, { build: 'moonkin', seconds: 120 });
  const c = r.c;
  c.removeAura(c.player, 'naturesGrace');
  c.removeAura(c.player, 'eclipse');
  const wrath = c.ability('wrath')!.castTime as (cc: Combat) => number;
  const starfire = c.ability('starfire')!.castTime as (cc: Combat) => number;
  const w = wrath(c), s0 = starfire(c);
  c.applyAura(c.player, { id: 'eclipse', name: 'Eclipse', icon: 'eclipse', duration: 15, stacks: 1 });
  const s1 = starfire(c);
  if (Math.abs(w - 1.5) > 1e-9 || Math.abs(s0 - 3) > 1e-9 || Math.abs(s1 - 2.5) > 1e-9) failures.push(`cast times Wrath ${w} / Starfire ${s0} / with Eclipse ${s1}, expected 1.5 / 3 / 2.5`);
  const k = c.counters;
  if (!((k.eclipseStarfires ?? 0) / (k.starfires ?? 1) > 0.8)) failures.push(`only ${k.eclipseStarfires} of ${k.starfires} Starfires used Eclipse`);
  if (c.player.autoAttacking) failures.push('a Balance druid started auto attacking');
  const real = play(druidBalance, { build: 'moonkin' });
  const locked = play(druidBalance, { build: 'moonkin', options: { lockMana: true } });
  const rk = real.c.counters;
  console.log(`Balance with real mana and the raid's mana buffs: ${real.c.dps().toFixed(0)} DPS (locked: ${locked.c.dps().toFixed(0)}), ${Math.round(rk.manaOnHit ?? 0)} mana from Judgement of Wisdom, ${Math.round(rk.lowMana ?? 0)} s without mana for Starfire, ${real.used.innervate ?? 0} Innervates, ${real.used.manaPotion ?? 0} potions`);
  if (real.c.manaLocked) failures.push('Balance mana is locked by default');
  if (!(rk.manaOnHit > 0)) failures.push('Judgement of Wisdom never procced from spells');
  if (!real.c.player.auras.has('blessingOfWisdom') || !real.c.player.auras.has('manaSpring')) failures.push('Balance starts without Blessing of Wisdom or Mana Spring Totem');
  if (!(real.used.innervate > 0 && real.used.manaPotion > 0)) failures.push('Balance never used Innervate or a mana potion');
}

// ---------------------------------------------------------------- paladin
console.log('Paladin builds (5 min, own gear, priority list, default raid buffs):');
const PALADIN_MUST_USE: Record<string, string[]> = {
  ret: ['sealOfCommand', 'sealOfRighteousness', 'judgement', 'holyStrike', 'consecration'],
  // Righteous Fury is on before the pull.
  prot: ['sealOfFury', 'judgement', 'holyShield', 'consecration', 'holyStrike', 'swiftJudgement'],
  'prot-shieldsworn': ['sealOfFury', 'judgement', 'holyShield', 'consecration', 'holyStrike', 'swiftJudgement'],
  // Seal of Command is the Shockadin's own seal since WoWSims 4269136.
  shockadin: ['sealOfCommand', 'judgement', 'holyShock', 'divineFavor', 'holyStrike', 'consecration'],
};
for (const sp of [paladinRet, paladinProt, paladinShock]) {
  for (const b of sp.builds ?? []) {
    const r = play(sp, { build: b.id });
    const missing = (PALADIN_MUST_USE[b.id] ?? []).filter((id) => !r.used[id]);
    const review = (sp.review?.(r.c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
    console.log(`  ${b.label.padEnd(58)} ${r.c.dps().toFixed(0).padStart(4)} DPS${sp.tank || r.c.enemyAttacks.on ? ` ${r.c.tps().toFixed(0).padStart(4)} TPS` : ''}  ${review}`);
    if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
    if (!(r.c.dps() > 100)) failures.push(`${b.label}: ${r.c.dps().toFixed(0)} DPS`);
    if (r.c.player.resource < -1e-6) failures.push(`${b.label}: mana went negative`);
  }
}
// Retribution: Seal of Command at 7 per minute (44 % of its chances at 3.8 s, a bit less with its 1 s cooldown); Unsealed
// Wrath's twist releases about one stored seal per swing (three Command copies, then one Righteousness, every four swings).
{
  const r = play(paladinRet, { build: 'ret', options: { lockMana: true } });
  const k = r.c.counters;
  const perChance = (k.sealOfCommandProcs ?? 0) / (k.commandRolls ?? 1);
  const stored = (k.storedSeals ?? 0) / (k.whiteLanded ?? 1);
  console.log(`Ret with locked mana: ${r.c.dps().toFixed(0)} DPS, Seal of Command on ${(perChance * 100).toFixed(1)}% of its chances, ${stored.toFixed(2)} stored seals released per swing`);
  if (perChance < 0.3 || perChance > 0.56) failures.push(`Seal of Command on ${(perChance * 100).toFixed(1)}% of its chances, expected about 44%`);
  if (stored < 0.7) failures.push(`only ${stored.toFixed(2)} stored seals released per Ret swing`);
  // Judgement keeps the seal in Forever.
  const c = r.c;
  c.clearCooldown('judgement');
  const before = currentSealOf(c);
  c.use('judgement');
  if (currentSealOf(c) !== before || !before) failures.push('Judgement used up the seal');
}
// Protection: Holy Shield adds 30 % block; Righteous Fury multiplies Holy threat by 1.6.
{
  const r = play(paladinProt, { build: 'prot' });
  const k = r.c.counters;
  const blockRate = (k.blocks ?? 0) / (k.incomingSwings ?? 1);
  console.log(`Prot: ${r.c.dps().toFixed(0)} DPS, ${r.c.tps().toFixed(0)} TPS, ${(blockRate * 100).toFixed(1)}% of swings blocked, ${k.reckoning ?? 0} Reckoning swings, ${Math.round(k.shieldSpecMana ?? 0)} mana from Shield Specialization`);
  // Sheet 7 % + Holy Shield 30 % (+ Redoubt 20 % part of the time), minus 0.6 % vs +3.
  if (blockRate < 0.33 || blockRate > 0.57) failures.push(`Prot blocked ${(blockRate * 100).toFixed(1)}% of swings, expected 36 to 56%`);
  if (!(k.reckoning > 0)) failures.push('no Reckoning extra swings');
  const c = new Combat(paladinProt, { ...(paladinProt.defaultOptions ?? {}) });
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.reset();
  c.clearMeter();
  c.deal({ target: dummy, source: 'holyStrike', outcome: 'hit', school: 'holy', amount: 1000, white: false });
  const holyThreat = c.meter.threat;
  c.clearMeter();
  c.deal({ target: dummy, source: 'melee_mh', outcome: 'hit', school: 'physical', amount: 1000, white: true, hand: 'main' });
  // Righteous Fury: all threat x1.8, Holy x1.9 more (WoWSims 0bc8bf0).
  if (Math.abs(c.meter.threat - 1800) > 1e-6 || Math.abs(holyThreat - 1000 * 1.9 * 1.8 * 1.3) > 1e-6) failures.push(`Prot threat: Holy Strike ${holyThreat}, white ${c.meter.threat}; expected 4446 and 1800`);
}
// Shockadin: Holy Shock about every 10 s.
{
  const r = play(paladinShock, { build: 'shockadin', options: { lockMana: true } });
  const shocks = r.used.holyShock ?? 0;
  console.log(`Shockadin with locked mana: ${r.c.dps().toFixed(0)} DPS, ${shocks} Holy Shocks in 5 min`);
  if (shocks < 25) failures.push(`only ${shocks} Holy Shocks in 5 minutes`);
}

// ----------------------------------------------------------------- hunter
console.log('Hunter builds (5 min, own gear, priority list, default raid buffs):');
const HUNTER_MUST_USE: Record<string, string[]> = {
  mm: ['autoShot', 'aimedShot', 'serpentSting', 'arcaneShot', 'rapidFire', 'huntersMark'],
  'mm-fs': ['autoShot', 'aimedShot', 'serpentSting', 'sniperShot'],
  'mm-p1': ['autoShot', 'aimedShot', 'serpentSting'],
  'sv-ranged': ['autoShot', 'aimedShot', 'serpentSting'],
  bm: ['autoShot', 'aimedShot', 'serpentSting', 'arcaneShot', 'bestialWrath', 'intimidation', 'rapidFire'],
  'bm-fs': ['autoShot', 'aimedShot', 'serpentSting', 'bestialWrath'],
  sv: ['attack', 'raptorStrike', 'mongooseBite', 'striderKick', 'immolationTrap', 'huntersMark'],
  'sv-pet': ['attack', 'raptorStrike', 'mongooseBite', 'striderKick', 'summonHawk', 'wingClip'],
};
for (const sp of [hunterMm, hunterBm, hunterSv]) {
  for (const b of sp.builds ?? []) {
    const r = play(sp, { build: b.id });
    const missing = (HUNTER_MUST_USE[b.id] ?? []).filter((id) => !r.used[id]);
    const review = (sp.review?.(r.c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
    console.log(`  ${b.label.padEnd(58)} ${r.c.dps().toFixed(0).padStart(4)} DPS  ${review}`);
    if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
    if (!(r.c.dps() > 100)) failures.push(`${b.label}: ${r.c.dps().toFixed(0)} DPS`);
    if (r.c.player.resource < -1e-6) failures.push(`${b.label}: mana went negative`);
  }
}
// Auto Shot: the cycle runs every speed / haste, standing still; casts do not stop it (Forever rule).
{
  const r = play(hunterMm, { build: 'mm', options: { lockMana: true } });
  const k = r.c.counters;
  const floor = 300 / (r.c.stats.ranged!.speed / r.c.stats.rangedHaste!);
  console.log(`MM with locked mana: ${r.c.dps().toFixed(0)} DPS, ${k.autoShots} Auto Shots (quiver alone: ${floor.toFixed(0)}), Quick Shots ${k.quickShots ?? 0}`);
  if ((k.autoShots ?? 0) < floor * 0.97) failures.push(`only ${k.autoShots} Auto Shots in 5 min, expected at least ${floor.toFixed(0)}`);
  // Classic rule: casts clip the windup.
  const classic = play(hunterMm, { build: 'mm', options: { lockMana: true, classicAutoShot: true } });
  console.log(`MM, Classic Auto Shot rule: ${classic.c.dps().toFixed(0)} DPS, ${classic.c.counters.autoShots} Auto Shots, ${classic.c.counters.autoShotsClipped ?? 0} clipped by casts`);
  // Since Oct 28 the list only starts Aimed Shot when it fits before the next windup, so check the rule itself:
  // under the Classic rule an Aimed Shot started in the windup clips the shot.
  const clip = play(hunterMm, { build: 'mm', options: { lockMana: true, classicAutoShot: true }, seconds: 0 });
  const cc = clip.c;
  cc.use('autoShot');
  for (let i = 0; i < 200 && !cc.windup; i++) cc.update(0.05);
  cc.use('aimedShot');
  for (let i = 0; i < 100 && cc.casting; i++) cc.update(0.05);
  if (!((cc.counters.autoShotsClipped ?? 0) > 0)) failures.push('under the Classic Auto Shot rule an Aimed Shot in the windup did not clip the shot');
}
// Moving during the windup cancels it; the dead zone stops Auto Shot.
{
  const c = new Combat(hunterMm, { ...(hunterMm.defaultOptions ?? {}) });
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.player.z = -12 * 0.9144;
  c.reset();
  c.startAutoShot();
  c.update(0.05);
  if (!c.windup) failures.push('Auto Shot did not start its windup at 12 yards');
  c.player.moving = true;
  c.update(0.05);
  if (c.windup || !(c.counters.autoShotsInterrupted > 0)) failures.push('moving did not cancel the Auto Shot windup');
  c.player.moving = false;
  c.player.z = -6 * 0.9144;
  for (let i = 0; i < 100; i++) c.update(0.05);
  if (c.counters.autoShots) failures.push(`Auto Shot fired from the dead zone (${c.counters.autoShots} shots at 6 yards)`);
  c.player.z = -12 * 0.9144;
  for (let i = 0; i < 60; i++) c.update(0.05);
  if (!(c.counters.autoShots > 0)) failures.push('Auto Shot did not resume after leaving the dead zone');
}
// The pet: Bite about every 10 s, Claw with spare Focus.
{
  const r = play(hunterBm, { build: 'bm', options: { lockMana: true } });
  const rows = r.c.meter.rows;
  const bites = (rows.get('petBite')?.hits ?? 0) + (rows.get('petBite')?.misses ?? 0);
  const claws = (rows.get('petClaw')?.hits ?? 0) + (rows.get('petClaw')?.misses ?? 0);
  const pet = ['petMelee', 'petClaw', 'petBite', 'hawk', 'hawkDive'].reduce((a, id) => a + (rows.get(id)?.total ?? 0), 0);
  console.log(`BM with locked mana: ${r.c.dps().toFixed(0)} DPS, pet and hawks ${((pet / r.c.meter.total) * 100).toFixed(0)}%, ${bites} Bites and ${claws} Claws in 5 min`);
  // Autocast never waits for Bite's Focus (WoWSims, from logs): Claw takes the Focus as it comes, about one every 2.5 sec.
  if (bites > 10 || claws < 110) failures.push(`pet used ${bites} Bites and ${claws} Claws in 5 min, expected Claw about every 2.5 sec`);
  if (claws < 60) failures.push(`pet used Claw only ${claws} times in 5 min`);
}
// Melee weaving: a scripted hunter follows the cues (step in, Raptor Strike, step out) at running speed.
{
  // WoWSims' weave build and set (a 3.3 sec crossbow); its turret set's 1.8 sec bow leaves no time to step in.
  const weaveRun = (weave: boolean, rule: string, build = 'sv-weave') => {
    const r = play(hunterMm, { build, seconds: 0, options: { lockMana: true, meleeWeaving: weave, autoShotReset: rule } });
    const c = r.c;
    for (let t = 0; t < 180; t += 0.05) {
      const cue = hunterMm.cue?.(c)?.text;
      const dir = cue === 'Step in' ? 1 : cue === 'Step out' ? -1 : 0;
      c.player.moving = dir !== 0;
      c.player.z += dir * 7 * 0.9144 * c.moveSpeed() * 0.05;
      const id = hunterMm.suggest?.(c);
      if (id) c.use(id);
      c.update(0.05);
    }
    return c;
  };
  const still = weaveRun(false, 'beta');
  const line = (name: string, c: Combat) => {
    const k = c.counters;
    return `${name} ${c.dps().toFixed(0)} DPS (${k.weaveRaptor ?? 0} Raptor, ${k.weaveWhite ?? 0} white, Auto Shot lost ${((k.autoShotDelay ?? 0) + (k.autoShotHeld ?? 0)).toFixed(1)} s, dead zone ${(k.deadZone ?? 0).toFixed(1)} s)`;
  };
  const classic = weaveRun(true, 'classic');
  const beta = weaveRun(true, 'beta');
  console.log(`Melee weaving, SV Weave, 3 min, locked mana: no weaving ${still.dps().toFixed(0)} DPS | ${line('Classic rule', classic)} | ${line('beta rule', beta)}`);
  // The rotation keeps casting, so windows are rare (Aimed, Quick Shots and Rapid Fire close them), as the research expects.
  if (!((classic.counters.weaveRaptor ?? 0) >= 5)) failures.push('the weaving cues led to few Raptor Strikes under the Classic rule');
  if ((classic.counters.autoShotHeld ?? 0) > 2) failures.push(`Classic weaving held Auto Shot ${(classic.counters.autoShotHeld ?? 0).toFixed(1)} s`);
  if (!(beta.counters.autoShotResets > 0)) failures.push('the beta rule never reset Auto Shot');
  // foreversim's ranged build with Survival talents: no Quick Shots to close windows, Raptor crits 2.3x and costs 75% less.
  const svStill = weaveRun(false, 'classic', 'sv-ranged');
  const svWeave = weaveRun(true, 'classic', 'sv-ranged');
  console.log(`  Survival talents, ranged rotation (foreversim): no weaving ${svStill.dps().toFixed(0)} DPS | ${line('Classic rule', svWeave)}`);
  // gunba's SV Weave: the cycle presses Raptor Strike, not just white swings, and is back in time for every shot.
  const svCycle = weaveRun(true, 'classic', 'sv-weave');
  console.log(`  SV Weave: ${line('Classic rule', svCycle)}`);
  if ((svCycle.counters.weaveRaptor ?? 0) < 9) failures.push(`SV Weave pressed Raptor Strike only ${svCycle.counters.weaveRaptor ?? 0} times in 3 minutes`);
  if ((svCycle.counters.autoShotHeld ?? 0) > 3) failures.push(`SV Weave held Auto Shot ${(svCycle.counters.autoShotHeld ?? 0).toFixed(1)} s`);
}

// Any hunter can step in and out, whatever the build: both autos stay on, the distance picks which one fires, and the rings show it.
{
  const stand = (c: Combat, seconds: number, yards: number) => { c.player.z = -yards * 0.9144; for (let t = 0; t < seconds; t += 0.05) c.update(0.05); };
  const hits = (c: Combat, source: string) => c.meter.rows.get(source)?.hits ?? 0;
  const ranged = play(hunterMm, { build: 'mm', seconds: 0, options: { lockMana: true } }).c;
  ranged.use('autoShot');
  stand(ranged, 6, 12);
  const firstShots = hits(ranged, 'autoShot');
  if (hunterMm.cue?.(ranged)) failures.push('A build without the weaving helper was asked to step in');
  stand(ranged, 0.1, 6);
  if (hunterMm.cue?.(ranged)) failures.push('A build without the weaving helper got a cue on the way in');
  stand(ranged, 6, 3);
  if (hits(ranged, 'melee_mh') === 0) failures.push('A ranged build could not swing after stepping in');
  stand(ranged, 6, 12);
  if (firstShots === 0 || hits(ranged, 'autoShot') <= firstShots) failures.push('Auto Shot did not carry on after stepping back out');
  const melee = play(hunterSv, { build: 'sv', seconds: 0, options: { lockMana: true } }).c;
  melee.use('attack');
  stand(melee, 6, 2);
  if (hits(melee, 'melee_mh') === 0) failures.push('Melee Survival did not swing');
  stand(melee, 6, 12);
  if (hits(melee, 'autoShot') === 0) failures.push('Melee Survival did not shoot after stepping out');
  for (const [name, sp, c] of [['ranged', hunterMm, ranged], ['melee', hunterSv, melee]] as const) {
    if (sp.rings?.(c).length !== 2) failures.push(`The ${name} build has no range rings`);
  }
  console.log(`  Stepping in and out without the helper: Marksmanship ${hits(ranged, 'melee_mh')} swings and ${hits(ranged, 'autoShot')} shots, melee Survival ${hits(melee, 'melee_mh')} swings and ${hits(melee, 'autoShot')} shots`);
}

// Pets as in WoW: they run to the target and hit only there; orders and modes decide when they go.
{
  const PET_SOURCES = ['petMelee', 'petClaw', 'petBite', 'lashOfPain', 'firebolt'];
  /** Plays a few seconds and returns when the owner and the pet first hit. */
  const watch = (sp: Spec, opts: Parameters<typeof play>[1], extra?: (c: Combat) => void) => {
    let owner = -1, pet = -1;
    const r = play(sp, { ...opts, seconds: 0 });
    r.c.on('damage', (h) => {
      if (PET_SOURCES.includes(h.source)) { if (pet < 0) pet = r.c.t; } else if (owner < 0) owner = r.c.t;
    });
    extra?.(r.c);
    for (let t = 0; t < (opts?.seconds ?? 20); t += 0.05) {
      const id = sp.suggest?.(r.c);
      if (id) r.c.use(id);
      r.c.update(0.05);
    }
    return { ...r, owner, pet };
  };
  const bm = watch(hunterBm, { build: 'bm', seconds: 20 });
  console.log(`Pet from 12 yards: you hit at ${bm.owner.toFixed(1)} s, the pet at ${bm.pet.toFixed(1)} s`);
  // It leaves on your first attack (t = 0) and needs about 1 s to run into melee range.
  if (!(bm.pet >= 0.9)) failures.push(`the pet hit at ${bm.pet.toFixed(2)} s, before it could run from 12 yards`);
  const passive = watch(hunterBm, { build: 'bm', seconds: 10, options: { petMode: 'passive' } });
  if (passive.pet >= 0) failures.push('a passive pet attacked without an order');
  const ordered = watch(hunterBm, { build: 'bm', seconds: 10, options: { petMode: 'passive' } }, (c) => c.use('petAttackOrder'));
  if (!(ordered.pet > 0)) failures.push('the Attack order did not send a passive pet');
  const defensive = watch(hunterBm, { build: 'bm', seconds: 10, options: { petMode: 'defensive' } });
  if (defensive.pet >= 0) failures.push('a defensive pet attacked a dummy that never hit you');
  const back = play(hunterBm, { build: 'bm', seconds: 10, options: { petMode: 'defensive' } });
  back.c.use('petAttackOrder');
  for (let t = 0; t < 4; t += 0.05) back.c.update(0.05);
  back.c.use('petFollowOrder');
  for (let t = 0; t < 4; t += 0.05) back.c.update(0.05);
  const home = Math.hypot(back.c.pet.x - back.c.player.x, back.c.pet.z - back.c.player.z);
  if (back.c.pet.attacking || home > 1.5) failures.push(`Follow did not bring the pet back (${home.toFixed(1)} m from you)`);
  // Assist: Follow sticks while Auto Shot keeps firing; your next shot sends the pet again.
  const assist = play(hunterBm, { build: 'bm', seconds: 0 });
  assist.c.use('autoShot');
  for (let t = 0; t < 4; t += 0.05) assist.c.update(0.05);
  assist.c.use('petFollowOrder');
  for (let t = 0; t < 4; t += 0.05) assist.c.update(0.05);
  if (assist.c.pet.order !== 'follow' || assist.c.pet.attacking) failures.push('Auto Shot alone sent the pet back after Follow');
  assist.c.use('arcaneShot');
  if (assist.c.pet.order !== 'attack') failures.push('an Arcane Shot did not send the assisting pet again');
  const far = watch(warlockDemonology, { build: 'pact', seconds: 20, options: { demon: 'imp' } }, (c) => { c.player.z = -40 * 0.9144; c.use('petAttackOrder'); });
  const impToDummy = Math.hypot(far.c.pet.x, far.c.pet.z) / 0.9144;
  console.log(`Imp sent from 40 yards: it casts from ${impToDummy.toFixed(0)} yards, first Firebolt at ${far.pet.toFixed(1)} s`);
  if (impToDummy > 30.5 || far.pet < 0) failures.push(`the Imp did not close to casting range (${impToDummy.toFixed(1)} yd)`);
}

// ----------------------------------------------------------------- priest
console.log('Priest builds (5 min, own gear, priority list, default raid buffs):');
const PRIEST_MUST_USE: Record<string, string[]> = {
  shadow: ['mindFlay', 'mindBlast', 'shadowWordPain', 'devouringPlague', 'shadowWordDeath', 'innerFocus'],
  'shadow-community': ['mindFlay', 'mindBlast', 'shadowWordPain', 'devouringPlague', 'shadowWordDeath'],
  'shadow-fs': ['mindFlay', 'mindBlast', 'shadowWordPain', 'shadowWordDeath'],
  smite: ['smite', 'holyFire', 'penance', 'powerInfusion', 'shadowWordPain'],
  'smite-launch': ['smite', 'holyFire'],
  'smite-hybrid': ['smite', 'holyFire', 'mindBlast', 'shadowWordPain'],
};
for (const sp of [priestShadow, priestSmite]) {
  for (const b of sp.builds ?? []) {
    const r = play(sp, { build: b.id });
    const missing = (PRIEST_MUST_USE[b.id] ?? []).filter((id) => !r.used[id]);
    const review = (sp.review?.(r.c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
    console.log(`  ${b.label.padEnd(58)} ${r.c.dps().toFixed(0).padStart(4)} DPS  ${review}`);
    if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
    if (!(r.c.dps() > 100)) failures.push(`${b.label}: ${r.c.dps().toFixed(0)} DPS`);
  }
}
// Mind Flay: three ticks over 3 s, one hit roll; Shadow Weaving reaches 5 stacks; Death hurts you.
{
  const r = play(priestShadow, { build: 'shadow', options: { lockMana: true } });
  const c = r.c;
  const flay = c.meter.rows.get('mindFlay')!;
  console.log(`Shadow with locked mana: ${c.dps().toFixed(0)} DPS, Mind Flay ${flay.hits} ticks (${flay.misses} resisted casts), ${c.counters['clipped:mindFlay'] ?? 0} clipped, Death backlash ${c.counters.deathBacklash ?? 0}`);
  if ((c.aura(c.target, 'shadowWeaving')?.stacks ?? 0) !== 5) failures.push('Shadow Weaving is not at 5 stacks after 5 minutes');
  if (!(c.counters.deathBacklash > 0)) failures.push('Shadow Word: Death never hurt the priest');
  if (c.player.health < 0) failures.push('priest health went negative');
}
{
  const r = play(priestSmite, { build: 'smite', options: { lockMana: true } });
  const k = r.c.counters;
  const hf = (k['uptime:target:holyFire'] ?? 0) / (k.combatTime ?? 1);
  console.log(`Smite with locked mana: ${r.c.dps().toFixed(0)} DPS, Holy Fire uptime ${Math.round(hf * 100)}%, ${(r.c.meter.rows.get('penance')?.hits ?? 0)} Penance bolts`);
  if (hf < 0.65) failures.push(`Holy Fire uptime ${Math.round(hf * 100)}%, expected 65%+ for Power in Light`);
}

// ------------------------------------------------------------------- mage
console.log('Mage builds (5 min, own gear, priority list, default raid buffs):');
const MAGE_MUST_USE: Record<string, string[]> = {
  arcane: ['arcaneBlast', 'arcaneWrath', 'arcaneMissiles', 'arcanePower', 'presenceOfMind'],
  'arcane-fire': ['arcaneBlast', 'arcaneWrath', 'arcaneMissiles'],
  'arcane-ms': ['arcaneBlast', 'arcaneWrath', 'arcaneMissiles'],
  'arcane-fs': ['arcaneBlast', 'arcaneWrath', 'arcaneMissiles'],
  fire: ['scorch', 'fireBlast', 'pyroblast', 'combustion'],
  'fire-fs': ['scorch', 'fireBlast', 'pyroblast', 'combustion'],
  'fire-ms': ['scorch', 'fireBlast', 'pyroblast'],
  'fire-frost': ['frostfireBolt', 'fireBlast', 'pyroblast'],
  frost: ['frostbolt', 'iceLance', 'coneOfCold', 'iceBarrier', 'coldSnap'],
  'arcane-frost': ['frostbolt', 'iceLance', 'arcaneMissiles', 'arcaneBlast'],
  'frost-ms': ['frostbolt', 'iceLance', 'arcaneMissiles'],
  'frost-p1': ['frostbolt'],
};
for (const sp of [mageArcane, mageFire, mageFrost]) {
  for (const b of sp.builds ?? []) {
    const r = play(sp, { build: b.id });
    const missing = (MAGE_MUST_USE[b.id] ?? []).filter((id) => !r.used[id]);
    const review = (sp.review?.(r.c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
    console.log(`  ${b.label.padEnd(58)} ${r.c.dps().toFixed(0).padStart(4)} DPS  ${review}`);
    if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
    if (!(r.c.dps() > 100)) failures.push(`${b.label}: ${r.c.dps().toFixed(0)} DPS`);
  }
}
// Arcane (Oct 15): Arcane Blast's stacks last 15 s from the first, nothing spends them, and each adds 15 % of
// Intellect as spell damage; Arcane Wrath goes on cooldown; Missiles fire 5 separate missiles.
{
  const r = play(mageArcane, { build: 'arcane', options: { lockMana: true } });
  const k = r.c.counters;
  const missiles = r.c.meter.rows.get('arcaneMissiles');
  const wraths = (r.c.meter.rows.get('arcaneWrath')?.hits ?? 0) + (r.c.meter.rows.get('arcaneWrath')?.misses ?? 0);
  const up = (k['uptime:arcaneBlast'] ?? 0) / (k.combatTime ?? 1);
  console.log(`Arcane with locked mana: ${r.c.dps().toFixed(0)} DPS, ${missiles?.hits ?? 0} missiles hit, ${wraths} Arcane Wraths, Arcane Blast stacks up ${Math.round(up * 100)}%, Barrage ${k.missileBarrage ?? 0}/${k.barrageUsed ?? 0}`);
  // Stacks fall off 15 s after the first and take four casts to rebuild; Arcane Wrath fits about once per cycle.
  if (up < 0.6) failures.push(`Arcane Blast stacks up only ${Math.round(up * 100)}% of the fight`);
  if (wraths < 10) failures.push(`only ${wraths} Arcane Wraths in 5 minutes`);
}
{
  let s = 2024;
  const c = new Combat(mageArcane, { ...(mageArcane.defaultOptions ?? {}), lockMana: true });
  c.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  c.stats = structuredClone(mageArcane.builds?.find((b) => b.id === 'arcane')?.stats ?? mageArcane.stats);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.player.x = 0; c.player.z = -2; c.player.facing = 0;
  c.reset();
  const step = () => c.update(0.05);
  const cast = (id: string) => {
    c.use(id);
    step();
    while (c.casting || c.channeling || c.player.gcdEnd > c.t) step();
  };
  cast('arcaneBlast');
  const first = c.aura(c.player, 'arcaneBlast');
  const firstEnd = first?.end ?? 0;
  for (let i = 0; i < 4; i++) cast('arcaneBlast');
  const stacks = c.aura(c.player, 'arcaneBlast')?.stacks ?? 0;
  const end = c.aura(c.player, 'arcaneBlast')?.end ?? 0;
  cast('frostbolt');
  cast('arcaneMissiles');
  const kept = c.aura(c.player, 'arcaneBlast')?.stacks ?? 0;
  if (stacks !== 4 || Math.abs(end - firstEnd) > 1e-9 || kept !== 4) failures.push(`Arcane Blast stacks: ${stacks} after five Blasts (4), timer ${end.toFixed(2)} vs first ${firstEnd.toFixed(2)}, ${kept} after Frostbolt and Missiles (4)`);
  // Since WoWSims' Nov 3 update each missile rolls Clearcasting; none of them rolls Missile Barrage.
  let clearcasts = 0;
  let barrages = 0;
  for (let i = 0; i < 150; i++) {
    c.use('arcaneMissiles');
    step();
    while (c.channeling) {
      const cc = c.counters.clearcasting ?? 0;
      const mb = c.counters.missileBarrage ?? 0;
      step();
      if ((c.counters.clearcasting ?? 0) > cc) clearcasts++;
      if ((c.counters.missileBarrage ?? 0) > mb) barrages++;
    }
    while (c.player.gcdEnd > c.t) step();
  }
  console.log(`Arcane Blast: ${stacks} stacks on the first one's timer, kept by other spells; from missiles in 150 casts ${clearcasts} Clearcasting, ${barrages} Missile Barrage`);
  if (!clearcasts) failures.push('Arcane Missiles missiles never rolled Clearcasting');
  if (barrages) failures.push(`${barrages} Missile Barrage procs from Arcane Missiles' missiles`);
}
// Frost (Oct 15): Winter's Chill feeds Cone of Cold within 10 yards; Ice Lance x3 on Fingers of Frost.
{
  const r = play(mageFrost, { build: 'frost', options: { lockMana: true }, distance: 9 });
  const k = r.c.counters;
  console.log(`Frost at 9 yards with locked mana: ${r.c.dps().toFixed(0)} DPS, ${k.fullCones ?? 0} Cones of Cold at 5 Winter's Chill, ${k.fingers ?? 0} Fingers charges`);
  if (!((k.fullCones ?? 0) > 5)) failures.push(`Frost cast only ${k.fullCones ?? 0} Cones of Cold at 5 Winter's Chill`);
}
// Spell queue: a press in the last 0.4 s of a cast goes off the moment the cast ends; earlier is an error;
// an interrupted cast drops the queued spell.
{
  const c = new Combat(mageFrost, { ...(mageFrost.defaultOptions ?? {}), lockMana: true });
  c.stats = structuredClone(mageFrost.stats);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.player.x = 0; c.player.z = -10; c.player.facing = 0;
  c.reset();
  const errors: string[] = [];
  c.on('error', (e) => errors.push(e));
  const until = (left: number) => { while (c.casting && c.casting.end - c.t > left) c.update(0.01); };
  c.use('frostbolt');
  until(0.6);
  c.use('frostbolt');
  const early = errors.length;
  until(0.3);
  c.use('frostbolt');
  const end = c.casting!.end;
  while (c.t < end + 0.001) c.update(0.01);
  const next = c.casting;
  if (early !== 1 || errors.length !== 1) failures.push(`spell queue: ${errors.length} errors (${early} for the early press); expected 1`);
  if (!next || Math.abs(next.start - end) > 1e-6) failures.push(`spell queue: the queued Frostbolt started at ${next?.start.toFixed(3)}, the cast ended at ${end.toFixed(3)}`);
  until(0.3);
  c.use('frostbolt');
  c.cancelCast();
  for (let i = 0; i < 50; i++) c.update(0.01);
  if (c.casting) failures.push('spell queue: a spell queued behind an interrupted cast still went off');
  console.log(`Spell queue: a press 0.3 s before the end starts the next cast ${next ? ((next.start - end) * 1000).toFixed(0) : '?'} ms after it`);
}
// Fire: Ignite rolls, Fire Vulnerability stays at 5, Pyroblast only with Heating Up.
{
  const r = play(mageFire, { build: 'fire', options: { lockMana: true } });
  const k = r.c.counters;
  const fv = (k['uptime:target:fireVulnerability'] ?? 0) / (k.combatTime ?? 1);
  console.log(`Fire with locked mana: ${r.c.dps().toFixed(0)} DPS, Ignite ${Math.round(r.c.meter.rows.get('ignite')?.total ?? 0)}, ${k.pyroblasts ?? 0} Pyroblasts, Fire Vulnerability uptime ${Math.round(fv * 100)}%`);
  if (fv < 0.9) failures.push(`Fire Vulnerability uptime ${Math.round(fv * 100)}%`);
  if (!(k.pyroblasts > 5)) failures.push('Fire cast almost no Pyroblasts');
}

// ---------------------------------------------------------------- warlock
console.log('Warlock builds (5 min, own gear, priority list, default raid buffs):');
const WARLOCK_MUST_USE: Record<string, string[]> = {
  affliction: ['shadowBolt', 'corruption', 'immolate', 'baneOfDoom', 'curseOfTheElements', 'lifeTap'],
  'affliction-deep': ['corruption', 'siphonLife', 'baneOfAgony', 'amplifyCurse', 'wrack', 'lifeTap'],
  'pact-fire': ['searingPain', 'corruption', 'immolate', 'baneOfDoom', 'lifeTap'],
  pact: ['shadowBolt', 'searingPain', 'corruption', 'immolate', 'baneOfDoom', 'lifeTap'],
  fire: ['incinerate', 'immolate', 'conflagrate', 'shadowburn', 'corruption', 'baneOfDoom', 'lifeTap'],
  ruin: ['shadowBolt', 'corruption', 'immolate', 'baneOfDoom', 'lifeTap'],
  'ruin-fs': ['shadowBolt', 'corruption', 'immolate', 'baneOfDoom'],
};
for (const sp of [warlockAffliction, warlockDemonology, warlockDestruction]) {
  for (const b of sp.builds ?? []) {
    const r = play(sp, { build: b.id });
    const missing = (WARLOCK_MUST_USE[b.id] ?? []).filter((id) => !r.used[id]);
    const review = (sp.review?.(r.c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
    console.log(`  ${b.label.padEnd(58)} ${r.c.dps().toFixed(0).padStart(4)} DPS  ${review}`);
    if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
    if (!(r.c.dps() > 100)) failures.push(`${b.label}: ${r.c.dps().toFixed(0)} DPS`);
    if (r.c.player.health <= 0) failures.push(`${b.label}: Life Tap killed the warlock`);
  }
}
// Affliction: DoTs stay up, Nightfall procs get used, Doom lands every minute, Life Tap pays for it.
{
  const r = play(warlockAffliction, { build: 'affliction' });
  const k = r.c.counters;
  const time = k.combatTime ?? 1;
  const up = (id: string) => (k[`uptime:target:${id}`] ?? 0) / time;
  const doom = r.c.meter.rows.get('baneOfDoom');
  console.log(`Affliction: Corruption ${Math.round(up('corruption') * 100)}%, Immolate ${Math.round(up('immolate') * 100)}%, Doom hits ${doom?.hits ?? 0}, Shadow Trance ${k.shadowTrance ?? 0}/${k.tranceUsed ?? 0}, ${k.lifeTaps ?? 0} Life Taps, health at the end ${Math.round(r.c.player.health)}`);
  if (up('corruption') < 0.85) failures.push(`Corruption uptime ${Math.round(up('corruption') * 100)}%`);
  if (!((doom?.hits ?? 0) >= 3)) failures.push('Bane of Doom landed fewer than 3 times in 5 minutes');
  if (r.c.aura(r.dummy, 'baneOfAgony') && r.c.aura(r.dummy, 'baneOfDoom')) failures.push('two Banes on one target');
  if (!(k.lifeTaps > 3)) failures.push('Affliction never needed Life Tap');
  if (!((k.tranceUsed ?? 0) > 0)) failures.push('Shadow Trance never used');
}
// Demonic Pact: the Succubus attacks and Demonic Brand adds hits; Destruction keeps both Shadow and Flame buffs.
{
  const r = play(warlockDemonology, { build: 'pact', options: { lockMana: true } });
  const pet = r.c.meter.rows.get('petMelee');
  const brand = r.c.meter.rows.get('demonicBrand');
  console.log(`Demonic Pact with locked mana: ${r.c.dps().toFixed(0)} DPS, Succubus ${pet?.hits ?? 0} swings (${Math.round(pet?.total ?? 0)}), Lash of Pain ${r.c.meter.rows.get('lashOfPain')?.hits ?? 0}, Brand ${brand?.hits ?? 0} hits`);
  if (!((pet?.hits ?? 0) > 100)) failures.push('the Succubus barely attacked');
  if (!((brand?.hits ?? 0) > 50)) failures.push('Demonic Brand barely fired');
  const f = play(warlockDestruction, { build: 'fire', options: { lockMana: true } });
  const k = f.c.counters;
  const time = k.combatTime ?? 1;
  console.log(`Shadow and Flame with locked mana: ${f.c.dps().toFixed(0)} DPS, Immolate ${Math.round((k['uptime:target:immolate'] ?? 0) / time * 100)}%, Flame buff ${Math.round((k['uptime:shadowFlameFire'] ?? 0) / time * 100)}%, Shadow buff ${Math.round((k['uptime:shadowFlameShadow'] ?? 0) / time * 100)}%`);
  if ((k['uptime:target:immolate'] ?? 0) / time < 0.85) failures.push('Shadow and Flame let Immolate drop');
}

// Revelation (WoWSims 161a620): on in the builds whose set carries it; a direct spell that does not crit gives the
// charge 8% of the time, and the next direct spell crits and spends it. Destruction's set carries none since WoWSims
// 933a712, so the option is turned on here.
{
  const on = play(warlockDestruction, { build: 'fire', options: { lockMana: true, revelation: true } });
  const off = play(warlockDestruction, { build: 'fire', options: { lockMana: true, revelation: false } });
  const gained = on.c.counters.revelation ?? 0;
  const spent = on.c.counters.revelationSpent ?? 0;
  console.log(`Revelation, Shadow and Flame, 5 min: ${gained} charges, ${spent} spent | off: ${off.c.counters.revelation ?? 0}`);
  if (!(gained >= 3 && spent >= gained - 1)) failures.push(`Revelation gave ${gained} charges and spent ${spent}`);
  if (off.c.counters.revelation) failures.push('Revelation fired with the option off');
  if (play(warlockAffliction, { build: 'affliction-deep', seconds: 30 }).c.options.revelation) failures.push('the Wrack build has Revelation on, its set has none');
}
// Demonic Sacrifice: without Demonic Pact it leaves no demon; with it the buff stays beside another demon,
// unless you summon the one you sacrificed. The Imp at your side throws Firebolts.
{
  const has = (r: ReturnType<typeof play>, id: string) => r.c.player.auras.has(id);
  const ruin = play(warlockDestruction, { build: 'ruin', seconds: 20, options: { sacrifice: 'voidwalker', demon: 'succubus' } });
  if (!has(ruin, 'felEnergy') || ruin.c.pet.out) failures.push('DS/Ruin with a Voidwalker sacrifice: expected Fel Energy and no demon out');
  const pactImp = play(warlockDemonology, { build: 'pact', seconds: 60, options: { sacrifice: 'imp', demon: 'succubus' } });
  if (!has(pactImp, 'burningShadow') || !pactImp.c.pet.out) failures.push('Demonic Pact did not keep Burning Shadow with the Succubus out');
  const same = play(warlockDemonology, { build: 'pact', seconds: 20, options: { sacrifice: 'succubus', demon: 'succubus' } });
  if (has(same, 'touchOfFire')) failures.push('Demonic Pact kept the buff of the demon summoned again');
  const imp = play(warlockDemonology, { build: 'pact', seconds: 120, options: { sacrifice: 'voidwalker', demon: 'imp', lockMana: true } });
  const fb = imp.c.meter.rows.get('firebolt');
  console.log(`Demonic Pact with the Imp out: ${imp.c.dps().toFixed(0)} DPS, ${fb?.hits ?? 0} Firebolts (${Math.round(fb?.total ?? 0)})`);
  if (!((fb?.hits ?? 0) > 40) || imp.c.meter.rows.get('petMelee')) failures.push('the Imp did not cast Firebolts (or the Succubus swung)');
  const fel = play(warlockDestruction, { build: 'ruin', seconds: 20, options: { sacrifice: 'felhunter' } });
  if (!has(fel, 'felStamina')) failures.push('Felhunter sacrifice did not give Fel Stamina');
  const aff = play(warlockAffliction, { build: 'affliction', seconds: 20, options: { sacrifice: 'imp' } });
  if (has(aff, 'burningShadow') || !aff.c.pet.out) failures.push('Affliction (no Demonic Sacrifice) got a sacrifice buff or lost its demon');
}

// ----------------------------------------------------------------- shaman
console.log('Shaman builds (5 min, own gear, priority list, default raid buffs):');
const SHAMAN_MUST_USE: Record<string, string[]> = {
  elemental: ['lightningBolt', 'chainLightning', 'flameShock', 'searingTotem', 'manaSpringTotem', 'elementalMastery'],
  'elemental-fs': ['lightningBolt', 'chainLightning', 'flameShock', 'searingTotem', 'elementalMastery'],
  'elemental-60': ['lightningBolt', 'chainLightning', 'flameShock', 'searingTotem', 'elementalMastery'],
  stormcaller: ['lightningBolt', 'flameShock', 'earthShock', 'searingTotem'],
  'stormcaller-fs': ['lightningBolt', 'flameShock', 'searingTotem'],
  enhancement: ['stormstrike', 'earthShock', 'flameShock', 'fireNova', 'lightningBolt', 'magmaTotem', 'strengthOfEarthTotem', 'rageOfTheFarseer'],
  'enhancement-60': ['stormstrike', 'earthShock', 'flameShock', 'lightningBolt', 'magmaTotem'],
  'enhancement-fs': ['stormstrike', 'earthShock', 'lightningBolt', 'magmaTotem'],
  tank: ['stormstrike', 'earthShock', 'lightningShield', 'stoneskinTotem'],
};
for (const sp of [shamanElemental, shamanEnhancement, shamanTank]) {
  for (const b of sp.builds ?? []) {
    const r = play(sp, { build: b.id });
    const missing = (SHAMAN_MUST_USE[b.id] ?? []).filter((id) => !r.used[id]);
    const review = (sp.review?.(r.c) ?? []).map((x) => `${x.label}: ${x.value}`).join(' | ');
    console.log(`  ${b.label.padEnd(58)} ${r.c.dps().toFixed(0).padStart(4)} DPS${sp.tank || r.c.enemyAttacks.on ? ` ${r.c.tps().toFixed(0).padStart(4)} TPS` : ''}  ${review}`);
    if (missing.length) failures.push(`${b.label} never used ${missing.join(', ')}`);
    if (!(r.c.dps() > 100)) failures.push(`${b.label}: ${r.c.dps().toFixed(0)} DPS`);
  }
}
// Enhancement: Windfury Weapon, two attacks per proc, rolls beside the raid totem since build 70888; Maelstrom bolts; Stormstrike charges get spent.
{
  const r = play(shamanEnhancement, { build: 'enhancement', options: { lockMana: true, imbue: 'windfury' }, raid: ['windfury'] });
  const k = r.c.counters;
  const wf = r.c.meter.rows.get('windfuryWeapon');
  const totemSwings = r.c.meter.rows.get('melee_mh');
  console.log(`Enhancement with locked mana: ${r.c.dps().toFixed(0)} DPS, ${k.windfury ?? 0} Windfury procs (${(wf?.hits ?? 0) + (wf?.misses ?? 0)} attacks), ${k.maelstromBolts ?? 0} 5-stack Lightning Bolts, ${k.stormstrikeCharges ?? 0} Stormstrike charges spent and ${k.stormstrikeShocks ?? 0} Earth Shocks with the bonus, ${k.clearcasting ?? 0} Clearcasting`);
  if ((wf?.hits ?? 0) + (wf?.misses ?? 0) !== 2 * (k.windfuryWeapon ?? 0)) failures.push('Windfury Weapon did not give two attacks per proc');
  if (!((k.windfury ?? 0) > (k.windfuryWeapon ?? 0))) failures.push('the raid Windfury Totem never procced beside Windfury Weapon');
  if (!(k.windfury > 20)) failures.push('Windfury Weapon barely procced');
  if (!(k.maelstromBolts > 10)) failures.push('Enhancement cast few 5-stack Lightning Bolts');
  // Since Oct 21 Earth Shock takes the bonus without spending the charge: bolts spend it.
  if (!(k.stormstrikeCharges + k.stormstrikeShocks > 20)) failures.push('Stormstrike charges were rarely used');
  if (!(k.stormstrikeShocks > 5)) failures.push('Earth Shock never took the Stormstrike bonus');
  if (!totemSwings) failures.push('no melee swings');
  const ft = play(shamanEnhancement, { build: 'enhancement', options: { lockMana: true, imbue: 'flametongue' }, raid: [] });
  const ftRow = ft.c.meter.rows.get('flametongueWeapon');
  console.log(`Enhancement with Flametongue and its own Windfury Totem: ${ft.c.dps().toFixed(0)} DPS, Flametongue ${ftRow?.hits ?? 0} hits, ${ft.c.counters.windfury ?? 0} totem procs`);
  if (!((ftRow?.hits ?? 0) > 100)) failures.push('Flametongue Weapon barely hit');
  if (!((ft.c.counters.windfury ?? 0) > 10)) failures.push('the own Windfury Totem never procced');
}
// Elemental: Chain Lightning on cooldown, Searing Totem keeps attacking, Overload copies; mana runs out without a lock.
{
  const r = play(shamanElemental, { build: 'elemental', options: { lockMana: true } });
  const k = r.c.counters;
  const time = k.combatTime ?? 1;
  console.log(`Elemental with locked mana: ${r.c.dps().toFixed(0)} DPS, Flame Shock ${Math.round((k['uptime:target:flameShock'] ?? 0) / time * 100)}%, Searing ${Math.round((k['uptime:searingTotem'] ?? 0) / time * 100)}%, ${r.c.meter.rows.get('chainLightning')?.hits ?? 0} Chain Lightning hits, ${k.overloads ?? 0} Overloads`);
  if ((k['uptime:searingTotem'] ?? 0) / time < 0.9) failures.push('Searing Totem was not kept up');
  // Since WoWSims 0bc8bf0 Elemental casts Chain Lightning on one target whenever Lightning Mastery is down.
  if (!((r.c.meter.rows.get('chainLightning')?.hits ?? 0) > 5)) failures.push('few Chain Lightnings');
  if (!((k.overloads ?? 0) > 20)) failures.push('Lightning Overload at 30% barely fired');
  if (r.c.ability('lavaBurst')) failures.push('Lava Burst is still a spell');
  const tank = play(shamanTank, { build: 'tank' });
  console.log(`Off-tank: ${tank.c.dps().toFixed(0)} DPS, ${tank.c.tps().toFixed(0)} TPS, ${tank.c.meter.rows.get('lightningShield')?.hits ?? 0} Lightning Shield orbs, ${tank.c.counters.stormstrikeResets ?? 0} Stormstrike resets`);
  if (!((tank.c.meter.rows.get('lightningShield')?.hits ?? 0) > 10)) failures.push('Lightning Shield orbs barely fired');
}

// ------------------------------------------------- the hotfixes of November
{
  // Warlock: Wrack is the filler of its list, Shadow and Flame gives 4% a point.
  const wrack = play(warlockAffliction, { build: 'affliction-deep', options: { lockMana: true } });
  const wrackRow = wrack.c.meter.rows.get('wrack');
  if (!((wrackRow?.hits ?? 0) > 60)) failures.push(`Wrack ticked ${wrackRow?.hits ?? 0} times in 5 min`);
  if (wrack.used.baneOfDoom || !wrack.used.baneOfAgony || !wrack.used.amplifyCurse) failures.push('Affliction with Wrack did not keep Bane of Agony with Amplify Curse on one target');
  // Since build 70888 the channel makes Corruption tick twice as fast: more ticks than one every 3 sec.
  const corruptionTicks = wrack.c.meter.rows.get('corruption')?.hits ?? 0;
  console.log(`Affliction with Wrack: ${wrackRow?.hits ?? 0} Wrack ticks, ${corruptionTicks} Corruption ticks in 5 min`);
  if (!(corruptionTicks > 115)) failures.push(`Corruption ticked ${corruptionTicks} times in 5 min under Wrack`);
  // Re-timing on the DoT's grid: the normal ticks stay, the half points from the start of the channel tick too, the one
  // at its start included and the one at its end left out (WoWSims 933a712, EV-0085), and every tick is full. An end and
  // a recast at the same instant tick that point once.
  const retime = (changes: [number, number][]) => {
    const r = play(warlockAffliction, { seconds: 0 });
    const ticks: [number, number][] = [];
    r.c.applyAura(r.dummy, { id: 'probe', name: 'Probe', icon: 'corruption', duration: 18, period: 3, onTick: (cc) => ticks.push([cc.t, 1]) });
    // Scheduled ahead, as a channel's end is at its start: at the same instant they run before the DoT's own tick.
    for (const [at, period] of changes) r.c.schedule(at, () => r.c.setTickPeriod(r.dummy, 'probe', period));
    for (let i = 0; i < 400; i++) r.c.update(0.05);
    return ticks;
  };
  const sped = retime([[4.5, 1.5], [10.5, 3]]).map(([t]) => t.toFixed(2)).join(' ');
  if (sped !== '3.00 4.50 6.00 7.50 9.00 12.00 15.00 18.00') failures.push(`a sped-up DoT ticked at ${sped}`);
  const recast = retime([[4.5, 1.5], [10.5, 3], [10.5, 1.5], [16.5, 3]]).map(([t]) => t.toFixed(2)).join(' ');
  if (recast !== '3.00 4.50 6.00 7.50 9.00 10.50 12.00 13.50 15.00 18.00') failures.push(`a DoT under two channels back to back ticked at ${recast}`);
  const late = retime([[16.5, 1.5]]).map(([t, share]) => `${t.toFixed(2)}${share < 1 ? 'x' : ''}`).join(' ');
  if (late !== '3.00 6.00 9.00 12.00 15.00 16.50 18.00') failures.push(`a DoT sped up near its end ticked at ${late}`);
  // Cat: the November strikes.
  if (D_DRUID.shred.percent !== 2 || D_DRUID.claw.percent !== 1.4 || D_DRUID.ravage.percent !== 4.35) failures.push('Shred, Claw or Ravage kept its old weapon share');
}
{
  // Rogue: Shank gives energy and cannot miss, Poised takes energy off the first ability, Death Mark pays out what it stored.
  const combat = play(rogue, { build: 'combat-gs', seconds: 0 }).c;
  const ss = combat.cost(combat.ability('sinisterStrike')!);
  combat.removeAura(combat.player, 'poised');
  if (combat.cost(combat.ability('sinisterStrike')!) - ss !== 20) failures.push('Poised with Composure 2/2 did not take 20 Energy off the first ability');
  const subtle = play(rogue, { build: 'hemo-gs' });
  const mark = subtle.c.meter.rows.get('deathMark');
  if (!((mark?.hits ?? 0) > 5)) failures.push(`Death Mark paid out ${mark?.hits ?? 0} times in 5 min`);
  if (!((subtle.c.counters.bootKnife ?? 0) > 5)) failures.push('Boot Knife barely fired');
  const venom = play(rogue, { build: 'combat-venom' });
  if (!venom.used.shank) failures.push('Combat Venom never used Shank');
  if (venom.c.ability('venom')) failures.push('Venom is still a finisher');
  if (spec.builds!.length !== 6) failures.push(`${spec.builds!.length} Rogue builds, WoWSims has 6`);
}
{
  const fury = play(warrior, { build: 'fury-dw', seconds: 0 }).c;
  const ability = (id: string) => fury.ability(id)!;
  const time = (x: unknown, c: Combat) => (typeof x === 'function' ? (x as (cc: Combat) => number)(c) : x as number);
  if (time(ability('whirlwind').cooldown, fury) !== 8) failures.push(`Improved Whirlwind 2/2: Whirlwind cooldown ${time(ability('whirlwind').cooldown, fury)}, want 8`);
  const arms = play(warrior, { build: 'arms-2h', seconds: 0 }).c;
  if (time(arms.ability('slam')!.cooldown, arms) !== 10) failures.push(`Improved Slam 2/2: Slam cooldown ${time(arms.ability('slam')!.cooldown, arms)}, want 10`);
  const swings = play(warrior, { build: 'fury-dw' });
  if (!(swings.c.counters.recklessSwingsRage > 100)) failures.push(`Reckless Swings gave ${swings.c.counters.recklessSwingsRage ?? 0} rage in 5 min`);
  const elemental = play(shamanElemental, { build: 'elemental-fs', seconds: 0 }).c;
  if (elemental.ability('elementalMastery')!.name !== 'Lightning Mastery') failures.push('Elemental Mastery was not renamed');
  // Mental Dexterity 3/3 turns 150% of the sheet's Intellect into attack power; the older sheets already count it.
  const enh = play(shamanEnhancement, { build: 'enhancement', seconds: 0 }).c;
  // Ancestral Knowledge 5/5 adds 10% of the sheet's Intellect (WoWSims 0bc8bf0).
  const enhInt = (Number(enh.options.mana) - 1240) / 15 + 0.1 * (enh.stats.attributes?.intellect ?? 0);
  if (Math.abs(enh.mod.attackPower - 1.5 * enhInt) > 1) failures.push(`Mental Dexterity gave ${enh.mod.attackPower} attack power, want ${1.5 * enhInt}`);
  if (play(shamanEnhancement, { build: 'enhancement-fs', seconds: 0 }).c.mod.attackPower !== 0) failures.push('Mental Dexterity counted twice on an older sheet');
  // Poised: the first cat ability costs 10 Energy less, then it is spent.
  const cat = play(druidCat, { build: 'cat', seconds: 0 }).c;
  const shred = cat.cost(cat.ability('shred')!);
  cat.removeAura(cat.player, 'poised');
  if (cat.cost(cat.ability('shred')!) - shred !== 10) failures.push('Poised did not take 10 Energy off the first ability');
}

// ----------------------------------------------------------- raid effects
// Armor debuffs: one per slot (Sunder and Expose Armor share one), different slots add up.
{
  const c = new Combat(rogue);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.raid = new Set(['sunderArmor', 'faerieFire', 'curseOfRecklessness']);
  c.reset();
  const expected = (3731 - 2250 - 505 - 640) / (3731 - 2250 - 505 - 640 + 5500);
  if (Math.abs(c.armorReduction(dummy) - expected) > 1e-9) failures.push(`armor with Sunder, Faerie Fire and Curse of Recklessness ${c.armorReduction(dummy)}, expected ${expected}`);
  c.applyAura(dummy, { id: 'exposeArmor', name: 'Expose Armor', icon: 'exposeArmor', duration: 30, armor: 1700, armorSlot: 'major' });
  if (Math.abs(c.armorReduction(dummy) - expected) > 1e-9) failures.push('a weaker Expose Armor stacked with Sunder Armor');
}
// Curse of the Elements: +10 % to magic hits (a rogue's Nature poisons too), physical hits untouched.
{
  const c = new Combat(rogue);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.raid = new Set(['curseOfElements']);
  c.reset();
  const seen: number[] = [];
  c.on('damage', (h) => seen.push(h.amount));
  c.deal({ target: dummy, source: 'instantPoison', outcome: 'hit', school: 'nature', amount: 1000, white: false });
  c.deal({ target: dummy, source: 'melee_mh', outcome: 'hit', school: 'physical', amount: 1000, white: true, hand: 'main' });
  if (seen[0] !== 1100 || seen[1] !== 1000) failures.push(`Curse of the Elements: nature ${seen[0]}, physical ${seen[1]}, expected 1100 and 1000`);
}
// Windfury Totem (WoWSims 161a620): main-hand attacks only, 0.1 s apart; its strike gives a warrior a swing's rage.
{
  const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}) });
  c.stats = structuredClone(warrior.stats);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.raid = new Set(['windfury']);
  c.reset();
  // The first roll after a hit is Windfury's (10 < 20 %); every later roll is 95 (a plain hit on the table).
  let calls = 0;
  c.random = () => (calls++ === 0 ? 0.1 : 0.95);
  const white = (hand: 'main' | 'off') => {
    calls = 0;
    c.deal({ target: dummy, source: hand === 'main' ? 'melee_mh' : 'melee_oh', outcome: 'hit', school: 'physical', amount: 100, white: true, hand, weaponStrike: true });
  };
  white('off');
  if (c.counters.windfury) failures.push('Windfury procced from an off-hand hit');
  const before = c.player.resource;
  white('main');
  if (c.counters.windfury !== 1) failures.push(`Windfury procs after a main-hand hit: ${c.counters.windfury ?? 0}, expected 1`);
  if (!(c.player.resource - before > 3.46 * c.stats.mainHand.speed * 1.5)) failures.push('the Windfury strike gave no rage');
  if (!c.meter.rows.get('windfuryTotem')?.hits) failures.push('the Windfury strike is not a row of its own');
  white('main');
  if (c.counters.windfury !== 1) failures.push('Windfury procced again inside its 0.1 s cooldown');
  c.update(0.2);
  white('main');
  if (c.counters.windfury !== 2) failures.push(`Windfury did not proc 0.2 s later: ${c.counters.windfury ?? 0} procs`);
  const fury = play(warrior, { build: 'fury-dw', raid: ['windfury', 'battleShout'] });
  const base = play(warrior, { build: 'fury-dw', raid: [] });
  // Since Oct 28 Fury spends rage on Hamstring for the extra procs, so the check is on main-hand damage (white swings and
  // the totem's strikes), not the total.
  const whiteMh = (r: typeof fury) => (r.c.meter.rows.get('melee_mh')?.total ?? 0) + (r.c.meter.rows.get('windfuryTotem')?.total ?? 0);
  console.log(`Fury with Windfury Totem: ${fury.c.dps().toFixed(0)} DPS (${fury.c.counters.windfury ?? 0} procs, ${fury.used.hamstring ?? 0} Hamstrings), main-hand white and strikes ${Math.round(whiteMh(fury))} vs ${Math.round(whiteMh(base))} without`);
  if (!(whiteMh(fury) > whiteMh(base) * 1.1)) failures.push('Windfury Totem did not raise Fury main-hand damage');
  const cat = play(druidCat, { build: 'cat', raid: ['windfury', 'judgementOfWisdom'] });
  if (!((cat.c.counters.windfury ?? 0) > 20)) failures.push('Windfury Totem barely procced for a cat');
}

// WoWSims c5b3805.
{
  // Unbridled Wrath: Heroic Strike rolls it, Bloodthirst does not.
  const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}), build: 'fury-dw' });
  c.stats = structuredClone(warrior.stats);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.player.z = -2;
  c.reset();
  c.random = () => 0;
  c.deal({ target: dummy, source: 'heroicStrike', outcome: 'hit', school: 'physical', amount: 100, white: false, hand: 'main', weaponStrike: true });
  c.deal({ target: dummy, source: 'bloodthirst', outcome: 'hit', school: 'physical', amount: 100, white: false, hand: 'main', weaponStrike: true });
  if (c.counters.unbridledWrath !== 1) failures.push(`Unbridled Wrath from Heroic Strike and Bloodthirst: ${c.counters.unbridledWrath ?? 0}, expected 1`);

  // Fury goes to Battle Stance for Overpower, Rend or Spearing Strike only at 35 rage or less.
  let high = 0;
  play(warrior, { build: 'fury-dw', onSuggest: (id, cc) => { if (id === 'battleStance' && cc.player.resource > 35) high++; } });
  if (high) failures.push(`Fury went to Battle Stance above 35 rage ${high} times`);

  // Spearing Strike: 15 rage on any target since the Dec 15 tuning, and double damage to a Dragonkin or Giant.
  const dragon = play(warrior, { build: 'fury-dw', options: { giantDummy: true } });
  const plain = play(warrior, { build: 'fury-dw', options: { giantDummy: false } });
  const perHit = (r: typeof dragon) => { const row = r.c.meter.rows.get('spearingStrike'); return row && row.hits ? row.total / row.hits : 0; };
  console.log(`Fury's Spearing Strike: ${dragon.used.spearingStrike ?? 0} on a Dragonkin (${Math.round(perHit(dragon))} each), ${plain.used.spearingStrike ?? 0} on another dummy (${Math.round(perHit(plain))} each)`);
  for (const r of [dragon, plain]) {
    if (!((r.used.spearingStrike ?? 0) > 5)) failures.push('Fury barely used Spearing Strike');
    if (r.c.counters.spearingRage !== 15 * (r.used.spearingStrike ?? 0)) failures.push(`Spearing Strike gave ${r.c.counters.spearingRage} rage in ${r.used.spearingStrike} uses, expected 15 each`);
  }
  if (!(perHit(dragon) > perHit(plain) * 1.6)) failures.push('Spearing Strike did not deal double to a Dragonkin');

  // Enrage: 2 % a point after a hit, 5 % after a critical strike, which a hit replaces only in its last 3 seconds.
  {
    const e = new Combat(warrior, { ...(warrior.defaultOptions ?? {}), build: 'fury-dw' });
    e.reset();
    e.random = () => 0.01;
    const taken = (outcome: 'hit' | 'crit') => { e.onIncoming.forEach((f) => f({ attacker: dummy, outcome, raw: 100, amount: 100, blocked: 0, absorbed: 0 })); return Math.round(((e.aura(e.player, 'enrage')?.damageDone ?? 1) - 1) * 100); };
    const points = 3;   // fury-dw's Enrage
    const seen = [taken('hit'), taken('crit'), taken('hit')];
    e.t += 10;
    seen.push(taken('hit'));
    const want = [2 * points, 5 * points, 5 * points, 2 * points];
    if (seen.join() !== want.join()) failures.push(`Enrage after hit, crit, hit, late hit: ${seen}, expected ${want}`);
  }

  // Shank strikes with the off hand: the off hand's poison rolls on it.
  const r = new Combat(rogue, { ...(rogue.defaultOptions ?? {}), build: 'combat-gs', poisonMH: 'none', poisonOH: 'instant' });
  r.stats = structuredClone(rogue.builds!.find((b) => b.id === 'combat-gs')!.stats);
  const d2: Unit = { ...dummy, auras: new Map() };
  r.targets = [d2];
  r.target = d2;
  r.player.z = -2;
  r.reset();
  r.random = () => 0.01;
  r.use('shank');
  // The poison rolls (at this random number its own hit is resisted, which still shows as a row).
  if (!r.meter.rows.has('instantPoison')) failures.push("Shank did not roll the off hand's poison");

  // Two-Handed Weapon Specialization raises all Holy damage with a two-hander: Exorcism as much as Holy Strike.
  const p = play(paladinRet, { build: 'ret', seconds: 1 });
  const withTwoHander = holyDamage(p.c, p.dummy, 'exorcism', 1000, 0, 'hit');
  p.c.stats.mainHand = { ...p.c.stats.mainHand, twoHand: false };
  const withOneHander = holyDamage(p.c, p.dummy, 'exorcism', 1000, 0, 'hit');
  if (!(withTwoHander > withOneHander)) failures.push(`Two-Handed Weapon Specialization left Exorcism out: ${withTwoHander} with a two-hander, ${withOneHander} without`);

  // Revelation on the Arcane set: the first missile of Arcane Missiles that crits spends the charge.
  const arcane = play(mageArcane, { build: 'arcane', options: { lockMana: true } });
  const ak = arcane.c.counters;
  console.log(`Revelation, Arcane: ${ak.revelation ?? 0} charges, ${ak.revelationSpent ?? 0} spent`);
  if (!((ak.revelation ?? 0) > 3 && (ak.revelationSpent ?? 0) > 0)) failures.push('Revelation barely played on the Arcane set');
}

// The talent trees drawn in the UI (gunba's layout) read every build's talent string the same way the specs do.
for (const sp of SPECS) {
  const cls = classKey(sp.className);
  if (!treesOf(cls).length) { failures.push(`no talent layout for ${cls}`); continue; }
  for (const b of sp.builds ?? []) {
    if (!b.talentString) { failures.push(`${sp.id}/${b.id}: no talent string`); continue; }
    const drawn = pointsPerTree(cls, b.talentString);
    const decoded = b.trees.map((t) => t.points);
    if (drawn.join('/') !== decoded.join('/')) failures.push(`${sp.id}/${b.id}: the drawn trees show ${drawn.join('/')}, the spec reads ${decoded.join('/')}`);
    decode(cls, b.talentString).forEach((tree, i) => tree.forEach((r, j) => {
      const t = treesOf(cls)[i].talents[j];
      if (r > t.max) failures.push(`${sp.id}/${b.id}: ${t.name} at ${r}/${t.max}`);
    }));
  }
}
console.log(`Talent layouts checked for ${SPECS.reduce((n, s) => n + (s.builds?.length ?? 0), 0)} builds`);

// Talents of your own (Settings → Edit talents) are written in the drawn layout's order: a point on any
// drawn talent must reach the spec as that same talent.
{
  type Summary = { tree: string; points: number; talents: string[] }[];
  const read: Record<string, (s: string) => Summary> = {
    rogue: (s) => rogueTalents.summary(rogueTalents.talentsFor(undefined, s)),
    warrior: (s) => warriorTalents.summary(warriorTalents.talentsFor(undefined, s)),
    druid: (s) => druidTalents.summary(druidTalents.talentsFor(undefined, 'cat', s)),
    paladin: (s) => paladinTalents.summary(paladinTalents.talentsFor(undefined, 'ret', s)),
    hunter: (s) => hunterTalents.summary(hunterTalents.talentsFor(undefined, 'mm', s)),
    priest: (s) => priestTalents.summary(priestTalents.talentsFor(undefined, 'shadow', s)),
    mage: (s) => mageTalents.summary(mageTalents.talentsFor(undefined, 'fire', s)),
    warlock: (s) => warlockTalents.summary(warlockTalents.talentsFor(undefined, 'affliction', s)),
    shaman: (s) => shamanTalents.summary(shamanTalents.talentsFor(undefined, 'elemental', s)),
  };
  const norm = (x: string) => x.replace(/ \d+( ★)?$/, '').toLowerCase().replace(/[^a-z]/g, '');
  let checked = 0;
  for (const [cls, summarize] of Object.entries(read)) {
    treesOf(cls).forEach((tree, i) => tree.talents.forEach((t, j) => {
      const s = treesOf(cls).map((_, k) => (k === i ? `${'0'.repeat(j)}1` : '')).join('-');
      const got = summarize(s)[i]?.talents ?? [];
      checked++;
      if (got.length !== 1 || norm(got[0]) !== norm(t.name)) failures.push(`${cls}: a point on ${t.name} reads as ${got.join(', ') || 'nothing'}`);
    }));
  }
  console.log(`Own talents: ${checked} talents read back as drawn`);
  // Every published build follows the rules the editor enforces.
  for (const sp of SPECS) {
    const cls = classKey(sp.className);
    for (const b of sp.builds ?? []) {
      if (b.talentString && !isValid(cls, decode(cls, b.talentString))) failures.push(`${sp.id}/${b.id}: not a legal level 60 build`);
    }
  }
  // The rules: a row needs five points above it, a prerequisite at full rank, at most 51 points.
  const holy = decode('paladin', '');
  const shock = treesOf('paladin')[0].talents.findIndex((t) => t.key === 'holyShock');
  const vigil = treesOf('paladin')[0].talents.findIndex((t) => t.key === 'lightsVigil');
  if (canAdd('paladin', holy, 0, shock)) failures.push('Holy Shock could be taken with no points in Holy');
  const shockadin = decode('paladin', '55025210222021011--052333010012');
  if (canRemove('paladin', shockadin, 0, shock)) failures.push("Holy Shock could be removed under Light's Vigil");
  if (!canRemove('paladin', shockadin, 0, vigil)) failures.push("Light's Vigil could not be removed");
  if (canAdd('paladin', shockadin, 2, 0)) failures.push('a 52nd point could be spent');
  if (encode(shockadin) !== '55025210222021011--052333010012') failures.push(`encode gives ${encode(shockadin)}`);
  if (parseTalents('paladin', '5555555555555555555') !== null) failures.push('an illegal link was accepted');
  // The planner's leveling order: every published build gets a legal order of all its points, and a link gives it back.
  let orders = 0;
  for (const sp of SPECS) {
    const cls = classKey(sp.className);
    for (const b of sp.builds ?? []) {
      if (!b.talentString) continue;
      const order = defaultOrder(cls, decode(cls, b.talentString));
      if (encode(pointsOf(cls, order)) !== encode(decode(cls, b.talentString))) failures.push(`${sp.id}/${b.id}: the planner's order leaves points out`);
      const back = decodeOrder(cls, encodeOrder(cls, order));
      if (!back || encodeOrder(cls, back) !== encodeOrder(cls, order)) failures.push(`${sp.id}/${b.id}: the order's link reads back differently`);
      orders++;
    }
  }
  // Taking back an early point moves a later one that needed it until it fits again.
  const arms = treesOf('warrior')[0].talents;
  const row1 = arms.findIndex((t) => t.row === 1 && !t.req);
  const early: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 1], [0, 1], [0, row1], [0, 1]];
  const fixed = repairOrder('warrior', early.filter((_, k) => k !== 0));
  if (fixed.length !== 6 || fixed[4][1] !== 1 || fixed[5][1] !== row1) failures.push(`the order kept a point too early: ${JSON.stringify(fixed)}`);
  if (decodeOrder('warrior', '!!') !== null || decodeOrder('warrior', 'z'.repeat(52)) !== null) failures.push('a broken order link was accepted');
  if (levelFor(1) !== 10 || levelFor(51) !== 60) failures.push('talent points come at the wrong levels');
  console.log(`Talent planner: ${orders} builds ordered level by level`);
}
{
  // Your own model: the animation names exports use, read as the yard's.
  const names: [string, string][] = [
    ['Walk (ID 4 variation 0)', 'walk'], ['Attack1H (ID 17 variation 1)', 'attack1h'], ['ReadySpellDirected (ID 51 variation 0)', 'readyspelldirected'],
    ['Stand', 'stand'], ['Stand_0', 'stand'], ['Run (5)', 'run'], ['Walk_0_0', 'walk'], ['Attack1H [17]', 'attack1h'],
    ['17', 'attack1h'], ['47_0', 'firebow'], ['Anim_53', 'spellcastdirected'], ['Ready2H', 'ready2h'],
    ['WalkBackwards_1', 'walkbackwards'], ['Sword_Regular_A', 'swordregulara'], ['Jog_Fwd_Loop', 'jogfwdloop'],
  ];
  for (const [name, want] of names) if (animKey(name) !== want) failures.push(`animation "${name}" reads as ${animKey(name)}, not ${want}`);
}
{
  // Onyxia as Forever has her (13 kills on Warcraft Logs): three phases on the logs' timers; each mechanic hits where it should.
  const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const realRandom = Math.random;
  Math.random = seeded(7);
  const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
  const gaps = (xs: number[]) => xs.slice(1).map((x, i) => x - xs[i]);
  const fightAt = (x: number, z: number, o: { locked?: boolean; seconds?: number; from?: 1 | 2 | 3; tankBot?: boolean; role?: Role } = {}) => {
    const c = new Combat(warrior);
    const f = new OnyxiaFight(c, o.tankBot ?? true, o.from ?? 1, o.role);
    c.encounter = true;
    c.playerHealthLocked = o.locked ?? true;
    f.reset();
    const phases: number[] = [];
    const phaseAt: Record<number, number> = {};
    const at: Record<string, number[]> = {};
    const log = (e: string) => (at[e] ??= []).push(f.t);
    f.on('phase', (n) => { phases.push(n); phaseAt[n] = f.t; });
    f.on('cleave', () => log('cleave'));
    f.on('tailSweep', () => log('tailSweep'));
    f.on('fireballCast', () => log('fireballCast'));
    f.on('breath', (d) => { if (!d.windup) log('flameBreath'); });
    f.on('roar', (d) => { if (!d.windup) log('roar'); });
    f.on('lava', (on) => { if (on) log('lava'); });
    f.on('deepBreath', (d) => { if (d.warn) log('deepBreath'); });
    const guards: Guard[] = [];
    f.on('guards', (list) => { guards.push(...list); log('guards'); });
    const waves: { t: number; n: number }[] = [];
    const born = new Map<Whelp, number>();
    f.on('whelps', (list) => { waves.push({ t: f.t, n: list.length }); for (const w of list) born.set(w, f.t); });
    const jobs: { t: number; text: string; at: unknown }[] = [];
    f.on('job', (j) => jobs.push({ t: f.t, ...j }));
    c.player.x = x; c.player.z = z;
    f.start();
    for (let t = 0; t < (o.seconds ?? 1500) && !f.over; t += 0.05) { c.update(0.05); f.update(0.05); }
    const inPhase = (e: string, n: number) => (at[e] ?? []).filter((t) => t >= (phaseAt[n] ?? Infinity) && t < (phaseAt[n + 1] ?? Infinity));
    // How long each whelp a whelp tank held lived (to the end, if it outlived the fight).
    const heldLives = [...born].filter(([w]) => w.holder !== null).map(([w, t]) => (w.diedAt ?? f.t) - t);
    return { f, c, phases, phaseAt, at, inPhase, guards, waves, jobs, heldLives };
  };
  // Standing still at the start, at her side, with health locked: the raid brings her down through all three phases.
  const idle = fightAt(ROOM.start.x, ROOM.start.z);
  const r = idle.f.review;
  if (idle.phases.join() !== '1,2,3') failures.push(`Onyxia: phases ${idle.phases.join()}`);
  if (!r.won) failures.push('Onyxia: the raid did not bring her down');
  // The first kills' median phases add up to 473 s; with you idle, a fortieth less damage.
  if (r.time < 470 || r.time > 500) failures.push(`Onyxia: ${r.time.toFixed(0)} s idle, not about 486`);
  if (r.flameBreath || r.cleave || r.wingBuffet || r.tailSweep) failures.push('Onyxia: her front or tail reached the start, at her side');
  if (r.whelpsSpawned < 30 || r.fears < 5) failures.push(`Onyxia: ${r.whelpsSpawned} whelps, ${r.fears} fears`);
  if (r.lava) failures.push('Onyxia: the lava reached the start, off the cracks');
  // Her timers against the logs' 10th to 90th percentiles.
  const p1Breaths = idle.inPhase('flameBreath', 1);
  if (p1Breaths.length < 4 || p1Breaths.length > 9) failures.push(`Onyxia: ${p1Breaths.length} Flame Breaths in phase one (logs: 4 to 8)`);
  const breathGap = med(gaps(p1Breaths)), cleaveGap = med(gaps(idle.inPhase('cleave', 1))), roarGap = med(gaps(idle.inPhase('roar', 3)));
  if (!(breathGap >= 14.5 && breathGap <= 21.9)) failures.push(`Onyxia: Flame Breath every ${breathGap} s in phase one (logs: 17.4)`);
  if (!(cleaveGap >= 7.1 && cleaveGap <= 11.1)) failures.push(`Onyxia: Cleave every ${cleaveGap} s in phase one (logs: 8.1)`);
  if (!(roarGap >= 14.6 && roarGap <= 37.6)) failures.push(`Onyxia: Bellowing Roar every ${roarGap} s (logs: 19.5)`);
  const firstFireball = (idle.at.fireballCast?.[0] ?? Infinity) - idle.phaseAt[2];
  if (!(firstFireball >= 27 && firstFireball <= 32)) failures.push(`Onyxia: first fireball starts ${firstFireball.toFixed(1)} s after 65 % (logs: 28.5)`);
  // At 65 % she stays in melee reach a while, then lifts off (first kills: the raid's swings on her stop within about 20 s).
  const lift = (idle.f.liftAt ?? Infinity) - idle.phaseAt[2];
  if (!(lift >= 14.4 && lift <= 18.2)) failures.push(`Onyxia: she lifts off ${lift.toFixed(1)} s after 65 % (logs: 16.5)`);
  {
    const c = new Combat(warrior);
    const f = new OnyxiaFight(c, true, 2);
    f.reset();
    f.start();
    c.player.x = 0; c.player.z = 7;
    const reach: boolean[] = [];
    for (let t = 0; t < 30; t += 0.05) { f.update(0.05); if (Math.abs(t - 10) < 0.03 || Math.abs(t - 29) < 0.03) reach.push(c.inRange(f.boss)); }
    if (reach.join() !== 'true,false') failures.push(`Onyxia: melee reach 10 s and 29 s after 65 %: ${reach.join()}`);
  }
  const wave1 = idle.waves[0];
  if (!wave1 || wave1.n !== 12 || wave1.t - idle.phaseAt[2] < 13 || wave1.t - idle.phaseAt[2] > 19) failures.push(`Onyxia: first whelp wave ${JSON.stringify(wave1)} (logs: 12, 15 s after 65 %)`);
  const guardsAt = (idle.at.guards?.[0] ?? Infinity) - idle.phaseAt[2];
  if (idle.guards.length !== 2 || guardsAt < 30 || guardsAt > 40) failures.push(`Onyxia: ${idle.guards.length} Lair Guards ${guardsAt.toFixed(0)} s after 65 % (logs: 2, 33 s)`);
  if (idle.guards.some((g) => g.diedAt === null || g.diedAt - guardsAt - idle.phaseAt[2] > 105)) failures.push('Onyxia: the raid did not kill the Lair Guards in about 78 s');
  if (!idle.inPhase('deepBreath', 2).length) failures.push('Onyxia: no Deep Breath in phase two');
  if (!r.fireball || !r.fireballSplash) failures.push(`Onyxia: ${r.fireball} fireballs at you, ${r.fireballSplash} splashes in the raid around you`);
  // The whelp tanks hold most whelps and their groups kill them; the raid kills the loose ones in seconds, biting meanwhile.
  if (r.whelpsAtYou >= r.whelpsSpawned / 2) failures.push(`Onyxia: ${r.whelpsAtYou} of ${r.whelpsSpawned} whelps came at you`);
  if (r.whelpsKilled < r.whelpsSpawned - r.whelpsAtYou) failures.push('Onyxia: the whelp groups did not kill the whelps they held');
  // Each lives about 36 s (first kills; a second or two more to fly from its cave), none to the end of the fight.
  const heldLife = med(idle.heldLives), longest = Math.max(...idle.heldLives);
  if (!(heldLife >= 33 && heldLife <= 42) || longest > 80) failures.push(`Onyxia: held whelps live ${heldLife.toFixed(1)} s, the longest ${longest.toFixed(0)} s (first kills: 36)`);
  if (r.whelpBites < 10 || r.whelpBites > 4 * r.whelpsAtYou) failures.push(`Onyxia: ${r.whelpsAtYou} loose whelps bit an idle player ${r.whelpBites} times`);
  // In front of her, where the tank stands, the breath and Cleave land; behind her, the tail.
  const front = fightAt(0, 14, { seconds: 40 });
  if (!front.f.review.flameBreath || front.f.review.cleave < 3) failures.push(`Onyxia: ${front.f.review.flameBreath} Flame Breaths and ${front.f.review.cleave} Cleaves in front`);
  const back = fightAt(0, -8, { seconds: 40 });
  if (!back.f.review.tailSweep) failures.push('Onyxia: Tail Sweep missed behind her');
  // Practice from phase three on a crack: the lava erupts after each roar and burns you every time. Holding her yourself, Knock Away throws you.
  const [a, b] = CRACKS[3];
  const crack = fightAt((a.x + b.x) / 2, (a.z + b.z) / 2, { from: 3, seconds: 150 });
  const eruptions = crack.at.lava?.length ?? 0;
  if (crack.phases.join() !== '3' || eruptions < 3 || crack.f.review.lava !== eruptions || eruptions > crack.f.review.fears) failures.push(`Onyxia from phase three: phases ${crack.phases.join()}, ${crack.f.review.lava} lava hits in ${eruptions} eruptions, ${crack.f.review.fears} fears`);
  const tank = fightAt(ROOM.tank.x, ROOM.tank.z, { from: 3, seconds: 150, tankBot: false });
  if (!tank.f.review.knockAway || !tank.f.review.tank) failures.push('Onyxia: Knock Away missed you holding her');
  // Practice from phase two in the middle: each Deep Breath burns you once (logs: one hit each).
  const middle = fightAt(0, 0, { from: 2 });
  const breaths = middle.inPhase('deepBreath', 2).length;
  if (middle.phases.join() !== '2,3' || !middle.f.review.won) failures.push(`Onyxia from phase two: phases ${middle.phases.join()}`);
  if (!breaths || middle.f.review.deepBreath !== breaths) failures.push(`Onyxia: Deep Breath hit the middle ${middle.f.review.deepBreath} times in ${breaths} breaths`);
  // Beside a Lair Guard, its Blast Nova; at the start, out of reach, none.
  const spot = OnyxiaFight.guardSpot(1);
  const guard = fightAt(spot.x + 3, spot.z + 3, { from: 2, seconds: 200 });
  if (!guard.f.review.blastNova || r.blastNova) failures.push(`Onyxia: Blast Nova ${guard.f.review.blastNova} times beside a guard, ${r.blastNova} at the start`);
  // From the middle of the room a 30-yard spell reaches her at every spot she hovers at.
  {
    const c = new Combat(warrior);
    const f = new OnyxiaFight(c, true);
    f.reset();
    c.player.x = 0; c.player.z = 0;
    for (let i = 0; i < 6; i++) {
      Object.assign(f.boss, { x: Math.sin(i * Math.PI / 3) * ROOM.hover, z: Math.cos(i * Math.PI / 3) * ROOM.hover, altitude: ROOM.altitude });
      if (!c.inRange(f.boss, 30)) failures.push(`Onyxia: out of 30-yard range from the middle at spot ${i}`);
      if (c.inRange(f.boss)) failures.push('Onyxia: melee reaches her in the air');
    }
  }
  // Your job by spec (onyxia-jobs.ts): who takes which job.
  const jobOf = (id: string, build?: string, tank = false) => roleFor(id, build, tank).job;
  const wantJobs: [string, string][] = [
    [jobOf('rogue', 'combat-gs'), 'guard'], [jobOf('warrior', 'fury-dw'), 'guard'], [jobOf('warrior', 'prot', true), 'guardTank'],
    [jobOf('mage-fire', 'fire'), 'aoe'], [jobOf('paladin-prot', 'prot', true), 'whelpTank'], [jobOf('warlock-affliction'), 'onyxia'],
  ];
  if (wantJobs.some(([got, want]) => got !== want)) failures.push(`Onyxia jobs: ${wantJobs.map(([g, w]) => `${g}/${w}`).join(', ')}`);
  if (roleFor('rogue', 'combat-gs', false).logs?.name !== 'Combat Rogue' || roleFor('rogue', 'hemo-gs', false).logs?.name !== 'Subtlety Rogue') failures.push('Onyxia jobs: rogue builds compare with the wrong spec');
  // A melee job from the west side: her while she lifts off, the west whelps until the guards come, then the west guard.
  const melee = fightAt(ROOM.start.x, ROOM.start.z, { from: 2, seconds: 80, role: roleFor('rogue', 'combat-gs', false) });
  const westGuard = melee.guards.find((g) => g.unit.id === 901);
  const told = melee.jobs.map((j) => j.text);
  if (!told[0]?.startsWith('Onyxia, while she lifts off') || !told.some((t) => t.startsWith('the whelps at the west whelp tank'))
    || !melee.jobs.some((j) => j.text === 'the Lair Guard from the west cave.' && j.at === westGuard?.unit)) failures.push(`Onyxia melee job: ${told.join(' | ')}`);
  // Your damage counts by target from 25 s after 65 %: on the guard, it is the guard's share.
  melee.f.noteDamage({ target: westGuard!.unit, source: 'sinisterStrike', outcome: 'hit', school: 'physical', amount: 100, white: false });
  melee.f.noteDamage({ target: melee.f.boss, source: 'sinisterStrike', outcome: 'hit', school: 'physical', amount: 50, white: false });
  if (melee.f.review.share[2].guard !== 100 || melee.f.review.share[2].ony !== 50) failures.push(`Onyxia: damage shares ${JSON.stringify(melee.f.review.share)}`);
  // Holding a guard: the west one comes to you and swings at you; the east one stays with its whelp tank.
  const guardTank = fightAt(ROOM.start.x, ROOM.start.z, { from: 2, seconds: 120, tankBot: false, role: roleFor('warrior', 'prot', true) });
  const held = guardTank.guards.find((g) => g.unit.id === 901), east = guardTank.guards.find((g) => g.unit.id === 900);
  if (held?.holder !== null || east?.holder !== 0 || guardTank.f.review.guardSwings < 10) failures.push(`Onyxia: holding a guard, ${guardTank.f.review.guardSwings} swings at you, holders ${held?.holder}/${east?.holder}`);
  // A whelp tank: the west half of each wave comes to you, none loose.
  const whelpTank = fightAt(ROOM.start.x, ROOM.start.z, { from: 2, seconds: 40, tankBot: false, role: roleFor('paladin-prot', 'prot', true) });
  if (whelpTank.f.review.whelpsHeld !== 6 || whelpTank.f.review.whelpsAtYou) failures.push(`Onyxia: a whelp tank held ${whelpTank.f.review.whelpsHeld} of the first wave, ${whelpTank.f.review.whelpsAtYou} loose`);
  // A mage: on her, and the west whelp tank's pack is marked while a wave is there.
  const mage = fightAt(ROOM.start.x, ROOM.start.z, { from: 2, seconds: 45, role: roleFor('mage-fire', 'fire', false) });
  if (!mage.jobs.some((j) => j.text === 'Onyxia, and sweep the whelps at the west whelp tank.' && j.at === ROOM.holders[1])) failures.push(`Onyxia mage job: ${mage.jobs.map((j) => j.text).join(' | ')}`);
  const wipe = fightAt(ROOM.start.x, ROOM.start.z, { locked: false });
  Math.random = realRandom;
  console.log(`Onyxia: ${r.time.toFixed(0)} s idle with the raid (phases at ${idle.phaseAt[2].toFixed(0)} and ${idle.phaseAt[3].toFixed(0)} s), ${r.whelpsSpawned} whelps, ${r.fears} fears, ${r.fireball} fireballs and ${r.fireballSplash} splashes on you, ${breaths} Deep Breath from phase two; idle with real health: ${wipe.f.review.won ? 'survives' : `dies in phase ${wipe.f.review.phase}`}`);
}
// The whole spellbook: every ability of every spec, pressed alone against a dummy in reach, with resources to spare.
{
  const yard = (spec: Spec, race = '', build?: string) => {
    const b = build ?? spec.builds?.[0]?.id;
    const c = new Combat(spec, { ...(spec.defaultOptions ?? {}), ...(b ? { build: b } : {}), ...(spec.builds?.find((x) => x.id === b)?.options ?? {}) });
    if (spec.builds?.length) c.stats = structuredClone(spec.builds.find((x) => x.id === b)!.stats);
    c.race = race;
    const dummy = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 } as Unit;
    c.targets = [dummy];
    c.target = dummy;
    c.player.x = 0; c.player.z = -2; c.player.facing = 0;
    c.reset();
    return { c, dummy };
  };
  const refusals = new Map<string, string[]>();
  let pressed = 0;
  for (const spec of SPECS) {
    const seen = new Set<string>();
    for (const a of spec.abilities) {
      if (seen.has(a.id)) failures.push(`${spec.id}: ${a.id} appears twice`);
      seen.add(a.id);
      for (const k of ['id', 'name', 'icon'] as const) if (!a[k]) failures.push(`${spec.id}: ${a.id} has no ${k}`);
      const { c, dummy } = yard(spec, a.race ? `${a.race[0]}-m` : 'human-m');
      const p = c.player;
      // At the distance it wants, and out of form for what a form does not allow.
      const away = a.minRange ? a.minRange + 2 : typeof a.range === 'number' ? Math.min(a.range - 1, 6) : 1;
      p.z = -away * 0.9144 - dummy.radius;
      if (a.book && spec.form && !a.id.endsWith('Form')) c.applyAura(p, { id: 'casterForm', name: '', icon: 'dummy', duration: Infinity });
      p.resource = 1e6; p.mana = 1e6;
      try {
        const reason = c.blocker(a, a.target === 'enemy' ? dummy : null);
        if (reason) refusals.set(reason, [...(refusals.get(reason) ?? []), `${spec.id}:${a.id}`]);
        const used = c.use(a.id);
        if (used) pressed++;
        for (let t = 0; t < 25; t += 0.1) c.update(0.1);
        if (!Number.isFinite(dummy.health) || !Number.isFinite(p.resource) || !Number.isFinite(p.mana ?? 0)) failures.push(`${spec.id}: ${a.id} left a number broken`);
        a.description(c);
      } catch (err) {
        failures.push(`${spec.id}: ${a.id} threw ${(err as Error).message}`);
      }
    }
  }
  const allowed = ['Requires', 'Only after', 'No corpse', 'Not enough', 'Must be in', "Can't do that while in combat", 'stealth', 'Stealth', 'No demon', 'pet', 'Pet', 'seal', 'Seal', 'behind', 'Behind', 'combo', 'Combo', 'Too close', 'Execute', 'health', 'Bloodrage', 'stance', 'Stance', 'shield', 'Shield', 'Needs', 'need', 'target', 'dodge', 'Overpower', 'parry', 'block', 'Revenge', 'after', 'Hawk', 'totem', 'Totem', 'Your race', 'too close', 'Energy is full', 'prowling', 'Only against'];
  for (const [reason, who] of refusals) {
    if (!allowed.some((w) => reason.includes(w))) failures.push(`Spellbook: refused for "${reason}": ${who.slice(0, 6).join(', ')}`);
  }

  // None of the book joins a bar by itself.
  for (const spec of SPECS) {
    const { c } = yard(spec, 'orc-m');
    const bar = expandBar(spec.bar);
    fillExtraRows(bar, c);
    for (const b of bar) if (b.id && c.ability(b.id)?.book) failures.push(`${spec.id}: ${b.id} joined the bar from the spellbook`);
    const noRace = yard(spec, 'human-m').c;
    const human = expandBar(spec.bar);
    fillExtraRows(human, noRace);
    if (human.some((b) => b.id === 'bloodFury')) failures.push(`${spec.id}: a human got Blood Fury on the bar`);
  }

  // Racials: their numbers, for whoever has them.
  {
    const orc = yard(warrior, 'orc-m').c;
    const human = yard(warrior, 'human-m').c;
    if (human.use('bloodFury')) failures.push('A human used Blood Fury');
    const ap = orc.attackPower();
    orc.use('bloodFury');
    if (Math.abs(orc.attackPower() - 1.1 * ap) > 1) failures.push(`Blood Fury: attack power ${ap} -> ${orc.attackPower()}`);
    if (orc.cooldownLeft('bloodFury').total !== 120) failures.push('Blood Fury: not a 2 minute cooldown');
    const troll = yard(warrior, 'troll-m').c;
    const haste = troll.haste();
    troll.use('berserking');
    if (Math.abs(troll.haste() / haste - 1.1) > 0.001) failures.push(`Berserking: haste ${haste} -> ${troll.haste()}`);
    if (troll.player.gcdEnd > troll.t) failures.push('Berserking takes the global cooldown');
    if (troll.aura(troll.player, 'berserking')?.end !== troll.t + 15) failures.push('Berserking does not last 15 seconds');
    const elf = yard(rogue, 'nightelf-m').c;
    const crit = elf.critChance('melee_mh');
    elf.use('elunesLight');
    if (Math.abs(elf.critChance('melee_mh') - crit - 10) > 0.001) failures.push(`Elune's Light: crit ${crit} -> ${elf.critChance('melee_mh')}`);
    const gnome = yard(mageFire, 'gnome-m').c;
    const fireball = gnome.ability('fireball')!;
    const full = gnome.cost(fireball);
    gnome.use('eureka');
    if (Math.abs(gnome.cost(fireball) - full * 0.9) > 1) failures.push(`Eureka!: a mage's Fireball costs ${gnome.cost(fireball)} of ${full}`);
    if (gnome.cooldownLeft('eureka').total !== 120) failures.push('Eureka!: not a 2 minute cooldown');
    gnome.use('fireball');
    for (let t = 0; t < 5; t += 0.1) gnome.update(0.1);
    if (!gnome.aura(gnome.player, 'eureka')) failures.push('Eureka!: a cast ended it; it has no charges');
    for (let t = 0; t < 3.1; t += 0.1) gnome.update(0.1);
    if (gnome.aura(gnome.player, 'eureka')) failures.push('Eureka!: still up after 8 seconds');
    // Stoneform and Shatter Curse: each for its own kind of damage, on the global cooldown.
    // Next to the same hit on someone without it: a stance changes both.
    const taken = (c: Combat, kind: 'physical' | 'magic') => {
      c.player.maxHealth = 1e6; c.player.health = 1e6;
      c.hurtPlayer(1000, 'check', kind);
      return 1e6 - c.player.health;
    };
    const plain = yard(warrior, 'human-m').c;
    const dwarf = yard(warrior, 'dwarf-m').c;
    dwarf.use('stoneform');
    if (taken(dwarf, 'physical') !== Math.round(taken(plain, 'physical') * 0.9) || taken(dwarf, 'magic') !== taken(plain, 'magic')) failures.push('Stoneform: not -10% physical damage only');
    if (dwarf.player.gcdEnd <= dwarf.t) failures.push('Stoneform is off the global cooldown');
    const curse = yard(warrior, 'orc-m').c;
    curse.use('shatterCurse');
    if (taken(curse, 'magic') !== Math.round(taken(plain, 'magic') * 0.95) || taken(curse, 'physical') !== taken(plain, 'physical')) failures.push('Shatter Curse: not -5% magic damage only');
    if (curse.cooldownLeft('shatterCurse').total !== 180 || curse.player.gcdEnd <= curse.t) failures.push('Shatter Curse: not 3 minutes on the global cooldown');
    // Read Leyline: half a second, mana only, and never with Innervate.
    const reader = yard(druidBalance, 'highorder-f', 'moonkin').c;
    const leyline = reader.ability('readLeyLine')!;
    if (leyline.castTime !== 0.5) failures.push('Read Leyline: not a half second cast');
    const manaBefore = reader.regenRate();
    reader.use('readLeyLine');
    for (let t = 0; t < 1; t += 0.1) reader.update(0.1);
    if (!reader.aura(reader.player, 'energized')) failures.push('Read Leyline: no Energized');
    if (Math.abs(reader.regenRate() / manaBefore - 1.5) > 0.01) failures.push(`Read Leyline: mana regeneration ${manaBefore} -> ${reader.regenRate()}`);
    for (let t = 0; t < 1; t += 0.1) reader.update(0.1);
    reader.player.resource = 1e6;
    reader.use('innervate');
    if (reader.aura(reader.player, 'energized')) failures.push('Innervate did not end Energized');
    const under = yard(druidBalance, 'highorder-f', 'moonkin').c;
    under.player.resource = 1e6;
    under.use('innervate');
    if (under.blocker(under.ability('readLeyLine')!) !== "Can't do that under Innervate") failures.push('Read Leyline casts under Innervate');
    const reading = (c: Combat) => { c.use('readLeyLine'); for (let t = 0; t < 1; t += 0.1) c.update(0.1); };
    const sneak = yard(rogue, 'highorder-m').c;
    const energy = sneak.regenRate();
    reading(sneak);
    if (!sneak.aura(sneak.player, 'energized') || sneak.regenRate() !== energy) failures.push('Read Leyline changed a rogue\'s energy');
    const cat = yard(druidCat, 'highorder-f').c;
    cat.applyAura(cat.player, { id: 'casterForm', name: '', icon: 'dummy', duration: Infinity });
    const catEnergy = cat.regenRate();
    reading(cat);
    if (!cat.aura(cat.player, 'energized') || cat.regenRate() !== catEnergy) failures.push('Read Leyline changed a cat\'s energy');
    cat.player.mana = 0;
    cat.update(1);
    if (Math.abs(cat.player.mana - 1.5 * cat.player.manaPerSecond) > 0.5) failures.push(`Read Leyline: a cat regained ${cat.player.mana} mana of ${cat.player.manaPerSecond} per second`);
    // Skysight: speed, for a Windshaper.
    const wind = yard(rogue, 'windshaper-m').c;
    if (yard(rogue, 'highorder-m').c.use('skysight')) failures.push('A High Order used Skysight');
    wind.use('skysight');
    for (let t = 0; t < 1; t += 0.1) wind.update(0.1);
    if (Math.abs(wind.moveSpeed() - 1.15) > 1e-9) failures.push(`Skysight: speed ${wind.moveSpeed()}`);
    if (wind.cooldownLeft('skysight').total !== 120) failures.push('Skysight: not a 2 minute cooldown');
    // The new racials take an empty button for whoever has them, and only them.
    const buttons = (spec: Spec, race: string) => {
      const b = expandBar(spec.bar);
      fillExtraRows(b, yard(spec, race).c);
      return b.map((s) => s.id);
    };
    if (!buttons(warrior, 'orc-m').includes('shatterCurse') || buttons(warrior, 'human-m').includes('shatterCurse')) failures.push('Shatter Curse: wrong buttons');
    if (!buttons(warrior, 'windshaper-m').includes('skysight') || buttons(warrior, 'human-m').includes('skysight')) failures.push('Skysight: wrong buttons');
    const nature = yard(priestShadow, 'human-m').c;
    if (nature.ability('starshards') && nature.blocker(nature.ability('starshards')!) !== 'Your race does not have that') failures.push('A human priest can cast Starshards');
  }

  // Groups across what the specs simulate by hand and the book.
  {
    const { c } = yard(hunterMm, 'orc-m');
    c.use('aspectOfTheHawk');
    for (let t = 0; t < 2; t += 0.1) c.update(0.1);
    c.use('aspectOfTheCheetah');
    if (c.aura(c.player, 'aspectOfTheHawk') || !c.aura(c.player, 'aspectOfTheCheetah')) failures.push('Aspect of the Cheetah did not replace the Hawk');
    if (c.moveSpeed() <= 1) failures.push('Aspect of the Cheetah does not speed you up');
    for (let t = 0; t < 2; t += 0.1) c.update(0.1);
    c.use('aspectOfTheHawk');
    if (c.aura(c.player, 'aspectOfTheCheetah') || !c.aura(c.player, 'aspectOfTheHawk')) failures.push('The Hawk did not replace Aspect of the Cheetah');
    // Totems of an element, the same way.
    const s = yard(shamanElemental, 'orc-m').c;
    s.player.resource = 1e6;
    s.use('earthbindTotem');
    for (let t = 0; t < 2; t += 0.1) s.update(0.1);
    s.use('strengthOfEarthTotem');
    if (s.aura(s.player, 'earthbindTotem') || !s.aura(s.player, 'strengthOfEarthTotem')) failures.push('Strength of Earth did not replace Earthbind');
    for (let t = 0; t < 16; t += 0.1) s.update(0.1);
    s.use('earthbindTotem');
    if (!s.aura(s.player, 'earthbindTotem') || s.aura(s.player, 'strengthOfEarthTotem')) failures.push('Earthbind did not replace Strength of Earth');
    s.use('totemicRecall');
    for (let t = 0; t < 2; t += 0.1) s.update(0.1);
    s.use('totemicRecall');
    if (s.aura(s.player, 'earthbindTotem')) failures.push('Totemic Recall left a totem');
  }

  // Real damage: Arcane Explosion's numbers come from the client (239-258 before spell power).
  {
    const { c, dummy } = yard(mageFire, 'human-m');
    const seen: number[] = [];
    c.on('damage', (h) => { if (h.source === 'arcaneExplosion' && h.outcome === 'hit') seen.push(h.amount); });
    for (let i = 0; i < 40; i++) { c.player.resource = 1e6; c.use('arcaneExplosion'); for (let t = 0; t < 1.6; t += 0.1) c.update(0.1); }
    const low = 239 + 0.143 * c.spellPowerFor('arcane');
    const high = 258 + 0.143 * c.spellPowerFor('arcane');
    if (!seen.length || Math.min(...seen) < low - 1 || Math.max(...seen) > high * 1.2) failures.push(`Arcane Explosion hit for ${Math.min(...seen)}-${Math.max(...seen)}, expected about ${low}-${high}`);
    if (dummy.health >= dummy.maxHealth) failures.push('Arcane Explosion did no damage');
  }

  // A druid: spells out of form, form abilities in it, and the other form on its own page.
  {
    const { c } = yard(druidCat, 'nightelf-f');
    const p = c.player;
    p.resource = 100; p.mana = 5000;
    if (c.blocker(c.ability('rejuvenation')!) !== "Can't do that while shapeshifted") failures.push('A cat casts Rejuvenation');
    if (druidCat.form!(c) !== 'cat') failures.push('The cat page does not start in Cat Form');
    c.use('catForm');
    for (let t = 0; t < 2; t += 0.1) c.update(0.1);
    if (druidCat.form!(c) !== null) failures.push('Cat Form does not go off');
    if (!c.blocker(c.ability('shred')!)?.startsWith('Must be in Cat Form')) failures.push('Shred works out of form');
    const mana = p.mana;
    if (c.blocker(c.ability('rejuvenation')!)) failures.push(`Rejuvenation out of form: ${c.blocker(c.ability('rejuvenation')!)}`);
    c.use('rejuvenation');
    if (p.mana >= mana) failures.push('Rejuvenation did not cost mana on the cat page');
    for (let t = 0; t < 2; t += 0.1) c.update(0.1);
    c.use('catForm');
    if (druidCat.form!(c) !== 'cat') failures.push('Cat Form does not come back');
    for (let t = 0; t < 2; t += 0.1) c.update(0.1);
    c.use('travelForm');
    if (druidCat.form!(c) !== 'travel') failures.push('Travel Form does not show');
    let went = '';
    c.on('switchSpec', (id) => { went = id; });
    for (let t = 0; t < 2; t += 0.1) c.update(0.1);
    c.use('direBearForm');
    if (went !== 'druid-bear') failures.push('Dire Bear Form does not lead to the bear page');
    const balance = yard(druidBalance, 'highorder', 'moonkin').c;
    if (druidBalance.form!(balance) !== 'moonkin') failures.push('The Balance build does not start in Moonkin Form');
    if (balance.blocker(balance.ability('healingTouch')!) !== "Can't do that while shapeshifted") failures.push('A Moonkin casts Healing Touch');
    if (balance.blocker(balance.ability('hurricane')!) === "Can't do that while shapeshifted") failures.push('A Moonkin cannot cast Hurricane');
  }
  // A button follows the talents, on every build: none for a talent it lacks, and every other button stays.
  let dropped = 0;
  for (const spec of SPECS) {
    for (const b of spec.builds?.length ? spec.builds : [undefined]) {
      const { c, dummy } = yard(spec, 'human-m', b?.id);
      const who = `${spec.id}/${b?.id ?? '-'}`;
      // Every gate that says "Requires the ... talent" has to say so to the bar as well.
      for (const a of spec.abilities) {
        if (/^Requires the .* talent$/.test(a.requirements?.(c, null) ?? '') && !a.learned) failures.push(`${who}: ${a.id} comes from a talent and does not say so`);
      }
      const bar = expandBar(b?.bar ?? spec.bar);
      const before = bar.map((s) => s.id);
      dropMissing(bar, c);
      bar.forEach((s, i) => {
        const id = before[i];
        if (!id) return;
        const a = c.ability(id)!;
        if (s.id && a.learned?.(c) === false) failures.push(`${who}: ${id} kept a button without its talent`);
        if (!s.id) {
          dropped++;
          if (a.learned?.(c) !== false) failures.push(`${who}: ${id} lost its button with the talent`);
          if (!c.blocker(a, dummy)) failures.push(`${who}: ${id} lost its button but can be pressed`);
        }
      });
      const full = expandBar(b?.bar ?? spec.bar);
      dropMissing(full, c);
      fillExtraRows(full, c);
      for (const s of full) if (s.id && c.ability(s.id)?.learned?.(c) === false) failures.push(`${who}: ${s.id} came back to the rows`);
    }
  }
  if (!dropped) failures.push('No build lost a button: the talent check does nothing');
  {
    // WoWSims Forever's Moonkin preset without its Moonkin Form point.
    const NO_FORM = '553222011500132--5553';
    const has = (build: string, talents = '') => {
      const { c } = yard(druidBalance, 'nightelf-f', build);
      c.options.talents = talents;
      const bar = expandBar(druidBalance.builds!.find((b) => b.id === build)!.bar!);
      dropMissing(bar, c);
      return bar[6].id === 'moonkinForm';
    };
    if (has('moonkin', NO_FORM)) failures.push('Talents without Moonkin Form have its button');
    if (!has('moonkin')) failures.push('The Moonkin build lost its Moonkin Form button');
    if (druidBalance.builds!.find((b) => b.id === 'moonkin')!.talentString !== '5532220115001321--5553') failures.push("The Moonkin build is not WoWSims Forever's preset");
    if (druidBalance.form!(yard(druidBalance, 'nightelf-f', 'moonkin').c) !== 'moonkin') failures.push('The default Balance build does not start in Moonkin Form');
    // A moment's refusal is not a missing talent: Combustion while it burns.
    const { c } = yard(mageFire, 'human-m', 'fire');
    c.use('combustion');
    const bar: Binding[] = [{ id: 'combustion', key: '' }];
    if (c.blocker(c.ability('combustion')!) && (dropMissing(bar, c), !bar[0].id)) failures.push('Combustion lost its button while active');
    // Talents of your own: taking one gives a button, dropping it takes it away.
    const own = yard(druidBalance, 'nightelf-f', 'moonkin').c;
    own.options.talents = NO_FORM;
    const mine = expandBar(druidBalance.bar);
    dropMissing(mine, own);
    own.options.talents = '';
    addMissing(mine, own);
    if (!mine.some((s) => s.id === 'moonkinForm')) failures.push('Taking the Moonkin Form talent gives no button');
    own.options.talents = NO_FORM;
    dropMissing(mine, own);
    if (mine.some((s) => s.id === 'moonkinForm')) failures.push('Dropping the Moonkin Form talent leaves its button');
  }
  // The Helper only asks for what you can see, whatever the fight: a talent you have, on a row shown by default.
  {
    const noButton = new Set<string>();
    for (const spec of SPECS) {
      if (!spec.suggest) continue;
      for (const b of spec.builds?.length ? spec.builds : [undefined]) {
        for (const fight of [{}, { distance: 2 }, { targets: 3 }, { executeAfter: 40 }]) {
          let shown: Set<string | null> | undefined;
          play(spec, {
            build: b?.id, seconds: 80, ...fight,
            onSuggest: (id, c) => {
              if (!shown) {
                const bar = expandBar(b?.bar ?? spec.bar);
                dropMissing(bar, c);
                fillExtraRows(bar, c);
                shown = new Set(bar.filter((_, i) => slotShown(i, 3)).map((x) => x.id));
              }
              if (!shown.has(id)) noButton.add(`${spec.id}/${b?.id ?? '-'}: ${id}`);
            },
          });
        }
      }
    }
    for (const what of noButton) failures.push(`The Helper asks for a spell with no button: ${what}`);
  }
  // The camera is the scene's: a press that began on the HUD neither moves it nor clicks when let go over the scene.
  {
    const realWindow = globalThis.window;
    Object.assign(globalThis, { window: { addEventListener() {} } });
    const on: Record<string, (e: unknown) => void> = {};
    const canvas = { addEventListener: (name: string, f: (e: unknown) => void) => { on[name] = f; }, setPointerCapture() {} };
    const cam = new Controls(canvas as unknown as HTMLCanvasElement, new THREE.PerspectiveCamera());
    Object.assign(globalThis, { window: realWindow });
    let clicks = 0;
    cam.onClick = () => { clicks++; };
    const mouse = (o: object) => ({ pointerType: 'mouse', pointerId: 1, clientX: 0, clientY: 0, button: 0, buttons: 0, movementX: 0, movementY: 0, ...o });
    const pitch = cam.camPitch;
    on.pointermove(mouse({ buttons: 1, movementX: 80, movementY: 40 }));
    on.pointerup(mouse({}));
    if (cam.camYaw !== 0 || cam.camPitch !== pitch || clicks) failures.push(`A drag from the HUD moved the camera (yaw ${cam.camYaw}, pitch ${cam.camPitch}) or clicked (${clicks})`);
    on.pointerdown(mouse({ buttons: 1 }));
    on.pointerup(mouse({}));
    if (clicks !== 1) failures.push('A click on the scene does not count');
    on.pointerdown(mouse({ buttons: 1 }));
    on.pointermove(mouse({ buttons: 1, movementX: 80, movementY: 40 }));
    on.pointerup(mouse({}));
    if (cam.camYaw === 0 || cam.camPitch === pitch || clicks !== 1) failures.push('The left button no longer orbits the camera');
    const facing = cam.facing;
    on.pointerdown(mouse({ button: 2, buttons: 2 }));
    on.pointermove(mouse({ buttons: 2, movementX: 80 }));
    if (cam.facing === facing) failures.push('The right button no longer steers');
    on.pointermove(mouse({ buttons: 3, movementX: 1 }));
    if (cam.update(0.1).moving !== true) failures.push('Both buttons no longer run forward');
    on.pointerup(mouse({ button: 2 }));
    const after = cam.facing;
    on.pointermove(mouse({ buttons: 2, movementX: 80 }));
    if (cam.facing !== after) failures.push('A press from the HUD steered after a press on the scene ended');
  }
  // Gear: WoWSims Forever's builds wear its sheets, community builds keep their sims', and every sheet can fight.
for (const spec of SPECS) {
  for (const b of spec.builds ?? []) {
    const label = `${spec.id}/${b.id}`;
    if (b.source === 'wowsims/forever' && isOldSheet(b.stats)) failures.push(`${label}: still on an older sim's sheet`);
    // A build WoWSims dropped keeps the sheet of the last commit that had it, which the gear tool still works out.
    if (b.source?.startsWith('community') && !b.source.includes('wowsims/forever') && !isOldSheet(b.stats)) failures.push(`${label}: lost its sim's sheet`);
    const w = b.stats.mainHand;
    if (!(w.min > 0 && w.max >= w.min && w.speed > 0) || !w.type) failures.push(`${label}: its weapon is broken: ${JSON.stringify(w)}`);
    if (b.stats.ranged && !(b.stats.ranged.speed > 0 && b.stats.rangedAttackPower! > 0)) failures.push(`${label}: its ranged weapon is broken`);
    if (spec.resource === 'mana' && !(Number(b.options?.mana ?? spec.defaultOptions?.mana) > 1000)) failures.push(`${label}: no mana pool`);
    if (b.tank && !(b.stats.tank && b.stats.tank.health > 0 && b.stats.tank.armor > 0)) failures.push(`${label}: a tank with no tank sheet`);
  }
}
{
  const fury = warrior.builds!.find((b) => b.id === 'fury-dw')!.stats;
  if (isOldSheet({ ...fury, attackPower: fury.attackPower + 1 })) failures.push('A sheet of your own counts as an old one');
  const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}), build: 'fury-dw' });
  c.stats = structuredClone(fury);
  c.reset();
  const withGear = c.dodgeChance();
  c.stats = { ...structuredClone(fury), expertise: 0 };
  c.reset();
  if (Math.abs(c.dodgeChance() - withGear - (fury.expertise ?? 0)) > 1e-9) failures.push('Expertise from gear does not lower the dodge chance');
}
// WoWSims 4269136: Warrior.
{
  const setup = (build: string) => {
    const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}), build });
    c.stats = structuredClone(warrior.builds!.find((x) => x.id === build)!.stats);
    const a: Unit = { id: 0, name: 'A', level: 63, health: 1e9, maxHealth: 1e9, armor: 0, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
    const b: Unit = { ...a, id: 1, name: 'B', x: 1.5, auras: new Map() };
    c.targets = [a, b];
    c.target = a;
    c.player.z = -2;
    c.raid = new Set();
    c.reset();
    c.random = () => 0.99;
    c.applyAura(c.player, { id: 'sweepingStrikes', name: 'Sweeping Strikes', icon: 'sweepingStrikes', duration: 20, stacks: 5 });
    const rows: { source: string; target: Unit; outcome: string; amount: number }[] = [];
    c.on('damage', (h) => rows.push({ source: h.source, target: h.target, outcome: h.outcome, amount: h.amount }));
    return { c, a, b, rows };
  };
  // Sweeping Strikes' copy: the hit before armor with your damage bonuses once more, Two-Handed Weapon Specialization
  // only once, never a crit.
  {
    const { c, a, b, rows } = setup('arms-2h');
    c.applyAura(c.player, { id: 'deathWish', name: 'Death Wish', icon: 'deathWish', duration: 30, damageDone: 1.2 });
    const expected = 1000 * (c.mod.physicalDamage / 1.06) * c.auraProduct('damageDone');
    c.deal({ target: a, source: 'mortalStrike', outcome: 'crit', school: 'physical', amount: 1000, white: false, hand: 'main' });
    const copy = rows.find((h) => h.source === 'sweepingStrikesCopy');
    if (Math.abs(c.mod.physicalDamage - 1.06) > 1e-9) failures.push(`Arms with a two-hander: physical damage x${c.mod.physicalDamage}, expected x1.06`);
    if (!copy || copy.target !== b || copy.outcome !== 'hit' || Math.abs(copy.amount - expected) > 1) {
      failures.push(`Sweeping Strikes copy of a 1000 crit with Death Wish, no armor: ${copy ? `${copy.outcome} ${copy.amount} on ${copy.target.name}` : 'none'}, expected a ${expected.toFixed(0)} hit on B`);
    }
    if (c.aura(c.player, 'sweepingStrikes')?.stacks !== 4) failures.push('A Sweeping Strikes copy did not spend one charge');
    // A hit on the second dummy copies back to the first.
    c.deal({ target: b, source: 'mortalStrike', outcome: 'hit', school: 'physical', amount: 1000, white: false, hand: 'main' });
    if (!rows.some((h) => h.source === 'sweepingStrikesCopy' && h.target === a)) failures.push('A hit on the second dummy brought no Sweeping Strikes copy on the first');
  }
  // An Execute below 20% brings the normalized strike, which rolls its own crit and starts Deep Wounds.
  {
    const { c, a, b, rows } = setup('arms-2h');
    a.health = 0.1 * a.maxHealth;
    c.random = () => 0;
    c.deal({ target: a, source: 'execute', outcome: 'hit', school: 'physical', amount: 500, white: false, hand: 'main' });
    const strike = rows.find((h) => h.source === 'sweepingStrikesStrike');
    if (rows.some((h) => h.source === 'sweepingStrikesCopy')) failures.push('An Execute below 20% brought a Sweeping Strikes copy');
    if (!strike || strike.target !== b || strike.outcome !== 'crit') failures.push(`An Execute below 20% brought ${strike ? `a ${strike.outcome} strike` : 'no Sweeping Strikes strike'}, expected one that rolls its own crit`);
    if (!c.aura(b, 'deepWounds')) failures.push('The Sweeping Strikes strike crit and started no Deep Wounds');
  }
  // Whirlwind brings one strike a cast and no copies.
  {
    const { c, rows } = setup('fury-dw');
    c.player.resource = 100;
    c.use('whirlwind');
    const n = (s: string) => rows.filter((h) => h.source === s).length;
    if (n('whirlwind') !== 2 || n('sweepingStrikesStrike') !== 1 || n('sweepingStrikesCopy') !== 0) {
      failures.push(`Whirlwind on two dummies with Sweeping Strikes: ${n('whirlwind')} main-hand hits, ${n('sweepingStrikesStrike')} strikes, ${n('sweepingStrikesCopy')} copies; expected 2, 1, 0`);
    }
    if (c.aura(c.player, 'sweepingStrikes')?.stacks !== 4) failures.push('A Whirlwind spent more than one Sweeping Strikes charge');
  }
  // Unbridled Wrath's rage makes 5 threat that Defensive Stance does not scale.
  {
    const threatOf = (r: number) => {
      const c = new Combat(warrior, { ...(warrior.defaultOptions ?? {}), build: 'prot-offensive' });
      c.stats = structuredClone(warrior.builds!.find((x) => x.id === 'prot-offensive')!.stats);
      const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 0, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
      c.targets = [dummy];
      c.target = dummy;
      c.raid = new Set();
      c.reset();
      c.player.inCombat = true;
      c.random = () => r;
      c.deal({ target: dummy, source: 'melee_mh', outcome: 'hit', school: 'physical', amount: 100, white: true, hand: 'main', weaponStrike: true });
      return { threat: c.meter.threat, procs: c.counters.unbridledWrath ?? 0 };
    };
    const proc = threatOf(0), none = threatOf(0.99);
    if (proc.procs !== 1 || none.procs !== 0 || Math.abs(proc.threat - none.threat - 5) > 1e-6) {
      failures.push(`Unbridled Wrath in Defensive Stance: ${(proc.threat - none.threat).toFixed(2)} threat (${proc.procs}/${none.procs} procs), expected 5`);
    }
  }
  // Arms' Stance Dance: from Berserker Stance back to Battle Stance for an Overpower, outside the execute phase.
  {
    const { c, a } = setup('arms-2h');
    c.removeAura(c.player, 'sweepingStrikes');
    c.player.inCombat = true;
    c.player.autoAttacking = true;
    c.applyAura(c.player, { id: 'battleShout', name: 'Battle Shout', icon: 'battleShout', duration: 120, attackPower: 0 });
    c.player.resource = 30;
    c.use('berserkerStance');
    c.update(1.6);
    c.player.resource = 30;
    c.applyAura(c.player, { id: 'overpowerReady', name: 'Overpower', icon: 'overpower', duration: 5 });
    const pick = warrior.suggest?.(c);
    if (pick !== 'battleStance') failures.push(`Arms in Berserker Stance with Overpower open: suggests ${pick}, expected Battle Stance`);
    a.health = 0.1 * a.maxHealth;
    if (warrior.suggest?.(c) === 'battleStance') failures.push('Arms swaps back to Battle Stance for Overpower in the execute phase');
  }
  // Fury with a two-hander: Heroic Strike from 70 rage and stance swaps up to 70.
  {
    let hs = 0, swap = 0;
    const r = play(warrior, {
      build: 'fury-2h',
      onSuggest: (id, cc) => {
        if (id === 'heroicStrike' && cc.player.resource < 70) hs++;
        if (id === 'battleStance' && cc.player.resource > 70) swap++;
      },
    });
    if (hs) failures.push(`Fury with a two-hander queued Heroic Strike under 70 rage ${hs} times`);
    if (swap) failures.push(`Fury with a two-hander went to Battle Stance above 70 rage ${swap} times`);
    if (!r.used.heroicStrike || !r.used.overpower) failures.push('Fury with a two-hander never used Heroic Strike or Overpower');
  }
}
// WoWSims 4269136: Balance.
{
  const m = new Combat(druidBalance, { ...druidBalance.defaultOptions, build: 'moonkin' });
  m.reset();
  if (m.cost(m.ability('wrath')!) !== 45) failures.push(`Starlight Wrath and Moonglow do not multiply: Wrath costs ${m.cost(m.ability('wrath')!)} mana, expected 45`);
  const o = play(druidBalance, { build: 'moonkin', seconds: 5 });
  if (o.used.wrath !== 2 || o.used.moonfire !== 1 || o.used.insectSwarm !== 1 || o.used.starfire || o.c.aura(o.c.player, 'eclipse')?.stacks !== 4) {
    failures.push('Balance does not open Wrath, Wrath, Moonfire, Insect Swarm with 4 Eclipse charges');
  }
}
// WoWSims 4269136: Revelation.
{
  const make = (sp: Spec, build: string) => {
    const b = sp.builds!.find((x) => x.id === build)!;
    const c = new Combat(sp, { ...(sp.defaultOptions ?? {}), build, ...(b.options ?? {}), revelation: true, lockMana: true });
    c.stats = structuredClone(b.stats);
    const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 0, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
    const other: Unit = { ...dummy, id: 1, name: 'Other', x: 1.5, auras: new Map() };
    c.targets = [dummy, other];
    c.target = dummy;
    c.player.z = -5;
    c.raid = new Set();
    c.reset();
    return { c, dummy, other };
  };
  const charge = (c: Combat) => c.applyAura(c.player, { id: 'revelation', name: 'Revelation', icon: 'cdn:inv_misc_note_01', duration: 15, directSpellCrit: 100 });
  // The charge makes a direct hit crit, never a DoT's tick.
  {
    const { c, dummy } = make(shamanElemental, 'elemental-fs');
    charge(c);
    const direct = c.spellCritChance();
    let ticked = -1;
    c.applyAura(dummy, { id: 'testDot', name: 'Test DoT', icon: 'flameShock', duration: 3, period: 1, onTick: (cc) => { ticked = cc.spellCritChance(); } });
    c.update(1.05);
    if (!(direct >= 100) || !(ticked >= 0 && ticked < 100)) failures.push(`Revelation's charge: direct crit ${direct.toFixed(0)}%, a DoT tick's ${ticked.toFixed(0)}%; expected 100+ and the usual`);
  }
  // One roll per hit event: Chain Lightning's two targets roll once, Lightning Overload's copy rolls apart.
  {
    const { c, dummy, other } = make(shamanElemental, 'elemental-fs');
    c.random = () => 0;
    for (const [u, source] of [[dummy, 'chainLightning'], [other, 'chainLightning'], [dummy, 'lightningOverload']] as [Unit, string][]) {
      c.deal({ target: u, source, outcome: 'hit', school: 'nature', amount: 500, white: false, spell: true });
    }
    if (c.counters.revelation !== 2) failures.push(`Revelation rolls on a two-target Chain Lightning and its copy: ${c.counters.revelation ?? 0} charges, expected 2`);
    c.update(0.5);
    c.deal({ target: dummy, source: 'lightningBolt', outcome: 'crit', school: 'nature', amount: 900, white: false, spell: true });
    if (c.counters.revelationSpent !== 1 || c.aura(c.player, 'revelation')) failures.push('The next Lightning Bolt did not spend the charge');
  }
  // A channel: Mind Flay's first tick crits and spends the charge; Arcane Missiles' first missile does.
  for (const [sp, build, id] of [[priestShadow, 'shadow', 'mindFlay'], [mageArcane, 'arcane', 'arcaneMissiles']] as [Spec, string, string][]) {
    const { c } = make(sp, build);
    c.random = () => 0.5;
    charge(c);
    c.update(0.1);
    c.player.mana = c.player.maxMana;
    if (!c.use(id)) { failures.push(`Revelation check: could not cast ${id}`); continue; }
    for (let t = 0; t < 6; t += 0.1) c.update(0.1);
    const row = c.meter.rows.get(id);
    if (row?.crits !== 1 || c.counters.revelationSpent !== 1) failures.push(`${id} with a charge: ${row?.crits ?? 0} crits of ${row?.hits ?? 0}, ${c.counters.revelationSpent ?? 0} spent; expected the first tick alone`);
  }
}
// WoWSims 4269136: Rogue.
{
  // Death Mark stores physical damage only, and stops at its limit as it stores.
  const c = new Combat(rogue, { ...(rogue.defaultOptions ?? {}), build: 'hemo-gs' });
  c.stats = structuredClone(rogue.builds!.find((x) => x.id === 'hemo-gs')!.stats);
  const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 0, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
  c.targets = [dummy];
  c.target = dummy;
  c.player.z = -2;
  c.raid = new Set();
  c.reset();
  c.random = () => 0.5;
  c.player.resource = 100;
  c.addComboPoints(dummy, 5);
  c.use('deathMark');
  const mark = c.aura(dummy, 'deathMark');
  if (!mark) failures.push('Death Mark did not land in the Rogue check');
  else {
    const value = () => mark.value ?? 0;
    c.deal({ target: dummy, source: 'deadlyPoison', outcome: 'hit', school: 'nature', amount: 500, white: false, periodic: true });
    if (value() !== 0) failures.push(`Death Mark stored ${value()} from Deadly Poison`);
    c.deal({ target: dummy, source: 'sinisterStrike', outcome: 'hit', school: 'physical', amount: 1000, white: false });
    if (Math.abs(value() - 1000 * 0.12 * 5 * 1.2) > 1e-6) failures.push(`Death Mark stored ${value()} of a 1000 hit at 5 points with Coup de Grace 3/3, expected 720`);
    c.deal({ target: dummy, source: 'sinisterStrike', outcome: 'hit', school: 'physical', amount: 1e6, white: false });
    const full = value();
    c.deal({ target: dummy, source: 'sinisterStrike', outcome: 'hit', school: 'physical', amount: 1000, white: false });
    if (!(full > 720 && full < 1e5) || value() !== full) failures.push(`Death Mark's limit: ${full} stored after a huge hit, ${value()} after one more`);
    let paid = -1;
    c.on('damage', (h) => { if (h.source === 'deathMark') paid = h.amount; });
    for (let t = 0; t < 7; t += 0.1) c.update(0.1);
    if (paid !== Math.round(full)) failures.push(`Death Mark paid ${paid}, it stored ${Math.round(full)}`);
  }
  // Mutilate: Eviscerate from 3 points and Cold Blood from 4.
  let early = 0, at3 = 0;
  play(rogue, {
    build: 'mutilate-gs',
    onSuggest: (id, cc) => {
      const cp = cc.comboPointsOn(cc.target);
      if (id === 'eviscerate' && cp < 3) early++;
      if (id === 'eviscerate' && cp === 3) at3++;
    },
  });
  if (early || !at3) failures.push(`Mutilate: ${early} Eviscerates under 3 points, ${at3} at 3`);
  // A build with neither Improved Ambush nor Premeditation keeps its Vanish while Garrote is up.
  let idle = 0;
  play(rogue, { build: 'combat-gs', onSuggest: (id, cc) => { if (id === 'vanish' && cc.aura(cc.target!, 'garrote')) idle++; } });
  if (idle) failures.push(`Combat vanished ${idle} times with Garrote up and nothing to open`);
}
// WoWSims 4269136: Hunter, Shaman, Paladin.
{
  // The pet: a Raptor at 2.0 sec whose swings crit, deciding every 0.8 sec and waiting two steps after a cast.
  const casts: number[] = [];
  const pet = play(hunterBm, {
    build: 'bm', options: { lockMana: true },
    onStart: (c) => c.on('damage', (h) => { if (h.source === 'petBite' || h.source === 'petClaw') casts.push(c.t); }),
  });
  // Since WoWSims 0bc8bf0 BM's pet is a Cat with Faster Attack II (1.6 sec).
  if (pet.c.options.petSpeed !== '1.6' || !pet.c.meter.rows.get('petMelee')?.crits) failures.push('The BM pet is not the 1.6 sec Cat (Faster Attack II), or its swings never crit');
  const gaps = casts.slice(1).map((t, i) => t - casts[i]);
  const offGrid = gaps.filter((g) => g < 1.6 - 1e-6 || Math.abs(g / 0.8 - Math.round(g / 0.8)) > 1e-6);
  if (casts.length < 50 || offGrid.length) failures.push(`Pet casts: ${casts.length}, ${offGrid.length} gaps off the 0.8 sec grid or under 1.6 sec (${offGrid.slice(0, 3).map((g) => g.toFixed(2)).join(', ')})`);
  // Immolation Trap arms 0.8-1.6 sec after it is placed; its first tick comes 3 sec later.
  let placed = -1, burned = -1;
  play(hunterSv, {
    build: 'sv-pet',
    onStart: (c) => {
      c.on('ability', ({ id }) => { if (id === 'immolationTrap' && placed < 0) placed = c.t; });
      c.on('damage', (h) => { if (h.source === 'immolationTrap' && burned < 0) burned = c.t; });
    },
  });
  if (placed < 0 || !(burned - placed >= 3.8 - 1e-6 && burned - placed <= 4.6 + 1e-6)) failures.push(`Immolation Trap: first tick ${(burned - placed).toFixed(2)} sec after it was placed, expected 3.8-4.6`);
  // Holy Shield's block damage never crits; the Shieldsworn strike rolls its own.
  const pr = play(paladinProt, { build: 'prot-shieldsworn' });
  if (pr.c.meter.rows.get('holyShield')?.crits !== 0 || !((pr.c.meter.rows.get('shieldswornStrike')?.crits ?? 0) > 0)) {
    failures.push(`Holy Shield crits: ${pr.c.meter.rows.get('holyShield')?.crits}, Shieldsworn strike crits: ${pr.c.meter.rows.get('shieldswornStrike')?.crits}; expected 0 and some`);
  }
  // Ret's Seal of Fury twist: Judgement waits under Seal of Fury.
  let judgedFury = 0;
  const fury = play(paladinRet, {
    build: 'ret', options: { uwTwist: 'fury', lockMana: true },
    onSuggest: (id, cc) => { if (id === 'judgement' && cc.aura(cc.player, 'sealOfFury')) judgedFury++; },
  });
  if (judgedFury || !((fury.used.sealOfFury ?? 0) > 10) || !((fury.c.counters.storedSeals ?? 0) > 50)) {
    failures.push(`Ret Seal of Fury twist: ${judgedFury} Judgements under Fury, ${fury.used.sealOfFury ?? 0} Seals of Fury, ${fury.c.counters.storedSeals ?? 0} stored seals`);
  }
  // Shaman Flurry: a white crit and its two Windfury Weapon hits in the same instant leave two charges.
  {
    const c = new Combat(shamanEnhancement, { ...(shamanEnhancement.defaultOptions ?? {}) });
    c.stats = structuredClone(shamanEnhancement.builds!.find((x) => x.id === 'enhancement')!.stats);
    const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor: 0, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
    c.targets = [dummy];
    c.target = dummy;
    c.reset();
    c.random = () => 0.99;
    c.mod.windfuryWeapon = null;
    c.deal({ target: dummy, source: 'melee_mh', outcome: 'crit', school: 'physical', amount: 100, white: true, hand: 'main', weaponStrike: true });
    for (let i = 0; i < 2; i++) c.deal({ target: dummy, source: 'windfuryWeapon', outcome: 'hit', school: 'physical', amount: 100, white: false, hand: 'main', weaponStrike: true });
    if (c.aura(c.player, 'flurry')?.stacks !== 2) failures.push(`Shaman Flurry after a white crit and two Windfury Weapon hits: ${c.aura(c.player, 'flurry')?.stacks ?? 0} charges, expected 2`);
  }
}
// WoWSims 933a712: Druid and Paladin.
{
  // Heart of the Wild 5/5 and Predatory Strikes 3/3 on top of WoWSims' druid sheets; the community sheets already count them.
  const cat = play(druidCat, { build: 'cat', seconds: 0 }).c, ca = druidCat.stats.attributes!;
  const ap = druidCat.stats.attackPower + 0.1 * ca.strength * 2 + 90;
  if (Math.abs(cat.attackPower() - ap) > 0.01) failures.push(`cat attack power ${cat.attackPower()}, expected ${ap}`);
  if (cat.player.maxMana !== Number(cat.options.mana) + Math.round(0.1 * ca.intellect * 15)) failures.push(`cat mana ${cat.player.maxMana}`);
  const bear = play(druidBear, { build: 'bear', seconds: 0 }).c, ba = druidBear.stats.attributes!;
  if (bear.player.maxHealth !== druidBear.stats.tank!.health + Math.round(0.2 * ba.stamina * D_DRUID.perAttribute.staminaHealth)) failures.push(`bear health ${bear.player.maxHealth}`);
  if (bear.attackPower() !== druidBear.stats.attackPower + 90) failures.push(`bear attack power ${bear.attackPower()}`);
  if (Math.abs((bear.mod.critMultiplierFor.lacerate ?? 0) - 2.2) > 1e-9) failures.push("Lacerate misses Natural Instinct's crit damage");
  const bal = play(druidBalance, { build: 'moonkin', seconds: 0 }).c, ia = druidBalance.stats.attributes!.intellect * 0.1;
  if (bal.player.maxResource !== Number(bal.options.mana) + Math.round(ia * 15) || Math.abs(bal.mod.spellCrit - (4 + ia * 0.0167)) > 1e-9) failures.push('Balance misses Heart of the Wild');
  if (play(druidCat, { build: 'cat-feral', seconds: 0 }).c.attackPower() !== 829) failures.push('the community cat sheet counts its talents twice');
}
{
  // Vengeance comes after the crit's procs (EV-0224).
  const c = play(paladinRet, { build: 'ret', seconds: 0 }).c, u = c.targets[0];
  c.applyAura(c.player, { id: 'sealOfRighteousness', name: 'Seal of Righteousness', icon: 'sealOfRighteousness', duration: 30 });
  c.random = () => 0.5;
  let atSeal = -1;
  c.on('damage', (h) => { if (h.source === 'sealOfRighteousness') atSeal = c.aura(c.player, 'vengeance')?.stacks ?? 0; });
  c.deal({ target: u, source: 'melee_mh', outcome: 'crit', school: 'physical', amount: 500, white: true, hand: 'main', weaponStrike: true });
  c.update(0);
  if (atSeal !== 0 || c.aura(c.player, 'vengeance')?.stacks !== 1) failures.push(`Vengeance: the seal hit saw ${atSeal} stacks, expected 0, then 1`);
}
if (D_PAL.sealOfRighteousness.oneHandSlow !== 0.17) failures.push('one-handed Seal of Righteousness slope is not 0.17 (EV-0059)');
{
  // No Windfury Totem strike on a Shieldsworn Holy Strike (EV-0008).
  let prev = '', bad = 0, strikes = 0;
  play(paladinProt, {
    build: 'prot', raid: ['windfury'],
    onStart: (c) => c.on('damage', (h) => {
      if (h.source === 'windfuryTotem') { if (prev === 'holyStrike') bad++; return; }
      if (h.weaponStrike || h.white) { prev = h.source; if (h.source === 'holyStrike') strikes++; }
    }),
  });
  if (!strikes || bad) failures.push(`Windfury Totem rolled on ${bad} of ${strikes} Shieldsworn Holy Strikes`);
}
// WoWSims 933a712: Hunter and Warlock.
{
  // Pet Focus: faster with Quick Shots, Rapid Fire and Berserking, not Frenzy or Bestial Wrath; capped at 100.
  const { c } = play(hunterBm, { build: 'bm', seconds: 0 });
  const base = petFocusRate(c);
  c.applyAura(c.player, { id: 'quickShots', name: 'Quick Shots', icon: 'quickShots', duration: 12, rangedHaste: 0.3 });
  c.applyAura(c.player, { id: 'rapidFire', name: 'Rapid Fire', icon: 'rapidFire', duration: 15, rangedHaste: 0.4 });
  const both = petFocusRate(c);
  for (const id of ['berserking', 'frenzy', 'bestialWrath']) c.applyAura(c.player, { id, name: id, icon: id, duration: 8, ...(id === 'berserking' ? { rangedHaste: 0.1 } : {}) });
  const all = petFocusRate(c);
  if (Math.abs(base - 12) > 1e-9 || Math.abs(both - 21.84) > 1e-9 || Math.abs(all - 24.024) > 1e-9) failures.push(`pet Focus ${base}/${both}/${all} per second, expected 12/21.84/24.024`);
  let top = 0;
  play(hunterBm, { build: 'bm', seconds: 120, options: { lockMana: true }, onStart: (cc) => cc.afterDamage.push(() => { top = Math.max(top, hunterState(cc).focus); }) });
  if (top > 100 + 1e-9) failures.push(`pet Focus reached ${top}, its cap is 100`);
  if (hunterTalents.BUILDS.find((b) => b.id === 'sv-pet')!.talentString !== '53200005001-005005-5002302300500221') failures.push("SV Melee is not WoWSims' talents");
}
{
  // Decimation: +6% to Shadow Bolt and Searing Pain at any health, nothing to Immolate; its buff only from a landed cast.
  const hit = (talents?: string) => {
    const { c, dummy } = play(warlockDemonology, { build: 'pact', seconds: 0, options: { lockMana: true, ...(talents ? { talents } : {}) } });
    const out: Record<string, number> = {};
    c.afterDamage.push((h) => { out[h.source] = h.amount; });
    c.random = () => 0.99;
    for (const id of ['shadowBolt', 'searingPain', 'immolate']) c.ability(id)!.use(c, dummy);
    return out;
  };
  const on = hit(), off = hit('011-0005003231200301351-0550005003');
  if (Math.abs(on.shadowBolt / off.shadowBolt - 1.06) > 0.003 || Math.abs(on.searingPain / off.searingPain - 1.06) > 0.003 || on.immolate !== off.immolate) {
    failures.push(`Decimation: Shadow Bolt x${(on.shadowBolt / off.shadowBolt).toFixed(3)}, Searing Pain x${(on.searingPain / off.searingPain).toFixed(3)}, Immolate ${on.immolate}/${off.immolate}`);
  }
  const { c, dummy } = play(warlockDemonology, { build: 'pact', seconds: 0, options: { lockMana: true } });
  dummy.health = 0.2 * dummy.maxHealth;
  c.random = () => 0;
  c.ability('shadowBolt')!.use(c, dummy);
  c.ability('searingPain')!.use(c, dummy);
  if (c.aura(c.player, 'decimation')) failures.push('Decimation from a resisted cast');
  c.random = () => 0.99;
  c.ability('searingPain')!.use(c, dummy);
  if (!c.aura(c.player, 'decimation')) failures.push('No Decimation from a landed Searing Pain');
}
{
  // Shadow Bolt early with a Revelation charge while Improved Shadow Bolt is down or about to end (Wrack and Shadow Brand).
  const at = (sp: Spec, build: string, dots: string[], mana: number) => {
    const { c, dummy } = play(sp, { build, seconds: 0, options: { revelation: true } });
    for (const id of dots) c.applyAura(dummy, { id, name: id, icon: id, duration: 60, stacks: 6 });
    c.player.inCombat = true;
    c.player.resource = Math.round(c.player.maxResource * mana);
    c.player.cooldowns.set('potion', { start: 0, end: 999 });
    const seq = [sp.suggest!(c)];
    c.applyAura(c.player, { id: 'revelation', name: 'Revelation', icon: 'cdn:inv_misc_note_01', duration: 15, directSpellCrit: 100 });
    seq.push(sp.suggest!(c)!);
    c.applyAura(dummy, { id: 'improvedShadowBolt', name: 'Improved Shadow Bolt', icon: 'shadowBolt', duration: 12 });
    seq.push(sp.suggest!(c)!);
    c.applyAura(dummy, { id: 'improvedShadowBolt', name: 'Improved Shadow Bolt', icon: 'shadowBolt', duration: 1 });
    seq.push(sp.suggest!(c)!);
    return seq.join(' ');
  };
  const wr = at(warlockAffliction, 'affliction-deep', ['corruption', 'baneOfAgony', 'siphonLife', 'curseOfElements'], 1);
  const pa = at(warlockDemonology, 'pact', ['corruption', 'immolate', 'baneOfDoom', 'curseOfElements', 'demonicBrand'], 0.25);
  // Since WoWSims 0bc8bf0 the Wrack list casts Shadow Bolt on Shadow Trance only; Shadow Brand keeps the Revelation bolt.
  if (wr !== 'wrack wrack wrack wrack') failures.push(`Wrack's list cast a Revelation Shadow Bolt: ${wr}`);
  if (pa !== 'lifeTap shadowBolt lifeTap shadowBolt') failures.push(`Shadow Brand's Revelation Shadow Bolt: ${pa}`);
}
// WoWSims 933a712: Windfury Totem's rules, Warrior and Rogue.
{
  const make = (sp: Spec, build: string, raid: string[] = []) => {
    const b = sp.builds!.find((x) => x.id === build)!;
    const c = new Combat(sp, { ...(sp.defaultOptions ?? {}), build, ...(b.options ?? {}) });
    c.stats = structuredClone(b.stats);
    const a: Unit = { id: 0, name: 'A', level: 63, health: 1e9, maxHealth: 1e9, armor: 3731, auras: new Map(), x: 0, z: 0, facing: Math.PI, radius: 0.5 };
    const other: Unit = { ...a, id: 1, name: 'B', x: 1.5, armor: 0, auras: new Map() };
    c.targets = [a, other];
    c.target = a;
    c.player.z = 2;
    c.player.facing = Math.PI;
    c.raid = new Set(raid);
    c.reset();
    return { c, a, other };
  };
  // Windfury Totem: no roll from a strike with the shield or a Windfury Weapon hit; Shank rolls it.
  const totem = (sp: Spec, build: string, hit: Partial<Parameters<Combat['deal']>[0]>) => {
    const { c, a } = make(sp, build, ['windfury']);
    c.random = () => 0;
    c.deal({ target: a, source: 'x', outcome: 'hit', school: 'physical', amount: 100, white: false, hand: 'main', weaponStrike: true, ...hit } as Parameters<Combat['deal']>[0]);
    return (c.counters.windfuryTotem ?? 0) > 0;
  };
  if (totem(warrior, 'prot-offensive', { source: 'shieldSlam', withShield: true })) failures.push('Shield Slam rolled Windfury Totem');
  if (!totem(warrior, 'prot-offensive', { source: 'revenge' })) failures.push('Revenge did not roll Windfury Totem (the check does nothing)');
  if (totem(shamanEnhancement, 'enhancement', { source: 'windfuryWeapon' })) failures.push('A Windfury Weapon hit rolled Windfury Totem');
  if (!totem(rogue, 'combat-gs', { source: 'shank', hand: 'off' })) failures.push('Shank did not roll Windfury Totem');
  if (totem(rogue, 'combat-gs', { source: 'melee_oh', hand: 'off', white: true })) failures.push('An off-hand swing rolled Windfury Totem');
  // The warrior's shield strikes carry the flag.
  {
    const { c } = make(warrior, 'prot-offensive');
    c.random = () => 0.5;
    c.player.resource = 100;
    const shield: boolean[] = [];
    c.on('damage', (h) => { if (h.source === 'shieldSlam') shield.push(!!h.withShield); });
    c.use('shieldSlam');
    if (shield.join() !== 'true') failures.push(`Shield Slam's hit with the shield flag: ${shield.join() || 'none'}`);
  }
  // Thunder Clap: 103 plus 7% of attack power, threat equal to its damage.
  {
    const { c } = make(warrior, 'prot-offensive');
    c.random = () => 0.5;
    c.player.resource = 100;
    c.player.inCombat = true;
    const before = c.meter.threat;
    c.use('thunderClap');
    const hit = c.meter.rows.get('thunderClap');
    const expected = Math.round((103 + 0.07 * c.attackPower()) * c.auraProduct('damageDone'));
    const onA = c.meter.rows.get('thunderClap')?.total ?? 0;
    if (!hit || Math.abs(onA / Math.max(1, hit.hits) - expected) > 1) failures.push(`Thunder Clap hit for ${hit ? onA / hit.hits : 0}, expected ${expected}`);
    const perDamage = (c.meter.threat - before) / Math.max(1, onA) / (c.mod.threat * c.auraProduct('threat'));
    if (Math.abs(perDamage - 1) > 0.02) failures.push(`Thunder Clap threat ${perDamage.toFixed(2)}x its damage, expected 1`);
  }
  // Intercept: a level 63 boss takes no damage from it; a lower target takes the stun's.
  for (const level of [63, 60]) {
    const { c, a } = make(warrior, 'fury-dw');
    a.level = level;
    c.player.z = -15 * 0.9144;
    c.player.facing = 0;
    a.facing = 0;
    c.random = () => 0.5;
    c.player.resource = 100;
    c.player.inCombat = true;
    if (!c.use('intercept')) { failures.push('Intercept check: could not cast it'); continue; }
    const dealt = c.meter.rows.get('intercept')?.total ?? 0;
    if (level === 63 ? dealt !== 0 : !(dealt > 0)) failures.push(`Intercept on a level ${level} target dealt ${dealt}`);
  }
  // Blade Flurry's copy pays the second target's armor.
  {
    const { c, a, other } = make(rogue, 'combat-gs');
    c.applyAura(c.player, { id: 'bladeFlurry', name: 'Blade Flurry', icon: 'bladeFlurry', duration: 15 });
    let copy = -1;
    c.on('damage', (h) => { if (h.source === 'bladeFlurryCopy' && h.target === other) copy = h.amount; });
    c.deal({ target: a, source: 'sinisterStrike', outcome: 'hit', school: 'physical', amount: 1000, white: false });
    const ignore = 1 - (1 - c.mod.armorIgnore) * (1 - (c.mod.armorIgnoreFor.sinisterStrike ?? 0));
    const expected = Math.round(1000 / (1 - c.armorReduction(a, ignore)));
    if (Math.abs(copy - expected) > 1) failures.push(`Blade Flurry copied a 1000 hit through 3731 armor onto no armor as ${copy}, expected ${expected}`);
  }
}
// WoWSims 0bc8bf0: the raid boss, tank talents on top of the sheet, haste from enchants.
{
  // The boss: a 6260 base swing with 320 attack power, base x (1 + 0.5 U + 0.00052 AP).
  const { c, dummy } = play(warrior, { build: 'prot', seconds: 0 });
  if (Math.abs(c.enemyMeanHit() - 6260 * (1.25 + 320 * 0.00052)) > 1e-6) failures.push(`the boss's mean swing is ${c.enemyMeanHit()}, expected ${6260 * (1.25 + 320 * 0.00052)}`);
  dummy.auras.set('demo', { id: 'demo', name: 'Demoralizing Shout', icon: 'demoralizingShout', start: 0, end: 99, duration: 99, apReduction: 210 } as never);
  if (Math.abs(c.enemyApShare(dummy) - 110 * 0.00052) > 1e-9) failures.push('Demoralizing Shout does not lower the boss attack power share');
  if (warrior.tankDamage !== 6260) failures.push(`Warrior tankDamage ${warrior.tankDamage}, expected 6260`);
  // Talents on top of a tank sheet: extra dodge and defense reach the boss's table.
  const before = c.enemyTable(dummy);
  c.mod.tankDodge = 5;
  c.mod.tankDefense = 10;
  const after = c.enemyTable(dummy);
  if (Math.abs(after.dodge - before.dodge - 5.4) > 1e-9 || Math.abs(before.miss - after.miss + 0.4) > 1e-9) failures.push(`tank talents: dodge +${(after.dodge - before.dodge).toFixed(2)}, miss +${(after.miss - before.miss).toFixed(2)}; expected +5.4 and +0.4`);
  // Arcanum of Rapidity x2 on the Fury sheet: 2% attack speed; Minor Haste on Frost: 1% casting speed.
  const fury = play(warrior, { build: 'fury-dw', seconds: 0 }).c;
  if (Math.abs(fury.haste() - 1.02) > 1e-9) failures.push(`Fury's attack speed from enchants x${fury.haste()}, expected x1.02`);
  const frost = play(mageFrost, { build: 'frost', seconds: 0 }).c;
  if (Math.abs(frost.castHaste() - 1.01) > 1e-9) failures.push(`Frost's casting speed from Minor Haste x${frost.castHaste()}, expected x1.01`);
}
// WoWSims 0bc8bf0: Hunter, Warlock and Priest.
{
  // The pet's white swing from the creature DPS (72.54), x0.83; a Cat with Faster Attack II hits x0.8 as often x1.25.
  const hitOf = (speed: string) => { const m = play(hunterBm, { build: 'bm', options: { lockMana: true, petSpeed: speed } }).c.meter.rows.get('petMelee')!; return m.total / m.hits; };
  const raptor = hitOf('2'), cat = hitOf('1.6');
  if (Math.abs(cat / raptor - 0.8) > 0.04) failures.push(`Faster Attack II swing x${(cat / raptor).toFixed(2)} of a Raptor's, want 0.8`);
  if (raptor < 125 || raptor > 152) failures.push(`A Raptor's white swing averages ${raptor.toFixed(1)}, want about 139`);
  // Strider Kick shares Aimed Shot's and Multi-Shot's cooldown: it holds them 8 sec, either holds it 6.
  const { c } = play(hunterSv, { build: 'sv-pet', seconds: 0 });
  c.startCooldown('striderKick', 8);
  const a = c.cooldownLeft('aimedShot').left, m = c.cooldownLeft('multiShot').left;
  c.player.cooldowns.clear();
  c.startCooldown('multiShot', 6);
  const k = c.cooldownLeft('striderKick').left;
  if (a !== 8 || m !== 8 || k !== 6) failures.push(`Strider Kick's shared cooldown ${a}/${m}/${k}, want 8/8/6`);
  // Several dummies: Multi-Shot first; Explosive Trap first in melee.
  const mm3 = play(hunterMm, { build: 'mm', targets: 3, options: { lockMana: true } });
  if (!((mm3.used.multiShot ?? 0) > 40) || mm3.used.aimedShot) failures.push('Three dummies: Multi-Shot is not first');
  const sv3 = play(hunterSv, { build: 'sv-pet', targets: 3, options: { lockMana: true } });
  if (!((sv3.used.explosiveTrap ?? 0) >= 15) || sv3.used.immolationTrap || !((sv3.c.meter.rows.get('explosiveTrap')?.hits ?? 0) > 300)) failures.push('Three dummies in melee: no Explosive Trap first');
  // Improved Mind Flay 18/35%, compounding.
  const pr = play(priestShadow, { build: 'shadow', seconds: 0 }).c;
  const row = priestShadow.chances!(pr).flatMap((g) => g.rows).find((r) => r[0] === 'Mind Flay')?.[1] ?? '';
  if (!row.includes('x1.00 / 1.35 / 1.82')) failures.push(`Improved Mind Flay ramp: ${row}`);
  // The Succubus' swing: WoWSims' Sayaad x0.83.
  const pact = play(warlockDemonology, { build: 'pact', options: { lockMana: true } });
  const sw = pact.c.meter.rows.get('petMelee')!;
  if (sw.total / sw.hits < 60 || sw.total / sw.hits > 78) failures.push(`Succubus swing averages ${(sw.total / sw.hits).toFixed(1)}, want about 69`);
}
// WoWSims 0bc8bf0: Rogue and Warrior.
{
  const fresh = (sp: Spec, build: string, raid: string[] = [], armor = 0) => {
    const b = sp.builds!.find((x) => x.id === build)!;
    const c = new Combat(sp, { ...(sp.defaultOptions ?? {}), build, ...(b.options ?? {}) });
    c.stats = structuredClone(b.stats);
    const dummy: Unit = { id: 0, name: 'Dummy', level: 63, health: 1e9, maxHealth: 1e9, armor, auras: new Map(), x: 0, z: 0, facing: 0, radius: 0.5 };
    c.targets = [dummy];
    c.target = dummy;
    c.player.z = -2;
    c.raid = new Set(raid);
    c.reset();
    return { c, dummy };
  };
  // Death Mark: the limit takes 1.5 after Coup de Grace; Windfury Totem's strikes store nothing.
  {
    const { c, dummy } = fresh(rogue, 'hemo-gs');
    c.random = () => 0.5;
    c.player.resource = 100;
    c.addComboPoints(dummy, 5);
    c.use('deathMark');
    const mark = c.aura(dummy, 'deathMark');
    if (!mark) failures.push('Death Mark did not land in the 0bc8bf0 check');
    else {
      c.deal({ target: dummy, source: 'windfuryTotem', outcome: 'hit', school: 'physical', amount: 1000, white: false, hand: 'main' });
      if ((mark.value ?? 0) !== 0) failures.push(`Death Mark stored ${mark.value} from a Windfury Totem strike`);
      c.deal({ target: dummy, source: 'sinisterStrike', outcome: 'hit', school: 'physical', amount: 1e6, white: false });
      const limit = (156 + 245 * 5 + 0.04 * 5 * c.stats.attackPower) * (1 + (c.stats.crit + c.mod.crit) / 100) * 1.2 * 1.5;
      if (Math.abs((mark.value ?? 0) - limit) > 1e-6) failures.push(`Death Mark's limit ${mark.value}, expected ${limit} (Coup de Grace x1.2, then x1.5)`);
    }
  }
  // Expose Armor landing takes the raid's Sunder Armor off; a missed one leaves it and refunds 80%.
  {
    const { c, dummy } = fresh(rogue, 'combat-gs', ['sunderArmor'], 3731);
    c.random = () => 0.5;
    c.player.resource = 100;
    c.addComboPoints(dummy, 2);
    c.use('exposeArmor');
    const expected = (3731 - 900) / (3731 - 900 + 5500);
    if (c.aura(dummy, 'raidSunder') || Math.abs(c.armorReduction(dummy) - expected) > 1e-9) failures.push(`Expose Armor at 2 points: raid Sunder ${c.aura(dummy, 'raidSunder') ? 'kept' : 'gone'}, armor reduction ${c.armorReduction(dummy)}, expected ${expected}`);
    const miss = fresh(rogue, 'combat-gs', ['sunderArmor'], 3731);
    miss.c.removeAura(miss.c.player, 'poised');
    miss.c.random = () => 0;
    miss.c.player.resource = 100;
    miss.c.addComboPoints(miss.dummy, 2);
    miss.c.use('exposeArmor');
    if (!miss.c.aura(miss.dummy, 'raidSunder') || Math.abs(miss.c.player.resource - 95) > 1e-9) failures.push(`A missed Expose Armor: raid Sunder ${miss.c.aura(miss.dummy, 'raidSunder') ? 'kept' : 'gone'}, ${miss.c.player.resource} energy, expected kept and 95`);
  }
  // Cold Blood survives a dodged Sinister Strike and goes with the next one that lands.
  {
    const { c } = fresh(rogue, 'combat-venom');
    c.player.resource = 100;
    c.use('coldBlood');
    const rolls = [0.5, 0.01];   // the weapon roll, then a dodge
    c.random = () => rolls.shift() ?? 0.5;
    c.use('sinisterStrike');
    const kept = !!c.aura(c.player, 'coldBlood');
    c.player.gcdEnd = 0;
    c.use('sinisterStrike');
    const row = c.meter.rows.get('sinisterStrike');
    if (!kept || c.aura(c.player, 'coldBlood') || row?.misses !== 1 || row?.crits !== 1) failures.push(`Cold Blood: kept after a dodge ${kept}, ${row?.misses} dodged, ${row?.crits} crit, still up ${!!c.aura(c.player, 'coldBlood')}`);
  }
  // Boot Knife: a 10 sec buff takes 10 Energy off the next finisher, spent landed or not; an avoided finisher refunds 80%.
  {
    const { c } = fresh(rogue, 'hemo-gs');
    c.removeAura(c.player, 'poised');
    c.random = () => 0;   // Boot Knife procs (5/5) and the Rupture misses
    c.player.resource = 50;
    const ss = c.cost(c.ability('sinisterStrike')!);
    c.use('shank');
    const buff = c.aura(c.player, 'bootKnife');
    const rupture = c.cost(c.ability('rupture')!);
    if (!buff || buff.end - buff.start !== 10 || rupture !== 15 || c.cost(c.ability('sinisterStrike')!) !== ss) failures.push(`Boot Knife: buff ${buff ? buff.end - buff.start : 'none'} sec, Rupture ${rupture} Energy, expected 10 sec and 15, builders unchanged`);
    const e0 = c.player.resource;
    c.player.gcdEnd = 0;
    c.use('rupture');
    if (c.aura(c.player, 'bootKnife') || Math.abs(c.player.resource - e0 + 3) > 1e-9) failures.push(`A missed Rupture with Boot Knife: ${c.player.resource - e0} Energy, buff ${c.aura(c.player, 'bootKnife') ? 'kept' : 'spent'}; expected -3 and spent`);
  }
  // Build 71309's numbers.
  {
    const { c } = fresh(rogue, 'combat-gs');
    if (c.mod.offHand !== 2) failures.push(`Dual Wield Specialization 2/2: off hand x${c.mod.offHand}, expected 2`);
    if (Math.abs(c.mod.damageFor.sinisterStrike - 1.3) > 1e-9) failures.push(`Aggression 3/3: Sinister Strike x${c.mod.damageFor.sinisterStrike}, expected 1.3`);
    const d = D_ROGUE;
    const want: [string, number, number][] = [
      ['Eviscerate min', d.eviscerate.min, 53.5], ['Eviscerate max', d.eviscerate.max, 160.5], ['Eviscerate a point', d.eviscerate.perCp, 168],
      ['Eviscerate AP a point', d.eviscerate.apPerCp, 0.032277], ['Rupture tick', d.rupture.tick, 41], ['Rupture a point', d.rupture.tickPerCp, 5.58],
      ['Rupture AP at 5', d.rupture.apPerTick[4], 0.03525], ['Garrote tick', d.garrote.tick, 109], ['Garrote AP', d.garrote.apPerTick, 0.0344835],
      ['Instant Poison mean', (d.instantPoison.min + d.instantPoison.max) / 2, 106], ['Instant Poison AP', d.instantPoison.ap, 0.01205],
      ['Deadly Poison tick', d.deadlyPoison.tick, 24], ['Deadly Poison AP', d.deadlyPoison.ap, 0.0089 * 24 / 18],
      ['Hemorrhage', d.hemorrhage.percent, 1.45], ['Hemorrhage dagger', d.hemorrhage.daggerPercent, 2.1], ['Hemorrhage bleeds', d.hemorrhage.bleedBonus, 0.4],
      ['Mutilate', d.mutilate.percent, 1], ['Mutilate poisoned', d.mutilate.poisonedBonus, 0.5], ['finisher refund', d.finisherRefund, 0.8],
    ];
    for (const [name, got, exp] of want) if (Math.abs(got - exp) > 1e-9) failures.push(`${name}: ${got}, expected ${exp}`);
  }
  // Death Mark list: Rupture waits for 4 points; at 5 points Hemorrhage with 75 Energy or more, else nothing.
  {
    const { c, dummy } = fresh(rogue, 'hemo-gs');
    c.player.inCombat = true;
    c.player.autoAttacking = true;
    for (const [id, s] of [['deathMark', 10], ['vanish', 300], ['shank', 10]] as [string, number][]) c.startCooldown(id, s);
    c.applyAura(c.player, { id: 'sliceAndDice', name: 'Slice and Dice', icon: 'sliceAndDice', duration: 20 });
    c.applyAura(dummy, { id: 'garrote', name: 'Garrote', icon: 'garrote', duration: 18 });
    c.player.resource = 60;
    c.addComboPoints(dummy, 3);
    const at3 = rogue.suggest!(c);
    c.addComboPoints(dummy, 1);
    const at4 = rogue.suggest!(c);
    c.applyAura(dummy, { id: 'rupture', name: 'Rupture', icon: 'rupture', duration: 16 });
    c.addComboPoints(dummy, 1);
    c.player.resource = 80;
    const at5 = rogue.suggest!(c);
    c.player.resource = 70;
    const at5low = rogue.suggest!(c);
    if (at3 === 'rupture' || at4 !== 'rupture' || at5 !== 'hemorrhage' || at5low !== null) failures.push(`Death Mark list: 3 points ${at3}, 4 ${at4}, 5 at 80 Energy ${at5}, 5 at 70 ${at5low}; expected no Rupture, rupture, hemorrhage, null`);
  }
  // Execute's cast attack always lands: Windfury Totem once even when the damage is avoided, and Weaponmaster on a sword.
  {
    const { c, dummy } = fresh(warrior, 'arms-2h', ['windfury']);
    c.player.inCombat = true;
    dummy.health = 0.1 * dummy.maxHealth;
    c.player.resource = 50;
    c.random = () => 0;
    c.use('execute');
    const exec = c.meter.rows.get('execute');
    if (c.counters.windfuryTotem !== 1 || !c.counters.weaponmaster || exec?.misses !== 1) failures.push(`An avoided Execute: ${c.counters.windfuryTotem ?? 0} totem strikes, ${c.counters.weaponmaster ?? 0} Weaponmaster, ${exec?.misses} avoided; expected 1, 1+, 1`);
    const quiet = fresh(warrior, 'fury-dw');
    quiet.c.player.inCombat = true;
    quiet.dummy.health = 0.1 * quiet.dummy.maxHealth;
    quiet.c.player.resource = 50;
    quiet.c.random = () => 0;
    quiet.c.use('execute');
    if (quiet.c.counters.windfuryTotem) failures.push('Execute rolled Windfury Totem without the totem');
  }
  // Last Stand's fade takes the added health away, down to 1.
  {
    const low = fresh(warrior, 'prot').c;
    low.playerHealthLocked = false;
    const max = low.player.maxHealth;
    low.player.health = max;
    low.use('lastStand');
    low.player.health = 1000;
    for (let t = 0; t < 21; t += 0.5) low.update(0.5);
    const high = fresh(warrior, 'prot').c;
    high.playerHealthLocked = false;
    high.player.health = high.player.maxHealth;
    high.use('lastStand');
    high.player.health = high.player.maxHealth - 100;
    for (let t = 0; t < 21; t += 0.5) high.update(0.5);
    if (low.player.health !== 1 || low.player.maxHealth !== max || high.player.health !== max - 100) failures.push(`Last Stand's fade: ${low.player.health} from 1000, ${high.player.health} from 100 under the top; expected 1 and ${max - 100}`);
  }
  // Protection: Thunder Clap's refresh, Sunder Armor to 5, then Demoralizing Shout; Sunder Armor last, away from Shield Slam.
  {
    const { c, dummy } = fresh(warrior, 'prot');
    c.player.inCombat = true;
    c.player.autoAttacking = true;
    c.applyAura(c.player, { id: 'battleShout', name: 'Battle Shout', icon: 'battleShout', duration: 120 });
    for (const id of ['revenge', 'shieldSlam', 'bloodthirst', 'mortalStrike', 'shieldBlock']) c.startCooldown(id, 5);
    c.player.resource = 60;
    const seq = [warrior.suggest!(c)];
    c.applyAura(dummy, { id: 'thunderClap', name: 'Thunder Clap', icon: 'thunderClap', duration: 30 });
    seq.push(warrior.suggest!(c));
    c.applyAura(dummy, { id: 'sunderArmor', name: 'Sunder Armor', icon: 'sunderArmor', duration: 30, stacks: 5 });
    seq.push(warrior.suggest!(c));
    c.applyAura(dummy, { id: 'demoralizingShout', name: 'Demoralizing Shout', icon: 'demoralizingShout', duration: 45 });
    c.applyAura(dummy, { id: 'rend', name: 'Rend', icon: 'rend', duration: 21 });
    c.queuedSwing = 'heroicStrike';
    c.startCooldown('bloodrage', 60);
    seq.push(warrior.suggest!(c));
    c.startCooldown('shieldSlam', 1);
    seq.push(warrior.suggest!(c));
    if (seq.map(String).join(' ') !== 'thunderClap sunderArmor demoralizingShout sunderArmor null') failures.push(`Protection: ${seq.map(String).join(' ')}; expected thunderClap sunderArmor demoralizingShout sunderArmor null`);
    const perHit = warrior.chances!(fresh(warrior, 'prot').c).find((g) => g.title.startsWith('Rage'))!.rows.find((r) => r[0].startsWith('Per hit'))![1];
    if (perHit !== '54.6 / 109.2 / 81.9 rage') failures.push(`Rage per boss hit ${perHit}, expected 54.6 / 109.2 / 81.9 rage`);
  }
}
// WoWSims 0bc8bf0: Shaman and Paladin.
{
  const cost = (c: Combat, id: string) => c.cost(c.ability(id)!);
  const ele = play(shamanElemental, { build: 'elemental-fs', seconds: 0 }).c;
  // Call of Thunder halves Lightning Bolt and Chain Lightning after Convection: 220 x 0.9 x 0.5 and 495 x 0.9 x 0.5.
  if (cost(ele, 'lightningBolt') !== 99 || cost(ele, 'chainLightning') !== 223) failures.push(`Call of Thunder: Lightning Bolt ${cost(ele, 'lightningBolt')} and Chain Lightning ${cost(ele, 'chainLightning')} mana, want 99 and 223`);
  if (ele.ability('elementalMastery')!.cooldown !== 120) failures.push('Lightning Mastery cooldown is not 2 min');
  // Ancestral Knowledge 5/5: +10% of the sheet's Intellect, 15 mana and 0.0169% spell crit each (Thundering Strikes 5 besides).
  const know = 0.1 * (ele.stats.attributes?.intellect ?? 0);
  if (!know || ele.player.maxResource !== Number(ele.options.mana) + Math.round(15 * know) || Math.abs(ele.mod.spellCrit - 5 - 0.0169 * know) > 1e-9) failures.push(`Ancestral Knowledge: ${ele.player.maxResource} mana, spell crit mod ${ele.mod.spellCrit}`);
  if (!shamanElemental.defaultRaid?.includes('darkInspiration') || !shamanElemental.defaultRaid.includes('judgementOfWisdom')) failures.push('Elemental default raid: want Dark Inspiration and Judgement of Wisdom');
  // One target: Chain Lightning whenever Lightning Mastery is down, never during it; no Earth Shock on Revelation.
  let inMastery = 0;
  const el = play(shamanElemental, { build: 'elemental-fs', options: { lockMana: true, revelation: true }, onSuggest: (id, cc) => { if (id === 'chainLightning' && cc.aura(cc.player, 'elementalMastery')) inMastery++; } });
  if (inMastery || !((el.used.chainLightning ?? 0) >= 25) || el.used.earthShock) failures.push(`Elemental: ${el.used.chainLightning ?? 0} Chain Lightnings, ${inMastery} suggested in Lightning Mastery, ${el.used.earthShock ?? 0} Earth Shocks`);
  // Enhancement at 5 stacks with Earth Shock ready: Lightning Bolt first on one target, Earth Shock first on three.
  for (const targets of [1, 3]) {
    let bolt = 0, shock = 0;
    play(shamanEnhancement, { build: 'enhancement', targets, options: { lockMana: true }, onSuggest: (id, cc) => {
      if (cc.aura(cc.player, 'maelstromWeapon')?.stacks === 5 && cc.cooldownLeft('earthShock').left === 0) { if (id === 'lightningBolt') bolt++; else if (id === 'earthShock') shock++; }
    } });
    if (targets === 1 ? shock || !bolt : bolt || !shock) failures.push(`Enhancement, ${targets} target(s), 5 stacks: ${bolt} Lightning Bolts and ${shock} Earth Shocks suggested first`);
  }
  // Maelstrom Weapon 5/5: +15% Lightning Bolt damage a stack, set at the cast (EV-0264), and +9% spell hit.
  const bolt = (stacks: number) => {
    const c = play(shamanEnhancement, { build: 'enhancement', seconds: 0 }).c;
    c.random = () => 0.5;
    for (let i = 0; i < stacks; i++) c.addStack(c.player, { id: 'maelstromWeapon', name: 'Maelstrom Weapon', icon: 'maelstromWeapon', duration: 30 }, 5);
    c.ability('lightningBolt')!.use(c, c.target!);
    return c.meter.rows.get('lightningBolt')?.total ?? 0;
  };
  if (Math.abs(bolt(5) / bolt(0) - 1.75) > 0.01) failures.push(`Maelstrom Lightning Bolt: ${bolt(5)} at 5 stacks, ${bolt(0)} at none; want x1.75`);
  const enh = play(shamanEnhancement, { build: 'enhancement', seconds: 0 }).c;
  if (spellHitChance(enh) - enh.totalHit() !== 9) failures.push('Maelstrom Weapon 5/5 does not give 9% spell hit');
  // Protection: Conviction stops short of Hammer of Wrath and the Judgements of Righteousness and Fury (EV-0249).
  const prot = play(paladinProt, { build: 'prot', seconds: 0 }).c;
  for (const id of ['hammerOfWrath', 'judgementOfRighteousness', 'judgementOfFury']) {
    if (Math.abs(prot.critChance('judgementOfCommand') - prot.critChance(id) - 6) > 1e-9) failures.push(`Conviction reached ${id}`);
  }
  // Toughness 3/5: +6% of the armor from items (not Agility's); Anticipation 5/5: +20 defense.
  const items = prot.stats.tank!.armor - 2 * (prot.stats.attributes?.agility ?? 0);
  if (prot.mod.tankDefense !== 20 || Math.abs(prot.mod.tankArmorFlat - 0.06 * items) > 1e-6) failures.push(`Prot on the sheet: +${prot.mod.tankDefense} defense, +${prot.mod.tankArmorFlat} armor`);
  const rf = prot.aura(prot.player, 'righteousFury');
  if (rf?.threat !== 1.8 || rf.schoolThreat?.holy !== 1.9 || Math.abs((rf.damageTaken ?? 1) - 0.88) > 1e-9) failures.push('Righteous Fury: want threat x1.8, Holy x1.9, 12% less damage at Improved 3/3');
  if (paladinProt.tankDamage !== 6260) failures.push(`Prot dummy swing ${paladinProt.tankDamage}, want 6260`);
  if (D_PAL.holyShield.damage !== 181 || D_PAL.judgementOfFury.min !== 126 || D_PAL.sealOfFury.damage !== 29) failures.push('Build 71309 paladin numbers');
  // Sanctified Judgement 3/3: 60% of the seal's cost after Benediction (Seal of Fury 200; Seal of Command 210 x 0.9).
  for (const [sp, build, seal, want] of [[paladinProt, 'prot', 'sealOfFury', 120], [paladinRet, 'ret', 'sealOfCommand', 113.4]] as [Spec, string, string, number][]) {
    const c = play(sp, { build, seconds: 0 }).c;
    c.random = () => 0;
    c.use(seal);
    c.update(2);
    c.use('judgement');
    if (Math.abs((c.counters.sanctifiedMana ?? 0) - want) > 1e-6) failures.push(`Sanctified Judgement on ${build}: ${c.counters.sanctifiedMana ?? 0} mana back, want ${want}`);
  }
  // Seal of Fury: all of its damage becomes the absorb.
  const sof = play(paladinProt, { build: 'prot', seconds: 0 }).c;
  sof.use('sealOfFury');
  sof.update(2);
  sof.random = () => 0.5;
  sof.deal({ target: sof.target!, source: 'melee_mh', outcome: 'hit', school: 'physical', amount: 1000, white: true, hand: 'main', weaponStrike: true });
  const absorb = sof.aura(sof.player, 'sealOfFuryAbsorb')?.absorb ?? 0;
  if (!(absorb > 0) || absorb !== sof.meter.rows.get('sealOfFury')?.total) failures.push(`Seal of Fury: absorb ${absorb}, damage ${sof.meter.rows.get('sealOfFury')?.total}`);
  // Divine Strength 5/5 on Retribution: +10% of the sheet's Strength, 2 attack power each.
  const ret = play(paladinRet, { build: 'ret', seconds: 0 }).c;
  if (!(ret.mod.attackPower > 0) || Math.abs(ret.mod.attackPower - 0.2 * (ret.stats.attributes?.strength ?? 0)) > 1e-9) failures.push(`Divine Strength gave ${ret.mod.attackPower} attack power`);
}
// WoWSims 0bc8bf0: Druid.
{
  // Bear: the Default build's talents, Lacerate's hit, the Dec 4 threat multiples and the ticks' own key.
  if (druidBear.builds!.find((b) => b.id === 'bear')!.talentString !== '-50230332123110125511-055') failures.push("The bear build is not WoWSims 0bc8bf0's preset");
  if (D_DRUID.lacerate.hitPerStack !== 0.2) failures.push(`Lacerate's hit ${D_DRUID.lacerate.hitPerStack} of weapon damage per stack, expected 0.2`);
  const bear = play(druidBear, { build: 'bear', seconds: 30 }).c;
  const tf = bear.mod.threatFor;
  if (tf.maul !== 1.2 || tf.primalBite !== 2.1 || tf.lacerate !== 1.5 || tf.lacerateBleed !== 2.3) failures.push(`bear threat multiples ${JSON.stringify(tf)}, expected Maul 1.2, Primal Bite 2.1, Lacerate 1.5 and its ticks 2.3`);
  if (!((bear.meter.rows.get('lacerateBleed')?.hits ?? 0) > 0) || (bear.meter.rows.get('lacerate')?.hits ?? 0) > 12) failures.push("Lacerate's ticks do not deal under their own name");
  // Talents on top of WoWSims' sheets: Feral Swiftness 2 and Natural Reaction 5 dodge, Thick Hide 3/3 base armor x 4.6.
  const thick = (def: number) => 4.6 * 3 * (60 + (def - 300));
  const bd = druidBear.builds!.find((b) => b.id === 'bear')!.stats.tank!.defense;
  if (bear.mod.tankDodge !== 14 || Math.abs(bear.mod.tankArmorFlat - thick(bd)) > 0.01) failures.push(`bear talents on the sheet: dodge +${bear.mod.tankDodge}, armor +${bear.mod.tankArmorFlat}; expected +14 and +${thick(bd).toFixed(1)}`);
  const hy = play(druidBear, { build: 'hybrid-bear', seconds: 0 }).c;
  const hd = druidBear.builds!.find((b) => b.id === 'hybrid-bear')!.stats.tank!.defense;
  if (hy.mod.tankDodge !== 4 || Math.abs(hy.mod.tankArmorFlat - thick(hd)) > 0.01) failures.push(`hybrid bear talents on the sheet: dodge +${hy.mod.tankDodge}, armor +${hy.mod.tankArmorFlat}`);
  const deep = play(druidBear, { build: 'bear-deep', seconds: 0 }).c;
  if (deep.mod.tankDodge || deep.mod.tankArmorFlat) failures.push('the community bear sheet counts its dodge and armor talents twice');
  // Idol of Brutality on WoWSims' bear sets: Maul and Swipe 2 rage less.
  if (bear.cost(bear.ability('maul')!) !== 8 || bear.cost(bear.ability('swipe')!) !== 13) failures.push(`bear Maul ${bear.cost(bear.ability('maul')!)} / Swipe ${bear.cost(bear.ability('swipe')!)} rage, expected 8 / 13 with Idol of Brutality`);
  const plain = play(druidBear, { build: 'bear', seconds: 0, options: { idolOfBrutality: false } }).c;
  if (plain.cost(plain.ability('maul')!) !== 10 || plain.cost(plain.ability('swipe')!) !== 15) failures.push('Idol of Brutality still on when turned off');
  if (druidBear.builds!.some((b) => b.source === 'wowsims/forever' && (b.options?.wolfshead !== false || b.options?.idolOfBrutality !== true))) failures.push("a WoWSims bear build wears Wolfshead Helm or lacks Idol of Brutality");
  // The list: Enrage only before the pull, Maul queued before the first swing.
  const order: string[] = [];
  const r = play(druidBear, { build: 'bear', onSuggest: (id) => { if (order.length < 3 && order[order.length - 1] !== id) order.push(id); } });
  if (order[0] !== 'druidEnrage' || order[1] !== 'maul') failures.push(`bear prepull ${order.join(', ')}, expected Enrage, Maul`);
  if (r.used.druidEnrage !== 1) failures.push(`bear used Enrage ${r.used.druidEnrage ?? 0} times in 5 min, expected once (before the pull)`);
  // Frenzied Regeneration at 28 % health; Swipe as the filler without Lacerate.
  const fr = play(druidBear, { build: 'bear', seconds: 2 }).c;
  fr.playerHealthLocked = false;
  fr.player.health = 0.28 * fr.player.maxHealth;
  fr.startCooldown('barkskin', 60);
  fr.player.gcdEnd = 0;
  if (druidBear.suggest!(fr) !== 'frenziedRegeneration') failures.push('Frenzied Regeneration does not come at 28% health');
  const noLac = play(druidBear, { build: 'bear', seconds: 30, options: { talents: '-50230332123010125511-055' } });
  if (!noLac.used.swipe || noLac.used.lacerate) failures.push('without Lacerate the bear does not fill with Swipe');
}
{
  // Cat: the Cat set's relics, Idol of Ferocity on the Hybrid, Poised kept by a Clearcasting cast.
  const o = druidCat.defaultOptions!;
  if (o.wolfshead !== false || o.howlingIdol !== false || o.idolOfTheDream !== true) failures.push("the cat's defaults are not WoWSims 0bc8bf0's Cat set");
  const hc = play(druidCat, { build: 'hybrid-cat', seconds: 0 }).c;
  hc.removeAura(hc.player, 'poised');
  if (hc.cost(hc.ability('claw')!) !== 38 || hc.cost(hc.ability('rake')!) !== 33) failures.push(`Hybrid Claw ${hc.cost(hc.ability('claw')!)} / Rake ${hc.cost(hc.ability('rake')!)} energy, expected 38 / 33 with Idol of Ferocity`);
  const cat = play(druidCat, { build: 'cat', seconds: 0 }).c;
  cat.applyAura(cat.player, { id: 'clearcasting', name: 'Clearcasting', icon: 'clearcasting', duration: 15 });
  cat.ability('claw')!.use(cat, cat.target);
  if (!cat.aura(cat.player, 'poised') || cat.aura(cat.player, 'clearcasting')) failures.push('a Clearcasting Claw spent Poised (EV-0252)');
  cat.ability('claw')!.use(cat, cat.target);
  if (cat.aura(cat.player, 'poised')) failures.push('a paid Claw kept Poised');
  // The list: the paid builder's pool by tuning, the Bite's energy by Blood Frenzy rank and its 4 s Rip.
  const setup = (build: string, options: Record<string, boolean> = {}) => {
    const c = play(druidCat, { build, seconds: 0, options }).c, u = c.target!;
    c.player.inCombat = true; c.player.autoAttacking = true;
    c.removeAura(c.player, 'poised');
    for (const [id, d] of [['rake', 9], ['rip', 20]] as const) c.applyAura(u, { id, name: id, icon: id, duration: d });
    c.applyAura(u, { id: 'faerieFire', name: 'Faerie Fire', icon: 'faerieFire', duration: 40, armorSlot: 'faerieFire' });
    c.startCooldown('shiftingPower', 8);
    c.startCooldown('thistleTea', 300);
    c.addComboPoints(u, 4);
    return (e: number) => { c.player.resource = e; return druidCat.suggest!(c); };
  };
  const fer = setup('hybrid-cat'), howl = setup('hybrid-cat', { idolOfFerocity: false, howlingIdol: true }), none = setup('hybrid-cat', { idolOfFerocity: false });
  const got = [fer(64), fer(65), howl(69), howl(70), none(59), none(60)].map(String).join(' ');
  if (got !== 'null claw null claw null claw') failures.push(`Hybrid paid builder at 4 points (Ferocity 64/65, Howling 69/70, none 59/60): ${got}`);
  const bite = setup('cat');
  if (bite(64) !== null || bite(65) !== 'ferociousBite') failures.push(`cat with two Blood Frenzy points bites at ${bite(64)}/${bite(65)} for 64/65 energy, expected 65`);
}
{
  // Balance: the mana potion under 80 % mana; Starfire after a Wrath that cannot miss.
  const b = play(druidBalance, { build: 'moonkin', seconds: 0 }).c, u = b.target!;
  b.player.inCombat = true;
  for (const id of ['moonfire', 'insectSwarm']) b.applyAura(u, { id, name: id, icon: id, duration: 12 });
  b.player.resource = 0.79 * b.player.maxResource;
  const low = druidBalance.suggest!(b);
  b.player.resource = 0.81 * b.player.maxResource;
  const high = druidBalance.suggest!(b);
  if (low !== 'manaPotion' || high === 'manaPotion') failures.push(`Balance mana potion at 79% / 81% mana: ${low} / ${high}`);
  b.casting = { id: 'wrath' } as Combat['casting'];
  const miss = druidBalance.suggest!(b);
  b.mod.hit = 20;
  const capped = druidBalance.suggest!(b);
  if (miss !== 'wrath' || capped !== 'starfire') failures.push(`Balance during a Wrath with no Eclipse: ${miss} (can miss) / ${capped} (hit-capped), expected wrath / starfire`);
}
// A fresh visitor never picks the default build, so the spec's defaults must already be what that build asks for.
for (const spec of SPECS) {
  const first = spec.builds?.find((b) => b.id === spec.defaultOptions?.build);
  if (spec.builds?.length && !first) failures.push(`${spec.id}: its default build ${spec.defaultOptions?.build} does not exist`);
  for (const [key, value] of Object.entries(first?.options ?? {})) {
    if ((spec.defaultOptions as Record<string, unknown>)[key] !== value) failures.push(`${spec.id}: default ${key} is ${(spec.defaultOptions as Record<string, unknown>)[key]}, its build asks for ${value}`);
  }
}
console.log(`Spellbook: ${SPECS.length} specs, ${pressed} abilities pressed, ${[...refusals.values()].flat().length} refused for their own reasons.`);
}
{
  const original = Math.random;
  const randomStream = (n: number) => () => ((n = n * 16807 % 2147483647) - 1) / 2147483646;
  function seed(n: number) { Math.random = randomStream(n); }
  const check = (ok: boolean, msg: string) => { if (!ok) failures.push('Encounters: ' + msg); };
  // Same pull, same seed. Capture event payloads when emitted, before units move again.
  function trace(role: Role, tank: boolean) {
    seed(343);
    const c = new Combat(warrior);
    const f = new OnyxiaFight(c, !tank, 1, role);
    const events: string[] = [];
    const bus = f as unknown as { emit(name: string, data: unknown): void };
    const emit = bus.emit.bind(f);
    bus.emit = (name, data) => { events.push(JSON.stringify([name, f.t, data])); emit(name, data); };
    c.encounter = true;
    f.reset();
    Object.assign(c.player, ROOM.start);
    f.pull();
    for (let i = 0; i < 16000 && !f.over; i++) { c.update(0.1); f.update(0.1); }
    check(f.over && events.length > 10, 'Onyxia trace did not finish');
    return events.join('\n');
  }
  const traced = new Set<string>();
  for (const spec of SPECS) {
    const c = new Combat(spec);
    const tank = !!spec.tank || !!spec.builds?.find(b => b.id === c.options.build)?.tank;
    const old = roleFor(spec.id, c.options.build as string, tank);
    const jobs = jobsFor(onyxiaJobs, c, tank ? 'guard' : 'whelpTank');
    check(JSON.stringify(old) === JSON.stringify(jobs.role) && jobs.selected === '', spec.id + ' changed its default job');
    check(jobs.choices.length === (tank ? 2 : 3) && jobs.choices.every(j => (j.for === 'tank') === tank), spec.id + ' tank filter');
    if (!traced.has(old.job)) {
      traced.add(old.job);
      check(trace(old, tank) === trace(jobs.role, tank), old.job + ' default event stream');
    }
  }
  check(traced.size === 5, 'missing Onyxia job');
  const aoe = jobsFor(onyxiaJobs, new Combat(warrior), 'aoe').role;
  check(aoe.p3Whelps && aoe.logs?.name === 'Job average', 'Onyxia override loses whelps or group comparison');
  const noSlow = jobsFor(khalithJobs, new Combat(paladinRet), 'slow');
  check(noSlow.selected === '' && noSlow.role.job === 'both', 'a paladin took slow duty without a snare');
  check(jobsFor(khalithJobs, new Combat(mageFrost)).role.logs?.khalith === 74, 'Frost comparison');
  check(jobsFor(khalithJobs, new Combat(mageFire)).role.logs?.name === 'Damage spec average', 'small sample fallback');

  function den(spec: Spec, job: KhalithJob | undefined, n = 101, locked = true) {
    seed(n);
    const c = new Combat(spec);
    const role = jobsFor(khalithJobs, c, job).role;
    check(role.job === (job ?? 'both'), spec.id + ' denied ' + job);
    const f = new KhalithFight(c, role);
    c.playerHealthLocked = locked;
    c.on('damage', h => f.noteDamage(h));
    f.reset();
    Object.assign(c.player, f.startAt);
    const run = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds * 20) && !f.over; i++) { c.update(0.05); f.update(0.05); }
    };
    f.pull();
    return { c, f, run };
  }
  const idle = den(warrior, 'both', 4242, false);
  const blights: number[] = [], pierces: number[] = [], fixates: number[] = [];
  let cures = 0, swings = 0;
  idle.f.on('blight', () => blights.push(idle.f.t));
  idle.f.on('pierce', start => { if (!start) pierces.push(idle.f.t); });
  idle.f.on('fixate', () => fixates.push(idle.f.t));
  idle.f.on('cure', () => cures++);
  idle.c.on('incoming', () => swings++);
  idle.run(270);
  const r = idle.f.review;
  check(r.won && Math.abs(r.time - 248.9) < 0.001 && r.first === null, 'idle duration ' + r.time);
  const coarse = den(warrior, 'both');
  for (let i = 0; i < 2489; i++) { coarse.c.update(0.1); coarse.f.update(0.1); }
  check(coarse.f.review.won && coarse.f.review.first === null, 'fractional HP separated simultaneous deaths');
  check(r.blights === blights.length && r.ticks > 0 && cures >= r.blights - 1, 'Blight or poison cure');
  check(swings === 0 && r.pierces === 0 && idle.f.speed === 0.5, 'simulated tank or slower');
  // Force a lapse just after 7 s. Reading the speed for rendering must never
  // roll another window or discard a player's own slow.
  for (const job of ['both', 'tank', 'kite'] as const) {
    const { f, c, run } = den(job === 'tank' ? paladinProt : mageFrost, job);
    const random = c.random;
    const rolls = [0.07499, 0.251];
    c.random = () => rolls.shift() ?? random();
    run(0.05);
    c.random = random;
    run(6.95);
    check(f.speed === 0.5 && !rolls.length, job + ' missed the raid slow window');
    run(0.05);
    check(f.speed === 1, job + ' did not lose the raid slow');
    if (job === 'both') {
      snare(c, f.khalith, 'frostbolt', 0.4, 3);
      check(f.speed === 0.6, 'raid lapse disabled Frostbolt');
    }
    run(1.95);
    check(f.speed === (job === 'both' ? 0.6 : 1), job + ' raid slow returned early');
    run(0.05);
    check(f.speed === 0.5 && Math.abs(f.review.chaseTime - f.review.slowed - (job === 'both' ? 0.05 : 2)) < 0.001,
      job + ' wrong raid slow recovery or uptime');
    c.reset();
    f.reset();
    f.pull();
    c.random = () => 0.075;
    run(29.9);
    check(f.speed === 0.5 && f.review.slowed === f.review.chaseTime, job + ' stale lapse or incorrect probability boundary');
    c.random = () => 0;
    run(0.2);
    check(f.speed === 1, job + ' missed the next window');
  }
  const manual = den(warrior, 'slow');
  manual.run(61);
  check(manual.f.speed === 1 && manual.f.review.slowed === 0, 'slow duty got raid help after a window change');
  const within = (xs: number[], lo: number, hi: number) => xs.slice(1).every((t, i) => t - xs[i] >= lo - 0.01 && t - xs[i] <= hi + 0.06);
  check(blights.length >= 8 && blights[0] >= 20.4 && blights[0] < 21 && within(blights, 25.4, 26), 'Blight timing');
  check(pierces.length >= 14 && pierces[0] >= 12.6 && pierces[0] < 13.3 && within(pierces, 13.3, 17), 'Pierce timing');
  const gaps = fixates.slice(1).map((t, i) => t - fixates[i]).sort((a, b) => a - b);
  check(Math.abs(fixates[0] - 1) < 0.01, 'first Fixate');
  check(gaps.length >= 10 && Math.abs(gaps[Math.floor(gaps.length / 2)] - 21) <= 0.3, 'Fixate timing ' + gaps);
  const tank = den(paladinProt, 'tank');
  tank.c.on('incoming', () => swings++);
  tank.run(270);
  check(swings > 80 && tank.f.review.pierces > 0 && tank.f.review.blights > 0, 'Arrax did not hit the tank');
  const kite = den(warrior, 'kite');
  let web = 0, freed = 0;
  kite.f.on('fixate', x => check(x.you, 'kite practice picked another raider'));
  kite.f.on('gallows', () => { web = kite.f.t; });
  kite.f.on('cocoon', x => {
    check(x.you && kite.c.targets.includes(x.unit) && kite.c.cocooned && !kite.c.use('bloodrage'), 'cocoon failed to lock player');
    check(Math.abs(kite.f.t - web - 4) < 0.06, 'Gallows cast time');
  });
  kite.f.on('free', x => {
    check(!kite.c.cocooned && !kite.c.targets.includes(x.unit), 'cocoon stuck');
    freed++;
  });
  kite.run(90);
  check(freed > 0 && kite.f.review.trapped > 0 && kite.f.review.caught > 0, 'no catch or automatic rescue');
  kite.f.reset();
  check(!kite.c.cocooned && !kite.f.review.trapped && kite.c.targets.length === 2, 'reset left a cocoon');
  const rescue = den(warrior, 'slow');
  rescue.f.on('cocoon', x => {
    if (!x.you) rescue.c.deal({ target: x.unit, source: 'swing', school: 'physical', white: true, outcome: 'hit', amount: x.unit.health });
  });
  rescue.run(270);
  check(rescue.f.review.share.cocoon > 0 && !rescue.f.cocoons.length, 'player could not break the cocoon');
  for (const first of ['Arrax', 'Khalith']) {
    const { c, f, run } = den(warrior, 'both');
    const u = first === 'Arrax' ? f.boss : f.khalith;
    c.deal({ target: u, source: 'swing', school: 'physical', white: true, outcome: 'hit', amount: u.health });
    run(1);
    check(f.review.first === first && (first === 'Arrax' ? f.enraged && f.review.share.arrax > 0 : f.berserk && f.review.share.khalith > 0), first + ' died first');
  }
  // Exercise the real spellbook handlers as well as the movement integrator.
  for (const [spec, id, speed] of [
    [warrior, 'hamstring', 0.5], [hunterSv, 'wingClip', 0.4], [shamanElemental, 'frostShock', 0.5],
    [mageFrost, 'frostbolt', 0.6], [mageFrost, 'frostfireBolt', 0.6], [mageFrost, 'coneOfCold', 0.6], [priestShadow, 'mindFlay', 0.5],
    [hunterMm, 'concussiveShot', 0.5], [hunterMm, 'frostTrap', 0.4],
    [shamanElemental, 'earthbindTotem', 0.5],
  ] as const) {
    const { c, f } = den(spec, 'slow');
    const u = f.khalith;
    c.target = u;
    c.player.x = u.x;
    c.player.z = u.z - (id === 'concussiveShot' ? 12 : 3);
    c.player.resource = c.player.maxResource;
    c.random = () => 0.65;
    check(f.speed === 1, id + ' has a backup slower');
    const used = c.use(id);
    const wait = id === 'mindFlay' ? 0 : id === 'concussiveShot' ? 3.9 : 5;
    for (let i = 0; i < wait * 20; i++) c.update(0.05);
    check(used && Math.abs(f.speed - speed) < 0.001, id + ' used=' + used + ' speed=' + f.speed);
    if (id === 'concussiveShot') { c.update(0.2); check(f.speed === 1, 'Concussive Shot lasted past four seconds'); }
    if (id === 'mindFlay') { c.stopChannel(); check(f.speed === 1, 'clipped Mind Flay'); }
    if (id === 'earthbindTotem' || id === 'frostTrap') {
      u.z += 20;
      if (id === 'earthbindTotem') c.update(5.1);
      check(f.speed === 1, id + ' followed the spider');
      if (id === 'frostTrap') {
        u.z -= 20;
        c.update(25.1);
        check(f.speed === 1, 'active Frost Trap lasted longer than 30 seconds');
      }
    }
    if (id === 'coneOfCold') { c.update(1.1); check(f.speed === 1, 'Cone of Cold lasted past six seconds'); }
    check(!c.ability(id)!.description(c).includes('Khalith'), id + ' has an encounter-specific tooltip');
  }
  // Toggle individual talents without depending on the current presets.
  for (const [spec, id, talents, speed] of [
    [warlockAffliction, 'curseOfExhaustion', '0000000000001', 0.7], [warrior, 'piercingHowl', '-000001', 0.5],
    [mageFire, 'blastWave', '-000000000000001', 0.5], [mageFrost, 'blizzard', '--000000003', 0.6],
    [mageFrost, 'blizzard', '--000000301', 0.75],
  ] as const) {
    const c = new Combat(spec, { talents: '-' });
    if (id === 'curseOfExhaustion') check(jobsFor(khalithJobs, c, 'slow').selected === '', 'unlearned curse unlocked slow duty');
    c.options.talents = talents;
    c.reset();
    const jobs = jobsFor(khalithJobs, c, 'slow');
    check(jobs.selected === 'slow', 'talent did not unlock slow duty: ' + id);
    const f = new KhalithFight(c, jobs.role);
    f.reset();
    c.target = f.khalith;
    c.player.x = f.khalith.x;
    c.player.z = f.khalith.z - 3;
    c.player.resource = c.player.maxResource;
    c.random = () => 0.75;
    const used = c.use(id);
    for (let i = 0; i < 22; i++) c.update(0.05);
    check(used && Math.abs(f.speed - speed) < 0.001, id + ' talent speed=' + f.speed);
  }
  // Slow duty disables the raid snare. Seed 1 picks you first. Start 3.6 m
  // ahead and run down a clear lane past Arrax, without hitting a wall.
  const sprint = den(warrior, 'slow', 1);
  sprint.run(0.95);
  const runner = sprint.c.player;
  runner.x = sprint.f.khalith.x;
  runner.z = sprint.f.khalith.z - 3.6;
  for (let i = 0; i < 75 && sprint.f.gallowsAt === null; i++) {
    runner.z -= RUN * 0.05;
    sprint.run(0.05);
  }
  check(sprint.f.fixate?.you === true && sprint.f.review.caught === 1 && runner.z < -18,
    'unsnared Khalith did not overtake a running player');
  for (const n of [3, 7]) {
    const { f, run } = den(warrior, 'slow', n);
    run(1.05);
    const first = f.fixate;
    check(!!first && !first.you && first.tank === (n === 3), 'unexpected first runner');
    let trapped = false;
    f.on('cocoon', x => { if (x.target === first?.name) trapped = true; });
    run(20);
    check(trapped, 'unsnared Khalith missed ' + first?.name);
  }

  function strike(c: Combat, u: Unit, hand: 'main' | 'off', roll: number, miss = false) {
    c.random = () => roll;
    c.deal({ target: u, hand, source: hand === 'main' ? 'melee_mh' : 'melee_oh', white: true, weaponStrike: true,
      outcome: miss ? 'miss' : 'hit', school: 'physical', amount: miss ? 0 : 1 });
  }
  // With talent bonuses disabled, each hand rolls just its own poison.
  const poison = (main: string, off: string) => {
    const c = new Combat(rogue, { talents: '-', poisonMH: main, poisonOH: off });
    const f = new KhalithFight(c, jobsFor(khalithJobs, c, 'slow').role);
    f.reset();
    return { c, f, u: f.khalith };
  };
  {
    const { c, f, u } = poison('instant', 'deadly');
    check(c.use('cripplingPoison') && !!c.casting, 'expected a weapon coating cast');
    c.update(3.1);
    check(!c.ability('cripplingPoison')!.description(c).includes('Khalith'), 'poison tooltip names a boss');
    strike(c, u, 'main', 0.19);
    check(f.speed === 1 && (c.meter.rows.get('instantPoison')?.total ?? 0) > 0, 'coating replaced the wrong hand');
    strike(c, u, 'off', 0.29, true);
    strike(c, u, 'off', 0.30);
    strike(c, u, 'off', 0); // Proc, then spell resist.
    check(f.speed === 1, 'miss, failed roll or resisted poison slowed the target');
    strike(c, u, 'off', 0.299);
    check(Math.abs(f.speed - 0.3) < 0.001 && !c.aura(u, 'deadlyPoison'), 'Crippling did not displace Deadly');
    c.update(11);
    strike(c, u, 'off', 0.8);
    c.update(1.1);
    check(f.speed === 1, 'failed roll refreshed a 12-second slow');
    c.reset();
    f.reset();
    strike(c, u, 'off', 0.29);
    check(!!c.aura(u, 'deadlyPoison') && f.speed === 1, 'reset did not restore the off-hand poison');
  }
  {
    const { c, f, u } = poison('crippling', 'deadly');
    strike(c, u, 'off', 0.29);
    check(!!c.aura(u, 'deadlyPoison') && f.speed === 1, 'the uncoated hand applied Crippling');
    strike(c, u, 'main', 0.19);
    check(f.speed < 0.31 && !c.meter.rows.has('instantPoison'), 'main-hand coating still dealt Instant damage');
  }
  // Two successful off-hand rolls nine seconds apart cover a full Fixate.
  // Circle Arrax at run speed, striking only while the spider is in range.
  {
    seed(1);
    const { c, f, u } = poison('instant', 'crippling');
    f.pull();
    for (let i = 0; i < 423; i++) {
      const angle = Math.max(0, i - 19) * RUN * 0.05 / 5;
      c.player.x = 5 * Math.cos(angle);
      c.player.z = -5 * Math.sin(angle);
      if (i >= 19 && (i - 19) % 30 === 0 && c.inRange(u)) strike(c, u, 'off', i === 19 || i === 199 ? 0.29 : 0.9);
      c.update(0.05);
      f.update(0.05);
    }
    check(f.review.fixates === 1 && f.review.slowed >= 20 && f.review.caught === 0 && f.fixate === null,
      'could not kite a poisoned spider through the whole Fixate');
  }
  // Count completed casts (cocoons), not the start of the wind-up. Compare
  // with the same 20 seeds both standing still and running on Fixate.
  for (const moving of [false, true]) {
    const counts: number[] = [];
    for (let n = 20261212; n < 20261232; n++) {
      const { c, f, run } = den(warrior, undefined, n, false);
      let angle = Math.PI, casts = 0;
      f.on('cocoon', () => casts++);
      for (let i = 0; i < 5300 && !f.over; i++) {
        if (moving && f.fixate?.you && !c.cocooned) {
          angle += RUN * 0.05 / 16;
          c.player.x = Math.sin(angle) * 16;
          c.player.z = Math.cos(angle) * 16;
        }
        run(0.05);
      }
      check(f.review.won, 'default job did not finish seed ' + n);
      counts.push(casts);
    }
    const positive = counts.filter(x => x > 0);
    console.log(`Gallows (${moving ? 'run on Fixate' : 'idle'}): ${positive.length}/20 kills, ${counts.reduce((a, b) => a + b, 0)} casts, ${Math.min(...positive)}-${Math.max(...positive)} when present.`);
  }
  // Ours: approach melee, react after 0.5-1.5 s and widen the circle on
  // the safer side. Keep reaction draws separate from the encounter RNG.
  {
    const seeds = randomStream(20261212);
    let withGallows = 0, completed = 0, late = 0, fixations = 0, unslowed = 0;
    for (let i = 0; i < 500; i++) {
      const { c, f, run } = den(warrior, undefined, 1 + Math.floor(seeds() * 2147483646), false);
      const react = randomStream(1 + Math.floor(seeds() * 2147483646));
      let angle = Math.PI, radius = 16, direction = 1, moveAt = 0, start = 0, delay = 0, casts = 0;
      f.on('fixate', target => {
        fixations++;
        start = f.t;
        if (!target.you) return;
        moveAt = start + 0.5 + react();
        direction = f.khalith.z * Math.sin(angle) < f.khalith.x * Math.cos(angle) ? -1 : 1;
      });
      f.on('gallows', () => { delay = f.t - start; });
      f.on('cocoon', () => { casts++; if (delay >= 5 - 1e-8) late++; });
      const step = RUN * 0.05;
      for (let tick = 0; tick < 5300 && !f.over; tick++) {
        if (!c.cocooned) {
          if (!f.fixate?.you) radius = Math.max(4, radius - step);
          else if (f.t >= moveAt) {
            // Spend part of the step moving outward, preserving run speed.
            const outward = Math.max(0, Math.min(8 - radius, step * 0.6));
            angle += direction * Math.sqrt(step * step - outward * outward) / (radius + outward / 2);
            radius += outward;
          }
          c.player.x = radius * Math.sin(angle);
          c.player.z = radius * Math.cos(angle);
        }
        run(0.05);
      }
      check(f.review.won, 'melee Gallows trial ' + i);
      if (casts) withGallows++;
      completed += casts;
      unslowed += f.review.chaseTime - f.review.slowed;
    }
    // About 0.65 lapses per pull. Avoid pinning the test to a specific count of catches.
    check(unslowed > 450 && unslowed < 850 && late > 0, 'unexpected raid slow coverage or no late catches');
    console.log(`Gallows (melee): ${withGallows}/500 kills, ${completed} casts in ${fixations} Fixates, ${late} started after at least 5 s.`);
  }
  const distance = (slow: boolean) => {
    const { f, c } = den(mageFrost, 'slow', 7);
    if (slow) {
      snare(c, f.khalith, 'frostbolt', 0.4, 3);
      snare(c, f.khalith, 'coneOfCold', 0.6, 3);
    }
    const { x, z } = f.khalith;
    for (let i = 0; i < 30; i++) { c.update(0.05); f.update(0.05); }
    check(slow ? f.review.slowed > 0 : f.review.slowed === 0, 'slow uptime');
    for (let i = 0; i < 40; i++) c.update(0.05);
    check(f.speed === 1, 'snare failed to expire');
    return Math.hypot(f.khalith.x - x, f.khalith.z - z);
  };
  check(Math.abs(distance(true) / distance(false) - 0.4) < 0.001, 'strongest snare should determine distance');
  const caster = den(mageFrost, 'kite');
  check(caster.c.use('frostbolt') && !!caster.c.casting, 'expected a cast before Gallows');
  caster.c.encase();
  caster.c.startAutoAttack();
  check(!caster.c.casting && !caster.c.player.autoAttacking && !caster.c.use('frostbolt'), 'acted while encased');
  const miss = den(warrior, 'slow');
  miss.c.deal({ target: miss.f.khalith, source: 'hamstring', outcome: 'dodge', school: 'physical', amount: 0, white: false });
  check(miss.f.speed === 1, 'a dodged strike applied a slow');
  console.log(`Khalith: ${r.time.toFixed(1)} s idle, ${fixates.length} Fixates, ${pierces.length} Pierce casts, ${blights.length} Blights.`);
  Math.random = original;
}

{
  function drill(id: 'amethrax' | 'chillhowl', job: 'focus' | 'damage' | 'tank' | 'second') {
    const tank = job === 'tank' || job === 'second';
    const c = new Combat(tank ? paladinProt : rogue);
    c.random = () => 0.8;
    const selected = jobsFor(deepsJobs(id), c, job);
    if (selected.role.job !== job) failures.push(id + ' denied ' + job);
    const f = new DeepsFight(c, id, selected.role);
    c.playerHealthLocked = true;
    f.reset();
    Object.assign(c.player, f.startAt);
    f.pull();
    const step = (seconds: number, follow = false) => {
      for (let i = 0; i < Math.round(seconds * 20); i++) {
        if (follow) Object.assign(c.player, f.spot);
        f.update(0.05);
      }
    };
    return { f, c, step };
  }
  const check = (ok: boolean, msg: string) => { if (!ok) failures.push('Deeps: ' + msg); };
  const ice = drill('chillhowl', 'focus');
  const before = ice.f.gap;
  ice.step(1);
  check(ice.f.pulling && ice.f.gap < before, 'inward pull');
  ice.step(10);
  check(ice.f.review.mistakes === 1 && ice.f.zones.length === 1, 'smash and ice');
  ice.f.reset();
  check(!ice.f.phase && !ice.f.zones.length && !ice.f.review.attempts, 'clean reset');
  const escape = drill('chillhowl', 'focus');
  escape.step(10.9);
  escape.c.player.z = escape.f.boss.z - smash - 1;
  escape.step(0.15);
  check(escape.f.review.attempts === 1 && !escape.f.review.mistakes, 'safe outside 20 yd');
  const toss = drill('chillhowl', 'damage');
  toss.step(14.6);
  const locked = toss.f.markers[0]?.x;
  toss.c.player.x += 6;
  check(toss.f.markers[0].x === locked, 'toss follows after lock');
  toss.step(1.5);
  check(toss.f.markers[0]?.x === 6, 'second ball gets its own lock');
  toss.c.player.x += 6;
  toss.step(1.5);
  check(!toss.f.review.snowballs && !toss.f.markers.length, 'toss dodge');
  {
    const { c, f, step } = drill('chillhowl', 'damage');
    const times: Record<string, number[]> = {};
    f.onImpact = n => (times[n] ??= []).push(+f.t.toFixed(1));
    c.on('hurt', h => { if (h.source === 'Blizzard' && h.amount > 0) (times.Blizzard ??= []).push(+f.t.toFixed(1)); });
    step(37.5);
    check(f.pulling && f.smashIn > 10.9, 'Squall start');
    step(165);
    check(times['Rime Slam'].slice(0, 7).join() === '9.5,19.2,28.9,46.4,58,67.7,77.5', 'Slam clock');
    check(times['Snowlder Toss'].slice(0, 6).join() === '15.9,17.5,52.5,54,74.3,75.8', 'paired tosses');
    check(times['Stalagmite Upheaval'].length === 15 && times['Furious Smash'].join() === '48.5,99.5,150.5', 'storm repeats');
    check(times.Blizzard?.slice(0, 5).join() === '39.5,41.5,43.5,45.5,47.5', 'Blizzard cadence');
    check(f.review.won && Math.abs(f.t - 188) < 0.1 && f.review.logs?.players === 7, 'Chillhowl pace and Combat sample');
  }
  for (const job of ['damage', 'tank', 'second'] as const) {
    const { c, f, step } = drill('chillhowl', job);
    c.playerHealthLocked = false;
    for (let i = 0; i < 3800 && !f.over; i++) {
      const avoid = f.pulling || (f.next[1] === 'Snowlder Toss' && f.markers.length > 0 && f.left < 0.7);
      Object.assign(c.player, avoid ? { x: 0, z: 0 } : f.spot);
      step(0.05);
    }
    check(f.review.won && !f.review.mistakes && !f.review.snowballs, 'Chillhowl clean ' + job + ' ' + f.review.cause);
  }
  const unsafe = drill('chillhowl', 'damage');
  unsafe.c.playerHealthLocked = false;
  unsafe.step(190);
  check(!unsafe.f.review.won && unsafe.f.over, 'standing in repeated snowballs');
  for (const job of ['damage', 'tank', 'second'] as const) {
    const { c, f, step } = drill('amethrax', job);
    const impacts: number[] = [];
    f.onImpact = n => { if (n !== 'Swing') impacts.push(+f.t.toFixed(1)); };
    c.playerHealthLocked = false;
    step(200, true);
    check(impacts.slice(0, 9).join() === '7.8,19.9,33.3,41.3,51,60.8,63.7,72.2,84.4', 'Geode opening and repeat');
    check(f.review.won && Math.abs(f.t - 197) < 0.2 && !f.review.mistakes, 'Amethrax clean ' + job + ' ' + f.review.cause + ' ' + f.t);
  }
  const danger = drill('amethrax', 'focus');
  danger.c.playerHealthLocked = false;
  danger.step(13);
  check(danger.f.review.cause === 'Crystal Breaker', 'repeated frontal wipe');
  const stone = drill('amethrax', 'focus');
  stone.step(2.55);
  check(stone.f.review.mistakes === 1 && stone.f.stacks === 1, 'practice cone lands');
  stone.step(9.75);
  check(stone.f.stacks === 2, 'a second frontal refreshes wounds');
  stone.step(20.1, true);
  check(stone.f.stacks === 0, 'wounds expire');
  for (const role of ['tank', 'second'] as const) {
    const run = drill('amethrax', role);
    const events: string[] = [];
    run.f.onImpact = n => { if (n !== 'Swing') events.push(n); };
    run.step(64, true);
    check(events.join('|') === 'Geode Pulse|Geode Pulse|Amethyst Attunement|Crystal Breaker|Crystal Breaker|Crystal Breaker|Amethyst Expulsion', 'amethyst cycle');
    check(run.f.zones.length === 2 && run.f.review.attempts === 3 && run.f.review.mistakes === 0 &&
      run.f.review.wounds === (role === 'tank' ? 2 : 1), role + ' handoffs');
    const cold = drill('chillhowl', role);
    cold.step(47, true);
    check(cold.f.review.mistakes === 0 && cold.f.stacks > 0, role + ' rime handoffs');
  }
  for (const id of ['amethrax', 'chillhowl'] as const) {
    const run = drill(id, 'damage');
    let ends = 0;
    run.f.onEnd = () => ends++;
    run.step(280);
    check(ends === 1 && run.f.review.won && run.f.boss.health === 0, id + ' victory');
    run.f.reset(); run.f.pull(); run.c.player.health = 0; run.step(1);
    check(ends === 2 && !run.f.review.won, id + ' wipe');
  }
  console.log('Barrow Deeps: both tank orders, casts, escape, floor hazards, death, victory and reset tested.');
}

{
  const check = (ok: boolean, msg: string) => { if (!ok) failures.push('Trials: ' + msg); };
  function trial(id: 'well' | 'tangleclaw', job: 'focus' | 'damage' | 'tank' | 'gather' | 'boss', lock = true) {
    const c = new Combat(job === 'tank' || job === 'gather' ? paladinProt : rogue);
    const f = new TrialFight(c, id, jobsFor(trialJobs(id), c, job).role);
    c.on('damage', h => f.noteDamage(h));
    check(f.role.job === job, id + ' ' + job);
    c.playerHealthLocked = lock;
    c.random = () => 0.1;
    f.reset();
    Object.assign(c.player, f.startAt);
    f.pull();
    const step = (seconds: number) => {
      for (let i = 0; i < Math.round(20 * seconds); i++) f.update(0.05);
    };
    return { c, f, step };
  }
  {
    const { c, f, step } = trial('tangleclaw', 'focus');
    check(f.phase === 2 && f.adds.length === 4 && f.priority?.name === 'Fire Totem', 'resurgence start');
    const fire = f.priority!;
    const hit = { target: fire, source: 'sinisterStrike', outcome: 'hit' as const, school: 'physical' as const,
      amount: 160, white: false };
    c.deal(hit);
    check(fire.health === fire.maxHealth, 'totem splash');
    c.target = fire;
    c.deal(hit);
    check(fire.maxHealth === 24444 && fire.health < fire.maxHealth && f.review.share[1] === 160, 'totem focus');
    step(5.2);
    check(f.priority?.name === 'Crushing Waters' && f.wind > 0 && f.adds.some(a => a.kind === 'rumble'), 'totem effects');
    c.target = f.priority!;
    c.damageUnit(c.target, 9999);
    step(0.1);
    check(f.review.rescues === 1 && c.target === f.boss, 'rescue');
    const earth = f.adds.find(a => a.kind === 'Earth')!.unit;
    check(earth.maxHealth === 19643, 'hotfixed Earth');
    c.damageUnit(earth, earth.health);
    step(0.1);
    check(f.adds.some(a => a.kind === 'rumble'), 'Rumblers outlive Earth');
    Object.assign(c.player, f.allies[0]);
    step(6);
    check(f.review.splashes === 1, 'lightning spread');
    f.reset();
    check(!f.phase && f.adds.length === 0 && !f.wind && c.targets.length === 1, 'elder reset');
  }
  {
    const { f, step } = trial('tangleclaw', 'tank');
    step(14.4);
    check(!f.adds.length, 'no early wave');
    step(0.2);
    const totem = f.adds[0].unit;
    check(f.adds.length === 2 && totem.health < totem.maxHealth, 'pair of totems');
    f.boss.health = 0.3 * f.boss.maxHealth;
    step(0.05);
    check(f.adds.length === 4 && totem.health > totem.maxHealth - 130, 'resurgence refresh');
    step(16.2);
    check(f.adds.filter(a => a.kind === 'rumble').length === 12, 'Resurgence Rumbler peak');
    step(47);
    check(f.adds.length === 2 && f.phase === 2 && Math.abs(f.nextWave - f.t - 45.8) < 0.1, 'post-Resurgence wave');
    step(15);
    check(f.over && f.review.won, 'elder victory');
  }
  {
    const jobs = trialJobs('tangleclaw');
    check(jobs.defaultFor('priest-shadow', undefined, false).job === 'boss' &&
      jobs.defaultFor('warlock-affliction', undefined, false).job === 'boss' &&
      jobs.defaultFor('paladin-prot', undefined, true).job === 'gather' &&
      jobs.defaultFor('hunter-mm', undefined, false).job === 'damage', 'Elder spec assignments');
    const { f, step } = trial('tangleclaw', 'boss');
    step(15);
    check(f.priority === f.boss && f.nextWave === 59.8 && f.nextCast === 23, 'stay on Elder');
    step(45);
    check(f.nextWave === 111.9, 'third pair time');
    step(200);
    check(f.review.won && Math.abs(f.t - 251.3) < 0.1, 'Elder first-kill pace');
    const pack = trial('tangleclaw', 'gather', false);
    pack.c.random = () => 0.88;
    pack.step(18.3);
    check(pack.f.priority?.name === 'Raging Rumbler', 'off-tank priority');
    Object.assign(pack.c.player, { x: 5, z: 4 });
    pack.step(240);
    check(pack.f.review.won && pack.f.review.gathered === pack.f.review.rumblers, 'gather and survive ' + pack.f.t);
    const idle = trial('tangleclaw', 'damage', false);
    Object.assign(idle.c.player, idle.f.allies[0]);
    idle.step(80);
    check(idle.f.over && !idle.f.review.won, 'repeated chain wipe');
  }
  {
    const { f, c, step } = trial('well', 'focus');
    const strike = c.ability('sinisterStrike')!;
    const h = c.haste(), ch = c.castHaste();
    check(f.stacks === 5 && c.cost(strike) === 0 && f.adds.length === 3, 'Power start');
    for (const a of f.adds) c.damageUnit(a.unit, 9999);
    step(0.1);
    check(f.pools.length === 3 && f.review.tears === 3 && c.targets.length === 1, 'Tear deaths');
    Object.assign(c.player, f.pools[0]);
    step(0.1);
    check(f.pools.length === 2 && !f.stacks && f.review.cleanses === 1 && c.cost(strike) > 0, 'cleanse and restore costs');
    check(Math.abs(h / c.haste() - 1.15) < 0.001 && Math.abs(ch / c.castHaste() - 1.15) < 0.001, 'Power haste');
    Object.assign(c.player, f.allies[0]);
    step(29);
    check(!f.stacks, 'no Power until the next cast');
    step(1.5);
    check(f.stacks === 1 && f.review.splashes > 0, 'Power returns');
    f.reset();
    check(f.pools.length === 0 && !f.stacks && c.cost(strike) > 0, 'well reset');
  }
  {
    const { f, c, step } = trial('well', 'tank');
    step(4);
    check(!f.review.swells, 'tank melee');
    c.player.z = -11;
    step(1);
    check(f.review.swells === 1, 'tank left melee');
    step(6.5);
    check(f.review.swells === 2, 'Swell interval');
    f.boss.health = 0;
    step(1);
    check(f.review.won && !c.player.auras.has('powerOverwhelming'), 'victory clears aura');
  }
  {
    const { f, c, step } = trial('well', 'boss');
    const pulses: number[] = [];
    c.on('hurt', h => { if (h.source === 'Power Overwhelming') pulses.push(h.amount); });
    step(13.65);
    check(f.carriers.length === 0, 'no early Power');
    step(0.1);
    check(f.carriers.length === 3 && f.stacks === 1, 'three carriers');
    step(16.6);
    check(f.adds.length === 3 && f.adds[0].unit.maxHealth === 9999 && f.priority === f.boss, 'first Tear wave');
    check(pulses.slice(0, 5).join() === '28,56,84,112,140', 'per-stack Power damage');
    step(14);
    check(f.carriers.length === 6 && f.stacks === 11, 'staggered Power waves');
    step(170);
    check(f.review.won && Math.abs(f.t - 210.7) < 0.1 && f.review.tears === 15, 'idle Well kill');
    const tears = trial('well', 'damage');
    tears.step(70.6);
    check(tears.f.priority?.name === 'Corrupted Tear' && tears.f.review.tears === 3, 'second Tear wave');
    check(trialJobs('well').defaultFor('rogue', 'hemo-gs', false).job === 'boss' &&
      trialJobs('well').defaultFor('warlock-affliction', undefined, false).job === 'damage', 'Well split');
  }
  {
    const { f, step } = trial('well', 'damage', false);
    step(155);
    check(f.over && !f.review.won && f.review.peak >= 25, 'ignoring Power wipes');
  }
  for (const job of ['damage', 'tank'] as const) {
    const { f, c } = trial('well', job, false);
    for (let i = 0; !f.over && i < 6100; i++) {
      Object.assign(c.player, f.stacks >= 5 && f.pools.length ? f.pools[0] : { x: 0, z: job === 'tank' ? 4 : -9 });
      if (job === 'damage') c.damageUnit(f.boss, 25);
      f.update(0.05);
    }
    check(f.over && f.review.won && f.review.cleanses >= 3, job + ' full Well cycle ' + f.review.cause + ' at ' + f.t);
  }
  for (const job of ['damage', 'tank'] as const) {
    const { f, c } = trial('tangleclaw', job, false);
    c.random = () => 0.88;
    for (let i = 0; !f.over && i < 6400; i++) {
      c.damageUnit(f.priority ?? f.boss, 22);
      f.update(0.05);
    }
    check(f.review.won && f.review.rescues > 0 && f.review.totems >= 4, job + ' Elder cycle ' + f.review.cause + ' at ' + f.t);
  }
  console.log('Barrow Deeps: totems, rescues, Power, cleanses, tank range and full Well cycles tested.');
}

{
  const check = (ok: boolean, msg: string) => { if (!ok) failures.push('Prison: ' + msg); };
  function prisonRun(id: PrisonId, job: 'focus' | 'tank' | 'damage' | 'second' | 'cover' | 'tankDarlissa' | 'darlissa', lock = true) {
    const c = new Combat(job === 'tank' || job === 'tankDarlissa' ? paladinProt : rogue);
    c.playerHealthLocked = lock;
    c.random = () => 0.8;
    const role = jobsFor(prisonJobs(id), c, job).role;
    check(role.job === job, id + ' job ' + job);
    const f = id === 'ravus' ? new BondFight(c, role) : id === 'sonya' ? new RavenFight(c, role) : new OrbFight(c, role);
    c.on('damage', h => f.noteDamage(h));
    f.reset();
    Object.assign(c.player, f.startAt);
    f.pull();
    const step = (seconds: number, act?: (fight: PrisonFight) => void) => {
      for (let i = 0; i < Math.round(seconds * 20) && !f.over; i++) {
        act?.(f);
        c.update(0.05);
        f.update(0.05);
      }
    };
    const hit = (target: typeof f.boss, amount: number) =>
      c.deal({ target, source: 'melee_mh', outcome: 'hit', school: 'physical', amount, white: true });
    return { c, f, step, hit };
  }
  {
    const { c, f, step, hit } = prisonRun('ravus', 'focus');
    if (!(f instanceof BondFight)) throw Error();
    hit(f.other, 300);
    check(f.boss.health === f.boss.maxHealth - 300 && f.boss.health === f.other.health, 'linked damage');
    c.damageUnit(f.boss, 123);
    check(f.other.health === f.boss.maxHealth - 423, 'linked raid damage');
    const ally = [...f.charmed.keys()][0];
    c.target = ally;
    hit(ally, 3000);
    step(0.1);
    check(f.review.good === 1 && c.target === f.boss && c.targets.length === 3, 'rescue at half');
    Object.assign(c.player, f.allies[0]);
    step(22);
    check(f.review.misses === 1 && f.review.ground > 0 && !f.charmed.size, 'unsafe mark and pool');
    f.reset();
    check(!f.pools.length && c.targets.length === 2 && f.boss.health === f.other.maxHealth, 'reset twins');
  }
  {
    const { f, step } = prisonRun('ravus', 'tank');
    step(41);
    check(f.review.attempts === 1 && !f.review.good, 'unattended charm');
  }
  for (const job of ['darlissa', 'tankDarlissa'] as const) {
    const { c, f, step, hit } = prisonRun('ravus', job);
    if (!(f instanceof BondFight)) throw Error();
    check(c.target === f.other && f.tank === (job === 'tankDarlissa'), job + ' right side');
    step(15.8);
    check(!f.pools.length && f.detail.includes('Mark'), 'Bang warning');
    step(5);
    check(f.nova[0] > 40 && f.nova[1] === 21.3 && !f.pools.length, 'separate Novas');
    step(1.1);
    check(f.pools.length === 2, 'simultaneous mark drops');
    step(3.7);
    const ally = [...f.charmed.keys()].find(a => a.x > 0)!;
    check(f.charmed.size === 2 && f.cues.some(q => q.sign === 'arrow' && q.x > 0), 'right charm');
    hit(f.other, 100);
    hit(ally, 3000);
    c.target = ally;
    step(0.1);
    check(f.review.good === 1 && c.target === f.other && f.review.share.join() === '0,100,3000', 'return to Darlissa and count shares');
  }
  {
    const { f, step } = prisonRun('ravus', 'damage');
    step(220);
    check(f.review.won && Math.abs(f.t - 216.6) < 0.1 && f.bosses.every(b => b.health === 0), 'shared idle pace');
    check(prisonJobs('ravus').defaultFor('druid-bear', undefined, true).job === 'tankDarlissa', 'Guardian preference');
    const idle = prisonRun('ravus', 'damage', false);
    idle.step(50);
    check(idle.f.over && !idle.f.review.won, 'camping discharge wipes');
  }
  for (const job of ['focus', 'second', 'tank'] as const) {
    const { c, f, step } = prisonRun('dellynar', job);
    if (!(f instanceof OrbFight)) throw Error();
    // Logged orbs: 22.9 and 44.8, then a sweep at 47.4.
    step(job === 'focus' ? 27.2 : 46.6, () => Object.assign(c.player, f.mine ? f.spot : { x: 5, z: 3 }));
    check(f.review.attempts === 2 && f.review.good === 2, job + ' orb alternation');
    f.boss.health = 0.1 * f.boss.maxHealth;
    step(0.1);
    check(c.cocooned && !f.over && !c.use('sinisterStrike'), 'Time Stop');
    step(12);
    check(!c.cocooned && f.review.won, 'portal victory');
    f.reset();
    check(!c.cocooned && !f.pools.length && !f.phase, 'reset after portal');
  }
  {
    // The sweep: four rows 21.8 yd apart at 0, 5.2, 7.7 and 10.3 s, which stop one row past the middle.
    const { c, f, step } = prisonRun('dellynar', 'damage');
    if (!(f instanceof OrbFight)) throw Error();
    const rows: { t: number; z: number; x: number }[] = [];
    f.onImpact = (p, _r, color) => { if (color === 0xbe55ff) rows.push({ t: f.t, x: p.x, z: p.z }); };
    const between = { x: 10.9 * 0.9144, z: 10.9 * 0.9144 };
    step(58, () => Object.assign(c.player, between));
    const at = [...new Set(rows.map(p => Math.round(p.t * 10) / 10))];
    check(rows.length === 20 && at.join() === '47.4,52.6,55.1,57.7', 'sweep clock ' + at.join());
    check(Math.abs(f.boss.z - 21.8 * 0.9144) < 0.01 && f.boss.x === 0, 'he ends one row past the middle');
    check(f.review.misses === 0, 'the gaps between lanes are safe');
    step(2, () => Object.assign(c.player, { x: f.boss.x, z: f.boss.z }));
    check(f.review.ground > 0, 'Overflowing Mana');
    step(50, () => Object.assign(c.player, f.blast[0] ?? between));
    check(f.review.misses === 1, 'a lane hits');
  }
  {
    const { c, f, step } = prisonRun('dellynar', 'focus', false);
    if (!(f instanceof OrbFight)) throw Error();
    step(6);
    check(!f.review.good && !f.vulnerableUntil, 'missed orb');
    f.reset();
    f.pull();
    step(30, () => Object.assign(c.player, f.spot));
    check(f.over && f.review.cause.startsWith('Arcane'), 'two orbs in a row kill: ' + f.review.cause);
    const idle = prisonRun('dellynar', 'damage');
    idle.step(300);
    check(Math.abs(idle.f.t - 227.7) < 1, "Del'lynar's pace " + idle.f.t);
  }
  {
    const { f, step, c } = prisonRun('sonya', 'cover', false);
    if (!(f instanceof RavenFight)) throw Error();
    check(f.effigies.every(a => !f.blocked(a)), 'initial line of sight');
    for (const point of f.cover) {
      Object.assign(c.player, point);
      check(f.effigies.every(a => f.blocked(a)), 'both pillars provide cover');
    }
    step(14.1);
    check(f.review.good === 1 && !f.over, 'survive mark');
  }
  {
    const { f, step } = prisonRun('sonya', 'cover', false);
    step(20);
    check(f.over && f.review.cause === 'Mark of the Raven', 'beam wipe');
  }
  {
    // Her round: gone at 45.2 for 22 s, and nothing you do reaches her.
    const { c, f, step } = prisonRun('sonya', 'damage');
    if (!(f instanceof RavenFight)) throw Error();
    step(45.1);
    check(!f.inShadows && c.target === f.boss, 'in the open');
    step(0.3);
    check(f.inShadows && c.target === null && !c.targets.length && !c.use('sinisterStrike'), 'Enveloping Shadows');
    const hp = f.boss.health;
    step(20);
    check(hp - f.boss.health < 0.02 * f.boss.maxHealth && f.pools.length === 3, 'three barrages, hardly a scratch');
    step(2);
    check(!f.inShadows && c.target === f.boss && c.targets.length === 1, 'back in the open');
    const idle = prisonRun('sonya', 'damage');
    const seen: number[] = [];
    idle.step(340, g => { if ((g as RavenFight).avatar && !seen.length) seen.push(g.t); });
    check(Math.abs(seen[0] - 201.4) < 0.5 && Math.abs(idle.f.t - 304.2) < 1, 'Avatar and pace ' + seen[0] + ' ' + idle.f.t);
  }
  {
    const { c, f, step, hit } = prisonRun('sonya', 'focus');
    if (!(f instanceof RavenFight)) throw Error();
    const hp = f.boss.health;
    hit(f.boss, 1000);
    check(hp - f.boss.health === 10 && c.targets.length === 2, 'Avatar shield');
    c.target = f.avatar!;
    hit(f.avatar!, 250000);
    step(0.1);
    hit(f.boss, 1000);
    check(f.phase === 3 && !f.avatar && c.target === f.boss && f.boss.incomingScale === 1, 'shield removal');
    step(60);
    check(f.review.won, 'finish Sonya');
  }
  {
    const { c, step } = prisonRun('sonya', 'tank');
    step(16.3);
    check(c.player.z < -9, 'tank kick');
    step(1.3);
    check(c.moveSpeed() < 1, 'Shadow Strike 1.2 s later');
  }
  for (const job of ['tank', 'damage'] as const) for (const id of ['ravus', 'dellynar', 'sonya'] as const) {
    const { c, f, step } = prisonRun(id, job, false);
    step(300, () => {
      if (f instanceof BondFight) {
        Object.assign(c.player, { x: -15, z: f.t % 30.4 >= 19 && f.t % 30.4 < 22.1 ? -22 : -6 });
        c.damageUnit([...f.charmed.keys()][0] ?? f.boss, 40);
      } else if (f instanceof OrbFight) {
        Object.assign(c.player, f.blast.length ? { x: 10.9 * 0.9144, z: 10.9 * 0.9144 } : f.mine ? f.spot : { x: f.boss.x + 4, z: f.boss.z - 3 });
        c.damageUnit(f.boss, 30);
      } else {
        const hide = f.cues.some(q => q.sign === 'arrow' && q.r === 1.3);
        const dodge = f.cues.find(q => q.sign === 'field' && q.color === 0xff4b40);
        const k = f.pools.length;
        const goal = hide ? f.cover[1] : f.inShadows ? { x: -30 + 6 * k, z: 20 } : f.avatar ? { x: 5, z: -11 } : { x: -3, z: -4 };
        Object.assign(c.player, dodge && Math.hypot(goal.x - dodge.x, goal.z - dodge.z) < dodge.r ?
          f.cover[0] : goal);
        c.damageUnit(f.avatar ?? f.boss, job === 'tank' ? 14 : 37);
      }
    });
    check(f.review.won, id + ' ' + job + ' full run at ' + f.t + ' ' + f.review.cause);
  }
  console.log('Prison: linked HP, rescue, drops, orb teams, the four-row sweep, Time Stop, shadows, cover, shield, kick, wipes, resets and full runs tested.');
}

{
  const check = (ok: boolean, label: string) => { if (!ok) failures.push('Umbrinoth: ' + label); };
  {
    const c = new Combat(paladinProt);
    for (const job of ['tank', 'doom', 'chaos', 'wave', 'focus']) {
      const role = jobsFor(prisonJobs('umbrinoth'), c, job).role;
      check(new UmbrinothFight(c, role).tank === (job === 'tank'), 'tank override ' + job);
    }
  }
  function challenge(job: string, locked = true) {
    const c = new Combat(job === 'tank' ? paladinProt : rogue);
    c.playerHealthLocked = locked;
    c.random = () => 0.8;
    const role = jobsFor(prisonJobs('umbrinoth'), c, job).role;
    check(role.job === job, 'assignment ' + job);
    const f = new UmbrinothFight(c, role);
    f.reset();
    Object.assign(c.player, f.startAt);
    f.pull();
    function step(duration: number, act?: () => void) {
      for (let i = 0; i < Math.round(duration * 20) && !f.over; i++) {
        act?.();
        c.update(0.05);
        f.update(0.05);
      }
    }
    return { c, f, step };
  }
  {
    const { c, f, step } = challenge('doom', false);
    c.player.x = 6;
    step(2.6);
    check(f.mark === 'Doom', 'the dispel takes three seconds');
    step(0.4);
    check(!f.mark && f.review.legion?.cleared === 1, 'isolated Doom dispel');
    f.reset();
    check(!f.review.legion?.marks && c.targets.length === 1, 'mark reset');
  }
  {
    const { f, step } = challenge('doom', false);
    step(11);
    check(f.over && !f.review.won && f.review.cause === 'Mark of Doom', 'Doom wipe');
  }
  {
    const { c, f, step } = challenge('chaos');
    step(10.1, () => { c.player.x = f.t * 2; });
    check(f.pools.length === 10 && f.infernals.length === 1 && f.review.legion?.cleared === 1, 'Chaos drops');
    step(14);
    check(f.review.ground > 0 && f.infernals[0].pulse > f.t, 'fire and infernal pulse');
    step(23);
    check(f.pools.every(p => (p.starts ?? 0) > 40), 'fire expires');
    f.reset();
    check(!f.infernals.length && !f.pools.length, 'infernal reset');
  }
  for (const job of ['damage', 'boss', 'second', 'tank']) {
    const { c, f, step } = challenge(job);
    // Everyone shares every slash, except in the drill with two teams.
    step(12.2, () => Object.assign(c.player, f.stack));
    check(f.review.good === 1 && f.assigned === (job !== 'second'), 'first slash ' + job);
    let hits = 0;
    const hurt = c.hurtPlayer.bind(c);
    c.hurtPlayer = (n, source, kind) => { if (source === 'Rain of Chaos') hits++; return hurt(n, source, kind); };
    step(25, () => { c.player.x = 25; });
    check(hits === 12, 'nobody walks out of the rain ' + job + ' ' + hits);
  }
  {
    const usual = (spec: string, build?: string) => prisonJobs('umbrinoth').defaultFor(spec, build, false).job;
    check(usual('rogue', 'hemo-gs') === 'boss' && usual('mage-arcane') === 'damage', 'who leaves the adds');
    const idle = challenge('damage');
    const waves: number[] = [];
    idle.step(520, () => { if ((idle.f.review.legion?.waves ?? 0) > waves.length) waves.push(Math.round(idle.f.t)); });
    check(waves.join() === '89,198,300,396' && Math.abs(idle.f.t - 495.4) < 1, 'portal clock ' + waves.join() + ' end ' + idle.f.t);
  }
  {
    const { c, f, step } = challenge('wave');
    check(f.adds.length === 12 && f.adds.every(a => a.kind === 'spark'), 'imp portal');
    c.target = f.adds[0].unit;
    c.damageUnit(c.target, 50000);
    step(0.1);
    check(c.target === f.boss && c.targets.length === 12, 'dead add targeting');
    step(42.2);
    check(f.adds.some(a => a.unit.z === c.player.z), 'imp blink');
    for (const [hp, kind, count] of [[60, 'guard', 1], [40, 'hound', 4], [20, 'all', 17]] as const) {
      for (const a of f.adds) c.damageUnit(a.unit, a.unit.maxHealth);
      f.boss.health = f.boss.maxHealth * hp / 100;
      step(0.15);
      check(f.adds.length === count && (kind === 'all' || f.adds.every(a => a.kind === kind)), kind + ' portal');
    }
    check(f.review.legion?.waves === 4, 'one wave per threshold');
    step(28.3);
    check(c.cocooned && !c.use('sinisterStrike'), 'Cave In');
    step(2.2);
    check(!c.cocooned, 'stun expires');
    f.reset();
    check(!f.adds.length && !c.cocooned && f.boss.health === f.boss.maxHealth, 'final wave reset');
  }
  {
    const { c, f, step } = challenge('focus');
    check(Math.abs(f.boss.health - 0.2 * 2257202) < 1 && f.adds.length === 17, 'last 20% entry');
    c.player.health = 0;
    step(1);
    check(f.over && !f.review.won, 'end on death');
  }
  for (const job of ['damage', 'tank', 'second']) {
    const { c, f, step } = challenge(job, false);
    // Deterministic positioning and player contribution, independent of rotation and gear.
    step(530, () => {
      let point = { x: f.boss.x - 5, z: 1 };
      if (f.mark === 'Chaos') point = { x: 7 + (f.t - 50) % 80 * 2.5, z: -13 };
      else if (job === 'tank') point = f.cues.filter(q => q.sign === 'arrow' && q.r === 2.35).pop() ?? f.stack;
      else if (f.mark === 'Doom') point = { x: f.boss.x + 6, z: 1 };
      else if (f.cues.some(q => q.sign === 'slash') && f.assigned) point = f.stack;
      if (!f.mark && f.adds.some(a => a.destination && Math.hypot(a.destination.x - point.x, a.destination.z - point.z) < 9.2) &&
        !f.cues.some(q => q.sign === 'slash')) point = { x: 1, z: 14 };
      Object.assign(c.player, point);
      const target = f.phase < 5 && f.adds.length ? f.adds[0].unit : f.boss;
      if (!c.cocooned) c.damageUnit(target, job === 'tank' ? 14 : 29);
    });
    check(f.review.won && f.review.legion?.waves === 4, job + ' full run at ' + f.t + ' ' + f.review.cause);
  }
  console.log('Umbrinoth: shared slashes, two teams, both marks, portals, Cave In, rain, reset and full runs tested.');
}

// ------------------------------------------------------------ Hyjal Summit
{
  const check = (ok: boolean, msg: string) => { if (!ok) failures.push('Hyjal Summit: ' + msg); };
  function summitRun(id: SummitId, job?: string, o: { spec?: typeof rogue; lock?: boolean; roll?: () => number } = {}) {
    const tank = job === 'tank', c = new Combat(o.spec ?? (tank ? paladinProt : rogue));
    c.playerHealthLocked = o.lock ?? true;
    let seed = 20261222;
    c.random = o.roll ?? (() => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; });
    const role = jobsFor(summitJobs(id), c, job).role, f = summitFight(id, c, role);
    c.on('damage', (h) => f.noteDamage(h));
    f.reset();
    Object.assign(c.player, f.startAt);
    const first = f.mobs.length;
    f.pull();
    const step = (seconds: number, act?: () => void) => { for (let i = 0; i < Math.round(seconds * 20) && !f.over; i++) { act?.(); c.update(0.05); f.update(0.05); } };
    return { c, f, role, step, first };
  }
  // The raid alone needs the median length of the first kills, whatever your job is.
  const lengths: Record<SummitId, number> = { bandalar: 188, gloomlurker: 241, gharalis: 223, kathris: 211, ancient: 140, battalion: 272, sylvestris: 227, anara: 169, minderel: 375, stillwind: 224, council: 297, nythus: 254, wildking: 308 };
  for (const id of Object.keys(lengths) as SummitId[]) for (const { id: job } of summitJobs(id).choices) {
    const { c, f, role, step, first } = summitRun(id, job);
    check(role.job === job, id + ' offers ' + job);
    // Out of the wind and off the traps: this is about the raid's pace.
    step(600, () => { c.player.health = c.player.maxHealth; if (id === 'stillwind') { c.player.x = 0; c.player.z = -3; } });
    const sound = Number.isFinite(c.player.x) && Number.isFinite(f.boss.health);
    check(sound && f.over && f.review.won, `${id} ${job} ends (${f.t.toFixed(0)}s, ${f.review.cause})`);
    if (job === 'damage' || job === 'tank') check(Math.abs(f.t - lengths[id]) < 0.06 * lengths[id], `${id} ${job} takes ${f.t.toFixed(0)}s, first kills took ${lengths[id]}`);
    check(!!f.review.script && f.review.script.rows.length > 0, id + ' ' + job + ' writes its review');
    f.reset();
    check(f.boss.health <= f.boss.maxHealth && f.mobs.length === first && f.spots.length === 0 && f.zones.length === 0 && !c.cocooned, id + ' resets');
  }
  { // Your default job is what your spec did in the first kills.
    const usual = (id: SummitId, spec: string, build?: string) => summitJobs(id).defaultFor(spec, build, false).job;
    check(usual('bandalar', 'rogue', 'hemo-gs') === 'boss' && usual('bandalar', 'mage-arcane') === 'damage', 'who leaves the Treants');
    check(usual('council', 'mage-arcane') === 'adds' && usual('council', 'rogue') === 'damage', 'who kills the Council Treants');
    check(usual('minderel', 'rogue') === 'boss' && usual('minderel', 'hunter-mm') === 'damage', "who kills Minderel's druids");
    check(usual('wildking', 'paladin-ret') === 'boss' && usual('wildking', 'hunter-mm') === 'damage', 'who kills the spirits');
    for (const id of SUMMIT) check(summitJobs(id).defaultFor('rogue', undefined, true).job === 'tank', id + ' tank');
  }
  { // Kathris comes with the health she fled with, and a Shriek is yours to stop.
    const { c, f, step } = summitRun('kathris', 'kick');
    check(Math.abs(f.boss.health / f.boss.maxHealth - 0.4) < 0.01, 'Kathris starts at 40%');
    let stopped = false;
    step(20, () => { const k = f.casting(f.boss); if (k?.kicked && !stopped) { c.player.x = 0; c.player.z = f.boss.z - 2.5; c.player.facing = 0; c.target = f.boss; stopped = c.use('kick'); } });
    check(stopped && f.review.good === 1 && !f.stunned, 'Shriek interrupted');
    const idle = summitRun('kathris', 'kick');
    idle.step(9.5);
    check(idle.f.stunned && idle.f.review.misses === 1, 'a Shriek let through silences you');
  }
  { // Elune's Grace: she is open to 80%, he to 60%, then both.
    const { c, f, step } = summitRun('sylvestris', 'damage');
    if (!(f instanceof SylvestrisFight)) throw Error();
    const hurt = (u: typeof f.boss) => { const before = f.boss.health; c.damageUnit(u, 1000); return before - f.boss.health; };
    check(f.part === 0 && f.priority === f.boss, 'Sylvestris first');
    step(70);
    check(f.part === 1 && f.priority === f.bird && f.boss.health === f.bird.health, 'then Stormwraith, one health pool');
    step(60);
    check(f.part === 2 && (f.boss.incomingScale ?? 1) === 1 && (f.bird.incomingScale ?? 1) === 1, 'both open under 60%');
    check(hurt(f.bird) > 0 && f.boss.health === f.bird.health, 'the pool stays shared');
  }
  { // The council's four bars move together, and Tranquility heals them all.
    const { c, f, step } = summitRun('council', 'kick');
    if (!(f instanceof CouncilFight)) throw Error();
    check(f.priority === f.whisperwind, 'the one who interrupts starts on Mave Whisperwind');
    step(12);
    c.damageUnit(f.whisperwind, 50000);
    step(0.1);
    check(f.druids.every((u) => u.health === f.boss.health) && f.boss.health < f.boss.maxHealth - 50000, 'council health pool');
    step(9.4);
    check(!!f.casting(f.whisperwind) && f.priority === f.whisperwind, 'Tranquility calls the one who interrupts back');
    const before = f.boss.health;
    step(1.4);
    check(f.boss.health > before && f.review.misses === 1, 'Tranquility let through');
  }
  { // The commanders come one after another, then again; the fight ends with the third.
    const { c, f, step } = summitRun('battalion', 'damage'), seen: number[] = [];
    if (!(f instanceof BattalionFight)) throw Error();
    step(400, () => { c.player.health = c.player.maxHealth; if (seen[seen.length - 1] !== f.turn) seen.push(f.turn); });
    check(seen.join() === '0,1,2,3,4,5' || seen.join() === '0,1,2,3,4,5,6', 'battalion order ' + seen.join());
  }
  { // Held by a bramble: no abilities until the raid cuts it, and Nythus falls asleep at 10%.
    const { c, f, step } = summitRun('nythus', 'trap');
    step(15.2);
    check(f.stunned && c.cocooned && !c.use('sinisterStrike'), 'held by a bramble');
    step(9);
    check(!f.stunned && !c.cocooned, 'cut free');
    step(400, () => { c.player.health = c.player.maxHealth; });
    check(f.review.won && f.boss.health > 0.09 * f.boss.maxHealth, 'Nythus is saved, not killed');
  }
  { // Marks: carried away from the raid they cost less; Mycosis waits for you at the edge.
    const { c, f, step } = summitRun('ancient', 'mark');
    step(12.5);
    check(!!f.mark?.goal, 'Mycosis on you');
    step(12, () => { const g = f.mark?.goal; if (g) { c.player.x = g.x; c.player.z = g.z; } });
    check(f.review.good > 0 && f.zones.length > 0, 'Mycosis dropped at the edge');
  }
  { // Two pools of one kind burn once.
    const { c, f, step } = summitRun('battalion', 'mark', { lock: false });
    step(9);
    check(f.zones.length > 3 && c.player.health > 1000, 'fel fire does not stack ' + f.zones.length + ' ' + c.player.health);
  }
  console.log('Hyjal Summit: thirteen fights in every job, their length, resets and main mechanics tested.');
}

if (failures.length) {
  console.error(`FAILED:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('All checks passed.');
