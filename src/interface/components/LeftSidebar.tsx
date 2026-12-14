import {
  Atom,
  Award,
  Compass,
  FlaskConical,
  Globe,
  Orbit,
  Sparkles,
  Triangle,
} from 'lucide-react';
import type { LabEnvironmentId, QualityPreset } from '../../core/types';
import { PWAInstallButton } from './PWAStatusAndInstall';

interface LeftSidebarProps {
  activeEnv: LabEnvironmentId;
  onSelectEnv: (env: LabEnvironmentId) => void;
  quality: QualityPreset;
  onChangeQuality: (q: QualityPreset) => void;
  onStartTour: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: LabEnvironmentId;
  label: string;
  subtitle: string;
  Icon: typeof Globe;
}> = [
  { id: 'overview', label: 'Universe Overview', subtitle: 'Exhibition Hub', Icon: Compass },
  { id: 'solar-system', label: 'Solar System', subtitle: 'Keplerian Ephemeris', Icon: Globe },
  { id: 'gravity-lab', label: 'Gravity Laboratory', subtitle: 'Inverse-Square Law', Icon: Atom },
  { id: 'orbital-mechanics', label: 'Orbital Mechanics', subtitle: 'Conics & Vis-Viva', Icon: Orbit },
  { id: 'geometry-space', label: 'Geometry of Space', subtitle: 'Eclipses & Parallax', Icon: Triangle },
  { id: 'galaxy-explorer', label: 'Galaxy Explorer', subtitle: 'Logarithmic Spirals', Icon: Sparkles },
  { id: 'what-if-lab', label: 'What If Laboratory', subtitle: 'Cosmological Trials', Icon: FlaskConical },
  { id: 'challenges', label: 'Mathematical Challenges', subtitle: 'Exhibition Quiz', Icon: Award },
];

export function LeftSidebar({
  activeEnv,
  onSelectEnv,
  quality,
  onChangeQuality,
  onStartTour,
  mobileOpen,
  onCloseMobile,
}: LeftSidebarProps) {
  return (
    <aside
      aria-label="Simulation Environments"
      className={`fixed md:static inset-y-0 left-0 z-30 w-64 shrink-0 bg-[#080d1a] border-r border-slate-800/90 flex flex-col justify-between transition-transform duration-200 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}
    >
      <div className="flex flex-col min-h-0 flex-1">
        {/* Brand header */}
        <div className="px-4 py-3.5 border-b border-slate-800/90 flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold tracking-wider text-white">
              COSIM MATH 16
            </h2>
            <p className="text-[11px] font-mono-tabular text-slate-400">
              Mathematics of the Universe
            </p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden text-xs px-2 py-1 rounded border border-slate-700 text-slate-300"
            aria-label="Close navigation menu"
          >
            Close
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto cosmos-scroll p-2.5 space-y-1">
          {NAV_ITEMS.map(({ id, label, subtitle, Icon }) => {
            const active = activeEnv === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectEnv(id);
                  onCloseMobile();
                }}
                className={`w-full text-left px-3 py-2.5 rounded-md flex items-center gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/40'
                    : 'text-slate-300 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{label}</div>
                  <div className="text-[11px] text-slate-400 truncate">{subtitle}</div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Guided Presentation Trigger */}
        <div className="p-3 border-t border-slate-800/90 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onStartTour();
              onCloseMobile();
            }}
            className="w-full py-2.5 px-3 rounded-md bg-amber-400/15 border border-amber-400/45 text-amber-200 hover:bg-amber-400/25 text-xs font-semibold transition-colors cursor-pointer text-center"
          >
            Discover the Mathematics
          </button>

          <PWAInstallButton />

          {/* Quality preset control */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
              <span>Render Quality</span>
              <span className="font-mono-tabular text-slate-200 uppercase">{quality}</span>
            </div>
            <div className="grid grid-cols-4 gap-1 bg-[#050811] p-1 rounded border border-slate-800">
              {(['low', 'medium', 'high', 'ultra'] as QualityPreset[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeQuality(q)}
                  className={`py-1 rounded text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                    quality === q
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
