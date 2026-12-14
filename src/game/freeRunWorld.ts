import * as THREE from 'three';
import {
  CITY_HALF_EXTENT,
  computeFreeCameraTarget,
  type FreeRunCityState,
} from './freeRunEngine';
import {
  createCityBuildingMesh,
  createCityPalmTree,
  createCityPlazaLandmark,
  createSummonMesh,
} from './models/cityModels';
import { createSonicRig } from './models/sonicModel';
import { createCollectibleMesh } from './models/worldModels';
import type { GameTextureSet } from './textures';
import type { CityTimeOfDay, CityWeather } from './types';

const WEATHER_COUNT = 180;
const BURST_POOL_SIZE = 80;

interface BurstSlot {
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

export interface FreeRunWorldInstance {
  scene: THREE.Scene;
  cam1: THREE.PerspectiveCamera;
  cam2: THREE.PerspectiveCamera;
  resetForState: (state: FreeRunCityState) => void;
  emitBurst: (x: number, y: number, z: number, count: number, hexColor: number, spread?: number) => void;
  updateVisuals: (params: {
    state: FreeRunCityState;
    dt: number;
    elapsed: number;
    isTwoPlayer: boolean;
  }) => void;
  dispose: () => void;
}

const SKY_PRESETS: Record<
  CityTimeOfDay,
  { sky: number; fog: number; sunColor: number; sunIntensity: number; hemiSky: number; hemiGround: number }
> = {
  day: {
    sky: 0x6ec3ee,
    fog: 0x74c6ee,
    sunColor: 0xfff0d4,
    sunIntensity: 2.0,
    hemiSky: 0xa5e2ff,
    hemiGround: 0x3b4d2b,
  },
  sunset: {
    sky: 0xf97316,
    fog: 0xfb923c,
    sunColor: 0xfde047,
    sunIntensity: 1.85,
    hemiSky: 0xfdba74,
    hemiGround: 0x431407,
  },
  night: {
    sky: 0x0b1528,
    fog: 0x0f172a,
    sunColor: 0x93c5fd,
    sunIntensity: 0.95,
    hemiSky: 0x38bdf8,
    hemiGround: 0x0f172a,
  },
  neon: {
    sky: 0x1a0b2e,
    fog: 0x240b44,
    sunColor: 0xf472b6,
    sunIntensity: 1.35,
    hemiSky: 0x22d3ee,
    hemiGround: 0x3b0764,
  },
};

export function createFreeRunWorld(options: {
  textures: GameTextureSet;
  envMap: THREE.Texture | null;
  isSoftwareGl: boolean;
  initialAspect: number;
  initialState: FreeRunCityState;
}): FreeRunWorldInstance {
  const { textures, envMap, isSoftwareGl, initialAspect, initialState } = options;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_PRESETS.day.sky);
  const fog = new THREE.FogExp2(SKY_PRESETS.day.fog, 0.0022);
  scene.fog = fog;
  if (envMap) {
    scene.environment = envMap;
  }

  const cam1 = new THREE.PerspectiveCamera(62, initialAspect, 0.1, 780);
  const cam2 = new THREE.PerspectiveCamera(62, initialAspect, 0.1, 780);

  const hemiLight = new THREE.HemisphereLight(0xa5e2ff, 0x3b4d2b, 1.0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d4, 2.0);
  sunLight.position.set(85, 130, 65);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 8;
  sunLight.shadow.camera.far = 360;
  sunLight.shadow.camera.left = -180;
  sunLight.shadow.camera.right = 180;
  sunLight.shadow.camera.top = 180;
  sunLight.shadow.camera.bottom = -180;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // Surrounding coastal lagoon ocean
  const oceanGeo = new THREE.PlaneGeometry(1400, 1400);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.waterAlbedo,
    roughness: 0.42,
    metalness: 0.15,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -2.2;
  scene.add(ocean);

  // City island ground deck + avenue cross-stripes + seawall curb
  const size = CITY_HALF_EXTENT * 2;
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.88,
    metalness: 0.06,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
  });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(size, 2.4, size), groundMat);
  ground.position.y = -1.2;
  ground.receiveShadow = true;
  scene.add(ground);

  const boulevardMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.8,
    metalness: 0.08,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.65,
  });
  // Main N/S, E/W, and outer district loop highways (±145)
  for (const offset of [0, -145, 145]) {
    const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(24, size - 6), boulevardMat);
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(offset, 0.02, 0);
    nsRoad.receiveShadow = true;
    scene.add(nsRoad);

    const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(size - 6, 24), boulevardMat);
    ewRoad.rotation.x = -Math.PI / 2;
    ewRoad.position.set(0, 0.025, offset);
    ewRoad.receiveShadow = true;
    scene.add(ewRoad);

    const nsCenter = new THREE.Mesh(new THREE.PlaneGeometry(0.45, size - 10), stripeMat);
    nsCenter.rotation.x = -Math.PI / 2;
    nsCenter.position.set(offset, 0.035, 0);
    scene.add(nsCenter);

    const ewCenter = new THREE.Mesh(new THREE.PlaneGeometry(size - 10, 0.45), stripeMat);
    ewCenter.rotation.x = -Math.PI / 2;
    ewCenter.position.set(0, 0.035, offset);
    scene.add(ewCenter);
  }

  // Central Plaza Landmark visible on spawn
  const plazaLandmark = createCityPlazaLandmark();
  plazaLandmark.position.set(0, 0, -22);
  scene.add(plazaLandmark);

  // Palm trees lining central plaza & outer avenues
  const palmSpots: Array<[number, number]> = [
    [-16, -16],
    [16, -16],
    [-16, 16],
    [16, 16],
    [-16, -64],
    [16, -64],
    [-64, -16],
    [64, -16],
    [-16, -118],
    [16, -118],
    [-16, 118],
    [16, 118],
    [-118, -16],
    [118, -16],
    [-118, 16],
    [118, 16],
    [-160, -160],
    [160, -160],
    [-160, 160],
    [160, 160],
  ];
  for (const [px, pz] of palmSpots) {
    const palm = createCityPalmTree();
    palm.position.set(px, 0, pz);
    scene.add(palm);
  }

  // City buildings built once from layout
  const buildingGroup = new THREE.Group();
  for (const b of initialState.buildings) {
    buildingGroup.add(createCityBuildingMesh(b, textures));
  }
  scene.add(buildingGroup);

  // Player 1 (Sonic) & Player 2 (Shadow) rigs
  const p1Rig = createSonicRig(textures.contactShadow, 'sonic');
  scene.add(p1Rig.root);

  const p2Rig = createSonicRig(textures.contactShadow, 'rival');
  scene.add(p2Rig.root);

  // Dynamic city ring & phone-summoned creation mesh registries
  const ringMeshes = new Map<number, THREE.Group>();
  const creationMeshes = new Map<number, THREE.Group>();

  // Weather particle InstancedMesh (rain, snow, meteors)
  const weatherGeo = new THREE.BoxGeometry(0.08, 0.9, 0.08);
  const weatherMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.78 });
  const weatherInstanced = new THREE.InstancedMesh(weatherGeo, weatherMat, WEATHER_COUNT);
  weatherInstanced.frustumCulled = false;
  weatherInstanced.visible = false;
  scene.add(weatherInstanced);

  const weatherOffsets = Array.from({ length: WEATHER_COUNT }, (_, i) => ({
    x: (((i * 73) % 100) / 100 - 0.5) * 150,
    y: ((i * 37) % 100) / 100 * 28,
    z: (((i * 91) % 100) / 100 - 0.5) * 150,
    speed: 14 + (i % 7) * 2.5,
  }));

  // Burst particle pool for fireworks & phone spawns
  const burstGeo = new THREE.OctahedronGeometry(0.24, 0);
  const burstMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, BURST_POOL_SIZE);
  burstMesh.frustumCulled = false;
  scene.add(burstMesh);

  const bursts: BurstSlot[] = Array.from({ length: BURST_POOL_SIZE }, () => ({
    active: false,
    life: 0,
    maxLife: 0.6,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 0,
  }));
  let burstCursor = 0;

  const dummyMat = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3();
  const dummyColor = new THREE.Color();
  const tmpSkyColor = new THREE.Color();
  const tmpFogColor = new THREE.Color();
  const tmpSunColor = new THREE.Color();
  const tmpHemiSky = new THREE.Color();
  const tmpHemiGround = new THREE.Color();

  for (let i = 0; i < BURST_POOL_SIZE; i++) {
    dummyPos.set(0, -100, 0);
    dummyScale.setScalar(0.001);
    dummyMat.compose(dummyPos, dummyQuat, dummyScale);
    burstMesh.setMatrixAt(i, dummyMat);
    burstMesh.setColorAt(i, dummyColor.setHex(0xfacc15));
  }
  burstMesh.instanceMatrix.needsUpdate = true;
  if (burstMesh.instanceColor) burstMesh.instanceColor.needsUpdate = true;

  const emitBurst = (x: number, y: number, z: number, count: number, hexColor: number, spread = 8.5) => {
    dummyColor.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const slot = bursts[burstCursor];
      burstCursor = (burstCursor + 1) % BURST_POOL_SIZE;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.55 + Math.random() * 0.45;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = (Math.random() - 0.5) * spread * 1.4;
      slot.vy = 3.5 + Math.random() * spread;
      slot.vz = (Math.random() - 0.5) * spread * 1.4;
      slot.scale = 0.8 + Math.random() * 0.9;
      burstMesh.setColorAt(burstCursor, dummyColor);
    }
    if (burstMesh.instanceColor) burstMesh.instanceColor.needsUpdate = true;
  };

  const cam1State = { x: -2.5, y: 4.6, z: 13.4, lx: -2.5, ly: 1.2, lz: -1, yaw: 0, fov: 62 };
  const cam2State = { x: 2.5, y: 4.6, z: 13.4, lx: 2.5, ly: 1.2, lz: -1, yaw: 0, fov: 62 };
  let lastExplosionCounter = 0;

  const resetForState = (state: FreeRunCityState) => {
    ringMeshes.forEach((m) => scene.remove(m));
    ringMeshes.clear();
    creationMeshes.forEach((m) => scene.remove(m));
    creationMeshes.clear();
    const p1Pose = computeFreeCameraTarget(state.p1.x, state.p1.y, state.p1.z, state.p1.facingYaw, false);
    cam1State.x = p1Pose.x;
    cam1State.y = p1Pose.y;
    cam1State.z = p1Pose.z;
    cam1State.lx = p1Pose.lx;
    cam1State.ly = p1Pose.ly;
    cam1State.lz = p1Pose.lz;
    cam1State.yaw = state.p1.facingYaw;

    const p2Pose = computeFreeCameraTarget(state.p2.x, state.p2.y, state.p2.z, state.p2.facingYaw, false);
    cam2State.x = p2Pose.x;
    cam2State.y = p2Pose.y;
    cam2State.z = p2Pose.z;
    cam2State.lx = p2Pose.lx;
    cam2State.ly = p2Pose.ly;
    cam2State.lz = p2Pose.lz;
    cam2State.yaw = state.p2.facingYaw;
    lastExplosionCounter = state.explosionCounter;
  };

  const syncWorldEntities = (state: FreeRunCityState, elapsed: number) => {
    const activeRingIds = new Set<number>();
    for (const r of state.rings) {
      if (r.collected) continue;
      activeRingIds.add(r.id);
      let mesh = ringMeshes.get(r.id);
      if (!mesh) {
        mesh = createCollectibleMesh('ring');
        scene.add(mesh);
        ringMeshes.set(r.id, mesh);
      }
      mesh.position.set(r.x, r.y + Math.sin(elapsed * 4 + r.id) * 0.1, r.z);
      mesh.rotation.y = elapsed * 3.2 + r.id * 0.4;
    }
    ringMeshes.forEach((mesh, id) => {
      if (!activeRingIds.has(id)) {
        scene.remove(mesh);
        ringMeshes.delete(id);
      }
    });

    const activeCreationIds = new Set<number>();
    for (const cr of state.creations) {
      activeCreationIds.add(cr.id);
      let mesh = creationMeshes.get(cr.id);
      if (!mesh) {
        mesh = createSummonMesh(cr.blueprint, textures.contactShadow);
        scene.add(mesh);
        creationMeshes.set(cr.id, mesh);
        emitBurst(cr.x, cr.y + 1.2, cr.z, 18, 0x38bdf8, 7.5);
      }
      mesh.position.set(cr.x, cr.y, cr.z);
      mesh.rotation.y = cr.yaw;
    }
    creationMeshes.forEach((mesh, id) => {
      if (!activeCreationIds.has(id)) {
        scene.remove(mesh);
        creationMeshes.delete(id);
      }
    });
  };

  const updateWeather = (weather: CityWeather, dt: number, centerX: number, centerZ: number) => {
    if (weather === 'clear') {
      weatherInstanced.visible = false;
      return;
    }
    weatherInstanced.visible = true;
    const isSnow = weather === 'snow';
    const isMeteor = weather === 'meteor_shower';
    weatherMat.color.setHex(isSnow ? 0xffffff : isMeteor ? 0xfacc15 : 0x7dd3fc);
    weatherMat.opacity = isSnow ? 0.9 : 0.78;

    const fallMult = isSnow ? 0.32 : isMeteor ? 1.5 : 1.35;
    for (let i = 0; i < WEATHER_COUNT; i++) {
      const w = weatherOffsets[i];
      w.y -= w.speed * fallMult * dt;
      if (isMeteor) w.x -= 8 * dt;
      if (w.y < 0) {
        w.y = 26 + (i % 6);
        w.x = (((i * 73) % 100) / 100 - 0.5) * 90;
      }
      dummyPos.set(centerX + w.x, w.y, centerZ + w.z);
      if (isSnow) {
        dummyScale.set(2.2, 0.2, 2.2);
      } else if (isMeteor) {
        dummyScale.set(3.2, 1.4, 3.2);
      } else {
        dummyScale.set(0.9, 1.15, 0.9);
      }
      dummyMat.compose(dummyPos, dummyQuat, dummyScale);
      weatherInstanced.setMatrixAt(i, dummyMat);
    }
    weatherInstanced.instanceMatrix.needsUpdate = true;
  };

  const updateCameraFollow = (
    cam: THREE.PerspectiveCamera,
    camState: typeof cam1State,
    px: number,
    py: number,
    pz: number,
    facingYaw: number,
    speed: number,
    isRiding: boolean,
    dt: number,
  ) => {
    // Shortest-arc angular blend so the camera orbits smoothly behind the player as they turn
    const yawDiff = Math.atan2(Math.sin(facingYaw - camState.yaw), Math.cos(facingYaw - camState.yaw));
    const yawBlend = 1 - Math.exp(-9.5 * dt);
    camState.yaw += yawDiff * yawBlend;

    const target = computeFreeCameraTarget(px, py, pz, camState.yaw, isRiding);
    const posBlend = 1 - Math.exp(-13 * dt);

    camState.x += (target.x - camState.x) * posBlend;
    camState.y += (target.y - camState.y) * posBlend;
    camState.z += (target.z - camState.z) * posBlend;

    camState.lx += (target.lx - camState.lx) * posBlend;
    camState.ly += (target.ly - camState.ly) * posBlend;
    camState.lz += (target.lz - camState.lz) * posBlend;

    const targetFov = 61 + Math.min(14, speed * 0.45);
    camState.fov += (targetFov - camState.fov) * (1 - Math.exp(-5 * dt));

    cam.position.set(camState.x, camState.y, camState.z);
    cam.lookAt(camState.lx, camState.ly, camState.lz);
    if (Math.abs(cam.fov - camState.fov) > 0.05) {
      cam.fov = camState.fov;
      cam.updateProjectionMatrix();
    }
  };

  const updateVisuals: FreeRunWorldInstance['updateVisuals'] = ({
    state,
    dt,
    elapsed,
    isTwoPlayer,
  }) => {
    if (state.explosionCounter > lastExplosionCounter && state.lastBurstPos) {
      lastExplosionCounter = state.explosionCounter;
      emitBurst(state.lastBurstPos.x, state.lastBurstPos.y, state.lastBurstPos.z, 34, 0xfacc15, 13);
      emitBurst(state.lastBurstPos.x, state.lastBurstPos.y + 1, state.lastBurstPos.z, 26, 0xec4899, 11);
    }

    // Smoothly blend sky/fog/sun lighting toward active timeOfDay preset
    const skyPreset = SKY_PRESETS[state.timeOfDay] ?? SKY_PRESETS.day;
    const skyBlend = 1 - Math.exp(-8 * dt);
    (scene.background as THREE.Color).lerp(tmpSkyColor.setHex(skyPreset.sky), skyBlend);
    fog.color.lerp(tmpFogColor.setHex(skyPreset.fog), skyBlend);
    sunLight.color.lerp(tmpSunColor.setHex(skyPreset.sunColor), skyBlend);
    sunLight.intensity += (skyPreset.sunIntensity - sunLight.intensity) * skyBlend;
    hemiLight.color.lerp(tmpHemiSky.setHex(skyPreset.hemiSky), skyBlend);
    hemiLight.groundColor.lerp(tmpHemiGround.setHex(skyPreset.hemiGround), skyBlend);

    textures.waterAlbedo.offset.y = -(elapsed * 0.03) % 1;

    syncWorldEntities(state, elapsed);

    // Update Player 1 rig at exact 3D city world coords
    const p1YOffset = state.p1.ridingCreationId ? 1.08 : 0;
    p1Rig.updatePose({
      time: elapsed,
      distance: state.p1.distanceTraveled,
      speed: state.p1.currentSpeed,
      playerX: state.p1.x,
      playerY: state.p1.y + p1YOffset,
      bankAngle: 0,
      isGrounded: state.p1.isGrounded,
      isSliding: false,
      isBoosting: state.p1.isBoosting,
      shieldActive: false,
      invulnTimer: 0,
      isFalling: false,
      isTitle: state.p1.currentSpeed < 0.6 && state.p1.isGrounded,
    });
    p1Rig.root.position.set(state.p1.x, 0, state.p1.z);
    p1Rig.root.rotation.y = state.p1.facingYaw;
    p1Rig.root.scale.setScalar(state.p1.playerScale);

    // Update Player 2 rig if Two-Player Free Run is active
    p2Rig.root.visible = isTwoPlayer;
    if (isTwoPlayer) {
      const p2YOffset = state.p2.ridingCreationId ? 1.08 : 0;
      p2Rig.updatePose({
        time: elapsed,
        distance: state.p2.distanceTraveled,
        speed: state.p2.currentSpeed,
        playerX: state.p2.x,
        playerY: state.p2.y + p2YOffset,
        bankAngle: 0,
        isGrounded: state.p2.isGrounded,
        isSliding: false,
        isBoosting: state.p2.isBoosting,
        shieldActive: false,
        invulnTimer: 0,
        isFalling: false,
        isTitle: state.p2.currentSpeed < 0.6 && state.p2.isGrounded,
      });
      p2Rig.root.position.set(state.p2.x, 0, state.p2.z);
      p2Rig.root.rotation.y = state.p2.facingYaw;
      p2Rig.root.scale.setScalar(state.p2.playerScale);
    }

    const weatherCenterX = isTwoPlayer ? (state.p1.x + state.p2.x) * 0.5 : state.p1.x;
    const weatherCenterZ = isTwoPlayer ? (state.p1.z + state.p2.z) * 0.5 : state.p1.z;
    updateWeather(state.weather, dt, weatherCenterX, weatherCenterZ);

    // Update burst particles
    let burstDirty = false;
    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      const slot = bursts[i];
      if (!slot.active) continue;
      burstDirty = true;
      slot.life += dt;
      if (slot.life >= slot.maxLife) {
        slot.active = false;
        dummyPos.set(0, -100, 0);
        dummyScale.setScalar(0.001);
      } else {
        slot.vy -= 14 * dt;
        slot.x += slot.vx * dt;
        slot.y += slot.vy * dt;
        slot.z += slot.vz * dt;
        const t = 1 - slot.life / slot.maxLife;
        dummyPos.set(slot.x, slot.y, slot.z);
        dummyScale.setScalar(slot.scale * t);
      }
      dummyMat.compose(dummyPos, dummyQuat, dummyScale);
      burstMesh.setMatrixAt(i, dummyMat);
    }
    if (burstDirty) {
      burstMesh.instanceMatrix.needsUpdate = true;
    }

    updateCameraFollow(
      cam1,
      cam1State,
      state.p1.x,
      state.p1.y,
      state.p1.z,
      state.p1.facingYaw,
      state.p1.currentSpeed,
      state.p1.ridingCreationId !== null,
      dt,
    );
    if (isTwoPlayer) {
      updateCameraFollow(
        cam2,
        cam2State,
        state.p2.x,
        state.p2.y,
        state.p2.z,
        state.p2.facingYaw,
        state.p2.currentSpeed,
        state.p2.ridingCreationId !== null,
        dt,
      );
    }
  };

  const dispose = () => {
    oceanGeo.dispose();
    oceanMat.dispose();
    weatherGeo.dispose();
    weatherMat.dispose();
    burstGeo.dispose();
    burstMat.dispose();
  };

  return {
    scene,
    cam1,
    cam2,
    resetForState,
    emitBurst,
    updateVisuals,
    dispose,
  };
}
