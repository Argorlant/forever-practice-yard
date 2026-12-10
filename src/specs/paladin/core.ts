// What every paladin spec shares: seals and Judgement (which no longer uses
// the seal up), Unsealed Wrath's stored seals, Holy damage on the melee or spell
// table, the abilities, procs and the mana model. Numbers in ./data.ts;
// sources in research/paladin_forever.md.
import type { Combat, Incoming } from '../../engine/combat';
import type { Ability, Hit, Outcome, Unit } from '../../engine/types';
import { DATA } from './data';
import { WS, buildById, talentsFor, type PaladinSpec, type Talents } from './talents';

export const D = DATA;
export const roll = (c: Combat, pct: number) => c.random() * 100 < pct;
export const landed = (o: Outcome) => o === 'hit' || o === 'crit' || o === 'glance' || o === 'block';
const note = (c: Combat, text: string, kind: 'proc' | 'resource' = 'proc') => c.emit('note', { text, kind });

/** The spec ('ret', 'prot', 'shock') from the spec id 'paladin-ret'… */
const specOf = (c: Combat) => c.spec.id.replace('paladin-', '') as PaladinSpec;
/** Talent ranks of the build chosen in Settings. */
export const T = (c: Combat): Talents => talentsFor(c.options.build, specOf(c), c.options.talents);

interface PaladinState { lastCommand: number; lastReckoning: number; lastShieldSpec: number; releasing: boolean; stored: SealId | null }
const states = new WeakMap<Combat, PaladinState>();
const fresh = (): PaladinState => ({ lastCommand: -Infinity, lastReckoning: -Infinity, lastShieldSpec: -Infinity, releasing: false, stored: null });
const state = (c: Combat): PaladinState => {
  let s = states.get(c);
  if (!s) states.set(c, (s = fresh()));
  return s;
};

// ------------------------------------------------------------------- mana
/** Benediction: -2 % mana per point on every instant. */
const benediction = (c: Combat) => 1 - 0.02 * T(c).benediction;
const instant = (base: number) => (c: Combat) => Math.round(base * benediction(c));
/** Holy Conduit: -20/40 % on Consecration, Exorcism and Hammer of Wrath, on top of Benediction (gs multiplies). */
const conduit = (base: number) => (c: Combat) => Math.round(base * benediction(c) * (1 - 0.2 * T(c).holyConduit));

/** Mana per second: Spirit regen outside the five-second rule (Reverence keeps 15 % per point while casting since Oct 30), MP5 always. */
export function regen(c: Combat): number {
  const spirit = 6.25 + Number(c.options.spirit ?? D.spirit) * c.spiritFactor() / 8;
  const mp5 = Number(c.options.mp5 ?? 0) / 5;
  const casting = c.t - c.lastSpend < 5;
  return spirit * (casting ? 0.15 * T(c).reverence : 1) + mp5;
}

// ------------------------------------------------------------ Holy damage
const spellPower = (c: Combat) => c.stats.spellPower ?? 0;

/**
 * Holy damage: base plus spell power at `coeff`, Vengeance and talents
 * (mod.damageFor), Consecrated Ground on a marked target, crit x2 on the
 * melee table or x1.5 on the spell table. Judgement of the Crusader's bonus
 * comes after the damage multipliers: a crit doubles it, talents never scale
 * it (both sims). Holy damage ignores armor, and a boss without resistances
 * resists none of it (Oct 21).
 */
/**
 * Two-Handed Weapon Specialization raises all the paladin's Holy damage while a two-hander is equipped: the seals, Holy
 * Strike and the judgements, and Exorcism, Hammer of Wrath, Consecration and Holy Shock too (WoWSims c5b3805).
 */

export function holyDamage(c: Combat, t: Unit, id: string, base: number, coeff: number, outcome: Outcome,
  opts: { spellTable?: boolean } = {}): number {
  if (!landed(outcome)) return 0;
  const crit = outcome === 'crit' ? (opts.spellTable ? c.rules.spellCritMultiplier : c.rules.critMultiplier) : 1;
  const ground = c.aura(t, 'consecratedGround') ? 1 + D.consecratedGround.perPoint * T(c).consecratedGround : 1;
  const twoHand = twoHanded(c) ? 1 + 0.02 * T(c).twoHandedWeaponSpecialization : 1;
  const d = ((base + coeff * spellPower(c)) * c.auraProduct('damageDone') * (c.mod.damageFor[id] ?? 1) * ground * twoHand
    + coeff * c.bonusTaken(t, 'holy')) * crit;
  return Math.max(1, Math.round(d));
}

/** Spell table: 17 % miss minus hit (1 % floor), then spell crit. */
function spellRoll(c: Combat, opts: { extraHit?: number; extraCrit?: number; forceCrit?: boolean } = {}): Outcome {
  if (roll(c, Math.max(0, c.rules.spellMiss - c.totalHit() - (opts.extraHit ?? 0)))) return 'resist';
  if (opts.forceCrit) return 'crit';
  return roll(c, c.spellCritChance(opts.extraCrit)) ? 'crit' : 'hit';
}
const between = (c: Combat, min: number, max: number) => min + c.random() * (max - min);
/** Divine Precision: +4 % hit per point with Holy spells (2 ranks since Oct 30; it was 6 % a point). */
const divineHit = (c: Combat) => 4 * T(c).divinePrecision;
const twoHanded = (c: Combat) => !!c.stats.mainHand.twoHand;

// ------------------------------------------------------------------ seals
export const SEALS = ['sealOfRighteousness', 'sealOfCommand', 'sealOfFury'] as const;
export type SealId = (typeof SEALS)[number];
const SEAL_NAMES: Record<SealId, string> = { sealOfRighteousness: 'Righteousness', sealOfCommand: 'Command', sealOfFury: 'Fury' };

export function currentSeal(c: Combat): SealId | null {
  for (const s of SEALS) if (c.aura(c.player, s)) return s;
  return null;
}
export const sealLeft = (c: Combat) => {
  const s = currentSeal(c);
  return s ? c.aura(c.player, s)!.end - c.t : 0;
};

/** One seal at a time. */
function castSeal(c: Combat, id: SealId): void {
  for (const s of SEALS) c.removeAura(c.player, s);
  c.applyAura(c.player, { id, name: `Seal of ${SEAL_NAMES[id]}`, icon: id, duration: D.sealDuration });
}

/** Unsealed Wrath's stored copies: which seal and how many, or null. */
export function storedSeal(c: Combat): { seal: SealId; stacks: number } | null {
  const a = c.aura(c.player, 'unsealedWrath');
  const seal = state(c).stored;
  return a && seal ? { seal, stacks: a.stacks ?? 1 } : null;
}

/** What a seal does on a landed white swing; a stored copy (Unsealed Wrath) ignores Seal of Command's internal cooldown. */
function sealProc(c: Combat, t: Unit, seal: SealId, opts: { stored?: boolean } = {}): void {
  const w = c.stats.mainHand;
  if (seal === 'sealOfRighteousness') {
    // 18.8 per second of weapon speed, x1.2 two-handed or x(0.85 - 0.17 x the speed below 2.0) one-handed (WoWSims 933a712,
    // EV-0059); it only rolls for a crit.
    const r = D.sealOfRighteousness;
    const base = r.perSpeed * w.speed * (w.twoHand ? r.twoHand : r.oneHand - r.oneHandSlow * Math.max(0, 2 - w.speed));
    const outcome: Outcome = roll(c, c.critChance('sealOfRighteousness')) ? 'crit' : 'hit';
    const amount = holyDamage(c, t, 'sealOfRighteousness', base, w.twoHand ? r.coeff2h : r.coeff1h, outcome);
    c.deal({ target: t, source: 'sealOfRighteousness', outcome, school: 'holy', amount, white: false });
  } else if (seal === 'sealOfCommand') {
    // 7 procs per minute (44 % at 3.8 s), 1 s internal cooldown, its own melee roll.
    const s = state(c);
    const k = D.sealOfCommand;
    if (!opts.stored && c.t - s.lastCommand < k.icd) return;
    c.count('commandRolls');
    if (!roll(c, ((k.ppm * w.speed) / 60) * 100)) return;
    if (!opts.stored) s.lastCommand = c.t;
    c.count('sealOfCommandProcs');
    const outcome = c.rollSpecial(t, 'sealOfCommand');
    const amount = holyDamage(c, t, 'sealOfCommand', c.weaponDamage('main') * k.weapon, k.coeff, outcome);
    c.deal({ target: t, source: 'sealOfCommand', outcome, school: 'holy', amount, white: false });
  } else {
    // Seal of Fury: a little Holy damage; with a shield, all of it becomes an absorb (half before build 71309, WoWSims 0bc8bf0).
    const f = D.sealOfFury;
    const outcome: Outcome = roll(c, c.critChance('sealOfFury')) ? 'crit' : 'hit';
    const amount = holyDamage(c, t, 'sealOfFury', f.damage, f.coeff, outcome);
    c.deal({ target: t, source: 'sealOfFury', outcome, school: 'holy', amount, white: false });
    if (c.stats.shield) {
      const pool = (c.aura(c.player, 'sealOfFuryAbsorb')?.absorb ?? 0) + Math.round(amount * f.absorb);
      c.applyAura(c.player, { id: 'sealOfFuryAbsorb', name: 'Seal of Fury', icon: 'sealOfFury', duration: f.absorbDuration, absorb: pool });
    }
  }
}

// --------------------------------------------------------------- abilities
const talent = (key: keyof Talents, name: string) => ({
  requirements: (c: Combat) => (T(c)[key] ? null : `Requires the ${name} talent`),
  usable: (c: Combat) => T(c)[key] > 0,
  learned: (c: Combat) => T(c)[key] > 0,
});
export const executePhase = (c: Combat) => !!c.target && c.target.health / c.target.maxHealth <= D.hammerOfWrath.threshold;
export const undeadDummy = (c: Combat) => !!c.options.undeadDummy;
const needsUndead = (c: Combat) => (undeadDummy(c) ? null : 'Only against Undead or Demons (Settings → Options: dummy type)');
const needsShield = (c: Combat) => (c.stats.shield ? null : 'Requires a shield');

/**
 * Holy Shield's Holy damage on a block (or, with Shieldsworn, on a Holy Strike), on the spell table. A block's damage never
 * crits; Shieldsworn's strike is a spell hit of its own that crits for 1.5x (WoWSims 4269136).
 */
function holyShieldHit(c: Combat, u: Unit, opts: { canCrit?: boolean } = {}): void {
  const h = D.holyShield;
  const outcome: Outcome = opts.canCrit ? spellRoll(c) : roll(c, Math.max(0, c.rules.spellMiss - c.totalHit())) ? 'resist' : 'hit';
  // Shieldsworn's hit is its own spell in the game (456544), so it has its own row.
  const source = opts.canCrit ? 'shieldswornStrike' : 'holyShield';
  const amount = holyDamage(c, u, 'holyShield', h.damage, h.coeff, outcome, { spellTable: true });
  c.deal({ target: u, source, outcome, school: 'holy', amount, white: false });
}
/** Shield Specialization's mana: 50 % per point, at most once per 3 s (Shieldsworn's Holy Strike skips the cooldown). */
function shieldSpecMana(c: Combat, opts: { free?: boolean } = {}): void {
  const s = state(c);
  const ss = T(c).shieldSpecialization;
  if (!ss || (!opts.free && c.t - s.lastShieldSpec < D.shieldSpecialization.icd) || !roll(c, 50 * ss)) return;
  if (!opts.free) s.lastShieldSpec = c.t;
  const n = Math.round(c.player.maxResource * D.shieldSpecialization.manaPct);
  c.addResource(n);
  c.count('shieldSpecMana', n);
}

/** Judgement (and Swift Judgement): unleashes the seal on the target and leaves it up. */
function judge(c: Combat, u: Unit): void {
  const seal = currentSeal(c)!;
  const sj = T(c).sanctifiedJudgement;
  if (sj && roll(c, [0, 33, 66, 100][sj])) {
    // 20 % a point of what the seal costs after Benediction (WoWSims 0bc8bf0, e39b82831, EV-0063).
    const back = c.cost(c.ability(seal)!) * 0.2 * sj;
    c.addResource(back);
    c.count('sanctifiedMana', back);
  }
  const j = JUDGEMENTS[seal];
  const outcome = c.rollSpecial(u, j.id, { noDodge: true });
  let amount = 0;
  if (seal === 'sealOfRighteousness') {
    const r = D.judgementOfRighteousness;
    amount = holyDamage(c, u, j.id, between(c, r.min, r.max), r.coeff, outcome);
  } else if (seal === 'sealOfCommand') {
    const k = D.judgementOfCommand;
    amount = holyDamage(c, u, j.id, between(c, k.min, k.max), k.coeff, outcome);
  } else {
    const f = D.judgementOfFury;
    amount = holyDamage(c, u, j.id, between(c, f.min, f.max), f.coeff, outcome);
    if (landed(outcome)) c.applyAura(u, { id: 'judgementOfFury', name: 'Judgement of Fury', icon: 'sealOfFury', duration: f.taunt });
  }
  c.deal({ target: u, source: j.id, outcome, school: 'holy', amount, white: false });
}

function seal(id: SealId, base: number, description: string, extra: Partial<Ability> = {}): Ability {
  return {
    id, name: `Seal of ${SEAL_NAMES[id]}`, icon: id, gcd: D.gcd, target: 'self', animation: 'cast',
    cost: instant(base),
    highlight: (c) => currentSeal(c) === id,
    description: (c) => `${description} Lasts ${D.sealDuration} sec; one seal at a time.${T(c).unsealedWrath ? ` Unsealed Wrath: each landed swing stores a copy of your seal (up to ${D.unsealedWrath.stacks}, ${D.unsealedWrath.duration} sec); the first swing with another seal gives each copy its normal chance.` : ''}`,
    use: (c) => castSeal(c, id),
    ...extra,
  };
}

const JUDGEMENTS: Record<SealId, { id: string; name: string }> = {
  sealOfRighteousness: { id: 'judgementOfRighteousness', name: 'Judgement of Righteousness' },
  sealOfCommand: { id: 'judgementOfCommand', name: 'Judgement of Command' },
  sealOfFury: { id: 'judgementOfFury', name: 'Judgement of Fury' },
};

export const ABILITIES: Ability[] = [
  {
    id: 'attack', name: 'Attack', icon: 'melee', gcd: 0, target: 'enemy', range: 'melee',
    highlight: (c) => c.player.autoAttacking,
    description: () => 'Starts your auto attack. Your seals work on your white swings.',
    use: () => {},
  },
  seal('sealOfRighteousness', D.sealOfRighteousness.mana,
    `Every landed white swing deals extra Holy damage: ${D.sealOfRighteousness.perSpeed} per second of weapon speed (x1.2 with a two-hander, x0.85 one-handed and less below 2.0 speed) plus spell power. It cannot miss.`),
  seal('sealOfCommand', D.sealOfCommand.mana,
    `Your white swings can deal ${D.sealOfCommand.weapon * 100}% of weapon damage as Holy damage: ${D.sealOfCommand.ppm} procs per minute (slow weapons proc more per swing), 1 sec internal cooldown.`,
    talent('sealOfCommand', 'Seal of Command')),
  seal('sealOfFury', D.sealOfFury.mana,
    `Every landed white swing deals ${D.sealOfFury.damage} Holy damage plus spell power; with a shield, all of it becomes an absorb shield. Judgement of Fury taunts.`),
  {
    id: 'judgement', name: 'Judgement', icon: 'judgement', gcd: 0, target: 'enemy', range: D.judgement.range,
    animation: 'cast',
    cost: instant(D.judgement.mana),
    cooldown: (c) => D.judgement.cooldown - T(c).improvedJudgement,
    requirements: (c) => (currentSeal(c) ? null : 'You have no seal to judge'),
    usable: (c) => !!currentSeal(c),
    description: (c) => `Unleashes your seal on the target; in WoW Forever the seal stays up. Off the global cooldown. They deal Holy damage: Command on the melee table, Righteousness and Fury on the ranged table since client 70938 (the same miss and crit in the yard: never dodged or parried, crits for double); Fury also taunts.${T(c).sanctifiedJudgement ? ` Sanctified Judgement gives back ${20 * T(c).sanctifiedJudgement}% of your seal's cost after Benediction.` : ''}`,
    use: (c, t) => {
      judge(c, t!);
      c.count('judgements');
    },
  },
  {
    id: 'holyStrike', name: 'Holy Strike', icon: 'holyStrike', gcd: D.gcd, target: 'enemy', range: 'melee',
    animation: 'strike1',
    cost: instant(D.holyStrike.mana),
    cooldown: (c) => D.holyStrike.cooldown - (T(c).shieldsworn ? D.shieldsworn.cooldown : 0),
    description: (c) => `A strike for ${D.holyStrike.percent * 100}% of normalized weapon damage plus ${D.holyStrike.min}-${D.holyStrike.max}, as Holy damage. Melee table: it can be dodged or parried. New and baseline in WoW Forever.${T(c).ironCreed ? ' With Righteous Fury, Iron Creed makes you take less damage for 6 sec.' : ''}${T(c).shieldsworn ? ` Shieldsworn: ${D.shieldsworn.cooldown} sec shorter cooldown, and a landed strike triggers Holy Shield's damage and Shield Specialization's mana without using a charge or a cooldown.` : ''}`,
    use: (c, t) => {
      const u = t!;
      // Shieldsworn makes it a strike with the shield, so Windfury Totem never rolls on it (WoWSims 933a712, holy_strike.go;
      // EV-0008, EV-0155).
      const withShield = T(c).shieldsworn > 0 && !!c.stats.shield;
      const outcome = c.rollSpecial(u, 'holyStrike');
      if (!landed(outcome)) {
        c.refund(D.refund);
        c.deal({ target: u, source: 'holyStrike', outcome, school: 'holy', amount: 0, white: false, hand: 'main', withShield });
        return;
      }
      const h = D.holyStrike;
      const norm = c.weaponDamage('main', { normalizedSpeed: twoHanded(c) ? D.normalizedSpeed.twoHand : D.normalizedSpeed.oneHand });
      const amount = holyDamage(c, u, 'holyStrike', (norm + between(c, h.min, h.max)) * h.percent, h.coeff, outcome);
      c.deal({ target: u, source: 'holyStrike', outcome, school: 'holy', amount, white: false, hand: 'main', weaponStrike: true, withShield });
      const ic = T(c).ironCreed;
      if (ic && c.aura(c.player, 'righteousFury')) {
        c.applyAura(c.player, { id: 'ironCreed', name: 'Iron Creed', icon: 'ironCreed', duration: D.ironCreed.duration, damageTaken: 1 - 0.02 * ic });
      }
      // Shieldsworn (Oct 30): the strike is made with your shield.
      if (withShield) {
        if (c.aura(c.player, 'holyShield')) holyShieldHit(c, u, { canCrit: true });
        shieldSpecMana(c, { free: true });
      }
    },
  },
  {
    id: 'consecration', name: 'Consecration', icon: 'consecration', gcd: D.gcd, target: 'self',
    animation: 'cast',
    cost: conduit(D.consecration.mana), cooldown: D.consecration.cooldown,
    description: (c) => `Consecrates the ground for ${D.consecration.ticks} sec: each second, ${D.consecration.all} Holy damage to every enemy in it and ${D.consecration.first4} plus spell power more to the first 4. About ${Math.round((D.consecration.all + D.consecration.first4 + D.consecration.coeff * spellPower(c)) * D.consecration.ticks)} on one target. Each tick rolls hit and crit (1.5x).${T(c).consecratedGround ? ` Consecrated Ground: your Holy spells deal ${D.consecratedGround.perPoint * 100 * T(c).consecratedGround}% more to the first ${D.consecratedGround.targets} enemies in it.` : ''}`,
    use: (c) => {
      const k = D.consecration;
      c.targets.filter((u) => u.health > 0 && c.inRange(u, 8)).forEach((u, i) => {
        if (T(c).consecratedGround && i < D.consecratedGround.targets) {
          c.applyAura(u, { id: 'consecratedGround', name: 'Consecrated Ground', icon: 'consecration', duration: D.consecratedGround.duration });
        }
        c.applyAura(u, {
          id: 'consecration', name: 'Consecration', icon: 'consecration', duration: k.ticks, period: 1,
          onTick: (cc) => {
            const outcome = spellRoll(cc);
            const amount = holyDamage(cc, u, 'consecration', k.all + (i < 4 ? k.first4 : 0), i < 4 ? k.coeff : 0, outcome, { spellTable: true });
            cc.deal({ target: u, source: 'consecration', outcome, school: 'holy', amount, white: false, periodic: true });
          },
        });
      });
    },
  },
  {
    id: 'exorcism', name: 'Exorcism', icon: 'exorcism', gcd: D.gcd, target: 'enemy', range: D.exorcism.range, noAutoAttack: true,
    animation: 'cast',
    cost: conduit(D.exorcism.mana),
    cooldown: (c) => D.exorcism.cooldown * (1 - [0, 0.17, 0.33][T(c).purifyingPower]),
    requirements: needsUndead,
    usable: undeadDummy,
    description: () => `${D.exorcism.min}-${D.exorcism.max} Holy damage plus spell power to an Undead or Demon. Turn on "The dummy is Undead or a Demon" in Settings to use it.`,
    use: (c, t) => {
      const e = D.exorcism;
      const outcome = spellRoll(c, { extraHit: divineHit(c) });
      const amount = holyDamage(c, t!, 'exorcism', between(c, e.min, e.max), e.coeff, outcome, { spellTable: true });
      c.deal({ target: t!, source: 'exorcism', outcome, school: 'holy', amount, white: false, spell: true });
    },
  },
  {
    id: 'hammerOfWrath', name: 'Hammer of Wrath', icon: 'hammerOfWrath', gcd: D.hammerOfWrath.gcd, target: 'enemy', range: D.hammerOfWrath.range,
    animation: 'throw',
    cost: conduit(D.hammerOfWrath.mana), cooldown: D.hammerOfWrath.cooldown,
    // Champion of the Light: -0.2 s per point since Oct 30 (Instrument of Law is gone).
    castTime: (c) => Math.max(0, D.hammerOfWrath.cast - 0.2 * T(c).championOfTheLight),
    // A completed cast restarts the melee swing (gs Oct 21: Hammer of Wrath and Holy Wrath do).
    resetsSwing: true,
    requirements: (c) => (executePhase(c) ? null : 'The target must be below 20% health'),
    usable: executePhase,
    highlight: executePhase,
    description: (c) => `${Math.max(0, D.hammerOfWrath.cast - 0.2 * T(c).championOfTheLight) > 0 ? `A ${Math.max(0, D.hammerOfWrath.cast - 0.2 * T(c).championOfTheLight).toFixed(1)} sec cast` : 'Instant (Champion of the Light 5/5)'}: hurls a hammer for ${D.hammerOfWrath.min}-${D.hammerOfWrath.max} Holy damage plus spell power. Restarts your swing. Only below 20% health; in Settings, start the dummy at 15% to practice it.`,
    use: (c, t) => {
      const h = D.hammerOfWrath;
      const outcome = c.rollSpecial(t!, 'hammerOfWrath', { noDodge: true });
      const amount = holyDamage(c, t!, 'hammerOfWrath', between(c, h.min, h.max), h.coeff, outcome);
      c.deal({ target: t!, source: 'hammerOfWrath', outcome, school: 'holy', amount, white: false });
    },
  },
  {
    id: 'holyShield', name: 'Holy Shield', icon: 'holyShield', gcd: D.gcd, target: 'self',
    animation: 'block',
    cost: instant(D.holyShield.mana), cooldown: D.holyShield.cooldown,
    requirements: (c) => talent('holyShield', 'Holy Shield').requirements(c) ?? needsShield(c),
    usable: (c) => T(c).holyShield > 0 && !!c.stats.shield,
    learned: (c) => T(c).holyShield > 0,
    description: (c) => `+${D.holyShield.block}% block for ${D.holyShield.duration} sec or ${D.holyShield.charges} blocks; each block deals ${Math.round(D.holyShield.damage + D.holyShield.coeff * spellPower(c))} Holy damage with extra threat. Needs a shield.`,
    use: (c) => {
      const h = D.holyShield;
      // Re-casting: take the old one off first so its block bonus is removed once.
      c.removeAura(c.player, 'holyShield');
      c.mod.block += h.block;
      c.applyAura(c.player, {
        id: 'holyShield', name: 'Holy Shield', icon: 'holyShield', duration: h.duration, stacks: h.charges,
        onRemove: (cc) => { cc.mod.block -= h.block; },
      });
    },
  },
  {
    id: 'righteousFury', name: 'Righteous Fury', icon: 'righteousFury', gcd: D.gcd, target: 'self',
    animation: 'cast',
    cost: (c) => (c.aura(c.player, 'righteousFury') ? 0 : instant(D.righteousFury.mana)(c)),
    highlight: (c) => !!c.aura(c.player, 'righteousFury'),
    description: (c) => `All your threat is ${Math.round((D.righteousFury.threat - 1) * 100)}% higher, and your Holy damage's ${Math.round((D.righteousFury.holyThreat - 1) * 100)}% more on top, for 30 min.${T(c).improvedRighteousFury ? ` Improved Righteous Fury: you take ${Math.round(100 * D.improvedRighteousFury * T(c).improvedRighteousFury)}% less damage while it is up.` : ''} Press again to turn it off.`,
    use: (c) => {
      if (c.aura(c.player, 'righteousFury')) { c.removeAura(c.player, 'righteousFury'); return; }
      righteousFury(c);
    },
  },
  {
    id: 'templarsBulwark', name: "Templar's Bulwark", icon: 'templarsBulwark', gcd: 0, target: 'self',
    cost: instant(D.templarsBulwark.mana),
    cooldown: (c) => D.templarsBulwark.cooldown - 30 * T(c).sacredDuty,
    requirements: (c) => talent('templarsBulwark', "Templar's Bulwark").requirements(c) ?? (c.aura(c.player, 'forbearance') ? 'You have Forbearance' : null),
    usable: (c) => T(c).templarsBulwark > 0,
    learned: (c) => T(c).templarsBulwark > 0,
    description: () => `A shield that absorbs damage equal to your maximum health for ${D.templarsBulwark.duration} sec. Off the global cooldown. Gives Forbearance for 1 min. Unlock your health in Settings to see it work.`,
    use: (c) => {
      const b = D.templarsBulwark;
      c.applyAura(c.player, { id: 'templarsBulwark', name: "Templar's Bulwark", icon: 'templarsBulwark', duration: b.duration, absorb: c.player.maxHealth * b.absorb });
      c.applyAura(c.player, { id: 'forbearance', name: 'Forbearance', icon: 'forbearance', duration: b.forbearance });
    },
  },
  {
    id: 'swiftJudgement', name: 'Swift Judgement', icon: 'swiftJudgement', gcd: 0, target: 'enemy', range: D.judgement.range,
    animation: 'cast',
    cooldown: D.swiftJudgement.cooldown,
    requirements: (c) => talent('swiftJudgement', 'Swift Judgement').requirements(c) ?? (currentSeal(c) ? null : 'You have no seal to judge'),
    usable: (c) => T(c).swiftJudgement > 0 && !!currentSeal(c),
    learned: (c) => T(c).swiftJudgement > 0,
    description: () => `A second Judgement (Oct 30 hotfix): unleashes your seal like Judgement and leaves it up, with its own ${D.swiftJudgement.cooldown / 60} min cooldown. No mana. Off the global cooldown.`,
    use: (c, t) => {
      judge(c, t!);
      c.count('swiftJudgements');
    },
  },
  {
    id: 'holyShock', name: 'Holy Shock', icon: 'holyShock', gcd: D.gcd, target: 'enemy', range: D.holyShock.range, noAutoAttack: true,
    animation: 'cast',
    projectile: { color: 0xffe680, speed: 40, style: 'holy' },
    cost: instant(D.holyShock.mana), cooldown: D.holyShock.cooldown,
    ...talent('holyShock', 'Holy Shock'),
    highlight: (c) => !!c.aura(c.player, 'divineFavor'),
    description: (c) => `Blasts the enemy for ${D.holyShock.min}-${D.holyShock.max} Holy damage plus spell power. Spell table${T(c).divinePrecision ? ` (Divine Precision +${divineHit(c)}% hit)` : ''}; crits for 1.5x. ${D.holyShock.cooldown} sec cooldown in WoW Forever (30 in Classic).`,
    use: (c, t) => {
      const h = D.holyShock;
      const favor = !!c.aura(c.player, 'divineFavor');
      if (favor) { c.removeAura(c.player, 'divineFavor'); c.count('divineFavorShocks'); }
      // Holy Power adds healing crit only since Oct 30, and Light's Vigil only works on allies.
      const outcome = spellRoll(c, { extraHit: divineHit(c), forceCrit: favor });
      const amount = holyDamage(c, t!, 'holyShock', between(c, h.min, h.max), h.coeff, outcome, { spellTable: true });
      c.deal({ target: t!, source: 'holyShock', outcome, school: 'holy', amount, white: false, spell: true });
    },
  },
  {
    id: 'divineFavor', name: 'Divine Favor', icon: 'divineFavor', gcd: 0, target: 'self',
    cost: () => D.divineFavor.mana, cooldown: D.divineFavor.cooldown,
    ...talent('divineFavor', 'Divine Favor'),
    highlight: (c) => !!c.aura(c.player, 'divineFavor'),
    description: () => 'Your next Holy Shock is a critical hit. Off the global cooldown.',
    use: (c) => { c.applyAura(c.player, { id: 'divineFavor', name: 'Divine Favor', icon: 'divineFavor', duration: Infinity }); },
  },
  {
    id: 'layOnHands', name: 'Lay on Hands', icon: 'layOnHands', gcd: D.gcd, target: 'self',
    animation: 'cast',
    cost: (c) => c.player.resource, cooldown: D.layOnHands.cooldown,
    description: () => 'Heals you for your maximum health and drains all your mana. 20 min cooldown in WoW Forever.',
    use: (c) => { c.player.health = c.player.maxHealth; },
  },
  {
    id: 'manaPotion', name: 'Major Mana Potion', icon: 'manaPotion', gcd: 0, target: 'self',
    cooldown: D.manaPotion.cooldown, cooldownGroup: 'potion',
    animation: 'drink',
    description: () => `Restores ${D.manaPotion.min} to ${D.manaPotion.max} mana.`,
    use: (c) => {
      const n = Math.round(between(c, D.manaPotion.min, D.manaPotion.max));
      c.gainMana(n);
      c.count('potionMana', n);
      note(c, `+${n} Mana`, 'resource');
    },
  },
];

function righteousFury(c: Combat): void {
  const r = D.righteousFury;
  const irf = T(c).improvedRighteousFury;
  c.applyAura(c.player, {
    id: 'righteousFury', name: 'Righteous Fury', icon: 'righteousFury', duration: r.duration,
    // All threat +80 % on top of Holy's +90 %: A_MOD_THREAT multiplies (WoWSims 0bc8bf0, build 71309). Improved Righteous
    // Fury: 4 % less damage taken a point since build 71309 (3 % before).
    threat: r.threat, schoolThreat: { holy: r.holyThreat }, damageTaken: irf ? 1 - D.improvedRighteousFury * irf : undefined,
  });
}

// ----------------------------------------------------------------- setup
const SEAL_SOURCES = ['sealOfRighteousness', 'sealOfCommand', 'sealOfFury'];
const JUDGEMENT_SOURCES = ['judgementOfRighteousness', 'judgementOfCommand', 'judgementOfFury'];

export function prepare(c: Combat): void {
  const t = T(c);
  const p = c.player;
  states.set(c, fresh());
  p.maxResource = Math.max(1, Number(c.options.mana ?? 4000));
  p.regenPerSecond = 0;
  c.manaLocked = !!c.options.lockMana;

  // Conviction: +2 % crit per point with attacks and spells since Oct 30 (Holy Power adds healing crit only now).
  c.mod.crit = 2 * t.conviction;
  c.mod.spellCrit = 2 * t.conviction;
  // Conviction's crit does not reach Hammer of Wrath, Judgement of Righteousness or Judgement of Fury while a melee weapon
  // is equipped; Judgement of Command keeps it (WoWSims 0bc8bf0, EV-0249).
  for (const id of ['hammerOfWrath', 'judgementOfRighteousness', 'judgementOfFury']) c.mod.critFor[id] = -2 * t.conviction;
  c.mod.hit = t.precision;
  // WoWSims' sheets leave talents out, so Toughness's armor, Anticipation's defense and Divine Strength's Strength go on top
  // (WoWSims 0bc8bf0); the older sims' sheet already counts them. Attributes come from your sheet, else the build's own
  // sheet's; a sheet without them gets no Strength, and all its armor counts as the items'.
  const b = buildById(c.options.build, specOf(c));
  if (b.source === WS) {
    const a = c.stats.attributes ?? b.stats.attributes;
    // Toughness raises the armor from items, not Agility's 2 a point.
    if (c.stats.tank) c.mod.tankArmorFlat += Math.max(0, c.stats.tank.armor - 2 * (a?.agility ?? 0)) * D.toughness * t.toughness;
    c.mod.tankDefense += D.anticipation * t.anticipation;
    c.mod.attackPower += (a?.strength ?? 0) * D.divineStrength * t.divineStrength * D.strengthAp;
  }
  // Two-Handed Weapon Specialization: +2 % Physical and Holy damage per point (Holy since build 70755, in holyDamage) and
  // 7/14/20 % less threat with a two-hander. One-Handed Weapon Specialization is gone.
  const twoHand = twoHanded(c) ? t.twoHandedWeaponSpecialization : 0;
  c.mod.physicalDamage = 1 + 0.02 * twoHand;
  c.mod.threat = 1 - [0, 0.07, 0.14, 0.2][twoHand];
  const seals = 1 + 0.03 * t.improvedSeals;   // 3 % a point, 5 ranks since Oct 30
  const mult = (id: string, n: number) => { c.mod.damageFor[id] = (c.mod.damageFor[id] ?? 1) * n; };
  for (const id of [...SEAL_SOURCES, ...JUDGEMENT_SOURCES]) mult(id, seals);
  mult('holyStrike', 1 + 0.2 * t.sacredArbiter);
  c.mod.threatFor = { holyShield: D.holyShield.threat, shieldswornStrike: D.holyShield.threat, holyStrike: 1 + 0.1 * t.ironCreed };   // Iron Creed 10 % a point since Oct 30

  c.registerSource('judgementOfRighteousness', 'Judgement of Righteousness', 'sealOfRighteousness');
  c.registerSource('judgementOfCommand', 'Judgement of Command', 'sealOfCommand');
  c.registerSource('judgementOfFury', 'Judgement of Fury', 'sealOfFury');
  c.registerSource('shieldswornStrike', 'Holy Shield (Shieldsworn)', 'holyShield');
  c.trackedAuras.push('holyShield', 'righteousFury', 'vengeance');
  c.trackedTargetAuras.push('consecration', 'consecratedGround');
  if (c.spec.tank) righteousFury(c); // on before the pull

  // Landed weapon strikes: Vindication; white swings carry the seal and Unsealed Wrath's stored copies.
  c.onHit.push((hit: Hit) => {
    const v = D.vindication;
    if (t.vindication && (hit.white || hit.weaponStrike) && roll(c, ((v.ppm * c.stats.mainHand.speed) / 60) * 100)) {
      if (!roll(c, Math.max(0, c.rules.spellMiss - c.totalHit()))) {
        c.applyAura(hit.target, { id: 'vindication', name: 'Vindication', icon: 'vindication', duration: v.duration, apReduction: v.apPerRank * t.vindication });
      }
    }
    // Windfury Totem's strike carries the seal, but Unsealed Wrath does not hear it (WoWSims 161a620).
    const totem = hit.source === 'windfuryTotem';
    if (!hit.white && !totem) return;
    if (!totem) c.count('whiteLanded');
    const now = currentSeal(c);
    if (now) sealProc(c, hit.target, now);
    if (totem || !t.unsealedWrath || !now) return;
    // Unsealed Wrath (Oct 30): a swing with another seal releases the stored copies, each with its seal's normal chance
    // (the yard's reading: Seal of Command's 1 s cooldown does not stop them); then the swing stores a copy of the seal it carried.
    const s = state(c);
    const kept = storedSeal(c);
    if (kept && kept.seal !== now) {
      c.removeAura(c.player, 'unsealedWrath');
      for (let k = 0; k < kept.stacks; k++) sealProc(c, hit.target, kept.seal, { stored: true });
      c.count('twistedSwings');
      c.count('storedSeals', kept.stacks);
    }
    const stacks = kept && kept.seal === now ? Math.min(D.unsealedWrath.stacks, kept.stacks + 1) : 1;
    s.stored = now;
    c.applyAura(c.player, { id: 'unsealedWrath', name: `Unsealed Wrath (${SEAL_NAMES[now]})`, icon: now, duration: D.unsealedWrath.duration, stacks });
  });

  // Vengeance: any non-periodic crit stacks up to 5 times (+1/2/3 % Physical and Holy per stack). The stack comes after
  // that hit's procs, so a crit swing's seal hit and the copies it releases are priced on the stacks from before the crit
  // (WoWSims 933a712, RunAfterCurrentEvent; EV-0224).
  c.afterDamage.push((hit: Hit) => {
    if (hit.outcome !== 'crit' || hit.periodic || !t.vengeance) return;
    c.schedule(c.t, () => {
      const stacks = Math.min(D.vengeance.stacks, (c.aura(c.player, 'vengeance')?.stacks ?? 0) + 1);
      c.applyAura(c.player, { id: 'vengeance', name: 'Vengeance', icon: 'vengeance', duration: D.vengeance.duration, stacks, damageDone: 1 + 0.01 * t.vengeance * stacks });
    });
  });

  // The attacking dummy: Holy Shield, Redoubt, Reckoning and Shield Specialization.
  c.onIncoming.push((i: Incoming) => {
    const s = state(c);
    // Every melee attack taken rolls it, avoided ones too (WoWSims 161a620, from logs).
    if (t.redoubt && roll(c, D.redoubt.chance)) {
      const r = D.redoubt;
      c.removeAura(p, 'redoubt');
      c.mod.block += r.block * t.redoubt;
      c.applyAura(p, { id: 'redoubt', name: 'Redoubt', icon: 'redoubt', duration: r.duration, stacks: r.blocks, onRemove: (cc) => { cc.mod.block -= r.block * t.redoubt; } });
      c.count('redoubt');
    }
    if (i.outcome === 'block') {
      const hs = c.aura(p, 'holyShield');
      if (hs) {
        holyShieldHit(c, i.attacker);
        hs.stacks = (hs.stacks ?? 1) - 1;
        if (hs.stacks <= 0) c.removeAura(p, 'holyShield');
      }
      const rd = c.aura(p, 'redoubt');
      if (rd) {
        rd.stacks = (rd.stacks ?? 1) - 1;
        if (rd.stacks <= 0) c.removeAura(p, 'redoubt');
      }
      shieldSpecMana(c);
    }
    // Reckoning (Oct 15, Classic again): a block (8 % per point, at most once per 1.5 s) or a crit taken
    // (20 % per point) stores a charge, up to 4. Your next swing fires them all.
    const block = i.outcome === 'block';
    const chance = block ? D.reckoning.onBlock : i.outcome === 'crit' ? D.reckoning.onCrit : 0;
    if (chance && t.reckoning && (!block || c.t - s.lastReckoning >= D.reckoning.icd) && roll(c, chance * t.reckoning)) {
      if (block) s.lastReckoning = c.t;
      c.addStack(p, { id: 'reckoning', name: 'Reckoning', icon: 'reckoning', duration: Infinity }, D.reckoning.charges);
    }
  });
  // The stored Reckoning charges go off right after your next main-hand swing, hit or miss, without resetting the swing timer.
  c.afterDamage.push((hit: Hit) => {
    const s = state(c);
    // Windfury Totem's strike, landed or not, takes the charges and swings none of them (WoWSims 161a620).
    if (hit.source === 'windfuryTotem' && c.aura(p, 'reckoning')) { c.removeAura(p, 'reckoning'); c.count('reckoningLost'); return; }
    if (s.releasing || !hit.white || hit.source !== 'melee_mh') return;
    const n = c.aura(p, 'reckoning')?.stacks ?? 0;
    if (!n) return;
    c.removeAura(p, 'reckoning');
    c.schedule(c.t, () => {
      s.releasing = true;
      for (let k = 0; k < n && hit.target.health > 0; k++) c.whiteHit('main', hit.target);
      s.releasing = false;
      c.count('reckoning', n);
      note(c, n > 1 ? `Reckoning x${n}!` : 'Reckoning!');
    });
  });
}

// ------------------------------------------------------- practice helpers
export function chances(c: Combat): { title: string; rows: [string, string][] }[] {
  const tl = T(c);
  const pct = (n: number) => `${Math.max(0, Math.min(100, n)).toFixed(1)}%`;
  const r = c.rules;
  const hit = c.totalHit();
  const w = c.stats.mainHand;
  const procs: [string, string][] = [];
  if (tl.sealOfCommand) procs.push(['Seal of Command per landed white swing', `${pct(((D.sealOfCommand.ppm * w.speed) / 60) * 100)} (7 per minute, 1 s cooldown)`]);
  procs.push(['Seal of Righteousness', 'every landed white swing; rolls only for a crit']);
  if (tl.unsealedWrath) procs.push(['Unsealed Wrath', `each landed swing stores a copy of your seal (up to ${D.unsealedWrath.stacks}, ${D.unsealedWrath.duration} s); a swing with another seal gives each copy its normal chance`]);
  if (tl.vengeance) procs.push(['Vengeance after any crit', `+${tl.vengeance}% Physical and Holy per stack, ${D.vengeance.stacks} stacks, 30 s`]);
  if (tl.vindication) procs.push(['Vindication per landed swing or melee special (5 a minute)', `${pct(((D.vindication.ppm * w.speed) / 60) * 100)}: the dummy -${D.vindication.apPerRank * tl.vindication} attack power if it lands (spell hit)`]);
  if (tl.reckoning) procs.push(['Reckoning: a charge after a block / a crit taken', `${D.reckoning.onBlock * tl.reckoning}% / ${D.reckoning.onCrit * tl.reckoning}% (blocks at most once per 1.5 s); up to ${D.reckoning.charges}, all fired by your next swing`]);
  if (tl.redoubt) procs.push(['Redoubt: +block after a hit taken', `${D.redoubt.chance}% for +${D.redoubt.block * tl.redoubt}% block (10 s or 5 blocks)`]);
  if (tl.shieldSpecialization) procs.push([`Shield Specialization: ${D.shieldSpecialization.manaPct * 100}% of your mana on a block`, `${50 * tl.shieldSpecialization}%, 3 s cooldown${tl.shieldsworn ? '; Shieldsworn Holy Strikes skip the cooldown' : ''}`]);
  if (c.raid.has('judgementOfWisdom')) procs.push(['Judgement of Wisdom: +59 mana', '50% per landed hit or direct spell']);
  const spells: [string, string][] = [
    [`Seal procs, ${tl.conviction ? 'Judgement of Command' : 'Judgements'}: crit (melee table)`, pct(c.critChance('sealOfRighteousness'))],
    ['Holy Strike crit', pct(c.critChance('holyStrike'))],
  ];
  if (tl.conviction) spells.push(['Hammer of Wrath, Judgements of Righteousness and Fury: crit (Conviction does not reach them)', pct(c.critChance('judgementOfRighteousness'))]);
  if (tl.holyShock) {
    spells.push(['Holy Shock: miss / crit', `${pct(Math.max(0, r.spellMiss - hit - divineHit(c)))} / ${pct(c.spellCritChance())} (Divine Favor: 100%)`]);
  }
  const groups = [
    {
      title: 'Your attacks',
      rows: [
        ['Melee crit (gear + talents, minus 4.8% vs a +3 boss)', pct(c.critChance('melee_mh'))],
        ['Auto attack: miss / dodge / glancing', `${pct(r.specialMiss - hit)} / ${pct(c.dodgeChance())} / ${pct(r.glanceChance)}`],
        ['Parry and block if you stand in front', `${pct(r.parryFromFront)} / 5.0%`],
      ] as [string, string][],
    },
    { title: 'Holy damage', rows: spells },
    { title: 'Procs', rows: procs },
    {
      title: 'Rhythm',
      rows: [
        ['Global cooldown', '1.5 s (Hammer of Wrath 1.0 s); Judgement is off the GCD'],
        ['Weapon swing', `${w.speed.toFixed(1)} s`],
        ['Judgement cooldown', `${D.judgement.cooldown - tl.improvedJudgement} s; your seal stays up`],
        ['Mana regeneration now', `${regen(c).toFixed(1)} per second (Spirit stops 5 s after you spend mana${tl.reverence ? `; Reverence keeps ${15 * tl.reverence}%` : ''})`],
      ] as [string, string][],
    },
  ];
  if (c.stats.tank) {
    const tbl = c.enemyTable(c.target ?? c.targets[0]);
    const tank = c.stats.tank;
    groups.push({
      title: 'The attacking dummy against you',
      rows: [
        ['Miss / dodge / parry / block', `${pct(tbl.miss)} / ${pct(tbl.dodge)} / ${pct(tbl.parry)} / ${pct(tbl.block)}`],
        ['Block with Holy Shield', pct(tank.block + D.holyShield.block - 0.6)],
        ['Crit / crushing blow', `${pct(tbl.crit)} / ${pct(tbl.crush)}`],
        ['Your armor reduces its damage by', pct(c.playerArmorReduction() * 100)],
      ],
    });
  }
  return groups;
}

/** How often an ability was used compared with its cooldown, 0 to 1. */
export function onCooldown(c: Combat, id: string, cooldown: number): number {
  const time = c.counters.combatTime ?? 0;
  const row = c.meter.rows.get(id);
  const casts = row ? row.hits + row.misses : 0;
  return time > 0 ? Math.min(1, (casts * cooldown) / time) : 0;
}

export const SOURCES = [
  { label: 'wow-forever-sim (retired)', url: 'https://github.com/gunba/wow-forever-sim' },
  { label: 'foreversim', url: 'https://github.com/laurencestokes/foreversim' },
];
