import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal, TitleOverlay } from './components/GameModals';
import { RunnerCanvas, type RunnerCanvasHandle } from './components/RunnerCanvas';
import { parseLocalPhoneCommand, type PhoneExecutionResult } from './game/freeRunCommands';
import type {
  FreeRunStatsHud,
  GameMode,
  GamePhase,
  HudState,
  PlayerHudState,
  RunSnapshot,
} from './game/types';

const STORAGE_KEY = 'sonic_temple_dash_records_v1';

interface SavedRecords {
  bestScore: number;
  bestDistance: number;
}

function loadRecords(): SavedRecords {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestScore: 0, bestDistance: 0 };
    const parsed = JSON.parse(raw) as Partial<SavedRecords>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestDistance: typeof parsed.bestDistance === 'number' ? parsed.bestDistance : 0,
    };
  } catch {
    return { bestScore: 0, bestDistance: 0 };
  }
}

function saveRecords(records: SavedRecords) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage errors
  }
}

function createInitialPlayerHudState(): PlayerHudState {
  return {
    distance: 0,
    score: 0,
    rings: 0,
    multiplier: 1,
    boostCharge: 0,
    isBoosting: false,
    boostRemaining: 0,
    shieldActive: false,
    magnetRemaining: 0,
    multiplierRemaining: 0,
    guardianThreat: false,
    guardianTime: 0,
    speed: 21,
    eliminated: false,
    snapshot: null,
  };
}

function createInitialFreeRunHud(): FreeRunStatsHud {
  return {
    p1Rings: 0,
    p2Rings: 0,
    p1Speed: 0,
    p2Speed: 0,
    p1Riding: null,
    p2Riding: null,
    timeOfDay: 'day',
    weather: 'clear',
    spawnedCount: 0,
  };
}

export default function App() {
  const runnerRef = useRef<RunnerCanvasHandle | null>(null);
  const initialRecords = useRef(loadRecords());
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const autostart = searchParams?.get('autostart') === '1';
  const modeParam = searchParams?.get('mode');
  const initialMode: GameMode =
    modeParam === '2p'
      ? 'two'
      : modeParam === 'free-1p'
        ? 'free-single'
        : modeParam === 'free-2p'
          ? 'free-two'
          : 'single';

  const [phone1Open, setPhone1Open] = useState(false);
  const [phone2Open, setPhone2Open] = useState(false);

  const [hud, setHud] = useState<HudState>(() => ({
    mode: initialMode,
    phase: autostart ? 'playing' : 'title',
    distance: 0,
    score: 0,
    rings: 0,
    bestScore: initialRecords.current.bestScore,
    bestDistance: initialRecords.current.bestDistance,
    multiplier: 1,
    boostCharge: 0,
    isBoosting: false,
    boostRemaining: 0,
    shieldActive: false,
    magnetRemaining: 0,
    multiplierRemaining: 0,
    guardianThreat: false,
    guardianTime: 0,
    speed: 21,
    muted: false,
    lastSnapshot: null,
    p2: createInitialPlayerHudState(),
    freeRun: createInitialFreeRunHud(),
  }));

  useEffect(() => {
    document.body.dataset.state = hud.phase;
    document.body.dataset.mode = hud.mode;
  }, [hud.phase, hud.mode]);

  const setPhase = useCallback((nextPhase: GamePhase) => {
    document.body.dataset.state = nextPhase;
    setHud((prev) => ({ ...prev, phase: nextPhase }));
  }, []);

  const startRunWithMode = useCallback((targetMode: GameMode) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setPhone1Open(false);
    setPhone2Open(false);
    runnerRef.current?.startNewRun(targetMode);
    document.body.dataset.state = 'playing';
    document.body.dataset.mode = targetMode;
    setHud((prev) => ({
      ...prev,
      mode: targetMode,
      phase: 'playing',
      distance: 0,
      score: 0,
      rings: 0,
      multiplier: 1,
      boostCharge: 0,
      isBoosting: false,
      boostRemaining: 0,
      shieldActive: false,
      magnetRemaining: 0,
      multiplierRemaining: 0,
      guardianThreat: false,
      guardianTime: 0,
      lastSnapshot: null,
      p2: createInitialPlayerHudState(),
      freeRun: createInitialFreeRunHud(),
    }));
  }, []);

  const startSinglePlayer = useCallback(() => {
    startRunWithMode('single');
  }, [startRunWithMode]);

  const startTwoPlayer = useCallback(() => {
    startRunWithMode('two');
  }, [startRunWithMode]);

  const startFreeSingle = useCallback(() => {
    startRunWithMode('free-single');
  }, [startRunWithMode]);

  const startFreeTwoPlayer = useCallback(() => {
    startRunWithMode('free-two');
  }, [startRunWithMode]);

  const restartActiveMode = useCallback(() => {
    setPhone1Open(false);
    setPhone2Open(false);
    setHud((prev) => {
      const activeMode = prev.mode;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      runnerRef.current?.startNewRun(activeMode);
      document.body.dataset.state = 'playing';
      document.body.dataset.mode = activeMode;
      return {
        ...prev,
        phase: 'playing',
        distance: 0,
        score: 0,
        rings: 0,
        multiplier: 1,
        boostCharge: 0,
        isBoosting: false,
        boostRemaining: 0,
        shieldActive: false,
        magnetRemaining: 0,
        multiplierRemaining: 0,
        guardianThreat: false,
        guardianTime: 0,
        lastSnapshot: null,
        p2: createInitialPlayerHudState(),
        freeRun: createInitialFreeRunHud(),
      };
    });
  }, []);

  const handleHudUpdate = useCallback((partial: Partial<HudState>) => {
    setHud((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleGameOver = useCallback((p1Snapshot: RunSnapshot, p2Snapshot?: RunSnapshot) => {
    document.body.dataset.state = 'gameover';
    setHud((prev) => {
      const topScore = Math.max(p1Snapshot.score, p2Snapshot?.score ?? 0);
      const topDist = Math.max(p1Snapshot.distance, p2Snapshot?.distance ?? 0);
      const bestScore = Math.max(prev.bestScore, topScore);
      const bestDistance = Math.max(prev.bestDistance, topDist);
      saveRecords({ bestScore, bestDistance });
      return {
        ...prev,
        phase: 'gameover',
        distance: p1Snapshot.distance,
        score: p1Snapshot.score,
        rings: p1Snapshot.rings,
        bestScore,
        bestDistance,
        lastSnapshot: {
          ...p1Snapshot,
          bestScore,
          bestDistance,
        },
        p2: p2Snapshot
          ? {
              ...prev.p2,
              distance: p2Snapshot.distance,
              score: p2Snapshot.score,
              rings: p2Snapshot.rings,
              eliminated: p2Snapshot.reason !== 'survived',
              snapshot: {
                ...p2Snapshot,
                bestScore,
                bestDistance,
              },
            }
          : prev.p2,
      };
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    setHud((prev) => {
      if (prev.phase === 'playing') {
        document.body.dataset.state = 'paused';
        return { ...prev, phase: 'paused' };
      }
      if (prev.phase === 'paused') {
        document.body.dataset.state = 'playing';
        return { ...prev, phase: 'playing' };
      }
      return prev;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setHud((prev) => {
      const nextMuted = !prev.muted;
      runnerRef.current?.setMuted(nextMuted);
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const handleGoToTitle = useCallback(() => {
    setPhone1Open(false);
    setPhone2Open(false);
    runnerRef.current?.startNewRun('single');
    document.body.dataset.mode = 'single';
    setHud((prev) => ({
      ...prev,
      mode: 'single',
      phase: 'title',
      lastSnapshot: null,
      p2: createInitialPlayerHudState(),
      freeRun: createInitialFreeRunHud(),
    }));
  }, []);

  const handleTriggerBoost = useCallback((player: 1 | 2 = 1) => {
    runnerRef.current?.triggerBoost(player);
  }, []);

  const handleTogglePhone = useCallback((player: 1 | 2) => {
    if (player === 2) {
      setPhone2Open((prev) => !prev);
    } else {
      setPhone1Open((prev) => !prev);
    }
  }, []);

  const handleDismountVehicle = useCallback((player: 1 | 2) => {
    runnerRef.current?.dismountFreeRunVehicle(player);
  }, []);

  const handleExecutePhone = useCallback(
    async (player: 1 | 2, command: string): Promise<{ ok: boolean; reply: string }> => {
      const trimmed = command.trim();
      if (!trimmed) {
        return { ok: false, reply: 'Type a creation or city command first.' };
      }

      const playerName = player === 2 ? 'P2 Shadow' : 'P1 Sonic';
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch('/api/phone-summon', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: trimmed, playerName }),
          signal: controller.signal,
        });

        if (res.ok) {
          const data = (await res.json()) as PhoneExecutionResult & { fallback?: boolean };
          if (data.fallback) {
            const local = parseLocalPhoneCommand(trimmed);
            if (local) {
              runnerRef.current?.executeFreeRunCommand(player, local);
              return { ok: true, reply: local.reply };
            }
          }
          runnerRef.current?.executeFreeRunCommand(player, data);
          return { ok: true, reply: data.reply || 'Brought to life!' };
        }

        const errData = (await res.json().catch(() => null)) as { error?: string } | null;
        const local = parseLocalPhoneCommand(trimmed);
        if ((res.status === 503 || res.status === 502) && local) {
          runnerRef.current?.executeFreeRunCommand(player, local);
          return { ok: true, reply: local.reply };
        }
        return {
          ok: false,
          reply: errData?.error || 'Could not bring that command to life.',
        };
      } catch {
        const local = parseLocalPhoneCommand(trimmed);
        if (local) {
          runnerRef.current?.executeFreeRunCommand(player, local);
          return { ok: true, reply: local.reply };
        }
        return { ok: false, reply: 'Phone connection busy. Please try again in a moment.' };
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [],
  );

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#091829]">
      <RunnerCanvas
        ref={runnerRef}
        mode={hud.mode}
        phase={hud.phase}
        muted={hud.muted}
        onHudUpdate={handleHudUpdate}
        onGameOver={handleGameOver}
        onTogglePause={handleTogglePause}
        onToggleMute={handleToggleMute}
        onTogglePhone={handleTogglePhone}
        onQuickStart={startSinglePlayer}
        onQuickRestart={restartActiveMode}
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          bestScore={hud.bestScore}
          bestDistance={hud.bestDistance}
          onStartSingle={startSinglePlayer}
          onStartTwoPlayer={startTwoPlayer}
          onStartFreeSingle={startFreeSingle}
          onStartFreeTwoPlayer={startFreeTwoPlayer}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          phone1Open={phone1Open}
          phone2Open={phone2Open}
          onTogglePhone={handleTogglePhone}
          onExecutePhone={handleExecutePhone}
          onDismountVehicle={handleDismountVehicle}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onRestart={restartActiveMode}
          onTriggerBoost={handleTriggerBoost}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => setPhase('playing')}
          onRestart={restartActiveMode}
          onTitle={handleGoToTitle}
        />
      )}

      {hud.phase === 'gameover' && (hud.mode === 'single' || hud.mode === 'two') && (
        <GameOverModal
          hud={hud}
          onPlayAgain={restartActiveMode}
          onTitle={handleGoToTitle}
        />
      )}
    </main>
  );
}
