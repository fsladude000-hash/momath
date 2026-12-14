import { PHYSICS_CONSTANTS, formatScientific } from '../core/constants';
import type {
  CelestialBodyData,
  GalaxyLabParams,
  GeometryLabParams,
  GravityLabParams,
  MathDerivation,
  OrbitalLabParams,
  WhatIfExperimentDefinition,
} from '../core/types';
import { computeEclipseGeometry, computeStellarParallax } from './geometry';
import { computeGravitationalForce } from './gravity';
import {
  KeplerianOrbitalSolution,
  computeCircularVelocity,
  computeConicRadius,
  computeOrbitalPeriodSeconds,
  computeVisVivaSpeed,
} from './kepler';
import { analyzeLogarithmicSpiral } from './spiral';

export function buildPlanetDerivation(
  body: CelestialBodyData,
  solution: KeplerianOrbitalSolution | null,
): MathDerivation {
  if (body.id === 'sun' || !solution) {
    const surfaceEscapeMS = Math.sqrt(
      (2 * PHYSICS_CONSTANTS.G * body.massKg) / (body.meanRadiusKm * 1000),
    );
    return {
      title: 'Solar Gravitational Parameter & Escape Velocity',
      equationLatexLike: 'v_e = √(2 · G · M_☉ / R_☉)',
      variables: [
        {
          symbol: 'G',
          name: 'Gravitational Constant',
          valueWithUnit: '6.674 × 10^-11 m³ kg⁻¹ s⁻²',
          description: 'Universal Newtonian proportionality constant',
        },
        {
          symbol: 'M_☉',
          name: 'Solar Mass',
          valueWithUnit: `${formatScientific(body.massKg)} kg`,
          description: '99.86% of total Solar System mass',
        },
        {
          symbol: 'R_☉',
          name: 'Solar Radius',
          valueWithUnit: `${formatScientific(body.meanRadiusKm * 1000)} m`,
          description: 'Photospheric volumetric mean radius',
        },
      ],
      inputsSummary: [
        `GM_☉ = ${formatScientific(PHYSICS_CONSTANTS.G * body.massKg)} m³ s⁻²`,
        `R_☉ = ${body.meanRadiusKm.toLocaleString()} km`,
      ],
      steps: [
        `2 · G · M_☉ = 2 × 6.6743×10^-11 × ${formatScientific(body.massKg)} = ${formatScientific(2 * PHYSICS_CONSTANTS.G * body.massKg)} m³/s²`,
        `Divide by R_☉ = ${formatScientific(body.meanRadiusKm * 1000)} m → ${formatScientific((2 * PHYSICS_CONSTANTS.G * body.massKg) / (body.meanRadiusKm * 1000))} m²/s²`,
        `Take square root → ${(surfaceEscapeMS / 1000).toFixed(2)} km/s`,
      ],
      finalAnswer: `v_e = ${(surfaceEscapeMS / 1000).toFixed(2)} km/s`,
      interpretation:
        'Because the Sun concentrates 99.86% of the Solar System’s mass, its gravitational parameter μ = GM_☉ governs the Keplerian period and velocity of every planet.',
    };
  }

  const aMeters = body.semiMajorAxisAU * PHYSICS_CONSTANTS.AU_METERS;
  const trueAnomalyDeg = ((solution.trueAnomalyRad * 180) / Math.PI).toFixed(1);
  const periodYears = solution.periodDays / PHYSICS_CONSTANTS.DAYS_PER_YEAR;

  return {
    title: `${body.name} — Vis-Viva Velocity & Kepler's Third Law`,
    equationLatexLike: 'v = √(G M_☉ · (2/r − 1/a))   |   T² = 4π²a³ / (G M_☉)',
    variables: [
      {
        symbol: 'a',
        name: 'Semi-Major Axis',
        valueWithUnit: `${body.semiMajorAxisAU.toFixed(4)} AU (${formatScientific(aMeters)} m)`,
        description: 'Half of the ellipse’s longest diameter',
      },
      {
        symbol: 'r',
        name: 'Instantaneous Radius',
        valueWithUnit: `${solution.radiusAU.toFixed(4)} AU (${formatScientific(solution.radiusM)} m)`,
        description: `Current heliocentric distance at true anomaly ν = ${trueAnomalyDeg}°`,
      },
      {
        symbol: 'e',
        name: 'Orbital Eccentricity',
        valueWithUnit: body.eccentricity.toFixed(4),
        description: 'Elliptical elongation (0 = perfect circle)',
      },
    ],
    inputsSummary: [
      `μ = GM_☉ = 1.3271 × 10^20 m³ s⁻²`,
      `r = ${solution.radiusAU.toFixed(4)} AU,  a = ${body.semiMajorAxisAU.toFixed(4)} AU`,
    ],
    steps: [
      `Kepler Eq: M = E − ${body.eccentricity.toFixed(4)} sin(E) → ν = ${trueAnomalyDeg}°`,
      `Conic radius: r = a(1 − e²)/(1 + e cos ν) = ${solution.radiusAU.toFixed(4)} AU`,
      `Vis-viva: 2/r − 1/a = ${formatScientific(2 / solution.radiusM - 1 / aMeters)} m⁻¹`,
      `v = √(μ · (2/r − 1/a)) = ${solution.speedKmS.toFixed(2)} km/s`,
      `Period: T = 2π√(a³/μ) = ${solution.periodDays.toFixed(1)} days (${periodYears.toFixed(2)} yr)`,
    ],
    finalAnswer: `v = ${solution.speedKmS.toFixed(2)} km/s  ·  T = ${periodYears.toFixed(2)} Earth yr`,
    interpretation:
      body.eccentricity > 0.05
        ? `${body.name}'s noticeable eccentricity (e = ${body.eccentricity.toFixed(3)}) causes orbital speed to surge near perihelion (${solution.periapsisAU.toFixed(3)} AU) and slow near aphelion (${solution.apoapsisAU.toFixed(3)} AU), conserving angular momentum.`
        : `With low eccentricity (e = ${body.eccentricity.toFixed(4)}), ${body.name}'s orbit is nearly circular, keeping its orbital velocity closely aligned with v ≈ √(GM/r).`,
  };
}

export function buildGravityLabDerivation(params: GravityLabParams): MathDerivation {
  const result = computeGravitationalForce(params.mass1Kg, params.mass2Kg, params.distanceM);

  return {
    title: "Newton's Universal Law of Gravitation",
    equationLatexLike: 'F = G · (m₁ · m₂) / r²',
    variables: [
      {
        symbol: 'G',
        name: 'Gravitational Constant',
        valueWithUnit: '6.6743 × 10^-11 m³ kg⁻¹ s⁻²',
        description: 'Universal proportionality constant',
      },
      {
        symbol: 'm₁',
        name: 'Primary Mass',
        valueWithUnit: `${formatScientific(params.mass1Kg)} kg`,
        description: 'Mass of body 1',
      },
      {
        symbol: 'm₂',
        name: 'Secondary Mass',
        valueWithUnit: `${formatScientific(params.mass2Kg)} kg`,
        description: 'Mass of body 2',
      },
      {
        symbol: 'r',
        name: 'Center-to-Center Distance',
        valueWithUnit: `${formatScientific(params.distanceM)} m`,
        description: 'Euclidean separation between centers of mass',
      },
    ],
    inputsSummary: [
      `m₁ × m₂ = ${formatScientific(params.mass1Kg * params.mass2Kg)} kg²`,
      `r² = ${formatScientific(params.distanceM * params.distanceM)} m²`,
    ],
    steps: [
      `Numerator: G · m₁ · m₂ = 6.6743×10^-11 × ${formatScientific(params.mass1Kg * params.mass2Kg)} = ${formatScientific(PHYSICS_CONSTANTS.G * params.mass1Kg * params.mass2Kg)}`,
      `Denominator: r² = (${formatScientific(params.distanceM)})² = ${formatScientific(params.distanceM * params.distanceM)} m²`,
      `Force: F = ${formatScientific(result.forceNewtons)} N`,
      `Accelerations: a₁ = F/m₁ = ${formatScientific(result.accelOn1MS2)} m/s²,  a₂ = F/m₂ = ${formatScientific(result.accelOn2MS2)} m/s²`,
    ],
    finalAnswer: `F = ${formatScientific(result.forceNewtons)} N`,
    interpretation:
      'Because gravity obeys an inverse-square law (1/r²), doubling the distance reduces gravitational attraction to one-fourth (25%), while halving the distance quadruples the force (400%).',
  };
}

export function buildOrbitalLabDerivation(
  params: OrbitalLabParams,
  currentThetaRad: number,
): MathDerivation {
  const centralMassKg = params.centralMassSolar * PHYSICS_CONSTANTS.SOLAR_MASS_KG;
  const aM = params.semiMajorAxisAU * PHYSICS_CONSTANTS.AU_METERS;
  const rAU = computeConicRadius(params.semiMajorAxisAU, params.eccentricity, currentThetaRad);
  const rM = rAU * PHYSICS_CONSTANTS.AU_METERS;
  const periodDays = computeOrbitalPeriodSeconds(aM, centralMassKg) / PHYSICS_CONSTANTS.SECONDS_PER_DAY;
  const circularV = computeCircularVelocity(aM, centralMassKg) / 1000;
  const actualV = (computeVisVivaSpeed(rM, aM, centralMassKg) * params.velocityMultiplier) / 1000;
  const periAU = params.semiMajorAxisAU * (1 - params.eccentricity);
  const apoAU = params.semiMajorAxisAU * (1 + params.eccentricity);

  return {
    title: 'Keplerian Conic & Orbital Dynamics',
    equationLatexLike: 'r(θ) = a(1 − e²) / (1 + e cos θ)   |   T² = 4π²a³ / GM',
    variables: [
      {
        symbol: 'M',
        name: 'Central Mass',
        valueWithUnit: `${params.centralMassSolar.toFixed(2)} M_☉`,
        description: 'Attractor mass at focus F₁',
      },
      {
        symbol: 'a',
        name: 'Semi-Major Axis',
        valueWithUnit: `${params.semiMajorAxisAU.toFixed(2)} AU`,
        description: 'Mean orbital radius',
      },
      {
        symbol: 'e',
        name: 'Eccentricity',
        valueWithUnit: params.eccentricity.toFixed(3),
        description: 'Shape factor (0 = circle, 0<e<1 = ellipse)',
      },
    ],
    inputsSummary: [
      `Periapsis r_p = a(1−e) = ${periAU.toFixed(3)} AU`,
      `Apoapsis r_a = a(1+e) = ${apoAU.toFixed(3)} AU`,
    ],
    steps: [
      `Conic radius at θ = ${((currentThetaRad * 180) / Math.PI).toFixed(0)}°: r = ${rAU.toFixed(3)} AU`,
      `Circular baseline v_c = √(GM/a) = ${circularV.toFixed(2)} km/s`,
      `Instantaneous vis-viva speed v = ${actualV.toFixed(2)} km/s`,
      `Kepler III period: T = 2π√(a³/GM) = ${(periodDays / 365.25).toFixed(2)} yr (${periodDays.toFixed(0)} d)`,
    ],
    finalAnswer: `v = ${actualV.toFixed(2)} km/s  ·  T = ${(periodDays / 365.25).toFixed(2)} yr`,
    interpretation:
      params.eccentricity < 0.03
        ? 'With e ≈ 0, radial distance r remains constant, velocity stays perpendicular to radius, and centripetal acceleration equals GM/r² everywhere.'
        : `Elliptical motion creates a velocity differential: the satellite accelerates toward periapsis (${periAU.toFixed(2)} AU) and decelerates toward apoapsis (${apoAU.toFixed(2)} AU) so equal areas are swept in equal times.`,
  };
}

export function buildGeometryLabDerivation(params: GeometryLabParams): MathDerivation {
  if (params.mode === 'parallax') {
    const p = computeStellarParallax(params.starDistanceLy, params.parallaxBaselineAU);
    return {
      title: 'Trigonometric Stellar Parallax',
      equationLatexLike: 'd(pc) = b(AU) / p(arcsec)   |   tan(p) = b / d',
      variables: [
        {
          symbol: 'b',
          name: 'Orbital Baseline',
          valueWithUnit: `${params.parallaxBaselineAU.toFixed(2)} AU`,
          description: 'Radius of observer baseline (Earth orbit = 1 AU)',
        },
        {
          symbol: 'd',
          name: 'Star Distance',
          valueWithUnit: `${params.starDistanceLy.toFixed(1)} ly (${p.distanceParsecs.toFixed(2)} pc)`,
          description: 'Distance to target star',
        },
        {
          symbol: 'p',
          name: 'Parallax Angle',
          valueWithUnit: `${p.parallaxAngleArcsec.toFixed(4)}″`,
          description: 'Half-angle of apparent annual shift',
        },
      ],
      inputsSummary: [
        `1 parsec = 3.2616 light-years`,
        `d = ${params.starDistanceLy.toFixed(1)} / 3.2616 = ${p.distanceParsecs.toFixed(3)} pc`,
      ],
      steps: [
        `Convert light-years to parsecs: d_pc = ${params.starDistanceLy.toFixed(1)} ÷ 3.2616 = ${p.distanceParsecs.toFixed(3)} pc`,
        `Apply small-angle parallax law: p = b / d_pc = ${params.parallaxBaselineAU.toFixed(2)} / ${p.distanceParsecs.toFixed(3)}`,
        `Parallax shift p = ${p.parallaxAngleArcsec.toFixed(4)} arcseconds`,
      ],
      finalAnswer: `p = ${p.parallaxAngleArcsec.toFixed(4)}″  (${p.distanceParsecs.toFixed(2)} pc)`,
      interpretation:
        'Astronomers measure cosmic distances by forming a gigantic right triangle across Earth’s orbit: the farther a star sits, the smaller its annual parallax angle p.',
    };
  }

  const eclipse = computeEclipseGeometry(params);
  return {
    title:
      params.mode === 'solar-eclipse'
        ? 'Solar Eclipse Angular Coincidence & Umbra Geometry'
        : 'Lunar Eclipse Shadow Cone & Inclination Geometry',
    equationLatexLike: 'θ = 2 · arctan(R / d)   |   L_umbra = R_⊕ · D_☉ / (R_☉ − R_⊕)',
    variables: [
      {
        symbol: 'θ_☉',
        name: 'Sun Angular Diameter',
        valueWithUnit: `${eclipse.sunAngularDiameterDeg.toFixed(3)}°`,
        description: 'Apparent angular width of solar photosphere from Earth',
      },
      {
        symbol: 'θ_☾',
        name: 'Moon Angular Diameter',
        valueWithUnit: `${eclipse.moonAngularDiameterDeg.toFixed(3)}°`,
        description: 'Apparent angular width of Moon from Earth',
      },
      {
        symbol: 'i',
        name: 'Lunar Orbital Inclination',
        valueWithUnit: `${params.orbitalInclinationDeg.toFixed(2)}°`,
        description: 'Tilt relative to the ecliptic plane (real Moon ≈ 5.14°)',
      },
    ],
    inputsSummary: [
      `Lunar phase angle = ${params.lunarOrbitAngleDeg.toFixed(0)}°`,
      `Alignment status: ${eclipse.eclipseStatus}`,
    ],
    steps: [
      `Sun angular width: 2 arctan(696,340 / 149,597,871) = ${eclipse.sunAngularDiameterDeg.toFixed(3)}° (31.9′)`,
      `Moon angular width: 2 arctan(1,737.4 / 384,400) = ${eclipse.moonAngularDiameterDeg.toFixed(3)}° (31.1′)`,
      `Apparent size ratio θ_☾ / θ_☉ = ${eclipse.apparentRatioMoonToSun.toFixed(3)} (near-exact match!)`,
      `Earth umbra cone length: L ≈ ${(eclipse.umbraLengthKm / 1e6).toFixed(3)} million km`,
    ],
    finalAnswer: `${eclipse.eclipseStatus}  ·  Ratio = ${eclipse.apparentRatioMoonToSun.toFixed(3)}`,
    interpretation:
      'Although the Sun is 400× wider than the Moon, it is also ~390× farther away—producing nearly identical ~0.52° angular diameters. Eclipses only occur when syzygy coincides with the lunar nodes due to the 5.14° orbital inclination.',
  };
}

export function buildGalaxyDerivation(params: GalaxyLabParams): MathDerivation {
  const analysis = analyzeLogarithmicSpiral(params.scaleA, params.spiralTightnessB);
  return {
    title: 'Logarithmic Spiral Galaxy Geometry',
    equationLatexLike: 'r(θ) = a · e^(b · θ)   |   ψ = arctan(b)',
    variables: [
      {
        symbol: 'a',
        name: 'Core Scale Radius',
        valueWithUnit: `${params.scaleA.toFixed(2)} kpc`,
        description: 'Initial radius where arm emerges from galactic bulge',
      },
      {
        symbol: 'b',
        name: 'Spiral Growth Rate',
        valueWithUnit: params.spiralTightnessB.toFixed(3),
        description: 'Controls arm winding tightness',
      },
      {
        symbol: 'N',
        name: 'Spiral Arms',
        valueWithUnit: `${params.armCount} arms`,
        description: 'Symmetry offset Δθ = 2π / N',
      },
    ],
    inputsSummary: [
      `Pitch angle ψ = arctan(${params.spiralTightnessB.toFixed(3)}) = ${analysis.pitchAngleDeg.toFixed(1)}°`,
      `Growth per 2π turn = e^(2πb) = ${analysis.growthFactorPerTurn.toFixed(2)}×`,
    ],
    steps: [
      `At θ = π rad: r(π) = ${params.scaleA.toFixed(2)} · e^(${params.spiralTightnessB.toFixed(2)}π) = ${analysis.radiusAtPi.toFixed(2)} kpc`,
      `At θ = 2π rad: r(2π) = ${params.scaleA.toFixed(2)} · e^(${(2 * params.spiralTightnessB).toFixed(2)}π) = ${analysis.radiusAt2Pi.toFixed(2)} kpc`,
      `Self-similar pitch angle: ψ = arctan(b) = ${analysis.pitchAngleDeg.toFixed(1)}° everywhere along arm`,
    ],
    finalAnswer: `ψ = ${analysis.pitchAngleDeg.toFixed(1)}°  ·  Turn Expansion = ${analysis.growthFactorPerTurn.toFixed(2)}×`,
    interpretation:
      'Logarithmic spirals maintain a constant tangent pitch angle at every radius. Real galaxies only approximate this pattern: density waves, central bars, tidal interactions, and dark-matter-driven flat rotation curves cause arms to branch and wind dynamically.',
  };
}

export function buildWhatIfDerivation(
  def: WhatIfExperimentDefinition,
  paramValue: number,
  metrics: {
    originalPeriodDays: number;
    modifiedPeriodDays: number;
    originalSpeedKmS: number;
    modifiedSpeedKmS: number;
    modifiedEccentricity: number;
    modifiedSemiMajorAU: number;
    boundOrbit: boolean;
  },
): MathDerivation {
  const periodRatio = metrics.modifiedPeriodDays / metrics.originalPeriodDays;
  const speedRatio = metrics.modifiedSpeedKmS / metrics.originalSpeedKmS;

  return {
    title: `${def.code}: ${def.title}`,
    equationLatexLike:
      def.id === 'weak-gravity' || def.id === 'sun-mass-double'
        ? 'T = 2π √(a³ / (G · M))   |   v = √(G · M · (2/r − 1/a))'
        : 'ε = v²/2 − μ/r = −μ/(2a)   |   e = √(1 + 2εh²/μ²)',
    variables: [
      {
        symbol: def.id === 'sun-mass-double' ? 'M/M_☉' : def.id === 'weak-gravity' ? 'G/G₀' : 'p',
        name: def.parameterLabel,
        valueWithUnit: `${paramValue.toFixed(2)} ${def.parameterUnit}`,
        description: `Baseline = ${def.originalValue} ${def.parameterUnit}`,
      },
      {
        symbol: 'a′',
        name: 'Modified Semi-Major Axis',
        valueWithUnit: metrics.boundOrbit ? `${metrics.modifiedSemiMajorAU.toFixed(3)} AU` : 'Unbound (Hyperbolic)',
        description: 'New mean orbital distance',
      },
      {
        symbol: 'e′',
        name: 'Modified Eccentricity',
        valueWithUnit: metrics.modifiedEccentricity.toFixed(3),
        description: metrics.boundOrbit ? 'Bound elliptical trajectory' : 'e ≥ 1 escape trajectory',
      },
    ],
    inputsSummary: [
      `Original: T₀ = ${metrics.originalPeriodDays.toFixed(1)} d, v₀ = ${metrics.originalSpeedKmS.toFixed(2)} km/s`,
      `Modified: T′ = ${metrics.boundOrbit ? `${metrics.modifiedPeriodDays.toFixed(1)} d` : '∞ (Escape)'}, v′ = ${metrics.modifiedSpeedKmS.toFixed(2)} km/s`,
    ],
    steps: [
      `Parameter shift: ${def.parameterLabel} = ${paramValue.toFixed(2)} ${def.parameterUnit}`,
      metrics.boundOrbit
        ? `Orbital period ratio T′/T₀ = ${periodRatio.toFixed(3)}× (${metrics.modifiedPeriodDays.toFixed(1)} days)`
        : `Specific orbital energy ε ≥ 0 → velocity exceeds escape threshold v_esc = √(2μ/r)!`,
      `Mean speed ratio v′/v₀ = ${speedRatio.toFixed(3)}× (${metrics.modifiedSpeedKmS.toFixed(2)} km/s)`,
    ],
    finalAnswer: metrics.boundOrbit
      ? `T′ = ${(metrics.modifiedPeriodDays / 365.25).toFixed(2)} yr  ·  e′ = ${metrics.modifiedEccentricity.toFixed(3)}`
      : `ESCAPE TRAJECTORY (e′ = ${metrics.modifiedEccentricity.toFixed(2)} ≥ 1.0)`,
    interpretation: def.scientificPrinciple,
  };
}
