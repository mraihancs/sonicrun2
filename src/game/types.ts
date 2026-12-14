export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'single' | 'two' | 'free-single' | 'free-two';

export type LaneIndex = 0 | 1 | 2;

export type ObstacleKind =
  | 'low_barrier'
  | 'overhead_arch'
  | 'tall_monolith'
  | 'curb_trip'
  | 'boulder'
  | 'gap';

export type PowerupKind = 'magnet' | 'shield' | 'multiplier';

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex; // ignored when fullTrack is true (e.g. gap)
  fullTrack?: boolean;
  z: number; // world Z (player is at z=0, track approaches from negative Z toward 0)
  smashed: boolean;
  hitProcessed: boolean;
  speedOffset?: number; // e.g., rolling boulders move toward player faster
}

export interface CollectibleEntity {
  id: number;
  kind: 'ring' | PowerupKind;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface RunSnapshot {
  distance: number;
  score: number;
  rings: number;
  bestScore: number;
  bestDistance: number;
  smashedCount: number;
  reason: 'crash' | 'chased' | 'pit' | 'manual' | 'survived';
}

export interface PlayerHudState {
  distance: number;
  score: number;
  rings: number;
  multiplier: number;
  boostCharge: number; // 0..100
  isBoosting: boolean;
  boostRemaining: number;
  shieldActive: boolean;
  magnetRemaining: number;
  multiplierRemaining: number;
  guardianThreat: boolean;
  guardianTime: number;
  speed: number;
  eliminated: boolean;
  snapshot: RunSnapshot | null;
}

export type CityTimeOfDay = 'day' | 'sunset' | 'night' | 'neon';
export type CityWeather = 'clear' | 'rain' | 'snow' | 'meteor_shower';

export interface FreeRunStatsHud {
  p1Rings: number;
  p2Rings: number;
  p1Speed: number;
  p2Speed: number;
  p1Riding: string | null;
  p2Riding: string | null;
  timeOfDay: CityTimeOfDay;
  weather: CityWeather;
  spawnedCount: number;
}

export interface HudState {
  mode: GameMode;
  phase: GamePhase;
  distance: number;
  score: number;
  rings: number;
  bestScore: number;
  bestDistance: number;
  multiplier: number;
  boostCharge: number; // 0..100
  isBoosting: boolean;
  boostRemaining: number;
  shieldActive: boolean;
  magnetRemaining: number;
  multiplierRemaining: number;
  guardianThreat: boolean;
  guardianTime: number;
  speed: number;
  muted: boolean;
  lastSnapshot: RunSnapshot | null;
  p2: PlayerHudState;
  freeRun: FreeRunStatsHud;
}

export type GameEvent =
  | { type: 'ring'; count: number }
  | { type: 'powerup'; kind: PowerupKind }
  | { type: 'jump' }
  | { type: 'land' }
  | { type: 'slide' }
  | { type: 'lane' }
  | { type: 'boost_start' }
  | { type: 'smash'; z: number; x: number }
  | { type: 'shield_break' }
  | { type: 'stumble' }
  | { type: 'gameover'; reason: 'crash' | 'chased' | 'pit' };

export interface InputActions {
  laneDelta: -1 | 0 | 1;
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  slideJustPressed: boolean;
  boostJustPressed: boolean;
}

export interface SimulationState {
  distance: number;
  score: number;
  rings: number;
  smashedCount: number;
  speed: number;

  targetLane: LaneIndex;
  playerX: number;
  playerY: number;
  playerVy: number;
  isGrounded: boolean;
  isSliding: boolean;
  slideTimer: number;
  jumpBufferTimer: number;
  coyoteTimer: number;
  bankAngle: number;

  boostCharge: number;
  isBoosting: boolean;
  boostTimer: number;

  shieldActive: boolean;
  magnetTimer: number;
  multiplierTimer: number;

  stumbleTimer: number;
  invulnTimer: number;
  hitstopTimer: number;
  cameraTrauma: number;
  fallTimer: number;
  isFalling: boolean;

  nextEntityId: number;
  nextSpawnZ: number;
  obstacles: ObstacleEntity[];
  collectibles: CollectibleEntity[];

  gameOver: boolean;
  gameOverReason: 'crash' | 'chased' | 'pit' | null;
}
