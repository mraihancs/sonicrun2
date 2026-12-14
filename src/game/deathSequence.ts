export const DEATH_SEQUENCE_DURATION = 1.95;

export type DeathPhase = 'lunge' | 'lift' | 'feed' | 'gulp' | 'done';

export interface DeathPoseSample {
  phase: DeathPhase;
  armAngle: number;
  armOut: number;
  bodyPitch: number;
  jawOpen: number;
  playerScale: number;
  playerVisible: boolean;
  isSwallowedFrame: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Pure deterministic choreography for the Yeti picking up and eating the defeated player.
 * Timeline (1.95s):
 * - 0.00..0.38s (lunge): Yeti rushes in and reaches down to grab player.
 * - 0.38..0.95s (lift): Yeti stands up and hoists player high in its right hand.
 * - 0.95..1.45s (feed): Yeti opens jaws wide and brings hand + shrinking player into mouth.
 * - 1.45..1.95s (gulp): Player disappears inside mouth, Yeti chomps and roars before Game Over.
 */
export function evaluateDeathSequence(elapsed: number): DeathPoseSample {
  if (elapsed >= DEATH_SEQUENCE_DURATION) {
    return {
      phase: 'done',
      armAngle: 0.45,
      armOut: 0.12,
      bodyPitch: 0.04,
      jawOpen: 0.12,
      playerScale: 0,
      playerVisible: false,
      isSwallowedFrame: true,
    };
  }

  if (elapsed < 0.38) {
    const t = smoothstep(elapsed / 0.38);
    return {
      phase: 'lunge',
      armAngle: 0.45 + t * 0.8,
      armOut: 0.14 + t * 0.12,
      bodyPitch: -0.16 + t * 0.08,
      jawOpen: t * 0.28,
      playerScale: 1,
      playerVisible: true,
      isSwallowedFrame: false,
    };
  }

  if (elapsed < 0.95) {
    const t = smoothstep((elapsed - 0.38) / (0.95 - 0.38));
    return {
      phase: 'lift',
      armAngle: 1.25 + t * 0.9,
      armOut: 0.26 + t * 0.24,
      bodyPitch: -0.08 + t * 0.18,
      jawOpen: 0.28 + t * 0.42,
      playerScale: 1,
      playerVisible: true,
      isSwallowedFrame: false,
    };
  }

  if (elapsed < 1.45) {
    const t = smoothstep((elapsed - 0.95) / (1.45 - 0.95));
    const shrink = t < 0.4 ? 1 : Math.max(0.12, 1 - (t - 0.4) / 0.6);
    return {
      phase: 'feed',
      armAngle: 2.15 - t * 0.68,
      armOut: 0.5 - t * 1.18,
      bodyPitch: 0.1 - t * 0.06,
      jawOpen: 0.7 + Math.sin(t * Math.PI) * 0.26,
      playerScale: shrink,
      playerVisible: true,
      isSwallowedFrame: false,
    };
  }

  // Gulp & chomp phase (1.45..1.95s)
  const t = clamp01((elapsed - 1.45) / (DEATH_SEQUENCE_DURATION - 1.45));
  const chomp = Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.58 * (1 - t * 0.35);
  return {
    phase: 'gulp',
    armAngle: 1.47 - t * 0.95,
    armOut: -0.68 + t * 0.8,
    bodyPitch: 0.04 + Math.sin(t * Math.PI) * 0.14,
    jawOpen: chomp,
    playerScale: 0,
    playerVisible: false,
    isSwallowedFrame: true,
  };
}
