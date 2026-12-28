import * as THREE from 'three';

const STATS_KEY = 'F3';
const STATS_INTERVAL_MS = 250;

export interface Stats {
  handleKey(event: KeyboardEvent): void;
  update(
    now: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    material: THREE.Material,
  ): void;
}

export function createStats(): Stats {
  const panel = document.createElement('div');
  panel.className = 'hud-panel';
  panel.style.cssText =
    'display:none;left:50%;top:1rem;transform:translateX(-50%);align-items:center';
  document.getElementById('hud')?.appendChild(panel);
  let frames = 0;
  let start = performance.now();

  return {
    handleKey(event) {
      if (event.code !== STATS_KEY) return;
      event.preventDefault();
      panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
    },
    update(now, renderer, scene, material) {
      frames += 1;
      const elapsed = now - start;
      if (elapsed < STATS_INTERVAL_MS) return;
      if (panel.style.display !== 'none') {
        const fps = Math.round((frames * 1000) / elapsed);
        let chunkCount = 0;
        scene.traverse((object) => {
          if (object instanceof THREE.Mesh && object.material === material) {
            chunkCount += 1;
          }
        });
        const info = renderer.info.render;
        panel.textContent =
          `${fps} i/s · ${info.calls} appels · ${info.triangles} triangles · ${chunkCount} chunks`;
      }
      frames = 0;
      start = now;
    },
  };
}
