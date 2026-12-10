// Feral Bear (tank) for WoW Forever: normalized rage, the dummy attacks you,
// Lacerate stacks, Primal Bite, Maul on the next swing, threat x1.5.
// Numbers in ./data.ts, builds in ./talents.ts; sources in
// research/druid_forever.md â†’ Feral Bear.
import type { Combat, Incoming } from '../../engine/combat';
import type { Ability, Hit, Outcome, Spec, Unit } from '../../engine/types';
import { LEADER_OF_THE_PACK } from '../../engine/raid';
import { BOSS_RULES, rageFromDamageTaken } from '../common';
import { BEAR_STATS } from './data';
import {
  CONTROLS, D, SOURCES, YARD, attack, barkskin, bleed, faerieFire, faerieFireLeft, freeWithClearcasting, heartOfTheWild, landed, note, omen,
  predatoryStrikes, resetState, roll, useClearcasting,
} from './shared';
import { WS, buildById, buildLabel, buildsFor, summary, talentsFor, type Talents } from './talents';

const T = (c: Combat): Talents => talentsFor(c.options.build, 'bear', c.options.talents);

const RAGE_POTION = { min: 45, max: 75, ap: 120, duration: 20, cooldown: 120 };
const THREAT_PER_RAGE = 5;
/** The damage source of Lacerate's ticks, which threaten for their own multiple. */
const LACERATE_TICKS = 'lacerateBleed';

// ------------------------------------------------------------------- rage
/** Rage from abilities and talents also makes threat: 5 per rage, times Bear Form's threat when it arrives (gs Oct 21). */
function gainRage(c: Combat, n: number, unscaled = false): void {
  c.addResource(n);
  c.addThreat(n * THREAT_PER_RAGE, { ignoreStance: unscaled });
}
const swingRage = (crit: boolean) => D.bearRagePerSwing * (crit ? D.bearCritFactor : 1);
/** Rage from damage taken, shared with warriors: Forever's measured rule (gs Oct 21). */
const incomingRage = (raw: number) => rageFromDamageTaken(raw);

// --------------------------------------------------------------- helpers
const talent = (key: keyof Talents, name: string) => ({
  requirements: (c: Combat) => (T(c)[key] ? null : `Requires the ${name} talent`),
  usable: (c: Combat) => T(c)[key] > 0,
  learned: (c: Combat) => T(c)[key] > 0,
});
const others = (c: Combat, t: Unit, yards = 8) => c.targets.filter((u) => u !== t && u.health > 0 && c.inRange(u, yards));

/** A bear attack: avoided attacks refund 80 % (Swipe none). Threat multipliers come from mod.threatFor. */
function strike(c: Combat, t: Unit, id: string, base: number, opts: { refund?: boolean } = {}): Outcome {
  const outcome = c.rollSpecial(t, id);
  if (!landed(outcome)) {
    if (opts.refund !== false) c.refund(D.catRefund);
    c.deal({ target: t, source: id, outcome, school: 'physical', amount: 0, white: false, hand: 'main' });
    return outcome;
  }
  const amount = c.physicalDamage(t, id, base, outcome);
  c.deal({ target: t, source: id, outcome, school: 'physical', amount, white: false, hand: 'main', weaponStrike: true });
  return outcome;
}

const lacerateStacks = (c: Combat, t: Unit | null) => (t ? c.aura(t, 'lacerate')?.stacks ?? 0 : 0);
/** Idol of Brutality's 2 rage off Maul and Swipe. */
const brutality = (c: Combat) => (c.options.idolOfBrutality ? D.idolOfBrutality.rage : 0);

// ------------------------------------------------------------- abilities
const abilities: Ability[] = [
  { ...attack, description: () => 'Starts your auto attack. A bear swings every 2.5 sec; each landed swing gives 11.25 rage (22.5 on a crit).' },
  {
    id: 'maul', name: 'Maul', icon: 'maul', gcd: 0, target: 'enemy', range: 'melee', onNextSwing: true,
    animation: 'cross',
    cost: freeWithClearcasting((c) => D.maul.cost - T(c).ferocity - brutality(c)),
    description: () => `Your next swing deals weapon damage plus ${D.maul.bonus} and extra threat. Pressing it again does not cancel it. The rage is spent when it lands, and that swing gives no rage.`,
    use: (c, t) => {
      useClearcasting(c);
      strike(c, t!, 'maul', c.weaponDamage('main') + D.maul.bonus);
    },
  },
  {
    id: 'primalBite', name: 'Primal Bite', icon: 'primalBite', gcd: D.bearGcd, target: 'enemy', range: 'melee',
    animation: 'stab',
    cost: freeWithClearcasting((c) => D.primalBite.cost - T(c).ferocity),
    cooldown: D.primalBite.cooldown,
    ...talent('primalBite', 'Primal Bite'),
    description: () => `Bite for weapon damage plus ${D.primalBite.bonus} and high threat. ${D.primalBite.cooldown} sec cooldown.`,
    use: (c, t) => {
      useClearcasting(c);
      strike(c, t!, 'primalBite', c.weaponDamage('main') + D.primalBite.bonus);
    },
  },
  {
    id: 'lacerate', name: 'Lacerate', icon: 'lacerate', gcd: D.bearGcd, target: 'enemy', range: 'melee',
    animation: 'strike1',
    cost: freeWithClearcasting((c) => D.lacerate.cost - T(c).shreddingAttacks),
    // A Feral talent since the Oct 30 hotfix (it needs Savage Fury 2/2).
    ...talent('lacerate', 'Lacerate'),
    description: (c) => `A bleed that stacks ${D.lacerate.stacks} times: ${D.lacerate.tick} damage per stack every ${D.lacerate.period} sec for ${D.lacerate.duration} sec. The hit deals ${D.lacerate.hitPerStack * 100}% of weapon damage per stack already on the target. High threat. Stacks now: ${lacerateStacks(c, c.target)}.`,
    use: (c, t) => {
      const u = t!;
      useClearcasting(c);
      const before = lacerateStacks(c, u);
      // The hit counts the stack it adds: 1:2:3:4:5 (WoWSims, from logs).
      const outcome = strike(c, u, 'lacerate', c.weaponDamage('main') * D.lacerate.hitPerStack * Math.min(D.lacerate.stacks, before + 1));
      if (!landed(outcome)) return;
      const stacks = Math.min(D.lacerate.stacks, before + 1);
      // A dose keeps the first application's tick grid and ends the bleed its duration after the latest (WoWSims).
      const on = c.aura(u, 'lacerate');
      if (on) {
        on.stacks = stacks;
        c.setAuraEnd(u, 'lacerate', c.t + D.lacerate.duration);
      } else {
        // The ticks threaten apart from the hit (WoWSims 0bc8bf0): they deal under their own name.
        bleed(c, u, 'lacerate', 'Lacerate', D.lacerate.duration / D.lacerate.period, D.lacerate.period, (_cc, n) => D.lacerate.tick * n,
          { genesis: T(c).genesis, stacks, source: LACERATE_TICKS });
      }
    },
  },
  {
    id: 'swipe', name: 'Swipe', icon: 'swipe', gcd: D.bearGcd, target: 'enemy', range: 'melee', needsFacing: false,
    animation: 'hook',
    cost: freeWithClearcasting((c) => D.swipe.cost - T(c).ferocity - brutality(c)),
    description: (c) => `Swipe up to ${D.swipe.targets} nearby enemies for ${Math.round(D.swipe.base + D.swipe.apRatio * c.attackPower())} (${D.swipe.base} plus ${D.swipe.apRatio * 100}% of attack power).`,
    use: (c, t) => {
      useClearcasting(c);
      for (const u of [t!, ...others(c, t!).slice(0, D.swipe.targets - 1)]) {
        strike(c, u, 'swipe', D.swipe.base + D.swipe.apRatio * c.attackPower(), { refund: false });
      }
    },
  },
  {
    id: 'demoralizingRoar', name: 'Demoralizing Roar', icon: 'demoralizingRoar', gcd: D.bearGcd, target: 'self',
    animation: 'cast',
    cost: freeWithClearcasting(() => D.demoralizingRoar.cost),
    description: () => `Lowers the attack power of nearby enemies by ${D.demoralizingRoar.apReduction} for ${D.demoralizingRoar.duration} sec: the dummy hits you softer. Does not stack with Demoralizing Shout.`,
    use: (c) => {
      useClearcasting(c);
      const d = D.demoralizingRoar;
      for (const u of c.targets.filter((x) => x.health > 0 && c.inRange(x, 10))) {
        c.applyAura(u, { id: 'demoralizingRoar', name: 'Demoralizing Roar', icon: 'demoralizingRoar', duration: d.duration, apReduction: d.apReduction });
        c.addThreat(d.threat);
      }
    },
  },
  faerieFire({ gcd: D.bearGcd, cooldown: D.faerieFire.cooldown }),
  {
    id: 'druidEnrage', name: 'Enrage', icon: 'druidEnrage', gcd: 0, target: 'self',
    cooldown: D.enrage.cooldown,
    description: (c) => `Gain ${D.enrage.now + (c.options.wolfshead ? 5 : 0)} rage now and ${D.enrage.perSecond * D.enrage.duration} over ${D.enrage.duration} sec. Your armor is 16% lower meanwhile.`,
    use: (c) => {
      const e = D.enrage;
      gainRage(c, e.now + (c.options.wolfshead ? 5 : 0));
      c.applyAura(c.player, {
        id: 'druidEnrage', name: 'Enrage', icon: 'druidEnrage', duration: e.duration, period: 1, playerArmor: 0.84,
        onTick: (cc) => gainRage(cc, e.perSecond),
      });
    },
  },
  {
    id: 'frenziedRegeneration', name: 'Frenzied Regeneration', icon: 'frenziedRegeneration', gcd: D.bearGcd, target: 'self',
    animation: 'cast',
    cooldown: D.frenziedRegeneration.cooldown,
    description: () => `For ${D.frenziedRegeneration.duration} sec, each second turns up to ${D.frenziedRegeneration.ragePerSecond} rage into 1% of your maximum health per rage. Unlock your health in Settings to see it heal.`,
    use: (c) => {
      c.applyAura(c.player, {
        id: 'frenziedRegeneration', name: 'Frenzied Regeneration', icon: 'frenziedRegeneration', duration: D.frenziedRegeneration.duration, period: 1,
        onTick: (cc) => {
          const p = cc.player;
          const n = Math.min(D.frenziedRegeneration.ragePerSecond, Math.floor(p.resource));
          if (n <= 0) return;
          p.resource -= n;
          p.health = Math.min(p.maxHealth, p.health + p.maxHealth * 0.01 * n);
          cc.count('frenziedHealing', p.maxHealth * 0.01 * n);
        },
      });
    },
  },
  barkskin(D.bearGcd),
  {
    id: 'bash', name: 'Bash', icon: 'bash', gcd: D.bearGcd, target: 'enemy', range: 'melee',
    animation: 'cross',
    cost: freeWithClearcasting(() => D.bash.cost),
    cooldown: (c) => D.bash.cooldown - 15 * T(c).brutalImpact,
    description: (c) => `Stuns the target for ${D.bash.duration + 0.5 * T(c).brutalImpact} sec. Most bosses are immune.`,
    use: (c, t) => {
      useClearcasting(c);
      if (landed(strike(c, t!, 'bash', 0))) c.applyAura(t!, { id: 'bash', name: 'Bash', icon: 'bash', duration: D.bash.duration + 0.5 * T(c).brutalImpact });
    },
  },
  {
    id: 'feralCharge', name: 'Feral Charge', icon: 'feralCharge', gcd: 0, target: 'enemy', range: D.feralCharge.maxRange, needsFacing: false,
    cost: () => D.feralCharge.cost, cooldown: D.feralCharge.cooldown,
    requirements: (c, t) => talent('feralCharge', 'Feral Charge').requirements(c) ?? (t && c.distance(t) < D.feralCharge.minRange * YARD ? 'Target too close' : null),
    usable: (c) => T(c).feralCharge > 0,
    learned: (c) => T(c).feralCharge > 0,
    description: () => `Charge an enemy from ${D.feralCharge.minRange} to ${D.feralCharge.maxRange} yards away, rooting it and interrupting spells for 4 sec.`,
    use: (c, t) => {
      c.emit('dash', t!);
      c.applyAura(t!, { id: 'feralCharge', name: 'Feral Charge', icon: 'feralCharge', duration: 4 });
    },
  },
  {
    id: 'growl', name: 'Growl', icon: 'growl', gcd: 0, target: 'enemy', range: 20, needsFacing: false,
    cooldown: 8,
    description: () => 'Taunts the target to attack you for 3 sec.',
    use: (c, t) => { c.applyAura(t!, { id: 'growl', name: 'Growl', icon: 'growl', duration: 3 }); },
  },
  {
    id: 'ragePotion', name: 'Mighty Rage Potion', icon: 'ragePotion', gcd: 0, target: 'self',
    cooldown: RAGE_POTION.cooldown, cooldownGroup: 'potion',
    animation: 'drink',
    description: () => `Gain ${RAGE_POTION.min} to ${RAGE_POTION.max} rage and ${RAGE_POTION.ap} attack power (60 Strength) for ${RAGE_POTION.duration} sec. Works in Bear Form.`,
    use: (c) => {
      const n = Math.round(RAGE_POTION.min + c.random() * (RAGE_POTION.max - RAGE_POTION.min));
      gainRage(c, n);
      c.applyAura(c.player, { id: 'ragePotion', name: 'Mighty Rage', icon: 'ragePotion', duration: RAGE_POTION.duration, attackPower: RAGE_POTION.ap });
      note(c, `+${n} Rage`, 'resource');
    },
  },
];

// ----------------------------------------------------------------- setup
const ABILITY_SOURCES = ['maul', 'primalBite', 'lacerate', 'swipe'];

function prepare(c: Combat): void {
  const t = T(c);
  const p = c.player;
  resetState(c);
  p.maxResource = 100;
  p.regenPerSecond = 0;
  p.decayPerSecond = 1;
  // WoWSims' sheets leave talents out: Heart of the Wild's Bear and Dire Bear Form Stamina, and Predatory Strikes, go
  // on top (WoWSims 933a712). The older sims' sheet already counts them.
  const b = buildById(c.options.build, 'bear');
  if (b.source === WS) {
    const wild = heartOfTheWild(c, t.heartOfTheWild, b.stats);
    p.maxHealth = p.health = p.maxHealth + Math.round(wild.stamina * D.perAttribute.staminaHealth);
    c.mod.attackPower += predatoryStrikes(t.predatoryStrikes);
    // Feral Swiftness's and Natural Reaction's dodge, and Thick Hide's base armor by level and by defense above 300,
    // which Dire Bear Form multiplies (WoWSims 0bc8bf0 applyThickHide).
    c.mod.tankDodge = D.feralSwiftness.dodge * t.feralSwiftness + D.naturalReaction.dodge * t.naturalReaction;
    const th = D.thickHide;
    const defense = Math.max(0, (c.stats.tank?.defense ?? b.stats.tank?.defense ?? 300) - 300);
    c.mod.tankArmorFlat = th.direBear * t.thickHide * (th.perLevel * th.level + th.perDefense * defense);
  }

  c.mod.crit = 3 * t.sharpenedClaws + 2 * t.naturesMajesty;
  c.mod.hit = 2 * t.naturesReach;
  c.mod.threat = D.bearThreat;
  c.mod.threatFor = { maul: D.maul.threat, primalBite: D.primalBite.threat, lacerate: D.lacerate.threat, [LACERATE_TICKS]: D.lacerate.tickThreat, swipe: D.swipe.threat };
  c.registerSource(LACERATE_TICKS, 'Lacerate (bleed)', 'lacerate');
  c.mod.physicalDamage = 1 + 0.02 * t.naturalist;   // Naturalist 2 % a point since the Oct 30 hotfix
  c.mod.vsBleeding = 0.03 * t.rendAndTear;
  c.mod.damageFor = { maul: 1 + 0.05 * t.savageFury, swipe: (1 + 0.05 * t.savageFury) * (1 + 0.1 * t.feralInstinct) };
  // Natural Instinct reaches Lacerate's hit and its ticks too, which bleed() reads from the same key (WoWSims 933a712,
  // lacerate.go; EV-0033).
  for (const id of ABILITY_SOURCES) c.mod.critMultiplierFor[id] = c.rules.critMultiplier + 0.1 * t.naturalInstinct;
  if (t.leaderOfThePack) c.applyAura(p, LEADER_OF_THE_PACK);

  c.trackedAuras.push('barkskin');
  c.trackedTargetAuras.push('lacerate', 'demoralizingRoar', 'faerieFire');

  // Landed white swings: normalized rage (a queued Maul's swing gives none). Omen at the 2.5 s form speed.
  c.onHit.push((hit: Hit) => {
    // Windfury Totem's strike gives a swing's rage too (WoWSims 161a620), but rolls no Omen.
    if (hit.white || hit.source === 'windfuryTotem') {
      const rage = swingRage(hit.outcome === 'crit');
      c.addResource(rage);
      c.count('swingRage', rage);
    }
    if (hit.source !== 'windfuryTotem') omen(c, 2.5);
  });
  // Blood Frenzy: any crit in Bear Form can give 5 rage.
  c.afterDamage.push((hit: Hit) => {
    if (hit.periodic || hit.outcome !== 'crit' || !t.bloodFrenzy) return;
    if (roll(c, 50 * t.bloodFrenzy)) {
      // Its rage threatens without the form's multiplier (WoWSims).
      gainRage(c, 5, true);
      c.count('bloodFrenzyRage', 5);
    }
  });
  // The attacking dummy: rage from damage taken and Natural Reaction on a dodge.
  c.onIncoming.push((i: Incoming) => {
    // Unmitigated damage: crits and crushing blows give more, armor and Barkskin do not lower it; a dodge gives none.
    if (i.raw > 0) {
      const rage = incomingRage(i.raw);
      c.addResource(rage);
      c.count('incomingRage', rage);
    }
    if (i.outcome === 'dodge' && t.naturalReaction && roll(c, 20 * t.naturalReaction)) {
      gainRage(c, 5);
      c.count('naturalReaction', 5);
      note(c, 'Natural Reaction +5 Rage', 'resource');
    }
  });
}

// ------------------------------------------------------------- rotation
/** WoWSims Forever's bear list (research/druid_forever.md â†’ Bear). */
function suggest(c: Combat): string | null {
  const t = c.target;
  if (!t || t.health <= 0) return null;
  const p = c.player;
  const tl = T(c);
  const rage = p.resource;
  const ready = (id: string) => c.cooldownLeft(id).left === 0 && (c.ability(id)?.usable?.(c) ?? true);
  const cost = (id: string) => c.cost(c.ability(id)!);
  // The prepull (WoWSims 0bc8bf0): Enrage at -10 s, its only use now, and Maul queued at -0.15 s for the first swing.
  // Out of combat stands for before the pull, as the yard's countdown is not the rotation's to read.
  if (!p.inCombat) {
    if (ready('druidEnrage')) return 'druidEnrage';
    if (c.inRange(t) && !c.queuedSwing && rage >= cost('maul')) return 'maul';
  }
  if (!p.autoAttacking && c.inRange(t)) return 'attack';
  const health = c.playerHealthLocked ? 1 : p.health / p.maxHealth;
  if (health <= 0.6 && ready('barkskin')) return 'barkskin';
  // WoWSims Forever's single-target Bear list (0bc8bf0).
  if (health <= 0.28 && ready('frenziedRegeneration')) return 'frenziedRegeneration';
  const bite = tl.primalBite && ready('primalBite');
  if (faerieFireLeft(c, t) <= 0 && ready('faerieFire')) return 'faerieFire';
  const lac = c.aura(t, 'lacerate');
  // Demoralizing Shout from the raid does the same job.
  let demoLeft = 0;
  for (const a of t.auras.values()) if (a.apReduction) demoLeft = Math.max(demoLeft, a.end - c.t);
  if (demoLeft <= 0 && rage >= cost('demoralizingRoar')) return 'demoralizingRoar';
  // Maul is off the global cooldown: it goes in while the rest waits, leaving rage for a Primal Bite about to come up.
  // Its cost is the only floor since 0bc8bf0 (the 20 rage minimum is gone).
  const maul = !c.queuedSwing && rage >= cost('maul') && (!tl.primalBite || c.cooldownLeft('primalBite').left > 1.5 || rage - cost('maul') >= cost('primalBite'));
  if (maul && p.gcdEnd > c.t) return 'maul';
  if (bite && rage >= cost('primalBite')) return 'primalBite';
  if (others(c, t).length >= 1 && lac && rage >= cost('swipe')) return 'swipe';
  if (tl.lacerate && rage >= cost('lacerate')) return 'lacerate';
  // Without the Lacerate talent Swipe is the filler (WoWSims 0bc8bf0, 829fd7932).
  if (!tl.lacerate && rage >= cost('swipe')) return 'swipe';
  return maul ? 'maul' : null;
}

// ------------------------------------------------------- practice helpers
function chances(c: Combat): { title: string; rows: [string, string][] }[] {
  const tl = T(c);
  const pct = (n: number) => `${Math.max(0, n).toFixed(1)}%`;
  const r = c.rules;
  const hit = c.totalHit();
  const tbl = c.enemyTable(c.target ?? c.targets[0]);
  const avgHit = c.enemyMeanHit();
  const procs: [string, string][] = [
    ['Clearcasting (Omen of Clarity): next ability free', `${pct(((D.omen.ppm * 2.5) / 60) * 100)} per landed hit, ${D.omen.icd} s cooldown (provisional)`],
  ];
  if (tl.bloodFrenzy) procs.push(['Blood Frenzy: +5 rage on any crit', `${50 * tl.bloodFrenzy}%`]);
  if (tl.naturalReaction) procs.push(['Natural Reaction: +5 rage when you dodge', `${20 * tl.naturalReaction}%`]);
  if (c.raid.has('windfury')) procs.push(['Windfury Totem: a weapon strike, +246 AP, with swing rage', '20% per landed main-hand hit, 0.1 s apart']);
  return [
    {
      title: 'Your attacks',
      rows: [
        ['Crit chance (gear + talents, minus 4.8% vs a +3 boss)', pct(c.critChance('maul'))],
        ['Auto attack: miss / dodge / glancing', `${pct(r.specialMiss - hit)} / ${pct(c.dodgeChance())} / ${pct(r.glanceChance)}`],
        ['Abilities: miss / dodge', `${pct(r.specialMiss - hit)} / ${pct(c.dodgeChance())}`],
        ['Parry and block if you stand in front (the dummy faces you)', `${pct(r.parryFromFront)} / 5.0%`],
      ],
    },
    {
      title: 'Rage (WoW Forever, normalized)',
      rows: [
        ['Per landed swing / crit', `${swingRage(false).toFixed(2)} / ${swingRage(true).toFixed(1)} rage`],
        ['Misses, dodges, parries, Maul swings', '0 rage'],
        ['Per hit taken: normal / crit / crushing blow (before armor)', [1, 2, 1.5].map((m) => incomingRage(m * avgHit).toFixed(1)).join(' / ') + ' rage'],
        ['Hits you dodge or that miss you', '0 rage (Natural Reaction: +5 on a dodge)'],
      ],
    },
    { title: 'Procs', rows: procs },
    {
      title: 'The attacking dummy against you',
      rows: [
        ['Miss / dodge (bears cannot parry or block)', `${pct(tbl.miss)} / ${pct(tbl.dodge)}`],
        ['Crit / crushing blow', `${pct(tbl.crit)} / ${pct(tbl.crush)}`],
        ['Your armor reduces its damage by', pct(c.playerArmorReduction() * 100)],
      ],
    },
  ];
}

function review(c: Combat): { label: string; value: string; good?: boolean }[] {
  const k = c.counters;
  const time = k.combatTime ?? 0;
  if (time < 1) return [];
  const pctOf = (n: number) => `${Math.round(n * 100)}%`;
  const uptime = (key: string) => (k[key] ?? 0) / time;
  const casts = (id: string) => (c.meter.rows.get(id) ? c.meter.rows.get(id)!.hits + c.meter.rows.get(id)!.misses : 0);
  const onCooldown = Math.min(1, (casts('primalBite') * D.primalBite.cooldown) / time);
  const wasted = k.resourceWasted ?? 0;
  const rows: { label: string; value: string; good?: boolean }[] = [
    { label: 'Rage wasted at 100', value: `${Math.round(wasted)}`, good: wasted / (time / 60) < 20 },
    { label: 'Lacerate uptime', value: pctOf(uptime('uptime:target:lacerate')), good: uptime('uptime:target:lacerate') >= 0.9 },
    { label: 'Primal Bite on cooldown', value: pctOf(onCooldown), good: onCooldown >= 0.8 },
    { label: 'Faerie Fire uptime', value: pctOf(uptime('uptime:target:faerieFire')), good: uptime('uptime:target:faerieFire') >= 0.9 },
  ];
  if (c.enemyAttacks.on) {
    rows.push(
      { label: 'Demoralizing Roar uptime', value: pctOf(uptime('uptime:target:demoralizingRoar')), good: uptime('uptime:target:demoralizingRoar') >= 0.9 },
      { label: 'Rage from swings / hits taken', value: `+${Math.round(k.swingRage ?? 0)} / +${Math.round(k.incomingRage ?? 0)}` },
    );
    if (T(c).naturalReaction) rows.push({ label: 'Natural Reaction rage (dodges)', value: `+${k.naturalReaction ?? 0}` });
  }
  if (T(c).bloodFrenzy) rows.push({ label: 'Blood Frenzy rage', value: `+${k.bloodFrenzyRage ?? 0}` });
  return rows;
}

export const druidBear: Spec = {
  id: 'druid-bear',
  className: 'Druid',
  specName: 'Feral Bear',
  resource: 'rage',
  tank: true,
  // WoWSims' raid target (0bc8bf0): a 6260 base swing.
  tankDamage: 6260,
  form: () => 'bear',
  forms: { bear: { fur: 0x5a3b26, belly: 0x8a6a4a, eyes: 0xffd27a } },
  abilities,
  stats: BEAR_STATS,
  rules: BOSS_RULES,
  builds: buildsFor('bear').map((b) => ({ id: b.id, label: buildLabel(b), name: b.name, source: b.source, talentString: b.talentString, stats: b.stats, bar: b.bar, options: b.options, tank: b.tank, trees: summary(talentsFor(b.id, 'bear')) })),
  defaultOptions: { build: 'bear', wolfshead: false, idolOfBrutality: true },
  options: [
    { key: 'wolfshead', name: 'Wolfshead Helm (+5 rage from Enrage)', kind: 'toggle' },
    { key: 'idolOfBrutality', name: 'Idol of Brutality (Maul and Swipe cost 2 rage less)', kind: 'toggle' },
  ],
  sheet: { spellCrit: false, mainHand: 'Weapon (its DPS x 2.5 is your bear swing)' },
  bar: buildById('bear', 'bear').bar,
  welcome: 'Welcome to Feral Bear practice. The dummy hits back, so rage from damage taken, dodges and Frenzied Regeneration work as in the game. Primal Bite on cooldown, Lacerate as the filler and before its 5 stacks run out, Demoralizing Roar and Faerie Fire up, and Maul with spare rage.',
  help: `${CONTROLS}
    Bear rage in WoW Forever is normalized: each landed white swing gives 11.25 rage (22.5 on a crit), every 2.5 sec. Misses, dodges, parries and the swing a Maul replaces give none. Hits you take give rage from their damage before armor and Barkskin (Forever's measured rule): about 55 for a normal hit from the default dummy (the sims' raid boss), 109 for a crit, 82 for a crushing blow; a dodge gives none, except Natural Reaction's 5.
    Before the pull, Enrage (its only use in the sims' list now) and queue Maul for your first swing. Maul replaces your next swing: press once to queue it; pressing again does not cancel it. Primal Bite has a 6 sec cooldown (Berserk is gone since the Oct 30 hotfix). Lacerate is a Feral talent since Oct 30; it stacks 5 times and its hit grows with the stacks.
    The dummy attacks you: bears cannot parry or block, so dodge is your avoidance and crushing blows land 15% of the time. Your health is locked by default; unlock it to practice Frenzied Regeneration and Barkskin. Bear Form makes your damage cause 50% more threat.
    Clearcasting (Omen of Clarity) makes your next ability free. Blood Frenzy gives 5 rage on a crit, Natural Reaction 5 rage on a dodge.
    This is a practice tool: crit, proc and rage numbers follow WoW Forever; damage and threat are an approximation.`,
  look: { clothColor: 0x2f4a2a, leatherColor: 0x4a3a28, hood: false },
  sources: SOURCES,
  prepare,
  suggest,
  chances,
  review,
};
