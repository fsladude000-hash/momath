export type LabEnvironmentId =
  | 'overview'
  | 'solar-system'
  | 'gravity-lab'
  | 'orbital-mechanics'
  | 'geometry-space'
  | 'galaxy-explorer'
  | 'what-if-lab'
  | 'challenges';

export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export type CelestialBodyId =
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export interface CelestialBodyData {
  id: CelestialBodyId;
  name: string;
  classification: string;
  /** Semi-major axis in Astronomical Units (AU). 0 for Sun. */
  semiMajorAxisAU: number;
  /** Orbital eccentricity (0 = circular, < 1 = elliptical) */
  eccentricity: number;
  /** Orbital inclination relative to the ecliptic (degrees) */
  inclinationDeg: number;
  /** Longitude of ascending node (degrees) */
  ascendingNodeDeg: number;
  /** Argument of perihelion (degrees) */
  argumentOfPerihelionDeg: number;
  /** Mean anomaly at J2000 epoch (degrees) */
  meanAnomalyEpochDeg: number;
  /** Axial tilt / obliquity (degrees) */
  obliquityDeg: number;
  /** Mass in kilograms (kg) */
  massKg: number;
  /** Mean volumetric radius in kilometers (km) */
  meanRadiusKm: number;
  /** Mean orbital speed in km/s */
  meanOrbitalSpeedKmS: number;
  /** Sidereal orbital period in Earth days */
  orbitalPeriodDays: number;
  /** Sidereal rotation period in hours (negative = retrograde) */
  rotationPeriodHours: number;
  /** Surface / 1-bar gravity in m/s^2 */
  surfaceGravityMS2: number;
  /** Mean temperature in Kelvin */
  meanTempK: number;
  /** Number of confirmed moons */
  moonsCount: number;
  /** Accent color for orbits and HUD */
  accentColor: string;
  /** Visual radius in Three.js scene units (compressed for visibility) */
  visualRadius: number;
  /** Visual semi-major axis in Three.js scene units (non-linear compressed) */
  visualOrbitRadius: number;
  /** Whether body has planetary rings */
  hasRings?: boolean;
  /** Whether body has a visible atmospheric scattering shell */
  hasAtmosphere?: boolean;
  atmosphereColor?: string;
  /** Concise scientific overview */
  description: string;
  /** Mathematical significance note */
  mathHighlight: string;
}

export interface MathVariableMeaning {
  symbol: string;
  name: string;
  valueWithUnit: string;
  description: string;
}

export interface MathDerivation {
  title: string;
  equationLatexLike: string;
  variables: MathVariableMeaning[];
  inputsSummary: string[];
  steps: string[];
  finalAnswer: string;
  interpretation: string;
}

export interface GravityLabParams {
  mass1Kg: number;
  mass2Kg: number;
  distanceM: number;
}

export interface OrbitalLabParams {
  centralMassSolar: number;
  semiMajorAxisAU: number;
  eccentricity: number;
  velocityMultiplier: number;
}

export interface GeometryLabParams {
  mode: 'solar-eclipse' | 'lunar-eclipse' | 'parallax';
  lunarOrbitAngleDeg: number;
  orbitalInclinationDeg: number;
  parallaxBaselineAU: number;
  starDistanceLy: number;
}

export interface GalaxyLabParams {
  armCount: number;
  spiralTightnessB: number;
  scaleA: number;
  starDensity: number;
  rotationSpeed: number;
}

export type WhatIfExperimentId =
  | 'sun-mass-double'
  | 'earth-velocity-boost'
  | 'high-eccentricity'
  | 'double-distance'
  | 'weak-gravity';

export interface WhatIfExperimentState {
  experimentId: WhatIfExperimentId;
  /** Primary normalized parameter for the selected experiment */
  parameterValue: number;
}

export interface WhatIfExperimentDefinition {
  id: WhatIfExperimentId;
  code: string;
  title: string;
  question: string;
  parameterLabel: string;
  parameterUnit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  originalValue: number;
  assumptions: string[];
  scientificPrinciple: string;
}

export interface TourStep {
  id: string;
  stepNumber: number;
  title: string;
  environment: LabEnvironmentId;
  focusBody?: CelestialBodyId;
  whatIfPreset?: WhatIfExperimentId;
  discoveryHeadline: string;
  equation: string;
  explanation: string;
  judgePrompt: string;
}

export interface MathChallengeQuestion {
  id: string;
  category: string;
  difficulty: 'Standard' | 'Advanced' | 'Olympiad';
  question: string;
  givenData: string[];
  options: {
    id: string;
    label: string;
  }[];
  correctOptionId: string;
  solutionSteps: string[];
  takeaway: string;
}

export interface LiveTelemetrySnapshot {
  simulationDays: number;
  fpsEstimate: number;
  selectedBodyDistanceAU: number;
  selectedBodySpeedKmS: number;
  selectedBodyTrueAnomalyDeg: number;
  selectedBodyAccelMS2: number;
}
