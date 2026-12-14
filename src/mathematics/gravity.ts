import { PHYSICS_CONSTANTS } from '../core/constants';

export interface GravityCalculationResult {
  forceNewtons: number;
  accelOn1MS2: number;
  accelOn2MS2: number;
  escapeVelocityFrom1MS: number;
  gravitationalPotentialEnergyJ: number;
}

/**
 * Computes Newton's Universal Law of Gravitation:
 * F = G * (m1 * m2) / r^2
 */
export function computeGravitationalForce(
  mass1Kg: number,
  mass2Kg: number,
  distanceM: number,
  gConstant = PHYSICS_CONSTANTS.G,
): GravityCalculationResult {
  const m1 = Math.max(mass1Kg, 1);
  const m2 = Math.max(mass2Kg, 1);
  const r = Math.max(distanceM, 1e3);

  const forceNewtons = (gConstant * m1 * m2) / (r * r);
  const accelOn1MS2 = forceNewtons / m1;
  const accelOn2MS2 = forceNewtons / m2;
  const escapeVelocityFrom1MS = Math.sqrt((2 * gConstant * m1) / r);
  const gravitationalPotentialEnergyJ = -(gConstant * m1 * m2) / r;

  return {
    forceNewtons,
    accelOn1MS2,
    accelOn2MS2,
    escapeVelocityFrom1MS,
    gravitationalPotentialEnergyJ,
  };
}

export interface ForceDistanceSample {
  distanceFactor: number;
  distanceM: number;
  forceNewtons: number;
}

/**
 * Generates samples along the inverse-square curve from 0.4r to 2.5r for scientific graphing.
 */
export function sampleInverseSquareCurve(
  mass1Kg: number,
  mass2Kg: number,
  referenceDistanceM: number,
  steps = 40,
): ForceDistanceSample[] {
  const samples: ForceDistanceSample[] = [];
  const minFactor = 0.4;
  const maxFactor = 2.5;
  for (let i = 0; i <= steps; i++) {
    const factor = minFactor + (i / steps) * (maxFactor - minFactor);
    const r = referenceDistanceM * factor;
    const { forceNewtons } = computeGravitationalForce(mass1Kg, mass2Kg, r);
    samples.push({
      distanceFactor: factor,
      distanceM: r,
      forceNewtons,
    });
  }
  return samples;
}
