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
  curveAmplitude: number;
  curveWaves: number;
  rollerAmplitude: number;
  rollerCount: number;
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
    detail: 'Facile · large, douce et sinueuse',
    color: 0x2f9e4f,
    cssColor: '#45b565',
    angle: 0,
    slope: 0.3,
    halfWidth: 20,
    curveAmplitude: 18,
    curveWaves: 1,
    rollerAmplitude: 0.35,
    rollerCount: 4,
  },
  {
    id: 'blue',
    label: 'Piste bleue',
    detail: 'Intermédiaire · courbes et bosses',
    color: 0x2f6fd0,
    cssColor: '#4b8fe8',
    angle: Math.PI / 2,
    slope: 0.48,
    halfWidth: 15,
    curveAmplitude: 14,
    curveWaves: 2,
    rollerAmplitude: 0.7,
    rollerCount: 5,
  },
  {
    id: 'red',
    label: 'Piste rouge',
    detail: 'Difficile · virages serrés et sauts',
    color: 0xd63b32,
    cssColor: '#ef5a4f',
    angle: Math.PI,
    slope: 0.72,
    halfWidth: 11,
    curveAmplitude: 9,
    curveWaves: 2,
    rollerAmplitude: 1,
    rollerCount: 6,
  },
  {
    id: 'black',
    label: 'Piste noire',
    detail: 'Expert · raide, étroite et rocailleuse',
    color: 0x1c1f26,
    cssColor: '#3a3f4b',
    angle: -Math.PI / 2,
    slope: 0.95,
    halfWidth: 7,
    curveAmplitude: 5.5,
    curveWaves: 3,
    rollerAmplitude: 1.2,
    rollerCount: 5,
  },
];

export const PISTE_START_OFFSET = 8;
export const PISTE_FINISH_OFFSET = 4;

const TAU = Math.PI * 2;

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

export function pisteFinishAlong(piste: Piste): number {
  return pisteLength(piste) - PISTE_FINISH_OFFSET;
}

// Décalage latéral du centre de la piste : sinusoïde amortie aux deux bouts
// pour que le départ et l'arrivée restent alignés sur l'axe cardinal.
export function pisteCurveOffset(piste: Piste, along: number): number {
  const t = along / pisteLength(piste);
  if (t <= 0 || t >= 1) return 0;
  return (
    piste.curveAmplitude *
    Math.sin(TAU * piste.curveWaves * t) *
    Math.sin(Math.PI * t)
  );
}

export function pisteCoords(
  piste: Piste,
  x: number,
  z: number,
): { along: number; side: number } {
  const sin = Math.sin(piste.angle);
  const cos = Math.cos(piste.angle);
  const along = x * sin + z * cos;
  const side = -x * cos + z * sin - pisteCurveOffset(piste, along);
  return { along, side };
}

export function pistePoint(
  piste: Piste,
  along: number,
  side: number,
): { x: number; z: number } {
  const sin = Math.sin(piste.angle);
  const cos = Math.cos(piste.angle);
  const lateral = pisteCurveOffset(piste, along) + side;
  return { x: sin * along - cos * lateral, z: cos * along + sin * lateral };
}

export function pisteStart(
  terrain: { groundHeight(x: number, z: number): number },
  piste: Piste,
): Vec3 {
  const point = pistePoint(piste, PISTE_START_OFFSET, 0);
  return { x: point.x, y: terrain.groundHeight(point.x, point.z), z: point.z };
}

// Bosses le long de la piste : amplitude nulle au départ et à l'arrivée,
// pente de la bosse toujours inférieure à la pente de la piste.
export function pisteRoller(piste: Piste, along: number): number {
  const t = along / pisteLength(piste);
  if (t <= 0 || t >= 1) return 0;
  return (
    piste.rollerAmplitude *
    Math.sin(TAU * piste.rollerCount * t) *
    Math.sin(Math.PI * t)
  );
}

export function pisteAt(x: number, z: number, margin = 0): PisteHit | null {
  for (const piste of PISTES) {
    const { along, side } = pisteCoords(piste, x, z);
    if (along < 0 || along > pisteLength(piste) + margin) continue;
    if (Math.abs(side) > piste.halfWidth + margin) continue;
    return { piste, along, side };
  }
  return null;
}
