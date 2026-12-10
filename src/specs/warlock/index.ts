// Warlock for WoW Forever: Affliction (DoTs, Nightfall, Bane of Doom),
// Demonology (Demonic Pact with a Succubus, Demonic Brand, Soul Fire in
// Decimation) and Destruction (Shadow and Flame with Incinerate, Conflagrate
// and Shadowburn; DS/Ruin Shadow Bolts). Life Tap turns health into mana and
// raid healing gives it back. Shared rules in ./core.ts, numbers in ./data.ts,
// builds in ./talents.ts.
import type { Combat } from '../../engine/combat';
import type { MinionLook, Spec } from '../../engine/types';
import { BOSS_RULES, CONTROLS, REVELATION_OPTION } from '../common';
import { PET_HELP, PET_MODE } from '../pet';
import { ABILITIES, D, SOURCES, T, baneOn, build, chances, demons, left, lifeTapAmount, prepare, regen } from './core';
import { gearOptions } from '../gear';
import { AFFLICTION_STATS, DESTRUCTION_STATS, PACT_STATS } from './data';
import { buildLabel, buildsFor, summary, talentsFor, type WarlockSpec } from './talents';

type Row = { label: string; value: string; good?: boolean };
const pctOf = (n: number) => `${Math.round(n * 100)}%`;

function ctx(c: Combat) {
  const p = c.player;
  const t = c.target!;
  const ready = (id: string) => c.cooldownLeft(id).left === 0 && (c.ability(id)?.usable?.(c) ?? true);
  const afford = (id: string) => c.cost(c.ability(id)!) <= p.resource;
  const castOf = (id: string) => { const a = c.ability(id)!; return typeof a.castTime === 'function' ? a.castTime(c) : a.castTime ?? 0; };
  /** Recast a DoT when it has no more time left than its cast (instants when they drop), unless it is being cast now. */
  const due = (id: string) => c.casting?.id !== id && left(c, t, id) <= castOf(id) && ready(id) && afford(id);
  return { p, t, ready, afford, due, castOf };
}

/** WoWSims Forever's lists: the curse, Bane of Doom on cooldown, the DoTs in each list's order, and a filler. */
function rotationSuggest(c: Combat): string | null {
  const t = c.target;
  if (!t || t.health <= 0) return null;
  const tl = T(c);
  const { p, ready, afford, due, castOf } = ctx(c);
  // A channel runs its course; Wrack only gives way, after two ticks, to Corruption or Bane of Agony gone (WoWSims 0bc8bf0).
  if (c.channeling && !(c.channeling.id === 'wrack' && c.channeling.done >= 2 && (!c.aura(t, 'corruption') || !c.aura(t, 'baneOfAgony')))) return null;
  const rotation = build(c).rotation;
  const mana = p.resource / p.maxResource;
  if (!c.manaLocked && p.inCombat && p.resource <= p.maxResource - D.manaPotion.max && mana < 0.5 && ready('manaPotion')) return 'manaPotion';
  // The Wrack list opens with Amplify Curse whenever Bane of Agony is not on the target (WoWSims 0bc8bf0).
  if (rotation === 'wrack' && tl.amplifyCurse && !c.aura(t, 'baneOfAgony') && !c.aura(p, 'amplifyCurse') && ready('amplifyCurse')) return 'amplifyCurse';
  if (!c.raid.has('curseOfElements') && !c.aura(t, 'curseOfElements') && afford('curseOfTheElements')) return 'curseOfTheElements';
  // Bane of Agony with Amplify Curse first, for the lists that cast it while Doom waits.
  const agony = () => (tl.amplifyCurse && !c.aura(p, 'amplifyCurse') && ready('amplifyCurse') ? 'amplifyCurse' : due('baneOfAgony') ? 'baneOfAgony' : null);
  // Life Tap under its list's mana share, or with no mana for the filler, health allowing (healers keep up with you).
  const filler = (id: string, tapBelow = 0.3) => {
    const tap = lifeTapAmount(c);
    const healthy = c.playerHealthLocked || p.health > tap;
    if (!c.manaLocked && (mana < tapBelow || !afford(id)) && healthy && p.resource + tap <= p.maxResource + 100) return 'lifeTap';
    return id;
  };
  // The Shadow Brand list (WoWSims 933a712; the Wrack list dropped it in 0bc8bf0): Shadow Bolt early while your Revelation
  // charge is up and your Improved Shadow Bolt debuff is down or ends before the bolt lands (here at the end of its cast: no
  // travel time), so the sure crit renews it. Not while a Shadow Bolt is being cast: that one spends the charge. Nothing
  // while no charge is up.
  const revelationBolt = () => tl.improvedShadowBolt > 0 && !!c.aura(p, 'revelation') && c.casting?.id !== 'shadowBolt'
    && (!c.aura(t, 'improvedShadowBolt') || left(c, t, 'improvedShadowBolt') < castOf('shadowBolt')) && afford('shadowBolt');

  // The Wrack list keeps Bane of Agony on one target, which the channel speeds up, and Doom for more (WoWSims, Nov 12).
  const doomList = rotation !== 'wrack' || c.targets.filter((u) => u.health > 0).length > 1;
  const doom = doomList && ready('baneOfDoom') && afford('baneOfDoom') && !c.aura(t, 'baneOfDoom');
  if (doom) return 'baneOfDoom';
  if (rotation === 'wrack') {
    // WoWSims 0bc8bf0: Corruption when down or under 1.5 s, Bane of Agony when down, Siphon Life when down or under 3 s,
    // Shadow Bolt on Shadow Trance only, Life Tap below 6% mana, Wrack, then Life Tap.
    const refresh = (id: string, under: number) => c.casting?.id !== id && left(c, t, id) < under && ready(id) && afford(id);
    if (refresh('corruption', 1.5)) return 'corruption';
    if (!baneOn(c, t) && due('baneOfAgony')) return 'baneOfAgony';
    if (tl.siphonLife && refresh('siphonLife', 3)) return 'siphonLife';
    if (c.aura(p, 'shadowTrance')) return 'shadowBolt';
    return filler(tl.wrack && ready('wrack') ? 'wrack' : 'shadowBolt', 0.06);
  }
  if (rotation === 'pact' || rotation === 'fireBrand') {
    const brand = c.aura(t, 'demonicBrand');
    if (tl.demonicBrand && c.pet.out && (!brand || brand.end - c.t < 2.5) && c.casting?.id !== 'searingPain' && afford('searingPain')) return 'searingPain';
    if (!baneOn(c, t) && due('baneOfAgony')) return 'baneOfAgony';
    for (const id of ['corruption', 'immolate']) if (due(id)) return id;
    if (rotation === 'pact' && revelationBolt()) return 'shadowBolt';
    if (rotation === 'pact') return filler('shadowBolt');
    if (c.aura(p, 'decimation') && c.casting?.id !== 'soulFire' && ready('soulFire') && afford('soulFire')) return 'soulFire';
    return filler('searingPain', 0.35);
  }
  if (rotation === 'fire') {
    const bane = !baneOn(c, t) ? agony() : null;
    if (bane) return bane;
    for (const id of ['immolate', 'corruption']) if (due(id)) return id;
    if (tl.conflagrate && ready('conflagrate') && afford('conflagrate') && c.aura(t, 'immolate')) return 'conflagrate';
    if (tl.shadowburn && ready('shadowburn') && afford('shadowburn')) return 'shadowburn';
    if (mana >= 0.35 && c.casting?.id !== 'immolate' && left(c, t, 'immolate') < castOf('incinerate') && afford('immolate')) return 'immolate';
    return filler(tl.incinerate ? 'incinerate' : 'shadowBolt', 0.35);
  }
  // Affliction with Shadow Mastery and Ruin; the older DS/Ruin builds play it too.
  if (c.aura(p, 'shadowTrance')) return 'shadowBolt';
  const bane = !baneOn(c, t) ? agony() : null;
  if (bane) return bane;
  for (const id of ['corruption', 'siphonLife', 'immolate']) if ((id !== 'siphonLife' || tl.siphonLife) && due(id)) return id;
  return filler('shadowBolt');
}

function review(c: Combat): Row[] {
  const k = c.counters;
  const time = k.combatTime ?? 0;
  if (time < 1) return [];
  const tl = T(c);
  const uptime = (id: string) => (k[`uptime:target:${id}`] ?? 0) / time;
  const rot = build(c).rotation;
  const rows: Row[] = [
    { label: 'Corruption uptime', value: pctOf(uptime('corruption')), good: uptime('corruption') >= 0.85 },
    ...(rot === 'wrack' ? [] : [{ label: 'Immolate uptime', value: pctOf(uptime('immolate')), good: uptime('immolate') >= (rot === 'fire' ? 0.85 : 0.75) }]),
    { label: 'Bane uptime (Doom or Agony)', value: pctOf(Math.min(1, uptime('baneOfDoom') + uptime('baneOfAgony'))), good: uptime('baneOfDoom') + uptime('baneOfAgony') >= 0.9 },
  ];
  if (tl.siphonLife && (rot === 'affliction' || rot === 'wrack')) rows.push({ label: 'Siphon Life uptime', value: pctOf(uptime('siphonLife')), good: uptime('siphonLife') >= 0.85 });
  if (tl.improvedShadowBolt && rot !== 'fire') rows.push({ label: 'Your Improved Shadow Bolt uptime', value: pctOf(uptime('improvedShadowBolt')) });
  if (tl.nightfall) rows.push({ label: 'Shadow Trance procs / used', value: `${k.shadowTrance ?? 0} / ${k.tranceUsed ?? 0}`, good: (k.tranceUsed ?? 0) >= (k.shadowTrance ?? 0) - 1 });
  if (rot === 'fire') {
    const casts = (id: string) => (c.meter.rows.get(id)?.hits ?? 0) + (c.meter.rows.get(id)?.misses ?? 0);
    rows.push({ label: 'Conflagrates / Shadowburns', value: `${casts('conflagrate')} / ${casts('shadowburn')}` });
    rows.push({ label: 'Shadow and Flame: Shadow / Flame uptime', value: `${pctOf((k['uptime:shadowFlameShadow'] ?? 0) / time)} / ${pctOf((k['uptime:shadowFlameFire'] ?? 0) / time)}` });
  }
  if ((rot === 'pact' || rot === 'fireBrand') && tl.demonicBrand) {
    const brand = c.meter.rows.get('demonicBrand');
    rows.push({ label: 'Demonic Brand hits', value: String(brand?.hits ?? 0) });
  }
  if (!c.manaLocked) {
    rows.push({ label: 'Life Taps (mana gained)', value: `${k.lifeTaps ?? 0} (+${Math.round(k.lifeTapMana ?? 0)})` });
    if (c.raid.has('judgementOfWisdom')) rows.push({ label: 'Mana from Judgement of Wisdom', value: `+${Math.round(k.manaOnHit ?? 0)}` });
    rows.push({ label: 'Time without mana for Shadow Bolt', value: `${Math.round(k.lowMana ?? 0)} s (${pctOf((k.lowMana ?? 0) / time)})`, good: (k.lowMana ?? 0) / time < 0.05 });
  }
  return rows;
}

/** The Succubus at your side: purple skin, horns, bat wings and a tail. */
const SUCCUBUS: MinionLook = {
  id: 'succubus', scale: 0.95,
  look: { clothColor: 0x2a0a2a, leatherColor: 0x7a3466, hood: false, demon: { horns: 0x2a1a1a, wings: 0x4a1a3a, tail: true, eyes: 0xff66dd } },
};
/** The Imp: small and red, it stays by you and throws Firebolts. */
const IMP: MinionLook = {
  id: 'imp', scale: 0.55,
  look: { clothColor: 0x3a1a0a, leatherColor: 0xa83a1a, hood: false, demon: { horns: 0x2a1a10, wings: 0x6a2410, tail: true, eyes: 0xffd040 } },
};

const HELP_COMMON = `Spells have a cast bar and channels drain one; moving interrupts both. The global cooldown is 1.5 sec, shorter with casting haste (1.0 sec floor).
    Mana is your resource and Life Tap refills it from your health: (424 + Spirit) health into the same mana, instant, and it does not stop your Spirit regeneration. Raid healers keep up with you: each second they heal 20% of the health you are missing (Settings), so a Life Tap is healed back within a few seconds. Life Tap is refused only if it would kill you; lock your health in Settings to hide it. Judgement of Wisdom, Blessing of Wisdom and Mana Spring Totem are on by default under Raid buffs and debuffs.
    One Curse and one Bane per target: Curse of the Elements (+10% magic damage; skip it when a raid warlock provides it under Raid buffs and debuffs) and Bane of Doom (one hit for 1742 + 4x spell power after 60 sec, on cooldown) or Bane of Agony when Doom is out. Refresh a DoT when it has no more time left than its cast.`;
const OPTIONS = [
  { key: 'lockMana', name: 'Lock your mana (spells cost nothing)', kind: 'toggle' as const },
  REVELATION_OPTION,
  { key: 'mana', name: 'Mana pool', kind: 'number' as const, step: 100 },
  { key: 'spirit', name: 'Spirit (regeneration and Life Tap)', kind: 'number' as const, step: 1 },
  { key: 'mp5', name: 'Mana per 5 sec from gear', kind: 'number' as const, step: 1 },
  { key: 'healingShare', name: 'Raid healing: % of your missing health healed each second', kind: 'number' as const, step: 5 },
  PET_MODE,
  {
    key: 'demon', name: 'Demon at your side (none after Demonic Sacrifice without Demonic Pact)', kind: 'choice' as const,
    choices: [{ value: 'succubus', label: 'Succubus: melee and Lash of Pain (the sims)' }, { value: 'imp', label: 'Imp: Firebolt from range' }],
  },
];
/** Builds with Demonic Sacrifice pick the demon they give up; with Demonic Pact its buff stays while another demon is out. */
const SACRIFICE = {
  key: 'sacrifice', name: 'Demonic Sacrifice (builds with the talent): the demon you give up', kind: 'choice' as const,
  choices: [
    { value: 'imp', label: 'Imp: +15% Shadow damage' },
    { value: 'succubus', label: 'Succubus: +15% Fire damage' },
    { value: 'voidwalker', label: 'Voidwalker: 2% of your mana every 4 sec' },
    { value: 'felhunter', label: 'Felhunter: 3% of your health every 4 sec' },
  ],
};

function specFor(spec: WarlockSpec, base: Omit<Spec, 'className' | 'resource' | 'abilities' | 'rules' | 'prepare' | 'chances' | 'regen' | 'builds' | 'bar' | 'sources' | 'suggest' | 'review' | 'showHealth' | 'options' | 'sheet'>, sacrifice = false): Spec {
  return {
    className: 'Warlock',
    resource: 'mana',
    abilities: ABILITIES,
    rules: BOSS_RULES,
    builds: buildsFor(spec).map((b) => ({ id: b.id, label: buildLabel(b), name: b.name, source: b.source, talentString: b.talentString, stats: b.stats, bar: b.bar, options: b.options, trees: summary(talentsFor(b.id, spec)) })),
    bar: buildsFor(spec)[0].bar,
    sources: SOURCES,
    prepare,
    chances,
    regen,
    suggest: rotationSuggest,
    review,
    showHealth: true,
    options: sacrifice ? [...OPTIONS, SACRIFICE] : OPTIONS,
    sheet: { attackPower: false, crit: false, spellCrit: 'Spell crit (gear + Intellect)', spellPower: 'Spell damage (every school)', mainHand: false, offHand: false },
    lowMana: (c) => c.cost(c.ability('shadowBolt')!),
    minion: (c) => ({ succubus: SUCCUBUS, imp: IMP }[demons(c).out as 'succubus' | 'imp'] ?? null),
    defaultRaid: ['judgementOfWisdom', 'blessingOfWisdom', 'manaSpring'],
    ...base,
  };
}

const opts = (build: string, gear: 'warlock-affliction' | 'warlock-destruction' | 'warlock-pact') => ({ build, ...gearOptions(gear), sacrifice: 'imp', healingShare: D.healingShare, lockMana: false, demon: 'succubus', petMode: 'assist' });

export const warlockAffliction: Spec = specFor('affliction', {
  id: 'warlock-affliction',
  // 2: the pet bar (Attack, Follow, Stay) joined the default action bar.
  prefsRevision: 2,
  specName: 'Affliction',
  stats: AFFLICTION_STATS,
  defaultOptions: opts('affliction', 'warlock-affliction'),
  welcome: 'Welcome to Affliction practice. Curse of the Elements, Bane of Doom on cooldown (the Wrack build keeps Bane of Agony instead), then keep Corruption, Siphon Life and Immolate ticking and fill with Shadow Bolt. Shadow Trance (Nightfall) makes the next one instant. Life Tap turns health into mana; raid healing gives it back.',
  help: `${CONTROLS}
    ${PET_HELP}
    ${HELP_COMMON}
    Affliction in WoW Forever: Pandemic makes your DoTs and drains crit for 2.0x, Malevolence adds Shadow crit; Shadow Mastery gives +2% Shadow damage a point since Oct 15 (Malediction's slot is now Grim Reach, range only). Nightfall gives each Corruption and Drain Life tick a chance for Shadow Trance (instant Shadow Bolt). Improved Shadow Bolt is personal: a Shadow Bolt crit gives +20% to your Shadow damage for 12 sec. Amplify Curse only helps Bane of Agony. Wrack, a 6 sec channel, makes your Corruption, Siphon Life and Bane of Agony on the target tick twice as fast while it runs: a half point between their ticks, from the channel's start (one due right then included) up to its end (not one due at the end itself).
    This is a practice tool: hit, crit and proc chances follow WoW Forever; damage numbers are an approximation.`,
  look: { clothColor: 0x4a2a6a, leatherColor: 0x2a1a30, hood: true, robe: true },
});

export const warlockDemonology: Spec = specFor('demonology', {
  id: 'warlock-demonology',
  // 2: the pet bar (Attack, Follow, Stay) joined the default action bar.
  prefsRevision: 2,
  specName: 'Demonology',
  stats: PACT_STATS,
  defaultOptions: opts('pact', 'warlock-pact'),
  welcome: 'Welcome to Demonology practice (Demonic Pact). Your Succubus fights with you; Searing Pain brands the target so her next attacks add Shadow damage. Keep the Brand up, Bane of Doom on cooldown, Corruption and Immolate ticking, and fill with Shadow Bolt. Below 35% health, Decimation makes Soul Fire fast. The Fire Brand build fights with the Imp, fills with Searing Pain and casts Soul Fire on Decimation.',
  help: `${CONTROLS}
    ${PET_HELP}
    ${HELP_COMMON}
    Demonology in WoW Forever: Demonic Pact keeps the buff of your sacrificed demon while another demon is out; summoning the one you sacrificed again cancels it. Pick both in Settings: gunba sacrifices the Voidwalker (mana), foreversim the Imp (+15% Shadow), and both keep the Succubus out. Demonic Knowledge adds spell power while a demon is out, Soul Link +3% damage, Master Demonologist +10% damage with a Succubus. Demonic Brand: Searing Pain gives 6 charges; each landed demon attack spends one for extra damage. Decimation: Soul Fire's cooldown is shorter and Shadow Bolt and Searing Pain deal +6% at any health; landing them on a target below 35% makes Soul Fire faster (start the dummy at 30% health in Settings to practice it).
    This is a practice tool: hit, crit and proc chances follow WoW Forever; damage numbers are an approximation.`,
  look: { clothColor: 0x3a5a2a, leatherColor: 0x2a2a1a, hood: true, robe: true },
}, true);

export const warlockDestruction: Spec = specFor('destruction', {
  id: 'warlock-destruction',
  // 2: the pet bar (Attack, Follow, Stay) joined the default action bar.
  prefsRevision: 2,
  specName: 'Destruction',
  stats: DESTRUCTION_STATS,
  defaultOptions: opts('fire', 'warlock-destruction'),
  welcome: 'Welcome to Destruction practice (Shadow and Flame). Immolate, Corruption, then Conflagrate and Shadowburn on cooldown: each keeps a +10% buff up for the other school, and Shadow and Flame keeps your Immolate burning. Corruption and Bane of Doom tick on the side; Incinerate is the filler. The DS/Ruin build plays Shadow Bolts instead.',
  help: `${CONTROLS}
    ${PET_HELP}
    ${HELP_COMMON}
    Destruction in WoW Forever: Ruin makes Destruction spells crit for 2.0x, Agonizing Flames adds 10% to them, Cataclysm cuts their cost. Shadow and Flame: Conflagrate gives +10% Shadow damage for 20 sec and keeps Immolate (100% at 5/5); Shadowburn gives +10% Fire damage. Incinerate's base damage is 25% higher while your Immolate burns. Fire and Brimstone adds 25% crit to Conflagrate. DS/Ruin sacrifices a demon before the pull (the Imp, +15% Shadow, in the sims; pick another in Settings) and casts Shadow Bolt; without Demonic Pact no demon stays at your side.
    This is a practice tool: hit, crit and proc chances follow WoW Forever; damage numbers are an approximation.`,
  look: { clothColor: 0x8a2a1a, leatherColor: 0x3a1a10, hood: true, robe: true },
}, true);
