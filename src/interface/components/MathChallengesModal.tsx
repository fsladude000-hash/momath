import { useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { MATH_CHALLENGE_QUESTIONS } from '../../data/experiments';

interface MathChallengesViewProps {
  onReturnToSolar: () => void;
}

export function MathChallengesView({ onReturnToSolar }: MathChallengesViewProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = MATH_CHALLENGE_QUESTIONS.filter(
    (q) => selectedAnswers[q.id] === q.correctOptionId,
  ).length;

  const handleReset = () => {
    setSelectedAnswers({});
    setSubmitted(false);
  };

  return (
    <div className="absolute inset-0 z-20 bg-[#060911]/95 overflow-y-auto cosmos-scroll p-5 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6 pb-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono-tabular uppercase tracking-wider text-amber-400">
              Exhibition Knowledge Challenge
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Mathematical Challenges of the Cosmos
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Test your mastery of Kepler’s laws, universal gravitation, escape velocity, parallax, and galactic spirals.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {submitted && (
              <div className="px-3 py-1.5 rounded border border-cyan-500/40 bg-cyan-500/10 text-xs font-mono-tabular text-cyan-200">
                Score: <strong>{correctCount}</strong> / {MATH_CHALLENGE_QUESTIONS.length}
              </div>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Quiz</span>
            </button>
            <button
              type="button"
              onClick={onReturnToSolar}
              className="px-3 py-1.5 rounded bg-cyan-400 text-slate-950 font-semibold text-xs hover:bg-cyan-300 cursor-pointer"
            >
              Back to 3D Solar System
            </button>
          </div>
        </header>

        <div className="space-y-5">
          {MATH_CHALLENGE_QUESTIONS.map((q, idx) => {
            const chosen = selectedAnswers[q.id];
            const isCorrect = chosen === q.correctOptionId;

            return (
              <section
                key={q.id}
                className="border border-slate-800 bg-[#0b1120] rounded-lg p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-400">
                  <span>
                    Problem {idx + 1} · {q.category}
                  </span>
                  <span className="text-amber-300">{q.difficulty}</span>
                </div>

                <h3 className="text-sm sm:text-base font-medium text-white leading-relaxed">
                  {q.question}
                </h3>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono-tabular text-slate-400">
                  {q.givenData.map((g, i) => (
                    <span key={i}>{g}</span>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {q.options.map((opt) => {
                    const isSelected = chosen === opt.id;
                    const isAnswer = opt.id === q.correctOptionId;
                    let cls =
                      'border-slate-800 bg-[#060a14] text-slate-200 hover:border-slate-600';
                    if (submitted) {
                      if (isAnswer) {
                        cls = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200';
                      } else if (isSelected && !isAnswer) {
                        cls = 'border-rose-500/60 bg-rose-500/15 text-rose-200';
                      }
                    } else if (isSelected) {
                      cls = 'border-cyan-400 bg-cyan-500/15 text-cyan-100';
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                        }
                        className={`text-left px-3.5 py-2.5 rounded border text-xs sm:text-sm font-mono-tabular transition-colors cursor-pointer flex items-center justify-between ${cls}`}
                      >
                        <span>
                          <strong className="uppercase mr-2">{opt.id}.</strong>
                          {opt.label}
                        </span>
                        {submitted && isAnswer && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        {submitted && isSelected && !isAnswer && (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5 text-xs">
                    <div className="font-mono-tabular font-semibold text-cyan-300">
                      {isCorrect ? 'Correct Solution:' : 'Worked Mathematical Solution:'}
                    </div>
                    {q.solutionSteps.map((s, sIdx) => (
                      <div key={sIdx} className="font-mono-tabular text-slate-300">
                        {sIdx + 1}. {s}
                      </div>
                    ))}
                    <p className="text-slate-400 pt-1">{q.takeaway}</p>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {!submitted && (
          <div className="flex items-center justify-between border-t border-slate-800 pt-4">
            <span className="text-xs font-mono-tabular text-slate-400">
              {answeredCount} of {MATH_CHALLENGE_QUESTIONS.length} problems answered
            </span>
            <button
              type="button"
              disabled={answeredCount === 0}
              onClick={() => setSubmitted(true)}
              className="px-5 py-2.5 rounded-md bg-amber-400 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-amber-300 disabled:opacity-40 cursor-pointer"
            >
              Verify Mathematical Answers
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
