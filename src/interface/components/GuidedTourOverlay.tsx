import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { DISCOVER_TOUR_STEPS } from '../../data/experiments';

interface GuidedTourOverlayProps {
  stepIndex: number;
  onChangeStep: (idx: number) => void;
  onClose: () => void;
}

export function GuidedTourOverlay({
  stepIndex,
  onChangeStep,
  onClose,
}: GuidedTourOverlayProps) {
  const step = DISCOVER_TOUR_STEPS[stepIndex] ?? DISCOVER_TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === DISCOVER_TOUR_STEPS.length - 1;

  return (
    <div
      className="fixed top-4 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:left-[272px] z-20 w-[calc(100vw-24px)] max-w-lg bg-[#080e1d]/95 border border-amber-400/45 rounded-lg p-4 shadow-2xl"
      data-testid="guided-tour-overlay"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div>
          <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-amber-400">
            Discover the Mathematics Behind the Cosmos · Step {step.stepNumber} of {DISCOVER_TOUR_STEPS.length}
          </div>
          <h4 className="font-display text-sm font-bold text-white mt-0.5">
            {step.title}
          </h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Exit guided tour"
          className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mt-2.5 space-y-2">
        <div className="text-xs font-semibold text-cyan-300">
          {step.discoveryHeadline}
        </div>
        <div className="border border-slate-800 bg-[#050811] rounded px-2.5 py-1.5 text-xs font-mono-tabular text-amber-200">
          {step.equation}
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">{step.explanation}</p>
        <p className="text-[11px] text-slate-400 italic">{step.judgePrompt}</p>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => onChangeStep(Math.max(0, stepIndex - 1))}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 text-xs text-slate-200 disabled:opacity-40 hover:bg-slate-800 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>

        <div className="flex items-center gap-1.5">
          {DISCOVER_TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onChangeStep(idx)}
              aria-label={`Go to discovery step ${idx + 1}`}
              className={`w-6 h-1.5 rounded-sm transition-colors cursor-pointer ${
                idx === stepIndex ? 'bg-amber-400' : 'bg-slate-700 hover:bg-slate-500'
              }`}
            />
          ))}
        </div>

        {isLast ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1 rounded bg-amber-400 text-slate-950 font-semibold text-xs hover:bg-amber-300 cursor-pointer"
          >
            Finish Tour
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onChangeStep(Math.min(DISCOVER_TOUR_STEPS.length - 1, stepIndex + 1))}
            className="inline-flex items-center gap-1 px-3 py-1 rounded bg-cyan-400 text-slate-950 font-semibold text-xs hover:bg-cyan-300 cursor-pointer"
          >
            <span>Next Discovery</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
