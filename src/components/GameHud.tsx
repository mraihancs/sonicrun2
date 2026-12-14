import { Pause, Play, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import type { HudState } from '../game/types';
import { MagnetIconSvg, MultiplierIconSvg, RingIconSvg, ShieldIconSvg } from './GameIcons';
import { PlayerPhone } from './PlayerPhone';

interface GameHudProps {
  hud: HudState;
  phone1Open: boolean;
  phone2Open: boolean;
  onTogglePhone: (player: 1 | 2) => void;
  onExecutePhone: (player: 1 | 2, command: string) => Promise<{ ok: boolean; reply: string }>;
  onDismountVehicle: (player: 1 | 2) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onTriggerBoost: (player?: 1 | 2) => void;
}

interface SplitPaneProps {
  playerNum: 1 | 2;
  label: string;
  accentClass: string;
  borderAccentClass: string;
  distance: number;
  score: number;
  rings: number;
  multiplier: number;
  boostCharge: number;
  isBoosting: boolean;
  shieldActive: boolean;
  magnetRemaining: number;
  multiplierRemaining: number;
  guardianThreat: boolean;
  guardianTime: number;
  eliminated: boolean;
  boostKeyLabel: string;
  controlHint: string;
  onTriggerBoost: () => void;
}

function SplitPaneHud({
  playerNum,
  label,
  accentClass,
  borderAccentClass,
  distance,
  score,
  rings,
  multiplier,
  boostCharge,
  isBoosting,
  shieldActive,
  magnetRemaining,
  multiplierRemaining,
  guardianThreat,
  guardianTime,
  eliminated,
  boostKeyLabel,
  controlHint,
  onTriggerBoost,
}: SplitPaneProps) {
  const boostReady = boostCharge >= 100 && !isBoosting && !eliminated;

  return (
    <div className="relative flex flex-col justify-between p-3 sm:p-4 md:p-5 overflow-hidden">
      {/* Peripheral Threat Vignette when Guardian is close */}
      {guardianThreat && !eliminated && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 64px 16px rgba(220, 38, 38, 0.42)',
          }}
        />
      )}

      {/* Top Row inside half-screen */}
      <div className="relative flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-baseline gap-2">
            <span className={`font-display text-xs sm:text-sm font-bold uppercase tracking-wider hud-text-stroke ${accentClass}`}>
              {label}
            </span>
            <span
              data-testid={`hud-p${playerNum}-distance`}
              className="font-display font-numeric text-xl sm:text-2xl md:text-3xl font-bold text-white hud-text-stroke leading-none"
            >
              {distance}m
            </span>
            <span className="font-display text-xs font-bold tracking-wider uppercase text-amber-300 hud-text-stroke">
              {multiplier}x
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-sky-200 hud-text-stroke">
              Score
            </span>
            <span
              data-testid={`hud-p${playerNum}-score`}
              className="font-numeric text-sm sm:text-base md:text-lg font-bold text-white hud-text-stroke leading-none"
            >
              {score.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Right of half-screen: Rings & Boost */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <RingIconSvg className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
            <span
              data-testid={`hud-p${playerNum}-rings`}
              className="font-display font-numeric text-lg sm:text-2xl font-bold text-amber-300 hud-text-stroke leading-none"
            >
              {rings}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              if (boostReady) onTriggerBoost();
            }}
            disabled={!boostReady}
            aria-label={`Activate Player ${playerNum} Chaos Boost (${boostKeyLabel})`}
            className={`pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] transition-colors ${
              isBoosting
                ? 'bg-[#0c2748]/95 border-amber-400 text-amber-300'
                : boostReady
                  ? `bg-[#0d3b66]/95 ${borderAccentClass} text-white cursor-pointer`
                  : 'bg-[#08172b]/85 border-white/15 text-slate-200 cursor-default'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 shrink-0 ${isBoosting || boostReady ? 'text-amber-300' : 'text-sky-300'}`} />
            <div className="w-16 sm:w-20 h-2 bg-slate-950/90 rounded-sm overflow-hidden border border-white/10">
              <div
                className={`h-full transition-all duration-100 ${
                  isBoosting ? 'bg-amber-400' : boostReady ? 'bg-sky-400' : 'bg-sky-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, boostCharge))}%` }}
              />
            </div>
            <span className="font-numeric font-bold whitespace-nowrap">
              {isBoosting ? 'BOOST' : boostReady ? boostKeyLabel : `${boostCharge}%`}
            </span>
          </button>

          {(shieldActive || magnetRemaining > 0 || multiplierRemaining > 0) && (
            <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-[#08172b]/85 border border-white/10 text-[11px] font-semibold text-white">
              {shieldActive && (
                <span className="flex items-center gap-1 text-emerald-300 whitespace-nowrap">
                  <ShieldIconSvg className="w-3.5 h-3.5" />
                  <span>Shield</span>
                </span>
              )}
              {magnetRemaining > 0 && (
                <span className="flex items-center gap-1 text-sky-300 font-numeric whitespace-nowrap">
                  <MagnetIconSvg className="w-3.5 h-3.5" />
                  <span>{magnetRemaining.toFixed(1)}s</span>
                </span>
              )}
              {multiplierRemaining > 0 && (
                <span className="flex items-center gap-1 text-amber-300 font-numeric whitespace-nowrap">
                  <MultiplierIconSvg className="w-3.5 h-3.5" />
                  <span>{multiplierRemaining.toFixed(1)}s</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Eliminated waiting banner inside this player's viewport */}
      {eliminated && (
        <div className="my-auto mx-auto px-5 py-3.5 rounded-xl bg-[#0b1b33]/92 border-2 border-amber-400/60 text-center shadow-xl">
          <div className="font-display font-bold text-lg sm:text-xl text-white">
            {label} Finished
          </div>
          <div className="font-numeric text-sm text-amber-300 mt-1">
            {score.toLocaleString()} pts · {distance}m
          </div>
          <div className="text-xs text-sky-200 mt-1">
            Waiting for opponent...
          </div>
        </div>
      )}

      {/* Bottom hint or Guardian threat */}
      <div className="relative flex justify-center">
        {guardianThreat && !eliminated ? (
          <div className="px-3 py-1 rounded bg-red-950/90 border border-red-400/70 text-red-100 text-[11px] sm:text-xs font-semibold">
            Guardian close — {guardianTime.toFixed(1)}s
          </div>
        ) : (
          <p className="text-[11px] font-medium text-white/85 hud-text-stroke tracking-wide hidden sm:block">
            {controlHint}
          </p>
        )}
      </div>
    </div>
  );
}

export function GameHud({
  hud,
  phone1Open,
  phone2Open,
  onTogglePhone,
  onExecutePhone,
  onDismountVehicle,
  onTogglePause,
  onToggleMute,
  onRestart,
  onTriggerBoost,
}: GameHudProps) {
  if (hud.mode === 'free-two') {
    return (
      <div className="fixed inset-0 z-10 pointer-events-none">
        <div className="w-full h-full grid grid-rows-2 md:grid-rows-1 md:grid-cols-2">
          {/* Player 1 Free Run Pane */}
          <div className="relative flex flex-col justify-between p-3 sm:p-4 overflow-hidden">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-sky-300 hud-text-stroke">
                    P1 · Sonic
                  </span>
                  <span className="font-display text-xs font-semibold text-white/90 hud-text-stroke">
                    City Free Run
                  </span>
                </div>
                <div className="font-numeric text-xs text-sky-100 hud-text-stroke">
                  {hud.freeRun.p1Speed} m/s · {hud.freeRun.timeOfDay}
                  {hud.freeRun.weather !== 'clear' ? ` · ${hud.freeRun.weather.replace('_', ' ')}` : ''}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <RingIconSvg className="w-5 h-5 shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
                <span className="font-display font-numeric text-lg sm:text-2xl font-bold text-amber-300 hud-text-stroke leading-none">
                  {hud.freeRun.p1Rings}
                </span>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2">
              <PlayerPhone
                playerNum={1}
                playerLabel="P1"
                shortcutLabel="T"
                isOpen={phone1Open}
                ridingLabel={hud.freeRun.p1Riding}
                onToggle={() => onTogglePhone(1)}
                onExecute={(cmd) => onExecutePhone(1, cmd)}
                onDismount={() => onDismountVehicle(1)}
              />
              <p className="hidden lg:block pr-16 text-[11px] font-medium text-white/85 hud-text-stroke">
                W/S Move · A/D Turn · Q Jump · Shift Boost
              </p>
            </div>
          </div>

          {/* Player 2 Free Run Pane */}
          <div className="relative flex flex-col justify-between px-3 pb-3 pt-6 md:p-4 overflow-hidden">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-rose-300 hud-text-stroke">
                    P2 · Shadow
                  </span>
                  <span className="font-display text-xs font-semibold text-white/90 hud-text-stroke">
                    City Free Run
                  </span>
                </div>
                <div className="font-numeric text-xs text-rose-100 hud-text-stroke">
                  {hud.freeRun.p2Speed} m/s · {hud.freeRun.spawnedCount} spawned
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <RingIconSvg className="w-5 h-5 shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
                <span className="font-display font-numeric text-lg sm:text-2xl font-bold text-amber-300 hud-text-stroke leading-none">
                  {hud.freeRun.p2Rings}
                </span>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2">
              <p className="hidden lg:block pl-16 text-[11px] font-medium text-white/85 hud-text-stroke">
                ↑/↓ Move · ←/→ Turn · Enter Jump · RShift Boost
              </p>
              <div className="ml-auto">
                <PlayerPhone
                  playerNum={2}
                  playerLabel="P2"
                  shortcutLabel="/"
                  isOpen={phone2Open}
                  ridingLabel={hud.freeRun.p2Riding}
                  onToggle={() => onTogglePhone(2)}
                  onExecute={(cmd) => onExecutePhone(2, cmd)}
                  onDismount={() => onDismountVehicle(2)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Center split divider */}
        <div className="hidden md:block fixed inset-y-0 left-1/2 -translate-x-1/2 w-[3px] bg-[#071528] border-x border-amber-300/35 pointer-events-none" />
        <div className="md:hidden fixed inset-x-0 top-1/2 -translate-y-1/2 h-[3px] bg-[#071528] border-y border-amber-300/35 pointer-events-none" />

        {/* Shared center utility cluster */}
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 md:top-auto md:bottom-3 md:translate-y-0 z-20 flex items-center gap-1.5 pointer-events-auto bg-[#08172b]/90 p-1 rounded-xl border border-white/15 shadow-lg">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0d2240] border border-white/10 text-white hover:bg-[#14335e] transition-colors cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Reset city (R)"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0d2240] border border-white/10 text-white hover:bg-[#14335e] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label={hud.phase === 'paused' ? 'Resume (P)' : 'Pause (P)'}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0d2240] border border-white/10 text-white hover:bg-[#14335e] transition-colors cursor-pointer"
          >
            {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>
      </div>
    );
  }

  if (hud.mode === 'free-single') {
    return (
      <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4 w-full">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-xl sm:text-2xl font-bold text-white hud-text-stroke leading-none">
                City Free Run
              </span>
              <span className="font-numeric text-xs sm:text-sm font-semibold text-sky-200 hud-text-stroke capitalize">
                {hud.freeRun.timeOfDay}
                {hud.freeRun.weather !== 'clear' ? ` · ${hud.freeRun.weather.replace('_', ' ')}` : ''}
              </span>
            </div>
            <div className="font-numeric text-xs sm:text-sm font-semibold text-white/90 hud-text-stroke">
              {hud.freeRun.p1Speed} m/s · {hud.freeRun.spawnedCount} spawned
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 sm:gap-2 pr-1">
              <RingIconSvg className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
              <span
                data-testid="hud-rings"
                className="font-display font-numeric text-xl sm:text-3xl font-bold text-amber-300 hud-text-stroke leading-none"
              >
                {hud.freeRun.p1Rings}
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
                className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg bg-[#08172b]/85 border border-white/15 text-white hover:bg-[#102b4d] transition-colors cursor-pointer"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                aria-label="Reset city (R)"
                className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg bg-[#08172b]/85 border border-white/15 text-white hover:bg-[#102b4d] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                aria-label={hud.phase === 'paused' ? 'Resume (P)' : 'Pause (P)'}
                className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg bg-[#08172b]/85 border border-white/15 text-white hover:bg-[#102b4d] transition-colors cursor-pointer"
              >
                {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-end justify-between gap-4 w-full">
          <PlayerPhone
            playerNum={1}
            playerLabel="My"
            shortcutLabel="T"
            isOpen={phone1Open}
            ridingLabel={hud.freeRun.p1Riding}
            onToggle={() => onTogglePhone(1)}
            onExecute={(cmd) => onExecutePhone(1, cmd)}
            onDismount={() => onDismountVehicle(1)}
          />

          <p className="hidden sm:block text-xs font-medium text-white/85 hud-text-stroke tracking-wide">
            W / ↑ Forward · S / ↓ Back · A/D or ←/→ Turn · Space Jump · Shift Boost · T Phone
          </p>
        </div>
      </div>
    );
  }

  if (hud.mode === 'two') {
    return (
      <div className="fixed inset-0 z-10 pointer-events-none">
        {/* Split-screen panes matching Three.js viewport scissor */}
        <div className="w-full h-full grid grid-rows-2 md:grid-rows-1 md:grid-cols-2">
          <SplitPaneHud
            playerNum={1}
            label="P1 · Sonic"
            accentClass="text-sky-300"
            borderAccentClass="border-sky-300"
            distance={hud.distance}
            score={hud.score}
            rings={hud.rings}
            multiplier={hud.multiplier}
            boostCharge={hud.boostCharge}
            isBoosting={hud.isBoosting}
            shieldActive={hud.shieldActive}
            magnetRemaining={hud.magnetRemaining}
            multiplierRemaining={hud.multiplierRemaining}
            guardianThreat={hud.guardianThreat}
            guardianTime={hud.guardianTime}
            eliminated={Boolean(hud.lastSnapshot)}
            boostKeyLabel="SHIFT"
            controlHint="A / D Lane · W Jump · S Slide · Shift Boost"
            onTriggerBoost={() => onTriggerBoost(1)}
          />

          <SplitPaneHud
            playerNum={2}
            label="P2 · Shadow"
            accentClass="text-rose-300"
            borderAccentClass="border-rose-300"
            distance={hud.p2.distance}
            score={hud.p2.score}
            rings={hud.p2.rings}
            multiplier={hud.p2.multiplier}
            boostCharge={hud.p2.boostCharge}
            isBoosting={hud.p2.isBoosting}
            shieldActive={hud.p2.shieldActive}
            magnetRemaining={hud.p2.magnetRemaining}
            multiplierRemaining={hud.p2.multiplierRemaining}
            guardianThreat={hud.p2.guardianThreat}
            guardianTime={hud.p2.guardianTime}
            eliminated={hud.p2.eliminated}
            boostKeyLabel="ENTER"
            controlHint="← / → Lane · ↑ Jump · ↓ Slide · Enter Boost"
            onTriggerBoost={() => onTriggerBoost(2)}
          />
        </div>

        {/* Center split divider */}
        <div className="hidden md:block fixed inset-y-0 left-1/2 -translate-x-1/2 w-[3px] bg-[#071528] border-x border-amber-300/35 pointer-events-none" />
        <div className="md:hidden fixed inset-x-0 top-1/2 -translate-y-1/2 h-[3px] bg-[#071528] border-y border-amber-300/35 pointer-events-none" />

        {/* Shared center utility cluster (sits on horizontal divider on mobile, bottom-center of vertical divider on desktop) */}
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 md:top-auto md:bottom-3 md:translate-y-0 z-20 flex items-center gap-1.5 pointer-events-auto bg-[#08172b]/90 p-1 rounded-xl border border-white/15 shadow-lg">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#0d2240] border border-white/10 text-white hover:bg-[#14335e] transition-colors cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart match (R)"
            title="Restart (R)"
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#0d2240] border border-white/10 text-white hover:bg-[#14335e] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label={hud.phase === 'paused' ? 'Resume game (P)' : 'Pause game (P)'}
            title="Pause (P / Esc)"
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#0d2240] border border-white/10 text-white hover:bg-[#14335e] transition-colors cursor-pointer"
          >
            {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>
      </div>
    );
  }

  const boostReady = hud.boostCharge >= 100 && !hud.isBoosting;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Peripheral Threat Vignette when Guardian is close behind */}
      {hud.guardianThreat && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            boxShadow: 'inset 0 0 90px 24px rgba(220, 38, 38, 0.42)',
          }}
        />
      )}

      {/* Top Perimeter HUD Clusters */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-4 w-full">
        {/* Top-Left: Distance, Score & Multiplier */}
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <div className="flex items-baseline gap-2 sm:gap-3">
            <span
              data-testid="hud-distance"
              className="font-display font-numeric text-2xl sm:text-4xl font-bold text-white hud-text-stroke leading-none"
            >
              {hud.distance}m
            </span>
            <span className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-amber-300 hud-text-stroke">
              {hud.multiplier}x
            </span>
          </div>

          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-sky-200 hud-text-stroke">
              Score
            </span>
            <span
              data-testid="hud-score"
              className="font-numeric text-base sm:text-xl font-bold text-white hud-text-stroke leading-none"
            >
              {hud.score.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Top-Center: Chaos Boost Meter + Active Powerups (drops to second row on mobile <640px) */}
        <div className="order-last sm:order-none w-full sm:w-auto flex flex-col items-center gap-1.5 mt-1 sm:mt-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              if (boostReady) onTriggerBoost(1);
            }}
            disabled={!boostReady}
            aria-label={boostReady ? 'Activate Chaos Boost (Space)' : 'Chaos Boost Charge'}
            className={`pointer-events-auto flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 rounded-lg border transition-colors ${
              hud.isBoosting
                ? 'bg-[#0c2748]/95 border-amber-400 text-amber-300'
                : boostReady
                  ? 'bg-[#0d3b66]/95 border-sky-300 text-white hover:bg-[#145088] cursor-pointer'
                  : 'bg-[#08172b]/85 border-white/15 text-slate-200 cursor-default'
            }`}
          >
            <Zap className={`w-4 h-4 shrink-0 ${hud.isBoosting || boostReady ? 'text-amber-300' : 'text-sky-300'}`} />
            <div className="w-28 sm:w-36 h-2.5 bg-slate-950/90 rounded-sm overflow-hidden border border-white/10">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.isBoosting ? 'bg-amber-400' : boostReady ? 'bg-sky-400' : 'bg-sky-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, hud.boostCharge))}%` }}
              />
            </div>
            <span className="font-numeric text-xs font-bold whitespace-nowrap">
              {hud.isBoosting ? 'BOOST' : boostReady ? 'SPACE' : `${hud.boostCharge}%`}
            </span>
          </button>

          {/* Active Powerups Row */}
          {(hud.shieldActive || hud.magnetRemaining > 0 || hud.multiplierRemaining > 0) && (
            <div className="flex items-center gap-3 px-3 py-1 rounded-md bg-[#08172b]/85 border border-white/10 text-xs font-semibold text-white">
              {hud.shieldActive && (
                <span className="flex items-center gap-1 text-emerald-300 whitespace-nowrap">
                  <ShieldIconSvg className="w-4 h-4" />
                  <span>Shield</span>
                </span>
              )}
              {hud.magnetRemaining > 0 && (
                <span className="flex items-center gap-1 text-sky-300 font-numeric whitespace-nowrap">
                  <MagnetIconSvg className="w-4 h-4" />
                  <span>{hud.magnetRemaining.toFixed(1)}s</span>
                </span>
              )}
              {hud.multiplierRemaining > 0 && (
                <span className="flex items-center gap-1 text-amber-300 font-numeric whitespace-nowrap">
                  <MultiplierIconSvg className="w-4 h-4" />
                  <span>{hud.multiplierRemaining.toFixed(1)}s</span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Rings Counter & Utility Icon Buttons */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 pr-0.5 sm:pr-1">
            <RingIconSvg className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
            <span
              data-testid="hud-rings"
              className="font-display font-numeric text-xl sm:text-3xl font-bold text-amber-300 hud-text-stroke leading-none"
            >
              {hud.rings}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg bg-[#08172b]/85 border border-white/15 text-white hover:bg-[#102b4d] transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="Restart run (R)"
              title="Restart (R)"
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg bg-[#08172b]/85 border border-white/15 text-white hover:bg-[#102b4d] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label={hud.phase === 'paused' ? 'Resume game (P)' : 'Pause game (P)'}
              title="Pause (P / Esc)"
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg bg-[#08172b]/85 border border-white/15 text-white hover:bg-[#102b4d] transition-colors cursor-pointer"
            >
              {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Perimeter: Guardian Alert or Clean Control Reminder */}
      <div className="flex items-end justify-center w-full">
        {hud.guardianThreat ? (
          <div className="px-4 py-1.5 rounded-md bg-red-950/90 border border-red-400/70 text-red-100 text-xs sm:text-sm font-semibold tracking-wide">
            Temple Guardian closing in — avoid tripping for {hud.guardianTime.toFixed(1)}s
          </div>
        ) : (
          <p className="text-xs font-medium text-white/85 hud-text-stroke tracking-wide hidden sm:block">
            ← / → Switch Lane · ↑ Jump · ↓ Slide · Space Boost · Esc Pause
          </p>
        )}
      </div>
    </div>
  );
}
