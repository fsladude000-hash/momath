import { PHYSICS_CONSTANTS } from '../core/constants';

export interface KeplerianOrbitalSolution {
  /** Mean anomaly M in radians [0, 2π) */
  meanAnomalyRad: number;
  /** Eccentric anomaly E in radians */
  eccentricAnomalyRad: number;
  /** True anomaly ν (theta) in radians */
  trueAnomalyRad: number;
  /** Orbital radius r in Astronomical Units (AU) */
  radiusAU: number;
  /** Orbital radius r in meters */
  radiusM: number;
  /** Instantaneous orbital speed v in m/s (vis-viva) */
  speedMS: number;
  /** Instantaneous orbital speed in km/s */
  speedKmS: number;
  /** Instantaneous gravitational acceleration magnitude in m/s^2 */
  accelerationMS2: number;
  /** Orbital period in seconds */
  periodSeconds: number;
  /** Orbital period in Earth days */
  periodDays: number;
  /** Periapsis distance in AU */
  periapsisAU: number;
  /** Apoapsis distance in AU */
  apoapsisAU: number;
  /** Heliocentric Cartesian coordinates in orbital plane (AU) */
  xPlaneAU: number;
  zPlaneAU: number;
  /** 3D position in AU after inclination, ascending node, argument of perihelion */
  xAU: number;
  yAU: number;
  zAU: number;
  /** Unit velocity direction vector in 3D space */
  vxDir: number;
  vyDir: number;
  vzDir: number;
}

const TWO_PI = Math.PI * 2;

export function normalizeRadians(angle: number): number {
  const mod = angle % TWO_PI;
  return mod < 0 ? mod + TWO_PI : mod;
}

/**
 * Solves Kepler's Equation: M = E - e * sin(E)
 * Uses Newton-Raphson iteration with Halley-like fallback for high eccentricity.
 */
export function solveEccentricAnomaly(meanAnomalyRad: number, eccentricity: number): number {
  const e = Math.min(Math.max(eccentricity, 0), 0.99);
  const M = normalizeRadians(meanAnomalyRad);

  if (e < 1e-8) return M;

  // Initial guess: better convergence for high eccentricities
  let E = e < 0.8 ? M : Math.PI;

  for (let iter = 0; iter < 30; iter++) {
    const f = E - e * Math.sin(E) - M;
    const fPrime = 1 - e * Math.cos(E);
    const delta = f / fPrime;
    E -= delta;
    if (Math.abs(delta) < 1e-12) {
      break;
    }
  }
  return E;
}

/**
 * Computes Keplerian orbital period T = 2π * sqrt(a^3 / GM) in seconds.
 */
export function computeOrbitalPeriodSeconds(semiMajorAxisM: number, centralMassKg: number): number {
  const a = Math.max(semiMajorAxisM, 1e3);
  const mu = PHYSICS_CONSTANTS.G * Math.max(centralMassKg, 1);
  return TWO_PI * Math.sqrt((a * a * a) / mu);
}

/**
 * Computes instantaneous orbital speed via vis-viva equation:
 * v = sqrt(GM * (2/r - 1/a))
 */
export function computeVisVivaSpeed(
  radiusM: number,
  semiMajorAxisM: number,
  centralMassKg: number,
): number {
  const mu = PHYSICS_CONSTANTS.G * Math.max(centralMassKg, 1);
  const term = 2 / Math.max(radiusM, 1) - 1 / Math.max(semiMajorAxisM, 1);
  return Math.sqrt(Math.max(0, mu * term));
}

/**
 * Computes circular orbital velocity v = sqrt(GM / r)
 */
export function computeCircularVelocity(radiusM: number, centralMassKg: number): number {
  const mu = PHYSICS_CONSTANTS.G * Math.max(centralMassKg, 1);
  return Math.sqrt(mu / Math.max(radiusM, 1));
}

/**
 * Computes elliptical radius from conic equation: r = a(1 - e^2) / (1 + e cos(theta))
 */
export function computeConicRadius(
  semiMajorAxis: number,
  eccentricity: number,
  trueAnomalyRad: number,
): number {
  const e = Math.min(Math.max(eccentricity, 0), 0.99);
  return (semiMajorAxis * (1 - e * e)) / (1 + e * Math.cos(trueAnomalyRad));
}

/**
 * Full 3D Keplerian state vector solver for any simulation time in days.
 */
export function solveKeplerianState(params: {
  semiMajorAxisAU: number;
  eccentricity: number;
  inclinationDeg: number;
  ascendingNodeDeg: number;
  argumentOfPerihelionDeg: number;
  meanAnomalyEpochDeg: number;
  simulationDays: number;
  centralMassKg?: number;
}): KeplerianOrbitalSolution {
  const aAU = Math.max(params.semiMajorAxisAU, 0.01);
  const e = Math.min(Math.max(params.eccentricity, 0), 0.96);
  const centralMassKg = params.centralMassKg ?? PHYSICS_CONSTANTS.SOLAR_MASS_KG;

  const aMeters = aAU * PHYSICS_CONSTANTS.AU_METERS;
  const periodSeconds = computeOrbitalPeriodSeconds(aMeters, centralMassKg);
  const periodDays = periodSeconds / PHYSICS_CONSTANTS.SECONDS_PER_DAY;

  const degToRad = Math.PI / 180;
  const n = TWO_PI / periodDays; // mean motion rad/day
  const meanAnomalyRad = normalizeRadians(
    params.meanAnomalyEpochDeg * degToRad + n * params.simulationDays,
  );

  const E = solveEccentricAnomaly(meanAnomalyRad, e);

  // True anomaly from eccentric anomaly
  const sinNu = (Math.sqrt(1 - e * e) * Math.sin(E)) / (1 - e * Math.cos(E));
  const cosNu = (Math.cos(E) - e) / (1 - e * Math.cos(E));
  const trueAnomalyRad = normalizeRadians(Math.atan2(sinNu, cosNu));

  const radiusAU = aAU * (1 - e * Math.cos(E));
  const radiusM = radiusAU * PHYSICS_CONSTANTS.AU_METERS;

  const speedMS = computeVisVivaSpeed(radiusM, aMeters, centralMassKg);
  const speedKmS = speedMS / 1000;
  const accelerationMS2 =
    (PHYSICS_CONSTANTS.G * centralMassKg) / (radiusM * radiusM);

  // Orbital plane coordinates (focus at origin)
  const xPlaneAU = radiusAU * Math.cos(trueAnomalyRad);
  const zPlaneAU = radiusAU * Math.sin(trueAnomalyRad);

  // Tangent velocity direction in orbital plane:
  // dr/dnu = r * e * sin(nu) / (1 + e cos(nu)), velocity along (-sin E, sqrt(1-e^2) cos E)
  const vxPlane = -Math.sin(E);
  const vzPlane = Math.sqrt(1 - e * e) * Math.cos(E);

  // Rotate from perifocal frame to ecliptic 3D frame (Y-up in Three.js)
  const inc = params.inclinationDeg * degToRad;
  const omega = params.argumentOfPerihelionDeg * degToRad;
  const Omega = params.ascendingNodeDeg * degToRad;

  const rotateTo3D = (xp: number, zp: number): [number, number, number] => {
    // 1. Rotate by argument of perihelion in orbital XZ plane
    const cosW = Math.cos(omega);
    const sinW = Math.sin(omega);
    const x1 = xp * cosW - zp * sinW;
    const z1 = xp * sinW + zp * cosW;

    // 2. Tilt by inclination around X axis (so Y is out-of-plane height)
    const cosI = Math.cos(inc);
    const sinI = Math.sin(inc);
    const x2 = x1;
    const y2 = z1 * sinI;
    const z2 = z1 * cosI;

    // 3. Rotate by longitude of ascending node around Y axis
    const cosO = Math.cos(Omega);
    const sinO = Math.sin(Omega);
    const x3 = x2 * cosO - z2 * sinO;
    const y3 = y2;
    const z3 = x2 * sinO + z2 * cosO;

    return [x3, y3, z3];
  };

  const [xAU, yAU, zAU] = rotateTo3D(xPlaneAU, zPlaneAU);
  const [vxRaw, vyRaw, vzRaw] = rotateTo3D(vxPlane, vzPlane);
  const vLen = Math.hypot(vxRaw, vyRaw, vzRaw) || 1;

  return {
    meanAnomalyRad,
    eccentricAnomalyRad: E,
    trueAnomalyRad,
    radiusAU,
    radiusM,
    speedMS,
    speedKmS,
    accelerationMS2,
    periodSeconds,
    periodDays,
    periapsisAU: aAU * (1 - e),
    apoapsisAU: aAU * (1 + e),
    xPlaneAU,
    zPlaneAU,
    xAU,
    yAU,
    zAU,
    vxDir: vxRaw / vLen,
    vyDir: vyRaw / vLen,
    vzDir: vzRaw / vLen,
  };
}

/**
 * Samples N points along a Keplerian orbit in 3D AU coordinates for trajectory rendering.
 */
export function sampleOrbitPointsAU(
  params: {
    semiMajorAxisAU: number;
    eccentricity: number;
    inclinationDeg: number;
    ascendingNodeDeg: number;
    argumentOfPerihelionDeg: number;
  },
  segments = 192,
): Array<[number, number, number]> {
  const aAU = Math.max(params.semiMajorAxisAU, 0.01);
  const e = Math.min(Math.max(params.eccentricity, 0), 0.96);
  const degToRad = Math.PI / 180;
  const inc = params.inclinationDeg * degToRad;
  const omega = params.argumentOfPerihelionDeg * degToRad;
  const Omega = params.ascendingNodeDeg * degToRad;

  const cosW = Math.cos(omega);
  const sinW = Math.sin(omega);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  const cosO = Math.cos(Omega);
  const sinO = Math.sin(Omega);

  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const nu = (i / segments) * TWO_PI;
    const r = computeConicRadius(aAU, e, nu);
    const xp = r * Math.cos(nu);
    const zp = r * Math.sin(nu);

    const x1 = xp * cosW - zp * sinW;
    const z1 = xp * sinW + zp * cosW;
    const y2 = z1 * sinI;
    const z2 = z1 * cosI;
    const x3 = x1 * cosO - z2 * sinO;
    const z3 = x1 * sinO + z2 * cosO;
    pts.push([x3, y2, z3]);
  }
  return pts;
}
