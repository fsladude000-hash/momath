import { ArrowRight, Compass } from 'lucide-react';
import type { LabEnvironmentId } from '../../core/types';

interface UniverseOverviewOverlayProps {
  onNavigate: (env: LabEnvironmentId) => void;
  onStartTour: () => void;
}

const LAB_CARDS: Array<{
  env: LabEnvironmentId;
  code: string;
  title: string;
  equation: string;
  summary: string;
}> = [
  {
    env: 'solar-system',
    code: '01',
    title: 'Solar System Explorer',
    equation: 'M = E − e sin E',
    summary:
      'Keplerian ephemeris solving true elliptical positions, velocities, and axial rotations for all 8 planets.',
  },
  {
    env: 'gravity-lab',
    code: '02',
    title: 'Gravity Laboratory',
    equation: 'F = G(m₁m₂)/r²',
    summary:
      'Manipulate planetary masses and separation to inspect gravitational potential wells and inverse-square decay.',
  },
  {
    env: 'orbital-mechanics',
    code: '03',
    title: 'Orbital Mechanics Lab',
    equation: 'T² = 4π²a³ / GM',
    summary:
      'Compare circular vs. elliptical orbits, Kepler’s equal-area sweep, periapsis velocity surges, and centripetal acceleration.',
  },
  {
    env: 'geometry-space',
    code: '04',
    title: 'Geometry of Space',
    equation: 'θ = 2 arctan(R/d)',
    summary:
      'Inspect solar and lunar eclipse umbra cones, orbital inclination nodes, and trigonometric stellar parallax.',
  },
  {
    env: 'galaxy-explorer',
    code: '05',
    title: 'Galaxy Explorer',
    equation: 'r(θ) = a · e^(bθ)',
    summary:
      'Generate multi-arm spiral galaxies in real time and examine logarithmic spiral pitch angles and physical limitations.',
  },
  {
    env: 'what-if-lab',
    code: '06',
    title: 'What If Laboratory',
    equation: 'ε = v²/2 − μ/r',
    summary:
      'Test five cosmological perturbations side-by-side against our Solar System—from doubling solar mass to breaking escape velocity.',
  },
];

export function UniverseOverviewOverlay({
  onNavigate,
  onStartTour,
}: UniverseOverviewOverlayProps) {
  return (
    <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6 overflow-y-auto cosmos-scroll">
      {/* Top translucent thesis banner */}
      <div className="pointer-events-auto max-w-2xl bg-[#080d1a]/92 border border-slate-800 rounded-lg p-4">
        <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-amber-400">
          Universe Overview · Mathematical Observatory
        </div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-1">
          “Math is not just in our textbooks. It is written into the universe.”
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
          Select any laboratory below to manipulate physical parameters in real time, or launch the
          five-step guided exhibition tour.
        </p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onStartTour}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-amber-400 text-slate-950 font-semibold text-xs hover:bg-amber-300 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Launch 5-Step Guided Tour</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('solar-system')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-cyan-500/50 bg-cyan-500/10 text-cyan-200 font-semibold text-xs hover:bg-cyan-500/20 cursor-pointer"
          >
            <span>Explore Live Solar System</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom 6-lab portal grid */}
      <div className="pointer-events-auto grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 mt-4">
        {LAB_CARDS.map((card) => (
          <button
            key={card.env}
            type="button"
            onClick={() => onNavigate(card.env)}
            className="text-left bg-[#080d1a]/92 hover:bg-[#0e1629] border border-slate-800 hover:border-cyan-500/50 rounded-lg p-3.5 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between text-[11px] font-mono-tabular">
              <span className="text-slate-400">{card.code}. LABORATORY</span>
              <span className="text-amber-300">{card.equation}</span>
            </div>
            <div className="font-display text-sm font-bold text-white mt-1 group-hover:text-cyan-300 transition-colors">
              {card.title}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{card.summary}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
