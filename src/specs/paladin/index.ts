// Paladin for WoW Forever: Retribution (seal twisting with Unsealed Wrath),
// Protection (the dummy attacks you; Holy Shield and blocks) and a
// Shockadin (Holy Shock hybrid, our proposal). Shared rules in ./core.ts,
// numbers in ./data.ts, builds in ./talents.ts.
import type { Combat } from '../../engine/combat';
import type { Spec } from '../../engine/types';
import { BOSS_RULES, CONTROLS } from '../common';
import {
  ABILITIES, D, SOURCES, T, chances, currentSeal, executePhase, onCooldown, prepare, regen, sealLeft, storedSeal, undeadDummy,
} from './core';
import { gearOptions } from '../gear';
import { PROT_STATS, RET_STATS, SHOCK_STATS } from './data';
import { buildLabel, buildsFor, summary, talentsFor, type PaladinSpec } from './talents';

type Row = { label: string; value: string; good?: boolean };
const pctOf = (n: number) => `${Math.round(n * 100)}%`;

// --------------------------------------------------------------- helpers
function ctx(c: Combat) {
  const p = c.player;
  const ready = (id: string) => c.cooldownLeft(id).left === 0 && (c.ability(id)?.usable?.(c) ?? true);
  const afford = (id: string) => c.cost(c.ability(id)!) <= p.resource;
  const mana = c.manaLocked ? 1 : p.resource / p.maxResource;
  const potion = !c.manaLocked && p.inCombat && p.resource <= p.maxResource - D.manaPotion.max && mana < 0.4 && ready('manaPotion');
  return { p, ready, afford, mana, potion };
}

function manaRows(c: Combat, rows: Row[]): void {
  const k = c.counters;
  const time = k.combatTime ?? 0;
  if (c.manaLocked) return;
  if (c.raid.has('judgementOfWisdom')) rows.push({ label: 'Mana from Judgement of Wisdom', value: `+${Math.round(k.manaOnHit ?? 0)}` });
  rows.push({ label: 'Time without mana for your main spell', value: `${Math.round(k.lowMana ?? 0)} s (${pctOf((k.lowMana ?? 0) / Math.max(1, time))})`, good: (k.lowMana ?? 0) / Math.max(1, time) < 0.1 });
}

const HELP_COMMON = `Mana is your resource. Spirit regeneration stops for 5 sec after you spend mana (Reverence keeps some), so a paladin lives on Judgement of Wisdom, Blessing of Wisdom and Mana Spring Totem (on by default under Raid buffs and debuffs), Sanctified Judgement and Major Mana Potions; you can lock your mana in Settings.
    Seals last 30 sec and work on your white swings. Judgement is off the global cooldown and, in WoW Forever, does not use up the seal. Seal procs, Judgement of Command and Holy Strike roll on the melee table and crit for double, Judgements of Righteousness and Fury on the ranged table (the same chances here); Holy Shock and Exorcism use the spell table.
    Exorcism only works on Undead or Demons (Settings → Options), Hammer of Wrath only below 20% health (start the dummy at 15% to practice it).`;

function specFor(spec: PaladinSpec, base: Omit<Spec, 'abilities' | 'rules' | 'prepare' | 'chances' | 'regen' | 'builds' | 'bar' | 'sources' | 'className' | 'resource'>): Spec {
  return {
    className: 'Paladin',
    resource: 'mana',
    abilities: ABILITIES,
    rules: BOSS_RULES,
    builds: buildsFor(spec).map((b) => ({ id: b.id, label: buildLabel(b), name: b.name, source: b.source, talentString: b.talentString, stats: b.stats, bar: b.bar, options: b.options, tank: b.tank, trees: summary(talentsFor(b.id, spec)) })),
    bar: buildsFor(spec)[0].bar,
    sources: SOURCES,
    prepare,
    chances,
    regen,
    defaultRaid: ['judgementOfWisdom', 'blessingOfWisdom', 'manaSpring'],
    ...base,
  };
}

const MANA_OPTIONS = [
  { key: 'undeadDummy', name: 'The dummy is Undead or a Demon (Exorcism works)', kind: 'toggle' as const },
  { key: 'lockMana', name: 'Lock your mana (spells cost nothing)', kind: 'toggle' as const },
  { key: 'mana', name: 'Mana pool', kind: 'number' as const, step: 100 },
  { key: 'spirit', name: 'Spirit (regeneration outside the five-second rule)', kind: 'number' as const, step: 1 },
  { key: 'mp5', name: 'Mana per 5 sec from gear', kind: 'number' as const, step: 1 },
];
// WoWSims 4269136's twist picker under Unsealed Wrath (uwTwist).
const RET_OPTIONS = [...MANA_OPTIONS, {
  key: 'uwTwist', name: 'Unsealed Wrath twist', kind: 'choice' as const,
  choices: [
    { value: 'command', label: 'Seal of Command with Seal of Righteousness: 3 swings, then 1 (WoWSims Forever\'s default)' },
    { value: 'fury', label: 'Seal of Righteousness with Seal of Fury: 3 swings, then 1 (no Judgement under Fury: it taunts)' },
  ],
}];

// ----------------------------------------------------------- Retribution
/** Under Unsealed Wrath: twist Seal of Command with Seal of Righteousness (the default), or Seal of Righteousness with Seal of Fury. */
const furyTwist = (c: Combat) => !!T(c).unsealedWrath && c.options.uwTwist === 'fury';

/** Judgement's cooldown outlasts the next swing and the seal's global cooldown after it (WoWSims 4269136). */
const judgementOutlastsSwap = (c: Combat) =>
  c.cooldownLeft('judgement').left >= c.swingLeft('main').left + c.gcdOf(c.ability('sealOfRighteousness')!);

/**
 * WoWSims Forever's Retribution list with its Unsealed Wrath twist: Seal of Command for three swings (three stored
 * copies), Seal of Righteousness for the swing that releases them, then Seal of Command again, whose first swing
 * releases the stored Righteousness. The swap to Seal of Righteousness waits until Judgement's cooldown outlasts the next
 * swing, so Judgement unleashes Seal of Command (WoWSims 4269136).
 */
function retSuggest(c: Combat): string | null {
  const t = c.target;
  if (!t || t.health <= 0) return null;
  if (furyTwist(c)) return retFurySuggest(c);
  const tl = T(c);
  const { p, ready, afford, mana, potion } = ctx(c);
  const seal = currentSeal(c);
  const primary = tl.sealOfCommand ? 'sealOfCommand' : 'sealOfRighteousness';
  const twist = !!tl.unsealedWrath && !!tl.sealOfCommand;
  const kept = storedSeal(c);
  const commandStored = kept?.seal === 'sealOfCommand' && kept.stacks >= D.unsealedWrath.stacks;
  // With no seal up the twist goes on: Seal of Righteousness after three stored Commands, else Seal of Command (WoWSims 4269136).
  if (!seal) return twist && commandStored ? 'sealOfRighteousness' : primary;
  if (!p.autoAttacking && c.inRange(t)) return 'attack';
  if (ready('judgement') && c.inRange(t, D.judgement.range)) return 'judgement';
  if (executePhase(c) && ready('hammerOfWrath')) return 'hammerOfWrath';
  if (ready('holyStrike') && afford('holyStrike')) return 'holyStrike';
  if (twist) {
    if (seal === 'sealOfCommand' && commandStored && judgementOutlastsSwap(c)) return 'sealOfRighteousness';
    if (seal === 'sealOfRighteousness' && kept?.seal === 'sealOfRighteousness') return 'sealOfCommand';
  }
  const swing = c.swingLeft('main').left;
  if (sealLeft(c) <= Math.max(1, swing)) return seal;
  if (potion) return 'manaPotion';
  // With mana to spare: no longer held for the next swing (WoWSims c5b3805).
  if (mana >= 0.1 && ready('consecration')) return 'consecration';
  if (mana >= 0.1 && undeadDummy(c) && ready('exorcism')) return 'exorcism';
  if (seal !== primary && !(twist && kept?.seal === 'sealOfCommand')) return primary;
  return null;
}

/**
 * WoWSims Forever's Unsealed Wrath twist of Seal of Righteousness with Seal of Fury (uw_sor_sof, 4269136): three stored
 * Righteousness, then Seal of Fury for the swing that releases them, then Seal of Righteousness again. Judgement of
 * Fury taunts, so Judgement waits under Seal of Fury; the swap to it waits until Judgement's cooldown outlasts the next
 * swing, and for the mana of both swaps.
 */
function retFurySuggest(c: Combat): string | null {
  const t = c.target!;
  const { p, ready, afford, mana, potion } = ctx(c);
  const seal = currentSeal(c);
  if (!seal) return 'sealOfRighteousness';
  if (!p.autoAttacking && c.inRange(t)) return 'attack';
  const kept = storedSeal(c);
  if (seal !== 'sealOfFury' && ready('judgement') && c.inRange(t, D.judgement.range)) return 'judgement';
  if (executePhase(c) && ready('hammerOfWrath')) return 'hammerOfWrath';
  if (ready('holyStrike') && afford('holyStrike')) return 'holyStrike';
  const both = c.manaLocked || p.resource >= c.cost(c.ability('sealOfFury')!) + c.cost(c.ability('sealOfRighteousness')!);
  const righteousStored = kept?.seal === 'sealOfRighteousness' && kept.stacks >= D.unsealedWrath.stacks;
  if (seal !== 'sealOfFury' && righteousStored && judgementOutlastsSwap(c) && both) return 'sealOfFury';
  if (seal !== 'sealOfRighteousness' && (seal !== 'sealOfFury' || kept?.seal === 'sealOfFury')) return 'sealOfRighteousness';
  if (seal === 'sealOfRighteousness' && sealLeft(c) <= Math.max(1, c.swingLeft('main').left)) return seal;
  if (potion) return 'manaPotion';
  if (mana >= 0.1 && ready('consecration')) return 'consecration';
  if (mana >= 0.1 && undeadDummy(c) && ready('exorcism')) return 'exorcism';
  return null;
}

function retReview(c: Combat): Row[] {
  const k = c.counters;
  const time = k.combatTime ?? 0;
  if (time < 1) return [];
  const tl = T(c);
  const judgementUse = Math.min(1, ((k.judgements ?? 0) * (D.judgement.cooldown - tl.improvedJudgement)) / time);
  const rows: Row[] = [
    { label: 'Holy Strike on cooldown', value: pctOf(onCooldown(c, 'holyStrike', D.holyStrike.cooldown)), good: onCooldown(c, 'holyStrike', D.holyStrike.cooldown) >= 0.85 },
    { label: 'Judgement on cooldown', value: pctOf(judgementUse), good: judgementUse >= 0.85 },
  ];
  if (tl.unsealedWrath && (tl.sealOfCommand || furyTwist(c))) {
    const swings = k.whiteLanded ?? 0;
    const stored = k.storedSeals ?? 0;
    rows.push({ label: 'Stored seals released (Unsealed Wrath)', value: swings ? `${stored} in ${swings} swings` : '-', good: swings === 0 || stored / swings >= 0.7 });
  }
  if (tl.sealOfCommand) rows.push({ label: 'Seal of Command procs per chance', value: k.commandRolls ? pctOf((k.sealOfCommandProcs ?? 0) / k.commandRolls) : '-' });
  if (tl.vengeance) rows.push({ label: 'Vengeance uptime', value: pctOf((k['uptime:vengeance'] ?? 0) / time) });
  manaRows(c, rows);
  return rows;
}

export const paladinRet: Spec = specFor('ret', {
  id: 'paladin-ret',
  specName: 'Retribution',
  stats: RET_STATS,
  defaultOptions: { build: 'ret', ...gearOptions('paladin-ret'), lockMana: false, undeadDummy: false, uwTwist: 'command' },
  options: RET_OPTIONS,
  sheet: { spellCrit: 'Spell crit (gear + Intellect)', spellPower: 'Spell power (Holy)' },
  lowMana: (c) => c.cost(c.ability('sealOfRighteousness')!),
  welcome: 'Welcome to Retribution practice. Keep a seal up, Judgement and Holy Strike on cooldown, and with Unsealed Wrath (the Oct 30 trees) swing three times with Seal of Command, once with Seal of Righteousness to release the stored copies, then back. Mana runs out, as it does in Forever.',
  help: `${CONTROLS}
    ${HELP_COMMON}
    Retribution swings a slow two-hander: Seal of Command procs 7 times per minute (about 44% per swing at 3.8 sec) and Seal of Righteousness adds Holy damage to every swing. Twist of Light is gone since the live hotfix of Oct 30; Unsealed Wrath (the new 31-point talent) makes each landed swing store a copy of your seal for 15 sec, up to 3, and the first swing with a different seal gives every stored copy its normal chance. The yellow glow follows WoWSims Forever: Judgement, Holy Strike, Seal of Command for three swings, Seal of Righteousness for one once Judgement's cooldown outlasts the next swing (so Judgement unleashes Command), Consecration with spare mana. Settings has WoWSims' other twist: three swings with Seal of Righteousness, one with Seal of Fury, and no Judgement under Fury (Judgement of Fury taunts).
    Vengeance (after any crit) raises your damage; Vindication now only lowers the dummy's attack power. Conviction gives 2% crit per point to attacks and spells (not to Hammer of Wrath or the Judgements of Righteousness and Fury), and Champion of the Light 5/5 makes Hammer of Wrath instant. The review in the rotation panel counts the stored seals your swings released.
    This is a practice tool: hit, crit and proc chances follow WoW Forever; damage numbers are an approximation.`,
  look: { clothColor: 0xb8902e, leatherColor: 0x9aa0a8, hood: false, plate: true },
  suggest: retSuggest,
  review: retReview,
});

// ------------------------------------------------------------ Protection
/** WoWSims Forever's Protection list, plus the yard's Lay on Hands and Templar's Bulwark when you run low. */
function protSuggest(c: Combat): string | null {
  const t = c.target;
  if (!t || t.health <= 0) return null;
  const tl = T(c);
  const { p, ready, afford } = ctx(c);
  const seal = currentSeal(c);
  if (!c.aura(p, 'righteousFury')) return 'righteousFury';
  if (!seal) return 'sealOfFury';
  if (!p.autoAttacking && c.inRange(t)) return 'attack';
  const health = p.health / p.maxHealth;
  if (!c.playerHealthLocked && health < 0.1 && ready('layOnHands')) return 'layOnHands';
  if (ready('judgement') && c.inRange(t, D.judgement.range)) return 'judgement';
  if (tl.swiftJudgement && ready('swiftJudgement') && c.inRange(t, D.judgement.range)) return 'swiftJudgement';
  if (!c.playerHealthLocked && health < 0.3 && tl.templarsBulwark && ready('templarsBulwark')) return 'templarsBulwark';
  if (sealLeft(c) <= Math.max(1, c.swingLeft('main').left)) return seal;
  if (ready('consecration') && afford('consecration')) return 'consecration';
  if (tl.holyShield && ready('holyShield') && afford('holyShield')) return 'holyShield';
  if (ready('holyStrike') && afford('holyStrike')) return 'holyStrike';
  if (undeadDummy(c) && ready('exorcism') && afford('exorcism')) return 'exorcism';
  return null;
}

function protReview(c: Combat): Row[] {
  const k = c.counters;
  const time = k.combatTime ?? 0;
  if (time < 1) return [];
  const tl = T(c);
  const uptime = (key: string) => (k[key] ?? 0) / time;
  const judgementUse = Math.min(1, ((k.judgements ?? 0) * (D.judgement.cooldown - tl.improvedJudgement)) / time);
  const rows: Row[] = [
    { label: 'Judgement on cooldown', value: pctOf(judgementUse), good: judgementUse >= 0.85 },
    { label: 'Consecration uptime', value: pctOf(uptime('uptime:target:consecration')), good: uptime('uptime:target:consecration') >= 0.6 },
    { label: 'Righteous Fury uptime', value: pctOf(uptime('uptime:righteousFury')), good: uptime('uptime:righteousFury') >= 0.99 },
  ];
  if (c.enemyAttacks.on) {
    if (tl.holyShield) rows.splice(0, 0, { label: 'Holy Shield uptime', value: pctOf(uptime('uptime:holyShield')), good: uptime('uptime:holyShield') >= 0.8 });
    const swings = k.incomingSwings ?? 0;
    rows.push({ label: 'Blocked hits', value: swings ? `${k.blocks ?? 0} of ${swings} (${pctOf((k.blocks ?? 0) / swings)})` : '-' });
    if (tl.reckoning) rows.push({ label: 'Reckoning extra swings', value: String(k.reckoning ?? 0) });
    if (tl.shieldSpecialization && !c.manaLocked) rows.push({ label: 'Mana from Shield Specialization', value: `+${Math.round(k.shieldSpecMana ?? 0)}` });
  }
  manaRows(c, rows);
  return rows;
}

export const paladinProt: Spec = specFor('prot', {
  id: 'paladin-prot',
  specName: 'Protection',
  tank: true,
  // WoWSims' raid boss swing (0bc8bf0, 51c2405ae).
  tankDamage: 6260,
  stats: PROT_STATS,
  defaultOptions: { build: 'prot', ...gearOptions('paladin-prot'), lockMana: false, undeadDummy: false },
  options: MANA_OPTIONS,
  sheet: { spellCrit: 'Spell crit (gear + Intellect)', spellPower: 'Spell power (Holy)' },
  lowMana: (c) => c.cost(c.ability('holyShield')!),
  welcome: 'Welcome to Protection practice. The dummy hits back: keep Righteous Fury and Seal of Fury up, Judgement and Swift Judgement on cooldown, then Consecration, Holy Shield and Holy Strike. Blocks give you Holy Shield damage, Reckoning charges and mana.',
  help: `${CONTROLS}
    ${HELP_COMMON}
    The dummy attacks you and rolls miss, dodge, parry, block, crit and crushing blows against your sheet. Holy Shield adds 30% block for 10 sec or 4 blocks and deals Holy damage on each block; Redoubt raises your block after hits taken; Shield Specialization gives back 4% of your mana on a block; Reckoning: a block (at most once per 1.5 sec) or a crit taken stores a charge, up to 4, and your next swing fires them all as extra attacks without resetting your swing timer.
    Righteous Fury raises all your threat by 80% and your Holy damage's by 90% more on top (Holy Shield and Holy Strike more still); Improved Righteous Fury takes 4% a point off the damage you take. Since the Oct 30 trees Swift Judgement is a second Judgement with its own 1 min cooldown, and Shieldsworn (the new 31-point talent) takes 4 sec off Holy Strike and makes it trigger Holy Shield's damage and Shield Specialization's mana. Your health is locked by default; unlock it to practice Templar's Bulwark and Lay on Hands.
    This is a practice tool: hit, crit, block and proc chances follow WoW Forever; damage and threat are an approximation.`,
  look: { clothColor: 0x2f4f8a, leatherColor: 0x9aa0a8, hood: false, plate: true },
  suggest: protSuggest,
  review: protReview,
});

// -------------------------------------------------------------- Shockadin
/**
 * WoWSims Forever's Holy Shock list: Judgement, Consecration, Seal of Command kept up (Seal of Righteousness without the
 * talent, WoWSims 4269136), Holy Strike, then Divine Favor on a Holy Shock, Hammer of Wrath and Exorcism.
 */
function shockSuggest(c: Combat): string | null {
  const t = c.target;
  if (!t || t.health <= 0) return null;
  const tl = T(c);
  const { p, ready, afford, potion } = ctx(c);
  const seal = currentSeal(c);
  const primary = tl.sealOfCommand ? 'sealOfCommand' : 'sealOfRighteousness';
  if (!seal) return primary;
  if (!p.autoAttacking && c.inRange(t)) return 'attack';
  if (seal === primary && sealLeft(c) <= 1) return primary;
  if (ready('judgement') && c.inRange(t, D.judgement.range)) return 'judgement';
  if (ready('consecration') && afford('consecration')) return 'consecration';
  // Recast with 10 sec or less left while Consecration, Holy Shock, Holy Strike and, on Undead, Exorcism are each a global cooldown away.
  const gcd = c.gcdOf(c.ability(primary)!);
  const busy = (id: string) => c.cooldownLeft(id).left >= gcd;
  const quiet = busy('consecration') && busy('holyShock') && busy('holyStrike') && (!undeadDummy(c) || busy('exorcism'));
  if (seal !== primary || (sealLeft(c) <= 10 && quiet)) return primary;
  if (ready('holyStrike') && afford('holyStrike')) return 'holyStrike';
  const shock = ready('holyShock') && afford('holyShock') && c.inRange(t, D.holyShock.range);
  if (shock && tl.divineFavor && ready('divineFavor')) return 'divineFavor';
  if (shock) return 'holyShock';
  if (executePhase(c) && ready('hammerOfWrath')) return 'hammerOfWrath';
  if (undeadDummy(c) && ready('exorcism') && afford('exorcism')) return 'exorcism';
  if (potion) return 'manaPotion';
  return null;
}

function shockReview(c: Combat): Row[] {
  const k = c.counters;
  const time = k.combatTime ?? 0;
  if (time < 1) return [];
  const tl = T(c);
  const judgementUse = Math.min(1, ((k.judgements ?? 0) * (D.judgement.cooldown - tl.improvedJudgement)) / time);
  const rows: Row[] = [
    { label: 'Holy Shock on cooldown', value: pctOf(onCooldown(c, 'holyShock', D.holyShock.cooldown)), good: onCooldown(c, 'holyShock', D.holyShock.cooldown) >= 0.8 },
    { label: 'Holy Strike on cooldown', value: pctOf(onCooldown(c, 'holyStrike', D.holyStrike.cooldown)), good: onCooldown(c, 'holyStrike', D.holyStrike.cooldown) >= 0.8 },
    { label: 'Judgement on cooldown', value: pctOf(judgementUse), good: judgementUse >= 0.85 },
  ];
  if (tl.divineFavor) rows.push({ label: 'Holy Shocks with Divine Favor', value: String(k.divineFavorShocks ?? 0) });
  manaRows(c, rows);
  return rows;
}

export const paladinShock: Spec = specFor('shock', {
  id: 'paladin-shock',
  specName: 'Shockadin',
  stats: SHOCK_STATS,
  defaultOptions: { build: 'shockadin', ...gearOptions('paladin-shock'), lockMana: false, undeadDummy: false },
  options: MANA_OPTIONS,
  sheet: { spellCrit: 'Spell crit (gear + Intellect)', spellPower: 'Spell power (Holy)' },
  lowMana: (c) => c.cost(c.ability('holyShock')!),
  welcome: 'Welcome to Shockadin practice: a melee paladin with Holy Shock on a 10 sec cooldown. Keep Seal of Command up, Judgement and Consecration on cooldown, then Holy Strike and Holy Shock.',
  help: `${CONTROLS}
    ${HELP_COMMON}
    Holy Shock is a 21-point Holy talent with a 10 sec cooldown in WoW Forever (30 in Classic). Divine Precision gives it 8% hit, and Divine Favor makes the next one crit. Since the live hotfix of Oct 30 Holy Power only raises healing crits and Light's Vigil only works on allies, so our Light's Vigil builds are gone. It costs a lot of mana: practice it as a burst on top of your melee.
    WoWSims Forever's Shockadin keeps Seal of Command up (Seal of Righteousness without the talent), judges, lays Consecration (Consecrated Ground: your Holy spells +10% on its targets), then Holy Strike and Holy Shock, with Divine Favor on a Holy Shock. Champion of the Light 3/5 is 36% of your Intellect.
    This is a practice tool: hit, crit and proc chances follow WoW Forever; damage numbers are an approximation.`,
  look: { clothColor: 0xe8e0c8, leatherColor: 0xb8902e, hood: false, plate: true },
  suggest: shockSuggest,
  review: shockReview,
});
