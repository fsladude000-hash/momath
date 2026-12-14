import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Menu } from 'lucide-react';
import type {
  CelestialBodyId,
  GalaxyLabParams,
  GeometryLabParams,
  GravityLabParams,
  LabEnvironmentId,
  OrbitalLabParams,
  QualityPreset,
  WhatIfExperimentState,
} from './core/types';
import { DISCOVER_TOUR_STEPS, WHAT_IF_EXPERIMENTS } from './data/experiments';
import { SOLAR_SYSTEM_BY_ID } from './data/solarSystem';
import { BottomTimeline } from './interface/components/BottomTimeline';
import { CosmicEntryOverlay } from './interface/components/CosmicEntryOverlay';
import { GuidedTourOverlay } from './interface/components/GuidedTourOverlay';
import { LabControlsBar } from './interface/components/LabControlsBar';
import { LeftSidebar } from './interface/components/LeftSidebar';
import { MathChallengesView } from './interface/components/MathChallengesModal';
import { OpeningScreen } from './interface/components/OpeningScreen';
import { OfflineIndicator } from './interface/components/PWAStatusAndInstall';
import { RightInspector } from './interface/components/RightInspector';
import { UniverseOverviewOverlay } from './interface/components/UniverseOverviewOverlay';
import {
  CosmosEngine,
  type EngineSyncState,
  type ProjectedLabel,
} from './rendering/CosmosEngine';

function getInitialAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const [enteredUniverse, setEnteredUniverse] = useState<boolean>(getInitialAutostart);
  const [environment, setEnvironment] = useState<LabEnvironmentId>('solar-system');
  const [selectedBodyId, setSelectedBodyId] = useState<CelestialBodyId>('earth');
  const [focusSelectedBody, setFocusSelectedBody] = useState<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [reverseTime, setReverseTime] = useState<boolean>(false);
  const [timeScaleDaysPerSec, setTimeScaleDaysPerSec] = useState<number>(12);
  const [simulationDays, setSimulationDays] = useState<number>(0);
  const [orbitalThetaRad, setOrbitalThetaRad] = useState<number>(0);
  const [fpsEstimate, setFpsEstimate] = useState<number>(60);

  const [showOrbits, setShowOrbits] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [quality, setQuality] = useState<QualityPreset>('high');

  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [isEnteringVoyage, setIsEnteringVoyage] = useState<boolean>(false);
  const [entryProgress, setEntryProgress] = useState<number>(0);
  const [entryDistanceAU, setEntryDistanceAU] = useState<number>(185);
  const [entryBoosting, setEntryBoosting] = useState<boolean>(false);
  const [entryPaused, setEntryPaused] = useState<boolean>(false);

  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourStepIdx, setTourStepIdx] = useState<number>(0);

  const [labels, setLabels] = useState<ProjectedLabel[]>([]);

  // Lab-specific parameter state
  const [gravityParams, setGravityParams] = useState<GravityLabParams>({
    mass1Kg: 5.972e24,
    mass2Kg: 7.342e22,
    distanceM: 3.844e8,
  });

  const [orbitalParams, setOrbitalParams] = useState<OrbitalLabParams>({
    centralMassSolar: 1.0,
    semiMajorAxisAU: 1.2,
    eccentricity: 0.45,
    velocityMultiplier: 1.0,
  });

  const [geometryParams, setGeometryParams] = useState<GeometryLabParams>({
    mode: 'solar-eclipse',
    lunarOrbitAngleDeg: 0,
    orbitalInclinationDeg: 0,
    parallaxBaselineAU: 1.0,
    starDistanceLy: 4.24,
  });

  const [galaxyParams, setGalaxyParams] = useState<GalaxyLabParams>({
    armCount: 4,
    spiralTightnessB: 0.22,
    scaleA: 1.4,
    starDensity: 1.0,
    rotationSpeed: 1.0,
  });

  const [whatIfState, setWhatIfState] = useState<WhatIfExperimentState>({
    experimentId: 'sun-mass-double',
    parameterValue: 2.0,
  });

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CosmosEngine | null>(null);

  const buildEngineState = useCallback(
    (): EngineSyncState => ({
      environment,
      selectedBodyId,
      focusSelectedBody,
      isPlaying,
      timeScaleDaysPerSec,
      reverseTime,
      showOrbits,
      showLabels,
      showVectors,
      quality,
      gravityParams,
      orbitalParams,
      geometryParams,
      galaxyParams,
      whatIfState,
    }),
    [
      environment,
      selectedBodyId,
      focusSelectedBody,
      isPlaying,
      timeScaleDaysPerSec,
      reverseTime,
      showOrbits,
      showLabels,
      showVectors,
      quality,
      gravityParams,
      orbitalParams,
      geometryParams,
      galaxyParams,
      whatIfState,
    ],
  );

  // Keep latest state ref for initial mount
  const initialEngineStateRef = useRef<EngineSyncState>(buildEngineState());

  // Mount Three.js engine exactly once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let engine: CosmosEngine | null = null;
    try {
      engine = new CosmosEngine(mountEl, initialEngineStateRef.current, {
        onSelectBody: (id) => {
          setSelectedBodyId(id);
          setFocusSelectedBody(true);
        },
        onLabelsUpdate: (nextLabels) => {
          setLabels(nextLabels);
        },
        onTickTelemetry: ({ simulationDays: days, fps, orbitalThetaRad: theta }) => {
          setSimulationDays(days);
          setFpsEstimate(fps);
          setOrbitalThetaRad(theta);
        },
        onEntryProgress: ({ active, progress, distanceAU }) => {
          setIsEnteringVoyage(active);
          setEntryProgress(progress);
          setEntryDistanceAU(distanceAU);
          if (!active) {
            setEntryBoosting(false);
            setEntryPaused(false);
          }
        },
      });
      engineRef.current = engine;
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize 3D WebGL viewport.',
      );
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Synchronize React state changes to the live Three.js engine
  useEffect(() => {
    engineRef.current?.syncState(buildEngineState());
  }, [buildEngineState]);

  // Keyboard shortcuts (Space = Play/Pause or Boost during cosmic entry, H = Zen Mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (isEnteringVoyage) {
        if (e.code === 'Space' || e.key === 'Shift') {
          e.preventDefault();
          setEntryBoosting(true);
          engineRef.current?.setEntryBoost(true);
        }
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'h' || e.key === 'H') {
        setHudCollapsed((h) => !h);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (isEnteringVoyage && (e.code === 'Space' || e.key === 'Shift')) {
        setEntryBoosting(false);
        engineRef.current?.setEntryBoost(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isEnteringVoyage]);

  // Sync fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const applyTourStep = (idx: number) => {
    const step = DISCOVER_TOUR_STEPS[idx];
    if (!step) return;
    setTourStepIdx(idx);
    setEnvironment(step.environment);
    setFocusSelectedBody(false);
    if (step.focusBody) setSelectedBodyId(step.focusBody);
    if (step.whatIfPreset) {
      const def = WHAT_IF_EXPERIMENTS.find((w) => w.id === step.whatIfPreset);
      if (def) {
        setWhatIfState({ experimentId: def.id, parameterValue: def.defaultValue });
      }
    }
  };

  const handleStartTour = () => {
    setEnteredUniverse(true);
    setTourActive(true);
    applyTourStep(0);
  };

  const handleSelectBodyFromBar = (id: CelestialBodyId) => {
    setSelectedBodyId(id);
    setFocusSelectedBody(true);
  };

  const handleSelectEnv = (env: LabEnvironmentId) => {
    setEnvironment(env);
    if (env !== 'solar-system' && env !== 'overview') {
      setFocusSelectedBody(false);
    }
  };

  const selectedBody = SOLAR_SYSTEM_BY_ID[selectedBodyId];

  const envTitleMap: Record<LabEnvironmentId, string> = {
    overview: 'Universe Overview',
    'solar-system': 'Solar System Explorer',
    'gravity-lab': 'Gravity Laboratory',
    'orbital-mechanics': 'Orbital Mechanics Laboratory',
    'geometry-space': 'Geometry of Space',
    'galaxy-explorer': 'Galaxy Explorer',
    'what-if-lab': 'What If Universe Laboratory',
    challenges: 'Mathematical Challenges',
  };

  return (
    <div
      className="relative w-screen h-screen overflow-hidden flex flex-col bg-[#060911] text-slate-100 select-none"
      data-env={environment}
      data-selected-body={selectedBodyId}
    >
      {!enteredUniverse && (
        <OpeningScreen
          onBeginWarp={() => {
            setEnvironment('solar-system');
            setFocusSelectedBody(false);
            setIsEnteringVoyage(true);
            setEntryProgress(0);
            setEntryDistanceAU(185);
            engineRef.current?.triggerUniverseEntry();
          }}
          onEnterUniverse={() => {
            setEnteredUniverse(true);
            setEnvironment('solar-system');
          }}
          onStartTour={() => {
            setIsEnteringVoyage(false);
            engineRef.current?.completeUniverseEntry();
            handleStartTour();
          }}
        />
      )}

      {enteredUniverse && isEnteringVoyage && (
        <CosmicEntryOverlay
          progress={entryProgress}
          distanceAU={entryDistanceAU}
          isBoosting={entryBoosting}
          isPaused={entryPaused}
          onSteer={(nx, ny) => engineRef.current?.setEntrySteer(nx, ny)}
          onSetBoost={(active) => {
            setEntryBoosting(active);
            engineRef.current?.setEntryBoost(active);
          }}
          onTogglePause={() => {
            setEntryPaused((prev) => {
              const next = !prev;
              engineRef.current?.setEntryPaused(next);
              return next;
            });
          }}
          onSkip={() => {
            setIsEnteringVoyage(false);
            engineRef.current?.completeUniverseEntry();
          }}
        />
      )}

      {/* Main 3-column workspace */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {!hudCollapsed && !isEnteringVoyage && (
          <LeftSidebar
            activeEnv={environment}
            onSelectEnv={handleSelectEnv}
            quality={quality}
            onChangeQuality={setQuality}
            onStartTour={handleStartTour}
            mobileOpen={mobileNavOpen}
            onCloseMobile={() => setMobileNavOpen(false)}
          />
        )}

        {/* Central 3D Viewport */}
        <main className="relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#040711]">
          {/* Dedicated empty WebGL mount container */}
          <div
            ref={canvasMountRef}
            className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
            data-testid="cosmos-canvas"
          />

          {webglError && (
            <div className="relative z-20 m-auto max-w-md rounded-lg border border-amber-400/40 bg-[#080d1a] p-5 text-center">
              <h2 className="font-display text-base font-bold text-amber-300">
                3D WebGL Renderer Unavailable
              </h2>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                Please enable hardware acceleration or WebGL in your browser to view the
                interactive 3D universe ({webglError}).
              </p>
            </div>
          )}

          {/* Compact Top Viewport HUD Header */}
          {!isEnteringVoyage && environment !== 'overview' && environment !== 'challenges' && (
            <div className="relative z-10 pointer-events-none flex items-center justify-between gap-2 px-3 sm:px-5 pt-3">
              <div className="pointer-events-auto flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation menu"
                  className="md:hidden shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#080d1a]/90 border border-slate-700 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Menu className="w-4 h-4" />
                  <span>Labs</span>
                </button>

                <div className="bg-[#080d1a]/90 border border-slate-800 rounded-md px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 sm:gap-2.5 min-w-0 max-w-[205px] sm:max-w-none">
                  <span className="font-display text-xs sm:text-sm font-bold text-white tracking-wide truncate">
                    {envTitleMap[environment]}
                  </span>
                  {environment === 'solar-system' && (
                    <>
                      <span aria-hidden="true" className="text-slate-600 shrink-0">·</span>
                      <span className="text-[11px] font-mono-tabular text-cyan-300 whitespace-nowrap shrink-0">
                        <span className="hidden sm:inline">Focus: </span>
                        {selectedBody.name}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileInspectorOpen(true)}
                  aria-label="Open mathematical inspector"
                  className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#080d1a]/90 border border-cyan-500/40 text-xs text-cyan-200 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Math</span>
                </button>
              </div>
            </div>
          )}

          <OfflineIndicator />

          {/* Projected 3D Celestial Labels */}
          {environment === 'solar-system' && showLabels && !hudCollapsed && !isEnteringVoyage && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {labels.map((lbl) =>
                lbl.visible ? (
                  <button
                    key={lbl.id}
                    type="button"
                    onClick={() => handleSelectBodyFromBar(lbl.id as CelestialBodyId)}
                    style={{
                      transform: `translate(${lbl.x}px, ${lbl.y}px) translate(-50%, -100%)`,
                    }}
                    className={`pointer-events-auto absolute top-0 left-0 px-1.5 py-0.5 rounded text-[11px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
                      selectedBodyId === lbl.id
                        ? 'bg-cyan-400 text-slate-950 font-bold'
                        : 'bg-[#080d1a]/85 text-slate-200 border border-slate-700/80 hover:border-cyan-400'
                    }`}
                  >
                    {lbl.name}
                  </button>
                ) : null,
              )}
            </div>
          )}

          {/* Special Overlays */}
          {environment === 'overview' && (
            <UniverseOverviewOverlay
              onNavigate={handleSelectEnv}
              onStartTour={handleStartTour}
            />
          )}

          {environment === 'challenges' && (
            <MathChallengesView onReturnToSolar={() => setEnvironment('solar-system')} />
          )}

          {tourActive && (
            <GuidedTourOverlay
              stepIndex={tourStepIdx}
              onChangeStep={applyTourStep}
              onClose={() => setTourActive(false)}
            />
          )}

          {/* Spacer pushing contextual lab bar to bottom of central stage */}
          <div className="flex-1 pointer-events-none" />

          {!hudCollapsed && !isEnteringVoyage && (
            <div className="relative z-10">
              <LabControlsBar
                environment={environment}
                selectedBodyId={selectedBodyId}
                onSelectBody={handleSelectBodyFromBar}
                focusSelectedBody={focusSelectedBody}
                onToggleFocusBody={() => setFocusSelectedBody((f) => !f)}
                showOrbits={showOrbits}
                onToggleOrbits={() => setShowOrbits((v) => !v)}
                showLabels={showLabels}
                onToggleLabels={() => setShowLabels((v) => !v)}
                showVectors={showVectors}
                onToggleVectors={() => setShowVectors((v) => !v)}
                gravityParams={gravityParams}
                onChangeGravity={setGravityParams}
                orbitalParams={orbitalParams}
                onChangeOrbital={setOrbitalParams}
                geometryParams={geometryParams}
                onChangeGeometry={setGeometryParams}
                galaxyParams={galaxyParams}
                onChangeGalaxy={setGalaxyParams}
                whatIfState={whatIfState}
                onChangeWhatIf={setWhatIfState}
              />
            </div>
          )}
        </main>

        {/* Right Mathematical Visualization Inspector */}
        {!hudCollapsed && !isEnteringVoyage && environment !== 'challenges' && (
          <RightInspector
            environment={environment}
            selectedBody={selectedBody}
            simulationDays={simulationDays}
            orbitalThetaRad={orbitalThetaRad}
            gravityParams={gravityParams}
            orbitalParams={orbitalParams}
            geometryParams={geometryParams}
            galaxyParams={galaxyParams}
            whatIfState={whatIfState}
            mobileOpen={mobileInspectorOpen}
            onCloseMobile={() => setMobileInspectorOpen(false)}
          />
        )}
      </div>

      {/* Bottom Simulation Timeline Dock */}
      {!isEnteringVoyage && (
        <BottomTimeline
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          reverseTime={reverseTime}
          onToggleReverse={() => setReverseTime((r) => !r)}
          timeScaleDaysPerSec={timeScaleDaysPerSec}
          onChangeTimeScale={setTimeScaleDaysPerSec}
          simulationDays={simulationDays}
          onResetSimulation={() => {
            engineRef.current?.resetSimulationClock();
            setSimulationDays(0);
          }}
          onResetCamera={() => {
            setFocusSelectedBody(false);
            engineRef.current?.resetCamera();
          }}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          hudCollapsed={hudCollapsed}
          onToggleHud={() => setHudCollapsed((h) => !h)}
          fpsEstimate={fpsEstimate}
        />
      )}
    </div>
  );
}
