import { PHYSICS_CONSTANTS } from '../core/constants';

export interface AngularMeasurementResult {
  /** Angular diameter in radians */
  angularDiameterRad: number;
  /** Angular diameter in degrees */
  angularDiameterDeg: number;
  /** Angular diameter in arcminutes */
  angularDiameterArcmin: number;
}

export interface EclipseGeometryResult {
  sunAngularDiameterDeg: number;
  moonAngularDiameterDeg: number;
  apparentRatioMoonToSun: number;
  lunarVerticalOffsetKm: number;
  earthShadowRadiusAtMoonKm: number;
  eclipseStatus: 'Total / Central Alignment' | 'Partial Alignment' | 'No Eclipse (Inclined Miss)';
  umbraLengthKm: number;
}

export interface ParallaxResult {
  parallaxAngleArcsec: number;
  distanceParsecs: number;
  distanceLightYears: number;
  distanceMeters: number;
  baselineAU: number;
}

/**
 * Computes angular diameter theta = 2 * atan(R / d)
 */
export function computeAngularDiameter(radiusM: number, distanceM: number): AngularMeasurementResult {
  const r = Math.max(radiusM, 1);
  const d = Math.max(distanceM, r * 1.001);
  const angularDiameterRad = 2 * Math.atan(r / d);
  const angularDiameterDeg = (angularDiameterRad * 180) / Math.PI;
  const angularDiameterArcmin = angularDiameterDeg * 60;
  return {
    angularDiameterRad,
    angularDiameterDeg,
    angularDiameterArcmin,
  };
}

/**
 * Computes Earth-Moon-Sun alignment & shadow cone geometry for eclipses.
 */
export function computeEclipseGeometry(params: {
  mode: 'solar-eclipse' | 'lunar-eclipse' | 'parallax';
  lunarOrbitAngleDeg: number;
  orbitalInclinationDeg: number;
}): EclipseGeometryResult {
  const sunAng = computeAngularDiameter(
    PHYSICS_CONSTANTS.SUN_RADIUS_M,
    PHYSICS_CONSTANTS.AU_METERS,
  );
  const moonAng = computeAngularDiameter(
    PHYSICS_CONSTANTS.MOON_RADIUS_M,
    PHYSICS_CONSTANTS.EARTH_MOON_DIST_M,
  );

  // Umbra cone length behind Earth: L = R_earth * D_sun / (R_sun - R_earth)
  const umbraLengthM =
    (PHYSICS_CONSTANTS.EARTH_RADIUS_M * PHYSICS_CONSTANTS.AU_METERS) /
    (PHYSICS_CONSTANTS.SUN_RADIUS_M - PHYSICS_CONSTANTS.EARTH_RADIUS_M);

  const earthShadowRadiusAtMoonM =
    PHYSICS_CONSTANTS.EARTH_RADIUS_M *
    Math.max(0, 1 - PHYSICS_CONSTANTS.EARTH_MOON_DIST_M / umbraLengthM);

  const targetAngle = params.mode === 'lunar-eclipse' ? 180 : 0;
  let angleDiff = Math.abs(((params.lunarOrbitAngleDeg - targetAngle + 540) % 360) - 180);
  const rad = (Math.PI / 180) * params.orbitalInclinationDeg;
  const dKm = PHYSICS_CONSTANTS.EARTH_MOON_DIST_M / 1000;

  // Vertical displacement of Moon relative to ecliptic plane at current phase
  const phaseSin = Math.sin((params.lunarOrbitAngleDeg * Math.PI) / 180);
  // At node crossing vs peak inclination
  const lunarVerticalOffsetKm = Math.abs(dKm * Math.sin(rad) * Math.cos((angleDiff * Math.PI) / 180));

  const combinedRadiusKm =
    params.mode === 'lunar-eclipse'
      ? earthShadowRadiusAtMoonM / 1000 + PHYSICS_CONSTANTS.MOON_RADIUS_M / 1000
      : PHYSICS_CONSTANTS.EARTH_RADIUS_M / 1000 + PHYSICS_CONSTANTS.MOON_RADIUS_M / 1000;

  // Lateral offset along orbit
  const lateralOffsetKm = dKm * Math.sin((Math.min(angleDiff, 90) * Math.PI) / 180);
  const totalMissDistanceKm = Math.hypot(lateralOffsetKm, lunarVerticalOffsetKm);

  let eclipseStatus: EclipseGeometryResult['eclipseStatus'] = 'No Eclipse (Inclined Miss)';
  if (angleDiff < 12) {
    if (totalMissDistanceKm < combinedRadiusKm * 0.48) {
      eclipseStatus = 'Total / Central Alignment';
    } else if (totalMissDistanceKm < combinedRadiusKm) {
      eclipseStatus = 'Partial Alignment';
    }
  }

  return {
    sunAngularDiameterDeg: sunAng.angularDiameterDeg,
    moonAngularDiameterDeg: moonAng.angularDiameterDeg,
    apparentRatioMoonToSun: moonAng.angularDiameterDeg / sunAng.angularDiameterDeg,
    lunarVerticalOffsetKm: Math.abs(dKm * Math.sin(rad) * (Math.abs(phaseSin) < 0.25 ? 1 : Math.abs(phaseSin))),
    earthShadowRadiusAtMoonKm: earthShadowRadiusAtMoonM / 1000,
    eclipseStatus,
    umbraLengthKm: umbraLengthM / 1000,
  };
}

/**
 * Computes stellar parallax angle p (arcseconds) for a given distance in light-years and baseline in AU.
 * d(pc) = baseline(AU) / p(arcsec)  =>  p = baseline(AU) / d(pc)
 */
export function computeStellarParallax(
  distanceLightYears: number,
  baselineAU = 1.0,
): ParallaxResult {
  const dLy = Math.max(distanceLightYears, 0.5);
  const bAU = Math.max(baselineAU, 0.1);
  const lyPerParsec = PHYSICS_CONSTANTS.PARSEC_METERS / PHYSICS_CONSTANTS.LIGHT_YEAR_METERS; // ~3.26156
  const distanceParsecs = dLy / lyPerParsec;
  const parallaxAngleArcsec = bAU / distanceParsecs;

  return {
    parallaxAngleArcsec,
    distanceParsecs,
    distanceLightYears: dLy,
    distanceMeters: dLy * PHYSICS_CONSTANTS.LIGHT_YEAR_METERS,
    baselineAU: bAU,
  };
}
