import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  computeScoreMultiplier,
  createInitialSimulationState,
  createSeededRng,
  stepSimulation,
} from '../game/engine';
import { DEATH_SEQUENCE_DURATION } from '../game/deathSequence';
import { GameAudio } from '../game/audio';
import { createProceduralTextures } from '../game/textures';
import type {
  GameEvent,
  GameMode,
  GamePhase,
  HudState,
  InputActions,
  PlayerHudState,
  RunSnapshot,
  SimulationState,
} from '../game/types';
import {
  applyPhoneExecution,
  createInitialFreeRunState,
  stepFreeRunSimulation,
  type FreeRunCityState,
  type FreeRunInput,
} from '../game/freeRunEngine';
import type { PhoneExecutionResult } from '../game/freeRunCommands';
import { createFreeRunWorld } from '../game/freeRunWorld';
import { createRunnerWorld, type RunnerWorldInstance } from '../game/worldInstance';

export interface RunnerCanvasHandle {
  startNewRun: (mode?: GameMode) => void;
  triggerJump: (player?: 1 | 2) => void;
  triggerSlide: (player?: 1 | 2) => void;
  triggerLane: (delta: -1 | 1, player?: 1 | 2) => void;
  triggerBoost: (player?: 1 | 2) => void;
  executeFreeRunCommand: (player: 1 | 2, result: PhoneExecutionResult) => void;
  dismountFreeRunVehicle: (player: 1 | 2) => void;
  setMuted: (muted: boolean) => void;
}

interface RunnerCanvasProps {
  mode: GameMode;
  phase: GamePhase;
  muted: boolean;
  onHudUpdate: (partial: Partial<HudState>) => void;
  onGameOver: (p1Snapshot: RunSnapshot, p2Snapshot?: RunSnapshot) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onTogglePhone?: (player: 1 | 2) => void;
  onQuickStart: () => void;
  onQuickRestart: () => void;
}

interface InputQueue {
  laneDelta: -1 | 0 | 1;
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  slideJustPressed: boolean;
  boostJustPressed: boolean;
}

function createEmptyQueue(): InputQueue {
  return {
    laneDelta: 0,
    jumpJustPressed: false,
    jumpHeld: false,
    slideJustPressed: false,
    boostJustPressed: false,
  };
}

function resetQueue(q: InputQueue) {
  q.laneDelta = 0;
  q.jumpJustPressed = false;
  q.jumpHeld = false;
  q.slideJustPressed = false;
  q.boostJustPressed = false;
}

export function buildPlayerHudState(
  sim: SimulationState,
  snapshot: RunSnapshot | null,
  isDying = false,
): PlayerHudState {
  return {
    distance: Math.floor(sim.distance),
    score: Math.floor(sim.score),
    rings: sim.rings,
    multiplier: computeScoreMultiplier(sim),
    boostCharge: Math.round(sim.boostCharge),
    isBoosting: sim.isBoosting,
    boostRemaining: sim.boostTimer,
    shieldActive: sim.shieldActive,
    magnetRemaining: sim.magnetTimer,
    multiplierRemaining: sim.multiplierTimer,
    guardianThreat: sim.stumbleTimer > 0,
    guardianTime: sim.stumbleTimer,
    speed: Math.round(sim.speed),
    eliminated: sim.gameOver && !isDying,
    snapshot: isDying ? null : snapshot,
  };
}

function buildRunSnapshot(sim: SimulationState, reason: RunSnapshot['reason']): RunSnapshot {
  return {
    distance: Math.floor(sim.distance),
    score: Math.floor(sim.score),
    rings: sim.rings,
    bestScore: Math.floor(sim.score),
    bestDistance: Math.floor(sim.distance),
    smashedCount: sim.smashedCount,
    reason,
  };
}

export const RunnerCanvas = forwardRef<RunnerCanvasHandle, RunnerCanvasProps>(function RunnerCanvas(
  {
    mode,
    phase,
    muted,
    onHudUpdate,
    onGameOver,
    onTogglePause,
    onToggleMute,
    onTogglePhone,
    onQuickStart,
    onQuickRestart,
  },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<GamePhase>(phase);
  const modeRef = useRef<GameMode>(mode);
  const callbacksRef = useRef({
    onHudUpdate,
    onGameOver,
    onTogglePause,
    onToggleMute,
    onTogglePhone,
    onQuickStart,
    onQuickRestart,
  });

  phaseRef.current = phase;
  modeRef.current = mode;
  callbacksRef.current = {
    onHudUpdate,
    onGameOver,
    onTogglePause,
    onToggleMute,
    onTogglePhone,
    onQuickStart,
    onQuickRestart,
  };

  const audioRef = useRef<GameAudio | null>(null);
  const sim1Ref = useRef(createInitialSimulationState(createSeededRng(101)));
  const sim2Ref = useRef(createInitialSimulationState(createSeededRng(101)));
  const freeStateRef = useRef<FreeRunCityState>(createInitialFreeRunState());
  const rng1Ref = useRef<() => number>(createSeededRng(102));
  const rng2Ref = useRef<() => number>(createSeededRng(102));
  const p1SnapRef = useRef<RunSnapshot | null>(null);
  const p2SnapRef = useRef<RunSnapshot | null>(null);
  const death1Ref = useRef({ active: false, elapsed: 0, done: false });
  const death2Ref = useRef({ active: false, elapsed: 0, done: false });
  const twoPlayerEndedRef = useRef(false);

  const input1QueueRef = useRef<InputQueue>(createEmptyQueue());
  const input2QueueRef = useRef<InputQueue>(createEmptyQueue());
  const freeP1JumpRef = useRef(false);
  const freeP2JumpRef = useRef(false);

  const resetWorldsRef = useRef<((isTitle: boolean) => void) | null>(null);
  const resetFreeWorldRef = useRef<(() => void) | null>(null);

  const publishFreeRunHud = () => {
    const fs = freeStateRef.current;
    callbacksRef.current.onHudUpdate({
      freeRun: {
        p1Rings: fs.p1.rings,
        p2Rings: fs.p2.rings,
        p1Speed: Math.round(fs.p1.currentSpeed),
        p2Speed: Math.round(fs.p2.currentSpeed),
        p1Riding: fs.p1.ridingLabel,
        p2Riding: fs.p2.ridingLabel,
        timeOfDay: fs.timeOfDay,
        weather: fs.weather,
        spawnedCount: fs.creations.length,
      },
    });
  };

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  useImperativeHandle(ref, () => ({
    startNewRun: (nextMode?: GameMode) => {
      audioRef.current?.unlock();
      if (nextMode) {
        modeRef.current = nextMode;
      }
      const activeMode = nextMode ?? modeRef.current;
      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      sim1Ref.current = createInitialSimulationState(createSeededRng(seed));
      sim2Ref.current = createInitialSimulationState(createSeededRng(seed));
      freeStateRef.current = createInitialFreeRunState();
      rng1Ref.current = createSeededRng(seed + 1);
      rng2Ref.current = createSeededRng(seed + 1);
      p1SnapRef.current = null;
      p2SnapRef.current = null;
      death1Ref.current = { active: false, elapsed: 0, done: false };
      death2Ref.current = { active: false, elapsed: 0, done: false };
      document.body.dataset.dying = 'false';
      twoPlayerEndedRef.current = false;
      resetQueue(input1QueueRef.current);
      resetQueue(input2QueueRef.current);
      freeP1JumpRef.current = false;
      freeP2JumpRef.current = false;
      resetWorldsRef.current?.(false);
      resetFreeWorldRef.current?.();

      const p1Hud = buildPlayerHudState(sim1Ref.current, null);
      const p2Hud = buildPlayerHudState(sim2Ref.current, null);
      callbacksRef.current.onHudUpdate({
        ...p1Hud,
        lastSnapshot: null,
        p2: p2Hud,
        freeRun: {
          p1Rings: freeStateRef.current.p1.rings,
          p2Rings: freeStateRef.current.p2.rings,
          p1Speed: 0,
          p2Speed: 0,
          p1Riding: null,
          p2Riding: null,
          timeOfDay: freeStateRef.current.timeOfDay,
          weather: freeStateRef.current.weather,
          spawnedCount: 0,
        },
      });
      if (activeMode === 'free-single' || activeMode === 'free-two') {
        publishFreeRunHud();
      }
    },
    triggerJump: (player: 1 | 2 = 1) => {
      audioRef.current?.unlock();
      if (modeRef.current === 'free-single' || modeRef.current === 'free-two') {
        if (player === 2) freeP2JumpRef.current = true;
        else freeP1JumpRef.current = true;
        return;
      }
      const q = player === 2 ? input2QueueRef.current : input1QueueRef.current;
      q.jumpJustPressed = true;
      q.jumpHeld = true;
    },
    triggerSlide: (player: 1 | 2 = 1) => {
      audioRef.current?.unlock();
      const q = player === 2 ? input2QueueRef.current : input1QueueRef.current;
      q.slideJustPressed = true;
    },
    triggerLane: (delta: -1 | 1, player: 1 | 2 = 1) => {
      audioRef.current?.unlock();
      const q = player === 2 ? input2QueueRef.current : input1QueueRef.current;
      q.laneDelta = delta;
    },
    triggerBoost: (player: 1 | 2 = 1) => {
      audioRef.current?.unlock();
      const q = player === 2 ? input2QueueRef.current : input1QueueRef.current;
      q.boostJustPressed = true;
    },
    executeFreeRunCommand: (player: 1 | 2, result: PhoneExecutionResult) => {
      audioRef.current?.unlock();
      applyPhoneExecution(freeStateRef.current, player, result);
      audioRef.current?.playPowerup();
      publishFreeRunHud();
    },
    dismountFreeRunVehicle: (player: 1 | 2) => {
      applyPhoneExecution(freeStateRef.current, player, {
        reply: 'Exited vehicle.',
        summons: [],
        worldAction: { dismountVehicle: true },
      });
      publishFreeRunHud();
    },
    setMuted: (m: boolean) => {
      audioRef.current?.setMuted(m);
    },
  }));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new GameAudio();
    audio.setMuted(muted);
    audioRef.current = audio;

    // Detect software WebGL from GPU renderer string (never UA)
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    renderer.setSize(initW, initH);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    // Studio IBL environment map shared across both worlds
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(envScene, 0.04);
    const envMap = envTarget.texture;
    pmremGenerator.dispose();

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAnisotropy);

    const isInitialTitle = phaseRef.current === 'title';
    const initAspect = initW / Math.max(1, initH);

    const world1 = createRunnerWorld({
      textures,
      envMap,
      variant: 'sonic',
      isSoftwareGl,
      initialAspect: initAspect,
      initialIsTitle: isInitialTitle,
    });

    const world2 = createRunnerWorld({
      textures,
      envMap,
      variant: 'rival',
      isSoftwareGl,
      initialAspect: initAspect,
      initialIsTitle: false,
    });

    const freeWorld = createFreeRunWorld({
      textures,
      envMap,
      isSoftwareGl,
      initialAspect: initAspect,
      initialState: freeStateRef.current,
    });

    resetWorldsRef.current = (isTitle: boolean) => {
      world1.clearDynamicMeshes();
      world2.clearDynamicMeshes();
      world1.resetCamera(isTitle);
      world2.resetCamera(false);
    };

    resetFreeWorldRef.current = () => {
      freeWorld.resetForState(freeStateRef.current);
    };

    // Pre-warm shaders on GPU devices
    if (!isSoftwareGl) {
      renderer.compile(world1.scene, world1.camera);
      renderer.compile(world2.scene, world2.camera);
      renderer.compile(freeWorld.scene, freeWorld.cam1);
    }

    // Input listeners on window
    const keysDown = new Set<string>();

    const isTypingInFormField = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      const activeTag = document.activeElement?.tagName;
      return (
        el?.tagName === 'INPUT' ||
        el?.tagName === 'TEXTAREA' ||
        el?.isContentEditable === true ||
        activeTag === 'INPUT' ||
        activeTag === 'TEXTAREA'
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInFormField(e.target)) return;
      if (e.repeat) return;
      const code = e.code;

      if (code === 'KeyM') {
        callbacksRef.current.onToggleMute();
        return;
      }

      const curPhase = phaseRef.current;

      if (curPhase === 'title') {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          callbacksRef.current.onQuickStart();
        }
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (curPhase === 'playing' || curPhase === 'paused') {
          e.preventDefault();
          callbacksRef.current.onTogglePause();
        }
        return;
      }

      if (code === 'KeyR' && (curPhase === 'playing' || curPhase === 'paused' || curPhase === 'gameover')) {
        e.preventDefault();
        callbacksRef.current.onQuickRestart();
        return;
      }

      if (curPhase !== 'playing') return;

      audio.unlock();
      keysDown.add(code);

      const activeMode = modeRef.current;

      if (activeMode === 'free-single' || activeMode === 'free-two') {
        if (code === 'KeyT') {
          e.preventDefault();
          callbacksRef.current.onTogglePhone?.(1);
          return;
        }
        if (code === 'Slash' && activeMode === 'free-two') {
          e.preventDefault();
          callbacksRef.current.onTogglePhone?.(2);
          return;
        }
        if (
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'Space' ||
          code === 'Enter'
        ) {
          e.preventDefault();
        }
        if (activeMode === 'free-single') {
          if (code === 'Space' || code === 'KeyQ') {
            freeP1JumpRef.current = true;
          }
        } else {
          if (code === 'KeyQ' || code === 'Space') {
            freeP1JumpRef.current = true;
          }
          if (code === 'Enter' || code === 'ControlRight') {
            freeP2JumpRef.current = true;
          }
        }
        return;
      }

      const isTwoPlayer = activeMode === 'two';

      if (!isTwoPlayer) {
        // Single-player: both WASD and Arrows control Player 1
        if (code === 'ArrowLeft' || code === 'KeyA') {
          e.preventDefault();
          input1QueueRef.current.laneDelta = -1;
        } else if (code === 'ArrowRight' || code === 'KeyD') {
          e.preventDefault();
          input1QueueRef.current.laneDelta = 1;
        } else if (code === 'ArrowUp' || code === 'KeyW') {
          e.preventDefault();
          input1QueueRef.current.jumpJustPressed = true;
          input1QueueRef.current.jumpHeld = true;
        } else if (code === 'ArrowDown' || code === 'KeyS') {
          e.preventDefault();
          input1QueueRef.current.slideJustPressed = true;
        } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
          e.preventDefault();
          input1QueueRef.current.boostJustPressed = true;
        }
      } else {
        // Two-player: WASD + LeftShift/Q/E/Space -> P1, Arrows + Enter/RightShift/Slash -> P2
        if (code === 'KeyA') {
          e.preventDefault();
          input1QueueRef.current.laneDelta = -1;
        } else if (code === 'KeyD') {
          e.preventDefault();
          input1QueueRef.current.laneDelta = 1;
        } else if (code === 'KeyW') {
          e.preventDefault();
          input1QueueRef.current.jumpJustPressed = true;
          input1QueueRef.current.jumpHeld = true;
        } else if (code === 'KeyS') {
          e.preventDefault();
          input1QueueRef.current.slideJustPressed = true;
        } else if (code === 'ShiftLeft' || code === 'KeyE' || code === 'KeyQ' || code === 'Space') {
          e.preventDefault();
          input1QueueRef.current.boostJustPressed = true;
        } else if (code === 'ArrowLeft') {
          e.preventDefault();
          input2QueueRef.current.laneDelta = -1;
        } else if (code === 'ArrowRight') {
          e.preventDefault();
          input2QueueRef.current.laneDelta = 1;
        } else if (code === 'ArrowUp') {
          e.preventDefault();
          input2QueueRef.current.jumpJustPressed = true;
          input2QueueRef.current.jumpHeld = true;
        } else if (code === 'ArrowDown') {
          e.preventDefault();
          input2QueueRef.current.slideJustPressed = true;
        } else if (code === 'Enter' || code === 'ShiftRight' || code === 'Slash') {
          e.preventDefault();
          input2QueueRef.current.boostJustPressed = true;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
      if (modeRef.current === 'two') {
        if (e.code === 'KeyW') input1QueueRef.current.jumpHeld = false;
        if (e.code === 'ArrowUp') input2QueueRef.current.jumpHeld = false;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        input1QueueRef.current.jumpHeld = false;
      }
    };

    const clearHeldInputs = () => {
      keysDown.clear();
      input1QueueRef.current.jumpHeld = false;
      input2QueueRef.current.jumpHeld = false;
    };

    // Touch swipe & virtual joystick drag gestures for mobile playability
    let touchStartX = 0;
    let touchStartY = 0;
    let touchMoved = false;
    let touchPlayer: 1 | 2 = 1;
    let freeTouchP1 = { x: 0, z: 0 };
    let freeTouchP2 = { x: 0, z: 0 };

    const onTouchStart = (e: TouchEvent) => {
      if (phaseRef.current !== 'playing') return;
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      touchMoved = false;
      if (modeRef.current === 'two' || modeRef.current === 'free-two') {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const isSideBySide = w >= 768;
        touchPlayer = isSideBySide ? (t.clientX < w / 2 ? 1 : 2) : t.clientY < h / 2 ? 1 : 2;
      } else {
        touchPlayer = 1;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (phaseRef.current !== 'playing') return;
      const t = e.touches[0];
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;

      if (modeRef.current === 'free-single' || modeRef.current === 'free-two') {
        if (Math.hypot(dx, dy) > 10) {
          touchMoved = true;
          const clampedX = Math.max(-1, Math.min(1, dx / 42));
          const clampedZ = Math.max(-1, Math.min(1, dy / 42));
          if (touchPlayer === 2) freeTouchP2 = { x: clampedX, z: clampedZ };
          else freeTouchP1 = { x: clampedX, z: clampedZ };
        }
        return;
      }

      if (touchMoved) return;
      if (Math.abs(dx) < 26 && Math.abs(dy) < 26) return;
      touchMoved = true;
      audio.unlock();
      const q = touchPlayer === 2 ? input2QueueRef.current : input1QueueRef.current;
      if (Math.abs(dx) > Math.abs(dy)) {
        q.laneDelta = dx > 0 ? 1 : -1;
      } else if (dy < 0) {
        q.jumpJustPressed = true;
        q.jumpHeld = true;
      } else {
        q.slideJustPressed = true;
      }
    };

    const onTouchEnd = () => {
      if (
        (modeRef.current === 'free-single' || modeRef.current === 'free-two') &&
        phaseRef.current === 'playing' &&
        !touchMoved
      ) {
        if (touchPlayer === 2) freeP2JumpRef.current = true;
        else freeP1JumpRef.current = true;
      }
      freeTouchP1 = { x: 0, z: 0 };
      freeTouchP2 = { x: 0, z: 0 };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeldInputs);
    document.addEventListener('visibilitychange', clearHeldInputs);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: true });

    let viewW = initW;
    let viewH = initH;
    const onResize = () => {
      viewW = container.clientWidth || window.innerWidth;
      viewH = container.clientHeight || window.innerHeight;
      renderer.setSize(viewW, viewH);
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let elapsed = 0;
    let hudAccumulator = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const handleEvents = (
      events: GameEvent[],
      sim: SimulationState,
      world: RunnerWorldInstance,
      playAudio: boolean,
      onFinish: (snap: RunSnapshot) => void,
    ) => {
      for (const ev of events) {
        if (ev.type === 'ring') {
          if (playAudio) audio.playRing();
          world.emitParticles(sim.playerX, sim.playerY + 0.9, 0, 5, 0xfacc15, 4.2);
        } else if (ev.type === 'jump') {
          if (playAudio) audio.playJump();
          world.emitParticles(sim.playerX, 0.1, 0, 6, 0xe2e8f0, 4.0);
        } else if (ev.type === 'land') {
          world.emitParticles(sim.playerX, 0.1, 0, 5, 0xd6d3d1, 4.2);
        } else if (ev.type === 'slide') {
          if (playAudio) audio.playSlide();
          world.emitParticles(sim.playerX, 0.15, 0.2, 5, 0x38bdf8, 3.6);
        } else if (ev.type === 'lane') {
          if (playAudio) audio.playLaneSwitch();
        } else if (ev.type === 'boost_start') {
          if (playAudio) audio.playBoost();
          world.emitParticles(sim.playerX, sim.playerY + 0.8, 0, 18, 0x38bdf8, 8.0);
        } else if (ev.type === 'powerup') {
          if (playAudio) audio.playPowerup();
          const color = ev.kind === 'shield' ? 0x10b981 : ev.kind === 'magnet' ? 0x38bdf8 : 0xf59e0b;
          world.emitParticles(sim.playerX, sim.playerY + 1.0, 0, 14, color, 6.5);
        } else if (ev.type === 'smash') {
          if (playAudio) audio.playSmash();
          world.emitParticles(ev.x, 1.0, ev.z, 22, 0xf59e0b, 10.5);
        } else if (ev.type === 'shield_break') {
          if (playAudio) audio.playSmash();
          world.emitParticles(sim.playerX, sim.playerY + 0.9, 0, 20, 0x10b981, 9.0);
        } else if (ev.type === 'stumble') {
          if (playAudio) audio.playStumble();
          world.emitParticles(sim.playerX, 0.6, 0, 16, 0xef4444, 7.5);
        } else if (ev.type === 'gameover') {
          if (playAudio) audio.playStumble();
          world.emitParticles(sim.playerX, sim.playerY + 0.9, 0, 24, 0xfacc15, 11.0);
          onFinish(buildRunSnapshot(sim, ev.reason));
        }
      }
    };

    const updateCameraAspect = (cam: THREE.PerspectiveCamera, w: number, h: number) => {
      const targetAspect = w / Math.max(1, h);
      if (Math.abs(cam.aspect - targetAspect) > 0.002) {
        cam.aspect = targetAspect;
        cam.updateProjectionMatrix();
      }
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const curPhase = phaseRef.current;
      const curMode = modeRef.current;
      const isFreeRun = (curMode === 'free-single' || curMode === 'free-two') && curPhase !== 'title';
      const isTwoPlayer = curMode === 'two' && curPhase !== 'title';

      if (curPhase !== 'paused') {
        elapsed += rawDt;
      }

      if (isFreeRun) {
        const fs = freeStateRef.current;
        const isFreeTwo = curMode === 'free-two';
        const prevP1Rings = fs.p1.rings;
        const prevP2Rings = fs.p2.rings;

        if (curPhase === 'playing') {
          const isTypingNow =
            document.activeElement?.tagName === 'INPUT' ||
            document.activeElement?.tagName === 'TEXTAREA';

          const p1Input: FreeRunInput = isTypingNow
            ? { moveX: freeTouchP1.x, moveZ: freeTouchP1.z, jumpJustPressed: false, boostHeld: false }
            : isFreeTwo
              ? {
                  moveX:
                    (keysDown.has('KeyD') ? 1 : 0) -
                    (keysDown.has('KeyA') ? 1 : 0) +
                    freeTouchP1.x,
                  moveZ:
                    (keysDown.has('KeyS') ? 1 : 0) -
                    (keysDown.has('KeyW') ? 1 : 0) +
                    freeTouchP1.z,
                  jumpJustPressed: freeP1JumpRef.current,
                  boostHeld: keysDown.has('ShiftLeft'),
                }
              : {
                  moveX:
                    (keysDown.has('KeyD') || keysDown.has('ArrowRight') ? 1 : 0) -
                    (keysDown.has('KeyA') || keysDown.has('ArrowLeft') ? 1 : 0) +
                    freeTouchP1.x,
                  moveZ:
                    (keysDown.has('KeyS') || keysDown.has('ArrowDown') ? 1 : 0) -
                    (keysDown.has('KeyW') || keysDown.has('ArrowUp') ? 1 : 0) +
                    freeTouchP1.z,
                  jumpJustPressed: freeP1JumpRef.current,
                  boostHeld: keysDown.has('ShiftLeft') || keysDown.has('ShiftRight'),
                };

          const p2Input: FreeRunInput | null = isFreeTwo
            ? isTypingNow
              ? { moveX: freeTouchP2.x, moveZ: freeTouchP2.z, jumpJustPressed: false, boostHeld: false }
              : {
                  moveX:
                    (keysDown.has('ArrowRight') ? 1 : 0) -
                    (keysDown.has('ArrowLeft') ? 1 : 0) +
                    freeTouchP2.x,
                  moveZ:
                    (keysDown.has('ArrowDown') ? 1 : 0) -
                    (keysDown.has('ArrowUp') ? 1 : 0) +
                    freeTouchP2.z,
                  jumpJustPressed: freeP2JumpRef.current,
                  boostHeld: keysDown.has('ShiftRight'),
                }
            : null;

          if (freeP1JumpRef.current && fs.p1.isGrounded) audio.playJump();
          if (freeP2JumpRef.current && fs.p2.isGrounded && isFreeTwo) audio.playJump();
          freeP1JumpRef.current = false;
          freeP2JumpRef.current = false;

          stepFreeRunSimulation(fs, p1Input, p2Input, rawDt);

          if (fs.p1.rings > prevP1Rings || fs.p2.rings > prevP2Rings) {
            audio.playRing();
          }

          hudAccumulator += rawDt;
          if (hudAccumulator >= 0.095 || fs.p1.rings !== prevP1Rings || fs.p2.rings !== prevP2Rings) {
            hudAccumulator = 0;
            publishFreeRunHud();
          }
        }

        freeWorld.updateVisuals({
          state: fs,
          dt: curPhase === 'paused' ? 0 : rawDt,
          elapsed,
          isTwoPlayer: isFreeTwo,
        });

        if (isFreeTwo) {
          const isSideBySide = viewW >= 768;
          renderer.setScissorTest(true);
          if (isSideBySide) {
            const halfW = Math.floor(viewW / 2);
            const rightW = viewW - halfW;
            updateCameraAspect(freeWorld.cam1, halfW, viewH);
            renderer.setViewport(0, 0, halfW, viewH);
            renderer.setScissor(0, 0, halfW, viewH);
            renderer.render(freeWorld.scene, freeWorld.cam1);

            updateCameraAspect(freeWorld.cam2, rightW, viewH);
            renderer.setViewport(halfW, 0, rightW, viewH);
            renderer.setScissor(halfW, 0, rightW, viewH);
            renderer.render(freeWorld.scene, freeWorld.cam2);
          } else {
            const halfH = Math.floor(viewH / 2);
            const topH = viewH - halfH;
            updateCameraAspect(freeWorld.cam1, viewW, topH);
            renderer.setViewport(0, halfH, viewW, topH);
            renderer.setScissor(0, halfH, viewW, topH);
            renderer.render(freeWorld.scene, freeWorld.cam1);

            updateCameraAspect(freeWorld.cam2, viewW, halfH);
            renderer.setViewport(0, 0, viewW, halfH);
            renderer.setScissor(0, 0, viewW, halfH);
            renderer.render(freeWorld.scene, freeWorld.cam2);
          }
        } else {
          renderer.setScissorTest(false);
          updateCameraAspect(freeWorld.cam1, viewW, viewH);
          renderer.setViewport(0, 0, viewW, viewH);
          renderer.render(freeWorld.scene, freeWorld.cam1);
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
        return;
      }

      const sim1 = sim1Ref.current;
      const sim2 = sim2Ref.current;

      if (curPhase === 'playing') {
        let anyEvent = false;

        if (!sim1.gameOver && !(isTwoPlayer && sim2.gameOver)) {
          const input1: InputActions = {
            laneDelta: input1QueueRef.current.laneDelta,
            jumpJustPressed: input1QueueRef.current.jumpJustPressed,
            jumpHeld: input1QueueRef.current.jumpHeld,
            slideJustPressed: input1QueueRef.current.slideJustPressed,
            boostJustPressed: input1QueueRef.current.boostJustPressed,
          };
          input1QueueRef.current.laneDelta = 0;
          input1QueueRef.current.jumpJustPressed = false;
          input1QueueRef.current.slideJustPressed = false;
          input1QueueRef.current.boostJustPressed = false;

          const events1 = stepSimulation(sim1, input1, rawDt, rng1Ref.current);
          if (events1.length > 0) anyEvent = true;
          handleEvents(events1, sim1, world1, true, (snap) => {
            p1SnapRef.current = snap;
            death1Ref.current = { active: true, elapsed: 0, done: false };
          });
        } else if (death1Ref.current.active) {
          death1Ref.current.elapsed += rawDt;
          if (death1Ref.current.elapsed >= DEATH_SEQUENCE_DURATION) {
            death1Ref.current.active = false;
            death1Ref.current.done = true;
            anyEvent = true;
            if (!isTwoPlayer) {
              audio.playGameOver();
              const finalP1 = p1SnapRef.current ?? buildRunSnapshot(sim1, sim1.gameOverReason ?? 'crash');
              callbacksRef.current.onGameOver(finalP1);
            }
          }
        }

        if (isTwoPlayer) {
          if (!sim2.gameOver && !sim1.gameOver) {
            const input2: InputActions = {
              laneDelta: input2QueueRef.current.laneDelta,
              jumpJustPressed: input2QueueRef.current.jumpJustPressed,
              jumpHeld: input2QueueRef.current.jumpHeld,
              slideJustPressed: input2QueueRef.current.slideJustPressed,
              boostJustPressed: input2QueueRef.current.boostJustPressed,
            };
            input2QueueRef.current.laneDelta = 0;
            input2QueueRef.current.jumpJustPressed = false;
            input2QueueRef.current.slideJustPressed = false;
            input2QueueRef.current.boostJustPressed = false;

            const events2 = stepSimulation(sim2, input2, rawDt, rng2Ref.current);
            if (events2.length > 0) anyEvent = true;
            handleEvents(events2, sim2, world2, sim1.gameOver, (snap) => {
              p2SnapRef.current = snap;
              death2Ref.current = { active: true, elapsed: 0, done: false };
            });
          } else if (death2Ref.current.active) {
            death2Ref.current.elapsed += rawDt;
            if (death2Ref.current.elapsed >= DEATH_SEQUENCE_DURATION) {
              death2Ref.current.active = false;
              death2Ref.current.done = true;
              anyEvent = true;
            }
          }

          // Sudden-death freeze: if one player just died while the other survived, stop the survivor immediately
          if (sim1.gameOver && !sim2.gameOver && !p2SnapRef.current) {
            sim2.speed = 0;
            p2SnapRef.current = buildRunSnapshot(sim2, 'survived');
            anyEvent = true;
          }
          if (sim2.gameOver && !sim1.gameOver && !p1SnapRef.current) {
            sim1.speed = 0;
            p1SnapRef.current = buildRunSnapshot(sim1, 'survived');
            anyEvent = true;
          }
        }

        document.body.dataset.dying = death1Ref.current.active || death2Ref.current.active ? 'true' : 'false';

        const oneDied = sim1.gameOver || sim2.gameOver;
        const p1Settled = !sim1.gameOver || death1Ref.current.done;
        const p2Settled = !sim2.gameOver || death2Ref.current.done;
        if (isTwoPlayer && oneDied && p1Settled && p2Settled && !twoPlayerEndedRef.current) {
          twoPlayerEndedRef.current = true;
          audio.playGameOver();
          const finalP1 =
            p1SnapRef.current ??
            buildRunSnapshot(sim1, sim1.gameOver ? (sim1.gameOverReason ?? 'crash') : 'survived');
          const finalP2 =
            p2SnapRef.current ??
            buildRunSnapshot(sim2, sim2.gameOver ? (sim2.gameOverReason ?? 'crash') : 'survived');
          callbacksRef.current.onGameOver(finalP1, finalP2);
        }

        hudAccumulator += rawDt;
        if (hudAccumulator >= 0.095 || anyEvent) {
          hudAccumulator = 0;
          const p1Hud = buildPlayerHudState(sim1, p1SnapRef.current, death1Ref.current.active);
          const p2Hud = buildPlayerHudState(sim2, p2SnapRef.current, death2Ref.current.active);
          callbacksRef.current.onHudUpdate({
            ...p1Hud,
            p2: p2Hud,
          });
        }
      }

      const p1DeathElapsed =
        curPhase === 'title' || !sim1.gameOver
          ? null
          : death1Ref.current.active
            ? death1Ref.current.elapsed
            : death1Ref.current.done || curPhase === 'gameover'
              ? DEATH_SEQUENCE_DURATION
              : null;

      const p1FrozenAsSurvivor = isTwoPlayer && !sim1.gameOver && sim2.gameOver;
      world1.updateVisuals({
        sim: sim1,
        dt: curPhase === 'paused' ? 0 : rawDt,
        elapsed,
        isTitle: curPhase === 'title' || p1FrozenAsSurvivor,
        isPlaying: curPhase === 'playing' && !p1FrozenAsSurvivor,
        scrollWater: curPhase !== 'paused',
        deathElapsed: p1DeathElapsed,
        onSwallow: () => audio.playYetiChomp(),
      });

      if (isTwoPlayer) {
        const p2DeathElapsed = !sim2.gameOver
          ? null
          : death2Ref.current.active
            ? death2Ref.current.elapsed
            : death2Ref.current.done || curPhase === 'gameover'
              ? DEATH_SEQUENCE_DURATION
              : null;

        const p2FrozenAsSurvivor = !sim2.gameOver && sim1.gameOver;
        world2.updateVisuals({
          sim: sim2,
          dt: curPhase === 'paused' ? 0 : rawDt,
          elapsed,
          isTitle: p2FrozenAsSurvivor,
          isPlaying: curPhase === 'playing' && !p2FrozenAsSurvivor,
          scrollWater: false,
          deathElapsed: p2DeathElapsed,
          onSwallow: () => audio.playYetiChomp(),
        });

        const isSideBySide = viewW >= 768;
        renderer.setScissorTest(true);

        if (isSideBySide) {
          const halfW = Math.floor(viewW / 2);
          const rightW = viewW - halfW;

          // Left half: Player 1
          updateCameraAspect(world1.camera, halfW, viewH);
          renderer.setViewport(0, 0, halfW, viewH);
          renderer.setScissor(0, 0, halfW, viewH);
          renderer.render(world1.scene, world1.camera);

          // Right half: Player 2
          updateCameraAspect(world2.camera, rightW, viewH);
          renderer.setViewport(halfW, 0, rightW, viewH);
          renderer.setScissor(halfW, 0, rightW, viewH);
          renderer.render(world2.scene, world2.camera);
        } else {
          const halfH = Math.floor(viewH / 2);
          const topH = viewH - halfH;

          // Top half in CSS (y = halfH in WebGL bottom-origin): Player 1
          updateCameraAspect(world1.camera, viewW, topH);
          renderer.setViewport(0, halfH, viewW, topH);
          renderer.setScissor(0, halfH, viewW, topH);
          renderer.render(world1.scene, world1.camera);

          // Bottom half in CSS (y = 0 in WebGL bottom-origin): Player 2
          updateCameraAspect(world2.camera, viewW, halfH);
          renderer.setViewport(0, 0, viewW, halfH);
          renderer.setScissor(0, 0, viewW, halfH);
          renderer.render(world2.scene, world2.camera);
        }
      } else {
        renderer.setScissorTest(false);
        updateCameraAspect(world1.camera, viewW, viewH);
        renderer.setViewport(0, 0, viewW, viewH);
        renderer.render(world1.scene, world1.camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeldInputs);
      document.removeEventListener('visibilitychange', clearHeldInputs);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      world1.dispose();
      world2.dispose();
      freeWorld.dispose();
      envTarget.dispose();
      textures.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return <div ref={mountRef} data-testid="game-viewport" className="absolute inset-0 w-full h-full" />;
});
