// Every figure of Hyjal Summit by name, with its size in the yard.
import type { EnemyView } from './enemy';
import type { Unit } from '../engine/types';
import * as low from './hyjal-bosses';
import * as high from './hyjal-peaks';
import { Creature, type Sculpt } from './sculpt';

const figures: Record<string, [Sculpt, number]> = {
  bandalar: [low.bandalar, 0.92], treant: [low.treant(), 0.8],
  gloomlurker: [low.gloomlurker, 0.95], foglurker: [low.gloomlurker, 0.38], horror: [low.horror, 0.8],
  gharalis: [low.gharalis, 1], kathris: [low.kathris, 0.95], soul: [low.soul, 1],
  ancient: [low.ancient, 0.82], fungus: [low.fungus, 1],
  vaelorian: [low.vaelorian, 0.95], demon: [low.vaelorianDemon, 0.9], basaltus: [low.basaltus, 0.95], astraea: [low.astraea, 0.95],
  archer: [low.nightElf({ cloth: 0x3f5a86, armor: 0x6a7fae, hair: 0xdfe6ff, weapon: 'bow' }), 1],
  huntress: [low.nightElf({ cloth: 0x5a3f7a, armor: 0x8f7ab8, hair: 0x7fd0c0, weapon: 'glaive' }), 1],
  talon: [low.nightElf({ cloth: 0x2f4a4e, armor: 0x5f7a6a, hair: 0x3a3048, weapon: 'staff' }), 1],
  sapling: [low.treant(0x7a8f4a, 0x7a5f40, 0xffc861), 0.62],
  sylvestris: [high.sylvestris, 0.95], stormwraith: [high.stormwraith, 0.95],
  anara: [high.anara, 0.98],
  minderel: [high.minderel, 0.95], alaro: [high.bear({ fur: 0xdfe8f0, dark: 0xa9bccb, marks: 0x7fdcff, size: 1.35 }), 1],
  claw: [high.bear({ fur: 0x6a4a30, dark: 0x3f2c1e, size: 0.72 }), 1],
  sylandris: [low.nightElf({ cloth: 0x274b6b, armor: 0x7f9fd0, hair: 0xe9f3ff, weapon: 'glaive', h: 3.6 }), 1],
  aelandra: [low.nightElf({ cloth: 0x4a2f6b, armor: 0xb088d0, hair: 0x9fe6d8, weapon: 'glaive', h: 3.6 }), 1],
  stillwind: [high.stillwind, 0.92],
  ashleaf: [high.ashleaf, 1], starsong: [high.starsong, 0.92], sendariel: [high.sendariel, 0.92], whisperwind: [high.whisperwind, 0.92],
  thorntreant: [low.treant(0x8a5a2a, 0x4a3826, 0xff9a3c), 0.7],
  nythus: [high.nythus, 0.95], bramble: [high.bramble, 1],
  king: [high.wildKing, 0.9], wildform: [high.wildForm, 0.85], kingspider: [high.kingSpider, 1], kinglizard: [high.kingLizard, 1], kingraven: [high.kingRaven, 0.95],
  tomb: [high.tomb, 1], spirit: [high.spirit, 1],
};
export const figureNames = Object.keys(figures);

export interface Figurine extends EnemyView { casting?: boolean; unit?: Unit }

/** The raid around you: plain fighters and casters in their classes' colors. */
const LOOKS: [cloth: number, metal: number, hair: number, weapon: 'staff' | 'blade' | 'bow'][] = [
  [0x7a5a3a, 0xc79c6e, 0x3a2a20, 'blade'], [0x8a7a2f, 0xfff569, 0x5a3a22, 'blade'], [0x8a3f62, 0xf58cba, 0xd9b26a, 'blade'], [0x2a4f8a, 0x6f9fe0, 0x1f1a18, 'blade'],
  [0x3f6a8a, 0x69ccf0, 0x8a5a2a, 'staff'], [0x5a4a86, 0x9482c9, 0x2a2430, 'staff'], [0x4a6a34, 0xabd473, 0x6a4a2a, 'bow'], [0xb9b9c4, 0xffffff, 0xc9a060, 'staff'],
];
export function raider(i: number): Creature {
  const [cloth, metal, hair, weapon] = LOOKS[i % LOOKS.length];
  const unit = { id: 5000 + i, x: 0, z: 0, facing: 0, health: 1, maxHealth: 1, radius: 0.4, name: '' } as unknown as Unit;
  return new Creature(unit, low.raider(cloth, metal, hair, weapon), 1);
}

export function figure(name: string, unit: Unit): Figurine {
  const [sculpt, scale] = figures[name] ?? figures.treant;
  return new Creature(unit, sculpt, scale);
}
