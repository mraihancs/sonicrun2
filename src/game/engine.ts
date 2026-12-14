import type {
  GameEvent,
  InputActions,
  LaneIndex,
  ObstacleKind,
  PowerupKind,
  RunSnapshot,
  SimulationState,
} from './types';

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function determineTwoPlayerWinner(
  p1: Pick<RunSnapshot, 'score' | 'distance'> & { reason?: RunSnapshot['reason'] },
  p2: Pick<RunSnapshot, 'score' | 'distance'> & { reason?: RunSnapshot['reason'] },
): { winner: 1 | 2 | 'tie'; marginScore: number; marginDistance: number; survivalWin?: boolean } {
  const marginScore = Math.abs(p1.score - p2.score);
  const marginDistance = Math.abs(p1.distance - p2.distance);
  const p1Survived = p1.reason === 'survived';
  const p2Survived = p2.reason === 'survived';
  if (p1Survived && p2.reason && !p2Survived) {
    return { winner: 1, marginScore, marginDistance, survivalWin: true };
  }
  if (p2Survived && p1.reason && !p1Survived) {
    return { winner: 2, marginScore, marginDistance, survivalWin: true };
  }
  if (p1.score > p2.score) {
    return { winner: 1, marginScore, marginDistance };
  }
  if (p2.score > p1.score) {
    return { winner: 2, marginScore, marginDistance };
  }
  if (p1.distance > p2.distance) {
    return { winner: 1, marginScore, marginDistance };
  }
  if (p2.distance > p1.distance) {
    return { winner: 2, marginScore, marginDistance };
  }
  return { winner: 'tie', marginScore: 0, marginDistance: 0 };
}

export const LANE_WIDTH = 2.4;
export const LANE_CENTERS: readonly [number, number, number] = [-LANE_WIDTH, 0, LANE_WIDTH];
export const TRACK_HALF_WIDTH = 3.9;
export const SEGMENT_LENGTH = 36;

export const BASE_SPEED = 21;
export const MAX_SPEED = 44;
export const BOOST_SPEED_MULTIPLIER = 1.48;
export const BOOST_DURATION = 4.5;
export const BOOST_CHARGE_PER_RING = 5;

export const JUMP_VELOCITY = 15.2;
export const GRAVITY = -42;
export const SLIDE_DURATION = 0.65;
export const JUMP_BUFFER_TIME = 0.12;
export const COYOTE_TIME = 0.1;
export const GUARDIAN_THREAT_DURATION = 7.0;
export const INVULN_DURATION = 1.25;

export function createInitialSimulationState(rng: () => number = Math.random): SimulationState {
  const state: SimulationState = {
    distance: 0,
    score: 0,
    rings: 0,
    smashedCount: 0,
    speed: BASE_SPEED,

    targetLane: 1,
    playerX: 0,
    playerY: 0,
    playerVy: 0,
    isGrounded: true,
    isSliding: false,
    slideTimer: 0,
    jumpBufferTimer: 0,
    coyoteTimer: COYOTE_TIME,
    bankAngle: 0,

    boostCharge: 0,
    isBoosting: false,
    boostTimer: 0,

    shieldActive: false,
    magnetTimer: 0,
    multiplierTimer: 0,

    stumbleTimer: 0,
    invulnTimer: 0,
    hitstopTimer: 0,
    cameraTrauma: 0,
    fallTimer: 0,
    isFalling: false,

    nextEntityId: 1,
    nextSpawnZ: -26,
    obstacles: [],
    collectibles: [],

    gameOver: false,
    gameOverReason: null,
  };

  // Seed opening ring trail so player starts with an inviting sightline and safe opening seconds
  for (let i = 0; i < 6; i++) {
    state.collectibles.push({
      id: state.nextEntityId++,
      kind: 'ring',
      lane: 1,
      x: 0,
      y: 0.9,
      z: -12 - i * 2.8,
      collected: false,
    });
  }

  // Pre-populate ahead to -170m
  while (state.nextSpawnZ > -170) {
    spawnPatternAhead(state, rng);
  }

  return state;
}

export function computeTargetSpeed(distance: number, isBoosting: boolean): number {
  const ramp = Math.min(MAX_SPEED - BASE_SPEED, distance * 0.016);
  const base = BASE_SPEED + ramp;
  return isBoosting ? base * BOOST_SPEED_MULTIPLIER : base;
}

export function computeScoreMultiplier(state: Pick<SimulationState, 'rings' | 'multiplierTimer' | 'isBoosting'>): number {
  const ringTier = Math.min(4, Math.floor(state.rings / 25));
  let mult = 1 + ringTier;
  if (state.multiplierTimer > 0) mult *= 2;
  if (state.isBoosting) mult += 1;
  return mult;
}

export function spawnPatternAhead(state: SimulationState, rng: () => number): void {
  const zBase = state.nextSpawnZ;
  const difficulty = Math.min(1, state.distance / 1400);

  // Opening safety: keep center lane clear of lethal walls on the very first chunk
  const isOpeningGrace = Math.abs(zBase) < 75;

  const patternRoll = rng();
  const safeLane = Math.floor(rng() * 3) as LaneIndex;

  if (isOpeningGrace) {
    // Gentle side monoliths + ring arc in center so untouched player survives first ~3.5s
    const sideLane = (rng() < 0.5 ? 0 : 2) as LaneIndex;
    state.obstacles.push({
      id: state.nextEntityId++,
      kind: 'low_barrier',
      lane: sideLane,
      z: zBase - 12,
      smashed: false,
      hitProcessed: false,
    });
    for (let i = 0; i < 5; i++) {
      state.collectibles.push({
        id: state.nextEntityId++,
        kind: 'ring',
        lane: 1,
        x: LANE_CENTERS[1],
        y: 0.9,
        z: zBase - 4 - i * 3,
        collected: false,
      });
    }
    state.nextSpawnZ -= 26;
    return;
  }

  if (patternRoll < 0.22) {
    // Jumpable low barrier with overhead ring arc in 1-2 lanes
    const blockedCount = difficulty > 0.45 && rng() < 0.5 ? 2 : 1;
    const lanes: LaneIndex[] = [0, 1, 2];
    for (let i = 0; i < blockedCount; i++) {
      const idx = Math.floor(rng() * lanes.length);
      const lane = lanes.splice(idx, 1)[0];
      state.obstacles.push({
        id: state.nextEntityId++,
        kind: 'low_barrier',
        lane,
        z: zBase - 10,
        smashed: false,
        hitProcessed: false,
      });
      // Arc of rings over barrier
      for (let r = -1; r <= 1; r++) {
        state.collectibles.push({
          id: state.nextEntityId++,
          kind: 'ring',
          lane,
          x: LANE_CENTERS[lane],
          y: r === 0 ? 2.55 : 1.75,
          z: zBase - 10 + r * 2.4,
          collected: false,
        });
      }
    }
    const openLane = lanes[0];
    for (let r = 0; r < 4; r++) {
      state.collectibles.push({
        id: state.nextEntityId++,
        kind: 'ring',
        lane: openLane,
        x: LANE_CENTERS[openLane],
        y: 0.9,
        z: zBase - 4 - r * 3.0,
        collected: false,
      });
    }
    state.nextSpawnZ -= 26 - difficulty * 4;
  } else if (patternRoll < 0.44) {
    // Overhead temple arch: slide under!
    const archLanes: LaneIndex[] = difficulty > 0.35 ? [0, 1, 2] : [safeLane, ((safeLane + 1) % 3) as LaneIndex];
    for (const lane of archLanes) {
      state.obstacles.push({
        id: state.nextEntityId++,
        kind: 'overhead_arch',
        lane,
        z: zBase - 12,
        smashed: false,
        hitProcessed: false,
      });
    }
    // Low ring line encouraging slide
    for (let r = 0; r < 4; r++) {
      state.collectibles.push({
        id: state.nextEntityId++,
        kind: 'ring',
        lane: safeLane,
        x: LANE_CENTERS[safeLane],
        y: 0.65,
        z: zBase - 6 - r * 3.2,
        collected: false,
      });
    }
    state.nextSpawnZ -= 28 - difficulty * 4;
  } else if (patternRoll < 0.66) {
    // Two tall monoliths leaving one clear slalom lane
    const lanes: LaneIndex[] = [0, 1, 2];
    const openLane = lanes.splice(safeLane, 1)[0];
    for (const blocked of lanes) {
      const kind: ObstacleKind = rng() < 0.72 ? 'tall_monolith' : 'curb_trip';
      state.obstacles.push({
        id: state.nextEntityId++,
        kind,
        lane: blocked,
        z: zBase - 11,
        smashed: false,
        hitProcessed: false,
      });
    }
    for (let r = 0; r < 5; r++) {
      state.collectibles.push({
        id: state.nextEntityId++,
        kind: 'ring',
        lane: openLane,
        x: LANE_CENTERS[openLane],
        y: 0.9,
        z: zBase - 3 - r * 2.8,
        collected: false,
      });
    }
    // Powerup chance in open lane
    if (rng() < 0.24) {
      const pKinds: PowerupKind[] = ['magnet', 'shield', 'multiplier'];
      const pKind = pKinds[Math.floor(rng() * pKinds.length)];
      state.collectibles.push({
        id: state.nextEntityId++,
        kind: pKind,
        lane: openLane,
        x: LANE_CENTERS[openLane],
        y: 1.2,
        z: zBase - 18,
        collected: false,
      });
    }
    state.nextSpawnZ -= 26 - difficulty * 4;
  } else if (patternRoll < 0.84) {
    // Broken bridge gap across full track (must jump!) + curb trip or boulder before/after
    state.obstacles.push({
      id: state.nextEntityId++,
      kind: 'gap',
      lane: 1,
      fullTrack: true,
      z: zBase - 14,
      smashed: false,
      hitProcessed: false,
    });
    // Jump arc of rings across the pit
    for (let r = -1; r <= 1; r++) {
      state.collectibles.push({
        id: state.nextEntityId++,
        kind: 'ring',
        lane: safeLane,
        x: LANE_CENTERS[safeLane],
        y: r === 0 ? 2.6 : 1.7,
        z: zBase - 14 + r * 2.4,
        collected: false,
      });
    }
    state.nextSpawnZ -= 32 - difficulty * 4;
  } else {
    // Rolling temple boulder + curb hazard on adjacent lane
    const boulderLane = safeLane;
    const altLane = ((safeLane + 1) % 3) as LaneIndex;
    const freeLane = ((safeLane + 2) % 3) as LaneIndex;
    state.obstacles.push({
      id: state.nextEntityId++,
      kind: 'boulder',
      lane: boulderLane,
      z: zBase - 22,
      smashed: false,
      hitProcessed: false,
      speedOffset: 9 + difficulty * 6,
    });
    state.obstacles.push({
      id: state.nextEntityId++,
      kind: 'curb_trip',
      lane: altLane,
      z: zBase - 10,
      smashed: false,
      hitProcessed: false,
    });
    for (let r = 0; r < 4; r++) {
      state.collectibles.push({
        id: state.nextEntityId++,
        kind: 'ring',
        lane: freeLane,
        x: LANE_CENTERS[freeLane],
        y: 0.9,
        z: zBase - 4 - r * 2.8,
        collected: false,
      });
    }
    state.nextSpawnZ -= 28 - difficulty * 3;
  }
}

export function stepSimulation(
  state: SimulationState,
  input: InputActions,
  rawDt: number,
  rng: () => number = Math.random,
): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.gameOver) return events;

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.cameraTrauma = Math.max(0, state.cameraTrauma - dt * 1.9);

  // Handle hitstop freeze (only camera trauma/visual timer ticks)
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return events;
  }

  // Handle pit falling animation before Game Over triggers
  if (state.isFalling) {
    state.playerVy += GRAVITY * dt;
    state.playerY += state.playerVy * dt;
    state.fallTimer += dt;
    if (state.fallTimer >= 0.42 || state.playerY < -3.6) {
      state.gameOver = true;
      state.gameOverReason = 'pit';
      events.push({ type: 'gameover', reason: 'pit' });
    }
    return events;
  }

  // Timers
  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
  if (state.multiplierTimer > 0) state.multiplierTimer = Math.max(0, state.multiplierTimer - dt);
  if (state.stumbleTimer > 0) state.stumbleTimer = Math.max(0, state.stumbleTimer - dt);

  if (state.isBoosting) {
    state.boostTimer -= dt;
    state.boostCharge = Math.max(0, (state.boostTimer / BOOST_DURATION) * 100);
    if (state.boostTimer <= 0) {
      state.isBoosting = false;
      state.boostTimer = 0;
      state.boostCharge = 0;
      state.invulnTimer = Math.max(state.invulnTimer, 0.8);
    }
  } else if (input.boostJustPressed && state.boostCharge >= 100) {
    state.isBoosting = true;
    state.boostTimer = BOOST_DURATION;
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.35);
    events.push({ type: 'boost_start' });
  }

  // Lane switching
  if (input.laneDelta !== 0) {
    const nextLane = Math.max(0, Math.min(2, state.targetLane + input.laneDelta)) as LaneIndex;
    if (nextLane !== state.targetLane) {
      state.targetLane = nextLane;
      events.push({ type: 'lane' });
    }
  }

  const targetX = LANE_CENTERS[state.targetLane];
  const prevX = state.playerX;
  const laneBlend = 1 - Math.exp(-16 * dt);
  state.playerX += (targetX - state.playerX) * laneBlend;
  const lateralVel = (state.playerX - prevX) / Math.max(dt, 0.0001);
  const targetBank = Math.max(-0.42, Math.min(0.42, -lateralVel * 0.025));
  state.bankAngle += (targetBank - state.bankAngle) * (1 - Math.exp(-14 * dt));

  // Jump buffering & coyote time
  if (input.jumpJustPressed) {
    state.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else if (state.jumpBufferTimer > 0) {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.isGrounded) {
    state.coyoteTimer = COYOTE_TIME;
  } else if (state.coyoteTimer > 0) {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  // Slide handling (can also fast-fall out of a jump into a slide)
  if (input.slideJustPressed) {
    if (!state.isGrounded && state.playerVy > -12) {
      state.playerVy = -20; // fast drop
    }
    state.isSliding = true;
    state.slideTimer = SLIDE_DURATION;
    events.push({ type: 'slide' });
  }

  if (state.isSliding) {
    state.slideTimer -= dt;
    if (state.slideTimer <= 0) {
      state.isSliding = false;
      state.slideTimer = 0;
    }
  }

  // Trigger jump if buffered and grounded/coyote
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.playerVy = JUMP_VELOCITY;
    state.isGrounded = false;
    state.isSliding = false;
    state.slideTimer = 0;
    state.jumpBufferTimer = 0;
    state.coyoteTimer = 0;
    events.push({ type: 'jump' });
  }

  // Variable jump cut if jump released early while ascending
  if (!input.jumpHeld && state.playerVy > 5 && !state.isGrounded) {
    state.playerVy *= Math.pow(0.45, dt * 15);
  }

  // Vertical integration
  if (!state.isGrounded || state.playerVy > 0) {
    state.playerVy += GRAVITY * dt;
    state.playerY += state.playerVy * dt;
    if (state.playerY <= 0) {
      state.playerY = 0;
      state.playerVy = 0;
      if (!state.isGrounded) {
        state.isGrounded = true;
        events.push({ type: 'land' });
      }
    }
  }

  // Speed & distance advancement
  const targetSpeed = computeTargetSpeed(state.distance, state.isBoosting);
  state.speed += (targetSpeed - state.speed) * (1 - Math.exp(-8 * dt));
  const dz = state.speed * dt;
  state.distance += dz;

  const mult = computeScoreMultiplier(state);
  state.score += dz * 2.5 * mult;

  // Advance world entities toward player (player stays at z = 0)
  state.nextSpawnZ += dz;
  while (state.nextSpawnZ > -175) {
    spawnPatternAhead(state, rng);
  }

  // Collectibles update & pickup
  const magnetActive = state.magnetTimer > 0 || state.isBoosting;
  for (const col of state.collectibles) {
    if (col.collected) continue;
    col.z += dz;

    if (magnetActive && col.kind === 'ring' && col.z > -18 && col.z < 2.2) {
      const pull = 1 - Math.exp(-13 * dt);
      col.x += (state.playerX - col.x) * pull;
      col.y += (state.playerY + 0.85 - col.y) * pull;
      col.z += (0 - col.z) * (pull * 0.5);
    }

    const dx = Math.abs(col.x - state.playerX);
    const dy = Math.abs(col.y - (state.playerY + (state.isSliding ? 0.55 : 0.95)));
    const dzDist = Math.abs(col.z);

    if (dx < 1.15 && dy < 1.25 && dzDist < 1.35) {
      col.collected = true;
      if (col.kind === 'ring') {
        state.rings += 1;
        state.score += 10 * mult;
        if (!state.isBoosting) {
          state.boostCharge = Math.min(100, state.boostCharge + BOOST_CHARGE_PER_RING);
        }
        events.push({ type: 'ring', count: state.rings });
      } else {
        if (col.kind === 'magnet') state.magnetTimer = 8.0;
        else if (col.kind === 'shield') state.shieldActive = true;
        else if (col.kind === 'multiplier') state.multiplierTimer = 10.0;
        state.score += 75 * mult;
        events.push({ type: 'powerup', kind: col.kind });
      }
    }
  }

  // Obstacles update & collision checks
  for (const obs of state.obstacles) {
    if (obs.smashed) {
      obs.z += dz;
      continue;
    }

    const obsDz = dz + (obs.speedOffset ?? 0) * dt;
    obs.z += obsDz;

    if (obs.hitProcessed) continue;

    // Check Z overlap with player at z = 0
    const zHalfExtent = obs.kind === 'gap' ? 1.85 : obs.kind === 'boulder' ? 0.95 : 0.75;
    if (Math.abs(obs.z) > zHalfExtent) continue;

    if (obs.kind === 'gap') {
      // Pit spans full width; safe if boosting or jumped high enough
      if (state.isBoosting) continue;
      if (state.playerY < 0.32) {
        obs.hitProcessed = true;
        if (state.shieldActive) {
          state.shieldActive = false;
          state.playerVy = JUMP_VELOCITY * 0.85;
          state.isGrounded = false;
          state.invulnTimer = INVULN_DURATION;
          state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.5);
          events.push({ type: 'shield_break' });
        } else {
          state.isFalling = true;
          state.playerVy = -6;
          state.fallTimer = 0;
          state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.65);
        }
      }
      continue;
    }

    // Lane-specific obstacles
    const obsX = LANE_CENTERS[obs.lane];
    if (Math.abs(state.playerX - obsX) > 1.05) continue;

    // Check vertical / slide clearances
    let cleared = false;
    if (obs.kind === 'low_barrier') {
      cleared = state.playerY >= 1.1;
    } else if (obs.kind === 'overhead_arch') {
      cleared = state.isSliding || state.playerY >= 2.65;
    } else if (obs.kind === 'curb_trip') {
      cleared = state.playerY >= 0.72;
    } else if (obs.kind === 'boulder') {
      cleared = state.playerY >= 1.35;
    } else if (obs.kind === 'tall_monolith') {
      cleared = false;
    }

    if (cleared) continue;

    obs.hitProcessed = true;

    if (state.isBoosting) {
      obs.smashed = true;
      state.smashedCount += 1;
      state.score += 250 * mult;
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.35);
      events.push({ type: 'smash', x: obsX, z: obs.z });
      continue;
    }

    if (state.invulnTimer > 0) {
      continue;
    }

    if (state.shieldActive) {
      state.shieldActive = false;
      obs.smashed = true;
      state.invulnTimer = INVULN_DURATION;
      state.hitstopTimer = 0.045;
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.55);
      events.push({ type: 'shield_break' });
      continue;
    }

    if (obs.kind === 'curb_trip') {
      if (state.stumbleTimer > 0) {
        state.gameOver = true;
        state.gameOverReason = 'chased';
        state.hitstopTimer = 0.06;
        state.cameraTrauma = 0.9;
        events.push({ type: 'gameover', reason: 'chased' });
      } else {
        state.stumbleTimer = GUARDIAN_THREAT_DURATION;
        state.invulnTimer = INVULN_DURATION;
        state.hitstopTimer = 0.045;
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.55);
        events.push({ type: 'stumble' });
      }
      continue;
    }

    // Fatal obstacle impact
    state.gameOver = true;
    state.gameOverReason = 'crash';
    state.hitstopTimer = 0.065;
    state.cameraTrauma = 1.0;
    events.push({ type: 'gameover', reason: 'crash' });
  }

  // Prune entities far behind camera
  state.collectibles = state.collectibles.filter((c) => !c.collected && c.z < 12);
  state.obstacles = state.obstacles.filter((o) => o.z < 14);

  return events;
}
