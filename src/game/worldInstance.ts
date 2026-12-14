import * as THREE from 'three';
import { evaluateDeathSequence } from './deathSequence';
import { LANE_CENTERS, SEGMENT_LENGTH } from './engine';
import { createGuardianRig, type GuardianRig } from './models/guardianModel';
import { createSonicRig, type RunnerVariant, type SonicRig } from './models/sonicModel';
import {
  createCollectibleMesh,
  createDistantMonuments,
  createObstacleMesh,
  createTrackSegment,
} from './models/worldModels';
import type { GameTextureSet } from './textures';
import type { ObstacleKind, PowerupKind, SimulationState } from './types';

const PARTICLE_POOL_SIZE = 72;
const SEGMENT_COUNT = 7;

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

export interface RunnerWorldInstance {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sonic: SonicRig;
  guardian: GuardianRig;
  clearDynamicMeshes: () => void;
  resetCamera: (isTitle: boolean) => void;
  emitParticles: (x: number, y: number, z: number, count: number, hexColor: number, spread?: number) => void;
  updateVisuals: (params: {
    sim: SimulationState;
    dt: number;
    elapsed: number;
    isTitle: boolean;
    isPlaying: boolean;
    scrollWater: boolean;
    deathElapsed?: number | null;
    onSwallow?: () => void;
  }) => void;
  dispose: () => void;
}

export function createRunnerWorld(options: {
  textures: GameTextureSet;
  envMap: THREE.Texture | null;
  variant: RunnerVariant;
  isSoftwareGl: boolean;
  initialAspect: number;
  initialIsTitle: boolean;
}): RunnerWorldInstance {
  const { textures, envMap, variant, isSoftwareGl, initialAspect, initialIsTitle } = options;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6ec3ee);
  scene.fog = new THREE.FogExp2(0x74c6ee, 0.0082);
  if (envMap) {
    scene.environment = envMap;
  }

  const camera = new THREE.PerspectiveCamera(62, initialAspect, 0.1, 260);

  // Warm/cool 3-point outdoor temple lighting
  const hemiLight = new THREE.HemisphereLight(0xa5e2ff, 0x3b4d2b, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d4, 2.0);
  sunLight.position.set(16, 28, 12);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 75;
  sunLight.shadow.camera.left = -16;
  sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -16;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
  rimLight.position.set(-14, 10, -24);
  scene.add(rimLight);

  // Coastal lagoon water plane
  const waterGeo = new THREE.PlaneGeometry(340, 340);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.waterAlbedo,
    roughness: 0.48,
    metalness: 0.12,
  });
  const waterPlane = new THREE.Mesh(waterGeo, waterMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.set(0, -5.5, -80);
  scene.add(waterPlane);

  // Distant horizon landmarks
  const monuments = createDistantMonuments();
  scene.add(monuments);

  // Pooled track segments
  const segments: THREE.Group[] = [];
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    const seg = createTrackSegment(textures);
    seg.position.z = 18 - i * SEGMENT_LENGTH;
    scene.add(seg);
    segments.push(seg);
  }

  // Runner & Frost-Magenta Yeti Chaser
  const sonic = createSonicRig(textures.contactShadow, variant);
  scene.add(sonic.root);

  const guardian = createGuardianRig(textures.contactShadow);
  guardian.root.position.set(1.45, 0, 4.6);
  scene.add(guardian.root);

  // Dynamic entity mesh registries
  const obstacleMeshes = new Map<number, THREE.Group>();
  const collectibleMeshes = new Map<number, THREE.Group>();

  const clearDynamicMeshes = () => {
    obstacleMeshes.forEach((m) => scene.remove(m));
    obstacleMeshes.clear();
    collectibleMeshes.forEach((m) => scene.remove(m));
    collectibleMeshes.clear();
  };

  // Pooled InstancedMesh Particle Ring Buffer (zero GC)
  const particleGeo = new THREE.OctahedronGeometry(0.16, 0);
  const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_POOL_SIZE);
  particleMesh.frustumCulled = false;
  scene.add(particleMesh);

  const particles: ParticleSlot[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    life: 0,
    maxLife: 0.4,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 0,
  }));
  let particleCursor = 0;

  const dummyMatrix = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3();
  const dummyColor = new THREE.Color();

  for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
    dummyPos.set(0, -100, 0);
    dummyScale.setScalar(0.001);
    dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
    particleMesh.setMatrixAt(i, dummyMatrix);
    particleMesh.setColorAt(i, dummyColor.setHex(0xfacc15));
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

  const emitParticles = (x: number, y: number, z: number, count: number, hexColor: number, spread = 5.5) => {
    dummyColor.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const slot = particles[particleCursor];
      particleCursor = (particleCursor + 1) % PARTICLE_POOL_SIZE;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.28 + Math.random() * 0.22;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = (Math.random() - 0.5) * spread;
      slot.vy = 2.5 + Math.random() * spread * 0.8;
      slot.vz = (Math.random() - 0.5) * spread + 3;
      slot.scale = 0.7 + Math.random() * 0.7;
      particleMesh.setColorAt(particleCursor, dummyColor);
    }
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
  };

  let camPosX = initialIsTitle ? 0.15 : 0;
  let camPosY = initialIsTitle ? 1.85 : 4.2;
  let camPosZ = initialIsTitle ? -4.3 : 6.5;
  let camLookX = 0;
  let camLookY = initialIsTitle ? 1.15 : 1.4;
  let camLookZ = initialIsTitle ? 0.5 : -10;
  let camFov = initialIsTitle ? 50 : 62;

  const resetCamera = (isTitle: boolean) => {
    camPosX = isTitle ? 0.15 : 0;
    camPosY = isTitle ? 1.85 : 4.2;
    camPosZ = isTitle ? -4.3 : 6.5;
    camLookX = 0;
    camLookY = isTitle ? 1.15 : 1.4;
    camLookZ = isTitle ? 0.5 : -10;
    camFov = isTitle ? 50 : 62;
  };

  const grabWorldPos = new THREE.Vector3();
  const mouthWorldPos = new THREE.Vector3();
  let swallowFired = false;

  const syncEntitiesToScene = (
    state: SimulationState,
    dt: number,
    elapsed: number,
    hideNearPlayer: boolean,
  ) => {
    const activeObsIds = new Set<number>();
    for (const obs of state.obstacles) {
      if (obs.smashed) continue;
      if (hideNearPlayer && obs.z > -5.2 && obs.z < 2.8) continue;
      activeObsIds.add(obs.id);
      let mesh = obstacleMeshes.get(obs.id);
      if (!mesh) {
        mesh = createObstacleMesh(obs.kind as ObstacleKind, textures);
        scene.add(mesh);
        obstacleMeshes.set(obs.id, mesh);
      }
      mesh.position.set(obs.fullTrack ? 0 : LANE_CENTERS[obs.lane], 0, obs.z);
      if (obs.kind === 'boulder') {
        mesh.rotation.x += dt * 7.5;
      }
    }
    obstacleMeshes.forEach((mesh, id) => {
      if (!activeObsIds.has(id)) {
        scene.remove(mesh);
        obstacleMeshes.delete(id);
      }
    });

    const activeColIds = new Set<number>();
    for (const col of state.collectibles) {
      if (col.collected) continue;
      activeColIds.add(col.id);
      let mesh = collectibleMeshes.get(col.id);
      if (!mesh) {
        mesh = createCollectibleMesh(col.kind as 'ring' | PowerupKind);
        scene.add(mesh);
        collectibleMeshes.set(col.id, mesh);
      }
      mesh.position.set(col.x, col.y + Math.sin(elapsed * 4 + col.id) * 0.08, col.z);
      mesh.rotation.y = elapsed * 3.4 + col.id * 0.5;
    }
    collectibleMeshes.forEach((mesh, id) => {
      if (!activeColIds.has(id)) {
        scene.remove(mesh);
        collectibleMeshes.delete(id);
      }
    });
  };

  const updateVisuals: RunnerWorldInstance['updateVisuals'] = ({
    sim,
    dt,
    elapsed,
    isTitle,
    isPlaying,
    scrollWater,
    deathElapsed = null,
    onSwallow,
  }) => {
    const isDying = deathElapsed !== null && !isTitle;
    if (!isDying) {
      swallowFired = false;
    }

    // Scroll track segments seamlessly based on distance
    const offset = sim.distance % SEGMENT_LENGTH;
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      segments[i].position.z = 18 - i * SEGMENT_LENGTH + offset;
    }

    if (scrollWater) {
      textures.waterAlbedo.offset.y = isTitle
        ? -(elapsed * 0.06) % 1
        : -(sim.distance * 0.025) % 1;
    }

    syncEntitiesToScene(sim, dt, elapsed, isDying);

    // Update runner & Yeti Frost-Magenta Beast
    const threat = sim.stumbleTimer > 0;
    if (isDying) {
      const sample = evaluateDeathSequence(deathElapsed);
      guardian.root.visible = true;
      guardian.root.position.x += (sim.playerX * 0.9 - guardian.root.position.x) * (1 - Math.exp(-14 * dt));
      guardian.root.position.z += (0.95 - guardian.root.position.z) * (1 - Math.exp(-12 * dt));
      guardian.root.position.y = 0;
      guardian.updatePose({
        time: elapsed,
        distance: sim.distance,
        isTitle: false,
        isThreat: true,
        deathSample: sample,
      });

      guardian.root.updateMatrixWorld(true);
      guardian.handGrabAnchor.getWorldPosition(grabWorldPos);
      guardian.mouthAnchor.getWorldPosition(mouthWorldPos);

      sonic.root.visible = sample.playerVisible;
      if (sample.phase === 'lunge') {
        const lungeT = Math.min(1, deathElapsed / 0.38);
        const ease = lungeT * lungeT * (3 - 2 * lungeT);
        const startY = Math.max(0.05, sim.playerY);
        sonic.root.position.set(
          sim.playerX + (grabWorldPos.x - sim.playerX) * ease,
          startY + (grabWorldPos.y - startY) * ease,
          grabWorldPos.z * ease,
        );
      } else if (sample.phase === 'feed') {
        const feedT = Math.max(0, Math.min(1, (deathElapsed - 0.95) / 0.5));
        sonic.root.position.lerpVectors(grabWorldPos, mouthWorldPos, feedT * 0.92);
      } else if (sample.playerVisible) {
        sonic.root.position.copy(grabWorldPos);
      }

      sonic.updatePose({
        time: elapsed,
        distance: sim.distance,
        speed: sim.speed,
        playerX: sim.playerX,
        playerY: sim.playerY,
        bankAngle: 0,
        isGrounded: false,
        isSliding: false,
        isBoosting: false,
        shieldActive: false,
        invulnTimer: 0,
        isFalling: false,
        isTitle: false,
        isGrabbed: true,
        grabScale: sample.playerScale,
      });

      if (sample.isSwallowedFrame && !swallowFired) {
        swallowFired = true;
        emitParticles(mouthWorldPos.x, mouthWorldPos.y, mouthWorldPos.z, 26, 0xe879f9, 8.5);
        onSwallow?.();
      }
    } else {
      sonic.root.visible = true;
      sonic.updatePose({
        time: elapsed,
        distance: sim.distance,
        speed: sim.speed,
        playerX: sim.playerX,
        playerY: sim.playerY,
        bankAngle: sim.bankAngle,
        isGrounded: sim.isGrounded,
        isSliding: sim.isSliding,
        isBoosting: sim.isBoosting,
        shieldActive: sim.shieldActive,
        invulnTimer: sim.invulnTimer,
        isFalling: sim.isFalling,
        isTitle,
      });

      // Update Frost-Magenta Yeti Chaser at the back
      if (isTitle) {
        guardian.root.visible = true;
        guardian.root.position.set(-1.1, 0, 4.9);
        guardian.updatePose({
          time: elapsed,
          distance: 0,
          isTitle: true,
          isThreat: false,
        });
      } else if (isPlaying || sim.gameOverReason === 'chased') {
        const targetGz = threat || sim.gameOverReason === 'chased' ? 1.95 : 2.65;
        guardian.root.visible = !sim.isFalling;
        guardian.root.position.x += (sim.playerX * 0.86 - guardian.root.position.x) * (1 - Math.exp(-8 * dt));
        guardian.root.position.z += (targetGz - guardian.root.position.z) * (1 - Math.exp(-5 * dt));
        guardian.root.position.y = 0;
        guardian.updatePose({
          time: elapsed,
          distance: sim.distance,
          isTitle: false,
          isThreat: threat,
        });
      } else {
        guardian.root.visible = false;
      }
    }

    // Update pooled particles
    let particlesDirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const slot = particles[i];
      if (!slot.active) continue;
      particlesDirty = true;
      slot.life += dt;
      if (slot.life >= slot.maxLife) {
        slot.active = false;
        dummyPos.set(0, -100, 0);
        dummyScale.setScalar(0.001);
      } else {
        slot.vy -= 18 * dt;
        slot.x += slot.vx * dt;
        slot.y += slot.vy * dt;
        slot.z += slot.vz * dt;
        const t = 1 - slot.life / slot.maxLife;
        dummyPos.set(slot.x, slot.y, slot.z);
        dummyScale.setScalar(slot.scale * t);
      }
      dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
      particleMesh.setMatrixAt(i, dummyMatrix);
    }
    if (particlesDirty) {
      particleMesh.instanceMatrix.needsUpdate = true;
    }

    // Camera choreography
    const camBlend = 1 - Math.exp(-8 * dt);
    if (isTitle) {
      const targetX = Math.sin(elapsed * 0.45) * 0.45;
      const targetY = 1.82 + Math.sin(elapsed * 0.7) * 0.08;
      const targetZ = -4.35;
      camPosX += (targetX - camPosX) * camBlend;
      camPosY += (targetY - camPosY) * camBlend;
      camPosZ += (targetZ - camPosZ) * camBlend;
      camLookX += (0 - camLookX) * camBlend;
      camLookY += (1.12 - camLookY) * camBlend;
      camLookZ += (0.8 - camLookZ) * camBlend;
      camFov += (50 - camFov) * camBlend;
    } else if (isDying) {
      const dCamBlend = 1 - Math.exp(-10 * dt);
      const desiredX = sim.playerX + 2.65;
      const desiredY = 2.15;
      const desiredZ = -2.45;

      camPosX += (desiredX - camPosX) * dCamBlend;
      camPosY += (desiredY - camPosY) * dCamBlend;
      camPosZ += (desiredZ - camPosZ) * dCamBlend;

      camLookX += (sim.playerX + 0.18 - camLookX) * dCamBlend;
      camLookY += (1.52 - camLookY) * dCamBlend;
      camLookZ += (0.45 - camLookZ) * dCamBlend;

      camFov += (58 - camFov) * (1 - Math.exp(-8 * dt));
    } else {
      const desiredX = sim.playerX * 0.56;
      const desiredY = 4.65 + Math.max(0, sim.playerY) * 0.42 - (sim.isSliding ? 0.32 : 0);
      const desiredZ = sim.isBoosting ? 7.85 : threat ? 7.7 : 7.4;

      camPosX += (desiredX - camPosX) * camBlend;
      camPosY += (desiredY - camPosY) * camBlend;
      camPosZ += (desiredZ - camPosZ) * camBlend;

      camLookX += (sim.playerX * 0.42 - camLookX) * camBlend;
      camLookY += (1.28 + Math.max(0, sim.playerY) * 0.35 - camLookY) * camBlend;
      camLookZ += (-14 - camLookZ) * camBlend;

      const targetFov = sim.isBoosting ? 77 : 63 + Math.min(8, (sim.speed - 21) * 0.3);
      camFov += (targetFov - camFov) * (1 - Math.exp(-6 * dt));
    }

    const shake = sim.cameraTrauma * sim.cameraTrauma;
    const shakeX = (Math.random() - 0.5) * 0.55 * shake;
    const shakeY = (Math.random() - 0.5) * 0.45 * shake;

    camera.position.set(camPosX + shakeX, camPosY + shakeY, camPosZ);
    camera.lookAt(camLookX, camLookY, camLookZ);
    if (Math.abs(camera.fov - camFov) > 0.05) {
      camera.fov = camFov;
      camera.updateProjectionMatrix();
    }
  };

  const dispose = () => {
    clearDynamicMeshes();
    waterGeo.dispose();
    waterMat.dispose();
    particleGeo.dispose();
    particleMat.dispose();
  };

  return {
    scene,
    camera,
    sonic,
    guardian,
    clearDynamicMeshes,
    resetCamera,
    emitParticles,
    updateVisuals,
    dispose,
  };
}
