export interface LogarithmicSpiralPoint {
  thetaRad: number;
  radius: number;
  x: number;
  z: number;
}

export interface SpiralAnalysis {
  pitchAngleDeg: number;
  radiusAtPi: number;
  radiusAt2Pi: number;
  growthFactorPerTurn: number;
}

/**
 * Logarithmic spiral equation: r(theta) = a * e^(b * theta)
 */
export function evaluateLogarithmicSpiral(a: number, b: number, thetaRad: number): number {
  const clampedB = Math.min(Math.max(b, 0.05), 0.65);
  const clampedA = Math.max(a, 0.1);
  return clampedA * Math.exp(clampedB * thetaRad);
}

/**
 * Computes geometric properties of the logarithmic spiral r = a * e^(b * theta):
 * Constant pitch angle psi = atan(1 / b) relative to radial vector (or tilt 90 - psi).
 */
export function analyzeLogarithmicSpiral(a: number, b: number): SpiralAnalysis {
  const clampedB = Math.min(Math.max(b, 0.05), 0.65);
  const pitchRad = Math.atan(clampedB);
  const pitchAngleDeg = (pitchRad * 180) / Math.PI;
  const radiusAtPi = evaluateLogarithmicSpiral(a, clampedB, Math.PI);
  const radiusAt2Pi = evaluateLogarithmicSpiral(a, clampedB, Math.PI * 2);
  const growthFactorPerTurn = Math.exp(clampedB * Math.PI * 2);

  return {
    pitchAngleDeg,
    radiusAtPi,
    radiusAt2Pi,
    growthFactorPerTurn,
  };
}

/**
 * Samples points along a single logarithmic spiral arm.
 */
export function sampleLogarithmicSpiralArm(
  a: number,
  b: number,
  armIndex: number,
  totalArms: number,
  maxThetaRad = Math.PI * 3.4,
  steps = 120,
): LogarithmicSpiralPoint[] {
  const armOffset = (armIndex / Math.max(totalArms, 1)) * Math.PI * 2;
  const points: LogarithmicSpiralPoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const thetaRad = (i / steps) * maxThetaRad;
    const radius = evaluateLogarithmicSpiral(a, b, thetaRad);
    const angle = thetaRad + armOffset;
    points.push({
      thetaRad,
      radius,
      x: radius * Math.cos(angle),
      z: radius * Math.sin(angle),
    });
  }
  return points;
}
