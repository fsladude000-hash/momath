import { PHYSICS_CONSTANTS } from '../core/constants';
import type { WhatIfExperimentId } from '../core/types';
import {
  computeOrbitalPeriodSeconds,
  computeVisVivaSpeed,
  computeConicRadius,
} from '../mathematics/kepler';

export interface WhatIfSimulationModel {
  originalSemiMajorAU: number;
  originalEccentricity: number;
  originalPeriodDays: number;
  originalSpeedKmS: number;
  modifiedSemiMajorAU: number;
  modifiedEccentricity: number;
  modifiedPeriodDays: number;
  modifiedSpeedKmS: number;
  modifiedCentralMassKg: number;
  modifiedG: number;
  boundOrbit: boolean;
  /** Scene trajectory points (in AU units for scaling) */
  originalOrbitPointsAU: Array<[number, number]>;
  modifiedOrbitPointsAU: Array<[number, number]>;
  /** Evaluates position along modified trajectory given simulation time in days */
  evaluateModifiedPositionAU: (days: number) => {
    xAU: number;
    zAU: number;
    rAU: number;
    speedKmS: number;
  };
  evaluateOriginalPositionAU: (days: number) => {
    xAU: number;
    zAU: number;
    rAU: number;
    speedKmS: number;
  };
}

const TWO_PI = Math.PI * 2;

function sampleEllipseXZ(aAU: number, e: number, segments = 180): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * TWO_PI;
    const r = computeConicRadius(aAU, e, theta);
    pts.push([r * Math.cos(theta), r * Math.sin(theta)]);
  }
  return pts;
}

function sampleHyperbolaXZ(
  pAU: number,
  e: number,
  maxRadiusAU = 4.5,
  segments = 140,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const cosLimit = Math.max(-0.98, (pAU / maxRadiusAU - 1) / e);
  const thetaMax = Math.acos(Math.min(1, cosLimit)) * 0.96;
  for (let i = 0; i <= segments; i++) {
    const theta = -thetaMax + (i / segments) * (2 * thetaMax);
    const r = (pAU) / (1 + e * Math.cos(theta));
    if (r > 0 && r <= maxRadiusAU * 1.1) {
      pts.push([r * Math.cos(theta), r * Math.sin(theta)]);
    }
  }
  return pts;
}

/**
 * Computes scientifically consistent two-body orbital physics for Experiments A–E.
 * Uses specific mechanical energy ε = v²/2 - μ/r and specific angular momentum h = r·v_t.
 */
export function computeWhatIfModel(
  experimentId: WhatIfExperimentId,
  paramValue: number,
): WhatIfSimulationModel {
  const r0M = PHYSICS_CONSTANTS.AU_METERS;
  const mu0 = PHYSICS_CONSTANTS.GM_SUN;
  const v0MS = Math.sqrt(mu0 / r0M); // Circular 1 AU Earth baseline (~29.785 km/s)
  const originalPeriodDays =
    computeOrbitalPeriodSeconds(r0M, PHYSICS_CONSTANTS.SOLAR_MASS_KG) /
    PHYSICS_CONSTANTS.SECONDS_PER_DAY;

  let mu = mu0;
  let modifiedG: number = PHYSICS_CONSTANTS.G;
  let modifiedCentralMassKg: number = PHYSICS_CONSTANTS.SOLAR_MASS_KG;
  let aModAU = 1.0;
  let eMod = 0.017;
  let boundOrbit = true;
  let modSpeedAtStartMS = v0MS;
  let periapsisAtThetaZero = true;

  if (experimentId === 'sun-mass-double') {
    const massMult = Math.max(0.2, paramValue);
    modifiedCentralMassKg = PHYSICS_CONSTANTS.SOLAR_MASS_KG * massMult;
    mu = PHYSICS_CONSTANTS.G * modifiedCentralMassKg;
    // Start at r0 with v0
    const eps = 0.5 * v0MS * v0MS - mu / r0M;
    const h = r0M * v0MS;
    if (eps >= 0) {
      boundOrbit = false;
      eMod = Math.sqrt(Math.max(1, 1 + (2 * eps * h * h) / (mu * mu)));
      aModAU = -mu / (2 * eps) / PHYSICS_CONSTANTS.AU_METERS;
    } else {
      aModAU = -mu / (2 * eps) / PHYSICS_CONSTANTS.AU_METERS;
      eMod = Math.sqrt(Math.max(0, 1 + (2 * eps * h * h) / (mu * mu)));
    }
    // If massMult > 1, r0 is apoapsis (slowest point) -> rotate orientation by PI so periapsis is opposite
    periapsisAtThetaZero = massMult <= 1.0;
    modSpeedAtStartMS = v0MS;
  } else if (experimentId === 'earth-velocity-boost') {
    const vMult = Math.max(0.4, paramValue);
    const vStart = v0MS * vMult;
    modSpeedAtStartMS = vStart;
    const eps = 0.5 * vStart * vStart - mu / r0M;
    const h = r0M * vStart;
    if (eps >= -1e2) {
      boundOrbit = false;
      eMod = Math.sqrt(Math.max(1.0, 1 + (2 * eps * h * h) / (mu * mu)));
      aModAU = (h * h) / (mu * PHYSICS_CONSTANTS.AU_METERS); // semi-latus rectum p for display
    } else {
      aModAU = -mu / (2 * eps) / PHYSICS_CONSTANTS.AU_METERS;
      eMod = Math.sqrt(Math.max(0, 1 + (2 * eps * h * h) / (mu * mu)));
    }
    periapsisAtThetaZero = vMult >= 1.0;
  } else if (experimentId === 'high-eccentricity') {
    aModAU = 1.0;
    eMod = Math.min(Math.max(paramValue, 0), 0.9);
    boundOrbit = true;
    const periM = aModAU * (1 - eMod) * PHYSICS_CONSTANTS.AU_METERS;
    modSpeedAtStartMS = computeVisVivaSpeed(
      periM,
      aModAU * PHYSICS_CONSTANTS.AU_METERS,
      modifiedCentralMassKg,
    );
  } else if (experimentId === 'double-distance') {
    aModAU = Math.max(0.35, paramValue);
    eMod = 0.017;
    boundOrbit = true;
    modSpeedAtStartMS = Math.sqrt(mu / (aModAU * PHYSICS_CONSTANTS.AU_METERS));
  } else if (experimentId === 'weak-gravity') {
    const gMult = Math.max(0.2, paramValue);
    modifiedG = PHYSICS_CONSTANTS.G * gMult;
    mu = modifiedG * PHYSICS_CONSTANTS.SOLAR_MASS_KG;
    const eps = 0.5 * v0MS * v0MS - mu / r0M;
    const h = r0M * v0MS;
    if (eps >= -1e2) {
      boundOrbit = false;
      eMod = Math.sqrt(Math.max(1.0, 1 + (2 * eps * h * h) / (mu * mu)));
      aModAU = (h * h) / (mu * PHYSICS_CONSTANTS.AU_METERS);
    } else {
      aModAU = -mu / (2 * eps) / PHYSICS_CONSTANTS.AU_METERS;
      eMod = Math.sqrt(Math.max(0, 1 + (2 * eps * h * h) / (mu * mu)));
    }
    periapsisAtThetaZero = gMult <= 1.0;
    modSpeedAtStartMS = v0MS;
  }

  const modifiedPeriodDays = boundOrbit
    ? (TWO_PI * Math.sqrt(Math.pow(aModAU * PHYSICS_CONSTANTS.AU_METERS, 3) / mu)) /
      PHYSICS_CONSTANTS.SECONDS_PER_DAY
    : Infinity;

  const originalOrbitPointsAU = sampleEllipseXZ(1.0, 0.017);
  let modifiedOrbitPointsAU: Array<[number, number]>;
  if (boundOrbit) {
    const rawPts = sampleEllipseXZ(aModAU, eMod);
    modifiedOrbitPointsAU = periapsisAtThetaZero
      ? rawPts
      : rawPts.map(([x, z]) => [-x, -z]);
  } else {
    modifiedOrbitPointsAU = sampleHyperbolaXZ(aModAU, eMod, 4.5);
  }

  const evaluateOriginalPositionAU = (days: number) => {
    const theta = (days / originalPeriodDays) * TWO_PI;
    const rAU = computeConicRadius(1.0, 0.017, theta);
    return {
      xAU: rAU * Math.cos(theta),
      zAU: rAU * Math.sin(theta),
      rAU,
      speedKmS: v0MS / 1000,
    };
  };

  const evaluateModifiedPositionAU = (days: number) => {
    if (!boundOrbit) {
      // Hyperbolic escape traversal over 500 days
      const tNorm = ((days % 450) + 450) % 450 / 450;
      const idx = Math.min(
        modifiedOrbitPointsAU.length - 1,
        Math.floor(tNorm * (modifiedOrbitPointsAU.length - 1)),
      );
      const [xAU, zAU] = modifiedOrbitPointsAU[idx] ?? [1, 0];
      const rAU = Math.hypot(xAU, zAU);
      const speedMS = Math.sqrt(
        Math.max(0, v0MS * v0MS * (experimentId === 'earth-velocity-boost' ? paramValue * paramValue : 1) + 2 * mu * (1 / (rAU * PHYSICS_CONSTANTS.AU_METERS) - 1 / r0M)),
      );
      return { xAU, zAU, rAU, speedKmS: speedMS / 1000 };
    }

    // Solve Kepler equation M = E - e sin E
    const M = ((days / modifiedPeriodDays) * TWO_PI) % TWO_PI;
    const normM = M < 0 ? M + TWO_PI : M;
    let E = normM;
    for (let i = 0; i < 16; i++) {
      E -= (E - eMod * Math.sin(E) - normM) / (1 - eMod * Math.cos(E));
    }
    const sinNu = (Math.sqrt(1 - eMod * eMod) * Math.sin(E)) / (1 - eMod * Math.cos(E));
    const cosNu = (Math.cos(E) - eMod) / (1 - eMod * Math.cos(E));
    const nu = Math.atan2(sinNu, cosNu);
    const rAU = aModAU * (1 - eMod * Math.cos(E));
    const sign = periapsisAtThetaZero ? 1 : -1;
    const rM = rAU * PHYSICS_CONSTANTS.AU_METERS;
    const aM = aModAU * PHYSICS_CONSTANTS.AU_METERS;
    const speedMS = Math.sqrt(Math.max(0, mu * (2 / rM - 1 / aM)));

    return {
      xAU: sign * rAU * Math.cos(nu),
      zAU: sign * rAU * Math.sin(nu),
      rAU,
      speedKmS: speedMS / 1000,
    };
  };

  return {
    originalSemiMajorAU: 1.0,
    originalEccentricity: 0.017,
    originalPeriodDays,
    originalSpeedKmS: v0MS / 1000,
    modifiedSemiMajorAU: aModAU,
    modifiedEccentricity: eMod,
    modifiedPeriodDays,
    modifiedSpeedKmS: modSpeedAtStartMS / 1000,
    modifiedCentralMassKg,
    modifiedG,
    boundOrbit,
    originalOrbitPointsAU,
    modifiedOrbitPointsAU,
    evaluateOriginalPositionAU,
    evaluateModifiedPositionAU,
  };
}
