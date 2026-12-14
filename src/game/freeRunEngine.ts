import type { PhoneExecutionResult, PhoneSummonBlueprint, SummonBehavior, SummonShape } from './freeRunCommands';
import type { CityTimeOfDay, CityWeather } from './types';

export const CITY_HALF_EXTENT = 320; // 640m x 640m explorable coastal metropolis
export const PLAYER_RADIUS = 0.58;
export const GRAVITY_BASE = -34;
export const JUMP_VELOCITY = 14.2;
export const FREE_RUN_TURN_SPEED = 2.65; // radians per second (~152 deg/s)

export interface CityBuilding {
  id: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  style: 'glass_tower' | 'terracotta_block' | 'neon_arcade' | 'temple_plaza';
  colorHex: number;
  accentHex: number;
}

export interface CityRing {
  id: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface SpawnedCreation {
  id: number;
  owner: 1 | 2;
  blueprint: PhoneSummonBlueprint;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  age: number;
  baseX: number;
  baseZ: number;
}

export interface FreeRunPlayerState {
  id: 1 | 2;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingYaw: number;
  isGrounded: boolean;
  isBoosting: boolean;
  speedMultiplier: number;
  playerScale: number;
  rings: number;
  distanceTraveled: number;
  ridingCreationId: number | null;
  ridingLabel: string | null;
  currentSpeed: number;
}

export interface FreeRunCityState {
  buildings: CityBuilding[];
  rings: CityRing[];
  creations: SpawnedCreation[];
  p1: FreeRunPlayerState;
  p2: FreeRunPlayerState;
  timeOfDay: CityTimeOfDay;
  weather: CityWeather;
  gravityMultiplier: number;
  nextEntityId: number;
  elapsed: number;
  explosionCounter: number;
  lastBurstPos: { x: number; y: number; z: number } | null;
}

export interface FreeRunInput {
  moveX: number; // -1..1 (A/D or Left/Right)
  moveZ: number; // -1..1 (-1 forward W/Up, +1 backward S/Down)
  jumpJustPressed: boolean;
  boostHeld: boolean;
}

function createPlayer(id: 1 | 2, x: number, z: number): FreeRunPlayerState {
  return {
    id,
    x,
    y: 0,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    facingYaw: 0,
    isGrounded: true,
    isBoosting: false,
    speedMultiplier: 1.0,
    playerScale: 1.0,
    rings: 0,
    distanceTraveled: 0,
    ridingCreationId: null,
    ridingLabel: null,
    currentSpeed: 0,
  };
}

/**
 * Generates an open coastal city grid with wide boulevards, a clear central plaza around (0, 0),
 * skyscrapers, neon arcades, and scenic park blocks.
 */
export function generateCityLayout(): { buildings: CityBuilding[]; rings: CityRing[] } {
  const buildings: CityBuilding[] = [];
  const rings: CityRing[] = [];
  let id = 1;
  let ringId = 1;

  // Vast 640m x 640m metropolis with wide central boulevards (x=0, z=0) & outer avenues (±140)
  // Central square (-32..+32) stays completely clear around player spawn and Golden Loop plaza
  const coords = [-265, -205, -145, -88, -42, 0, 42, 88, 145, 205, 265];
  const palettes: Array<{ style: CityBuilding['style']; color: number; accent: number }> = [
    { style: 'glass_tower', color: 0x3b82f6, accent: 0x38bdf8 },
    { style: 'terracotta_block', color: 0xd97706, accent: 0xfef3c7 },
    { style: 'neon_arcade', color: 0x1e293b, accent: 0xec4899 },
    { style: 'temple_plaza', color: 0xcbd5e1, accent: 0xfacc15 },
  ];

  for (let gx = 0; gx < coords.length; gx++) {
    for (let gz = 0; gz < coords.length; gz++) {
      const bx = coords[gx];
      const bz = coords[gz];
      // Leave central plaza, main N/S and E/W cross-boulevards, and outer highway loops (±145) clear
      if (Math.abs(bx) < 16 && Math.abs(bz) < 16) continue;
      if (bx === 0 || bz === 0 || Math.abs(bx) === 145 || Math.abs(bz) === 145) {
        if ((gx + gz) % 2 === 0) {
          for (let r = -1; r <= 1; r++) {
            rings.push({
              id: ringId++,
              x: bx + (bx === 0 || Math.abs(bx) === 145 ? 0 : r * 4.0),
              y: 0.9,
              z: bz + (bz === 0 || Math.abs(bz) === 145 ? 0 : r * 4.0),
              collected: false,
            });
          }
        }
        continue;
      }

      const seed = (gx * 7 + gz * 13) % palettes.length;
      const spec = palettes[seed];
      const w = 16 + ((gx + gz * 2) % 3) * 4.0;
      const d = 16 + ((gx * 2 + gz) % 3) * 4.0;
      const distFromCenter = Math.hypot(bx, bz);
      const height = 18 + ((gx * 5 + gz * 3) % 5) * 9 + (distFromCenter > 150 ? 12 : 0);

      buildings.push({
        id: id++,
        x: bx,
        z: bz,
        width: w,
        depth: d,
        height,
        style: spec.style,
        colorHex: spec.color,
        accentHex: spec.accent,
      });

      if ((gx + gz) % 2 === 1) {
        rings.push({
          id: ringId++,
          x: bx - w * 0.5 - 3.5,
          y: 0.9,
          z: bz,
          collected: false,
        });
      }
    }
  }

  return { buildings, rings };
}

export function createInitialFreeRunState(): FreeRunCityState {
  const { buildings, rings } = generateCityLayout();
  return {
    buildings,
    rings,
    creations: [],
    p1: createPlayer(1, -2.5, 4),
    p2: createPlayer(2, 2.5, 4),
    timeOfDay: 'day',
    weather: 'clear',
    gravityMultiplier: 1.0,
    nextEntityId: 1000,
    elapsed: 0,
    explosionCounter: 0,
    lastBurstPos: null,
  };
}

function resolveBuildingCollisions(player: FreeRunPlayerState, buildings: CityBuilding[]) {
  const r = PLAYER_RADIUS * Math.max(0.8, Math.min(1.4, player.playerScale));
  for (const b of buildings) {
    // Allow flying/jumping cleanly over short roofs if above building height
    if (player.y >= b.height - 0.15) continue;

    const halfW = b.width * 0.5 + r;
    const halfD = b.depth * 0.5 + r;
    const dx = player.x - b.x;
    const dz = player.z - b.z;

    if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
      const overlapX = halfW - Math.abs(dx);
      const overlapZ = halfD - Math.abs(dz);
      if (overlapX < overlapZ) {
        player.x += dx >= 0 ? overlapX : -overlapX;
        player.vx = 0;
      } else {
        player.z += dz >= 0 ? overlapZ : -overlapZ;
        player.vz = 0;
      }
    }
  }

  // Clamp within the coastal seawall perimeter
  const limit = CITY_HALF_EXTENT - 2;
  if (player.x > limit) {
    player.x = limit;
    player.vx = 0;
  } else if (player.x < -limit) {
    player.x = -limit;
    player.vx = 0;
  }
  if (player.z > limit) {
    player.z = limit;
    player.vz = 0;
  } else if (player.z < -limit) {
    player.z = -limit;
    player.vz = 0;
  }
}

function stepSingleFreePlayer(
  player: FreeRunPlayerState,
  input: FreeRunInput,
  state: FreeRunCityState,
  dt: number,
) {
  const turnInput = Math.max(-1, Math.min(1, input.moveX));
  if (Math.abs(turnInput) > 0.01) {
    // Negative moveX (A/Left) turns left (+yaw); positive moveX (D/Right) turns right (-yaw)
    const turnRate = player.ridingCreationId ? FREE_RUN_TURN_SPEED * 0.92 : FREE_RUN_TURN_SPEED;
    player.facingYaw -= turnInput * turnRate * dt;
  }

  const fwdX = -Math.sin(player.facingYaw);
  const fwdZ = -Math.cos(player.facingYaw);

  const baseSpeed = player.ridingCreationId ? 36 : 18.5;
  const boostMult = input.boostHeld ? 1.65 : 1.0;
  const maxSpeed = baseSpeed * boostMult * player.speedMultiplier;

  // W / ArrowUp => moveZ = -1 => forward (+1); S / ArrowDown => moveZ = +1 => backward (-0.65)
  const forwardAxis = Math.max(-1, Math.min(1, -input.moveZ));
  const moveScale = forwardAxis >= 0 ? forwardAxis : forwardAxis * 0.65;

  const targetVx = fwdX * maxSpeed * moveScale;
  const targetVz = fwdZ * maxSpeed * moveScale;
  const accel = player.isGrounded ? 13 : 6.5;
  const blend = 1 - Math.exp(-accel * dt);

  player.vx += (targetVx - player.vx) * blend;
  player.vz += (targetVz - player.vz) * blend;

  const prevX = player.x;
  const prevZ = player.z;
  player.x += player.vx * dt;
  player.z += player.vz * dt;

  resolveBuildingCollisions(player, state.buildings);

  const horizSpeed = Math.hypot(player.vx, player.vz);
  player.currentSpeed = horizSpeed;
  player.isBoosting = input.boostHeld && horizSpeed > 5;
  player.distanceTraveled += Math.hypot(player.x - prevX, player.z - prevZ);

  if (input.jumpJustPressed && player.isGrounded) {
    player.vy = JUMP_VELOCITY;
    player.isGrounded = false;
  }

  player.vy += GRAVITY_BASE * state.gravityMultiplier * dt;
  player.y += player.vy * dt;

  // Ramp boost pad check on spawned ramp creations
  for (const cr of state.creations) {
    if (cr.blueprint.shape === 'ramp') {
      const dist = Math.hypot(player.x - cr.x, player.z - cr.z);
      if (dist < 2.2 * cr.blueprint.scale && player.y < 1.5 && player.vy <= 2) {
        player.vy = 18.5;
        player.isGrounded = false;
      }
    }
    // Auto-mount if walking directly onto a newly spawned rideable vehicle while not riding
    if (
      cr.blueprint.rideable &&
      cr.owner === player.id &&
      player.ridingCreationId === null &&
      cr.age < 1.2 &&
      Math.hypot(player.x - cr.x, player.z - cr.z) < 2.1
    ) {
      player.ridingCreationId = cr.id;
      player.ridingLabel = cr.blueprint.label;
    }
  }

  if (player.y <= 0) {
    player.y = 0;
    player.vy = 0;
    player.isGrounded = true;
  }

  // Keep ridden vehicle locked beneath the player
  if (player.ridingCreationId !== null) {
    const ride = state.creations.find((c) => c.id === player.ridingCreationId);
    if (!ride) {
      player.ridingCreationId = null;
      player.ridingLabel = null;
    } else {
      ride.x = player.x;
      ride.y = player.y;
      ride.z = player.z;
      ride.yaw = player.facingYaw;
    }
  }

  // Collect city rings
  const pickRadius = 1.65 * Math.max(1, player.playerScale);
  for (const ring of state.rings) {
    if (ring.collected) continue;
    const dx = player.x - ring.x;
    const dz = player.z - ring.z;
    const dy = player.y + 0.8 - ring.y;
    if (dx * dx + dz * dz + dy * dy < pickRadius * pickRadius) {
      ring.collected = true;
      player.rings += 1;
    }
  }
}

function stepSpawnedCreations(state: FreeRunCityState, dt: number) {
  for (const cr of state.creations) {
    cr.age += dt;
    const owner = cr.owner === 2 ? state.p2 : state.p1;
    if (owner.ridingCreationId === cr.id) continue;

    const behavior: SummonBehavior = cr.blueprint.behavior;
    if (behavior === 'orbit') {
      const ang = cr.age * 1.15 + cr.id * 0.7;
      const rad = 5.5 + (cr.id % 3) * 1.5;
      cr.x = cr.baseX + Math.cos(ang) * rad;
      cr.z = cr.baseZ + Math.sin(ang) * rad;
      cr.y = 2.6 + Math.sin(cr.age * 2.5 + cr.id) * 0.6;
      cr.yaw = -ang;
    } else if (behavior === 'fly') {
      const ang = cr.age * 0.9 + cr.id;
      cr.x = cr.baseX + Math.cos(ang) * 7.5;
      cr.z = cr.baseZ + Math.sin(ang * 1.2) * 7.5;
      cr.y = 4.2 + Math.sin(cr.age * 2.2 + cr.id) * 1.2;
      cr.yaw = Math.atan2(-Math.sin(ang), -Math.cos(ang * 1.2));
    } else if (behavior === 'roam') {
      cr.x += cr.vx * dt;
      cr.z += cr.vz * dt;
      if (Math.hypot(cr.x - cr.baseX, cr.z - cr.baseZ) > 14) {
        cr.vx = -cr.vx;
        cr.vz = -cr.vz;
      }
      cr.yaw = Math.atan2(-cr.vx, -cr.vz);
    } else if (behavior === 'follow') {
      const dx = owner.x - cr.x;
      const dz = owner.z - cr.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 3.6) {
        const speed = 11.5;
        cr.x += (dx / dist) * speed * dt;
        cr.z += (dz / dist) * speed * dt;
        cr.yaw = Math.atan2(-dx, -dz);
      }
    } else if (behavior === 'bounce') {
      cr.y = Math.abs(Math.sin(cr.age * 3.5 + cr.id)) * 2.4;
    } else if (behavior === 'spin') {
      cr.yaw += dt * 2.6;
    }
  }
}

export function stepFreeRunSimulation(
  state: FreeRunCityState,
  input1: FreeRunInput,
  input2: FreeRunInput | null,
  dt: number,
) {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  state.elapsed += clampedDt;

  stepSingleFreePlayer(state.p1, input1, state, clampedDt);
  if (input2) {
    stepSingleFreePlayer(state.p2, input2, state, clampedDt);
  }
  stepSpawnedCreations(state, clampedDt);
}

/**
 * Applies a parsed PhoneExecutionResult (from Gemini AI or local built-in parser)
 * directly to the live Free Run city around the invoking player.
 */
export function applyPhoneExecution(
  state: FreeRunCityState,
  ownerId: 1 | 2,
  result: PhoneExecutionResult,
) {
  const player = ownerId === 2 ? state.p2 : state.p1;
  const action = result.worldAction;

  if (action) {
    if (action.clearSpawned) {
      state.creations = [];
      state.p1.ridingCreationId = null;
      state.p1.ridingLabel = null;
      state.p2.ridingCreationId = null;
      state.p2.ridingLabel = null;
    }
    if (action.timeOfDay) state.timeOfDay = action.timeOfDay;
    if (action.weather) state.weather = action.weather;
    if (typeof action.gravityMultiplier === 'number') {
      state.gravityMultiplier = Math.max(0.2, Math.min(2.2, action.gravityMultiplier));
    }
    if (typeof action.speedMultiplier === 'number') {
      player.speedMultiplier = Math.max(0.4, Math.min(2.6, action.speedMultiplier));
    }
    if (typeof action.playerScale === 'number') {
      player.playerScale = Math.max(0.45, Math.min(2.4, action.playerScale));
    }
    if (typeof action.giveRings === 'number' && action.giveRings > 0) {
      player.rings += Math.round(action.giveRings);
    }
    if (typeof action.teleportHeight === 'number' && action.teleportHeight > 0) {
      player.y += action.teleportHeight;
      player.vy = 6;
      player.isGrounded = false;
    }
    if (action.dismountVehicle) {
      player.ridingCreationId = null;
      player.ridingLabel = null;
    }
    if (action.explosionBurst) {
      state.explosionCounter += 1;
      state.lastBurstPos = {
        x: player.x - Math.sin(player.facingYaw) * 5,
        y: player.y + 3.5,
        z: player.z - Math.cos(player.facingYaw) * 5,
      };
    }
  }

  const fwdX = -Math.sin(player.facingYaw);
  const fwdZ = -Math.cos(player.facingYaw);
  const rightX = Math.cos(player.facingYaw);
  const rightZ = -Math.sin(player.facingYaw);

  for (const bp of result.summons) {
    const clampedCount = Math.max(1, Math.min(16, Math.round(bp.count || 1)));
    // Ring burst spawns actual collectible rings directly in front of player!
    if (bp.shape === 'ring_burst') {
      for (let i = 0; i < clampedCount; i++) {
        const arc = (i / Math.max(1, clampedCount)) * Math.PI * 2;
        const rad = 3.2 + (i % 3) * 1.4;
        state.rings.push({
          id: state.nextEntityId++,
          x: player.x + fwdX * 4 + Math.cos(arc) * rad,
          y: 0.95 + (i % 2) * 0.4,
          z: player.z + fwdZ * 4 + Math.sin(arc) * rad,
          collected: false,
        });
      }
      continue;
    }

    for (let i = 0; i < clampedCount; i++) {
      const spreadAngle = clampedCount === 1 ? 0 : (i - (clampedCount - 1) / 2) * 3.4;
      const distAhead = bp.category === 'structure' ? 9.5 : 5.2;
      const spawnX = Math.max(
        -CITY_HALF_EXTENT + 8,
        Math.min(CITY_HALF_EXTENT - 8, player.x + fwdX * distAhead + rightX * spreadAngle),
      );
      const spawnZ = Math.max(
        -CITY_HALF_EXTENT + 8,
        Math.min(CITY_HALF_EXTENT - 8, player.z + fwdZ * distAhead + rightZ * spreadAngle),
      );
      const spawnY = bp.behavior === 'fly' || bp.behavior === 'orbit' ? 3.5 : 0;

      const creationId = state.nextEntityId++;
      const angle = (creationId * 1.37) % (Math.PI * 2);
      const creation: SpawnedCreation = {
        id: creationId,
        owner: ownerId,
        blueprint: {
          ...bp,
          scale: Math.max(0.5, Math.min(3.5, bp.scale || 1)),
          shape: normalizeShape(bp.shape),
        },
        x: spawnX,
        y: spawnY,
        z: spawnZ,
        vx: Math.cos(angle) * 5.2,
        vz: Math.sin(angle) * 5.2,
        yaw: player.facingYaw,
        age: 0,
        baseX: spawnX,
        baseZ: spawnZ,
      };
      state.creations.push(creation);

      // Keep total spawned creations bounded to preserve smooth 60fps
      if (state.creations.length > 48) {
        state.creations.shift();
      }

      if (bp.rideable && i === 0) {
        player.ridingCreationId = creation.id;
        player.ridingLabel = bp.label;
      }
    }
  }
}

const VALID_SHAPES = new Set<SummonShape>([
  'car',
  'rocket',
  'ufo',
  'dragon',
  'yeti',
  'robot',
  'tower',
  'ramp',
  'fountain',
  'tree',
  'ring_burst',
  'portal',
  'meteor',
  'pyramid',
  'sculpture',
]);

function normalizeShape(shape: string): SummonShape {
  return VALID_SHAPES.has(shape as SummonShape) ? (shape as SummonShape) : 'sculpture';
}

export interface FreeCameraPose {
  x: number;
  y: number;
  z: number;
  lx: number;
  ly: number;
  lz: number;
}

/**
 * Computes third-person orbital camera position & look target aligned behind `camYaw`.
 */
export function computeFreeCameraTarget(
  px: number,
  py: number,
  pz: number,
  camYaw: number,
  isRiding: boolean,
): FreeCameraPose {
  const fwdX = -Math.sin(camYaw);
  const fwdZ = -Math.cos(camYaw);
  const camDist = isRiding ? 12.2 : 9.4;
  const camHeight = isRiding ? 5.6 : 4.6;
  const lookAhead = 5.0;

  return {
    x: px - fwdX * camDist,
    y: camHeight + py * 0.55,
    z: pz - fwdZ * camDist,
    lx: px + fwdX * lookAhead,
    ly: 1.2 + py * 0.65,
    lz: pz + fwdZ * lookAhead,
  };
}
