import type { Unit } from '../src/engine/types';
/** Just enough of a unit to stand on the turntable. */
export const newUnit = (id: number, x: number, z: number, facing: number) => ({ id, x, z, facing, health: 1, maxHealth: 1, radius: 1.2, name: '' }) as unknown as Unit;
