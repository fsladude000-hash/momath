import { RotateCcw } from 'lucide-react';
import { formatScientific } from '../../core/constants';
import type {
  CelestialBodyId,
  GalaxyLabParams,
  GeometryLabParams,
  GravityLabParams,
  LabEnvironmentId,
  OrbitalLabParams,
  WhatIfExperimentState,
} from '../../core/types';
import { WHAT_IF_EXPERIMENTS } from '../../data/experiments';
import { SOLAR_SYSTEM_BODIES } from '../../data/solarSystem';

interface LabControlsBarProps {
  environment: LabEnvironmentId;
  selectedBodyId: CelestialBodyId;
  onSelectBody: (id: CelestialBodyId) => void;
  focusSelectedBody: boolean;
  onToggleFocusBody: () => void;
  showOrbits: boolean;
  onToggleOrbits: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  showVectors: boolean;
  onToggleVectors: () => void;
  gravityParams: GravityLabParams;
  onChangeGravity: (next: GravityLabParams) => void;
  orbitalParams: OrbitalLabParams;
  onChangeOrbital: (next: OrbitalLabParams) => void;
  geometryParams: GeometryLabParams;
  onChangeGeometry: (next: GeometryLabParams) => void;
  galaxyParams: GalaxyLabParams;
  onChangeGalaxy: (next: GalaxyLabParams) => void;
  whatIfState: WhatIfExperimentState;
  onChangeWhatIf: (next: WhatIfExperimentState) => void;
}

export function LabControlsBar({
  environment,
  selectedBodyId,
  onSelectBody,
  focusSelectedBody,
  onToggleFocusBody,
  showOrbits,
  onToggleOrbits,
  showLabels,
  onToggleLabels,
  showVectors,
  onToggleVectors,
  gravityParams,
  onChangeGravity,
  orbitalParams,
  onChangeOrbital,
  geometryParams,
  onChangeGeometry,
  galaxyParams,
  onChangeGalaxy,
  whatIfState,
  onChangeWhatIf,
}: LabControlsBarProps) {
  if (environment === 'overview' || environment === 'challenges') return null;

  return (
    <div className="bg-[#080d1a]/95 border-t border-slate-800/90 px-3 sm:px-4 py-2.5 text-xs">
      {/* SOLAR SYSTEM CONTROLS */}
      {environment === 'solar-system' && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1">
            {SOLAR_SYSTEM_BODIES.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBody(b.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedBodyId === b.id
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'bg-[#0e1629] text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleFocusBody}
              className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer ${
                focusSelectedBody
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200'
                  : 'border-slate-700 text-slate-300'
              }`}
            >
              {focusSelectedBody ? 'Camera Locked' : 'Free Camera'}
            </button>
            <button
              type="button"
              onClick={onToggleOrbits}
              className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer ${
                showOrbits
                  ? 'bg-slate-800 border-slate-600 text-white'
                  : 'border-slate-800 text-slate-400'
              }`}
            >
              Orbits
            </button>
            <button
              type="button"
              onClick={onToggleLabels}
              className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer ${
                showLabels
                  ? 'bg-slate-800 border-slate-600 text-white'
                  : 'border-slate-800 text-slate-400'
              }`}
            >
              Names
            </button>
            <button
              type="button"
              onClick={onToggleVectors}
              className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer ${
                showVectors
                  ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                  : 'border-slate-800 text-slate-400'
              }`}
            >
              Vectors
            </button>
            <span className="text-[11px] font-mono-tabular text-slate-400 hidden xl:inline">
              Visual sizes & distances compressed (physics uses true SI values)
            </span>
          </div>
        </div>
      )}

      {/* GRAVITY LABORATORY CONTROLS */}
      {environment === 'gravity-lab' && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Mass 1 (m₁)</span>
                <span className="font-mono-tabular text-amber-300">
                  {formatScientific(gravityParams.mass1Kg, 3)} kg
                </span>
              </div>
              <input
                type="range"
                min={23}
                max={30.5}
                step={0.05}
                value={Math.log10(gravityParams.mass1Kg)}
                onChange={(e) =>
                  onChangeGravity({
                    ...gravityParams,
                    mass1Kg: Math.pow(10, parseFloat(e.target.value)),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Mass 2 (m₂)</span>
                <span className="font-mono-tabular text-cyan-300">
                  {formatScientific(gravityParams.mass2Kg, 3)} kg
                </span>
              </div>
              <input
                type="range"
                min={22}
                max={28}
                step={0.05}
                value={Math.log10(gravityParams.mass2Kg)}
                onChange={(e) =>
                  onChangeGravity({
                    ...gravityParams,
                    mass2Kg: Math.pow(10, parseFloat(e.target.value)),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Distance (r)</span>
                <span className="font-mono-tabular text-white">
                  {formatScientific(gravityParams.distanceM, 3)} m
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={11.8}
                step={0.02}
                value={Math.log10(gravityParams.distanceM)}
                onChange={(e) =>
                  onChangeGravity({
                    ...gravityParams,
                    distanceM: Math.pow(10, parseFloat(e.target.value)),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() =>
              onChangeGravity({
                mass1Kg: 5.972e24,
                mass2Kg: 7.342e22,
                distanceM: 3.844e8,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Earth–Moon Preset</span>
          </button>
        </div>
      )}

      {/* ORBITAL MECHANICS CONTROLS */}
      {environment === 'orbital-mechanics' && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 flex-1">
            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Central Mass (M)</span>
                <span className="font-mono-tabular text-amber-300">
                  {orbitalParams.centralMassSolar.toFixed(2)} M_☉
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.1}
                value={orbitalParams.centralMassSolar}
                onChange={(e) =>
                  onChangeOrbital({
                    ...orbitalParams,
                    centralMassSolar: parseFloat(e.target.value),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Semi-Major Axis (a)</span>
                <span className="font-mono-tabular text-cyan-300">
                  {orbitalParams.semiMajorAxisAU.toFixed(2)} AU
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={2.2}
                step={0.05}
                value={orbitalParams.semiMajorAxisAU}
                onChange={(e) =>
                  onChangeOrbital({
                    ...orbitalParams,
                    semiMajorAxisAU: parseFloat(e.target.value),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Eccentricity (e)</span>
                <span className="font-mono-tabular text-white">
                  {orbitalParams.eccentricity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.82}
                step={0.02}
                value={orbitalParams.eccentricity}
                onChange={(e) =>
                  onChangeOrbital({
                    ...orbitalParams,
                    eccentricity: parseFloat(e.target.value),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Speed Factor</span>
                <span className="font-mono-tabular text-white">
                  {orbitalParams.velocityMultiplier.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.8}
                step={0.05}
                value={orbitalParams.velocityMultiplier}
                onChange={(e) =>
                  onChangeOrbital({
                    ...orbitalParams,
                    velocityMultiplier: parseFloat(e.target.value),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() =>
              onChangeOrbital({
                centralMassSolar: 1.0,
                semiMajorAxisAU: 1.2,
                eccentricity: 0.45,
                velocityMultiplier: 1.0,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Orbit</span>
          </button>
        </div>
      )}

      {/* GEOMETRY OF SPACE CONTROLS */}
      {environment === 'geometry-space' && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'solar-eclipse', label: 'Solar Eclipse' },
                { id: 'lunar-eclipse', label: 'Lunar Eclipse' },
                { id: 'parallax', label: 'Stellar Parallax' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  onChangeGeometry({
                    ...geometryParams,
                    mode: m.id,
                    lunarOrbitAngleDeg: m.id === 'lunar-eclipse' ? 180 : 0,
                  })
                }
                className={`px-3 py-1.5 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  geometryParams.mode === m.id
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'bg-[#0e1629] text-slate-300 border border-slate-800'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {geometryParams.mode !== 'parallax' ? (
            <div className="grid grid-cols-2 gap-4 flex-1 max-w-md">
              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Lunar Phase Angle</span>
                  <span className="font-mono-tabular text-cyan-300">
                    {geometryParams.lunarOrbitAngleDeg.toFixed(0)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={geometryParams.lunarOrbitAngleDeg}
                  onChange={(e) =>
                    onChangeGeometry({
                      ...geometryParams,
                      lunarOrbitAngleDeg: parseFloat(e.target.value),
                    })
                  }
                  className="w-full cosmos-slider"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Orbital Inclination</span>
                  <span className="font-mono-tabular text-amber-300">
                    {geometryParams.orbitalInclinationDeg.toFixed(2)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={0.1}
                  value={geometryParams.orbitalInclinationDeg}
                  onChange={(e) =>
                    onChangeGeometry({
                      ...geometryParams,
                      orbitalInclinationDeg: parseFloat(e.target.value),
                    })
                  }
                  className="w-full cosmos-slider"
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 flex-1 max-w-md">
              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Baseline (b)</span>
                  <span className="font-mono-tabular text-cyan-300">
                    {geometryParams.parallaxBaselineAU.toFixed(2)} AU
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={geometryParams.parallaxBaselineAU}
                  onChange={(e) =>
                    onChangeGeometry({
                      ...geometryParams,
                      parallaxBaselineAU: parseFloat(e.target.value),
                    })
                  }
                  className="w-full cosmos-slider"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Star Distance (d)</span>
                  <span className="font-mono-tabular text-amber-300">
                    {geometryParams.starDistanceLy.toFixed(1)} ly
                  </span>
                </div>
                <input
                  type="range"
                  min={3.3}
                  max={40}
                  step={0.5}
                  value={geometryParams.starDistanceLy}
                  onChange={(e) =>
                    onChangeGeometry({
                      ...geometryParams,
                      starDistanceLy: parseFloat(e.target.value),
                    })
                  }
                  className="w-full cosmos-slider"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* GALAXY EXPLORER CONTROLS */}
      {environment === 'galaxy-explorer' && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 flex-1">
            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Spiral Arms (N)</span>
                <span className="font-mono-tabular text-amber-300">
                  {galaxyParams.armCount}
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={6}
                step={1}
                value={galaxyParams.armCount}
                onChange={(e) =>
                  onChangeGalaxy({
                    ...galaxyParams,
                    armCount: parseInt(e.target.value, 10),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Growth Rate (b)</span>
                <span className="font-mono-tabular text-cyan-300">
                  {galaxyParams.spiralTightnessB.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.12}
                max={0.36}
                step={0.01}
                value={galaxyParams.spiralTightnessB}
                onChange={(e) =>
                  onChangeGalaxy({
                    ...galaxyParams,
                    spiralTightnessB: parseFloat(e.target.value),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Core Scale (a)</span>
                <span className="font-mono-tabular text-white">
                  {galaxyParams.scaleA.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.8}
                max={2.6}
                step={0.1}
                value={galaxyParams.scaleA}
                onChange={(e) =>
                  onChangeGalaxy({
                    ...galaxyParams,
                    scaleA: parseFloat(e.target.value),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>Rotation Rate</span>
                <span className="font-mono-tabular text-white">
                  {galaxyParams.rotationSpeed.toFixed(1)}×
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={3}
                step={0.2}
                value={galaxyParams.rotationSpeed}
                onChange={(e) =>
                  onChangeGalaxy({
                    ...galaxyParams,
                    rotationSpeed: parseFloat(e.target.value),
                  })
                }
                className="w-full cosmos-slider"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() =>
              onChangeGalaxy({
                armCount: 4,
                spiralTightnessB: 0.22,
                scaleA: 1.4,
                starDensity: 1.0,
                rotationSpeed: 1.0,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Galaxy</span>
          </button>
        </div>
      )}

      {/* WHAT IF LABORATORY CONTROLS */}
      {environment === 'what-if-lab' && (() => {
        const activeDef =
          WHAT_IF_EXPERIMENTS.find((e) => e.id === whatIfState.experimentId) ??
          WHAT_IF_EXPERIMENTS[0];
        return (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {WHAT_IF_EXPERIMENTS.map((exp) => (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() =>
                    onChangeWhatIf({
                      experimentId: exp.id,
                      parameterValue: exp.defaultValue,
                    })
                  }
                  className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    whatIfState.experimentId === exp.id
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'bg-[#0e1629] text-slate-300 border border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  {exp.code}: {exp.title.replace(/^What If /i, '')}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex-1 min-w-[220px] max-w-md">
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>{activeDef.parameterLabel}</span>
                  <span className="font-mono-tabular text-amber-300">
                    {whatIfState.parameterValue.toFixed(2)} {activeDef.parameterUnit}
                  </span>
                </div>
                <input
                  type="range"
                  min={activeDef.min}
                  max={activeDef.max}
                  step={activeDef.step}
                  value={whatIfState.parameterValue}
                  onChange={(e) =>
                    onChangeWhatIf({
                      ...whatIfState,
                      parameterValue: parseFloat(e.target.value),
                    })
                  }
                  className="w-full cosmos-slider"
                />
              </label>

              <div className="flex items-center gap-3 text-[11px] font-mono-tabular">
                <span className="text-cyan-300">Cyan: Original 1 AU Orbit</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-amber-300">Gold: Modified Trajectory</span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onChangeWhatIf({
                    experimentId: activeDef.id,
                    parameterValue: activeDef.originalValue,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Original</span>
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
