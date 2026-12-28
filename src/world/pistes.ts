import { TERRAIN_TUNING, type Vec3 } from './terrain';

export type PisteId = 'green' | 'blue' | 'red' | 'black';

export interface Piste {
  id: PisteId;
  label: string;
  detail: string;
  color: number;
  cssColor: string;
  angle: number;
  slope: number;
  halfWidth: number;
}

export interface PisteHit {
  piste: Piste;
  along: number;
  side: number;
}

export const PISTES: readonly Piste[] = [
  {
    id: 'green',
    label: 'Piste verte',
    detail: 'Facile · large et douce',
    color: 0x2f9e4f,
    cssColor: '#45b565',
    angle: 0,
    slope: 0.3,
    halfWidth: 20,
  },
  {
    id: 'blue',
    label: 'Piste bleue',
    detail: 'Intermédiaire · pente régulière',
    color: 0x2f6fd0,
    cssColor: '#4b8fe8',
    angle: Math.PI / 2,
    slope: 0.48,
    halfWidth: 15,
  },
  {
    id: 'red',
    label: 'Piste rouge',
    detail: 'Difficile · pente raide',
    color: 0xd63b32,
    cssColor: '#ef5a4f',
    angle: Math.PI,
    slope: 0.72,
    halfWidth: 11,
  },
  {
    id: 'black',
    label: 'Piste noire',
    detail: 'Expert · très raide, étroite et rocailleuse',
    color: 0x1c1f26,
    cssColor: '#3a3f4b',
    angle: -Math.PI / 2,
    slope: 0.95,
    halfWidth: 7,
  },
];

export const PISTE_START_OFFSET = 8;

export function pisteById(id: PisteId): Piste {
  const piste = PISTES.find((item) => item.id === id);
  if (!piste) throw new Error(`Piste inconnue : ${id}`);
  return piste;
}

export function pisteDrop(): number {
  return TERRAIN_TUNING.resortSummitHeight - TERRAIN_TUNING.resortBaseHeight;
}

export function pisteLength(piste: Piste): number {
  return pisteDrop() / piste.slope;
}

export function pisteStart(
  terrain: { groundHeight(x: number, z: number): number },
  piste: Piste,
): Vec3 {
  const point = pistePoint(piste, PISTE_START_OFFSET, 0);
  return { x: point.x, y: terrain.groundHeight(point.x, point.z), z: point.z };
}

// `side` est la distance vers la droite du cap de la piste.
export function pistePoint(
  piste: Piste,
  along: number,
  side: number,
): { x: number; z: number } {
  const sin = Math.sin(piste.angle);
  const cos = Math.cos(piste.angle);
  return { x: sin * along - cos * side, z: cos * along + sin * side };
}

export function pisteAt(x: number, z: number, margin = 0): PisteHit | null {
  for (const piste of PISTES) {
    const along = x * Math.sin(piste.angle) + z * Math.cos(piste.angle);
    if (along < 0 || along > pisteLength(piste) + margin) continue;
    const side = -x * Math.cos(piste.angle) + z * Math.sin(piste.angle);
    if (Math.abs(side) > piste.halfWidth + margin) continue;
    return { piste, along, side };
  }
  return null;
}
