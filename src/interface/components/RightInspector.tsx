import { PHYSICS_CONSTANTS, formatScientific } from '../../core/constants';
import type {
  CelestialBodyData,
  GalaxyLabParams,
  GeometryLabParams,
  GravityLabParams,
  LabEnvironmentId,
  MathDerivation,
  OrbitalLabParams,
  WhatIfExperimentState,
} from '../../core/types';
import { WHAT_IF_EXPERIMENTS } from '../../data/experiments';
import {
  buildGalaxyDerivation,
  buildGeometryLabDerivation,
  buildGravityLabDerivation,
  buildOrbitalLabDerivation,
  buildPlanetDerivation,
  buildWhatIfDerivation,
} from '../../mathematics/derivations';
import { solveKeplerianState } from '../../mathematics/kepler';
import { computeWhatIfModel } from '../../physics/whatIfEngine';
import {
  GravityInverseSquareChart,
  OrbitalSpeedProfileChart,
  SpiralExponentialChart,
} from './ScientificCharts';

interface RightInspectorProps {
  environment: LabEnvironmentId;
  selectedBody: CelestialBodyData;
  simulationDays: number;
  orbitalThetaRad: number;
  gravityParams: GravityLabParams;
  orbitalParams: OrbitalLabParams;
  geometryParams: GeometryLabParams;
  galaxyParams: GalaxyLabParams;
  whatIfState: WhatIfExperimentState;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function RightInspector({
  environment,
  selectedBody,
  simulationDays,
  orbitalThetaRad,
  gravityParams,
  orbitalParams,
  geometryParams,
  galaxyParams,
  whatIfState,
  mobileOpen,
  onCloseMobile,
}: RightInspectorProps) {
  const isSolar = environment === 'solar-system' || environment === 'overview';
  const planetSolution =
    isSolar && selectedBody.id !== 'sun'
      ? solveKeplerianState({
          semiMajorAxisAU: selectedBody.semiMajorAxisAU,
          eccentricity: selectedBody.eccentricity,
          inclinationDeg: selectedBody.inclinationDeg,
          ascendingNodeDeg: selectedBody.ascendingNodeDeg,
          argumentOfPerihelionDeg: selectedBody.argumentOfPerihelionDeg,
          meanAnomalyEpochDeg: selectedBody.meanAnomalyEpochDeg,
          simulationDays,
        })
      : null;

  let derivation: MathDerivation;

  if (environment === 'gravity-lab') {
    derivation = buildGravityLabDerivation(gravityParams);
  } else if (environment === 'orbital-mechanics') {
    derivation = buildOrbitalLabDerivation(orbitalParams, orbitalThetaRad);
  } else if (environment === 'geometry-space') {
    derivation = buildGeometryLabDerivation(geometryParams);
  } else if (environment === 'galaxy-explorer') {
    derivation = buildGalaxyDerivation(galaxyParams);
  } else if (environment === 'what-if-lab') {
    const def =
      WHAT_IF_EXPERIMENTS.find((e) => e.id === whatIfState.experimentId) ??
      WHAT_IF_EXPERIMENTS[0];
    const model = computeWhatIfModel(def.id, whatIfState.parameterValue);
    derivation = buildWhatIfDerivation(def, whatIfState.parameterValue, {
      originalPeriodDays: model.originalPeriodDays,
      modifiedPeriodDays: model.modifiedPeriodDays,
      originalSpeedKmS: model.originalSpeedKmS,
      modifiedSpeedKmS: model.modifiedSpeedKmS,
      modifiedEccentricity: model.modifiedEccentricity,
      modifiedSemiMajorAU: model.modifiedSemiMajorAU,
      boundOrbit: model.boundOrbit,
    });
  } else {
    derivation = buildPlanetDerivation(selectedBody, planetSolution);
  }

  return (
    <aside
      aria-label="Mathematical Visualization and Telemetry Inspector"
      className={`fixed lg:static inset-y-0 right-0 z-30 w-80 xl:w-[340px] shrink-0 bg-[#080d1a] border-l border-slate-800/90 flex flex-col min-h-0 transition-transform duration-200 ${
        mobileOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800/90 flex items-center justify-between">
        <div>
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-cyan-400">
            Mathematical Inspector
          </div>
          <h3 className="font-display text-sm font-bold text-white leading-snug">
            {isSolar ? selectedBody.name : derivation.title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden text-xs px-2 py-1 rounded border border-slate-700 text-slate-300"
          aria-label="Close mathematical inspector"
        >
          Close
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto cosmos-scroll p-4 space-y-4">
        {/* Celestial Body Physical Parameters (Solar System / Overview) */}
        {isSolar && (
          <section className="space-y-2.5 pb-3 border-b border-slate-800/80">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{selectedBody.classification}</span>
              <span className="font-mono-tabular">
                {selectedBody.moonsCount} {selectedBody.moonsCount === 1 ? 'moon' : 'moons'}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{selectedBody.description}</p>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="border border-slate-800 bg-[#050811] rounded p-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Distance from Sun
                </div>
                <div className="text-sm font-mono-tabular font-semibold text-white mt-0.5">
                  {planetSolution
                    ? `${planetSolution.radiusAU.toFixed(4)} AU`
                    : '0.0000 AU'}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#050811] rounded p-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Orbital Speed
                </div>
                <div className="text-sm font-mono-tabular font-semibold text-cyan-300 mt-0.5">
                  {planetSolution
                    ? `${planetSolution.speedKmS.toFixed(2)} km/s`
                    : '0.00 km/s'}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#050811] rounded p-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Orbital Period
                </div>
                <div className="text-sm font-mono-tabular font-semibold text-white mt-0.5">
                  {selectedBody.orbitalPeriodDays > 0
                    ? `${(selectedBody.orbitalPeriodDays / 365.25).toFixed(2)} yr`
                    : '—'}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#050811] rounded p-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Eccentricity (e)
                </div>
                <div className="text-sm font-mono-tabular font-semibold text-amber-300 mt-0.5">
                  {selectedBody.eccentricity.toFixed(4)}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#050811] rounded p-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Mass (kg)
                </div>
                <div className="text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5">
                  {formatScientific(selectedBody.massKg, 3)}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#050811] rounded p-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Mean Radius
                </div>
                <div className="text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5">
                  {selectedBody.meanRadiusKm.toLocaleString()} km
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 1. Equation */}
        <section className="space-y-2">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-amber-400">
            Governing Equation
          </div>
          <div className="border border-amber-400/30 bg-[#050811] rounded-md p-2.5 text-xs font-mono-tabular text-amber-200 leading-relaxed break-words">
            {derivation.equationLatexLike}
          </div>
        </section>

        {/* 2. Variable Meanings */}
        <section className="space-y-1.5">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400">
            Variables & SI Inputs
          </div>
          <div className="space-y-1.5">
            {derivation.variables.map((v) => (
              <div
                key={v.symbol}
                className="border border-slate-800/80 bg-[#060b16] rounded p-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-semibold text-cyan-300">
                    {v.symbol} · {v.name}
                  </span>
                  <span className="font-mono-tabular text-white text-[11px] shrink-0">
                    {v.valueWithUnit}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{v.description}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Step-by-Step Calculation */}
        <section className="space-y-1.5">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400">
            Live Step-by-Step Derivation
          </div>
          <ol className="space-y-1.5 text-xs font-mono-tabular text-slate-200">
            {derivation.steps.map((step, i) => (
              <li
                key={i}
                className="border border-slate-800/70 bg-[#050811] rounded px-2.5 py-1.5 leading-relaxed"
              >
                <span className="text-slate-500 mr-1.5">{i + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
        </section>

        {/* 4. Final Answer */}
        <section className="border border-cyan-500/40 bg-cyan-500/10 rounded-md p-2.5">
          <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-cyan-300">
            Computed Result
          </div>
          <div className="text-sm font-mono-tabular font-bold text-white mt-0.5">
            {derivation.finalAnswer}
          </div>
        </section>

        {/* 5. Scientific Charts */}
        {environment === 'gravity-lab' && (
          <GravityInverseSquareChart
            mass1Kg={gravityParams.mass1Kg}
            mass2Kg={gravityParams.mass2Kg}
            distanceM={gravityParams.distanceM}
          />
        )}

        {(environment === 'orbital-mechanics' || (isSolar && selectedBody.id !== 'sun')) && (
          <OrbitalSpeedProfileChart
            semiMajorAxisAU={
              environment === 'orbital-mechanics'
                ? orbitalParams.semiMajorAxisAU
                : selectedBody.semiMajorAxisAU
            }
            eccentricity={
              environment === 'orbital-mechanics'
                ? orbitalParams.eccentricity
                : selectedBody.eccentricity
            }
            centralMassKg={
              environment === 'orbital-mechanics'
                ? orbitalParams.centralMassSolar * PHYSICS_CONSTANTS.SOLAR_MASS_KG
                : PHYSICS_CONSTANTS.SOLAR_MASS_KG
            }
            currentThetaRad={
              environment === 'orbital-mechanics'
                ? orbitalThetaRad
                : planetSolution?.trueAnomalyRad ?? 0
            }
          />
        )}

        {environment === 'galaxy-explorer' && (
          <SpiralExponentialChart
            scaleA={galaxyParams.scaleA}
            b={galaxyParams.spiralTightnessB}
          />
        )}

        {/* 6. Scientific Interpretation */}
        <section className="border-t border-slate-800/80 pt-3">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1">
            Scientific Interpretation
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{derivation.interpretation}</p>
        </section>
      </div>
    </aside>
  );
}
