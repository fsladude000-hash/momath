import {
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Rewind,
  Video,
} from 'lucide-react';

interface BottomTimelineProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  reverseTime: boolean;
  onToggleReverse: () => void;
  timeScaleDaysPerSec: number;
  onChangeTimeScale: (val: number) => void;
  simulationDays: number;
  onResetSimulation: () => void;
  onResetCamera: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  hudCollapsed: boolean;
  onToggleHud: () => void;
  fpsEstimate: number;
}

const SPEED_OPTIONS = [
  { label: '0.5×', daysPerSec: 2 },
  { label: '1×', daysPerSec: 12 },
  { label: '5×', daysPerSec: 60 },
  { label: '25×', daysPerSec: 300 },
  { label: '100×', daysPerSec: 1200 },
];

export function BottomTimeline({
  isPlaying,
  onTogglePlay,
  reverseTime,
  onToggleReverse,
  timeScaleDaysPerSec,
  onChangeTimeScale,
  simulationDays,
  onResetSimulation,
  onResetCamera,
  isFullscreen,
  onToggleFullscreen,
  hudCollapsed,
  onToggleHud,
  fpsEstimate,
}: BottomTimelineProps) {
  const years = simulationDays / 365.25;

  return (
    <div className="bg-[#080d1a] border-t border-slate-800/90 px-2.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 text-xs">
      {/* Left: Transport & Time Rate */}
      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause simulation' : 'Resume simulation'}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded bg-cyan-400 text-slate-950 font-semibold hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? 'Pause' : 'Play'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleReverse}
          aria-label="Toggle reverse time"
          className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded border transition-colors cursor-pointer whitespace-nowrap ${
            reverseTime
              ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
              : 'border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Rewind className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{reverseTime ? 'Reverse' : 'Forward'}</span>
        </button>

        <div className="hidden md:flex items-center gap-1 bg-[#050811] border border-slate-800 rounded p-0.5">
          {SPEED_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => onChangeTimeScale(opt.daysPerSec)}
              className={`px-2 py-1 rounded text-[11px] font-mono-tabular cursor-pointer transition-colors ${
                timeScaleDaysPerSec === opt.daysPerSec
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Center: Simulation Epoch Clock */}
      <div className="flex items-center gap-2 sm:gap-3 font-mono-tabular text-[11px] sm:text-xs text-slate-300 whitespace-nowrap">
        <span>
          T = <strong className="text-white">{simulationDays.toFixed(1)}</strong> d
        </span>
        <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
        <span className="hidden sm:inline">
          <strong className="text-cyan-300">{years.toFixed(2)}</strong> yr
        </span>
        <span aria-hidden="true" className="text-slate-600 hidden lg:inline">·</span>
        <span className="hidden lg:inline text-slate-400">{fpsEstimate} FPS</span>
      </div>

      {/* Right: Reset, Camera, HUD Collapse, Fullscreen */}
      <div className="flex items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={onResetSimulation}
          aria-label="Reset simulation time"
          className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <button
          type="button"
          onClick={onResetCamera}
          aria-label="Reset 3D camera"
          className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Video className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Reset View</span>
        </button>

        <button
          type="button"
          onClick={onToggleHud}
          aria-label={hudCollapsed ? 'Show side panels' : 'Hide side panels'}
          className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          {hudCollapsed ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span className="hidden md:inline">{hudCollapsed ? 'Show HUD' : 'Zen View'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span className="hidden lg:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
        </button>
      </div>
    </div>
  );
}
