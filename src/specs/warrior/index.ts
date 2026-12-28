// Warrior for WoW Forever: stances, normalized rage, abilities, procs and one
// priority list per build (Fury, Arms, Protection). Numbers live in
// ./data.ts, builds in ./talents.ts; sources in research/warrior_forever.md.
import type { Combat, Incoming } from '../../engine/combat';
import type { Ability, Hand, Hit, Outcome, Spec, Unit, Weapon } from '../../engine/types';
import { UI } from '../../strings';
import { BOSS_RULES, rageFromDamageTaken } from '../common';
import { ARMS_STATS, DATA, FURY_STATS, NORMALIZED_SPEED, PROT_STATS } from './data';
import { BUILDS, buildById, buildLabel, summary, talentsFor, type Stance, type Talents } from './talents';

const D = DATA;
const T = (c: Combat): Talents => talentsFor(c.options.build, c.options.talents);
const build = (c: Combat) => buildById(c.options.build);
const landed = (o: Outcome) => o === 'hit' || o === 'crit' || o === 'glance' || o === 'block';
const roll = (c: Combat, pct: number) => c.random() * 100 < pct;

interface WarriorState { lastWeaponmaster: number; lastCleaveRoll: number; lastCleaveCharge: number; extraSwing: boolean }
const states = new WeakMap<Combat, WarriorState>();

// ---------------------------------------------------------------- stances
const STANCES: Record<Stance, { aura: string; name: string }> = {
  battle: { aura: 'battleStance', name: 'Battle Stance' },
  defensive: { aura: 'defensiveStance', name: 'Defensive Stance' },
  berserker: { aura: 'berserkerStance', name: 'Berserker Stance' },
};
const stanceOf = (c: Combat): Stance =>
  c.aura(c.player, 'battleStance') ? 'battle' : c.aura(c.player, 'defensiveStance') ? 'defensive' : 'berserker';
function needsStance(c: Combat, ...allowed: Stance[]): string | null {
  return allowed.includes(stanceOf(c)) ? null : `Must be in ${allowed.map((s) => STANCES[s].name).join(' or ')}`;
}
const hasShield = (c: Combat) => !!c.stats.shield;
const needsShield = (c: Combat) => (hasShield(c) ? null : 'Requires a shield');

/** Changes stance; rage above Tactical Mastery's limit is lost. */
function enterStance(c: Combat, s: Stance, keepRage = true): void {
  for (const st of Object.values(STANCES)) c.removeAura(c.player, st.aura);
  const t = T(c);
  const defiance = hasShield(c) ? 1 + [0, 0.07, 0.13, 0.2][t.defiance] : 1;
  const mods = s === 'battle' ? { threat: 0.8 }
    : s === 'defensive' ? { damageTaken: 0.9, damageDone: 0.9, threat: 1.8 * defiance }
      : { crit: 3, damageTaken: 1.1, threat: 0.8 };
  c.applyAura(c.player, { id: STANCES[s].aura, name: STANCES[s].name, icon: STANCES[s].aura, duration: Infinity, ...mods });
  if (keepRage) c.player.resource = Math.min(c.player.resource, D.rage.tacticalMastery + 5 * t.improvedTacticalMastery);
}

// ------------------------------------------------------------------- rage
/**
 * Rage from talents and abilities also makes threat: 5 per rage, times the stance's threat (Oct 21), none before the pull.
 * Bloodrage's instant rage and Shield Specialization's make the same 5 in every stance (WoWSims, from logs).
 */
function gainRage(c: Combat, n: number, threat: boolean | 'unscaled' = true): void {
  c.addResource(n);
  if (threat && c.player.inCombat) c.addThreat(n * D.threatPerRage, { ignoreStance: threat === 'unscaled' });
}

/** Forever's normalized rage: a fixed amount per landed white swing, from the listed weapon speed. */
function swingRage(c: Combat, hand: Hand, crit: boolean): number {
  const w = hand === 'main' ? c.stats.mainHand : c.stats.offHand;
  if (!w) return 0;
  const r = D.rage;
  const rate = hand === 'off'
    ? r.offHandPerSpeed * (1 + 0.1 * T(c).dualWieldSpecialization)
    : w.twoHand ? r.twoHandPerSpeed : r.oneHandPerSpeed;
  return rate * w.speed * (crit ? r.critFactor : 1);
}

/** Rage from damage taken: the hit before armor and blocks, from a level 63 boss. */
const incomingRage = (raw: number) => rageFromDamageTaken(raw);

// --------------------------------------------------------------- helpers
function normalized(c: Combat, hand: Hand = 'main'): number {
  const w = hand === 'main' ? c.stats.mainHand : c.stats.offHand;
  const speed = w?.twoHand ? NORMALIZED_SPEED.twoHand : w?.type === 'dagger' ? NORMALIZED_SPEED.dagger : NORMALIZED_SPEED.oneHand;
  return c.weaponDamage(hand, { normalizedSpeed: speed });
}

/** A weapon attack with the main hand: avoided attacks refund 80 % of the cost. */
/** The dummy is a Giant or Dragonkin (Settings), or the fight is Onyxia's, where she and her whelps are Dragonkin. */
export const giantOrDragonkin = (c: Combat) => !!c.options.giantDummy || c.encounter;

function strike(c: Combat, t: Unit, id: string, base: number, opts: { noDodge?: boolean; refund?: boolean; hand?: Hand; noCrit?: boolean } = {}): Outcome {
  let outcome = c.rollSpecial(t, id, { noDodge: opts.noDodge });
  if (opts.noCrit && outcome === 'crit') outcome = 'hit';
  const hand = opts.hand ?? 'main';
  if (!landed(outcome)) {
    if (opts.refund !== false) c.refund(D.refund);
    c.deal({ target: t, source: id, outcome, school: 'physical', amount: 0, white: false, hand });
    return outcome;
  }
  const amount = c.physicalDamage(t, id, base, outcome);
  // Shield Slam and Shield Bash strike with the shield: no Windfury Totem (WoWSims 933a712).
  const withShield = id === 'shieldSlam' || id === 'shieldBash';
  c.deal({ target: t, source: id, outcome, school: 'physical', amount, white: false, hand, weaponStrike: true, withShield });
  return outcome;
}

/** Other dummies near the player, for cleaves and shouts. */
const others = (c: Combat, t: Unit, yards = 8) => c.targets.filter((u) => u !== t && u.health > 0 && c.inRange(u, yards));

function spendSweeping(c: Combat): void {
  const ss = c.aura(c.player, 'sweepingStrikes');
  if (!ss) return;
  ss.stacks = (ss.stacks ?? 1) - 1;
  if (ss.stacks <= 0) c.removeAura(c.player, 'sweepingStrikes');
}

/**
 * Sweeping Strikes' normalized main-hand strike on the next nearby enemy, which Whirlwind and an Execute below 20% bring
 * instead of a copy: never missed, dodged or parried, it rolls a crit of its own (WoWSims 4269136, from logs).
 */
function sweepingStrike(c: Combat, from: Unit): void {
  const other = c.aura(c.player, 'sweepingStrikes') ? others(c, from)[0] : undefined;
  if (!other) return;
  const outcome: Outcome = c.random() * 100 < c.critChance('sweepingStrikesStrike') ? 'crit' : 'hit';
  const amount = c.physicalDamage(other, 'sweepingStrikesStrike', normalized(c), outcome);
  c.deal({ target: other, source: 'sweepingStrikesStrike', outcome, school: 'physical', amount, white: false, hand: 'main' });
  spendSweeping(c);
}
const executePhase = (c: Combat) => !!c.target && c.target.health / c.target.maxHealth <= D.execute.threshold;
const focused = (c: Combat) => T(c).focusedRage;
const shoutCost = (c: Combat, base: number) => Math.round(base * (1 - 0.05 * T(c).boomingVoice));
const talent = (key: keyof Talents, name: string) => ({
  requirements: (c: Combat) => (T(c)[key] ? null : `Requires the ${name} talent`),
  usable: (c: Combat) => T(c)[key] > 0,
  learned: (c: Combat) => T(c)[key] > 0,
});
const note = (c: Combat, text: string, kind: 'proc' | 'resource' = 'proc') => c.emit('note', { text, kind });

/** Weaponmaster (Sword)'s extra main-hand swing, which Weaponmaster itself does not hear (WoWSims). */
function weaponmasterSwing(c: Combat, u: Unit): void {
  const s = states.get(c)!;
  s.extraSwing = true;
  c.count('weaponmaster');
  note(c, 'Weaponmaster!');
  c.extraAttack(u);
  s.extraSwing = false;
}

/** Charge and Intercept: between 8 and 25 yards. */
function dashRange(c: Combat, t: Unit | null, min: number): string | null {
  if (!t) return UI.noTarget;
  return c.distance(t) < min * 0.9144 ? 'Target too close' : null;
}

// ------------------------------------------------------------- abilities
const abilities: Ability[] = [
  {
    id: 'attack', name: 'Attack', icon: 'melee', gcd: 0, target: 'enemy', range: 'melee',
    highlight: (c) => c.player.autoAttacking,
    description: () => 'Starts your auto attack. A warrior begins with no rage: auto attacks, Charge and Bloodrage are how a fight starts.',
    // Starting the auto attack is what the engine does after any attack.
    use: () => {},
  },
  // Stances: no GCD, a shared 1 s cooldown, rage above Tactical Mastery is lost.
  ...(['battle', 'defensive', 'berserker'] as Stance[]).map((s): Ability => ({
    id: STANCES[s].aura, name: STANCES[s].name, icon: STANCES[s].aura, gcd: 0, target: 'self',
    cooldown: D.stanceCooldown, cooldownGroup: 'stance',
    requirements: (c) => (stanceOf(c) === s ? 'You are already in that stance' : null),
    usable: (c) => stanceOf(c) !== s,
    highlight: (c) => stanceOf(c) === s,
    description: (c) => `${s === 'battle' ? 'Threat x0.8.' : s === 'defensive' ? 'Take 10% less damage, deal 10% less, threat x1.8.' : '+3% crit, take 10% more damage, threat x0.8.'} Changing stance keeps up to ${D.rage.tacticalMastery + 3 * T(c).improvedTacticalMastery} rage.`,
    use: (c) => enterStance(c, s),
  })),
  {
    id: 'heroicStrike', name: 'Heroic Strike', icon: 'heroicStrike', gcd: 0, target: 'enemy', range: 'melee', onNextSwing: true,
    animation: 'slash',
    cost: (c) => D.heroicStrike.cost - T(c).improvedHeroicStrike - focused(c),
    description: () => `Your next main-hand swing deals weapon damage plus ${D.heroicStrike.bonus}. Pressing it again does not cancel it. The rage is spent when it lands, and that swing gives no rage.`,
    use: (c, t) => {
      if (landed(strike(c, t!, 'heroicStrike', c.weaponDamage('main') + D.heroicStrike.bonus))) c.addThreat(D.heroicStrike.threat);
    },
  },
  {
    id: 'cleave', name: 'Cleave', icon: 'cleave', gcd: 0, target: 'enemy', range: 'melee', onNextSwing: true,
    animation: 'slash',
    cost: (c) => D.cleave.cost - focused(c),
    description: () => `Your next main-hand swing hits your target and one more nearby enemy for weapon damage plus ${D.cleave.bonus}.`,
    use: (c, t) => {
      // Its flat threat is split between the targets it lands on (Oct 21).
      const hits = [t!, ...others(c, t!).slice(0, D.cleave.targets - 1)].filter((u) => landed(strike(c, u, 'cleave', c.weaponDamage('main') + D.cleave.bonus, { refund: false })));
      if (hits.length) c.addThreat(D.cleave.threat);
    },
  },
  {
    id: 'bloodthirst', name: 'Bloodthirst', icon: 'bloodthirst', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'strike1',
    cost: () => D.bloodthirst.cost, cooldown: D.bloodthirst.cooldown, cooldownGroup: 'strike6',
    ...talent('bloodthirst', 'Bloodthirst'),
    description: (c) => `Deals ${D.bloodthirst.apRatio * 100}% of your attack power plus ${D.bloodthirst.bonus} (${Math.round(c.attackPower() * D.bloodthirst.apRatio + D.bloodthirst.bonus)}) and raises your attack speed by 10% for ${D.bloodthirst.duration} sec.`,
    use: (c, t) => {
      const b = D.bloodthirst;
      if (landed(strike(c, t!, 'bloodthirst', c.attackPower() * b.apRatio + b.bonus))) {
        c.applyAura(c.player, { id: 'bloodthirstHaste', name: 'Bloodthirst', icon: 'bloodthirst', duration: b.duration, haste: b.haste });
      }
    },
  },
  {
    id: 'mortalStrike', name: 'Mortal Strike', icon: 'mortalStrike', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'slash',
    cost: () => D.mortalStrike.cost, cooldown: D.mortalStrike.cooldown, cooldownGroup: 'strike6',
    ...talent('mortalStrike', 'Mortal Strike'),
    description: () => `${D.mortalStrike.percent * 100}% of normalized weapon damage plus ${D.mortalStrike.bonus}; reduces healing on the target by 50%.`,
    use: (c, t) => { strike(c, t!, 'mortalStrike', (normalized(c) + D.mortalStrike.bonus) * D.mortalStrike.percent); },
  },
  {
    id: 'whirlwind', name: 'Whirlwind', icon: 'whirlwind', gcd: D.gcd, target: 'enemy', range: 'melee', needsFacing: false,
    animation: 'slash',
    cost: () => D.whirlwind.cost, cooldown: (c) => D.whirlwind.cooldown - D.whirlwind.improvedCooldown * T(c).improvedWhirlwind,
    requirements: (c) => needsStance(c, 'berserker'),
    usable: (c) => stanceOf(c) === 'berserker',
    description: (c) => {
      const closest = Math.round(100 * D.whirlwind.improvedClosest * T(c).improvedWhirlwind);
      return `Strikes up to ${D.whirlwind.targets} nearby enemies with normalized weapon damage, with both weapons when dual wielding.${closest ? ` The closest enemy takes ${closest}% more.` : ''}`;
    },
    use: (c, t) => {
      const closest = 1 + D.whirlwind.improvedClosest * T(c).improvedWhirlwind;
      const hits = [t!, ...others(c, t!).slice(0, D.whirlwind.targets - 1)];
      // The main hand strikes every target, Sweeping Strikes brings its one strike from the first main-hand hit that
      // lands, then the off hand strikes (WoWSims 4269136).
      let first: Unit | null = null;
      for (const [i, u] of hits.entries()) {
        if (landed(strike(c, u, 'whirlwind', normalized(c) * (i === 0 ? closest : 1), { refund: false })) && !first) first = u;
      }
      if (first) sweepingStrike(c, first);
      if (c.stats.offHand) {
        for (const [i, u] of hits.entries()) strike(c, u, 'whirlwindOH', normalized(c, 'off') * (i === 0 ? closest : 1), { refund: false, hand: 'off' });
      }
    },
  },
  {
    id: 'slam', name: 'Slam', icon: 'slam', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'slash',
    cost: () => D.slam.cost,
    cooldown: (c) => D.slam.cooldown - D.slam.improvedCooldown * T(c).improvedSlam,
    castTime: (c) => D.slam.cast - 0.25 * T(c).improvedSlam,
    // Base Slam interrupts the swing timer (Blizzard); Improved Slam removes that.
    resetsSwing: true,
    description: (c) => `A ${(D.slam.cast - 0.25 * T(c).improvedSlam).toFixed(1)} sec cast: weapon damage plus ${D.slam.bonus}. Restarts your main-hand swing. Moving interrupts it.`,
    use: (c, t) => {
      if (landed(strike(c, t!, 'slam', c.weaponDamage('main') + D.slam.bonus))) c.addThreat(D.slam.threat);
    },
  },
  {
    id: 'execute', name: 'Execute', icon: 'execute', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'slash',
    cost: (c) => D.execute.cost - [0, 3, 5][T(c).improvedExecute],
    requirements: (c) => needsStance(c, 'battle', 'berserker') ?? (executePhase(c) ? null : 'The target must be below 20% health'),
    usable: (c) => executePhase(c) && stanceOf(c) !== 'defensive',
    highlight: executePhase,
    description: () => `Deals ${D.execute.base} damage plus ${D.execute.perRage} per extra rage; uses all your rage, but a miss, dodge or parry keeps the extra. Only below 20% health.`,
    use: (c, t) => {
      const extra = c.player.resource;
      // Execute's cast makes an attack of its own before the damage: it always lands and deals no damage, so every cast
      // rolls Windfury Totem and Weaponmaster (Sword), and the damage rolls both again, the totem once its 0.1 sec have
      // passed (WoWSims 0bc8bf0, EV-0272). Nothing else hears that attack. Its Weaponmaster roll leaves the yard's 0.2 sec
      // between procs (its once-a-Whirlwind rule) alone: WoWSims has no such wait, and the damage rolls on its own.
      c.rollWindfuryTotem(t!);
      const wm = T(c).weaponmaster;
      if (wm && c.stats.mainHand.type === 'sword' && roll(c, wm)) weaponmasterSwing(c, t!);
      // A miss, dodge or parry costs the base rage alone: the extra rage stays, and none of the base comes back (WoWSims).
      if (landed(strike(c, t!, 'execute', D.execute.base + D.execute.perRage * extra, { refund: false }))) {
        c.player.resource = Math.max(0, c.player.resource - extra);
      }
    },
  },
  {
    id: 'overpower', name: 'Overpower', icon: 'overpower', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'stab',
    cost: () => D.overpower.cost, cooldown: D.overpower.cooldown, cooldownGroup: 'overpowerRevenge',
    requirements: (c) => needsStance(c, 'battle') ?? (c.aura(c.player, 'overpowerReady') ? null : 'Only after the target dodges'),
    usable: (c) => stanceOf(c) === 'battle' && !!c.aura(c.player, 'overpowerReady'),
    highlight: (c) => !!c.aura(c.player, 'overpowerReady'),
    description: () => `Usable for ${D.overpower.window} sec after the target dodges. Normalized weapon damage plus ${D.overpower.bonus}; cannot be dodged, parried or blocked.`,
    use: (c, t) => {
      c.removeAura(c.player, 'overpowerReady');
      c.count('overpowerUsed');
      strike(c, t!, 'overpower', normalized(c) + D.overpower.bonus, { noDodge: true });
    },
  },
  {
    id: 'revenge', name: 'Revenge', icon: 'revenge', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'strike2',
    cost: (c) => D.revenge.cost - focused(c), cooldown: D.revenge.cooldown, cooldownGroup: 'overpowerRevenge',
    requirements: (c) => needsStance(c, 'defensive') ?? (c.aura(c.player, 'revengeReady') ? null : 'Only after you block, dodge or parry'),
    usable: (c) => stanceOf(c) === 'defensive' && !!c.aura(c.player, 'revengeReady'),
    highlight: (c) => !!c.aura(c.player, 'revengeReady'),
    description: (c) => `Usable for ${D.revenge.window} sec after you block, dodge or parry. Deals ${Math.round(D.revenge.min * (1 + 0.2 * T(c).improvedRevenge))}-${Math.round(D.revenge.max * (1 + 0.2 * T(c).improvedRevenge))} plus ${D.revenge.ap * 100}% of attack power and a lot of threat.`,
    use: (c, t) => {
      c.removeAura(c.player, 'revengeReady');
      c.count('revengeUsed');
      const r = D.revenge;
      const base = (r.min + c.random() * (r.max - r.min) + r.ap * c.attackPower()) * (1 + 0.2 * T(c).improvedRevenge);
      strike(c, t!, 'revenge', base);
    },
  },
  {
    id: 'shieldSlam', name: 'Shield Slam', icon: 'shieldSlam', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'hook',
    cost: (c) => D.shieldSlam.cost - focused(c), cooldown: D.shieldSlam.cooldown, cooldownGroup: 'strike6',
    requirements: (c) => talent('shieldSlam', 'Shield Slam').requirements(c) ?? needsShield(c),
    usable: (c) => T(c).shieldSlam > 0 && hasShield(c),
    learned: (c) => T(c).shieldSlam > 0,
    description: (c) => `Slams the target with your shield for ${D.shieldSlam.min}-${D.shieldSlam.max} plus twice your block value (${2 * (c.stats.tank?.blockValue ?? 0)}).`,
    use: (c, t) => {
      const s = D.shieldSlam;
      // Twice the block value (WoWSims, from logs).
      const base = s.min + c.random() * (s.max - s.min) + 2 * (c.stats.tank?.blockValue ?? 0);
      if (landed(strike(c, t!, 'shieldSlam', base))) c.addThreat(s.threat);
    },
  },
  {
    id: 'shieldBlock', name: 'Shield Block', icon: 'shieldBlock', gcd: 0, target: 'self',
    cost: () => D.shieldBlock.cost, cooldown: D.shieldBlock.cooldown,
    requirements: (c) => needsStance(c, 'defensive') ?? needsShield(c),
    usable: (c) => stanceOf(c) === 'defensive' && hasShield(c),
    description: () => `+${D.shieldBlock.block}% block chance for ${D.shieldBlock.duration} sec or ${D.shieldBlock.charges} blocks. Each block opens Revenge.`,
    use: (c) => {
      const sb = D.shieldBlock;
      c.mod.block = sb.block;
      c.applyAura(c.player, {
        id: 'shieldBlock', name: 'Shield Block', icon: 'shieldBlock', duration: sb.duration, stacks: sb.charges,
        onRemove: (cc) => { cc.mod.block = 0; },
      });
    },
  },
  {
    id: 'sunderArmor', name: 'Sunder Armor', icon: 'sunderArmor', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'strike2',
    cost: (c) => D.sunderArmor.cost - T(c).improvedSunderArmor - focused(c),
    description: () => `Reduces the target's armor by ${D.sunderArmor.armor} per stack, up to ${D.sunderArmor.stacks}, for ${D.sunderArmor.duration} sec. Cannot crit. A rogue's Expose Armor takes it off.`,
    use: (c, t) => {
      const u = t!;
      const outcome = c.rollSpecial(u, 'sunderArmor');
      if (!landed(outcome)) {
        c.refund(D.refund);
        c.deal({ target: u, source: 'sunderArmor', outcome, school: 'physical', amount: 0, white: false });
        return;
      }
      const s = D.sunderArmor;
      const stacks = Math.min(s.stacks, (c.aura(u, 'sunderArmor')?.stacks ?? 0) + 1);
      c.applyAura(u, { id: 'sunderArmor', name: 'Sunder Armor', icon: 'sunderArmor', duration: s.duration, stacks, armor: s.armor * stacks, armorSlot: 'major' });
      c.addThreat(s.threat + s.threatAp * c.attackPower());
      c.rollWindfuryTotem(u);
    },
  },
  {
    id: 'thunderClap', name: 'Thunder Clap', icon: 'thunderClap', gcd: D.gcd, target: 'enemy', range: 8, needsFacing: false,
    animation: 'block',
    cost: (c) => D.thunderClap.cost - 2 * T(c).improvedThunderClap - focused(c), cooldown: D.thunderClap.cooldown,
    requirements: (c) => needsStance(c, 'battle', 'defensive'),
    usable: (c) => stanceOf(c) !== 'berserker',
    description: (c) => `Deals ${D.thunderClap.damage} damage plus ${D.thunderClap.apRatio * 100}% of your attack power (${Math.round(D.thunderClap.damage + D.thunderClap.apRatio * c.attackPower())}) to up to ${D.thunderClap.targets} nearby enemies and slows their attacks by ${D.thunderClap.slow * 100}% for ${D.thunderClap.duration} sec.`,
    use: (c, t) => {
      const tc = D.thunderClap;
      for (const u of [t!, ...others(c, t!).slice(0, tc.targets - 1)]) {
        const outcome = c.rollSpell(c.critChance('thunderClap'));
        const amount = outcome === 'resist' ? 0 : Math.round((tc.damage + tc.apRatio * c.attackPower()) * c.auraProduct('damageDone') * (outcome === 'crit' ? c.rules.spellCritMultiplier : 1));
        c.deal({ target: u, source: 'thunderClap', outcome, school: 'physical', amount, white: false });
        if (outcome !== 'resist') c.applyAura(u, { id: 'thunderClap', name: 'Thunder Clap', icon: 'thunderClap', duration: tc.duration, attackSlow: tc.slow });
      }
    },
  },
  {
    id: 'demoralizingShout', name: 'Demoralizing Shout', icon: 'demoralizingShout', gcd: D.gcd, target: 'self',
    animation: 'cast',
    cost: (c) => shoutCost(c, D.demoralizingShout.cost),
    description: () => `Lowers the attack power of nearby enemies by ${D.demoralizingShout.apReduction} for ${D.demoralizingShout.duration} sec: the dummy hits you softer.`,
    use: (c) => {
      const d = D.demoralizingShout;
      for (const u of c.targets.filter((x) => x.health > 0 && c.inRange(x, 10))) {
        c.applyAura(u, { id: 'demoralizingShout', name: 'Demoralizing Shout', icon: 'demoralizingShout', duration: d.duration, apReduction: d.apReduction });
        c.addThreat(d.threat);
      }
    },
  },
  {
    id: 'battleShout', name: 'Battle Shout', icon: 'battleShout', gcd: D.gcd, target: 'self',
    animation: 'cast',
    cost: (c) => shoutCost(c, D.battleShout.cost),
    description: () => `+${D.battleShout.ap} attack power for ${D.battleShout.duration / 60} min.`,
    use: (c) => {
      c.applyAura(c.player, { id: 'battleShout', name: 'Battle Shout', icon: 'battleShout', duration: D.battleShout.duration, attackPower: D.battleShout.ap });
      c.addThreat(D.battleShout.threat);
    },
  },
  {
    id: 'recklessSwings', name: 'Reckless Swings', icon: 'cdn:ability_warrior_bloodfrenzy', gcd: D.recklessSwings.gcd, target: 'self',
    cooldown: D.recklessSwings.cooldown,
    ...talent('recklessSwings', 'Reckless Swings'),
    description: () => `Costs ${D.recklessSwings.health} health. Your next ${D.recklessSwings.charges} white swings generate ${D.recklessSwings.rage} additional rage. Lasts ${D.recklessSwings.duration} sec.`,
    use: (c) => {
      if (!c.playerHealthLocked) c.player.health = Math.max(1, c.player.health - D.recklessSwings.health);
      c.applyAura(c.player, { id: 'recklessSwings', name: 'Reckless Swings', icon: 'cdn:ability_warrior_bloodfrenzy', duration: D.recklessSwings.duration, stacks: D.recklessSwings.charges });
    },
  },
  {
    id: 'bloodrage', name: 'Bloodrage', icon: 'bloodrage', gcd: 0, target: 'self',
    cooldown: D.bloodrage.cooldown,
    description: (c) => `Gain ${Math.round(D.bloodrage.now * (1 + 0.25 * T(c).improvedBloodrage))} rage now and ${Math.round(D.bloodrage.overTime * (1 + 0.25 * T(c).improvedBloodrage))} over ${D.bloodrage.duration} sec, at the cost of some health. Before a pull its rage does not decay while it lasts, and you can still Charge.`,
    use: (c) => {
      const mult = 1 + 0.25 * T(c).improvedBloodrage;
      gainRage(c, D.bloodrage.now * mult, 'unscaled');
      c.count('bloodrageRage', D.bloodrage.now * mult);
      if (!c.playerHealthLocked) c.player.health = Math.max(1, c.player.health - 338);
      c.applyAura(c.player, {
        // Forever (players' report): Bloodrage before a pull does not put you in combat, so Bloodrage -> Battle Shout ->
        // Charge works, and its rage is not lost to out-of-combat decay while it ticks.
        id: 'bloodrage', name: 'Bloodrage', icon: 'bloodrage', duration: D.bloodrage.duration, period: 1, pauseDecay: true,
        onTick: (cc) => { gainRage(cc, (D.bloodrage.overTime / D.bloodrage.duration) * mult); },
      });
    },
  },
  {
    id: 'berserkerRage', name: 'Berserker Rage', icon: 'berserkerRage', gcd: D.gcd, target: 'self',
    cooldown: D.berserkerRage.cooldown,
    requirements: (c) => needsStance(c, 'berserker'),
    usable: (c) => stanceOf(c) === 'berserker',
    waitsOnBar: true,
    description: (c) => `Immune to fear for ${D.berserkerRage.duration} sec and gain extra rage when hit.${T(c).improvedBerserkerRage ? ` Gain ${5 * T(c).improvedBerserkerRage} rage now.` : ''}`,
    use: (c) => {
      if (T(c).improvedBerserkerRage) gainRage(c, 5 * T(c).improvedBerserkerRage);
      c.applyAura(c.player, { id: 'berserkerRage', name: 'Berserker Rage', icon: 'berserkerRage', duration: D.berserkerRage.duration });
    },
  },
  {
    id: 'recklessness', name: 'Recklessness', icon: 'recklessness', gcd: D.gcd, target: 'self',
    cooldown: D.recklessness.cooldown,
    requirements: (c) => needsStance(c, 'berserker'),
    usable: (c) => stanceOf(c) === 'berserker',
    description: () => `+${D.recklessness.crit}% crit for ${D.recklessness.duration} sec; you take 20% more damage.`,
    use: (c) => {
      const r = D.recklessness;
      c.applyAura(c.player, { id: 'recklessness', name: 'Recklessness', icon: 'recklessness', duration: r.duration, crit: r.crit, damageTaken: r.damageTaken });
    },
  },
  {
    id: 'deathWish', name: 'Death Wish', icon: 'deathWish', gcd: D.gcd, target: 'self',
    cost: () => D.deathWish.cost, cooldown: D.deathWish.cooldown,
    ...talent('deathWish', 'Death Wish'),
    description: () => `+20% physical damage for ${D.deathWish.duration} sec; you take 5% more damage.`,
    use: (c) => {
      const d = D.deathWish;
      c.applyAura(c.player, { id: 'deathWish', name: 'Death Wish', icon: 'deathWish', duration: d.duration, damageDone: d.damage, damageTaken: d.damageTaken });
    },
  },
  {
    id: 'sweepingStrikes', name: 'Sweeping Strikes', icon: 'sweepingStrikes', gcd: 0, target: 'self',
    cost: () => D.sweepingStrikes.cost, cooldown: D.sweepingStrikes.cooldown,
    requirements: (c) => talent('sweepingStrikes', 'Sweeping Strikes').requirements(c) ?? needsStance(c, 'battle'),
    usable: (c) => T(c).sweepingStrikes > 0 && stanceOf(c) === 'battle',
    learned: (c) => T(c).sweepingStrikes > 0,
    description: () => `Your next ${D.sweepingStrikes.charges} melee attacks also hit a second nearby enemy.`,
    use: (c) => {
      const s = D.sweepingStrikes;
      c.applyAura(c.player, { id: 'sweepingStrikes', name: 'Sweeping Strikes', icon: 'sweepingStrikes', duration: s.duration, stacks: s.charges });
    },
  },
  {
    id: 'rend', name: 'Rend', icon: 'rend', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'strike2',
    cost: () => D.rend.cost,
    requirements: (c) => needsStance(c, 'battle', 'defensive'),
    usable: (c) => stanceOf(c) !== 'berserker',
    waitsOnBar: true,
    description: (c) => `Wounds the target: ${D.rend.ticks} ticks of ${Math.round(D.rend.tick * (1 + [0, 0.12, 0.23, 0.35][T(c).improvedRend]))} every ${D.rend.period} sec. Ticks can crit; ignores armor.`,
    use: (c, t) => {
      const u = t!;
      const outcome = c.rollSpecial(u, 'rend');
      if (!landed(outcome)) {
        c.refund(D.refund);
        c.deal({ target: u, source: 'rend', outcome, school: 'physical', amount: 0, white: false });
        return;
      }
      c.rollWindfuryTotem(u);
      const tick = D.rend.tick * (1 + [0, 0.12, 0.23, 0.35][T(c).improvedRend]);
      c.applyAura(u, {
        id: 'rend', name: 'Rend', icon: 'rend', duration: D.rend.ticks * D.rend.period, period: D.rend.period,
        onTick: (cc) => {
          const crit = cc.rollTickCrit(cc.critChance('rend'));
          const amount = Math.round(tick * cc.auraProduct('damageDone') * (crit ? cc.rules.critMultiplier : 1));
          cc.deal({ target: u, source: 'rend', outcome: crit ? 'crit' : 'hit', school: 'physical', amount, white: false, periodic: true });
        },
      });
    },
  },
  {
    id: 'hamstring', name: 'Hamstring', icon: 'hamstring', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'strike2',
    cost: () => D.hamstring.cost,
    requirements: (c) => needsStance(c, 'battle', 'berserker'),
    usable: (c) => stanceOf(c) !== 'defensive',
    description: () => `Deals ${D.hamstring.damage} damage and slows the target's movement.`,
    use: (c, t) => { strike(c, t!, 'hamstring', D.hamstring.damage); },
  },
  {
    id: 'pummel', name: 'Pummel', icon: 'pummel', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'jab',
    cost: () => D.pummel.cost, cooldown: D.pummel.cooldown, cooldownGroup: 'interrupt',
    requirements: (c) => needsStance(c, 'berserker'),
    usable: (c) => stanceOf(c) === 'berserker',
    description: () => `Deals ${D.pummel.damage} damage and interrupts spellcasting.`,
    use: (c, t) => { strike(c, t!, 'pummel', D.pummel.damage); },
  },
  {
    id: 'shieldBash', name: 'Shield Bash', icon: 'shieldBash', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'hook',
    cost: () => D.shieldBash.cost, cooldown: D.shieldBash.cooldown, cooldownGroup: 'interrupt',
    requirements: (c) => needsStance(c, 'battle', 'defensive') ?? needsShield(c),
    usable: (c) => stanceOf(c) !== 'berserker' && hasShield(c),
    description: () => `Deals ${D.shieldBash.damage} damage and interrupts spellcasting.`,
    use: (c, t) => { strike(c, t!, 'shieldBash', D.shieldBash.damage); },
  },
  {
    id: 'shieldWall', name: 'Shield Wall', icon: 'shieldWall', gcd: D.gcd, target: 'self',
    cooldown: (c) => D.shieldWall.cooldown - 330 * T(c).improvedShieldWall,
    requirements: (c) => needsStance(c, 'defensive') ?? needsShield(c),
    usable: (c) => stanceOf(c) === 'defensive' && hasShield(c),
    description: () => `Take 60% less damage for ${D.shieldWall.duration} sec.`,
    use: (c) => { c.applyAura(c.player, { id: 'shieldWall', name: 'Shield Wall', icon: 'shieldWall', duration: D.shieldWall.duration, damageTaken: D.shieldWall.damageTaken }); },
  },
  {
    id: 'lastStand', name: 'Last Stand', icon: 'lastStand', gcd: 0, target: 'self',
    cooldown: D.lastStand.cooldown,
    ...talent('lastStand', 'Last Stand'),
    description: () => `+30% maximum health for ${D.lastStand.duration} sec; it is lost when the effect ends.`,
    use: (c) => {
      const p = c.player;
      const extra = Math.round(p.maxHealth * D.lastStand.health);
      p.maxHealth += extra;
      p.health += extra;
      c.applyAura(p, {
        id: 'lastStand', name: 'Last Stand', icon: 'lastStand', duration: D.lastStand.duration,
        // The fade takes the added health away again, down to 1 at the lowest (WoWSims 0bc8bf0, EV-0235).
        onRemove: (cc) => { cc.player.maxHealth -= extra; cc.player.health -= Math.max(0, Math.min(extra, cc.player.health - 1)); },
      });
    },
  },
  {
    id: 'concussionBlow', name: 'Concussion Blow', icon: 'concussionBlow', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'cross',
    cost: () => D.concussionBlow.cost, cooldown: D.concussionBlow.cooldown,
    ...talent('concussionBlow', 'Concussion Blow'),
    description: () => `Stuns the target for ${D.concussionBlow.duration} sec. Most bosses are immune.`,
    use: (c, t) => { c.applyAura(t!, { id: 'concussionBlow', name: 'Concussion Blow', icon: 'concussionBlow', duration: D.concussionBlow.duration }); },
  },
  {
    id: 'charge', name: 'Charge', icon: 'charge', gcd: 0, target: 'enemy', range: D.charge.maxRange, needsFacing: false,
    cooldown: D.charge.cooldown,
    requirements: (c, t) => (c.player.inCombat ? UI.cantInCombat : null)
      ?? (T(c).vanguard ? needsStance(c, 'battle', 'defensive') : needsStance(c, 'battle')) ?? dashRange(c, t, D.charge.minRange),
    usable: (c) => !c.player.inCombat,
    description: (c) => `Charge an enemy from ${D.charge.minRange} to ${D.charge.maxRange} yards away, stunning it briefly. Generates ${D.charge.rage + 3 * T(c).improvedCharge} rage. Out of combat only.`,
    use: (c, t) => {
      gainRage(c, D.charge.rage + 3 * T(c).improvedCharge);
      c.emit('dash', t!);
      c.applyAura(t!, { id: 'charge', name: 'Charge', icon: 'charge', duration: 1 });
    },
  },
  {
    id: 'intercept', name: 'Intercept', icon: 'intercept', gcd: 0, target: 'enemy', range: D.intercept.maxRange, needsFacing: false,
    cost: () => D.intercept.cost, cooldown: (c) => D.intercept.cooldown - 5 * T(c).improvedIntercept,
    requirements: (c, t) => needsStance(c, 'berserker') ?? dashRange(c, t, D.intercept.minRange),
    usable: (c) => stanceOf(c) === 'berserker',
    description: () => `Charge an enemy from ${D.intercept.minRange} to ${D.intercept.maxRange} yards away, stunning it for 3 sec for ${D.intercept.damage} damage. A boss is immune to the stun and takes none of it.`,
    use: (c, t) => {
      const u = t!;
      c.emit('dash', u);
      // The damage sits on the stun, a spell hit with no weapon procs; a target at raid boss level (63) is immune to both
      // (WoWSims 933a712).
      if (u.level >= 63) return;
      const outcome = c.rollSpell(c.critChance('intercept'));
      const amount = outcome === 'resist' ? 0 : Math.round(D.intercept.damage * c.auraProduct('damageDone') * (outcome === 'crit' ? c.rules.spellCritMultiplier : 1));
      c.deal({ target: u, source: 'intercept', outcome, school: 'physical', amount, white: false });
      if (outcome !== 'resist') c.applyAura(u, { id: 'intercept', name: 'Intercept', icon: 'intercept', duration: 3 });
    },
  },
  {
    id: 'spearingStrike', name: 'Spearing Strike', icon: 'spearingStrike', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'stab',
    cost: () => D.spearingStrike.cost, cooldown: D.spearingStrike.cooldown,
    requirements: (c) => talent('spearingStrike', 'Spearing Strike').requirements(c) ?? needsStance(c, 'battle'),
    usable: (c) => T(c).spearingStrike > 0 && stanceOf(c) === 'battle',
    learned: (c) => T(c).spearingStrike > 0,
    description: () => `${D.spearingStrike.percent * 100}% normalized weapon damage, double against Giants, Dragonkin and mounted enemies. Generates ${D.spearingStrike.rage} rage.`,
    use: (c, t) => {
      strike(c, t!, 'spearingStrike', normalized(c) * D.spearingStrike.percent * (giantOrDragonkin(c) ? D.spearingStrike.versus : 1), { refund: false });
      gainRage(c, D.spearingStrike.rage);
      c.count('spearingRage', D.spearingStrike.rage);
    },
  },
];

// ----------------------------------------------------------------- setup
const weaponOf = (c: Combat, hand: Hand): Weapon | null => (hand === 'main' ? c.stats.mainHand : c.stats.offHand);
const ABILITY_SOURCES = ['heroicStrike', 'cleave', 'bloodthirst', 'mortalStrike', 'whirlwind', 'whirlwindOH', 'slam', 'execute',
  'overpower', 'revenge', 'shieldSlam', 'hamstring', 'pummel', 'shieldBash', 'intercept', 'spearingStrike'];

function prepare(c: Combat): void {
  const t = T(c);
  const p = c.player;
  states.set(c, { lastWeaponmaster: -Infinity, lastCleaveRoll: -Infinity, lastCleaveCharge: -Infinity, extraSwing: false });
  p.maxResource = D.maxRage;
  p.regenPerSecond = 0;
  p.decayPerSecond = D.decayOutOfCombat * (t.angerManagement ? 0.7 : 1);

  c.mod.crit = t.cruelty;
  c.mod.hitOff = [0, 4, 7, 10][t.furiousPrecision];
  c.mod.offHand = 1 + 0.05 * t.dualWieldSpecialization;
  const impale = c.rules.critMultiplier + 0.1 * t.impale;
  for (const id of ABILITY_SOURCES) c.mod.critMultiplierFor[id] = impale;
  c.mod.critFor.overpower = 25 * t.improvedOverpower;
  if (c.stats.mainHand.twoHand) c.mod.physicalDamage *= 1 + 0.02 * t.twoHandedWeaponSpecialization;
  if (hasShield(c)) c.mod.physicalDamage *= 1 + 0.02 * t.bastion;
  // Thunder Clap's threat is its damage (WoWSims EV-0220: 1.014 measured) and Whirlwind's has no multiplier of its own
  // in WoWSims 933a712.
  c.mod.threatFor = { execute: 1.25, hamstring: 1.25, overpower: 0.75, revenge: 2.25, shieldBash: 1.5 };

  // Weaponmaster, per weapon in each hand.
  const wm = t.weaponmaster;
  for (const hand of ['main', 'off'] as Hand[]) {
    const w = weaponOf(c, hand);
    if (!w || !wm) continue;
    const sources = hand === 'main' ? ['melee_mh', ...ABILITY_SOURCES] : ['melee_oh', 'whirlwindOH'];
    for (const s of sources) {
      if (w.type === 'axe' || w.type === 'polearm') c.mod.critFor[s] = (c.mod.critFor[s] ?? 0) + wm;
      if (w.type === 'mace') c.mod.armorIgnoreFor[s] = 0.03 * wm;
    }
  }

  enterStance(c, build(c).stance, false);
  c.trackedAuras.push('flurry', 'shieldBlock', 'battleShout');
  c.trackedTargetAuras.push('sunderArmor', 'rend', 'thunderClap', 'demoralizingShout');
  c.registerSource('deepWounds', 'Deep Wounds', 'deepWounds');
  c.registerSource('whirlwindOH', 'Whirlwind (off hand)', 'whirlwind');
  c.registerSource('sweepingStrikesCopy', 'Sweeping Strikes', 'sweepingStrikes');
  c.registerSource('sweepingStrikesStrike', 'Sweeping Strikes (strike)', 'sweepingStrikes');

  // Anger Management: 1 rage every 3 sec in combat.
  if (t.angerManagement) {
    c.applyAura(p, {
      id: 'angerManagement', name: 'Anger Management', icon: 'angerManagement', duration: Infinity, period: 3, hidden: true,
      onTick: (cc) => { if (cc.player.inCombat) gainRage(cc, 1); },
    });
  }

  // Landed white swings: normalized rage, Unbridled Wrath, Weaponmaster swords, Bloodthrill. Windfury Totem's strike
  // counts as a main-hand swing for rage and Unbridled Wrath (WoWSims 161a620). Heroic Strike and each target a Cleave
  // hits roll Unbridled Wrath too, and no other ability does (WoWSims c5b3805, from logs). Its rage makes 5 threat a
  // rage that no stance scales (WoWSims 4269136, from logs).
  c.onHit.push((hit: Hit) => {
    const hand = hit.hand ?? 'main';
    const swingHit = hit.white || hit.source === 'windfuryTotem';
    if (swingHit) c.addResource(swingRage(c, hand, hit.outcome === 'crit'));
    if ((swingHit || hit.source === 'heroicStrike' || hit.source === 'cleave') && t.unbridledWrath && roll(c, 12 * t.unbridledWrath)) {
      gainRage(c, 1, 'unscaled');
      c.count('unbridledWrath');
    }
    const w = weaponOf(c, hand);
    const s = states.get(c)!;
    // Shield Slam and Shield Bash cannot trigger it (Oct 15 fix) and Sweeping Strikes' hits never do. Every landed
    // Whirlwind strike rolls it, either hand and every target, for one extra attack a cast at most (the 0.2 sec
    // between procs sees to that); Cleave rolls once a cast, on its first landed hit (WoWSims 4269136, from logs).
    const cleave = hit.source === 'cleave';
    const rolled = cleave && s.lastCleaveRoll === c.t;
    if (cleave) s.lastCleaveRoll = c.t;
    if (!s.extraSwing && wm && w?.type === 'sword' && hit.source !== 'shieldSlam' && hit.source !== 'shieldBash'
      && !rolled && c.t - s.lastWeaponmaster >= D.weaponmasterIcd && roll(c, wm)) {
      s.lastWeaponmaster = c.t;
      weaponmasterSwing(c, hit.target);
    }
    // Bloodthrill: only main-hand white swings and the queued Heroic Strike or Cleave (Forever logs, Oct 21).
    const swing = (hit.white && hand === 'main') || hit.source === 'heroicStrike' || hit.source === 'cleave';
    if (t.bloodthrill && swing && c.aura(hit.target, 'rend') && roll(c, D.bloodthrill.chance * t.bloodthrill)) {
      c.applyAura(c.player, { id: 'overpowerReady', name: 'Overpower', icon: 'overpower', duration: D.bloodthrill.window });
      c.count('overpowerWindows');
      note(c, 'Bloodthrill: Overpower');
    }
  });

  // Deep Wounds: a melee crit bleeds for a share of the average damage of the weapon that crit (no AP, cannot crit);
  // Thunder Clap's crit, on the magic table, starts none (WoWSims 161a620).
  const deepWounds = (hit: Hit) => {
    if (hit.outcome !== 'crit' || !t.deepWounds || hit.source === 'thunderClap') return;
    const w = hit.hand === 'off' && c.stats.offHand ? c.stats.offHand : c.stats.mainHand;
    const old = c.aura(hit.target, 'deepWounds');
    const unpaid = old ? (old.value ?? 0) * ((old.end - c.t) / old.duration) : 0;
    const total = 0.2 * t.deepWounds * ((w.min + w.max) / 2) + unpaid;
    const dw = D.deepWounds;
    const target = hit.target;
    c.applyAura(target, {
      id: 'deepWounds', name: 'Deep Wounds', icon: 'deepWounds', duration: dw.ticks * dw.period, period: dw.period, value: total,
      onTick: (cc) => cc.deal({ target, source: 'deepWounds', outcome: 'hit', school: 'physical', amount: Math.round(total / dw.ticks), white: false, periodic: true }),
    });
  };

  c.afterDamage.push((hit: Hit) => {
    if (hit.periodic || hit.school !== 'physical' || hit.source === 'deepWounds' || hit.source === 'sweepingStrikesCopy') return;
    // Sweeping Strikes' normalized strike starts Deep Wounds with a crit, and nothing else: no Flurry (WoWSims 4269136).
    if (hit.source === 'sweepingStrikesStrike') {
      deepWounds(hit);
      return;
    }
    // Overpower opens for 5 sec after the target dodges.
    if (hit.outcome === 'dodge') {
      c.applyAura(c.player, { id: 'overpowerReady', name: 'Overpower', icon: 'overpower', duration: D.overpower.window });
      c.count('overpowerWindows');
    }
    // Cleave spends a Flurry or Reckless Swings charge once a cast, however many targets it hits (WoWSims 161a620).
    const s = states.get(c)!;
    const firstCleave = hit.source === 'cleave' && s.lastCleaveCharge !== c.t;
    if (firstCleave) s.lastCleaveCharge = c.t;
    const swingLike = hit.white || hit.source === 'heroicStrike' || firstCleave;
    // Reckless Swings: a landed white swing, Heroic Strike or Cleave adds rage and spends a charge (161a620, from logs).
    const rs = c.aura(c.player, 'recklessSwings');
    if (rs && (swingLike || hit.source === 'windfuryTotem') && hit.amount > 0) {
      gainRage(c, D.recklessSwings.rage);
      c.count('recklessSwingsRage', D.recklessSwings.rage);
      rs.stacks = (rs.stacks ?? 1) - 1;
      if (rs.stacks <= 0) c.removeAura(c.player, 'recklessSwings');
    }
    // Flurry: each white swing, Heroic Strike or Cleave cast spends a charge whatever the outcome; a melee crit refreshes
    // it (Thunder Clap is a ranged hit and does not).
    const fl = c.aura(c.player, 'flurry');
    if (fl && swingLike) {
      fl.stacks = (fl.stacks ?? 1) - 1;
      if (fl.stacks <= 0) c.removeAura(c.player, 'flurry');
    }
    if (hit.outcome === 'crit' && t.flurry && hit.source !== 'thunderClap') {
      c.applyAura(c.player, { id: 'flurry', name: 'Flurry', icon: 'flurry', duration: 15, stacks: D.flurryCharges, haste: 0.1 * t.flurry });
    }
    deepWounds(hit);
    // Sweeping Strikes (WoWSims 4269136, from logs): a hit with damage on any target brings a hit on the next nearby
    // enemy and spends a charge. The copy is the hit before armor with your damage bonuses applied once more, Two-Handed
    // Weapon Specialization only once, through the second target's armor; it never misses or crits. An Execute below
    // 20% brings the normalized strike instead; Whirlwind brings its strike from its own cast, and Thunder Clap none.
    if (c.aura(c.player, 'sweepingStrikes') && hit.amount > 0 && hit.source !== 'thunderClap' && hit.source !== 'whirlwind' && hit.source !== 'whirlwindOH') {
      if (hit.source === 'execute' && hit.target.health / hit.target.maxHealth <= D.execute.threshold) sweepingStrike(c, hit.target);
      else {
        const other = others(c, hit.target)[0];
        if (other) {
          const ignore = 1 - (1 - c.mod.armorIgnore) * (1 - (c.mod.armorIgnoreFor[hit.source] ?? 0));
          const twoHand = c.stats.mainHand.twoHand ? 1 + 0.02 * t.twoHandedWeaponSpecialization : 1;
          const before = hit.amount / (1 - c.armorReduction(hit.target, ignore));
          const amount = Math.max(1, Math.round(before * (c.mod.physicalDamage / twoHand) * c.auraProduct('damageDone') * (1 - c.armorReduction(other, c.mod.armorIgnore))));
          c.deal({ target: other, source: 'sweepingStrikesCopy', outcome: 'hit', school: 'physical', amount, white: false });
          spendSweeping(c);
        }
      }
    }
  });

  // The attacking dummy: rage from damage taken, Revenge, Shield Block charges, procs.
  c.onIncoming.push((i: Incoming) => {
    // Unmitigated damage: crits and crushing blows give more, blocks and armor do not lower it; avoided hits give none.
    if (i.raw > 0) {
      const rage = incomingRage(i.raw);
      c.addResource(rage);
      c.count('incomingRage', rage);
      if (c.aura(c.player, 'berserkerRage')) c.addResource(D.berserkerRage.ragePerHit);
      const crit = i.outcome === 'crit';
      if (t.enrage && (crit || roll(c, D.enrage.chance))) {
        const damageDone = 1 + ((crit ? D.enrage.crit : D.enrage.hit) * t.enrage) / 100;
        const had = c.aura(c.player, 'enrage');
        if (!had || (had.damageDone ?? 1) <= damageDone || had.end - c.t < D.enrage.critHolds) {
          c.applyAura(c.player, { id: 'enrage', name: 'Enrage', icon: 'enrage', duration: D.enrage.duration, damageDone });
        }
      }
    }
    if (i.outcome === 'block' || i.outcome === 'dodge' || i.outcome === 'parry') {
      c.applyAura(c.player, { id: 'revengeReady', name: 'Revenge', icon: 'revenge', duration: D.revenge.window });
      c.count('revengeWindows');
    }
    if (i.outcome === 'block') {
      const sb = c.aura(c.player, 'shieldBlock');
      if (sb) {
        sb.stacks = (sb.stacks ?? 1) - 1;
        if (sb.stacks <= 0) c.removeAura(c.player, 'shieldBlock');
      }
      if (t.shieldSpecialization && roll(c, 20 * t.shieldSpecialization)) {
        gainRage(c, 5, 'unscaled');
        note(c, '+5 Rage', 'resource');
      }
    }
    if ((i.outcome === 'dodge' || i.outcome === 'parry') && hasShield(c) && t.masterOfDefense && roll(c, 50 * t.masterOfDefense)) {
      gainRage(c, 5, 'unscaled');
      note(c, '+5 Rage', 'resource');
    }
  });
}

// ------------------------------------------------------------- rotations
/**
 * The sims' priority lists (research/warrior_forever.md → Suggested ability).
 * Fight-length checks are dropped: the dummy never dies.
 */
function suggest(c: Combat): string | null {
  const t = c.target;
  if (!t || t.health <= 0) return null;
  const p = c.player;
  const tl = T(c);
  const b = build(c);
  const rage = p.resource;
  const ready = (id: string) => c.cooldownLeft(id).left === 0 && (c.ability(id)?.usable?.(c) ?? true);
  const exec = executePhase(c);
  const stance = stanceOf(c);
  const hsQueued = !!c.queuedSwing;
  const sunder = c.aura(t, 'sunderArmor');
  const cost = (id: string) => c.cost(c.ability(id)!);

  if (!p.inCombat && c.cooldownLeft('charge').left === 0 && c.distance(t) > 8 * 0.9144 && c.distance(t) < 25 * 0.9144 && stance === 'battle') return 'charge';
  // WoWSims' Fury and Arms cast Reckless Swings just before the pull.
  if (!p.inCombat && (b.rotation === 'fury' || b.rotation === 'arms') && tl.recklessSwings && ready('recklessSwings')) return 'recklessSwings';
  // A fight starts with the auto attack: rage comes from landed swings.
  if (!p.autoAttacking && c.inRange(t)) return 'attack';

  const can = (id: string) => ready(id) && rage >= cost(id);
  const targets = c.targets.length;
  const bs = c.aura(p, 'battleShout');
  const rend = c.aura(t, 'rend');
  const rendLeft = rend ? rend.end - c.t : 0;
  if (!bs && rage >= 10) return b.rotation === 'protection' && stance !== 'defensive' ? 'defensiveStance' : 'battleShout';

  if (b.rotation === 'protection') {
    // WoWSims Forever's Protection list.
    if (stance !== 'defensive') return 'defensiveStance';
    const hp = c.playerHealthLocked || c.aura(p, 'lastStand') || c.aura(p, 'shieldWall') ? 1 : p.health / p.maxHealth;
    if (hp <= 0.4 && tl.lastStand && ready('lastStand')) return 'lastStand';
    if (hp <= 0.35 && ready('shieldWall')) return 'shieldWall';
    if (p.inCombat && tl.recklessSwings && ready('recklessSwings')) return 'recklessSwings';
    if (p.inCombat && tl.deathWish && can('deathWish')) return 'deathWish';
    if (c.enemyAttacks.on && can('shieldBlock') && (rage >= 40 || (!c.aura(p, 'revengeReady') && c.cooldownLeft('revenge').left <= 1.5))) return 'shieldBlock';
    if (targets > 1 && can('sweepingStrikes')) return 'sweepingStrikes';
    if (targets > 2 && can('thunderClap')) return 'thunderClap';
    if (can('revenge')) return 'revenge';
    if (can('shieldSlam')) return 'shieldSlam';
    if (can('bloodthirst')) return 'bloodthirst';
    if (can('mortalStrike')) return 'mortalStrike';
    if (targets > 1 && can('thunderClap')) return 'thunderClap';
    // Since 0bc8bf0 the Thunder Clap refresh comes before Demoralizing Shout, with Sunder Armor building to 5 between them.
    const tc = c.aura(t, 'thunderClap');
    if ((!tc || tc.end - c.t <= 6) && can('thunderClap')) return 'thunderClap';
    if ((!sunder || (sunder.stacks ?? 0) < 5) && can('sunderArmor')) return 'sunderArmor';
    const demo = c.aura(t, 'demoralizingShout');
    if ((!demo || demo.end - c.t <= 6) && can('demoralizingShout')) return 'demoralizingShout';
    if (bs && bs.end - c.t <= 10 && rage >= 10) return 'battleShout';
    const slamSoon = c.cooldownLeft('shieldSlam').left < 1.5;
    if (!rend && !slamSoon && can('rend')) return 'rend';
    if ((!sunder || (sunder.stacks ?? 0) < 5 || (!slamSoon && sunder.end - c.t <= 10)) && can('sunderArmor')) return 'sunderArmor';
    if (!hsQueued && targets === 1 && rage >= 20) return 'heroicStrike';
    if (!hsQueued && targets > 1 && rage >= 40) return 'cleave';
    if (rage < 90 && ready('bloodrage')) return 'bloodrage';
    // Then Sunder Armor as a filler, for its threat, without a shield or with Shield Slam 1.5 sec away or more (0bc8bf0).
    if ((!hasShield(c) || !slamSoon) && can('sunderArmor')) return 'sunderArmor';
    return null;
  }

  const opWindow = !!c.aura(p, 'overpowerReady');
  const opIn = (s: number) => c.cooldownLeft('overpower').left <= s;
  const windfury = c.raid.has('windfury');
  const sunderDue = !!c.options.sunderDuty && (!sunder || (sunder.stacks ?? 0) < 5 || sunder.end - c.t < 8);

  if (b.rotation === 'arms') {
    // WoWSims Forever's Arms list: Battle Stance throughout, and Berserker Stance only for Whirlwind on two or more targets.
    if (sunderDue && can('sunderArmor')) return 'sunderArmor';
    if (p.inCombat && tl.deathWish && can('deathWish')) return 'deathWish';
    const whirlwindReady = targets >= 2 && c.cooldownLeft('whirlwind').left === 0;
    if (targets > 1 && can('sweepingStrikes')) return 'sweepingStrikes';
    // Stance Dance (on by default since 4269136): from Berserker Stance, outside the execute phase, back to Battle
    // Stance for an Overpower or a Rend that is due.
    const swapBack = !exec && stance === 'berserker' && ready('battleStance');
    if (swapBack && opWindow && opIn(0) && rage >= 5 && rage <= 30) return 'battleStance';
    if (can('overpower')) return 'overpower';
    if (whirlwindReady && (targets >= 4 || (rage >= 15 && rage <= 40)) && stance !== 'berserker' && ready('berserkerStance')) return 'berserkerStance';
    if (targets >= 2 && can('whirlwind')) return 'whirlwind';
    // Since the Dec 15 tuning: Improved Slam goes before Mortal Strike (from 30 rage in the execute phase), then Execute.
    if (tl.improvedSlam && (!exec || rage >= 30) && can('slam')) return 'slam';
    if (can('mortalStrike')) return 'mortalStrike';
    const spareArms = c.cooldownLeft('mortalStrike').left >= D.gcd && (targets < 2 || c.cooldownLeft('whirlwind').left >= D.gcd);
    if (spareArms && bs && bs.end - c.t <= 10 && rage >= 10) return 'battleShout';
    if (exec && can('execute')) return 'execute';
    if (swapBack && rendLeft <= D.gcd && rage >= 10) return 'battleStance';
    if (!exec && rendLeft <= D.gcd && can('rend')) return 'rend';
    const swing = c.swingLeft('main');
    if (!exec && !tl.improvedSlam && swing.total - swing.left <= 0.4 && can('slam')) return 'slam';
    if (can('spearingStrike')) return 'spearingStrike';
    if (stance !== 'battle' && !whirlwindReady && ready('battleStance')) return 'battleStance';
    // Single target only since 161a620.
    if (windfury && !exec && spareArms && targets < 2 && can('hamstring')) return 'hamstring';
    if (!hsQueued && targets > 1 && rage >= 30) return 'cleave';
    if (!hsQueued && !exec && rage >= 80) return 'heroicStrike';
    if (whirlwindReady && stance !== 'berserker' && ready('berserkerStance')) return 'berserkerStance';
    if (p.inCombat && rage < 30 && ready('bloodrage')) return 'bloodrage';
    if (p.inCombat && tl.recklessSwings && rage < 30 && ready('recklessSwings')) return 'recklessSwings';
    return null;
  }

  // Fury: WoWSims Forever's list, with its Overpower, Rend and Hamstring weaves. With a two-hander it takes WoWSims'
  // Fury 2H thresholds (4269136): Heroic Strike from 70 rage and Cleave from 30, Hamstring without the wait for
  // Bloodthirst and Whirlwind and on up to two targets, the Overpower swap up to 70 rage and the Rend swap up to 30 on
  // any number of targets.
  const twoHander = !!c.stats.mainHand.twoHand;
  if (sunderDue) return rage >= cost('sunderArmor') ? 'sunderArmor' : null;
  if (p.inCombat && tl.deathWish && can('deathWish')) return 'deathWish';
  if (targets > 1 && can('sweepingStrikes')) return 'sweepingStrikes';
  if (targets > 1 && can('whirlwind')) return 'whirlwind';
  // The swap to Battle Stance waits for 35 rage or less (Tactical Mastery keeps 25); in Battle Stance there is no cap.
  // On one target in the execute phase, Execute goes before Overpower and Spearing Strike.
  const swapCap = twoHander ? 70 : 35;
  const executeFirst = !twoHander && targets === 1 && exec && rage >= cost('execute');
  const overpowerDue = opWindow && opIn(0) && rage >= 5 && !executeFirst;
  if (overpowerDue && stance === 'battle') return 'overpower';
  if (overpowerDue && rage <= swapCap && ready('battleStance')) return 'battleStance';
  // Spearing Strike, for its 15 rage: a swap to Battle Stance with Bloodthirst and Whirlwind a global cooldown away, on any
  // target since the Dec 15 tuning (a two-hander swaps only for a Giant or Dragonkin); in Battle Stance it goes on cooldown.
  const delayCheck = c.cooldownLeft('bloodthirst').left >= D.gcd && c.cooldownLeft('whirlwind').left >= D.gcd;
  if (tl.spearingStrike && stance !== 'battle' && c.cooldownLeft('spearingStrike').left === 0 && rage <= swapCap && !exec && delayCheck
    && (!twoHander || giantOrDragonkin(c)) && ready('battleStance')) return 'battleStance';
  if (tl.spearingStrike && stance === 'battle' && !executeFirst && can('spearingStrike')) return 'spearingStrike';
  if (can('whirlwind')) return 'whirlwind';
  if (!twoHander && delayCheck && bs && bs.end - c.t <= 10 && rage >= 10) return 'battleShout';
  if (exec && can('execute')) return 'execute';
  if (!hsQueued && targets > 1 && rage >= (twoHander ? 30 : 25)) return 'cleave';
  if (can('bloodthirst')) return 'bloodthirst';
  const spare = delayCheck;
  const hsFrom = twoHander ? [70, 70] : [35, 60];
  if (!hsQueued && ((targets === 1 && !exec && rage >= hsFrom[0]) || (spare && rage > hsFrom[1]))) return 'heroicStrike';
  // Rend is cast in Battle Stance whatever the number of targets; the dual-wield list swaps for it on one target only.
  // Already in Battle Stance, the dual-wield list refreshes it at five ticks or less.
  const rendDue = !exec && rendLeft <= (twoHander ? 0 : 15) && rage >= 10;
  if (rendDue && stance === 'battle') return 'rend';
  if (rendDue && !rend && (twoHander ? rage <= 30 : targets === 1 && rage <= swapCap) && ready('battleStance')) return 'battleStance';
  if (stance === 'battle' && !overpowerDue && !rendDue && ready('berserkerStance')) return 'berserkerStance';
  if (windfury && (twoHander ? targets < 3 : spare && targets < 2) && !exec && can('hamstring')) return 'hamstring';
  if (p.inCombat && tl.recklessSwings && (twoHander || targets > 1 || !exec) && ready('recklessSwings')) return 'recklessSwings';
  if (p.inCombat && rage < 90 && ready('bloodrage')) return 'bloodrage';
  if (spare && tl.improvedBerserkerRage && stance === 'berserker' && ready('berserkerRage')) return 'berserkerRage';
  if (spare && bs && bs.end - c.t <= 10 && rage >= 10) return 'battleShout';
  return null;
}

// ------------------------------------------------------- practice helpers
function chances(c: Combat): { title: string; rows: [string, string][] }[] {
  const tl = T(c);
  const pct = (n: number) => `${Math.max(0, n).toFixed(1)}%`;
  const r = c.rules;
  const hit = c.totalHit();
  const dual = !!c.stats.offHand;
  const mh = c.stats.mainHand, oh = c.stats.offHand;
  const procs: [string, string][] = [];
  if (tl.flurry) procs.push(['Flurry: faster attacks for 3 swings after a crit', `+${10 * tl.flurry}% speed`]);
  if (tl.unbridledWrath) procs.push(['Unbridled Wrath: +1 rage per landed white swing', `${12 * tl.unbridledWrath}%`]);
  if (tl.deepWounds) procs.push(['Deep Wounds: bleed after any crit', `${20 * tl.deepWounds}% of weapon damage over 12 s`]);
  if (tl.weaponmaster && [mh, oh].some((w) => w?.type === 'sword')) procs.push(['Weaponmaster: extra attack per sword hit', `${tl.weaponmaster}%`]);
  if (tl.bloodthrill) procs.push(['Bloodthrill: Overpower for 5 s from main-hand swings, Heroic Strike and Cleave on your Rend target', `${D.bloodthrill.chance * tl.bloodthrill}%`]);
  if (tl.enrage) procs.push(['Enrage when the dummy hits you', `${D.enrage.chance}%: +${D.enrage.hit * tl.enrage}% damage; a crit: +${D.enrage.crit * tl.enrage}%`]);
  if (tl.shieldSpecialization) procs.push(['Shield Specialization: +5 rage on a block', `${20 * tl.shieldSpecialization}%`]);
  if (tl.masterOfDefense) procs.push(['Master of Defense: +5 rage on a dodge or parry', `${Math.min(100, 50 * tl.masterOfDefense)}%`]);
  const rage: [string, string][] = [
    ['Main hand per landed swing (crit x2)', `${swingRage(c, 'main', false).toFixed(1)} rage`],
  ];
  if (oh) rage.push(['Off hand per landed swing', `${swingRage(c, 'off', false).toFixed(1)} rage`]);
  rage.push(
    ['Misses, dodges, parries, Heroic Strike swings', '0 rage'],
    ['Per hit taken: normal / crit / crushing blow (before armor and blocks)', [1, 2, 1.5].map((m) => incomingRage(m * c.enemyMeanHit()).toFixed(1)).join(' / ') + ' rage'],
    ['Hits you dodge, parry or that miss you', '0 rage'],
    ['Kept when changing stance', `${D.rage.tacticalMastery + 5 * tl.improvedTacticalMastery} rage`],
  );
  const groups = [
    {
      title: 'Your attacks',
      rows: [
        [`Crit chance in ${STANCES[stanceOf(c)].name}`, pct(c.critChance('melee_mh'))],
        [`Auto attack: miss${dual ? ' (main / off hand)' : ''} / dodge / glancing`,
          `${dual ? `${pct(r.dualWieldMiss - hit)} / ${pct(r.dualWieldMiss - hit - c.mod.hitOff)}` : pct(r.specialMiss - hit)} / ${pct(c.dodgeChance())} / ${pct(r.glanceChance)}`],
        ['Abilities: miss / dodge', `${pct(r.specialMiss - hit)} / ${pct(c.dodgeChance())}`],
        ['Parry and block if you stand in front', `${pct(r.parryFromFront)} / 5.0%`],
      ] as [string, string][],
    },
    { title: 'Rage (WoW Forever, normalized)', rows: rage },
    { title: 'Procs', rows: procs },
  ];
  if (c.stats.tank) {
    const tbl = c.enemyTable(c.target ?? c.targets[0]);
    groups.push({
      title: 'The attacking dummy against you',
      rows: [
        ['Miss / dodge / parry / block', `${pct(tbl.miss)} / ${pct(tbl.dodge)} / ${pct(tbl.parry)} / ${pct(tbl.block)}`],
        ['Block with Shield Block', pct(Math.max(0, (c.stats.tank.block + D.shieldBlock.block) - 0.6))],
        ['Crit / crushing blow', `${pct(tbl.crit)} / ${pct(tbl.crush)}`],
        ['Your armor reduces its damage by', pct(c.playerArmorReduction() * 100)],
      ],
    });
  }
  return groups;
}

function review(c: Combat): { label: string; value: string; good?: boolean }[] {
  const k = c.counters;
  const time = k.combatTime ?? 0;
  if (time < 1) return [];
  const b = build(c);
  const pctOf = (n: number) => `${Math.round(n * 100)}%`;
  const uptime = (key: string) => (k[key] ?? 0) / time;
  const casts = (id: string) => c.meter.rows.get(id) ? c.meter.rows.get(id)!.hits + c.meter.rows.get(id)!.misses : 0;
  const onCooldown = (id: string, cd: number) => Math.min(1, (casts(id) * cd) / time);
  const wasted = k.resourceWasted ?? 0;
  const rows: { label: string; value: string; good?: boolean }[] = [
    { label: 'Rage wasted at 100', value: `${Math.round(wasted)}`, good: wasted / (time / 60) < 20 },
  ];
  if (b.rotation === 'protection') {
    rows.push(
      { label: 'Shield Block uptime', value: pctOf(uptime('uptime:shieldBlock')), good: uptime('uptime:shieldBlock') >= 0.6 },
      { label: 'Revenge on cooldown', value: pctOf(onCooldown('revenge', D.revenge.cooldown)), good: onCooldown('revenge', D.revenge.cooldown) >= 0.8 },
      { label: 'Shield Slam on cooldown', value: pctOf(onCooldown('shieldSlam', D.shieldSlam.cooldown)), good: onCooldown('shieldSlam', D.shieldSlam.cooldown) >= 0.8 },
      { label: 'Sunder Armor uptime', value: pctOf(uptime('uptime:target:sunderArmor')), good: uptime('uptime:target:sunderArmor') >= 0.9 },
      { label: 'Thunder Clap uptime', value: pctOf(uptime('uptime:target:thunderClap')), good: uptime('uptime:target:thunderClap') >= 0.8 },
      { label: 'Rage from hits taken', value: `+${Math.round(k.incomingRage ?? 0)}` },
    );
    return rows;
  }
  if (b.rotation === 'arms') {
    rows.push(
      { label: 'Mortal Strike on cooldown', value: pctOf(onCooldown('mortalStrike', D.mortalStrike.cooldown)), good: onCooldown('mortalStrike', D.mortalStrike.cooldown) >= 0.85 },
      { label: 'Rend uptime', value: pctOf(uptime('uptime:target:rend')), good: uptime('uptime:target:rend') >= 0.9 },
    );
  } else {
    rows.push(
      { label: 'Bloodthirst on cooldown', value: pctOf(onCooldown('bloodthirst', D.bloodthirst.cooldown)), good: onCooldown('bloodthirst', D.bloodthirst.cooldown) >= 0.85 },
      { label: 'Whirlwind on cooldown', value: pctOf(onCooldown('whirlwind', D.whirlwind.cooldown)), good: onCooldown('whirlwind', D.whirlwind.cooldown) >= 0.8 },
      { label: 'Flurry uptime', value: pctOf(uptime('uptime:flurry')) },
    );
  }
  rows.push({ label: 'Overpower used / chances', value: `${k.overpowerUsed ?? 0} of ${k.overpowerWindows ?? 0}` });
  if (c.options.sunderDuty) rows.push({ label: 'Sunder Armor uptime', value: pctOf(uptime('uptime:target:sunderArmor')), good: uptime('uptime:target:sunderArmor') >= 0.9 });
  if (T(c).weaponmaster && c.stats.mainHand.type === 'sword') rows.push({ label: 'Weaponmaster extra attacks', value: String(k.weaponmaster ?? 0) });
  return rows;
}

export const warrior: Spec = {
  id: 'warrior',
  className: 'Warrior',
  specName: 'WoW Forever',
  resource: 'rage',
  tankDamage: 6260,
  abilities,
  stats: FURY_STATS,
  rules: BOSS_RULES,
  presets: [
    { name: 'Fury: mace and axe', stats: FURY_STATS },
    { name: 'Arms: two-handed sword', stats: ARMS_STATS },
    { name: 'Protection: axe and shield', stats: PROT_STATS },
  ],
  builds: BUILDS.map((b) => ({ id: b.id, label: buildLabel(b), name: b.name, source: b.source, talentString: b.talentString, stats: b.stats, bar: b.bar, options: b.options, tank: b.tank, trees: summary(talentsFor(b.id)) })),
  defaultOptions: { build: BUILDS[0].id, sunderDuty: false, giantDummy: false },
  options: [
    { key: 'sunderDuty', name: 'You keep 5 Sunder Armors up', kind: 'toggle' },
    { key: 'giantDummy', name: 'The dummy is a Dragonkin or a Giant (Spearing Strike deals double)', kind: 'toggle' },
  ],
  bar: BUILDS[0].bar,
  welcome: 'Welcome to warrior practice. Pick a Fury, Arms or Protection build from the WoW Forever sims in Settings. For Protection the dummy hits back, so blocks, Revenge and rage from damage taken work as in the game.',
  help: `You start behind the dummy. W and S move along your facing, A and D turn, Q and E strafe; all six can be rebound below. Space jumps.
    Hold the left mouse button to orbit the camera; hold the right button to steer; hold both to run forward. Scroll to zoom.
    Rage in WoW Forever is normalized: each landed white swing gives a fixed amount from your weapon's speed (3.46 per second of speed with a one-hander, 4.5 with a two-hander, half for the off hand), doubled on a crit. Misses, dodges, parries and Heroic Strike swings give none. Abilities do not give rage.
    Heroic Strike and Cleave replace your next main-hand swing: press once to queue it; pressing again does not cancel it in WoW Forever. Slam has a cast and restarts your swing. Changing stance keeps up to 10 rage (25 with Improved Tactical Mastery).
    Overpower opens for 5 sec after the dummy dodges; Revenge for 5 sec after you block, dodge or parry. Execute only works below 20% health: in Settings, start the dummy at 15% and lock its health to practice it.
    For Protection the dummy attacks you: its hits give you rage from their damage before armor, blocks and stances (Forever's measured rule: about 55 per hit, 109 on a crit, 82 on a crushing blow from the default dummy, WoWSims' raid boss; nothing when it misses or you dodge or parry), blocks open Revenge and Shield Block gives 2 sure blocks. Your health is locked by default; unlock it to practice Shield Wall and Last Stand.
    This is a practice tool: crit, proc and rage numbers follow WoW Forever; damage is an approximation.`,
  look: { clothColor: 0x7a1f1f, leatherColor: 0x4a4f57, hood: false, plate: true },
  sources: [
    { label: 'wow-forever-sim (retired)', url: 'https://github.com/gunba/wow-forever-sim' },
    { label: 'foreversim', url: 'https://github.com/laurencestokes/foreversim' },
    { label: 'magey/forever-warrior', url: 'https://github.com/magey/forever-warrior' },
  ],
  prepare,
  suggest,
  chances,
  review,
};
