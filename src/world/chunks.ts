import * as THREE from 'three';
import { tileUV } from '../render/textures';
import { RENDER_TUNING } from '../render/tuning';
import { buildChunkGeometry } from './mesher';
import type { Terrain, Vec3 } from './terrain';

interface LoadedChunk {
  cx: number;
  cz: number;
  mesh: THREE.Mesh;
}

interface PendingChunk {
  cx: number;
  cz: number;
  distanceSq: number;
}

export class ChunkManager {
  private readonly chunks = new Map<string, LoadedChunk>();
  private readonly group = new THREE.Group();

  constructor(
    scene: THREE.Scene,
    private terrain: Terrain,
    private readonly material: THREE.Material,
  ) {
    scene.add(this.group);
  }

  setTerrain(terrain: Terrain): void {
    if (terrain === this.terrain) return;
    this.terrain = terrain;
    for (const chunk of this.chunks.values()) {
      this.group.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
    }
    this.chunks.clear();
  }

  update(position: Vec3): void {
    const size = RENDER_TUNING.chunkSize;
    const radius = RENDER_TUNING.viewRadius;
    const centerCx = Math.floor(position.x / size);
    const centerCz = Math.floor(position.z / size);

    for (const [key, chunk] of this.chunks) {
      const dx = Math.abs(chunk.cx - centerCx);
      const dz = Math.abs(chunk.cz - centerCz);
      if (Math.max(dx, dz) <= radius + 1) continue;
      this.group.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      this.chunks.delete(key);
    }

    const pending: PendingChunk[] = [];
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const cx = centerCx + dx;
        const cz = centerCz + dz;
        if (this.chunks.has(`${cx},${cz}`)) continue;
        const ox = (cx + 0.5) * size - position.x;
        const oz = (cz + 0.5) * size - position.z;
        pending.push({ cx, cz, distanceSq: ox * ox + oz * oz });
      }
    }
    pending.sort((a, b) => a.distanceSq - b.distanceSq);

    const started = performance.now();
    let built = 0;
    for (const item of pending) {
      if (built >= RENDER_TUNING.chunksPerFrame) break;
      if (built > 0 && performance.now() - started >= RENDER_TUNING.meshBudgetMs) break;
      const geometry = buildChunkGeometry(this.terrain, item.cx, item.cz, tileUV);
      const mesh = new THREE.Mesh(geometry, this.material);
      this.group.add(mesh);
      this.chunks.set(`${item.cx},${item.cz}`, { cx: item.cx, cz: item.cz, mesh });
      built++;
    }
  }
}
