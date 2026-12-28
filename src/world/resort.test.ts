import { describe, expect, it } from 'vitest';
import {
  PISTES,
  pisteById,
  pisteCoords,
  pisteCurveOffset,
  pisteFinishAlong,
  pisteLength,
  pistePoint,
  pisteRoller,
  pisteStart,
} from './pistes';
import { createResortTerrain } from './resort';
import { TERRAIN_TUNING } from './terrain';

describe('station', () => {
  it('a un sommet unique et déterministe', () => {
    const terrain = createResortTerrain();
    const summit = terrain.spawnPoint();
    expect(summit).toEqual({
      x: 0,
      y: TERRAIN_TUNING.resortSummitHeight,
      z: 0,
    });
    expect(terrain.rawHeight(0, 0)).toBe(TERRAIN_TUNING.resortSummitHeight);
    expect(terrain.nearestPeak(120, -40)).toEqual(summit);
  });

  it('quatre pistes distinctes, de la verte à la noire', () => {
    expect(PISTES.map((p) => p.id)).toEqual(['green', 'blue', 'red', 'black']);
    for (let i = 1; i < PISTES.length; i++) {
      expect(PISTES[i].slope).toBeGreaterThan(PISTES[i - 1].slope);
      expect(PISTES[i].halfWidth).toBeLessThan(PISTES[i - 1].halfWidth);
    }
    expect(new Set(PISTES.map((p) => p.angle)).size).toBe(4);
    expect(pisteById('red').id).toBe('red');
  });

  it('chaque piste descend du sommet jusqu’au pied de la montagne', () => {
    const terrain = createResortTerrain();
    const base = TERRAIN_TUNING.resortBaseHeight;
    for (const piste of PISTES) {
      const length = pisteLength(piste);
      const start = pisteStart(terrain, piste);
      expect(start.y).toBeGreaterThan(TERRAIN_TUNING.treeLine + 50);
      const end = pistePoint(piste, length, 0);
      const endY = terrain.groundHeight(end.x, end.z);
      expect(Math.abs(endY - base)).toBeLessThan(1.5);

      const a = pistePoint(piste, 30, 0);
      const b = pistePoint(piste, 100, 0);
      const measuredSlope =
        (terrain.groundHeight(a.x, a.z) - terrain.groundHeight(b.x, b.z)) / 70;
      expect(measuredSlope).toBeGreaterThan(piste.slope * 0.75);
      expect(measuredSlope).toBeLessThan(piste.slope * 1.15);
    }
  });

  it('les pistes serpentent et portent des bosses qui s’annulent aux bouts', () => {
    for (const piste of PISTES) {
      const length = pisteLength(piste);
      expect(pisteCurveOffset(piste, 0)).toBe(0);
      expect(pisteCurveOffset(piste, length)).toBe(0);
      expect(pisteRoller(piste, 0)).toBe(0);
      expect(pisteRoller(piste, length)).toBe(0);
      let maxOffset = 0;
      let maxRoller = 0;
      for (let along = 1; along < length; along += 1) {
        maxOffset = Math.max(maxOffset, Math.abs(pisteCurveOffset(piste, along)));
        maxRoller = Math.max(maxRoller, Math.abs(pisteRoller(piste, along)));
        if (along === 40) {
          const point = pistePoint(piste, along, 0);
          const coords = pisteCoords(piste, point.x, point.z);
          expect(coords.along).toBeCloseTo(along, 4);
          expect(coords.side).toBeCloseTo(0, 4);
        }
      }
      expect(maxOffset).toBeGreaterThan(piste.curveAmplitude * 0.35);
      expect(maxRoller).toBeGreaterThan(piste.rollerAmplitude * 0.5);
      expect(pisteFinishAlong(piste)).toBeLessThan(length);
    }
  });

  it('les pistes vertes, bleues et rouges sont dégagées', () => {
    const terrain = createResortTerrain();
    for (const piste of PISTES.filter((p) => p.id !== 'black')) {
      const length = Math.min(pisteLength(piste), 180);
      for (let along = 10; along < length; along += 10) {
        for (const side of [-piste.halfWidth + 2, 0, piste.halfWidth - 2]) {
          const point = pistePoint(piste, along, side);
          expect(terrain.objectsNear(point.x, point.z, 0.01)).toEqual([]);
        }
      }
    }
  });

  it('la piste noire garde des rochers après le départ', () => {
    const terrain = createResortTerrain();
    const black = pisteById('black');
    const start = pisteStart(terrain, black);
    expect(terrain.objectsNear(start.x, start.z, 2)).toEqual([]);
    const rocks = new Set<string>();
    for (let along = TERRAIN_TUNING.resortBlackRockStart; along < pisteLength(black); along += 1) {
      for (let side = -black.halfWidth + 1; side < black.halfWidth; side += 1) {
        const point = pistePoint(black, along, side);
        for (const object of terrain.objectsNear(point.x, point.z, 0.01)) {
          if (object.kind === 'rock') rocks.add(`${object.x},${object.z}`);
        }
      }
    }
    expect(rocks.size).toBeGreaterThan(0);
  });
});
