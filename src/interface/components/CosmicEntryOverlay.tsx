import { FastForward, Pause, Play, Rocket } from 'lucide-react';

interface CosmicEntryOverlayProps {
  progress: number;
  distanceAU: number;
  isBoosting: boolean;
  isPaused: boolean;
  onSteer: (nx: number, ny: number) => void;
  onSetBoost: (active: boolean) => void;
  onTogglePause: () => void;
  onSkip: () => void;
}

function getApproachPhase(progress: number): string {
  if (progress < 0.25) return 'Interstellar Approach';
  if (progress < 0.55) return 'Kuiper Belt Transit';
  if (progress < 0.82) return 'Outer Giants Flyby';
  return 'Solar Ecliptic Capture';
}

export function CosmicEntryOverlay({
  progress,
  distanceAU,
  isBoosting,
  isPaused,
  onSteer,
  onSetBoost,
  onTogglePause,
  onSkip,
}: CosmicEntryOverlayProps) {
  const pct = Math.min(100, Math.round(progress * 100));
  const phase = getApproachPhase(progress);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    onSteer(nx, ny);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => onSteer(0, 0)}
      className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 select-none"
      data-testid="cosmic-entry-overlay"
    >
      {/* Top Flight Telemetry Header */}
      <div className="pointer-events-none flex flex-wrap items-center justify-between gap-3">
        <div className="pointer-events-auto bg-[#080d1a]/90 border border-slate-800 rounded-lg px-4 py-2.5 flex items-center gap-4">
          <div>
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-cyan-400">
              Cosmic Approach · {phase}
            </div>
            <div className="font-display text-sm sm:text-base font-bold text-white">
              Entering the Solar System
            </div>
          </div>
          <div className="h-7 w-px bg-slate-800 hidden sm:block" />
          <div className="hidden sm:block font-mono-tabular text-xs">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Heliocentric Range
            </div>
            <div className="text-amber-300 font-semibold">{distanceAU.toFixed(1)} AU</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#080d1a]/90 text-xs font-medium text-slate-200 hover:border-cyan-400/60 hover:text-white transition-colors cursor-pointer"
        >
          <span>Skip to Solar System</span>
          <FastForward className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bottom Interactive Pilot Controls */}
      <div className="pointer-events-none flex flex-col items-center gap-3 pb-2">
        <div className="pointer-events-auto w-full max-w-xl bg-[#080d1a]/92 border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-300">
              Move cursor to <strong className="text-cyan-300">steer trajectory</strong> · Hold{' '}
              <strong className="text-amber-300">Boost</strong> to accelerate
            </span>
            <span className="font-mono-tabular text-cyan-300 shrink-0">{pct}%</span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-amber-300 transition-all duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={() => onSetBoost(true)}
                onPointerUp={() => onSetBoost(false)}
                onPointerLeave={() => onSetBoost(false)}
                onPointerCancel={() => onSetBoost(false)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isBoosting
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                }`}
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{isBoosting ? 'Boosting Warp...' : 'Hold to Boost'}</span>
              </button>

              <button
                type="button"
                onClick={onTogglePause}
                aria-label={isPaused ? 'Resume approach' : 'Pause approach'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-[#050811] text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{isPaused ? 'Resume' : 'Pause Flight'}</span>
              </button>
            </div>

            <div className="text-[11px] font-mono-tabular text-slate-400">
              {isPaused
                ? 'Approach Paused'
                : isBoosting
                  ? 'Warp Drive 2.6×'
                  : 'Cruise Descent 1.0×'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
