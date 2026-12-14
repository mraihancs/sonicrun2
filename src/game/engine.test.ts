import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOST_CHARGE_PER_RING,
  BOOST_DURATION,
  LANE_CENTERS,
  createInitialSimulationState,
  createSeededRng,
  determineTwoPlayerWinner,
  stepSimulation,
} from './engine';
import { DEATH_SEQUENCE_DURATION, evaluateDeathSequence } from './deathSequence';
import type { InputActions } from './types';

const NO_INPUT: InputActions = {
  laneDelta: 0,
  jumpJustPressed: false,
  jumpHeld: false,
  slideJustPressed: false,
  boostJustPressed: false,
};

test('player survives first 3 seconds with zero input', () => {
  const state = createInitialSimulationState();
  for (let i = 0; i < 90; i++) {
    stepSimulation(state, NO_INPUT, 1 / 30, () => 0.5);
  }
  assert.equal(state.gameOver, false);
  assert.ok(state.distance > 50, 'Sonic should advance down the temple causeway');
  assert.ok(state.rings >= 4, 'Sonic should collect opening rings');
});

test('lane switching clamps within 0..2 and moves playerX smoothly', () => {
  const state = createInitialSimulationState();
  assert.equal(state.targetLane, 1);

  stepSimulation(state, { ...NO_INPUT, laneDelta: -1 }, 0.016, () => 0.5);
  assert.equal(state.targetLane, 0);

  // Attempting to move further left stays at lane 0
  stepSimulation(state, { ...NO_INPUT, laneDelta: -1 }, 0.016, () => 0.5);
  assert.equal(state.targetLane, 0);

  for (let i = 0; i < 25; i++) {
    stepSimulation(state, NO_INPUT, 0.03, () => 0.5);
  }
  assert.ok(Math.abs(state.playerX - LANE_CENTERS[0]) < 0.05);
});

test('jumping clears low_barrier while standing hits it', () => {
  const stateStanding = createInitialSimulationState();
  stateStanding.obstacles = [
    { id: 999, kind: 'low_barrier', lane: 1, z: -0.4, smashed: false, hitProcessed: false },
  ];
  const evCrash = stepSimulation(stateStanding, NO_INPUT, 0.03, () => 0.5);
  assert.equal(stateStanding.gameOver, true);
  assert.equal(stateStanding.gameOverReason, 'crash');
  assert.ok(evCrash.some((e) => e.type === 'gameover'));

  const stateJumping = createInitialSimulationState();
  stateJumping.obstacles = [
    { id: 999, kind: 'low_barrier', lane: 1, z: -4.0, smashed: false, hitProcessed: false },
  ];
  stepSimulation(stateJumping, { ...NO_INPUT, jumpJustPressed: true, jumpHeld: true }, 0.03, () => 0.5);
  for (let i = 0; i < 12; i++) {
    stepSimulation(stateJumping, { ...NO_INPUT, jumpHeld: true }, 0.03, () => 0.5);
  }
  assert.equal(stateJumping.gameOver, false);
});

test('sliding clears overhead_arch while standing crashes', () => {
  const state = createInitialSimulationState();
  state.obstacles = [
    { id: 888, kind: 'overhead_arch', lane: 1, z: -0.5, smashed: false, hitProcessed: false },
  ];
  stepSimulation(state, { ...NO_INPUT, slideJustPressed: true }, 0.03, () => 0.5);
  assert.equal(state.isSliding, true);
  assert.equal(state.gameOver, false);
});

test('curb_trip triggers guardian stumble first, then gameOver on second stumble', () => {
  const state = createInitialSimulationState();
  state.obstacles = [
    { id: 101, kind: 'curb_trip', lane: 1, z: -0.2, smashed: false, hitProcessed: false },
  ];
  const ev1 = stepSimulation(state, NO_INPUT, 0.03, () => 0.5);
  assert.equal(state.gameOver, false);
  assert.ok(state.stumbleTimer > 0);
  assert.ok(ev1.some((e) => e.type === 'stumble'));

  // Clear invulnerability & hitstop (simulating >1.3s clean run), hit second curb_trip while guardian is threatening
  state.invulnTimer = 0;
  state.hitstopTimer = 0;
  state.obstacles = [
    { id: 102, kind: 'curb_trip', lane: 1, z: -0.2, smashed: false, hitProcessed: false },
  ];
  const ev2 = stepSimulation(state, NO_INPUT, 0.03, () => 0.5);
  assert.equal(state.gameOver, true);
  assert.equal(state.gameOverReason, 'chased');
  assert.ok(ev2.some((e) => e.type === 'gameover' && e.reason === 'chased'));
});

test('boost activates at 100 charge and smashes monoliths instead of crashing', () => {
  const state = createInitialSimulationState();
  state.boostCharge = 100;
  state.obstacles = [
    { id: 777, kind: 'tall_monolith', lane: 1, z: -1.5, smashed: false, hitProcessed: false },
  ];

  const evStart = stepSimulation(state, { ...NO_INPUT, boostJustPressed: true }, 0.03, () => 0.5);
  assert.equal(state.isBoosting, true);
  assert.ok(state.boostTimer <= BOOST_DURATION && state.boostTimer > BOOST_DURATION - 0.1);
  assert.ok(evStart.some((e) => e.type === 'boost_start'));

  let smashed = false;
  for (let i = 0; i < 6; i++) {
    const evs = stepSimulation(state, NO_INPUT, 0.03, () => 0.5);
    if (evs.some((e) => e.type === 'smash')) smashed = true;
  }
  assert.equal(smashed, true);
  assert.equal(state.gameOver, false);
  assert.equal(state.smashedCount, 1);
});

test('shield powerup absorbs fatal collision once', () => {
  const state = createInitialSimulationState();
  state.shieldActive = true;
  state.obstacles = [
    { id: 555, kind: 'tall_monolith', lane: 1, z: -0.2, smashed: false, hitProcessed: false },
  ];
  const evs = stepSimulation(state, NO_INPUT, 0.03, () => 0.5);
  assert.equal(state.shieldActive, false);
  assert.equal(state.gameOver, false);
  assert.ok(evs.some((e) => e.type === 'shield_break'));
});

test('ring collection increases boost charge and rings count', () => {
  const state = createInitialSimulationState();
  state.collectibles = [
    { id: 201, kind: 'ring', lane: 1, x: 0, y: 0.9, z: -0.2, collected: false },
  ];
  stepSimulation(state, NO_INPUT, 0.03, () => 0.5);
  assert.equal(state.rings, 1);
  assert.equal(state.boostCharge, BOOST_CHARGE_PER_RING);
});

test('seeded RNG generates identical two-player courses', () => {
  const rng1 = createSeededRng(123456);
  const rng2 = createSeededRng(123456);
  const p1 = createInitialSimulationState(rng1);
  const p2 = createInitialSimulationState(rng2);

  assert.deepEqual(p1.obstacles, p2.obstacles);
  assert.deepEqual(p1.collectibles, p2.collectibles);
});

test('determineTwoPlayerWinner evaluates score first and distance as tiebreaker', () => {
  assert.deepEqual(
    determineTwoPlayerWinner({ score: 2500, distance: 300 }, { score: 1900, distance: 340 }),
    { winner: 1, marginScore: 600, marginDistance: 40 },
  );
  assert.deepEqual(
    determineTwoPlayerWinner({ score: 1800, distance: 250 }, { score: 2100, distance: 240 }),
    { winner: 2, marginScore: 300, marginDistance: 10 },
  );
  assert.deepEqual(
    determineTwoPlayerWinner({ score: 2000, distance: 320 }, { score: 2000, distance: 350 }),
    { winner: 2, marginScore: 0, marginDistance: 30 },
  );
  assert.deepEqual(
    determineTwoPlayerWinner({ score: 2000, distance: 320 }, { score: 2000, distance: 320 }),
    { winner: 'tie', marginScore: 0, marginDistance: 0 },
  );
  assert.deepEqual(
    determineTwoPlayerWinner(
      { score: 2500, distance: 300, reason: 'crash' },
      { score: 1200, distance: 280, reason: 'survived' },
    ),
    { winner: 2, marginScore: 1300, marginDistance: 20, survivalWin: true },
  );
});

test('death sequence progresses through lunge, lift, feed, gulp, and done', () => {
  const s0 = evaluateDeathSequence(0.1);
  assert.equal(s0.phase, 'lunge');
  assert.equal(s0.playerVisible, true);
  assert.equal(s0.playerScale, 1);

  const sLift = evaluateDeathSequence(0.75);
  assert.equal(sLift.phase, 'lift');
  assert.ok(sLift.armAngle > 1.0, 'Yeti right arm raises high during lift');
  assert.equal(sLift.playerVisible, true);

  const sFeed = evaluateDeathSequence(1.3);
  assert.equal(sFeed.phase, 'feed');
  assert.ok(sFeed.jawOpen > 0.5, 'Yeti jaw opens wide to eat player');
  assert.ok(sFeed.playerScale < 1 && sFeed.playerScale > 0);

  const sGulp = evaluateDeathSequence(1.65);
  assert.equal(sGulp.phase, 'gulp');
  assert.equal(sGulp.playerVisible, false);
  assert.equal(sGulp.isSwallowedFrame, true);

  const sDone = evaluateDeathSequence(DEATH_SEQUENCE_DURATION);
  assert.equal(sDone.phase, 'done');
  assert.equal(sDone.playerVisible, false);
});
