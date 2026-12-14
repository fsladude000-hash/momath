import test from 'node:test';
import assert from 'node:assert/strict';
import { PHYSICS_CONSTANTS } from '../core/constants';
import {
  solveEccentricAnomaly,
  computeOrbitalPeriodSeconds,
  computeVisVivaSpeed,
  solveKeplerianState,
} from './kepler';
import { computeGravitationalForce } from './gravity';
import { computeAngularDiameter, computeStellarParallax } from './geometry';
import { evaluateLogarithmicSpiral, analyzeLogarithmicSpiral } from './spiral';

test('Kepler solver reproduces Earth 1-year period and ~29.78 km/s orbital speed', () => {
  const earth = solveKeplerianState({
    semiMajorAxisAU: 1.0,
    eccentricity: 0.0167,
    inclinationDeg: 0,
    ascendingNodeDeg: 0,
    argumentOfPerihelionDeg: 102.9,
    meanAnomalyEpochDeg: 100.5,
    simulationDays: 0,
  });

  const periodYears = earth.periodDays / PHYSICS_CONSTANTS.DAYS_PER_YEAR;
  assert.ok(Math.abs(periodYears - 1.0) < 0.002, `Expected ~1.0 yr, got ${periodYears}`);
  assert.ok(
    earth.speedKmS > 29.2 && earth.speedKmS < 30.4,
    `Expected Earth speed ~29.78 km/s, got ${earth.speedKmS}`,
  );
});

test('Kepler equation Newton-Raphson solver converges to high precision even at e = 0.85', () => {
  const e = 0.85;
  const M = 1.73;
  const E = solveEccentricAnomaly(M, e);
  const residual = Math.abs(E - e * Math.sin(E) - M);
  assert.ok(residual < 1e-11, `Expected residual < 1e-11, got ${residual}`);
});

test("Kepler's third law scales T ~ a^(3/2)", () => {
  const T1 = computeOrbitalPeriodSeconds(PHYSICS_CONSTANTS.AU_METERS, PHYSICS_CONSTANTS.SOLAR_MASS_KG);
  const T4 = computeOrbitalPeriodSeconds(4 * PHYSICS_CONSTANTS.AU_METERS, PHYSICS_CONSTANTS.SOLAR_MASS_KG);
  assert.ok(Math.abs(T4 / T1 - 8.0) < 1e-9);
});

test("Newton's inverse-square law scales as 1/r^2", () => {
  const f1 = computeGravitationalForce(
    PHYSICS_CONSTANTS.SOLAR_MASS_KG,
    PHYSICS_CONSTANTS.EARTH_MASS_KG,
    PHYSICS_CONSTANTS.AU_METERS,
  );
  const f2 = computeGravitationalForce(
    PHYSICS_CONSTANTS.SOLAR_MASS_KG,
    PHYSICS_CONSTANTS.EARTH_MASS_KG,
    2 * PHYSICS_CONSTANTS.AU_METERS,
  );
  assert.ok(Math.abs(f1.forceNewtons / f2.forceNewtons - 4.0) < 1e-9);
  // Sun-Earth gravitational force is ~3.54e22 N
  assert.ok(f1.forceNewtons > 3.5e22 && f1.forceNewtons < 3.6e22);
});

test('Vis-viva speed equals circular speed when r = a', () => {
  const a = 2 * PHYSICS_CONSTANTS.AU_METERS;
  const v = computeVisVivaSpeed(a, a, PHYSICS_CONSTANTS.SOLAR_MASS_KG);
  const expected = Math.sqrt((PHYSICS_CONSTANTS.G * PHYSICS_CONSTANTS.SOLAR_MASS_KG) / a);
  assert.ok(Math.abs(v - expected) < 1e-6);
});

test('Angular diameter of Sun and Moon from Earth are both ~0.52 deg', () => {
  const sun = computeAngularDiameter(PHYSICS_CONSTANTS.SUN_RADIUS_M, PHYSICS_CONSTANTS.AU_METERS);
  const moon = computeAngularDiameter(PHYSICS_CONSTANTS.MOON_RADIUS_M, PHYSICS_CONSTANTS.EARTH_MOON_DIST_M);
  assert.ok(sun.angularDiameterDeg > 0.52 && sun.angularDiameterDeg < 0.54);
  assert.ok(moon.angularDiameterDeg > 0.51 && moon.angularDiameterDeg < 0.53);
});

test('Stellar parallax at 3.26156 light years (~1 parsec) equals ~1 arcsecond', () => {
  const p = computeStellarParallax(3.261563777, 1.0);
  assert.ok(Math.abs(p.parallaxAngleArcsec - 1.0) < 1e-4);
});

test('Logarithmic spiral expands exponentially and preserves constant pitch angle', () => {
  const r0 = evaluateLogarithmicSpiral(2, 0.2, 0);
  const rPi = evaluateLogarithmicSpiral(2, 0.2, Math.PI);
  assert.equal(r0, 2);
  assert.ok(Math.abs(rPi - 2 * Math.exp(0.2 * Math.PI)) < 1e-9);
  const analysis = analyzeLogarithmicSpiral(2, 0.2);
  assert.ok(analysis.pitchAngleDeg > 11 && analysis.pitchAngleDeg < 12);
});
