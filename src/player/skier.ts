import * as THREE from 'three';
import type { Ground, SkiInput, SkiState } from './skiPhysics';

export const SKIER_COLORS = {
  suit: 0xd6453d,
  pants: 0x1d3557,
  skis: 0xf4c430,
  skin: 0xf0c8a0,
  helmet: 0x263238,
  poles: 0x90a4ae,
  shadow: 0x0b1a2a,
} as const;

const POSE_TAU = 0.08;
const GRACE_BLINK_PERIOD = 0.12;
const SHADOW_RADIUS = 0.55;
const SHADOW_OPACITY = 0.32;
const SHADOW_FADE_HEIGHT = 3;
const SHADOW_MIN_FACTOR = 0.15;
const PUSH_PHASE_RATE = 10;
const MAX_LEAN = 0.38;

export interface Skier {
  group: THREE.Group;
  update(state: SkiState, input: SkiInput, dt: number): void;
}

function damp(current: number, target: number, dt: number, tau: number): number {
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

export function createSkier(
  ground?: Pick<Ground, 'groundHeight'> & Partial<Pick<Ground, 'groundNormal'>>,
): Skier {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const material = (color: number): THREE.MeshLambertMaterial =>
    new THREE.MeshLambertMaterial({ color });
  const mats = {
    suit: material(SKIER_COLORS.suit),
    pants: material(SKIER_COLORS.pants),
    skis: material(SKIER_COLORS.skis),
    skin: material(SKIER_COLORS.skin),
    helmet: material(SKIER_COLORS.helmet),
    poles: material(SKIER_COLORS.poles),
  };

  const addBox = (
    parent: THREE.Object3D,
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(box, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // Skis stay on the snow while the rig crouches or bends.
  addBox(body, mats.skis, 0.12, 0.05, 1.7, -0.18, 0.05, 0);
  addBox(body, mats.skis, 0.12, 0.05, 1.7, 0.18, 0.05, 0);

  const rig = new THREE.Group();
  body.add(rig);

  const torso = new THREE.Group();
  torso.position.y = 0.84;
  rig.add(torso);
  addBox(torso, mats.suit, 0.42, 0.62, 0.26, 0, 0.31, 0);
  addBox(torso, mats.skin, 0.26, 0.26, 0.26, 0, 0.77, 0);
  addBox(torso, mats.helmet, 0.3, 0.14, 0.3, 0, 0.9, 0);

  const armL = new THREE.Group();
  armL.position.set(0.29, 0.52, 0);
  torso.add(armL);
  addBox(armL, mats.suit, 0.12, 0.44, 0.12, 0, -0.22, 0);
  addBox(armL, mats.poles, 0.035, 0.95, 0.035, 0, -0.68, 0.02);

  const armR = new THREE.Group();
  armR.position.set(-0.29, 0.52, 0);
  torso.add(armR);
  addBox(armR, mats.suit, 0.12, 0.44, 0.12, 0, -0.22, 0);
  addBox(armR, mats.poles, 0.035, 0.95, 0.035, 0, -0.68, 0.02);

  const legL = new THREE.Group();
  legL.position.set(0.13, 0.84, 0);
  rig.add(legL);
  addBox(legL, mats.pants, 0.16, 0.72, 0.18, 0, -0.36, 0);

  const legR = new THREE.Group();
  legR.position.set(-0.13, 0.84, 0);
  rig.add(legR);
  addBox(legR, mats.pants, 0.16, 0.72, 0.18, 0, -0.36, 0);

  // Stretch each leg from hip to ski with matching lower-leg blocks.
  addBox(legL, mats.pants, 0.17, 0.2, 0.2, 0, -0.74, 0.06);
  addBox(legR, mats.pants, 0.17, 0.2, 0.2, 0, -0.74, 0.06);

  const shadowMaterial = new THREE.MeshBasicMaterial({
    color: SKIER_COLORS.shadow,
    transparent: true,
    opacity: SHADOW_OPACITY,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(SHADOW_RADIUS, 20),
    shadowMaterial,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  let tuckT = 0;
  let airT = 0;
  let crashT = 0;
  let pushT = 0;
  let lean = 0;
  let phase = 0;
  const forward = new THREE.Vector3();
  const sideAxis = new THREE.Vector3();
  const normalAxis = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  const update = (state: SkiState, input: SkiInput, dt: number): void => {
    group.position.set(state.pos.x, state.pos.y, state.pos.z);
    const n = ground?.groundNormal
      ? ground.groundNormal(state.pos.x, state.pos.z)
      : { x: 0, y: 1, z: 0 };
    normalAxis.set(n.x, n.y, n.z).normalize();
    forward.set(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    forward.addScaledVector(normalAxis, -forward.dot(normalAxis)).normalize();
    sideAxis.crossVectors(normalAxis, forward).normalize();
    basis.makeBasis(sideAxis, normalAxis, forward);
    group.quaternion.setFromRotationMatrix(basis);

    const grounded = state.grounded && state.crashTimer <= 0;
    const hSpeed = Math.hypot(state.vel.x, state.vel.z);
    const leanTarget =
      grounded
        ? Math.max(-1, Math.min(1, input.steer)) *
          Math.min(1, hSpeed / 15) *
          MAX_LEAN
        : 0;
    lean = damp(lean, leanTarget, dt, POSE_TAU);
    tuckT = damp(tuckT, grounded && input.tuck ? 1 : 0, dt, POSE_TAU);
    airT = damp(airT, !state.grounded && state.crashTimer <= 0 ? 1 : 0, dt, POSE_TAU);
    crashT = damp(crashT, state.crashTimer > 0 ? 1 : 0, dt, POSE_TAU);
    pushT = damp(
      pushT,
      grounded && input.push ? 1 : 0,
      dt,
      POSE_TAU,
    );
    if (grounded && input.push) phase += dt * PUSH_PHASE_RATE;
    const swing = Math.sin(phase) * 0.75 * pushT;

    body.rotation.z = lean - crashT * 1.45;
    body.rotation.x = crashT * 0.12;
    body.position.y = crashT * 0.22;
    rig.position.y = -tuckT * 0.14 - airT * 0.04;
    torso.rotation.x = tuckT * 0.65 + airT * 0.2 + pushT * 0.12;
    torso.rotation.y = -swing * 0.12;
    armL.rotation.x = -0.25 - tuckT * 0.85 - airT * 0.45 + swing;
    armR.rotation.x = -0.25 - tuckT * 0.85 - airT * 0.45 - swing;
    legL.rotation.x = -airT * 0.95 - tuckT * 0.35;
    legR.rotation.x = -airT * 0.95 - tuckT * 0.35;

    const groundY = ground ? ground.groundHeight(state.pos.x, state.pos.z) : state.pos.y;
    const height = Math.max(0, state.pos.y - groundY);
    const fade = Math.max(SHADOW_MIN_FACTOR, 1 - height / SHADOW_FADE_HEIGHT);
    shadow.position.y = groundY - state.pos.y + 0.04;
    shadowMaterial.opacity = SHADOW_OPACITY * fade;
    shadow.visible = state.crashTimer <= 0 || crashT < 0.5;

    const blink =
      state.graceTimer > 0 &&
      Math.floor(state.graceTimer / GRACE_BLINK_PERIOD) % 2 === 0;
    body.visible = !blink;
  };

  return { group, update };
}
