import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';

interface OpeningScreenProps {
  onBeginWarp?: () => void;
  onEnterUniverse: () => void;
  onStartTour: () => void;
}

export function OpeningScreen({
  onBeginWarp,
  onEnterUniverse,
  onStartTour,
}: OpeningScreenProps) {
  const [isWarping, setIsWarping] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isWarping) return;
    const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    setParallax({ x: nx * 18, y: ny * 12 });
  };

  const handleEnterClick = () => {
    if (isWarping) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    onBeginWarp?.();

    if (prefersReduced) {
      onEnterUniverse();
      return;
    }

    setIsWarping(true);
    timerRef.current = window.setTimeout(() => {
      onEnterUniverse();
    }, 750);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      className={`fixed inset-0 z-40 flex flex-col justify-between text-slate-100 p-6 sm:p-10 md:p-14 overflow-y-auto transition-all duration-700 ease-out ${
        isWarping ? 'bg-[#050811]/0 pointer-events-none' : 'bg-[#050811]'
      }`}
      data-testid="opening-screen"
      data-warping={isWarping ? 'true' : 'false'}
    >
      {/* Interactive geometric coordinate SVG backdrop with cursor parallax */}
      <svg
        className={`pointer-events-none fixed inset-0 w-full h-full transition-all duration-700 ease-out origin-center ${
          isWarping ? 'opacity-0 scale-150' : 'opacity-50 scale-100'
        }`}
        style={{
          transform: isWarping
            ? undefined
            : `translate3d(${-parallax.x}px, ${-parallax.y}px, 0)`,
        }}
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="cosmosCore" cx="68%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.28" />
            <stop offset="45%" stopColor="#0ea5e9" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#050811" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#cosmosCore)" />
        <g stroke="#38bdf8" strokeOpacity="0.18" fill="none">
          <ellipse cx="980" cy="440" rx="520" ry="185" transform="rotate(-14 980 440)" />
          <ellipse cx="980" cy="440" rx="370" ry="132" transform="rotate(-14 980 440)" />
          <ellipse cx="980" cy="440" rx="230" ry="84" transform="rotate(-14 980 440)" />
          <circle cx="980" cy="440" r="36" stroke="#f59e0b" strokeOpacity="0.45" />
          <line x1="200" y1="440" x2="1400" y2="440" strokeDasharray="4 8" strokeOpacity="0.14" />
          <line x1="980" y1="60" x2="980" y2="840" strokeDasharray="4 8" strokeOpacity="0.14" />
        </g>
      </svg>

      {/* Expanding portal rings during cosmic warp transition */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 flex items-center justify-center transition-all duration-500 ease-out ${
          isWarping ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
        }`}
      >
        <div className="w-[42vmin] h-[42vmin] rounded-full border border-cyan-300/60 shadow-[0_0_90px_rgba(34,211,238,0.45)] animate-ping" />
      </div>

      {/* Top exhibition kicker */}
      <header
        className={`relative z-10 flex items-center justify-between border-b border-slate-800/80 pb-4 transition-all duration-300 ${
          isWarping ? 'opacity-0 -translate-y-4' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="flex items-center gap-3 text-xs font-mono-tabular tracking-wider text-slate-400">
          <span className="text-amber-400 font-semibold">MATHEMATICAL COSMOS EXHIBITION</span>
          <span aria-hidden="true">·</span>
          <span>REAL-TIME 3D SCIENTIFIC SIMULATOR</span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-xs font-mono-tabular text-slate-400">
          <span>SI PRECISION SOLVER</span>
          <span aria-hidden="true">/</span>
          <span>6 INTERACTIVE LABORATORIES</span>
        </div>
      </header>

      {/* Main focal hero */}
      <main
        className={`relative z-10 my-auto max-w-3xl py-8 transition-all duration-500 ease-out origin-center ${
          isWarping ? 'opacity-0 scale-110' : 'opacity-100 scale-100'
        }`}
      >
        <p className="text-xs sm:text-sm font-mono-tabular tracking-[0.22em] text-cyan-400 uppercase mb-3">
          The Mathematics of the Universe
        </p>
        <h1
          className="font-display text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight text-white leading-[1.04]"
          style={{ textWrap: 'balance' }}
        >
          COSIM MATH 16
        </h1>
        <p className="mt-4 text-lg sm:text-2xl text-slate-200 font-light max-w-2xl leading-relaxed">
          Where Mathematics Becomes the Language of the Cosmos.
        </p>

        <div className="mt-8 border border-slate-800 bg-[#0b1120]/90 rounded-lg p-5 max-w-2xl">
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-amber-400 mb-2">
            Exhibition Thesis
          </p>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed font-medium">
            “MATH IS NOT JUST IN OUR TEXTBOOKS. IT IS WRITTEN INTO THE UNIVERSE.”
          </p>
          <p className="mt-2 text-xs sm:text-sm text-slate-400 leading-relaxed">
            Explore Keplerian ellipses, Newtonian inverse-square fields, eclipse trigonometry,
            logarithmic spiral galaxies, and live cosmological What-If experiments powered by
            real SI equations.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={handleEnterClick}
            disabled={isWarping}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-cyan-400 text-slate-950 font-semibold text-sm hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-70"
          >
            <span>{isWarping ? 'Entering Universe...' : 'Enter Universe'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onStartTour}
            disabled={isWarping}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg border border-amber-400/50 bg-[#0d1526] text-amber-300 font-semibold text-sm hover:bg-amber-400/10 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-70"
          >
            <Compass className="w-4 h-4" />
            <span>Discover the Mathematics</span>
          </button>
        </div>
      </main>

      {/* Bottom discipline strip */}
      <footer
        className={`relative z-10 border-t border-slate-800/80 pt-4 flex flex-wrap items-center justify-between gap-4 text-xs font-mono-tabular text-slate-400 transition-all duration-300 ${
          isWarping ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Keplerian Mechanics</span>
          <span aria-hidden="true">·</span>
          <span>Newtonian Gravitation</span>
          <span aria-hidden="true">·</span>
          <span>Astronomical Trigonometry</span>
          <span aria-hidden="true">·</span>
          <span>Logarithmic Spirals</span>
        </div>
        <div>Double-Precision WebGL Simulation</div>
      </footer>
    </div>
  );
}
