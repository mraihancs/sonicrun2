import { useState } from 'react';
import { ArrowLeft, Compass, Flag, RotateCcw, Trophy, User, Users } from 'lucide-react';
import { determineTwoPlayerWinner } from '../game/engine';
import type { HudState } from '../game/types';
import { RingIconSvg, TitleEmblemSvg } from './GameIcons';

interface TitleOverlayProps {
  bestScore: number;
  bestDistance: number;
  onStartSingle: () => void;
  onStartTwoPlayer: () => void;
  onStartFreeSingle: () => void;
  onStartFreeTwoPlayer: () => void;
}

export function TitleOverlay({
  bestScore,
  bestDistance,
  onStartSingle,
  onStartTwoPlayer,
  onStartFreeSingle,
  onStartFreeTwoPlayer,
}: TitleOverlayProps) {
  const [menuBranch, setMenuBranch] = useState<'root' | 'race' | 'free'>('root');

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-10 pointer-events-none">
      {/* Main Asymmetric Hero Region */}
      <div className="flex-1 flex flex-col lg:flex-row items-center justify-start sm:justify-between max-w-6xl w-full mx-auto gap-4 sm:gap-8 pt-2 sm:pt-0 sm:my-auto">
        {/* Left/Center Title Emblem & Mode Selection CTAs */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-3.5 sm:gap-6 max-w-xl pointer-events-auto">
          <div className="w-[260px] sm:w-full max-w-[460px]">
            <TitleEmblemSvg />
          </div>

          <p className="text-sm sm:text-lg font-medium text-white hud-text-stroke max-w-md leading-snug sm:leading-relaxed">
            Sprint across elevated coastal temple ruins, or explore the open city in Free Run with an interactive phone that brings anything to life.
          </p>

          {menuBranch === 'root' && (
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-center lg:justify-start gap-2.5 sm:gap-4">
              <button
                type="button"
                data-race="true"
                onClick={() => setMenuBranch('race')}
                className="inline-flex items-center gap-2 sm:gap-3 px-6 py-3 sm:px-8 sm:py-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-display font-bold text-base sm:text-2xl tracking-wide shadow-[0_10px_28px_rgba(4,12,26,0.55)] border-2 border-amber-200 transition-all cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
                <span>Race</span>
              </button>

              <button
                type="button"
                data-free-run="true"
                onClick={() => setMenuBranch('free')}
                className="inline-flex items-center gap-2 sm:gap-3 px-5 py-3 sm:px-8 sm:py-4 rounded-xl bg-[#0e3460] hover:bg-[#154882] active:scale-[0.98] text-white font-display font-bold text-base sm:text-2xl tracking-wide shadow-[0_10px_28px_rgba(4,12,26,0.55)] border-2 border-sky-300/80 transition-all cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.4] text-sky-300" />
                <span>Free Run</span>
              </button>
            </div>
          )}

          {menuBranch !== 'root' && (
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-center lg:justify-start gap-2 sm:gap-3.5">
              <button
                type="button"
                data-start={menuBranch === 'race' ? 'true' : undefined}
                data-free-single={menuBranch === 'free' ? 'true' : undefined}
                onClick={menuBranch === 'race' ? onStartSingle : onStartFreeSingle}
                className="inline-flex items-center gap-1.5 sm:gap-3 px-3.5 py-2.5 sm:px-7 sm:py-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm sm:text-xl tracking-wide shadow-[0_10px_28px_rgba(4,12,26,0.55)] border-2 border-amber-200 transition-all cursor-pointer whitespace-nowrap"
              >
                <User className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
                <span>Single Player</span>
              </button>

              <button
                type="button"
                data-start-two={menuBranch === 'race' ? 'true' : undefined}
                data-free-two={menuBranch === 'free' ? 'true' : undefined}
                onClick={menuBranch === 'race' ? onStartTwoPlayer : onStartFreeTwoPlayer}
                className="inline-flex items-center gap-1.5 sm:gap-3 px-3.5 py-2.5 sm:px-7 sm:py-4 rounded-xl bg-[#0e3460] hover:bg-[#154882] active:scale-[0.98] text-white font-display font-bold text-sm sm:text-xl tracking-wide shadow-[0_10px_28px_rgba(4,12,26,0.55)] border-2 border-sky-300/80 transition-all cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.4] text-sky-300" />
                <span>Two Players</span>
              </button>

              <button
                type="button"
                aria-label="Back"
                onClick={() => setMenuBranch('root')}
                className="inline-flex items-center justify-center p-2.5 sm:p-4 rounded-xl bg-[#0b1f3b]/90 hover:bg-[#143159] active:scale-[0.98] text-sky-200 border border-white/20 shadow-[0_8px_20px_rgba(4,12,26,0.45)] transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          )}

          {bestScore > 0 && (
            <div className="flex items-center gap-5 text-sm font-semibold text-sky-100 hud-text-stroke">
              <span className="font-numeric">Best Score: {bestScore.toLocaleString()}</span>
              <span aria-hidden="true">·</span>
              <span className="font-numeric">Best Distance: {bestDistance}m</span>
            </div>
          )}
        </div>

        {/* Right Showcase Card Featuring Attached Modern Sonic Artwork */}
        <div className="hidden sm:flex flex-col items-center pointer-events-auto">
          <div className="relative w-64 md:w-72 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-amber-300/80 shadow-[0_20px_50px_rgba(4,12,24,0.65)] bg-gradient-to-b from-sky-500 to-blue-900">
            <img
              src="/assets/aistudio/Modern_Sonic_7c525ee3.png"
              alt="Modern Sonic standing ready on coastal cliff"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
            <div
              className="absolute inset-x-0 bottom-0 p-4 flex items-center justify-between"
              style={{
                background: 'linear-gradient(to top, rgba(7, 17, 34, 0.92), rgba(7, 17, 34, 0.45), transparent)',
              }}
            >
              <span className="font-display font-bold text-white text-base tracking-wide">Modern Sonic</span>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <RingIconSvg className="w-4 h-4" />
                <span>Runner</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Safe-Margin Single Flat Control Hint */}
      <div className="w-full text-center">
        <p className="hidden sm:block text-xs sm:text-sm font-semibold text-white/95 hud-text-stroke tracking-wide">
          Race: 1P A/D/←/→ · 2P Split P1 WASD vs P2 Arrows   |   Free Run: Explore City + Type Into Your Phone
        </p>
        <p className="sm:hidden text-xs font-semibold text-white/95 hud-text-stroke tracking-wide">
          Race or Free Run City · Swipe or Tap Phone
        </p>
      </div>
    </div>
  );
}

interface PauseModalProps {
  hud: HudState;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ hud, onResume, onRestart, onTitle }: PauseModalProps) {
  const isTwoPlayer = hud.mode === 'two';
  const isFreeRun = hud.mode === 'free-single' || hud.mode === 'free-two';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 15, 29, 0.68)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
    >
      <div className={`w-full ${isTwoPlayer || hud.mode === 'free-two' ? 'max-w-lg' : 'max-w-md'} rounded-2xl bg-[#0b1b33] border-2 border-amber-400/50 p-7 shadow-2xl text-white`}>
        <h2 id="pause-heading" className="font-display text-3xl font-bold tracking-wide text-center text-white mb-6">
          {isFreeRun ? 'Free Run Paused' : isTwoPlayer ? '2P Match Paused' : 'Run Paused'}
        </h2>

        {isFreeRun ? (
          <div className="grid grid-cols-3 gap-3 mb-7 text-center">
            <div className="rounded-xl bg-[#11284a] p-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">Creations</div>
              <div className="font-numeric text-xl font-bold mt-1">{hud.freeRun.spawnedCount}</div>
            </div>
            <div className="rounded-xl bg-[#11284a] p-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">Rings</div>
              <div className="font-numeric text-xl font-bold text-amber-300 mt-1">
                {hud.freeRun.p1Rings + (hud.mode === 'free-two' ? hud.freeRun.p2Rings : 0)}
              </div>
            </div>
            <div className="rounded-xl bg-[#11284a] p-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">Sky</div>
              <div className="text-base font-bold capitalize mt-1">{hud.freeRun.timeOfDay}</div>
            </div>
          </div>
        ) : isTwoPlayer ? (
          <div className="grid grid-cols-2 gap-3 mb-7">
            <div className="rounded-xl bg-[#11284a] p-4 border border-sky-400/35">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-300 mb-2">
                P1 · Sonic
              </div>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-300">Distance</span>
                  <span className="font-numeric font-bold">{hud.distance}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">Score</span>
                  <span className="font-numeric font-bold">{hud.score.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-300">Rings</span>
                  <span className="font-numeric font-bold text-amber-300">{hud.rings}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#11284a] p-4 border border-rose-400/35">
              <div className="text-xs font-bold uppercase tracking-wider text-rose-300 mb-2">
                P2 · Shadow
              </div>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-300">Distance</span>
                  <span className="font-numeric font-bold">{hud.p2.distance}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">Score</span>
                  <span className="font-numeric font-bold">{hud.p2.score.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-300">Rings</span>
                  <span className="font-numeric font-bold text-amber-300">{hud.p2.rings}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 mb-7 text-center">
            <div className="rounded-xl bg-[#11284a] p-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">Distance</div>
              <div className="font-numeric text-xl font-bold mt-1">{hud.distance}m</div>
            </div>
            <div className="rounded-xl bg-[#11284a] p-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">Score</div>
              <div className="font-numeric text-xl font-bold mt-1">{hud.score.toLocaleString()}</div>
            </div>
            <div className="rounded-xl bg-[#11284a] p-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">Rings</div>
              <div className="font-numeric text-xl font-bold text-amber-300 mt-1">{hud.rings}</div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-lg transition-colors cursor-pointer"
          >
            {isFreeRun ? 'Resume City' : 'Resume Run'}
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="py-3 px-4 rounded-xl bg-[#143159] hover:bg-[#1a3f73] text-white font-semibold text-sm border border-white/15 transition-colors cursor-pointer"
            >
              {isFreeRun ? 'Reset City' : 'Restart'}
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="py-3 px-4 rounded-xl bg-[#143159] hover:bg-[#1a3f73] text-white font-semibold text-sm border border-white/15 transition-colors cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudState;
  onPlayAgain: () => void;
  onTitle: () => void;
}

function formatReason(reason: 'crash' | 'chased' | 'pit' | 'manual' | 'survived'): string {
  if (reason === 'survived') return 'Survived';
  if (reason === 'chased') return 'Caught by Guardian';
  if (reason === 'pit') return 'Fell in chasm';
  return 'Hit barrier';
}

export function GameOverModal({ hud, onPlayAgain, onTitle }: GameOverModalProps) {
  if (hud.mode === 'two') {
    const p1Snap = hud.lastSnapshot ?? {
      distance: hud.distance,
      score: hud.score,
      rings: hud.rings,
      bestScore: hud.bestScore,
      bestDistance: hud.bestDistance,
      smashedCount: 0,
      reason: 'crash' as const,
    };
    const p2Snap = hud.p2.snapshot ?? {
      distance: hud.p2.distance,
      score: hud.p2.score,
      rings: hud.p2.rings,
      bestScore: hud.bestScore,
      bestDistance: hud.bestDistance,
      smashedCount: 0,
      reason: 'crash' as const,
    };

    const outcome = determineTwoPlayerWinner(p1Snap, p2Snap);
    const headline =
      outcome.winner === 'tie'
        ? 'Photo Finish — Tie!'
        : outcome.winner === 1
          ? 'Player 1 Wins!'
          : 'Player 2 Wins!';
    const marginText =
      outcome.winner === 'tie'
        ? 'Identical score and distance across the temple run.'
        : outcome.survivalWin
          ? outcome.winner === 1
            ? 'Player 2 was eliminated — sudden death victory!'
            : 'Player 1 was eliminated — sudden death victory!'
          : outcome.marginScore > 0
            ? `Won by ${outcome.marginScore.toLocaleString()} points`
            : `Won by ${outcome.marginDistance}m tiebreaker`;

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(6, 15, 29, 0.74)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-heading"
      >
        <div className="w-full max-w-xl rounded-2xl bg-[#0b1b33] border-2 border-amber-400/60 p-7 shadow-2xl text-white">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 mb-3">
              <Trophy className="w-6 h-6" />
            </div>
            <h2 id="gameover-heading" className="font-display text-3xl font-bold tracking-wide text-white">
              {headline}
            </h2>
            <p className="text-sm text-sky-200 mt-1.5">{marginText}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-7">
            <div
              className={`rounded-xl p-4 border ${
                outcome.winner === 1
                  ? 'bg-[#133159] border-amber-400/80'
                  : 'bg-[#11284a] border-sky-400/30'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="font-display font-bold text-sky-300 tracking-wide">P1 · Sonic</span>
                <span className="text-xs text-slate-300">{formatReason(p1Snap.reason)}</span>
              </div>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-300">Final Score</span>
                  <span className="font-numeric font-bold text-base">{p1Snap.score.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">Distance</span>
                  <span className="font-numeric font-bold">{p1Snap.distance}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-300">Rings</span>
                  <span className="font-numeric font-bold text-amber-300">{p1Snap.rings}</span>
                </div>
              </div>
            </div>

            <div
              className={`rounded-xl p-4 border ${
                outcome.winner === 2
                  ? 'bg-[#133159] border-amber-400/80'
                  : 'bg-[#11284a] border-rose-400/30'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="font-display font-bold text-rose-300 tracking-wide">P2 · Shadow</span>
                <span className="text-xs text-slate-300">{formatReason(p2Snap.reason)}</span>
              </div>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-300">Final Score</span>
                  <span className="font-numeric font-bold text-base">{p2Snap.score.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">Distance</span>
                  <span className="font-numeric font-bold">{p2Snap.distance}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-300">Rings</span>
                  <span className="font-numeric font-bold text-amber-300">{p2Snap.rings}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Rematch</span>
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="w-full py-3 px-4 rounded-xl bg-[#143159] hover:bg-[#1a3f73] text-white font-semibold text-sm border border-white/15 transition-colors cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    );
  }

  const snap = hud.lastSnapshot;
  const distance = snap?.distance ?? hud.distance;
  const score = snap?.score ?? hud.score;
  const rings = snap?.rings ?? hud.rings;
  const reason = snap?.reason ?? 'crash';

  const subtitle =
    reason === 'chased'
      ? 'Caught by the Temple Guardian after stumbling.'
      : reason === 'pit'
        ? 'Fell into the coastal temple chasm.'
        : 'Collided with an ancient temple barrier.';

  const isNewRecord = score > 0 && score >= hud.bestScore;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 15, 29, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-heading"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0b1b33] border-2 border-amber-400/60 p-7 shadow-2xl text-white">
        <div className="text-center mb-6">
          {reason === 'chased' && (
            <div className="w-20 h-20 mx-auto mb-3 rounded-xl overflow-hidden border-2 border-fuchsia-400/70 bg-slate-900 shadow-lg">
              <img
                src="/assets/aistudio/2151322908_9b4e84b9.jpg"
                alt="Temple Guardian Yeti"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
          )}
          <h2 id="gameover-heading" className="font-display text-3xl font-bold tracking-wide text-white">
            Run Complete
          </h2>
          <p className="text-sm text-sky-200 mt-1.5">{subtitle}</p>
          {isNewRecord && (
            <p className="text-xs font-bold uppercase tracking-widest text-amber-300 mt-2">
              New Best Score
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 mb-7">
          <div className="rounded-xl bg-[#11284a] p-3.5 border border-white/10">
            <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">Distance</div>
            <div className="font-numeric text-2xl font-bold mt-1">{distance}m</div>
          </div>
          <div className="rounded-xl bg-[#11284a] p-3.5 border border-white/10">
            <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">Final Score</div>
            <div className="font-numeric text-2xl font-bold mt-1">{score.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-[#11284a] p-3.5 border border-white/10">
            <div className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">Rings</div>
            <div className="font-numeric text-2xl font-bold text-amber-300 mt-1">{rings}</div>
          </div>
          <div className="rounded-xl bg-[#11284a] p-3.5 border border-white/10">
            <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">Best Score</div>
            <div className="font-numeric text-2xl font-bold mt-1">{hud.bestScore.toLocaleString()}</div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-3 px-4 rounded-xl bg-[#143159] hover:bg-[#1a3f73] text-white font-semibold text-sm border border-white/15 transition-colors cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
