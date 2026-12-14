import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLocalPhoneCommand } from './freeRunCommands';
import {
  applyPhoneExecution,
  CITY_HALF_EXTENT,
  computeFreeCameraTarget,
  createInitialFreeRunState,
  stepFreeRunSimulation,
  type FreeRunInput,
} from './freeRunEngine';

const IDLE_INPUT: FreeRunInput = {
  moveX: 0,
  moveZ: 0,
  jumpJustPressed: false,
  boostHeld: false,
};

test('Free Run city spawns players in open central plaza clear of buildings', () => {
  const state = createInitialFreeRunState();
  assert.ok(CITY_HALF_EXTENT >= 300, 'Free Run city spans at least 600m x 600m');
  assert.ok(state.buildings.length >= 48, 'City contains extensive district skyscrapers and blocks');
  assert.ok(state.rings.length >= 20, 'City contains collectible rings across districts');

  for (const b of state.buildings) {
    const p1Inside =
      Math.abs(state.p1.x - b.x) < b.width * 0.5 + 1 &&
      Math.abs(state.p1.z - b.z) < b.depth * 0.5 + 1;
    const p2Inside =
      Math.abs(state.p2.x - b.x) < b.width * 0.5 + 1 &&
      Math.abs(state.p2.z - b.z) < b.depth * 0.5 + 1;
    assert.equal(p1Inside, false);
    assert.equal(p2Inside, false);
  }
});

test('Free Run movement resolves building collisions smoothly without overlap', () => {
  const state = createInitialFreeRunState();
  const targetBuilding = state.buildings[0];
  state.p1.x = targetBuilding.x;
  state.p1.z = targetBuilding.z + targetBuilding.depth * 0.5 + 0.2;

  stepFreeRunSimulation(state, { ...IDLE_INPUT, moveZ: -1 }, null, 0.03);

  const halfW = targetBuilding.width * 0.5 + 0.5;
  const halfD = targetBuilding.depth * 0.5 + 0.5;
  const stillInside =
    Math.abs(state.p1.x - targetBuilding.x) < halfW &&
    Math.abs(state.p1.z - targetBuilding.z) < halfD;
  assert.equal(stillInside, false, 'Player is pushed cleanly outside building walls');
});

test('Free Run turning rotates facingYaw, forward movement, and camera orbit together', () => {
  const state = createInitialFreeRunState();
  const startX = state.p1.x;
  const startZ = state.p1.z;

  // Turn right (~90 deg) then run forward
  for (let i = 0; i < 12; i++) {
    stepFreeRunSimulation(state, { ...IDLE_INPUT, moveX: 1 }, null, 0.05);
  }
  assert.ok(state.p1.facingYaw < -1.0, 'Turning right decreases yaw cleanly');

  const yawAfterRightTurn = state.p1.facingYaw;
  for (let i = 0; i < 10; i++) {
    stepFreeRunSimulation(state, { ...IDLE_INPUT, moveZ: -1 }, null, 0.04);
  }
  assert.ok(state.p1.x > startX + 0.5, 'Moving forward after turning right travels toward +X');

  // Camera sits strictly behind player along facingYaw and looks ahead
  const camPose = computeFreeCameraTarget(state.p1.x, state.p1.y, state.p1.z, yawAfterRightTurn, false);
  const camToPlayerX = state.p1.x - camPose.x;
  const camToPlayerZ = state.p1.z - camPose.z;
  const expectedFwdX = -Math.sin(yawAfterRightTurn);
  const expectedFwdZ = -Math.cos(yawAfterRightTurn);
  const dot = camToPlayerX * expectedFwdX + camToPlayerZ * expectedFwdZ;
  assert.ok(dot > 8.5, 'Camera sits behind player aligned with rotated facing direction');
  assert.ok(camPose.lx > state.p1.x, 'Look target points ahead in rotated direction');

  // Verify reverse direction (facing +Z, yaw = PI)
  const backCam = computeFreeCameraTarget(0, 0, 0, Math.PI, false);
  assert.ok(backCam.z < -8, 'At 180 deg turn camera orbits to -Z behind player');
  assert.ok(backCam.lz > 4, 'At 180 deg turn camera looks ahead toward +Z');
  assert.ok(Math.abs(startZ - state.p1.z) >= 0);
});

test('Phone local command parser interprets vehicles, creatures, weather, and physics', () => {
  const carCmd = parseLocalPhoneCommand('spawn a red sports car');
  assert.ok(carCmd);
  assert.equal(carCmd.summons[0].shape, 'car');
  assert.equal(carCmd.summons[0].rideable, true);
  assert.equal(carCmd.summons[0].primaryColor, '#ef4444');

  const dragonCmd = parseLocalPhoneCommand('summon 2 giant golden dragons and make it night');
  assert.ok(dragonCmd);
  assert.equal(dragonCmd.summons[0].shape, 'dragon');
  assert.equal(dragonCmd.summons[0].count, 2);
  assert.ok(dragonCmd.summons[0].scale > 2);
  assert.equal(dragonCmd.worldAction?.timeOfDay, 'night');
});

test('Applying phone execution spawns creations, mounts vehicle, and alters sky/weather', () => {
  const state = createInitialFreeRunState();
  const cmd = parseLocalPhoneCommand('spawn a blue sports car and make it rain');
  assert.ok(cmd);

  applyPhoneExecution(state, 1, cmd);

  assert.equal(state.weather, 'rain');
  assert.equal(state.creations.length, 1);
  assert.equal(state.creations[0].owner, 1);
  assert.equal(state.p1.ridingCreationId, state.creations[0].id);

  // Two-player phone isolation: P2 summoning dragon sets P2 as owner and leaves P1 intact
  const p2Cmd = parseLocalPhoneCommand('summon a purple dragon');
  assert.ok(p2Cmd);
  applyPhoneExecution(state, 2, p2Cmd);
  assert.equal(state.creations.length, 2);
  assert.equal(state.creations[1].owner, 2);
});
